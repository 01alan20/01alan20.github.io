// All indexes are relative to 2024. Geographic alternatives are mutually exclusive.
(function(root){
  const data=root.RECRUITMENT_MARKETS;
  const cache=new Map();
  function recovery(year,path){
    const values={limited:[1,.92,1,1.06],central:[1,1,1.08,1.16],strong:[1,1.04,1.15,1.28],flat:[1,1,1,1]}[path];
    const years=[2024,2030,2035,2041];
    for(let i=1;i<years.length;i++)if(year<=years[i])
      return values[i-1]+(values[i]-values[i-1])*(year-years[i-1])/(years[i]-years[i-1]);
    throw Error('Unsupported year');
  }
  function indexes(st,year){
    const key=st+year;
    if(!cache.has(key)){
      const g=data.grads[st],p=data.pools[st],i=data.years.indexOf(year);
      const lag=[1,2,3].map(age=>g[Math.max(2024,year-age)]/g[2024]);
      cache.set(key,[g[year]/g[2024],...p[i].map((v,j)=>v/p[0][j]),...lag]);
    }
    return cache.get(key);
  }
  function localFactor(site,year,mode,age,base){
    if(!site||year===2024)return base;
    const horizon=year-2024;
    // A partial catchment sensitivity. Cap the adjustment to avoid extrapolating extreme rates.
    let adjustment=1;
    if(mode==='recent'&&site.county)adjustment=1+(site.recent-site.stateRate)*horizon;
    if(mode==='historical'&&site.historic&&site.stateHistoric)
      adjustment=1+(site.historic[age]-site.stateHistoric[age])*horizon/10;
    if(mode==='urban'&&site.urban){
      const [a,b,c]=site.urban;
      const city=(year<=2030?a+(b-a)*(year-2025)/5:b+(c-b)*(year-2030)/11)/a;
      adjustment=city/base;
    }
    return base*(1+.25*Math.max(-.5,Math.min(.5,adjustment-1)));
  }
  const mixCache=new Map();
  function markets(s,year,mode='state'){
    const site=data.sites[s.uid],key=s.uid+':'+year;
    const local=indexes(s.state,year);
    if(!mixCache.has(key)){
      const away=Object.entries(site?.origins||{}).filter(([st])=>st!==s.state);
      const n=away.reduce((a,[,v])=>a+v,0);
      const avg=local.map(()=>0);
      for(const [state,v] of away)indexes(state,year).forEach((x,i)=>avg[i]+=x*v/n);
      mixCache.set(key,n?avg:local);
    }
    return [local.map((v,i)=>localFactor(site,year,mode,i===0||i>4?0:i-1,v)),mixCache.get(key)];
  }
  function momentum(residual,year,weight){
    return 1+Math.max(-.2,Math.min(.2,residual||0))*weight/100*(year-2024)/17;
  }
  function forecast(s,year,{path='central',mode='state',trend=0,shocks=[0,0,0]}={}){
    const m=s.scenario;
    const indexesByOrigin=markets(s,year,mode);
    const capture=momentum(m.residual,year,trend);
    const groups=[0,0,0],changes=[0,0],fees=[0,0],paths=[];
    const persistence=m.retention;
    for(const [k,[n,intl,load,foreignLoad]] of m.paths.entries()){
      const level=k===4?1:0;
      const ages=m.age[level];
      const flows=indexesByOrigin.map((x,j)=>{
        const [hs,young,early,mature,senior,a,b,c]=x;
        const continuing=(a+persistence*b+persistence**2*c)/(1+persistence+persistence**2);
        const youth=k===0?hs:k===2?continuing:young;
        const idx=ages[0]*youth+ages[1]*early+ages[2]*mature+ages[3]*senior;
        return (n-intl)*(j?1-m.home:m.home)*idx*(1+shocks[j]/100)*capture;
      });
      flows.push(intl*recovery(year,path)*(1+shocks[2]/100));
      flows.forEach((x,i)=>groups[i]+=x);
      const domesticDelta=flows[0]+flows[1]-(n-intl), foreignDelta=flows[2]-intl;
      changes[level]+=domesticDelta+foreignDelta;
      paths.push(n+domesticDelta+foreignDelta);
      if(m.price)fees[level]+=m.price*(load*domesticDelta+foreignLoad*foreignDelta);
    }
    return {groups,paths,changes,fees:m.price?fees:[null,null]};
  }
  root.Recruitment={data,recovery,indexes,localFactor,markets,momentum,forecast};
})(window);
