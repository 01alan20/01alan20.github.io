/* Exact joint deck matching and conditional recommendations. */
((root,factory)=>{
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AtlasDeckAnalysis=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>({
  titleSearchRank(name,query){
    const normalize=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").trim().replace(/\s+/g,' ').toLowerCase();
    const title=normalize(name),q=normalize(query);if(!q)return 0;
    if(title===q)return 0;if(title.startsWith(q))return 1;
    if((' '+title).includes(' '+q))return 2;
    return -1;
  },
  recommendationMatches(card,types,colors){
    const typeLine=(card.typeLine||card.type||'').split(/[^a-z]+/i);
    const typeMatch=!types.size||[...types].some(type=>type===card.type||typeLine.includes(type));
    const printed=card.colors||[];
    const colorMatch=!colors.size||printed.some(color=>colors.has(color))||(!printed.length&&colors.has('C'));
    return typeMatch&&colorMatch;
  },
  buildPostings(decks){
    const index=new Map();
    decks.forEach((cards,ordinal)=>{for(const id of new Set(cards)){if(!index.has(id))index.set(id,[]);index.get(id).push(ordinal);}});
    return index;
  },
  matchingDecks(selected,index,total){
    if(!selected.size)return Array.from({length:total},(_,i)=>i);
    const lists=[...selected].map(id=>index.get(id)||[]).sort((a,b)=>a.length-b.length);
    let result=lists[0].slice();
    for(const list of lists.slice(1)){
      const next=[];let a=0,b=0;
      while(a<result.length&&b<list.length){if(result[a]===list[b]){next.push(result[a]);a++;b++;}else if(result[a]<list[b])a++;else b++;}
      result=next;if(!result.length)break;
    }
    return result;
  },
  similarDecks(selected,index,decks,limit=240){
    if(!selected.size)return {rows:decks.map((d,ordinal)=>({ordinal,shared:0,score:0})),totalCandidates:decks.length};
    const weight=id=>1+Math.log((decks.length+1)/((index.get(id)||[]).length+1));
    let queryWeight=0;const overlap=new Map(),shared=new Map();
    for(const id of selected){const w=weight(id);queryWeight+=w;for(const ordinal of index.get(id)||[]){overlap.set(ordinal,(overlap.get(ordinal)||0)+w);shared.set(ordinal,(shared.get(ordinal)||0)+1);}}
    const rows=[];
    for(const [ordinal,intersection] of overlap){
      const deckWeight=decks[ordinal].reduce((sum,id)=>sum+weight(id),0);
      const coverage=intersection/queryWeight,jaccard=intersection/(queryWeight+deckWeight-intersection);
      rows.push({ordinal,shared:shared.get(ordinal),score:.8*coverage+.2*jaccard});
    }
    rows.sort((a,b)=>b.score-a.score||b.shared-a.shared||a.ordinal-b.ordinal);
    return {rows:rows.slice(0,limit),totalCandidates:rows.length};
  },
  recommendations(decks,matches,selected,nodeCount){
    const counts=new Uint32Array(nodeCount);
    for(const ordinal of matches)for(const id of new Set(decks[ordinal]))if(!selected.has(id)&&id>=0&&id<nodeCount)counts[id]++;
    const result=[];counts.forEach((count,id)=>{if(count)result.push({id,count});});
    return result.sort((a,b)=>b.count-a.count||a.id-b.id);
  }
}));
