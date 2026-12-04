/* Commander-cohort completion. Pure calculations; the caller applies one saved edit. */
((root,factory)=>{const api=factory();if(typeof module==='object')module.exports=api;else root.AtlasAutoFill=api;})(globalThis,()=>{
 const sum=m=>[...m.values()].reduce((a,b)=>a+b,0),land=c=>c.type==='Land',bucket=c=>Math.min(6,Math.floor(c.manaValue||0));
 function generate(nodes,index,commander,chosen){
  const fixed=new Map(chosen),leader=nodes[commander];
  if(!leader||!fixed.has(commander))throw Error('Choose a commander from your deck first.');
  if(!/legendary/i.test(leader.typeLine||'')||!/creature/i.test(leader.typeLine||'')){if(!/can be your commander/i.test(leader.rules||''))throw Error('Choose an eligible commander.');}
  const identity=leader.identity||[],fits=c=>(c.identity||[]).every(x=>identity.includes(x)),legal=c=>c.legalities?.commander==='legal';
  for(const [id,q] of fixed){const c=nodes[id];if(!c||!Number.isInteger(q)||q<1)throw Error('Resolve unavailable cards or invalid quantities first.');if(!legal(c)||!fits(c))throw Error('Remove illegal or off-color selections before auto-fill.');if(q>1&&!c.basic&&!/any number of cards named/i.test(c.rules||''))throw Error('Remove duplicate singleton cards before auto-fill.');}
  const total=sum(fixed);if(total>=100)throw Error(total===100?'Your deck already has 100 cards.':'Your deck has more than 100 cards.');
  const cohort=index.decks.filter(d=>d.commanders.length===1&&d.commanders[0]===commander&&d.cards.reduce((n,r)=>n+r[1],0)===100);
  if(cohort.length<5)throw Error('Auto-fill needs at least five complete decks led by this commander. Keep collecting or choose another commander.');
  const query=[...fixed.keys()].filter(id=>id!==commander&&!nodes[id].basic),freq=new Map();
  for(const d of cohort)for(const [id] of d.cards)freq.set(id,(freq.get(id)||0)+1);
  const weight=id=>1+Math.log((cohort.length+1)/((freq.get(id)||0)+1));
  let samples=cohort.map((d,i)=>{const ids=new Set(d.cards.map(r=>r[0])),shared=query.reduce((s,id)=>s+(ids.has(id)?weight(id):0),0);return {d,i,shared};});
  if(query.length)samples.sort((a,b)=>b.shared-a.shared||a.i-b.i),samples=samples.slice(0,240);
  const maxShared=Math.max(1,...samples.map(s=>s.shared));for(const s of samples)s.w=query.length?1+3*s.shared/maxShared:1;
  const denom=samples.reduce((n,s)=>n+s.w,0),local=new Map(),targets=new Map(),curve=Array(7).fill(0);let meanLands=0,meanBasics=0;
  for(const {d,w} of samples)for(const [id,q] of d.cards){const c=nodes[id];if(!c||id===commander)continue;local.set(id,(local.get(id)||0)+w/denom);if(land(c)){meanLands+=q*w/denom;if(c.basic)meanBasics+=q*w/denom;}else{targets.set(c.type,(targets.get(c.type)||0)+q*w/denom);curve[bucket(c)]+=q*w/denom;}}
  const result=new Map(fixed),selected=new Set(result.keys());let existingLands=[...fixed].reduce((s,[id,q])=>s+(land(nodes[id])?q:0),0),existingSpells=total-existingLands-1;
  const landTarget=Math.max(existingLands,Math.min(99-existingSpells,Math.round(meanLands?Math.max(30,Math.min(44,meanLands)):36))),spellTarget=99-landTarget;
  const typeCounts=new Map(),curveCounts=Array(7).fill(0);for(const [id,q] of result)if(id!==commander&&!land(nodes[id])){const c=nodes[id];typeCounts.set(c.type,(typeCounts.get(c.type)||0)+q);curveCounts[bucket(c)]+=q;}
  const targetTotal=[...targets.values()].reduce((a,b)=>a+b,0)||1;for(const [t,v] of targets)targets.set(t,v/targetTotal*spellTarget);
  const pair=new Map();for(const {d} of samples.slice(0,240)){const ids=d.cards.map(r=>r[0]).filter(id=>nodes[id]&&!land(nodes[id]));for(const a of ids){if(!pair.has(a))pair.set(a,new Map());const row=pair.get(a);for(const b of ids)if(a!==b)row.set(b,(row.get(b)||0)+1);}}
  const sf=new Map();for(const {d} of samples.slice(0,240))for(const [id] of d.cards)sf.set(id,(sf.get(id)||0)+1);
  const association=id=>{const anchors=[...selected].filter(a=>a!==commander&&!nodes[a].basic&&!land(nodes[a]));if(!anchors.length)return 0;return anchors.reduce((n,a)=>n+(pair.get(id)?.get(a)||0)/Math.sqrt((sf.get(id)||1)*(sf.get(a)||1)),0)/anchors.length;};
  const score=id=>query.length||selected.size>fixed.size?.45*(freq.get(id)||0)/cohort.length+.35*association(id)+.20*(local.get(id)||0):(freq.get(id)||0)/cohort.length;
  const candidates=[...freq.keys()].filter(id=>id!==commander&&!selected.has(id)&&nodes[id]&&legal(nodes[id])&&fits(nodes[id]));
  while(sum(result)-[...result].reduce((s,[id,q])=>s+(land(nodes[id])?q:0),0)-1<spellTarget){
   const eligible=candidates.filter(id=>!selected.has(id)&&!land(nodes[id]));if(!eligible.length)throw Error('Not enough legal candidates to complete this deck. Your draft has not changed.');
   const deficits=[...targets].filter(([t,v])=>v>(typeCounts.get(t)||0)).sort((a,b)=>(b[1]-(typeCounts.get(b[0])||0))-(a[1]-(typeCounts.get(a[0])||0)));
   const type=deficits.find(([t])=>eligible.some(id=>nodes[id].type===t))?.[0],pool=type?eligible.filter(id=>nodes[id].type===type):eligible;
   pool.sort((a,b)=>{const curveBonus=id=>.04*Math.max(-2,Math.min(2,curve[bucket(nodes[id])]-curveCounts[bucket(nodes[id])]));return score(b)+curveBonus(b)-score(a)-curveBonus(a)||(freq.get(b)||0)-(freq.get(a)||0)||nodes[a].name.localeCompare(nodes[b].name);});
   const id=pool[0],c=nodes[id];result.set(id,1);selected.add(id);typeCounts.set(c.type,(typeCounts.get(c.type)||0)+1);curveCounts[bucket(c)]++;
  }
  const basics={W:'Plains',U:'Island',B:'Swamp',R:'Mountain',G:'Forest',C:'Wastes'},basicIds=new Map();
  nodes.forEach((c,id)=>{if(c.basic&&legal(c)&&fits(c)&&Object.values(basics).includes(c.name))basicIds.set(c.name,id);});
  const colors=identity.length?identity:['C'];if(colors.some(c=>!basicIds.has(basics[c])))throw Error('Basic-land metadata is missing for this commander. Reload a newer snapshot.');
  const fixedBasics=[...fixed].reduce((s,[id,q])=>s+(nodes[id].basic?q:0),0),remaining=100-sum(result),desiredBasics=Math.min(remaining,Math.max(0,Math.round(landTarget*Math.max(.5,meanBasics/Math.max(1,meanLands)))-fixedBasics));
  const nonbasics=candidates.filter(id=>land(nodes[id])&&!nodes[id].basic&&!selected.has(id)).sort((a,b)=>score(b)-score(a)||nodes[a].name.localeCompare(nodes[b].name));
  let colorless=0,nonbasicSlots=remaining-desiredBasics;
  for(const id of nonbasics){if(nonbasicSlots<=0)break;const mana=nodes[id].producedMana||[],colored=mana.some(c=>identity.includes(c));if(identity.length&&mana.length&&!colored){if(colorless>=4)continue;colorless++;}result.set(id,1);selected.add(id);nonbasicSlots--;}
  const demand=Object.fromEntries(colors.map(c=>[c,0]));for(const [id,q] of result){if(land(nodes[id]))continue;for(const token of (nodes[id].manaCost||'').matchAll(/\{([^}]+)\}/g)){const cs=token[1].split('/').filter(c=>colors.includes(c));for(const c of cs)demand[c]+=q/cs.length;}}
  if(!Object.values(demand).some(Boolean)){for(const {d,w} of samples)for(const [id,q] of d.cards)for(const c of colors)if(nodes[id]?.name===basics[c])demand[c]+=q*w;}
  if(!Object.values(demand).some(Boolean))for(const c of colors)demand[c]=1;
  const demandTotal=Object.values(demand).reduce((a,b)=>a+b,0),additions=Object.fromEntries(colors.map(c=>[c,0])),slots=100-sum(result);
  for(let i=0;i<slots;i++){const c=colors.slice().sort((a,b)=>(demand[b]/demandTotal*slots-additions[b])-(demand[a]/demandTotal*slots-additions[a]))[0],id=basicIds.get(basics[c]);additions[c]++;result.set(id,(result.get(id)||0)+1);}
  return {cards:[...result],sampleSize:samples.length,cohortSize:cohort.length,lands:landTarget,types:Object.fromEntries(typeCounts),basics:[...result].reduce((s,[id,q])=>s+(nodes[id].basic?q:0),0)};
 }
 return {generate};
});
