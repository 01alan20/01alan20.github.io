/* Shared rendering decisions; no changes to the underlying card statistics. */
((root,factory)=>{
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AtlasGraphStyle=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  const zoomTier=ratio=>ratio>.65?0:ratio>.30?1:2;
  function cardColor(input,palette){
    const colors=[...'WUBRG'].filter(c=>(input||[]).includes(c));
    if(!colors.length)return '#a2adb5';
    if(colors.length===1)return palette[colors[0]];
    if(colors.length===5)return '#edc667';
    let x=0,y=0;
    for(const c of colors){
      const rgb=[1,3,5].map(i=>parseInt(palette[c].slice(i,i+2),16)/255),hi=Math.max(...rgb),lo=Math.min(...rgb),d=hi-lo;
      let hue=0;if(d)hue=hi===rgb[0]?((rgb[1]-rgb[2])/d)%6:hi===rgb[1]?(rgb[2]-rgb[0])/d+2:(rgb[0]-rgb[1])/d+4;
      const light=(hi+lo)/2,saturation=d/(1-Math.abs(2*light-1)||1),weight=Math.max(.20,saturation),angle=hue*Math.PI/3;
      x+=Math.cos(angle)*weight;y+=Math.sin(angle)*weight;
    }
    const hue=((Math.atan2(y,x)*180/Math.PI)%360+360)%360;
    const saturation=.66,light=.62+(colors.includes('W')?.045:0)+(colors.length-2)*.025;
    const chroma=(1-Math.abs(2*light-1))*saturation,h=hue/60,secondary=chroma*(1-Math.abs(h%2-1)),m=light-chroma/2;
    const rgb=h<1?[chroma,secondary,0]:h<2?[secondary,chroma,0]:h<3?[0,chroma,secondary]:h<4?[0,secondary,chroma]:h<5?[secondary,0,chroma]:[chroma,0,secondary];
    return '#'+rgb.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('');
  }
  return {
    zoomTier,
    cardColor,
    cardMatchesFilters(card,types,manas){return (!types.size||types.has(card.type))&&(!manas.size||manas.has(card.manaValue>=6?'6+':String(card.manaValue||0)));},
    nodeSize(count,total){return 1.6+7.5*Math.sqrt(Math.max(0,Math.min(1,count/Math.max(total,1))));},
    edgeVisible(tier,ratio,focus=null){return focus?focus.incident&&focus.partner:tier<=zoomTier(ratio);},
    startingCameraRatio(count,width){return count<250?1:width<760?.66:.56;},
    glowBudget(count,width){return Math.min(count,width<760?90:220);},
    edgeCurvature(a,b,distance,tier){
      const sign=(a*31+b*17)%2?1:-1;
      return sign*(tier>=2?.025+.01*Math.min(1,distance):.075+.035*Math.min(1,distance));
    },
    focusNodeStyle(attrs,role){
      if(role==='selected')return {...attrs,size:attrs.size*1.18,zIndex:2000000+(attrs.zIndex||0),highlighted:true,forceLabel:true};
      if(role==='connected')return {...attrs,size:attrs.size*1.05,zIndex:1000000+(attrs.zIndex||0)};
      const color=attrs.color||'#a2adb5',background=[7,10,13];
      const muted='#'+background.map((v,i)=>Math.round(v+(parseInt(color.slice(1+i*2,3+i*2),16)-v)*.38).toString(16).padStart(2,'0')).join('');
      return {...attrs,color:muted,size:attrs.size,label:'',forceLabel:false,highlighted:false,zIndex:0};
    },
    separateFocusNodes(points,pinned){
      const result=points.map(p=>({...p}));
      for(let iteration=0;iteration<70;iteration++)for(let i=0;i<result.length;i++)for(let j=i+1;j<result.length;j++){
        const a=result[i],b=result[j];let dx=b.x-a.x,dy=b.y-a.y,distance=Math.hypot(dx,dy);
        if(distance<.001){const angle=(i*13+j*7)*2.399963;dx=Math.cos(angle)*.001;dy=Math.sin(angle)*.001;distance=.001;}
        const overlap=a.radius+b.radius+10-distance;if(overlap<=0)continue;
        const moveA=a.id===pinned?0:b.id===pinned?1:.5,moveB=b.id===pinned?0:a.id===pinned?1:.5;
        a.x-=dx/distance*overlap*moveA;a.y-=dy/distance*overlap*moveA;
        b.x+=dx/distance*overlap*moveB;b.y+=dy/distance*overlap*moveB;
      }
      return result;
    }
  };
});
