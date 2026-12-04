(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.AtlasUniverseLayout=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 function hybridPositions(nodes,rows,edges,strength){
  if(!strength)return rows.map(r=>r.slice());
  const n=nodes.length,ax=new Float64Array(n),ay=new Float64Array(n),alpha=new Float64Array(n),degree=new Float64Array(n);
  const dirs={};['W','U','B','R','G'].forEach((c,i)=>dirs[c]=[Math.cos(-Math.PI/2+i*Math.PI*2/5),Math.sin(-Math.PI/2+i*Math.PI*2/5)]);
  nodes.forEach((c,i)=>{const colors=(c.colors||[]).filter(c=>dirs[c]);if(colors.length){alpha[i]=.6;for(const c of colors){ax[i]+=dirs[c][0]/colors.length;ay[i]+=dirs[c][1]/colors.length;}}});
  const links=edges.filter(e=>e[0]<n&&e[1]<n).map(e=>[e[0],e[1],Math.sqrt(Math.max(.001,e[3]||.001))]);
  for(const [a,b,w] of links){degree[a]+=w;degree[b]+=w;}
  let dx=new Float64Array(n),dy=new Float64Array(n);
  for(let k=0;k<55;k++){const nx=new Float64Array(n),ny=new Float64Array(n);for(const [a,b,w] of links){nx[a]+=w*dx[b];ny[a]+=w*dy[b];nx[b]+=w*dx[a];ny[b]+=w*dy[a];}for(let i=0;i<n;i++){const d=alpha[i]+3*degree[i]+.05;nx[i]=(alpha[i]*ax[i]+3*nx[i])/d;ny[i]=(alpha[i]*ay[i]+3*ny[i])/d;}dx=nx;dy=ny;}
  const radii=rows.map(r=>Math.hypot(r[1],r[2])).sort((a,b)=>a-b),scale=Math.max(.2,radii[Math.floor(radii.length*.9)]||.2)*strength*2.2;
  return rows.map(([id,x,y,key])=>[id,x+dx[id]*scale,y+dy[id]*scale,key]);
 }
 function visibleRepresentatives(points,cellSize,limit,protectedIds=new Set()){
  const result=new Set(protectedIds);if(!cellSize){for(const p of points)result.add(p.id);return result;}
  const cells=new Map();for(const p of points){const key=Math.floor(p.x/cellSize)+','+Math.floor(p.y/cellSize),old=cells.get(key);if(!old||p.priority>old.priority)cells.set(key,p);}
  for(const p of [...cells.values()].sort((a,b)=>b.priority-a.priority)){if(result.size>=limit)break;result.add(p.id);}return result;
 }
 function colorPositions(nodes,rows){
  // Translate each printed-color cohort around a color-wheel anchor while
  // retaining the geometry learned from real deck connections within it.
  const dirs={},groups=new Map();
  ['W','U','B','R','G'].forEach((c,i)=>dirs[c]=[Math.cos(-Math.PI/2+i*Math.PI*2/5),Math.sin(-Math.PI/2+i*Math.PI*2/5)]);
  for(const row of rows){const colors=[...new Set(nodes[row[0]]?.colors||[])].filter(c=>dirs[c]).sort(),key=colors.join('');if(!groups.has(key))groups.set(key,{colors,rows:[],x:0,y:0});const g=groups.get(key);g.rows.push(row);g.x+=row[1];g.y+=row[2];}
  for(const g of groups.values()){g.x/=g.rows.length;g.y/=g.rows.length;}
  const distances=rows.map(([id,x,y])=>{const key=[...new Set(nodes[id]?.colors||[])].filter(c=>dirs[c]).sort().join(''),g=groups.get(key);return Math.hypot(x-g.x,y-g.y);}).sort((a,b)=>a-b);
  const scale=.48/Math.max(.1,distances[Math.floor(distances.length*.9)]||1),out=[];
  for(const [key,g] of groups){let ax=0,ay=0;for(const c of g.colors){ax+=dirs[c][0]*.95/g.colors.length;ay+=dirs[c][1]*.95/g.colors.length;}
   for(const [id,x,y] of g.rows)out.push([id,ax+(x-g.x)*scale,ay+(y-g.y)*scale,key||'C']);
  }
  return out.sort((a,b)=>a[0]-b[0]);
 }
 return {hybridPositions,colorPositions,visibleRepresentatives};
});
