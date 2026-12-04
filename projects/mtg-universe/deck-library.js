/* Multiple independently saved drafts. No storage or DOM side effects. */
((root,factory)=>{const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AtlasDeckLibrary=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const copy=value=>JSON.parse(JSON.stringify(value));
 function migrateLibrary(existing,legacy,id,now){
  if(existing?.version===2&&Array.isArray(existing.decks)&&existing.decks.length){
   const result=copy(existing);if(!result.decks.some(d=>d.id===result.activeId))result.activeId=result.decks[0].id;return result;
  }
  return {version:2,activeId:id,decks:[{id,createdAt:now,updatedAt:now,snapshot:copy(legacy||{name:'Untitled deck',commander:'',cards:[],mode:'similar'})}]};
 }
 function saveDeck(library,id,snapshot,now){
  const result=copy(library),entry=result.decks.find(d=>d.id===id);
  if(entry){entry.snapshot=copy(snapshot);entry.updatedAt=now;}
  else result.decks.push({id,createdAt:now,updatedAt:now,snapshot:copy(snapshot)});
  result.activeId=id;return result;
 }
 function createDeck(library,id,snapshot,now){
  if(library.decks.some(d=>d.id===id))throw Error('Deck ID already exists');
  return saveDeck(library,id,snapshot,now);
 }
 function importDeckText(value,filename){
  const cards=new Map();let commander='',inCommander=false;
  for(const raw of value.split(/\r?\n/)){
   const line=raw.trim();if(!line)continue;
   if(/^(?:\/\/\s*)?commander$/i.test(line)){inCommander=true;continue;}
   if(/^(?:\/\/\s*)?(?:main deck|mainboard|deck)$/i.test(line)){inCommander=false;continue;}
   if(line.startsWith('//'))continue;
   const match=line.match(/^(\d+)x?\s+(.+)$/i);if(!match)continue;
   const qty=Number(match[1]);if(!qty||qty>999)continue;
   const tagged=/#commander$/i.test(match[2]),name=match[2].replace(/\s*#commander$/i,'').trim();
   cards.set(name,(cards.get(name)||0)+qty);if((inCommander||tagged)&&!commander)commander=name;
  }
  if(!cards.size)throw Error('No card quantities found. Use lines such as "1 Sol Ring".');
  return {version:1,name:filename.replace(/\.[^.]+$/,'')||'Imported deck',commander,cards:[...cards],mode:'similar'};
 }
 return {migrateLibrary,saveDeck,createDeck,importDeckText};
});
