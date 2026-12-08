/* Read-only transport. Only published data enters the local cache; never drafts. */
((root,factory)=>{const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MTGUniverseData=api.createClient({staticAssets:true});})(globalThis,()=>{
 function decodeDeckIndex(bytes){
  if(bytes.length<5||bytes[0]!==77||bytes[1]!==84||bytes[2]!==71||bytes[3]!==68)throw Error('Invalid deck index.');
  let position=4;
  function read(){let n=0,factor=1;for(let i=0;i<5;i++){if(position>=bytes.length)throw Error('Truncated deck index.');const b=bytes[position++];n+=(b&127)*factor;if(!(b&128))return n;factor*=128;}throw Error('Invalid deck index number.');}
  const deckCount=read();if(deckCount>10000000)throw Error('Invalid deck count.');const decks=new Array(deckCount);
  for(let i=0;i<deckCount;i++){const count=read();if(count>512)throw Error('Invalid card count.');const deck=new Array(count);let id=0;for(let j=0;j<count;j++){id+=read();deck[j]=id;}decks[i]=deck;}
  if(position!==bytes.length)throw Error('Unexpected deck index bytes.');return {version:1,deckCount,decks};
 }
 function createClient(config,fetchImpl=globalThis.fetch.bind(globalThis),options={}){
  if(!config?.staticAssets&&(!config||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(config.url)||!config.publishableKey?.startsWith('sb_publishable_')))throw Error('MTG Universe data configuration is missing.');
  const memory=new Map(),pending=new Map();let memoryBytes=0,cachePromise;
  const cacheBase=globalThis.location?.href||'https://mtg-universe.invalid/';
  const key=path=>new URL('__atlas_cache__/'+encodeURIComponent(path),cacheBase).href;
  const store=()=>cachePromise||=(async()=>{try{return options.cache?await options.cache():globalThis.caches?await caches.open('mtg-universe-public-v1'):null;}catch{return null;}})();
  function validate(path){if(!/^(?:color-catalog\.json|releases\/snapshot-\d{8}T\d{12}\/[a-zA-Z0-9_./-]+)$/.test(path)||path.includes('..'))throw Error('Unsupported atlas data path.');}
  function remember(path,value){memory.set(path,value);memoryBytes+=value.bytes.length;while(memoryBytes>64*1024*1024&&memory.size>1){const first=memory.keys().next().value;memoryBytes-=memory.get(first).bytes.length;memory.delete(first);}}
  async function compressed(path,progress,expected=0){
   validate(path);const immutable=path!=='color-catalog.json';
   if(immutable&&memory.has(path)){progress?.(1,true);return memory.get(path);}
   if(immutable&&pending.has(path)){const value=await pending.get(path);progress?.(1,true);return value;}
   const task=(async()=>{
    const cache=immutable?await store():null;
    if(config.staticAssets){
     const response=await fetchImpl(new URL('atlas/'+path+'.gz',cacheBase).href,{cache:immutable&&!path.endsWith('/network.json')?'default':'no-cache'});
     if(!response.ok)throw Error('Atlas data request failed ('+response.status+').');
     const bytes=new Uint8Array(await response.arrayBuffer());
     const media=path.endsWith('/deck-card-index-v2.bin')?'application/x-mtg-decks':path.includes('/connections/all/')?'application/x-mtg-pairs':'application/json';
     const value={bytes,media};
     if(immutable)remember(path,value);
     progress?.(1,false);
     return value;
    }
    if(cache){try{const hit=await cache.match(key(path));if(hit){const bytes=new Uint8Array(await hit.arrayBuffer());if(bytes[0]===31&&bytes[1]===139){const value={bytes,media:hit.headers.get('X-MTG-Content-Type')||'application/json'};remember(path,value);progress?.(1,true);return value;}await cache.delete?.(key(path));}}catch{}}
    const url=new URL(config.url+'/rest/v1/rpc/mtg_universe_asset');url.searchParams.set('asset_path',path);
    const response=await fetchImpl(url.href,{method:'GET',headers:{apikey:config.publishableKey,Accept:'application/json'},credentials:'omit',referrerPolicy:'no-referrer',cache:immutable?'default':'no-cache'});
    if(!response.ok)throw Error('Atlas data request failed ('+response.status+').');
    let payload;
    if(response.body?.getReader){const reader=response.body.getReader(),chunks=[];let loaded=0;const total=expected||Number(response.headers.get('Content-Length'))||0;
     for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);loaded+=value.length;progress?.(total?Math.min(.98,loaded/total):.5,false);}
     const joined=new Uint8Array(loaded);let offset=0;for(const chunk of chunks){joined.set(chunk,offset);offset+=chunk.length;}payload=JSON.parse(new TextDecoder().decode(joined));
    }else payload=await response.json();
    if(!payload)throw Error('Atlas data not found.');
    if(payload.encoding!=='gzip-base64'||typeof payload.data!=='string')throw Error('Unsupported atlas data format.');
    const value={bytes:Uint8Array.from(atob(payload.data),c=>c.charCodeAt(0)),media:payload.contentType||'application/json'};
    if(immutable){remember(path,value);if(cache)try{await cache.put(key(path),new Response(value.bytes,{headers:{'X-MTG-Content-Type':value.media}}));}catch{}}
    progress?.(1,false);return value;
   })();
   if(immutable)pending.set(path,task);
   try{return await task;}finally{if(immutable)pending.delete(path);}
  }
  async function fetchAsset(path){
   const {bytes,media}=await compressed(path),stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
   if(media==='application/x-mtg-pairs'){
    const buffer=await new Response(stream).arrayBuffer(),view=new DataView(buffer),rows=[];
    if(buffer.byteLength<4||(buffer.byteLength-4)%8||view.getUint32(0,false)!==0x4d544750)throw Error('Invalid atlas connection data.');
    let id=0;for(let offset=4;offset<buffer.byteLength;offset+=8){id+=view.getUint32(offset,true);rows.push([id,view.getUint32(offset+4,true)]);}
    return Response.json(rows);
   }
   return new Response(stream,{headers:{'Content-Type':media}});
  }
  async function preload(assets,onProgress){
   const fractions=assets.map(()=>0),sizes=assets.map(a=>Math.max(1,a.bytes||1)),total=sizes.reduce((a,b)=>a+b,0);let cursor=0,failed=false;
   const update=(i,ratio,cached)=>{fractions[i]=Math.max(fractions[i],ratio);const loaded=fractions.reduce((sum,v,j)=>sum+v*sizes[j],0);onProgress?.({ratio:loaded/Math.max(total,1),loaded,total,path:assets[i].path,cached});};
   async function worker(){while(!failed&&cursor<assets.length){const i=cursor++;try{await compressed(assets[i].path,(ratio,cached)=>update(i,ratio,cached),assets[i].bytes);}catch(error){failed=true;throw error;}}}
   await Promise.all(Array.from({length:Math.min(2,assets.length)},worker));
  }
  async function deckIndex(path){const {bytes,media}=await compressed(path);if(media!=='application/x-mtg-decks')throw Error('Unsupported deck index format.');const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));return decodeDeckIndex(new Uint8Array(await new Response(stream).arrayBuffer()));}
  return Object.freeze({fetch:fetchAsset,preload,deckIndex});
 }
 return {createClient,decodeDeckIndex};
});
