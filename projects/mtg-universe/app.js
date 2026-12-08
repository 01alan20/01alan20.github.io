/* MTG Universe. Static, local data; WebGL rendering by Sigma (MIT). */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const nf = new Intl.NumberFormat();
  const graphStyle=AtlasGraphStyle;
  const publicEdition=document.body.dataset.edition==='public';
  const TYPES = ['Creature', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Battle', 'Planeswalker', 'Land', 'Other'];
  // Mana font logos match the supplied type key; creatures use three marks.
  const GLYPHS = { Creature:'\ue61f', Artifact:'\ue61e', Land:'\ue622', Enchantment:'\ue620', Instant:'\ue621', Sorcery:'\ue624', Planeswalker:'\ue623', Battle:'\ue9d1', Other:'\ue600' };
  const PALETTE = { W:'#f3edd9', U:'#64c9f4', B:'#ad83e8', R:'#ff8068', G:'#67d99b' };
  const DISPLAY_COLORS = { selesnya:'GW', boros:'RW', simic:'GU', naya:'RGW', bant:'GWU', jeskai:'URW', sultai:'BGU', mardu:'RWB', temur:'GUR', 'dune-brood':'BRGW', 'ink-treader':'RGWU', 'witch-maw':'GWUB' };
  const colorSet = colors => [...new Set(colors || [])].sort().join('');
  let catalog = [], dataBase = 'data/', snapshotAvailable = true;
  const colorName = colors => catalog.find(g => colorSet(g.key === 'C' ? [] : [...g.key]) === colorSet(colors))?.name || 'Colorless';
  function nodeColor(c) { return graphStyle.cardColor(c.colors || [],PALETTE); }

  let data, renderer, graph, selected = null, hovered = null, stats, activeNodes = [], regionViews = [], glowCandidates=[], selectionFocused=false, neighbors = new Set(), currentView = 'network', deckPage = 0, selectedDeck = null, graphAvailable = true;
  const glowSprites=new Map();
  let visibleNodeIds=null,detailFrame=0;const deckNeighborhoodIds=new Set();
  function updateVisibleNodes(){
    if(!renderer||!graph?.order)return;
    visibleNodeIds=null;renderer.refresh();
  }
  function scheduleDetail(){if(!detailFrame)detailFrame=requestAnimationFrame(()=>{detailFrame=0;updateVisibleNodes();});}
  function fitMap(){
    if(!renderer||!activeNodes.length)return;
    let ids=currentView==='decks'&&deckFocusActive()?[...new Set([...deckSelectedIds,...[...deckNeighborhoodIds].slice(0,20)])].filter(id=>graph.hasNode(String(id))):activeNodes.filter(id=>(stats.counts.get(id)||0)>=5);
    if(!ids.length)ids=activeNodes;
    const ps=ids.map(id=>renderer.getNodeDisplayData(String(id))).filter(Boolean);if(!ps.length)return;
    const xs=ps.map(p=>p.x).sort((a,b)=>a-b),ys=ps.map(p=>p.y).sort((a,b)=>a-b),trim=currentView==='decks'?0:Math.floor(ps.length*.02),lo=trim,hi=ps.length-1-trim;
    const a=renderer.framedGraphToViewport({x:xs[lo],y:ys[lo]}),b=renderer.framedGraphToViewport({x:xs[hi],y:ys[hi]});
    const ratio=Math.max(.04,Math.min(3,renderer.getCamera().ratio*Math.max(Math.abs(a.x-b.x)/Math.max(1,$('#graph').clientWidth*.82),Math.abs(a.y-b.y)/Math.max(1,$('#graph').clientHeight*.78))));
    const usageDetail=publicEdition&&mapLayoutMode==='usage'&&currentView==='network'?.72:1;
    renderer.getCamera().setState({x:(xs[lo]+xs[hi])/2,y:(ys[lo]+ys[hi])/2,ratio:ratio*usageDetail});scheduleDetail();
  }
  let publicRegularConnections=null,publicCommanderContext=null,publicCommanderMode=true,interactionIndex=null;
  const selectionEdges=new Set(),selectionEdgeCounts=new Map();
  const publicCommanderCache=new Map();
  async function loadPublicCommanderContext(id){
    if(!data.autoFillIndex)return null;
    const key=dataBase+'|'+id;if(publicCommanderCache.has(key))return publicCommanderCache.get(key);
    const promise=(async()=>{const manifest=await readJSON('data/'+data.autoFillIndex),entry=manifest.commanders[String(id)];if(!entry||entry.deckCount<5)return null;const folder=data.autoFillIndex.slice(0,data.autoFillIndex.lastIndexOf('/')+1),r=await fetchAsset(dataBase+folder+entry.path);if(!r.ok)return null;const bytes=new Uint8Array(await r.arrayBuffer());const payload=bytes[0]===31&&bytes[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(bytes));const counts=new Map();for(const deck of payload.decks)for(const [other] of deck.cards)if(other!==id&&!data.nodes[other]?.basic)counts.set(other,(counts.get(other)||0)+1);return {total:payload.decks.length,rows:[...counts].sort((a,b)=>b[1]-a[1])};})();publicCommanderCache.set(key,promise);try{return await promise;}catch(error){publicCommanderCache.delete(key);return null;}
  }
  function publicPairRows(){return publicCommanderMode&&publicCommanderContext?publicCommanderContext.rows:selectedConnections||[];}
  function publicDistinctive(){const counts=new Map(stats.counts);if(publicCommanderMode&&publicCommanderContext)counts.set(selected,publicCommanderContext.total);return AtlasPairings.distinctive(publicPairRows(),counts,selected,scopeTotal);}
  function rankedSelectionConnections(){
    const cached=AtlasInteractions.rank(interactionIndex,selected,publicCommanderMode&&publicCommanderContext?'commander':'card',pairingMode,stats.counts,scopeTotal);
    if(cached!==null)return cached;
    if(pairingMode==='distinctive')return publicDistinctive();
    if(pairingMode==='count')return publicPairRows().map(([id,count])=>({id,count}));
    const own=publicCommanderMode&&publicCommanderContext?publicCommanderContext.total:stats.counts.get(selected);
    return publicPairRows().filter(([,n])=>n>=3).map(([id,count])=>({id,count,score:count/Math.sqrt(Math.max(1,own*(stats.counts.get(id)||1)))})).sort((a,b)=>b.score-a.score||b.count-a.count||a.id-b.id);
  }
  let selectedConnections=null,connectionsLoading=false,connectionMessage='',selectionRequest=0;
  const connectionCache=new Map(),scopeConnectionCache=new Map();
  let focusLabels=new Set(),focusRanks=new Map();
  const deckSelectedIds=new Set(),draftQuantities=new Map(),draftMissing=new Map();
  let draftCommanderId=null,draftMissingCommander="",inspirationMode="similar",deckSimilarity=new Map(),draftUndo=null;
  const DRAFT_KEY="mtg-universe-deck-v1",LIBRARY_KEY="mtg-universe-library-v2";
  let deckLibrary=null,activeDeckId=null;
  const recommendationTypes=new Set(),recommendationColors=new Set();
  let deckMatrix=null,deckPostings=null,deckMatrixVersion='',deckIndexPromise=null,deckMatchRefs=null,deckRecommendations=[],deckRelatedCounts=new Map(),deckLabelIds=new Set(),deckExplorerLoading=false,deckExplorerRequest=0;
  const networkMapHome=$('#network-view');
  function deckFocusActive(){return currentView==='decks'&&[...deckSelectedIds].some(id=>!data.nodes[id]?.basic)&&!deckExplorerLoading;}
  const state = { commander: '', types: new Set(), manas: new Set() };
  let nameToIndex, commandersBySlug;
  const text = (tag, content, cls) => { const e = document.createElement(tag); e.textContent = content; if (cls) e.className = cls; return e; };
  const button = (label, handler, cls) => { const b = text('button', label, cls); b.type = 'button'; b.addEventListener('click', handler); return b; };
  const anchor = (label, url) => { const a = text('a', label); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const pct = (n, total) => total ? (n / total * 100).toFixed(1) + '%' : '0%';
  const compactDate = stamp => stamp ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Singapore', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(stamp)) : 'Not collected';

  function mana(cost) {
    const span = document.createElement('span'); span.className = 'mana';
    span.setAttribute('aria-label', cost || 'No printed mana cost');
    const tokens = (cost || '').match(/\{[^}]+\}/g) || [];
    for (const token of tokens) {
      const name = token.slice(1, -1).toLowerCase().replaceAll('/', '');
      const i = document.createElement('i');
      if (/^(?:\d+|[wubrgcxsp]|[wubrg]{2}|[wubrg]p|2[wubrg])$/.test(name)) {
        i.className = 'ms ms-' + name + ' ms-cost'; i.setAttribute('aria-hidden', 'true');
      } else { i.className = 'symbol-fallback'; i.textContent = token.slice(1, -1); }
      span.append(i);
    }
    return span;
  }

  const scopeCache = new Map(), deckChunkCache = new Map(), cardDeckCache = new Map();
  let scopeTotal = 0, scopeRequest = 0;
  const fetchAsset=(path,options)=>window.MTGUniverseData.fetch(path,options);
  async function readJSON(path) {
    const r = await fetchAsset(path.startsWith('data/') ? dataBase + path.slice(5) : path, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`Data request failed: ${r.status} (${path})`);
    return r.json();
  }
  async function getScope(slug) {
    const key = slug || 'all';
    if (!snapshotAvailable) return { total:0, counts:[], edges:[], partners:{}, tags:{}, deckRefs:[] };
    if (slug && !commandersBySlug.get(slug)?.collected) return { total: 0, counts: [], edges: [], partners: {}, tags: {}, deckRefs: [] };
    if (!scopeCache.has(key)) scopeCache.set(key, await readJSON('data/scopes/' + key + '.json'));
    return scopeCache.get(key);
  }
  async function computeScope() {
    const request = ++scopeRequest;
    const payload = await getScope(state.commander);
    if (request !== scopeRequest) return false;
    scopeTotal = payload.total;
    const counts = new Map(payload.counts);
    const ordered = [...counts.keys()].sort((a,b) => counts.get(b)-counts.get(a) || data.nodes[a].name.localeCompare(data.nodes[b].name));
    const eligible = ordered.filter(id => !data.nodes[id].basic);
    const commanderUse = new Map(ordered.map(id => [id, new Map(state.commander ? [[state.commander, counts.get(id)]] : Object.entries(data.nodes[id].commanders))]));
    const tags = new Map(Object.entries(payload.tags).map(([id,tags]) => [Number(id),new Map(Object.entries(tags))]));
    stats = { payload, counts, ordered, eligible, commanderUse, tags, rank: new Map(eligible.map((id,i) => [id,i+1])) };
    return true;
  }
  function partners(id) {
    return stats.payload.partners[id]?.['normal'] || [];
  }
  async function fullConnections(id,scope) {
    if(!data.connectionIndex)throw Error('Full connections are not available in this snapshot yet. Load the latest collection update.');
    const base=dataBase,index=data.connectionIndex,key=base+'|'+scope+'|'+id;
    if(!connectionCache.has(key)){
      const request=(async()=>{
        let rows;
        if(!scope)rows=await readJSON('data/'+index.all+id+'.json');
        else{
          const scopeKey=base+'|'+scope;
          if(!scopeConnectionCache.has(scopeKey)){
            const pending=(async()=>{
              const response=await fetchAsset(base+index.scopes+scope+'.json.gz',{cache:'no-cache'});
              if(!response.ok)throw Error('Could not load this commander’s complete connections.');
              const bytes=new Uint8Array(await response.arrayBuffer());
              return bytes[0]===31&&bytes[1]===139?new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(bytes));
            })();
            scopeConnectionCache.set(scopeKey,pending);
            if(scopeConnectionCache.size>2)scopeConnectionCache.delete(scopeConnectionCache.keys().next().value);
            pending.catch(()=>scopeConnectionCache.delete(scopeKey));
          }
          const bundle=await scopeConnectionCache.get(scopeKey);rows=bundle[id]||[];
        }
        return rows.filter(([other,count])=>Number.isInteger(other)&&other!==id&&data.nodes[other]&&!data.nodes[other].basic&&count>0).sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
      })();
      connectionCache.set(key,request);
      if(connectionCache.size>12)connectionCache.delete(connectionCache.keys().next().value);
      request.catch(()=>connectionCache.delete(key));
    }
    return connectionCache.get(key);
  }
  async function updateScope() {
    try { if (await computeScope()) makeGraph(); }
    catch (error) { $('#graph-summary').textContent = error.message; $('#panel-body').replaceChildren(text('p', 'Unable to load this scope. Reload to retry.', 'empty-copy')); }
  }

  function makeGraph() {
    selectionEdges.clear();selectionEdgeCounts.clear();
    activeNodes = stats.eligible.filter(id => {
      const c = data.nodes[id];
      return graphStyle.cardMatchesFilters(c,state.types,state.manas);
    });
    // Search selection can reveal a card outside the type/mana filters.
    if (currentView!=='decks'&&selected !== null && stats.counts.has(selected) && !activeNodes.includes(selected)) activeNodes.push(selected);
    if(currentView==='decks')for(const id of deckSelectedIds)if(stats.counts.has(id)&&!data.nodes[id].basic&&!activeNodes.includes(id))activeNodes.push(id);
    glowCandidates=activeNodes.filter(id=>stats.counts.get(id)/Math.max(scopeTotal,1)>=.01).sort((a,b)=>stats.counts.get(b)-stats.counts.get(a)).slice(0,graphStyle.glowBudget(activeNodes.length,$('#graph').clientWidth));
    const active = new Set(activeNodes), links = new Map();
    const regionPoints = new Map();
    for (const id of activeNodes) {
      const card=data.nodes[id];
      if (!regionPoints.has(card.regionKey)) regionPoints.set(card.regionKey,[]);
      regionPoints.get(card.regionKey).push({x:card.x,y:card.y});
    }
    regionViews=(data.regions || []).filter(r=>regionPoints.has(r.key)).map(r=>({...r,hull:convexHull(regionPoints.get(r.key)),visibleCount:regionPoints.get(r.key).length}));
    $('#graph').setAttribute('aria-label','Card co-occurrence network. '+(regionViews.length?(mapLayoutMode!=='color'&&usageLayoutPayload?'Usage themes: ':'Color identity regions: ')+regionViews.map(r=>r.name).join(', ')+'. ':'')+'Use the searchable ranking list for keyboard navigation.');
    if((publicEdition||mapLayoutMode!=='color')&&usageLayoutPayload?.edges){
      for(const [a,b,n,weight] of usageLayoutPayload.edges)if(active.has(a)&&active.has(b))links.set(a+':'+b,[a,b,n,weight]);
    }else for (const id of activeNodes) {
      for (const [other, n] of partners(id).slice(0, 5).filter(([other, n]) => active.has(other) && n >= 1)) {
        const a = Math.min(id, other), b = Math.max(id, other); links.set(a + ':' + b, [a, b, n]);
      }
    }
    if(currentView!=='decks'&&selectionFocused&&selected!==null&&active.has(selected))for(const [other,n] of selectedConnections||[]){
      if(!active.has(other))continue;
      const a=Math.min(selected,other),b=Math.max(selected,other);links.set(a+':'+b,[a,b,n]);
    }
    if(deckFocusActive())for(const picked of [...deckSelectedIds].filter(id=>active.has(id)))for(const [other,n] of deckRelatedCounts){
      if(other===picked||!n||!active.has(other))continue;
      const a=Math.min(picked,other),b=Math.max(picked,other);links.set(a+':'+b,[a,b,n]);
    }
    if (graphAvailable) {
      graph.clear();
      for (const id of activeNodes) {
        const c = data.nodes[id];
        graph.addNode(String(id), { x: c.x, y: c.y, label: c.name, size: graphStyle.nodeSize(stats.counts.get(id),scopeTotal), color: nodeColor(c), zIndex: stats.counts.get(id) });
      }
      const ranked=[...links.entries()].map(([key,[a,b,n,layoutWeight]])=>{
        const distance=Math.hypot(data.nodes[a].x-data.nodes[b].x,data.nodes[a].y-data.nodes[b].y);
        const strength=n/Math.sqrt(stats.counts.get(a)*stats.counts.get(b));
        return {key,a,b,n,distance,score:layoutWeight??strength*Math.log1p(n)/(1+distance*3)};
      }).sort((a,b)=>b.score-a.score||a.a-b.a||a.b-b.b);
      let overview=0,mid=0,detail=0;
      const roadDegree=new Map(),roadParents=new Map(activeNodes.map(id=>[id,id]));
      const roadRoot=id=>{let r=id;while(roadParents.get(r)!==r)r=roadParents.get(r);while(id!==r){const next=roadParents.get(id);roadParents.set(id,r);id=next;}return r;};
      const roadKeys=new Set();
      for(const e of ranked){const a=roadRoot(e.a),b=roadRoot(e.b);if(a!==b){roadParents.set(a,b);if(roadKeys.size<1600)roadKeys.add(e.key);}}
      const bridgeKeys=new Set(ranked.filter(e=>data.nodes[e.a].regionKey!==data.nodes[e.b].regionKey).slice(0,100).map(e=>e.key));
        const usageOverview=(publicEdition||mapLayoutMode!=='color')&&usageLayoutPayload;
      const midBudget=usageOverview?2500:4500,detailBudget=usageOverview?8000:14000;
      for(const edge of ranked){
        let tier=3;
        if(edge.n>=2&&edge.distance<.9&&detail<detailBudget){tier=2;detail++;}
        if(edge.n>=3&&edge.distance<.6&&mid<midBudget){tier=1;mid++;}
        if(edge.n>=3&&edge.distance<.32&&overview<1000){tier=0;overview++;}
        const degreeA=roadDegree.get(edge.a)||0,degreeB=roadDegree.get(edge.b)||0;
        const road=(roadKeys.has(edge.key)&&degreeA<4&&degreeB<4)||bridgeKeys.has(edge.key);
        if(road){roadDegree.set(edge.a,degreeA+1);roadDegree.set(edge.b,degreeB+1);}
        graph.addEdge(String(edge.a),String(edge.b),{type:'curve',curvature:road?(((edge.a+edge.b)%2?1:-1)*(.12+Math.min(.18,edge.distance*.22))):graphStyle.edgeCurvature(edge.a,edge.b,edge.distance,tier),color:road?(publicEdition?'#19262e':'#293842'):'#0c141a',size:road?.18:.08,count:edge.n,tier,road});
      }
      setNeighbors(); visibleNodeIds=null;renderer.refresh();scheduleDetail();
    }
    $('#graph-empty').hidden = activeNodes.length > 0;
    if (!activeNodes.length) {
      $('#graph-empty h2').textContent = scopeTotal ? 'No cards match these filters' : 'No deck contents collected yet';
      $('#graph-empty p').textContent = scopeTotal ? 'Try a different card type or mana value.' : 'The commander index is available. Its individual deck contents are still pending.';
    }
    const name = state.commander ? commandersBySlug.get(state.commander)?.name : 'All ' + data.group.name + ' commanders';
    $('#graph-summary').textContent = '';
    if(currentView==='decks')$('#graph-summary').textContent='';
    else{
      if(selectionFocused&&selected!==null)$('#graph-summary').textContent=data.nodes[selected].name;
      if(connectionsLoading)$('#graph-summary').textContent='Loading all connections for '+data.nodes[selected].name+'…';
      if(connectionMessage)$('#graph-summary').textContent=connectionMessage;
    }
    $('#graph-summary').parentElement.hidden=!$('#graph-summary').textContent;
    if(currentView==='network')renderPanel();
  }

  function setNeighbors() {
    neighbors = new Set();
    focusLabels=new Set();focusRanks=new Map();
    if(selected!==null){
      const ranked=rankedSelectionConnections();
      ranked.slice(0,20).forEach((r,i)=>focusRanks.set(String(r.id),i+1));
      for(const r of ranked.slice(0,10))focusLabels.add(String(r.id));
      if(selectionFocused)for(const [id] of ranked.slice(0,20).map(r=>[r.id,r.count]))if(graph.hasNode(String(id)))neighbors.add(String(id));
    }
  }

  function convexHull(points) {
    if(points.length<3)return points;
    const sorted=[...points].sort((a,b)=>a.x-b.x||a.y-b.y);
    const cross=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x);
    const lower=[],upper=[];
    for(const p of sorted){while(lower.length>=2&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p);}
    for(const p of sorted.reverse()){while(upper.length>=2&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p);}
    return lower.slice(0,-1).concat(upper.slice(0,-1));
  }

  function drawRegions(ctx,w,h) {
    const focusing=currentView==='decks'?deckFocusActive():selectionFocused;
    for(const region of regionViews) {
      if(publicEdition||region.kind==='usage'||region.hull.length<3)continue;
      const points=region.hull.map(p=>renderer.graphToViewport(p));
      ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();
      const color=nodeColor({colors:region.colors});
      ctx.fillStyle=color;ctx.globalAlpha=focusing?.004:.018;ctx.fill();
      ctx.strokeStyle=color;ctx.lineWidth=1;ctx.globalAlpha=focusing?.035:.12;ctx.stroke();
    }
    ctx.globalAlpha=1;
    if(focusing||(mapLayoutMode!=='color'&&!showThemeLabels))return;
    const occupied=[],ratio=renderer.getCamera().ratio;
    const landmarks=[];
    if((publicEdition&&mapLayoutMode==='color')||(!publicEdition&&mapLayoutMode!=='color')){
      const buckets=new Map();for(const id of activeNodes){const c=data.nodes[id],key=[...(c.colors||[])].sort().join('');if(key.length>2)continue;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(c);}
      for(const [key,cards] of buckets){if(cards.length<60)continue;const xs=cards.map(c=>c.x).sort((a,b)=>a-b),ys=cards.map(c=>c.y).sort((a,b)=>a-b),x=xs[Math.floor(xs.length/2)],y=ys[Math.floor(ys.length/2)];landmarks.push({name:colorName([...key]).toUpperCase(),colors:[...key],kind:'landmark',labelX:x,labelY:y,x,y,visibleCount:cards.length});}
    }
    const annotations=publicEdition?(mapLayoutMode==='color'?landmarks:regionViews):(mapLayoutMode==='color'?regionViews:ratio>.13?landmarks:[...landmarks,...regionViews]);
    for(const region of annotations.sort((a,b)=>(b.kind==='landmark')-(a.kind==='landmark')||b.visibleCount-a.visibleCount)) {
      const pt=renderer.graphToViewport({x:region.labelX,y:region.labelY});
      if(pt.y<110)pt.y=renderer.graphToViewport({x:region.x,y:region.y}).y;
      if(pt.x<20||pt.x>w-20||pt.y<100||pt.y>h-80)continue;
      ctx.font=(region.kind==='landmark'?'600 15px':'500 12px')+' "IBM Plex Sans",sans-serif';
      const subtitle=region.kind==='usage'||region.kind==='landmark'?'':(region.colors.length?region.colors.join(' · '):'C');
      const titleWidth=ctx.measureText(region.name).width;
      ctx.font='12px "IBM Plex Sans",sans-serif';
      const width=Math.max(titleWidth,ctx.measureText(subtitle).width)+20;
      pt.x=Math.max(width/2+8,Math.min(w-width/2-8,pt.x));
      const box={x:pt.x-width/2,y:pt.y-12,w:width,h:36};
      if(occupied.some(b=>box.x<b.x+b.w&&box.x+box.w>b.x&&box.y<b.y+b.h&&box.y+box.h>b.y))continue;
      occupied.push(box);
      ctx.font=(region.kind==='landmark'?'600 15px':'500 12px')+' "IBM Plex Sans",sans-serif';
      ctx.lineWidth=5;ctx.strokeStyle='#050505';ctx.strokeText(region.name,pt.x,pt.y);
      ctx.fillStyle=nodeColor({colors:region.colors});ctx.fillText(region.name,pt.x,pt.y);
      ctx.font='12px "IBM Plex Sans",sans-serif';ctx.fillStyle='#a5a8b0';
      if(subtitle){ctx.strokeText(subtitle,pt.x,pt.y+17);ctx.fillText(subtitle,pt.x,pt.y+17);}
    }
  }

  function drawGlyphs() {
    if (!renderer) return;
    const canvas = $('#glyphs'), stage = $('.graph-stage'), dpr = window.devicePixelRatio || 1, w = stage.clientWidth, h = stage.clientHeight;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    if (!w || !h) return;
    drawGlows(w,h,dpr);
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const id of activeNodes) {
      const display = renderer.getNodeDisplayData(String(id));
      if (!display || display.hidden) continue;
      const pt = renderer.graphToViewport(graph.getNodeAttributes(String(id))), size = renderer.scaleSize(display.size);
      if (pt.x < -size || pt.y < -size || pt.x > w + size || pt.y > h + size || size < 2.5) continue;
      const dimmed=currentView==='decks'?deckFocusActive()&&!deckSelectedIds.has(id)&&!deckNeighborhoodIds.has(id):selectionFocused&&selected!==null&&id!==selected&&!neighbors.has(String(id));
      ctx.globalAlpha=dimmed?.42:1;
      ctx.fillStyle = '#161b20'; ctx.font = `${size * 1.1}px Mana`;
      ctx.beginPath();ctx.arc(pt.x,pt.y,size+.15,0,Math.PI*2);ctx.strokeStyle='#050505';ctx.lineWidth=.65;ctx.stroke();
      if(size>=4.5)ctx.fillText(GLYPHS[data.nodes[id].type] || GLYPHS.Other, pt.x, pt.y + 1);
      if(publicEdition&&!dimmed&&size>=1.5){ctx.save();ctx.globalAlpha=.65;ctx.strokeStyle=nodeColor(data.nodes[id]);ctx.lineWidth=.6;ctx.beginPath();ctx.arc(pt.x,pt.y,size-.3,Math.PI*1.05,Math.PI*1.7);ctx.stroke();ctx.globalAlpha=.7;ctx.fillStyle='#f0fff8';ctx.beginPath();ctx.arc(pt.x-size*.22,pt.y-size*.24,Math.max(.35,Math.min(.9,size*.16)),0,Math.PI*2);ctx.fill();ctx.restore();}
      const colors = data.nodes[id].colors || [];
      if (colors.length > 1 && size >= 8) colors.forEach((color,i) => { ctx.strokeStyle = PALETTE[color]; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(pt.x,pt.y,size+1,-Math.PI/2+i*2*Math.PI/colors.length,-Math.PI/2+(i+1)*2*Math.PI/colors.length-.06); ctx.stroke(); });

      if (currentView==='decks'?deckSelectedIds.has(id):id===selected) { ctx.strokeStyle = '#fff4c8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(pt.x, pt.y, size + 4, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    drawRegions(ctx,w,h);
  }

  function drawGlows(w,h,dpr) {
    const canvas=$('#glow');
    if(canvas.width!==w*dpr||canvas.height!==h*dpr){canvas.width=w*dpr;canvas.height=h*dpr;}
    const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const budget=graphStyle.glowBudget(activeNodes.length,w);
    const focusing=currentView==='decks'?deckFocusActive():selectionFocused;
    const ids=new Set(currentView==='decks'&&focusing?[...deckSelectedIds,...deckRecommendations.filter(c=>deckRelatedCounts.has(c.id)).slice(0,budget).map(c=>c.id)]:currentView!=='decks'&&selectionFocused&&selected!==null?[selected,...[...neighbors].slice(0,budget).map(Number)]:glowCandidates.slice(0,budget));
    if(currentView==='decks')for(const id of deckSelectedIds)ids.add(id);else if(selected!==null)ids.add(selected);
    if(hovered!==null)ids.add(hovered);
    ctx.globalCompositeOperation='screen';
    for(const id of ids){
      if(!graph.hasNode(String(id)))continue;
      const display=renderer.getNodeDisplayData(String(id));if(!display||display.hidden)continue;
      const point=renderer.graphToViewport(graph.getNodeAttributes(String(id))),size=renderer.scaleSize(display.size);
      const radius=publicEdition?Math.max(focusing?18:9,Math.min(focusing?48:26,size*(focusing?6:4))):Math.max(12,Math.min(90,size*4));
      if(point.x<-radius||point.y<-radius||point.x>w+radius||point.y>h+radius)continue;
      const color=nodeColor(data.nodes[id]);
      if(!glowSprites.has(color)){
        const sprite=document.createElement('canvas');sprite.width=sprite.height=128;
        const context=sprite.getContext('2d'),gradient=context.createRadialGradient(64,64,3,64,64,64);
        gradient.addColorStop(0,color);gradient.addColorStop(.18,color+'b3');gradient.addColorStop(.5,color+'35');gradient.addColorStop(1,color+'00');
        context.fillStyle=gradient;context.fillRect(0,0,128,128);glowSprites.set(color,sprite);
      }
      const picked=currentView==='decks'?deckSelectedIds.has(id):id===selected;
      ctx.globalAlpha=publicEdition?(id===hovered?.65:picked?.58:focusing?.32:.085):(id===hovered?.45:picked?.35:focusing?.12:.035);
      ctx.drawImage(glowSprites.get(color),point.x-radius,point.y-radius,radius*2,radius*2);
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }

  function initRenderer() {
    graph = new graphology.Graph();
    try {
      renderer = new Sigma(graph, $('#graph'), {
        allowInvalidContainer: true,
        renderEdgeLabels: false, labelFont: 'IBM Plex Sans, system-ui, sans-serif', labelSize: 12, labelWeight: '500', labelColor: { color: '#eceef2' }, labelDensity: .5, labelGridCellSize: 100, labelRenderedSizeThreshold: 13,defaultDrawNodeHover:Sigma.rendering.drawDiscNodeLabel,
        minCameraRatio: .025, maxCameraRatio: 5, stagePadding: 80, zIndex: true, defaultEdgeType: 'curve',edgeProgramClasses:{curve:Sigma.rendering.EdgeCurveProgram},
        nodeReducer: (id, attrs) => {
          
          const ratio=renderer?.getCamera().ratio||1,detail=Math.max(.25,Math.min(1,.075/ratio));
          const usageDetail=publicEdition&&mapLayoutMode==='usage';
          attrs = { ...attrs, size: Math.max(usageDetail?.55:.75,attrs.size*detail*(usageDetail?.85:1)),label:ratio>.12?'':attrs.label };
          if(currentView==='decks'){
            if(!deckFocusActive())return deckSelectedIds.has(Number(id))?graphStyle.focusNodeStyle(attrs,'selected'):attrs;
            const role=deckSelectedIds.has(Number(id))?'selected':deckNeighborhoodIds.has(Number(id))?'connected':'unrelated';
            return {...graphStyle.focusNodeStyle(attrs,role),forceLabel:role==='selected'||deckLabelIds.has(Number(id))};
          }
          if (selected === null || !selectionFocused) return attrs;
          const role=Number(id)===selected?'selected':neighbors.has(id)?'connected':'unrelated';
          if(publicEdition){if(role==='selected')attrs.size=Math.max(attrs.size,4.2);else if(role==='connected')attrs.size=Math.max(attrs.size,2.2);if(role==='selected'||focusLabels.has(id))attrs.label=data.nodes[Number(id)].name;}
          return {...graphStyle.focusNodeStyle(attrs,role),forceLabel:role==='selected'||(!publicEdition&&focusLabels.has(id))};
        },
        edgeReducer: (id, attrs) => {
          
          if(currentView==='decks'&&deckFocusActive()){
            const [a,b]=graph.extremities(id),first=Number(a),second=Number(b),incident=deckSelectedIds.has(first)||deckSelectedIds.has(second);
            if(!incident||!(deckNeighborhoodIds.has(first)||deckSelectedIds.has(first))||!(deckNeighborhoodIds.has(second)||deckSelectedIds.has(second)))return attrs.road?{...attrs,color:'#19262e',size:.14,zIndex:-1}:{...attrs,hidden:true};
            const other=deckSelectedIds.has(first)?second:first,strong=deckSelectedIds.has(other)||deckLabelIds.has(other);
            return {...attrs,color:strong?'#c1d6e5':'#26333d',size:strong?1.1:.25};
          }
          if(currentView==='decks')return attrs.road?attrs:graphStyle.edgeVisible(attrs.tier,renderer?.getCamera().ratio??1)?attrs:{...attrs,hidden:true};
          if (selected === null || !selectionFocused) {
            if(publicEdition&&mapLayoutMode==='usage'&&(renderer?.getCamera().ratio??1)>.09)return attrs.road||attrs.tier===0?attrs:{...attrs,hidden:true};
            return attrs.road?attrs:graphStyle.edgeVisible(attrs.tier,renderer?.getCamera().ratio??1)?attrs:{...attrs,hidden:true};
          }
          const [a, b] = graph.extremities(id);
          const incident=a===String(selected)||b===String(selected),other=a===String(selected)?b:a;
          if(incident&&neighbors.has(other)){
            const rank=focusRanks.get(other)||20;
            const style=rank<=5?{color:'#c1d6e5',size:1.3,zIndex:30}:rank<=15?{color:'#7895a6',size:.8,zIndex:20}:{color:'#485f6e',size:.45,zIndex:10};
            return {...attrs,...style,curvature:Math.sign(attrs.curvature||1)*.11};
          }
          return attrs.road?{...attrs,color:'#19262e',size:.14,zIndex:-1}:{...attrs,hidden:true};
        }
      });
      renderer.on('afterRender', drawGlyphs);
      renderer.on('clickNode', e => currentView==='decks'?toggleDeckCard(Number(e.node)):selectCard(Number(e.node),true));
      renderer.on('clickStage',()=>{if(currentView==='network')clearSelection();});
      renderer.on('enterNode', ({ node }) => { hovered = Number(node); drawGlyphs(); });
      renderer.on('leaveNode', () => { hovered = null; $('#graph-tooltip').hidden = true; drawGlyphs(); });
      let edgeTier=graphStyle.zoomTier(renderer.getCamera().ratio);
      renderer.getCamera().on('updated',scheduleDetail);
      $('#graph').addEventListener('pointermove', e => {
        if (hovered === null) return;
        const node = data.nodes[hovered], t = $('#graph-tooltip'), r = $('.graph-stage').getBoundingClientRect();
        t.replaceChildren(text('strong', node.name));
        t.hidden = false; t.style.left = Math.max(8, Math.min(e.clientX - r.left + 15, r.width - 275)) + 'px'; t.style.top = Math.min(e.clientY - r.top + 18, r.height - 90) + 'px';
      });
    } catch (error) {
      graphAvailable = false;
      $('#graph').append(text('p', 'WebGL is unavailable. All card data remains accessible in the ranking list.', 'empty-copy'));
      console.warn('WebGL fallback:', error.message);
    }
  }

  function refreshSelectionGraph(){
    if(!graphAvailable||!renderer||!graph.hasNode(String(selected))){makeGraph();return;}
    for(const edge of selectionEdges)if(graph.hasEdge(edge))graph.dropEdge(edge);
    for(const [edge,count] of selectionEdgeCounts)if(graph.hasEdge(edge))graph.setEdgeAttribute(edge,'count',count);
    selectionEdges.clear();selectionEdgeCounts.clear();
    for(const [other,count] of selectedConnections||[]){
      const from=String(selected),to=String(other);if(from===to||!graph.hasNode(to))continue;
      if(graph.hasEdge(from,to)){const edge=graph.edge(from,to);selectionEdgeCounts.set(edge,graph.getEdgeAttribute(edge,'count'));graph.setEdgeAttribute(edge,'count',count);}
      else selectionEdges.add(graph.addEdge(from,to,{type:'curve',curvature:.11,color:'#121b22',size:.1,count,tier:3,road:false}));
    }
    setNeighbors();renderer.refresh();scheduleDetail();renderPanel();
    $('#graph-summary').textContent=data.nodes[selected].name;$('#graph-summary').parentElement.hidden=true;
  }
  async function selectCard(id, focus = false) {
    const request=++selectionRequest,scope=state.commander,version=dataBase;
    selectionFocused=false;selectedConnections=null;publicCommanderContext=null;publicCommanderMode=true;connectionsLoading=true;connectionMessage='';
    detailMode = 'art';
    $('#detail-panel').classList.remove('collapsed'); $('#mobile-panel-toggle').setAttribute('aria-expanded', 'true'); $('#mobile-panel-toggle').textContent = 'Hide card panel';
    selected = id; $('#search').value = '';if(publicEdition){const url=new URL(location.href);url.searchParams.set('card',data.nodes[id].name);history.replaceState(null,'',url);}
    const cached=AtlasInteractions.context(interactionIndex,id,'card');
    if(cached){
      publicRegularConnections=cached.rows;publicCommanderContext=AtlasInteractions.context(interactionIndex,id,'commander');
      selectedConnections=publicCommanderContext?.rows||cached.rows;selectionFocused=true;connectionsLoading=false;
      refreshSelectionGraph();if(focus&&currentView==='network'&&renderer&&graph.hasNode(String(id)))focusNeighborhood(id);return;
    }
    makeGraph();
    if (innerWidth <= 760) $('#detail-panel').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    try{
      const [connections,commanderContext]=await Promise.all([fullConnections(id,scope),loadPublicCommanderContext(id)]);
      if(request!==selectionRequest||selected!==id||scope!==state.commander||version!==dataBase)return;
      publicRegularConnections=connections;publicCommanderContext=commanderContext;selectedConnections=commanderContext?commanderContext.rows:connections;selectionFocused=true;connectionsLoading=false;makeGraph();
      if(focus&&currentView==='network'&&renderer&&graph.hasNode(String(id)))focusNeighborhood(id);
    }catch(error){
      if(request!==selectionRequest)return;
      connectionsLoading=false;connectionMessage=error.message;makeGraph();
    }
  }
  function focusNeighborhood(id) {
    const ids=[String(id),...(publicEdition?[...focusLabels]:[...neighbors]).filter(key=>graph.hasNode(key))];
    const frame=()=>{
      const points=ids.map(key=>renderer.graphToViewport(graph.getNodeAttributes(key)));
      const normalized=ids.map(key=>renderer.getNodeDisplayData(key));
      const spanX=Math.max(...points.map(p=>p.x))-Math.min(...points.map(p=>p.x));
      const spanY=Math.max(...points.map(p=>p.y))-Math.min(...points.map(p=>p.y));
      const width=$('#graph').clientWidth,height=$('#graph').clientHeight,padding=width<760?65:110;
      const ratio=Math.max(.35,Math.min(2,renderer.getCamera().ratio*Math.max(spanX/Math.max(1,width-padding*2),spanY/Math.max(1,height-240))*1.12));
      renderer.getCamera().setState({x:(Math.min(...normalized.map(p=>p.x))+Math.max(...normalized.map(p=>p.x)))/2,y:(Math.min(...normalized.map(p=>p.y))+Math.max(...normalized.map(p=>p.y)))/2,ratio});
      renderer.refresh();
    };
    frame();
    if(publicEdition||ids.length>24)return; // Large neighborhoods light the map; never run N² separation on them.
    const points=ids.map(key=>{
      const point=renderer.graphToViewport(graph.getNodeAttributes(key)),display=renderer.getNodeDisplayData(key);
      return {id:key,...point,radius:Math.max(15,renderer.scaleSize(display.size)+7)};
    });
    for(const point of graphStyle.separateFocusNodes(points,String(id))){
      if(point.id===String(id))continue;
      const position=renderer.viewportToGraph(point);
      graph.mergeNodeAttributes(point.id,{x:position.x,y:position.y});
    }
    renderer.refresh();frame();
  }
  function reducedMotion() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function clearSelection() { if(publicEdition){const url=new URL(location.href);url.searchParams.delete('card');history.replaceState(null,'',url);}selectionRequest++;selected = null; selectionFocused=false;selectedConnections=null;connectionsLoading=false;connectionMessage='';$('#search').value = ''; makeGraph(); }

  function rankingRow(id, count, rank, pair = false) {
    const node = data.nodes[id], b = button('', () => selectCard(id, true), 'ranking-row');
    b.classList.toggle('selected', id === selected);
    b.append(text('span', rank || '', 'rank-index'));
    const title = text('span', node.name, 'rank-name');
    title.append(text('small', pair ? `In ${pct(count, stats.counts.get(selected))} of this card’s decks` : `${node.type} · mana value ${node.manaValue}`, ''));
    const bar = document.createElement('span'); bar.className = 'bar'; const fill = document.createElement('span'); fill.style.width = pct(count, scopeTotal); bar.append(fill); title.append(bar);
    b.append(title, text('span', count + '/' + scopeTotal, 'rank-value'));
    return b;
  }

  let detailMode = 'art';
  let pairingMode = 'distinctive';
  const faceIndexes = new Map();
  function renderPanel() {
    const body = $('#panel-body'); body.replaceChildren();
    if(publicEdition){document.body.classList.toggle('has-card',selected!==null);document.body.classList.toggle('has-search',Boolean($('#search').value.trim()));}
    const q = $('#search').value.trim().toLowerCase();
    $('#back-ranking').hidden = selected === null && !q;
    if (q || selected === null) {
      $('#panel-title').textContent = q ? 'Search results' : publicEdition?'Find your next connection':'Usage ranking';
      if(publicEdition&&!q){body.append(text('p','Explore the cards people play together. Choose a card to trace its neighborhood.','public-intro'));const starters=document.createElement('div');starters.className='public-starters';for(const name of ['Tam, the Possibility','Etali, Primal Conqueror','Choco, Seeker of Paradise']){const id=data.nodes.findIndex(c=>c.name.split(' // ')[0]===name);if(id>=0)starters.append(button(name,()=>selectCard(id,true)));}body.append(starters);return;}
      const ids = stats.eligible.filter(id => {
        const c = data.nodes[id]; return graphStyle.cardMatchesFilters(c,state.types,state.manas)&&(!q || AtlasDeckAnalysis.titleSearchRank(c.name,q)>=0);
      });
      if(q)ids.sort((a,b)=>AtlasDeckAnalysis.titleSearchRank(data.nodes[a].name,q)-AtlasDeckAnalysis.titleSearchRank(data.nodes[b].name,q)||data.nodes[a].name.localeCompare(data.nodes[b].name));
      for (const id of ids.slice(0, q ? 80 : 40)) body.append(rankingRow(id, stats.counts.get(id), stats.rank.get(id)));
      if (!ids.length) body.append(text('p', scopeTotal ? 'No matching card titles. Try another name or clear the card filters.' : 'No card lists collected for this commander yet.', 'empty-copy'));
      return;
    }
    const c = data.nodes[selected]; $('#panel-title').textContent = 'Card detail';
    const modes = document.createElement('div'); modes.className = 'detail-mode-controls'; modes.setAttribute('aria-label', 'Card display');
    for (const [mode,label] of [['art','Artwork'],['card','Printed card']]) {
      const control = button(label, () => { detailMode=mode;renderPanel(); });control.setAttribute('aria-pressed',String(detailMode===mode));modes.append(control);
    }
    modes.append(button('Close',clearSelection));body.append(modes);
    const art = document.createElement('div'); art.className = 'art-detail-hero ' + (detailMode === 'card' ? 'printed-mode' : 'artwork-mode');
    let faceIndex = faceIndexes.get(c.id) || 0;
    const image = document.createElement('img'); image.className = 'card-art'; image.loading = 'eager';
    const credit = text('span', '', 'art-credit');
    const overlay = document.createElement('div');overlay.className='art-detail-overlay';
    const heroTitle=text('h2','', 'art-detail-title');
    const heroMana=document.createElement('div');heroMana.className='hero-mana';
    const heroType=text('p','', 'art-detail-type');
    const top=document.createElement('div');top.className='hero-pairings detail-bottom-pairings';top.append(text('h3','Top 10 pairings'));
    {
      if(publicCommanderContext){const roles=document.createElement('div');roles.className='public-pair-tabs';roles.setAttribute('aria-label','Card role');for(const [value,label] of [[true,'Commander decks'],[false,'As a card']]){const control=button(label,()=>{publicCommanderMode=value;selectedConnections=value?publicCommanderContext.rows:publicRegularConnections;makeGraph();});control.setAttribute('aria-pressed',String(publicCommanderMode===value));roles.append(control);}top.append(roles,text('p',publicCommanderMode?nf.format(publicCommanderContext.total)+' complete decks led by this commander.':nf.format(stats.counts.get(selected)||0)+' decks including this card outside the commander slot.','pairing-caption'));}
      const modes=document.createElement('div');modes.className='public-pair-tabs';modes.setAttribute('aria-label','Pairing ranking');
      for(const [value,label] of [['distinctive','Distinctive'],['count','Most played'],['cosine','Similar usage']]){const control=button(label,()=>{pairingMode=value;setNeighbors();renderer?.refresh();renderPanel();});control.setAttribute('aria-pressed',String(pairingMode===value));modes.append(control);}top.append(modes);
      const rows=rankedSelectionConnections().slice(0,10);
      top.append(text('p',pairingMode==='distinctive'?'Unusually frequent companions, adjusted for popularity and sample size.':pairingMode==='cosine'?'Shared deck appearances adjusted for each card’s popularity.':'The cards appearing together most often.','pairing-caption'));
      for(const r of rows){const row=button('',()=>selectCard(r.id,true),'hero-pair');const label=pairingMode==='distinctive'?r.lift.toFixed(1)+'× expected':pairingMode==='cosine'?(r.score*100).toFixed(1)+'% similar':nf.format(r.count)+' decks';const name=text('span',data.nodes[r.id].name);name.append(text('small',nf.format(r.count)+' shared decks'));row.append(name,text('span',label));row.title=pairingMode==='distinctive'?'Shared-deck rate divided by this partner’s overall inclusion rate; ranked with cosine and support smoothing.':'';top.append(row);}
      if(!rows.length)top.append(text('p',connectionsLoading?'Finding distinctive connections…':pairingMode==='distinctive'?'Not enough evidence for distinctive pairings yet. Try Most played.':'No pairings in this sample.','empty-copy'));
    }
    overlay.append(heroTitle,heroMana,heroType);
    const updateFace = () => {
      const f=c.faces?.[faceIndex];
      const source = detailMode==='art' ? f?.art : f?.image;
      image.hidden=!source;
      if(source){image.src=source;image.alt=detailMode==='art'?(f.name+' artwork'):(f.name+' printed card');}
      else { art.classList.add('image-unavailable'); if(!art.querySelector('.art-fallback'))art.prepend(text('div',detailMode==='art'?'Artwork crop unavailable':'Printed card unavailable','art-fallback')); }
      heroTitle.textContent=f?.name||c.name;heroMana.replaceChildren(mana(f?.manaCost||c.manaCost));heroType.textContent=f?.typeLine||c.typeLine;
      credit.textContent=f?.artist?'Illustration by '+f.artist:'';
    };
    image.onerror=()=>{image.hidden=true;art.classList.add('image-unavailable');if(!art.querySelector('.art-fallback'))art.prepend(text('div','Artwork unavailable','art-fallback'));};
    art.append(image,overlay);updateFace();body.append(art);
    const artMeta=document.createElement('div');artMeta.className='art-detail-meta';artMeta.append(credit);
    if(c.faces?.length>1)artMeta.append(button('Show other face',()=>{faceIndex=(faceIndex+1)%c.faces.length;faceIndexes.set(c.id,faceIndex);art.classList.remove('image-unavailable');art.querySelector('.art-fallback')?.remove();updateFace();drawCardText();}));
    if(c.edhrec)artMeta.append(anchor('EDHREC',c.edhrec));body.append(artMeta);
    const content = document.createElement('div'); content.className = 'card-content';
    const drawCardText = () => {
      content.replaceChildren();
      const f = c.faces?.[faceIndex] || c;
      const title = document.createElement('div'); title.className = 'card-title'; title.append(text('h2', f.name || c.name), mana(f.manaCost || c.manaCost)); content.append(title);
      content.append(text('p', f.typeLine || c.typeLine, 'card-type'));
      content.append(text('p', `Mana value ${c.manaValue} · Identity ${c.identity.length ? c.identity.join('/') : 'colorless'}`, 'card-cost-note'));
      content.append(text('p', `Card colors: ${colorName(c.colors)} · Commander identity: ${colorName(c.identity)}`, 'card-cost-note'));
      const tokens = (f.manaCost || c.manaCost || '').match(/\{[^}]+\}/g);
      if (tokens) content.append(text('p', 'Printed casting cost: ' + tokens.join(' '), 'card-cost-note'));
      content.append(text('div', f.rules || c.rules || 'No rules text.', 'rules'));
      const traits = document.createElement('div'); traits.className = 'traits';
      for (const k of [...new Set([...(c.keywords || []), ...(c.subtypes || [])])]) traits.append(text('span', k, 'trait'));
      if (f.power != null || c.power != null) traits.append(text('span', `${f.power ?? c.power} / ${f.toughness ?? c.toughness}`, 'trait'));
      if (f.loyalty || c.loyalty) traits.append(text('span', 'Loyalty ' + (f.loyalty || c.loyalty), 'trait'));
      if (c.producedMana?.length) traits.append(text('span', 'Produces ' + c.producedMana.join('/'), 'trait'));
      if (c.legalities?.commander) traits.append(text('span', 'Commander: ' + c.legalities.commander, 'trait'));
      content.append(traits);
      const metrics = document.createElement('div'); metrics.className = 'card-stats';
      const presentCount=interactionIndex?.cards?.[selected]?.[0]??(deckMatrixVersion===dataBase&&deckPostings?deckPostings.get(selected)?.length||0:(stats.counts.get(selected)||0)+(publicCommanderContext?.total||0));
      for (const [value, label] of [[nf.format(presentCount), 'decks'], [pct(presentCount, scopeTotal), 'inclusion'], ['#' + (stats.rank.get(selected) || '—'), 'scope usage rank'], [nf.format(c.commanderCount ?? stats.commanderUse.get(selected)?.size ?? 0), 'represented commanders']]) {
        const d = document.createElement('div'); d.append(text('strong', value), text('span', label)); metrics.append(d);
      }
      content.append(metrics);
    };
    drawCardText(); body.append(content);if(publicEdition)body.append(top);
    const ch = document.createElement('div'); ch.className = 'subhead'; ch.append(text('h3', 'Commander representation')); body.append(ch);
    for (const [slug, n] of [...(stats.commanderUse.get(selected) || [])].sort((a, b) => b[1] - a[1]).slice(0, 10)) {
      const row = document.createElement('div'); row.className = 'plain-row'; row.append(text('span', commandersBySlug.get(slug)?.name || slug), text('span', `${n} decks`)); body.append(row);
    }
    const tags = [...(stats.tags.get(selected) || [])].sort((a, b) => b[1] - a[1]).slice(0, 8);
    const th = document.createElement('div'); th.className = 'subhead'; th.append(text('h3', 'Associated deck tags')); body.append(th);
    if (!tags.length) body.append(text('p', 'No deck tags recorded in this sample.', 'empty-copy'));
    for (const [tag, n] of tags) { const row = document.createElement('div'); row.className = 'plain-row'; row.append(text('span', tag), text('span', n + ' decks')); body.append(row); }
    const links = document.createElement('div'); links.className = 'card-links';
    if (c.url) links.append(anchor('Scryfall card details', c.url));
    links.append(button(deckSelectedIds.has(selected)?'Open your deck':'Add to your deck', () => {toggleDeckCard(selected);showView('decks');})); body.append(links);if(!publicEdition)body.append(top);
  }

  let deckRequest = 0;
  async function loadDeckMatrix(){
    if(deckMatrix&&deckMatrixVersion===dataBase)return;
    if(deckIndexPromise?.version===dataBase)return deckIndexPromise.promise;
    const version=dataBase,path=data.deckCardIndex;
    if(!path)throw Error('The deck explorer index is not available in this snapshot yet. Reload to get the latest dataset.');
    const promise=(async()=>{
      let payload;
      if(path.endsWith('.bin'))payload=await MTGUniverseData.deckIndex(version+path);
      else{
      const response=await fetchAsset(version+path,{cache:'no-cache'});
      if(!response.ok)throw Error('Could not load the deck explorer index.');
      const bytes=new Uint8Array(await response.arrayBuffer());
      payload=bytes[0]===31&&bytes[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(bytes));
      }
      if(version!==dataBase)return;
      if(payload.deckCount!==data.coverage.collectedDecks||payload.decks.length!==payload.deckCount)throw Error('The deck index does not match this dataset version.');
      deckMatrix=payload.decks;deckPostings=AtlasDeckAnalysis.buildPostings(deckMatrix);deckMatrixVersion=version;
    })();
    deckIndexPromise={version,promise};
    try{await promise;}catch(error){if(deckIndexPromise?.promise===promise)deckIndexPromise=null;throw error;}
  }

  let autoFillBusy=false,autoFillUndo=false;
  function syncAutoFill(){
    const total=[...draftQuantities.values()].reduce((a,b)=>a+b,0)+[...draftMissing.values()].reduce((a,b)=>a+b,0);
    const control=$('#draft-auto-fill');control.disabled=autoFillBusy||draftCommanderId===null||total>=100||!data.autoFillIndex;control.title=!data.autoFillIndex?'Auto-fill will be available after a compatible dataset publishes.':draftCommanderId===null?'Choose your commander first.':'';
    control.textContent=autoFillBusy?'Building deck…':'Auto-fill deck';
  }
  async function autoFillDraft(){
    if(autoFillBusy)return;
    const before=draftSnapshot(),owner=activeDeckId,version=dataBase,commander=draftCommanderId;
    const status=$('#auto-fill-status');
    if(draftMissing.size){status.textContent='Resolve unavailable card names before auto-fill.';return;}
    autoFillBusy=true;syncAutoFill();status.textContent='Loading decks led by your commander…';
    try{
      if(!data.autoFillIndex)throw Error('Auto-fill is unavailable in this snapshot. Wait for the next dataset publication.');
      const manifest=await readJSON('data/'+data.autoFillIndex),entry=manifest.commanders[String(commander)];
      if(!entry||entry.deckCount<5)throw Error('Auto-fill needs at least five complete decks led by this commander.');
      const folder=data.autoFillIndex.slice(0,data.autoFillIndex.lastIndexOf('/')+1);
      const response=await fetchAsset(version+folder+entry.path,{cache:'no-cache'});if(!response.ok)throw Error('Could not load commander decks. Try again.');
      const bytes=new Uint8Array(await response.arrayBuffer());
      const payload=bytes[0]===31&&bytes[1]===139?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json():JSON.parse(new TextDecoder().decode(bytes));
      await new Promise(resolve=>requestAnimationFrame(resolve));
      const result=AtlasAutoFill.generate(data.nodes,payload,commander,new Map([...deckSelectedIds].map(id=>[id,draftQuantities.get(id)||1])));
      if(owner!==activeDeckId||version!==dataBase||JSON.stringify(before)!==JSON.stringify(draftSnapshot()))throw Error('Your deck or dataset changed. Click Auto-fill again.');
      draftUndo=before;autoFillUndo=true;deckSelectedIds.clear();draftQuantities.clear();for(const [id,q] of result.cards){deckSelectedIds.add(id);draftQuantities.set(id,q);}
      saveDraft();updateDeckExplorer();$('#draft-undo').textContent='Undo auto-fill';
      status.textContent=`Completed to 100 cards using ${nf.format(result.sampleSize)} source decks from ${nf.format(result.cohortSize)} commander decks. ${result.lands} lands, including ${result.basics} basics. `+Object.entries(result.types).map(([t,n])=>`${t}: ${n}`).join(' · ');
    }catch(error){status.textContent=error.message;}finally{autoFillBusy=false;syncAutoFill();}
  }

  function draftSnapshot(){
    return {version:1,name:$('#draft-name').value||'Untitled deck',commander:draftCommanderId===null?draftMissingCommander:data.nodes[draftCommanderId].name,mode:inspirationMode,cards:[...[...deckSelectedIds].map(id=>[data.nodes[id].name,draftQuantities.get(id)||1]),...draftMissing]};
  }
  function readLibrary(){try{return JSON.parse(localStorage.getItem(LIBRARY_KEY)||'null');}catch(error){return null;}}
  function persistLibrary(){
    try{localStorage.setItem(LIBRARY_KEY,JSON.stringify(deckLibrary));$('#draft-save-status').textContent='All changes saved in this browser';return true;}
    catch(error){$('#draft-save-status').textContent='Browser storage unavailable. Export your deck to keep a copy.';return false;}
  }
  function initializeDeckLibrary(){
    let legacy=null;try{legacy=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');}catch(error){}
    deckLibrary=AtlasDeckLibrary.migrateLibrary(readLibrary(),legacy,crypto.randomUUID(),new Date().toISOString());activeDeckId=deckLibrary.activeId;
    restoreDraft(deckLibrary.decks.find(d=>d.id===activeDeckId).snapshot);persistLibrary();renderDeckLibrary();
    $('#library-search').oninput=renderDeckLibrary;
    $('#library-import').onclick=()=>$('#library-import-file').click();
    $('#library-import-file').onchange=async()=>{const file=$('#library-import-file').files[0];if(!file)return;try{if(file.size>1000000)throw Error('Choose a deck text file smaller than 1 MB.');const snapshot=AtlasDeckLibrary.importDeckText(await file.text(),file.name);createSavedDeck(false,snapshot);$('#library-import-status').textContent='Imported '+snapshot.name;}catch(error){$('#library-import-status').textContent=error.message;}finally{$('#library-import-file').value='';}};
    $('#library-new').onclick=()=>createSavedDeck(false);$('#library-duplicate').onclick=()=>createSavedDeck(true);
    window.addEventListener('storage',event=>{if(event.key===LIBRARY_KEY){const latest=readLibrary();if(latest?.version===2){deckLibrary=latest;renderDeckLibrary();}}});
  }
  function renderDeckLibrary(){
    const root=$('#library-list');root.replaceChildren();if(!deckLibrary)return;
    const q=$('#library-search').value.trim().toLowerCase();
    const entries=deckLibrary.decks.filter(d=>(d.snapshot.name+' '+(d.snapshot.commander||'')).toLowerCase().includes(q)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
    for(const entry of entries){
      const cardCount=entry.snapshot.cards.reduce((n,c)=>n+(Number(c[1])||1),0),control=button('',()=>loadSavedDeck(entry.id),'library-deck');control.dataset.deckId=entry.id;control.setAttribute('aria-pressed',String(entry.id===activeDeckId));
      control.append(text('strong',entry.snapshot.name||'Untitled deck'),text('small',`${cardCount} ${cardCount===1?'card':'cards'}${entry.snapshot.commander?' · '+entry.snapshot.commander:''}`),text('small','Updated '+compactDate(entry.updatedAt)));root.append(control);
    }
    if(!entries.length)root.append(text('p','No saved decks match your search.','empty-copy'));
  }
  function saveDraft(){
    if(!deckLibrary||!activeDeckId)return;
    const latest=readLibrary();if(latest?.version===2)deckLibrary=latest;
    deckLibrary=AtlasDeckLibrary.saveDeck(deckLibrary,activeDeckId,draftSnapshot(),new Date().toISOString());persistLibrary();renderDeckLibrary();
  }
  function loadSavedDeck(id){
    saveDraft();const entry=deckLibrary.decks.find(d=>d.id===id);if(!entry)return;
    activeDeckId=id;deckLibrary.activeId=id;restoreDraft(entry.snapshot);draftUndo=null;deckPage=0;selectedDeck=null;
    $('#deck-card-search').value='';$('#deck-card-results').replaceChildren();persistLibrary();renderDeckLibrary();updateDeckExplorer();
  }
  function createSavedDeck(duplicate,imported=null){
    saveDraft();const snapshot=imported||(duplicate?draftSnapshot():{name:'Untitled deck',commander:'',cards:[],mode:'similar'});
    if(duplicate)snapshot.name+=' (copy)';
    activeDeckId=crypto.randomUUID();deckLibrary=AtlasDeckLibrary.createDeck(deckLibrary,activeDeckId,snapshot,new Date().toISOString());
    restoreDraft(snapshot);draftUndo=null;deckPage=0;selectedDeck=null;$('#library-search').value='';$('#deck-card-search').value='';$('#deck-card-results').replaceChildren();persistLibrary();renderDeckLibrary();updateDeckExplorer();$('#draft-name').focus();
  }
  function restoreDraft(snapshot){
    $('#auto-fill-status').textContent='';
    if(!snapshot){try{snapshot=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');}catch(error){return;}}
    if(!snapshot||!Array.isArray(snapshot.cards))return;
    deckSelectedIds.clear();draftQuantities.clear();draftMissing.clear();
    for(const entry of snapshot.cards){
      if(!Array.isArray(entry)||typeof entry[0]!=='string')continue;
      const [name,quantity]=entry,id=nameToIndex.get(name),qty=Math.max(1,Math.min(99,Math.floor(Number(quantity)||1)));
      if(id===undefined){draftMissing.set(name,qty);continue;}
      deckSelectedIds.add(id);draftQuantities.set(id,allowsCopies(data.nodes[id])?qty:1);
    }
    draftCommanderId=nameToIndex.get(snapshot.commander)??null;draftMissingCommander=draftCommanderId===null?(snapshot.commander||''):'';
    if(draftCommanderId!==null&&!deckSelectedIds.has(draftCommanderId))draftCommanderId=null;
    inspirationMode=snapshot.mode==='exact'?'exact':'similar';$('#draft-name').value=snapshot.name||'Untitled deck';$('#draft-save-status').textContent='Restored from this browser';
  }
  function allowsCopies(card){return card.basic||/any number of cards named/i.test(card.rules||'');}
  function commanderCandidate(card){return /legendary/i.test(card.typeLine||'')&&/creature/i.test(card.typeLine||'')||/can be your commander/i.test(card.rules||'');}
  function draftColorFits(card){return draftCommanderId===null||(card.identity||[]).every(c=>(data.nodes[draftCommanderId].identity||[]).includes(c));}
  function renderDraftMetrics(){
    const cards=[...deckSelectedIds].map(id=>({id,card:data.nodes[id],qty:draftQuantities.get(id)||1}));
    const total=cards.reduce((n,c)=>n+c.qty,0)+[...draftMissing.values()].reduce((a,b)=>a+b,0);
    const root=$('#draft-metrics');root.replaceChildren(text('strong',`${total} / 100 cards`));
    const lands=cards.filter(c=>c.card.type==='Land').reduce((n,c)=>n+c.qty,0),spells=cards.filter(c=>c.card.type!=='Land');
    const spellCount=spells.reduce((n,c)=>n+c.qty,0),average=spells.reduce((n,c)=>n+c.qty*(c.card.manaValue||0),0)/Math.max(spellCount,1);
    root.append(text('p',`${lands} lands · ${spellCount} nonlands · ${average.toFixed(1)} average mana value`,'deck-info'));
    const curve=Array(7).fill(0);for(const c of spells)curve[Math.min(6,Math.floor(c.card.manaValue||0))]+=c.qty;
    const chart=document.createElement('div');chart.className='draft-curve';chart.setAttribute('aria-label','Mana curve');
    curve.forEach((count,i)=>{const bar=document.createElement('div');bar.setAttribute('aria-label',`Mana value ${i===6?'6 or more':i}: ${count} cards`);bar.append(text('small',String(count)));const fill=text('i','');fill.style.height=(count?Math.max(3,count/Math.max(...curve,1)*36):0)+'px';bar.append(fill,text('span',i===6?'6+':i));chart.append(bar);});root.append(chart);
    const types=TYPES.map(type=>[type,cards.filter(c=>c.card.type===type).reduce((n,c)=>n+c.qty,0)]).filter(([,count])=>count);
    root.append(text('p',types.map(([type,count])=>`${type} ${count}`).join(' · '),'deck-info'));
    const effects={Draw:/draw[^.]*card/i,Mana:/add\s+\{|search[^.]*library[^.]*land|create[^.]*treasure/i,Interaction:/counter target|destroy target|exile target/i,Recursion:/return[^.]*graveyard|cast[^.]*graveyard/i};
    const roles=Object.entries(effects).map(([role,pattern])=>[role,spells.filter(c=>pattern.test(c.card.rules||'')&&!(role==='Interaction'&&/return that card[^.]*battlefield/i.test(c.card.rules||''))).reduce((n,c)=>n+c.qty,0)]).filter(([,count])=>count);
    if(roles.length){const hints=text('p','Role hints: '+roles.map(([role,count])=>`${role} ${count}`).join(' · '),'deck-info');hints.title='Estimated from card rules. Cards may fill several roles.';root.append(hints);}

    const select=$('#draft-commander');select.replaceChildren();const empty=document.createElement('option');empty.value='';empty.textContent='Choose from your cards';select.append(empty);
    for(const c of cards.filter(c=>commanderCandidate(c.card))){const option=document.createElement('option');option.value=c.id;option.textContent=c.card.name;select.append(option);}
    select.value=draftCommanderId===null?'':String(draftCommanderId);
    const outside=cards.filter(c=>!draftColorFits(c.card));
    root.append(text('p',draftCommanderId===null?'Choose a commander to check color identity.':outside.length?`Outside commander color identity: ${outside.map(c=>c.card.name).join(', ')}`:'All chosen cards fit your commander’s color identity.','draft-legality'));
    const illegal=cards.filter(c=>c.card.legalities?.commander&&c.card.legalities.commander!=='legal');
    if(illegal.length)root.append(text('p','Not Commander legal in this card snapshot: '+illegal.map(c=>c.card.name).join(', '),'draft-legality'));
    if(draftMissing.size)root.append(text('p',`${draftMissing.size} saved card names are unavailable in this snapshot. They are retained in your export.`,'draft-legality'));
    $('#draft-undo').hidden=!draftUndo;$('#draft-undo').textContent=autoFillUndo?'Undo auto-fill':'Undo clear';syncAutoFill();
  }
  function renderDeckSelection(){
    const root=$('#deck-selected-cards');root.replaceChildren();
    for(const id of deckSelectedIds){
      const card=data.nodes[id],row=document.createElement('div');row.className='draft-card-row';
      const chip=button('',()=>removeDraftCard(id),'deck-selected-chip');chip.setAttribute('aria-label','Remove '+card.name);chip.dataset.cardId=id;
      const dot=text('i','');dot.style.background=nodeColor(card);chip.append(dot,text('span',card.name+(draftCommanderId===id?' · Commander':'')),text('span','×'));row.append(chip);
      if(allowsCopies(card)){const count=text('span',String(draftQuantities.get(id)||1)),minus=button('−',()=>changeDraftQuantity(id,-1),'draft-quantity'),plus=button('+',()=>changeDraftQuantity(id,1),'draft-quantity');minus.setAttribute('aria-label','Remove one '+card.name);plus.setAttribute('aria-label','Add one '+card.name);row.append(minus,count,plus);}
      root.append(row);
    }
    if(!deckSelectedIds.size)root.append(text('p','Your deck is empty. Add a card to begin.','empty-copy'));
    $('#deck-clear-cards').disabled=deckSelectedIds.size===0&&draftMissing.size===0;renderDraftMetrics();
    $('#inspiration-similar').setAttribute('aria-pressed',String(inspirationMode==='similar'));$('#inspiration-exact').setAttribute('aria-pressed',String(inspirationMode==='exact'));
  }
  function toggleDeckCard(id){
    if(!data.nodes[id])return;
    if(deckSelectedIds.has(id)){if(data.nodes[id].basic)changeDraftQuantity(id,1);return;}
    deckSelectedIds.add(id);draftQuantities.set(id,1);
    $('#deck-card-search').value='';$('#deck-card-results').replaceChildren();
    deckPage=0;selectedDeck=null;saveDraft();updateDeckExplorer();
  }
  function removeDraftCard(id){
    deckSelectedIds.delete(id);draftQuantities.delete(id);if(draftCommanderId===id)draftCommanderId=null;
    deckPage=0;selectedDeck=null;saveDraft();updateDeckExplorer();
  }
  function changeDraftQuantity(id,delta){
    const qty=(draftQuantities.get(id)||1)+delta;if(qty<1){removeDraftCard(id);return;}
    draftQuantities.set(id,Math.min(99,qty));saveDraft();renderDeckSelection();
  }
  function clearDeckCards(){autoFillUndo=false;draftUndo=draftSnapshot();deckSelectedIds.clear();draftQuantities.clear();draftMissing.clear();draftCommanderId=null;draftMissingCommander='';deckPage=0;selectedDeck=null;saveDraft();updateDeckExplorer();}
  function exportDraft(){
    const draft=draftSnapshot(),lines=[];
    if(draft.commander)lines.push('// Commander','1 '+draft.commander,'');
    lines.push('// Main deck');for(const [name,qty] of draft.cards)if(name!==draft.commander)lines.push(`${qty} ${name}`);
    const url=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=(draft.name.replace(/[^a-z0-9 _-]/gi,'').trim()||'MTG Universe deck')+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function renderDeckSearch(){
    const root=$('#deck-card-results'),q=$('#deck-card-search').value.trim().toLowerCase();root.replaceChildren();if(q.length<2)return;
    const ids=data.nodes.map((c,id)=>id).filter(id=>data.nodes[id].name.toLowerCase().includes(q)).sort((a,b)=>Number(data.nodes[b].name.toLowerCase().startsWith(q))-Number(data.nodes[a].name.toLowerCase().startsWith(q))).slice(0,10);
    for(const id of ids){
      const added=deckSelectedIds.has(id)&&!data.nodes[id].basic,control=button('',()=>toggleDeckCard(id),'deck-add-result');
      control.setAttribute('aria-label',(added?'Added ':'Add ')+data.nodes[id].name);control.disabled=added;
      const dot=text('i','');dot.style.background=nodeColor(data.nodes[id]);control.append(dot,text('span',data.nodes[id].name),text('span',added?'✓':'+'));root.append(control);
    }
    if(!ids.length)root.append(text('p','No matching cards in the collected dataset.','empty-copy'));
  }

  function initializeRecommendationFilters(){
    const colorLabels={W:'White',U:'Blue',B:'Black',R:'Red',G:'Green',C:'Colorless'};
    for(const [selector,values,options] of [
      ['#recommendation-types',recommendationTypes,[['','All types'],...TYPES.filter(t=>t!=='Other').map(t=>[t,t==='Sorcery'?'Sorceries':t+'s'])]],
      ['#recommendation-colors',recommendationColors,[['','All colors'],...Object.entries(colorLabels)]]
    ]){
      const root=$(selector);root.replaceChildren();
      for(const [value,label] of options){
        const control=button(label,()=>{if(!value)values.clear();else if(values.has(value))values.delete(value);else values.add(value);syncRecommendationFilters();renderDeckRecommendations();},'filter-chip');
        control.dataset.value=value;control.setAttribute('aria-pressed',String(!value));
        if(selector==='#recommendation-colors'&&value){const pip=text('i','');pip.style.background=PALETTE[value]||'#a2adb5';pip.className='recommendation-color-dot';control.prepend(pip);}
        root.append(control);
      }
    }
    syncRecommendationFilters();
  }
  function syncRecommendationFilters(){
    for(const [selector,values] of [['#recommendation-types',recommendationTypes],['#recommendation-colors',recommendationColors]])
      for(const control of $(selector).querySelectorAll('button'))control.setAttribute('aria-pressed',String(control.dataset.value?values.has(control.dataset.value):values.size===0));
  }

  function renderDeckRecommendations(){
    const root=$('#deck-recommendation-list');root.replaceChildren();
    $('#deck-recommendation-note').textContent=![...deckSelectedIds].some(id=>!data.nodes[id].basic)?'Common starting points across the collected decks. Add cards to personalize suggestions.':inspirationMode==='similar'?'Used in the closest source decks. Click a suggestion to add it to your deck.':'Actual inclusion in decks containing all your nonbasic cards. Click a suggestion to add it.';
    const aggregate=!data.deckCardIndex;
    if(aggregate)$('#deck-recommendation-note').textContent='Based on aggregate pairings with your draft. Click a suggestion to add it.';
    const eligible=deckRecommendations.filter(c=>AtlasDeckAnalysis.recommendationMatches(data.nodes[c.id],recommendationTypes,recommendationColors)&&draftColorFits(data.nodes[c.id])&&data.nodes[c.id].legalities?.commander==='legal');
    deckNeighborhoodIds.clear();for(const c of eligible.slice(0,120))deckNeighborhoodIds.add(c.id);scheduleDetail();
    const candidates=eligible.slice(0,20);
    $('#recommendation-filter-status').textContent=`Showing ${candidates.length} of ${nf.format(eligible.length)} suggestions. Filters affect suggestions only.`;
    for(const {id,count} of candidates){
      const control=button('',()=>toggleDeckCard(id),'deck-recommendation');
      control.dataset.cardId=id;
      control.setAttribute('aria-label',`Add ${data.nodes[id].name}`);
      const icon=text('i','');icon.className='ms ms-'+data.nodes[id].type.toLowerCase();icon.style.color=nodeColor(data.nodes[id]);icon.setAttribute('aria-hidden','true');
      const name=text('span',data.nodes[id].name);name.append(text('small',data.nodes[id].type));
      control.append(icon,name);
      if(aggregate)control.append(text('small',`Pairs with ${count} draft ${count===1?'card':'cards'}`));
      else control.append(text('span',pct(count,deckMatchRefs.length)),text('small',`${nf.format(count)}/${nf.format(deckMatchRefs.length)}`));
      root.append(control);
    }
    if(!candidates.length)root.append(text('p',aggregate?(deckRecommendations.length?'No suggestions match your filters.':'Add a nonbasic card with atlas pairings to get suggestions.'):deckMatchRefs?.length?'No suggestions match these filters and your commander. Change or clear a filter.':'There are no matching decks to recommend from.','empty-copy'));
  }

  async function updateDeckExplorer(){
    const request=++deckExplorerRequest,version=dataBase,criteria=new Set([...deckSelectedIds].filter(id=>!data.nodes[id].basic));
    deckExplorerLoading=true;renderDeckSelection();$('#deck-explorer-status').textContent='Finding decks and shared cards…';
    if(currentView==='decks')makeGraph();
    if(!data.deckCardIndex){
      const suggestions=new Map();
      for(const seed of criteria){
        const role=seed===draftCommanderId?'commander':'card';
        const context=AtlasInteractions.context(interactionIndex,seed,role)||AtlasInteractions.context(interactionIndex,seed,'card');
        for(const [id,shared] of context?.rows||[]){
          const card=data.nodes[id];
          if(!card||card.basic||criteria.has(id)||!draftColorFits(card)||card.legalities?.commander!=='legal')continue;
          const suggestion=suggestions.get(id)||{id,count:0,score:0};
          suggestion.count++;
          suggestion.score+=shared/Math.max(1,context.total);
          suggestions.set(id,suggestion);
        }
      }
      deckRecommendations=[...suggestions.values()].sort((a,b)=>b.score-a.score||b.count-a.count||a.id-b.id);
      deckRelatedCounts=new Map(deckRecommendations.map(({id,count})=>[id,count]));
      deckLabelIds=new Set(deckRecommendations.slice(0,6).map(({id})=>id));
      deckMatchRefs=[];deckExplorerLoading=false;
      $('#deck-explorer-status').textContent='Suggestions use aggregate card pairings.';
      renderDeckRecommendations();renderDecks();if(currentView==='decks')makeGraph();
      return;
    }
    try{
      await loadDeckMatrix();
      if(request!==deckExplorerRequest||version!==dataBase)return;
      let totalCandidates=0;deckSimilarity=new Map();
      if(inspirationMode==='exact')deckMatchRefs=AtlasDeckAnalysis.matchingDecks(criteria,deckPostings,deckMatrix.length);
      else{const nearest=AtlasDeckAnalysis.similarDecks(criteria,deckPostings,deckMatrix,240);deckMatchRefs=nearest.rows.map(r=>r.ordinal);deckSimilarity=new Map(nearest.rows.map(r=>[r.ordinal,r]));totalCandidates=nearest.totalCandidates;}
      deckRecommendations=AtlasDeckAnalysis.recommendations(deckMatrix,deckMatchRefs,criteria,data.nodes.length);
      deckRelatedCounts=new Map(deckRecommendations.filter(c=>draftColorFits(data.nodes[c.id])&&data.nodes[c.id].legalities?.commander==='legal').map(c=>[c.id,c.count]));
      if(deckMatchRefs.length)for(const id of criteria)deckRelatedCounts.set(id,deckMatchRefs.length);
      deckLabelIds=new Set(deckRecommendations.filter(c=>deckRelatedCounts.has(c.id)).slice(0,6).map(c=>c.id));deckExplorerLoading=false;
      $('#deck-explorer-status').textContent=!criteria.size?'Add nonbasic cards to discover source decks. Basic-land quantities do not affect matching.':inspirationMode==='exact'?`${nf.format(deckMatchRefs.length)} decks contain all ${criteria.size} nonbasic choices.`:`${nf.format(deckMatchRefs.length)} closest decks from ${nf.format(totalCandidates)} sharing a card. Ranked by shared cards, with more weight on distinctive choices.`;
      renderDeckRecommendations();renderDecks();if(currentView==='decks')makeGraph();
    }catch(error){
      if(request!==deckExplorerRequest)return;
      deckExplorerLoading=false;deckMatchRefs=[];deckRelatedCounts=new Map();deckRecommendations=[];
      $('#deck-explorer-status').replaceChildren(text('span',error.message),button('Retry',()=>updateDeckExplorer()));
      renderDeckRecommendations();renderDecks();if(currentView==='decks')makeGraph();
    }
  }

  async function renderDecks() {
    const request = ++deckRequest;
    const version=dataBase;
    if(!data.deckCardIndex){
      $('#decks-summary').textContent='Source decks unavailable';
      $('#deck-list').replaceChildren(text('p','Individual decklists are private in this release. Use the card suggestions above for inspiration.','empty-copy'));
      $('#deck-detail').hidden=true;
      $('#deck-discovery').hidden=false;
      return;
    }
    try {
    const refs=deckMatchRefs||[];
    const maxPage = Math.max(0, Math.ceil(refs.length / 12) - 1); deckPage = Math.min(deckPage, maxPage);
    const pageRefs = refs.slice(deckPage * 12, deckPage * 12 + 12);
    await Promise.all([...new Set(pageRefs.map(id => Math.floor(id / 120)))].map(async chunk=>{
      if (!deckChunkCache.has(chunk)) deckChunkCache.set(chunk, await readJSON('data/decks/' + chunk + '.json'));
    }));
    if (request !== deckRequest||version!==dataBase) return;
    const current = pageRefs.map(id => deckChunkCache.get(Math.floor(id / 120))[id % 120]);
    const hasCriteria=[...deckSelectedIds].some(id=>!data.nodes[id].basic);
    $('#decks-summary').textContent = `${nf.format(refs.length)} ${!hasCriteria?'source':inspirationMode==='exact'?'matching':'similar'} decks`;
    const list = $('#deck-list'); list.replaceChildren();
    for (const d of current) {
      const b = button('', () => { selectedDeck = d.id; renderDecks(); }, 'deck-choice'); b.classList.toggle('active', selectedDeck === d.id);
      const match=deckSimilarity.get(pageRefs[current.indexOf(d)]);if(match?.shared)b.append(text('small',`${match.shared} nonbasic choices in common`,'deck-info'));
      b.append(text('strong', d.title || d.commanders.join(' / ')), text('p', [d.author && `By ${d.author}`, d.commanders.join(' / ')].filter(Boolean).join(' · ')), text('p', `Updated ${compactDate(d.updated)}`),text('span','View deck →')); list.append(b);
    }
    if (!refs.length) list.append(text('p', inspirationMode==='exact'?'No exact match. Switch to Similar decks to explore partial matches without changing your deck.':'No source decks share these nonbasic cards in this collection.', 'empty-copy'));
    const detail = $('#deck-detail'); detail.replaceChildren();
    const d = current.find(d => d.id === selectedDeck);
    detail.hidden=!d;$('#deck-discovery').hidden=Boolean(d);
    if (d) {
      selectedDeck = d.id;
      detail.append(button('Back to matching decks',()=>{selectedDeck=null;renderDecks();},'deck-back'));
      const title = document.createElement('div'); title.className = 'deck-detail-title';
      const group = document.createElement('div'); group.append(text('h2', d.title || d.commanders.join(' / ')), text('p', [d.author && `By ${d.author}`, d.commanders.join(' / ')].filter(Boolean).join(' · ')), text('p', `Saved ${d.updated || 'unknown'} · ${Object.values(d.cards).reduce((a, b) => a + b, 0)} cards · ${d.bracket ? 'Bracket ' + d.bracket : 'Bracket not recorded'}`, 'deck-info'));
      title.append(group, anchor(data.group.source ? 'Source deck' : 'EDHREC preview', data.group.source ? d.source : 'https://edhrec.com/deckpreview/' + d.id)); detail.append(title);
      if (d.tags?.length) detail.append(text('p', 'Deck tags: ' + d.tags.map(t => typeof t === 'string' ? t : t.value || t.name || t.slug).join(', '), 'deck-info'));
      if (d.source) detail.append(anchor('Original deck source', d.source));
      if (d.warning) detail.append(text('p', d.warning, 'collection-note'));
      const groups = new Map();
      for (const [name, qty] of Object.entries(d.cards)) {
        const card = data.nodes[nameToIndex.get(name)];
        const kind = d.commanders.includes(name) ? 'Commander' : card?.type || 'Other';
        if (!groups.has(kind)) groups.set(kind, []); groups.get(kind).push({ name, qty, card });
      }
      for (const [kind, cards] of groups) {
        detail.append(text('h3', `${kind} (${cards.reduce((a, c) => a + c.qty, 0)})`, 'deck-group'));
        for (const c of cards.sort((a, b) => a.name.localeCompare(b.name))) {
          const row = document.createElement('div'); row.className = 'deck-card'; row.append(text('span', c.qty));
          if (c.card) {const inDraft=deckSelectedIds.has(nameToIndex.get(c.name)),control=button(c.name+(inDraft?' · Added':' · Add'),()=>toggleDeckCard(nameToIndex.get(c.name)));control.setAttribute('aria-label',(inDraft?'Added ':'Add ')+c.name);control.disabled=inDraft&&!c.card.basic;row.append(control);}
          else row.append(text('span', c.name));
          row.append(mana(c.card?.manaCost)); detail.append(row);
        }
      }
    } else detail.append(text('p', 'Deck references are indexed separately. Pending previews do not yet have card lists.', 'empty-copy'));
    $('#decks-page').textContent = `Page ${deckPage + 1} of ${maxPage + 1}`;
    $('#decks-prev').disabled = deckPage === 0; $('#decks-next').disabled = deckPage >= maxPage;
    $('#decks-prev').onclick = () => { deckPage--; selectedDeck = null; renderDecks(); };
    $('#decks-next').onclick = () => { deckPage++; selectedDeck = null; renderDecks(); };
    } catch (error) { if (request === deckRequest) $('#deck-explorer-status').textContent='Could not load matching decks: '+error.message; }
  }

  function showView(view) {
    currentView = view;
    $('#clear-selection').hidden=view==='decks';$('#focus-deck').hidden=view!=='decks';
    const column=$('.graph-column');
    if(view==='decks'&&column.parentElement!==$('#deck-map-slot'))$('#deck-map-slot').append(column);
    if(view==='network'&&column.parentElement!==networkMapHome)networkMapHome.prepend(column);
    for (const name of ['network', 'decks', 'colors']) $('#' + name + '-view').hidden = name !== view;
    for (const b of document.querySelectorAll('[data-view]')) { b.classList.toggle('active', b.dataset.view === view); if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    if ((view === 'network'||view==='decks') && renderer) requestAnimationFrame(() => { renderer.resize(); makeGraph();fitMap(); });
    if (view === 'decks') updateDeckExplorer();
  }

  function initializeFilters(){
    const plurals={Creature:'Creatures',Instant:'Instants',Sorcery:'Sorceries',Artifact:'Artifacts',Enchantment:'Enchantments',Battle:'Battles',Planeswalker:'Planeswalkers',Land:'Lands',Other:'Other'};
    for(const [id,values,choices] of [['type-buttons',state.types,[['','All'],...TYPES.filter(t=>t!=='Other').map(t=>[t,plurals[t]])]],['mana-buttons',state.manas,[['','All'],...['0','1','2','3','4','5','6+'].map(n=>[n,n])]]]){
      for(const [value,label] of choices){
        const control=button(label,()=>{if(!value)values.clear();else if(values.has(value))values.delete(value);else values.add(value);syncFilterButtons();if(stats){if(currentView==='decks')renderDeckRecommendations();makeGraph();}},'filter-chip');
        control.dataset.value=value;
        if(id==='mana-buttons')control.setAttribute('aria-label',value?'Mana value '+(value==='6+'?'6 or more':value):'All mana values');
        else if(!value)control.setAttribute('aria-label','All card types');
        if(id==='type-buttons'&&value&&value!=='Other'){
          const icon=document.createElement('i');icon.className='ms ms-'+value.toLowerCase();icon.setAttribute('aria-hidden','true');control.prepend(icon);
        }
        $('#'+id).append(control);
      }
    }
    syncFilterButtons();
  }

  function syncFilterButtons(){
    for(const [id,values] of [['type-buttons',state.types],['mana-buttons',state.manas]])for(const control of $('#'+id).children){
      control.setAttribute('aria-pressed',String(control.dataset.value?values.has(control.dataset.value):values.size===0));
    }
  }

  function focusRegion(key){
    showView('network');
    requestAnimationFrame(()=>{
      clearSelection();
      const ids=activeNodes.filter(id=>(key==='C'?data.nodes[id].identity.length===0:[...key].sort().join('')===[...data.nodes[id].identity].sort().join(''))),points=ids.map(id=>renderer?.getNodeDisplayData(String(id))).filter(Boolean);
      if(!renderer||!points.length)return;
      const screen=ids.map(id=>renderer.graphToViewport(graph.getNodeAttributes(String(id))));
      const spanX=Math.max(...screen.map(p=>p.x))-Math.min(...screen.map(p=>p.x)),spanY=Math.max(...screen.map(p=>p.y))-Math.min(...screen.map(p=>p.y));
      renderer.getCamera().animate({x:(Math.min(...points.map(p=>p.x))+Math.max(...points.map(p=>p.x)))/2,y:(Math.min(...points.map(p=>p.y))+Math.max(...points.map(p=>p.y)))/2,ratio:Math.max(.06,Math.min(.7,renderer.getCamera().ratio*Math.max(spanX/($('#graph').clientWidth*.76),spanY/($('#graph').clientHeight*.72))))},{duration:reducedMotion()?0:350});
    });
  }

  let colorGuidance=.4;
  let colorLayoutBackup=null, usageLayoutPayload=null, mapLayoutMode=publicEdition?'color':'hybrid', showThemeLabels=true;
  if(publicEdition){try{if(localStorage.getItem('mtg-universe-map-style')==='usage')mapLayoutMode='usage';}catch{}}
  async function initializeUsageLayout() {
    colorLayoutBackup={regions:data.regions,nodes:data.nodes.map(c=>[c.x,c.y,c.regionKey])};usageLayoutPayload=null;
    if(data.usageLayout){try{usageLayoutPayload=await readJSON('data/'+data.usageLayout);}catch(error){console.warn('Usage layout unavailable; using color layout',error);}}
    applyMapLayout();
  }
  function applyMapLayout() {
    const use=(publicEdition||mapLayoutMode!=='color')&&usageLayoutPayload;
    data.regions=use?usageLayoutPayload.regions:colorLayoutBackup.regions;
    if(use)for(const [id,x,y,key] of (publicEdition&&mapLayoutMode==='color'?AtlasUniverseLayout.colorPositions(data.nodes,usageLayoutPayload.nodes):mapLayoutMode==='hybrid'?AtlasUniverseLayout.hybridPositions(data.nodes,usageLayoutPayload.nodes,usageLayoutPayload.edges,colorGuidance):usageLayoutPayload.nodes))Object.assign(data.nodes[id],{x,y,regionKey:key});
    else data.nodes.forEach((c,i)=>{const [x,y,regionKey]=colorLayoutBackup.nodes[i];Object.assign(c,{x,y,regionKey});});
    const control=$('#layout-toggle');if(control){control.value=mapLayoutMode;control.disabled=!usageLayoutPayload;}
    for(const b of document.querySelectorAll('[data-layout]')){b.setAttribute('aria-pressed',String(b.dataset.layout===mapLayoutMode));b.disabled=!usageLayoutPayload;}
  }
  async function initializeColors() {
    catalog = await readJSON('color-catalog.json');
    const slug = new URLSearchParams(location.search).get('group') || (catalog.find(g=>g.key==='HOST100'&&g.available)?.slug || catalog.find(g=>g.cohort&&g.available)?.slug || 'mono-white');
    const group = catalog.find(g => g.slug === slug) || catalog.find(g => g.key === 'W');
    snapshotAvailable = group.available; dataBase = group.path;
    if (snapshotAvailable) {
      AtlasStartup.update(3,'Loading atlas data…');
      const assets=(group.startupAssets||[]).map(a=>({...a,path:dataBase+a.path}));
      if(assets.length)await MTGUniverseData.preload(assets,AtlasStartup.download);
      AtlasStartup.update(90,'Preparing the map…');
      data=await readJSON('data/network.json');
      data.deckCardIndex=group.deckCardIndex||data.deckCardIndex;
      interactionIndex=group.interactionIndex?await readJSON('data/'+group.interactionIndex):null;
      if(interactionIndex&&interactionIndex.deckCount!==data.coverage.collectedDecks)throw Error('Connection previews do not match the atlas.');
    }
    else data = { group, nodes: [], commanders: [], coverage: { collectedDecks: 0, indexedDecks: 0, commanderEntries: 0, indexedCommanders: 0, verifiedIdentity: 0, reportedDeckReferences: 0, statuses: {}, unmatched: {}, warnings: 0 } };
    data.group ||= group;
    await initializeUsageLayout();
    for (const [label, size] of [['Mono color', 1], ['Two color', 2], ['Three color', 3], ['Four+ color', 4]]) {
      const column = document.createElement('section'); column.append(text('h2', label));
      for (const g of catalog.filter(g => !g.cohort && (size === 1 ? g.key.length === 1 : size === 4 ? g.key.length >= 4 : g.key.length === size)).sort((a,b) => (a.key === 'C') - (b.key === 'C'))) {
        const row = button('', () => focusRegion(g.key), 'color-key-row'), icons = document.createElement('span'); icons.className = 'mana';
        for (const color of DISPLAY_COLORS[g.slug] || g.key) { const icon = document.createElement('i'); icon.className = 'ms ms-' + color.toLowerCase() + ' ms-cost'; icon.style.background = PALETTE[color] || '#a2adb5'; icon.setAttribute('aria-hidden', 'true'); icons.append(icon); }
        row.append(icons, text('span', g.name)); column.append(row);
      }
      $('#color-key-grid').append(column);
    }
    const typeColumn = document.createElement('section'); typeColumn.append(text('h2', 'Type'));
    for (const kind of TYPES.filter(k => k !== 'Other')) { const row = document.createElement('div'); row.className = 'color-key-row'; const icon = document.createElement('i'); icon.className = 'ms ms-' + kind.toLowerCase(); row.append(icon, text('span', kind)); typeColumn.append(row); }
    $('#color-key-grid').append(typeColumn);
    if(publicEdition){
      $('#map-key').open=window.innerWidth>760;
      for(const [key,label] of [['W','White'],['U','Blue'],['B','Black'],['R','Red'],['G','Green'],['C','Colorless']]){const item=text('span',label,'key-item'),dot=document.createElement('i');dot.className='ms ms-'+key.toLowerCase()+' ms-cost';dot.style.background=PALETTE[key]||'#a2adb5';dot.setAttribute('aria-hidden','true');item.prepend(dot);$('#map-key-colors').append(item);}
      for(const kind of TYPES.filter(k=>k!=='Other')){const item=text('span',kind,'key-item'),icon=document.createElement('i');icon.className='ms ms-'+kind.toLowerCase();icon.setAttribute('aria-hidden','true');item.prepend(icon);$('#map-key-types').append(item);}
      for(const group of catalog.filter(g=>!g.cohort&&g.key.length>1)){const item=text('span',group.name,'key-item'),dot=document.createElement('i');dot.className='combination-dot';dot.style.background=nodeColor({colors:[...group.key]});item.prepend(dot);$('#map-key-combinations').append(item);}
    }
  }

  async function start() {
    try {
      await initializeColors();
      if($('#themes-toggle'))$('#themes-toggle').onclick=()=>{showThemeLabels=!showThemeLabels;$('#themes-toggle').setAttribute('aria-pressed',String(showThemeLabels));drawGlyphs();};
      if($('#layout-toggle'))$('#layout-toggle').onchange=()=>{mapLayoutMode=$('#layout-toggle').value;applyMapLayout();makeGraph();fitMap();};
      for(const b of document.querySelectorAll('[data-layout]'))b.onclick=()=>{mapLayoutMode=b.dataset.layout;try{localStorage.setItem('mtg-universe-map-style',mapLayoutMode);}catch{}applyMapLayout();makeGraph();fitMap();};
      nameToIndex = new Map(data.nodes.map((c, i) => [c.name, i])); commandersBySlug = new Map(data.commanders.map(c => [c.slug, c]));
      initializeDeckLibrary();initializeFilters();initializeRecommendationFilters();initRenderer();await updateScope();
      AtlasStartup.update(96,'Preparing deck search…');
      await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
      if(data.deckCardIndex)await loadDeckMatrix();
      $('#draft-name').oninput=saveDraft;$('#draft-export').onclick=exportDraft;$('#draft-auto-fill').onclick=autoFillDraft;
      $('#draft-commander').onchange=()=>{draftCommanderId=$('#draft-commander').value===''?null:Number($('#draft-commander').value);draftMissingCommander='';saveDraft();updateDeckExplorer();};
      for(const mode of ['similar','exact'])$('#inspiration-'+mode).onclick=()=>{inspirationMode=mode;deckPage=0;selectedDeck=null;saveDraft();updateDeckExplorer();};
      $('#draft-undo').onclick=()=>{const previous=draftUndo;draftUndo=null;autoFillUndo=false;restoreDraft(previous);saveDraft();updateDeckExplorer();};
      // Show the new detail presentation on arrival, rather than requiring
      // discovery through the old ranking list. Do not move the mobile viewport.
      if (!publicEdition&&stats?.eligible.length)await selectCard(stats.eligible[0],false);
      if(renderer)renderer.getCamera().setState({ratio:mapLayoutMode!=='color'&&usageLayoutPayload?($('#graph').clientWidth<760?.45:.34):graphStyle.startingCameraRatio(activeNodes.length,$('#graph').clientWidth)});
      if(renderer)fitMap();
      if (!snapshotAvailable) {
        $('#graph-empty h2').textContent = 'No ' + data.group.name + ' snapshot yet';
        $('#graph-empty p').textContent = 'This identity is configured and ready for collection. No deck contents are implied.';
      }
      $('#search').oninput = renderPanel; $('#back-ranking').onclick = clearSelection; $('#clear-selection').onclick = ()=>currentView==='decks'?clearDeckCards():clearSelection();
      $('#deck-card-search').oninput=renderDeckSearch;$('#deck-clear-cards').onclick=clearDeckCards;
      $('#mobile-panel-toggle').onclick = () => { const collapsed = $('#detail-panel').classList.toggle('collapsed'); $('#mobile-panel-toggle').setAttribute('aria-expanded', String(!collapsed)); $('#mobile-panel-toggle').textContent = collapsed ? 'Show card panel' : 'Hide card panel'; };
      $('#fit').onclick=fitMap;$('#focus-deck').onclick=fitMap;
      $('#zoom-in').onclick = () => renderer?.getCamera().animatedZoom({ duration: reducedMotion() ? 0 : 200 });
      $('#zoom-out').onclick = () => renderer?.getCamera().animatedUnzoom({ duration: reducedMotion() ? 0 : 200 });
      $('#return-all').onclick = () => { state.types.clear();state.manas.clear();syncFilterButtons();if(currentView==='decks'){renderDeckRecommendations();makeGraph();}else clearSelection(); };
      for (const b of document.querySelectorAll('[data-view]')) {b.onclick = () => showView(b.dataset.view);b.disabled=false;}
      await document.fonts.load('16px Mana'); drawGlyphs();requestAnimationFrame(fitMap);
      if(publicEdition){const requested=new URLSearchParams(location.search).get('card');if(requested&&nameToIndex.has(requested))selectCard(nameToIndex.get(requested),true);}
      setInterval(refreshPublishedSnapshot,60000);
      await AtlasStartup.done();
    } catch (error) {
      console.error(error); $('#load-error').hidden = true; $('#load-error-message').textContent = error.message;
      AtlasStartup.fail(error);
    }
  }
  async function refreshPublishedSnapshot() {
    if (document.visibilityState === 'hidden') return;
    try {
      const nextCatalog = await readJSON('color-catalog.json');
      const collection = nextCatalog.find(g => g.slug === data.group.slug);
      if (!collection?.available || (collection.path === dataBase && snapshotAvailable)) return;
      const next = await readJSON(collection.path + 'network.json');
      const selectedName = selected === null ? null : data.nodes[selected]?.name;
      const wasFocused=selectionFocused;
      const savedDraft=draftSnapshot();
      selectionRequest++;selectedConnections=null;selectionFocused=false;connectionsLoading=false;connectionMessage='';
      activeNodes=[];selected=null;hovered=null;if(graphAvailable)graph.clear();
      catalog=nextCatalog;data=next;data.group ||= collection;dataBase=collection.path;snapshotAvailable=true;
      data.deckCardIndex=collection.deckCardIndex||data.deckCardIndex;
      interactionIndex=collection.interactionIndex?await readJSON('data/'+collection.interactionIndex):null;
      await initializeUsageLayout();
      nameToIndex=new Map(data.nodes.map((c,i)=>[c.name,i]));commandersBySlug=new Map(data.commanders.map(c=>[c.slug,c]));
      scopeCache.clear();deckChunkCache.clear();cardDeckCache.clear();
      connectionCache.clear();scopeConnectionCache.clear();
      deckExplorerRequest++;deckRequest++;deckMatrix=null;deckPostings=null;deckMatrixVersion='';deckIndexPromise=null;deckMatchRefs=null;deckRecommendations=[];deckRelatedCounts=new Map();selectedDeck=null;deckPage=0;
      restoreDraft(savedDraft);
      await computeScope();
      selected=selectedName&&nameToIndex.has(selectedName)?nameToIndex.get(selectedName):null;
      makeGraph();
      if(wasFocused&&selected!==null)selectCard(selected,false);
      if(currentView==='decks')updateDeckExplorer();
    } catch(error) { console.warn('Snapshot refresh will retry:',error.message); }
  }
  start();
})();
