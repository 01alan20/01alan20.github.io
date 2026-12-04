/* Statistical association of exact deck-presence counts. */
((root,factory)=>{const api=factory();if(typeof module==='object')module.exports=api;else root.AtlasPairings=api;})(globalThis,()=>({
 distinctive(rows,counts,selected,total){
  const own=counts.get(selected)||0;if(!own||!total)return [];
  const minimum=Math.max(5,Math.ceil(own*.005));
  return rows.filter(([id,n])=>id!==selected&&n>=minimum&&(counts.get(id)||0)>0).map(([id,n])=>{
   const other=counts.get(id),lift=(n/own)/(other/total),cosine=n/Math.sqrt(own*other),confidence=n/(n+12);
   return {id,count:n,lift,score:cosine*Math.max(0,Math.log2(lift))*confidence};
  }).filter(r=>r.lift>1.1&&r.score>0).sort((a,b)=>b.score-a.score||b.count-a.count||a.id-b.id);
 }
}));
