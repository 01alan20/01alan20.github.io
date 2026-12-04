/* Read-only published data transport. Drafts and searches never enter this API. */
((root,factory)=>{const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MTGUniverseData=api.createClient(root.MTG_UNIVERSE_CONFIG);})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 function createClient(config,fetchImpl=globalThis.fetch.bind(globalThis)){
  if(!config||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(config.url)||!config.publishableKey?.startsWith('sb_publishable_'))throw Error('MTG Universe data configuration is missing.');
  async function fetchAsset(path,options={}){
   if(!/^(?:color-catalog\.json|releases\/snapshot-\d{8}T\d{12}\/[a-zA-Z0-9_./-]+)$/.test(path)||path.includes('..'))throw Error('Unsupported atlas data path.');
   const url=new URL(config.url+'/rest/v1/rpc/mtg_universe_asset');url.searchParams.set('asset_path',path);
   const response=await fetchImpl(url.href,{method:'GET',headers:{apikey:config.publishableKey,Accept:'application/json'},credentials:'omit',referrerPolicy:'no-referrer',cache:path==='color-catalog.json'?'no-cache':'default',signal:options.signal});
   if(!response.ok)return response;
   const payload=await response.json();
   if(!payload)return new Response('Atlas data not found.',{status:404});
   if(payload.encoding!=='gzip-base64'||typeof payload.data!=='string')throw Error('Unsupported atlas data format.');
   const bytes=Uint8Array.from(atob(payload.data),c=>c.charCodeAt(0));
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
   if(payload.contentType==='application/x-mtg-pairs'){
    const buffer=await new Response(stream).arrayBuffer(),view=new DataView(buffer),rows=[];
    if(buffer.byteLength<4||(buffer.byteLength-4)%8||view.getUint32(0,false)!==0x4d544750)throw Error('Invalid atlas connection data.');
    let id=0;for(let offset=4;offset<buffer.byteLength;offset+=8){id+=view.getUint32(offset,true);rows.push([id,view.getUint32(offset+4,true)]);}
    return Response.json(rows);
   }
   return new Response(stream,{headers:{'Content-Type':payload.contentType||'application/json'}});
  }
  return Object.freeze({fetch:fetchAsset});
 }
 return {createClient};
});
