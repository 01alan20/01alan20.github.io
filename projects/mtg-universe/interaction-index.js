/* Exact precomputed ranking order; scores are derived from the original counts. */
((root,factory)=>{const api=factory();if(typeof module==='object')module.exports=api;else root.AtlasInteractions=api;})(globalThis,()=>{
 function entry(index,id,role){const c=index?.cards?.[id];return !c?null:role==='commander'?c[4]:c;}
 function context(index,id,role){const c=entry(index,id,role);if(!c)return null;const union=new Map();for(const rows of c.slice(1,4))for(const [other,count] of rows)union.set(other,count);return {total:c[0],rows:[...union].sort((a,b)=>b[1]-a[1]||a[0]-b[0])};}
 function rank(index,id,role,mode,counts,total){
  const c=entry(index,id,role);if(!c)return null;
  const own=role==='commander'?c[0]:counts.get(id)||0;
  return c[{count:1,cosine:2,distinctive:3}[mode]].map(([other,count])=>{
   if(mode==='count')return {id:other,count};
   const baseline=counts.get(other)||1,cosine=count/Math.sqrt(Math.max(1,own*baseline));
   if(mode==='cosine')return {id:other,count,score:cosine};
   const lift=(count/Math.max(own,1))/(baseline/Math.max(total,1));
   return {id:other,count,lift,score:cosine*Math.max(0,Math.log2(lift))*count/(count+12)};
  });
 }
 return {context,rank};
});
