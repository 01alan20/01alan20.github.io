'use strict';
const {roster,validation} = window.editorial;
const labels = ['Low','Moderate','Elevated','High','Very High','Unrated'];
const colors = ['#3f8478','#94b087','#d6b96c','#cd7958','#944459','#a3adb1'];
const modeColors = ['#196d63','#80a99b','#c4d0c7'];
const years = [2019,2020,2021,2022,2023,2024];
const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const number = v => v==null?'—':v.toLocaleString('en-US');
const percent = v => v==null?'—':(100*v).toFixed(1)+'%';
const money = v => v==null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:1}).format(v/1e6)+'m';
const byId = id => document.getElementById(id);
const detailed = new Set(['193654','144050','144740','146719','167358','212054','228778','196413','165015','131159','164988','191241','168148','195809','165334','186283','230816']);

function distribution(items) {
  const counts = Object.fromEntries(labels.map(label=>[label,0]));
  for (const item of items) counts[item.band]++;
  return counts;
}

function riskChart(items) {
  if (!items.length) return '<p>No institutions match these filters.</p>';
  const counts = distribution(items);
  return `<p class="note">${number(items.length)} ${items.length===1?'institution':'institutions'}</p><div class="stack" aria-hidden="true">
    ${labels.map((label,i)=>`<span class="seg" style="background:${colors[i]};width:${100*counts[label]/items.length}%"></span>`).join('')}</div>
    <ul class="legend" aria-label="Financial vulnerability distribution">${labels.map((label,i)=>
      `<li style="--swatch:${colors[i]}">${label}<strong>${percent(counts[label]/items.length)}</strong><small>${number(counts[label])} institutions</small></li>`).join('')}</ul>`;
}

function enrollmentChart(items,level) {
  const paired = items.filter(s=>s.history.every(year=>year[level][0]!=null));
  const totals = years.map((_,i)=>paired.reduce((sum,s)=>sum+s.history[i][level][0],0));
  const high = Math.max(...totals,1);
  const yearlyMix = years.map((_,i)=> {
    const known = paired.filter(s=>s.history[i][level].slice(1).every(v=>v!=null));
    const composition = [1,2,3].map(k=>known.reduce((sum,s)=>sum+s.history[i][level][k],0));
    return [...composition,totals[i]-composition.reduce((a,b)=>a+b,0)];
  });
  const modal = paired.filter(s=>s.history[5][level].slice(1).every(v=>v!=null));
  const mix = [1,2,3].map(k=>modal.reduce((sum,s)=>sum+s.history[5][level][k],0));
  const base = mix.reduce((a,b)=>a+b,0);
  const name = level===0?'Undergraduate':'Graduate';
  return `<article><h3>${name}</h3><p class="note">Fall enrollment in ${number(paired.length)} institutions with observations in every year</p>
    ${years.map((y,i)=>`<div class="year-row"><b>${y}</b><div class="track" role="img" aria-label="All online ${number(yearlyMix[i][0])}, some online ${number(yearlyMix[i][1])}, no online ${number(yearlyMix[i][2])}, modality unavailable ${number(yearlyMix[i][3])}">${yearlyMix[i].map((n,k)=>`<i style="width:${100*n/high}%;background:${modeColors[k]||'#899698'}"></i>`).join('')}</div><span>${number(totals[i])}</span></div>`).join('')}
    ${base>0?`<h4>Fall 2024 online mix</h4>
      <div class="mode" aria-hidden="true">${mix.map((n,i)=>`<span style="width:${100*n/base}%;background:${modeColors[i]}"></span>`).join('')}</div>
      <ul class="legend">${['All online','Some online','None online'].map((label,i)=>`<li style="--swatch:${modeColors[i]}">${label}<strong>${percent(mix[i]/base)}</strong></li>`).join('')}</ul>`: '<p class="note">Online share unavailable.</p>'}</article>`;
}

const signed=v=>Math.abs(v)<.0005?percent(0):(v>0?'+':'')+percent(v);
const score=s=>s.band==='Unrated'?'Unrated':(labels.indexOf(s.band)+1)+' · '+s.band;
const sum=(items,fn)=>items.reduce((n,s)=>n+fn(s),0);
const change=(s,y)=>s['ug_'+y]/s.ug_base-1;
const eligible=s=>s.ug_outlook_eligible;
const strained=s=>['Elevated','High','Very High'].includes(s.band);
const median=values=>{
  const a=values.sort((x,y)=>x-y),m=Math.floor(a.length/2);
  return a.length%2?a[m]:(a[m-1]+a[m])/2;
};
function plot(title,values,format=money){
  const valid=values.filter(Number.isFinite);
  if(!valid.length)return '';
  const low=Math.min(...valid),high=Math.max(...valid);
  const x=i=>12+i*55, y=v=>high===low?44:78-66*(v-low)/(high-low);
  const line=values.map((v,i)=>v==null?'':`<g><title>${years[i]} · ${format(v)}</title>
    ${values[i-1]!=null?`<line x1="${x(i-1)}" y1="${y(values[i-1])}" x2="${x(i)}" y2="${y(v)}"/>`:''}
    <circle cx="${x(i)}" cy="${y(v)}" r="3.3"/></g>`).join('');
  const first=values.findIndex(Number.isFinite),last=values.findLastIndex(Number.isFinite);
  return `<figure><figcaption>${title}</figcaption><svg viewBox="0 0 300 90" role="img" aria-label="${values.map((v,i)=>years[i]+' '+format(v)).join(', ')}">
    ${low<0&&high>0?`<path d="M0 ${y(0)}h300" stroke="#888" stroke-dasharray="4 4"/>`:''}${line}</svg>
    <div><span>${years[first]} · ${format(valid[0])}</span>${first!==last?`<b>${years[last]} · ${format(valid.at(-1))}</b>`:''}</div></figure>`;
}
const ben=roster.find(s=>s.uid==='230816');
byId('bennington').innerHTML=`<div class="plots">
  ${plot('Fall students',ben.history.map(r=>r[2][0]),number)}
  ${plot('Tuition before discounts',ben.annual.map(a=>a.net_tuition+a.tuition_allowances))}
  ${plot('Discounts and allowances',ben.annual.map(a=>a.tuition_allowances))}
  ${plot('Net tuition and fees',ben.annual.map(a=>a.net_tuition))}</div>`;
const metrics={total_revenue:'Total revenue',total_expenses:'Total expenses',net_tuition:'Net tuition and fees',net_tuition_per_head:'Net tuition per student',tuition_allowances:'Tuition allowances',student_services:'Student services',debt:'Debt',interest:'Interest expense'};
const fixed=roster.filter(s=>s.annual.every(a=>a && a.form===s.form));
const growing=fixed.filter(s=>s.history[0][2][0]>0 && s.fall_2024>s.history[0][2][0] &&
  s.annual[0].net_tuition!=null && s.annual[5].net_tuition!=null);
const diverging=new Set(growing.filter(s=>s.annual[5].net_tuition<s.annual[0].net_tuition));
byId('growing').innerHTML=`<strong>${diverging.size} of ${growing.length}</strong> institutions with rising fall headcounts also reported lower net tuition from FY2019 to FY2024, even before inflation. We compared schools reporting on the same form for all six years. <button type="button" id="see-pattern">See these schools</button>`;
const debtSample=fixed.filter(s=>s.annual[1].debt>0 && s.annual.slice(1).every(a=>a.debt!=null&&a.debt>=0)
  && s.history[1][2][0]>0 && s.fall_2024>0);
const debtChange=s=>s.annual[5].debt/s.annual[1].debt*window.editorial.cpi[1]/window.editorial.cpi[5]-1;
const enrollmentChange=s=>s.fall_2024/s.history[1][2][0]-1;
const debtGroup=new Set(debtSample.filter(s=>debtChange(s)>0 && enrollmentChange(s)<0));
byId('debt-finding').innerHTML=`<div class="finding"><strong>${debtGroup.size} of ${number(debtSample.length)}</strong>schools saw rising real debt and falling enrollment between 2020 and 2024.</div>
<div class="debt-examples">${['186283','122597','133951'].map(id=>[...debtGroup].find(s=>s.uid===id)).filter(Boolean).map(s=>`<article>
<a href="?school=${s.uid}#explorer">${esc(s.name)}</a>
<div>Debt <b>${signed(debtChange(s))}</b></div>
<div>Fall enrollment <b>${signed(enrollmentChange(s))}</b></div></article>`).join('')}</div>`;
byId('see-debt').onclick=()=>openPattern('debt');
byId('see-pattern').onclick=()=>openPattern('diverge');
function openPattern(pattern){
  for(const id of ['availability','group','direction','query','sector','band'])byId(id).value='';
  byId('pattern').value=pattern;
  page=0;renderExplorer();jumpToResults();
};
const faster=fixed.filter(({annual:a})=>a[5].total_expenses/a[0].total_expenses>a[5].total_revenue/a[0].total_revenue);
const lagged=fixed.filter(({annual:a})=>a[5].net_tuition/a[0].net_tuition<a[5].total_expenses/a[0].total_expenses);
byId('growth-finding').innerHTML=`<p>At <b>${number(lagged.length)} of ${number(fixed.length)} schools</b>, net tuition grew more slowly than spending or fell faster. Other income helped narrow the gap. When we include state support, grants, gifts and investment returns, spending outpaced total revenue at ${percent(faster.length/fixed.length)} of schools.</p>`;
function compareLines(data,real){
  const lines=[['Total expenses',data.total_expenses,'#17665d'],['Net tuition and fees',data.net_tuition,'#ad4426']];
  const ticks=real?[0,-5,-10,-15,-20]:[15,10,5,0,-5];
  const x=i=>54+i*85,y=v=>24+(ticks[0]-100*v)*9;
  const grid=ticks.map(t=>`<path d="M54 ${y(t/100)}H479" stroke="${t?'#d9d9ce':'#87918b'}"/><text x="43" y="${y(t/100)+5}" text-anchor="end">${t}%</text>`).join('');
  const marks=lines.map(([label,series,color])=>`<g fill="${color}"><polyline fill="none" stroke="${color}" stroke-width="3" points="${series.map((v,i)=>x(i)+','+y(v)).join(' ')}"/>
    ${series.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="4"><title>${years[i]} · ${label} ${signed(v)}</title></circle>`).join('')}
    <text x="489" y="${y(series.at(-1))+5}" font-weight="bold">${signed(series.at(-1))}</text></g>`).join('');
  byId('comparison').innerHTML=`<div class="line-key">${lines.map(([label,,color])=>`<b style="color:${color}">${label}</b>`).join('')}</div>
  <svg viewBox="0 0 565 260" role="img" aria-label="${lines.map(([label,series])=>label+' '+series.map((v,i)=>years[i]+' '+signed(v)).join(', ')).join('. ')}">
  ${grid}${marks}${years.map((yr,i)=>`<text x="${x(i)}" y="250" text-anchor="middle">${yr}</text>`).join('')}</svg>`;
}
function showGrowth(){
  const real=byId('basis').value==='real',{cpi}=window.editorial;
  const latest={},chartData={};
  byId('financial-trends').innerHTML=Object.entries(metrics).map(([key,title])=>{
    const base=key==='debt'?1:0;
    const comparable=fixed.filter(s=>s.annual[base][key]>0 && s.annual.slice(base).every(a=>a[key]!=null&&a[key]>=0));
    const series=years.map((_,i)=>i<base?null:median(comparable.map(({annual:a})=>
      a[i][key]/a[base][key]*(real?cpi[base]/cpi[i]:1)-1)));
    chartData[key]=series;
    latest[key]=series.at(-1);
    return plot(title,series,signed).replace('</figure>',`<small>${number(comparable.length)} schools</small></figure>`);
  }).join('');
  compareLines(chartData,real);
  const movement=k=>(latest[k]<0?'fell ':'rose ')+percent(Math.abs(latest[k]));
  byId('growth-reading').textContent=`${real?'After inflation':'In reported dollars'}, expenses ${movement('total_expenses')} from FY2019. Net tuition ${movement('net_tuition')} overall and ${movement('net_tuition_per_head')} per student.`;
}
byId('basis').onchange=showGrowth;
showGrowth();
const directions=['Improving','Mixed or flat','Deteriorating','Unavailable'];
byId('trajectory').innerHTML='<div class="facts">'+directions.map(d=>`<article><strong>${number(roster.filter(s=>s.trajectory===d).length)}</strong>${d}</article>`).join('')+'</div>';
byId('direction').insertAdjacentHTML('beforeend',directions.map(d=>`<option>${d}</option>`).join(''));
const dotField=byId('dots');
const dots=new Map(roster.map(s=>{
  const dot=document.createElement('i');
  dot.style.background=colors[labels.indexOf(s.band)];
  dot.title=s.name+' · '+s.band;
  dotField.append(dot);
  return [s,dot];
}));
let selectedBand=null;
function arrangeDots(){
  const key=byId('regroup').value;
  const categories=key==='band'?labels:key==='control'?['Public','Private nonprofit']:directions;
  const columns=43;
  let row=0;
  const summaries=[];
  for(const category of categories){
    const schools=roster.filter(s=>s[key]===category).sort((a,b)=>labels.indexOf(a.band)-labels.indexOf(b.band));
    const count=schools.filter(s=>selectedBand?s.band===selectedBand:strained(s)).length;
    schools.forEach((s,i)=>{
      const dot=dots.get(s);
      dot.style.transform='translate('+(i%columns*125)+'%,'+((row+Math.floor(i/columns))*125)+'%)';
      dot.style.opacity=!selectedBand||selectedBand===s.band?'1':'.12';
    });
    row+=Math.ceil(schools.length/columns)+1;
    if(key!=='band')summaries.push(`<div><span>${category}</span><b>${number(count)} / ${number(schools.length)} · ${percent(count/schools.length)}</b></div>`);
  }
  dotField.style.aspectRatio=columns+'/'+(row-1);
  const focus=selectedBand||'Scores 3–5';
  byId('dot-summary').innerHTML=summaries.length?`<b>${focus} · share of institutions in each group</b>${summaries.join('')}`:selectedBand?`Highlighting ${number(roster.filter(s=>s.band===selectedBand).length)} institutions · ${selectedBand}`:'All 1,849 institutions · scores 1 to 5, then unrated';
  byId('headline-risk').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.band===selectedBand)));
}
byId('regroup').onchange=arrangeDots;
byId('headline-risk').onclick=e=>{
  const b=e.target.closest('[data-band]');
  if(!b)return;
  selectedBand=selectedBand===b.dataset.band?null:b.dataset.band;
  arrangeDots();
  updateFinding();
};
function updateFinding(){
  const students=byId('weight').value==='students';
  const weight=s=>students?s.fall_2024||0:1;
  const total=sum(roster,weight), exposed=sum(roster.filter(s=>selectedBand?s.band===selectedBand:strained(s)),weight);
  byId('risk-finding').innerHTML=`<div class="finding"><strong>${percent(exposed/total)}</strong> ${number(exposed)} of ${number(total)} ${students?'fall enrollments at schools':'institutions'} ${selectedBand?'classified as '+selectedBand:'in bands 3–5'}.</div>`;
}
function showShares(){
  updateFinding();
  const weight=s=>byId('weight').value==='students'?s.fall_2024||0:1;
  const total=sum(roster,weight);
  byId('headline-risk').innerHTML=labels.map((band,i)=>{
    const n=sum(roster.filter(s=>s.band===band),weight);
    return `<button type="button" class="risk-line" data-band="${band}" aria-pressed="false"><span>${i<5?i+1+' · ':''}${band}</span><i style="background:${colors[i]};width:${100*n/total}%"></i><span>${number(n)}</span><b>${percent(n/total)}</b></button>`;
  }).join('');
  arrangeDots();
}
byId('weight').onchange=showShares;
showShares();
const groups=['Scores 3–5 · Decline','Scores 3–5 · Flat or growth','Scores 1–2 · Decline','Scores 1–2 · Flat or growth','Unrated · Decline','Unrated · Flat or growth'];
function groupIndex(s){
  if(!eligible(s))return -1;
  return (strained(s)?0:s.band==='Unrated'?4:2)+(change(s,byId('horizon').value)<0?0:1);
}
function exposureMap(year){
  const rows=labels.map((label,i)=>{
    const schools=roster.filter(s=>s.band===label&&eligible(s));
    // One row per rating. Use fixed horizontal bins to keep dense clusters legible.
    const bins=Array.from({length:40},()=>0);
    for(const school of schools){
      const delta=school['ug_'+year]-school.ug_base;
      bins[Math.min(39,Math.max(0,20+Math.floor(100*delta/school.ug_base)))]++;
    }
    return {label,i,bins};
  });
  const peak=Math.max(...rows.flatMap(r=>r.bins));
  return `<figure class="hist"><figcaption>Modeled undergraduate change by FY2024 rating</figcaption>
    <div class="hist-axis"><span>−20%</span><b>0%</b><span>+20%</span></div>
    ${rows.map(({label,i,bins})=>`<div class="hist-row"><span>${i<5?i+1+' · ':''}${label}</span><div>${bins.map((n,k)=>`<i title="${k===0?'Below −19%':k===39?'+19% or higher':(k-20)+'% to '+(k-19)+'%'} · ${n} schools" style="height:${n?Math.max(3,n/peak*100):0}%;background:${colors[i]}"></i>`).join('')}</div></div>`).join('')}
    </figure>`;
}
function showMatrix(){
  const year=byId('horizon').value;
  const sets=groups.map((_,i)=>roster.filter(s=>groupIndex(s)===i));
  const total=sum(sets,a=>a.length);
  byId('group').innerHTML='<option value="">All outlooks</option>'+groups.map((g,i)=>`<option value="${i}">${year} · ${g}</option>`).join('');
  const declining=[...sets[0],...sets[2],...sets[4]];
  const delta=sum(sets.flat(),s=>s['ug_'+year]-s.ug_base);
  byId('matrix').innerHTML=`<p><strong>${number(declining.length)} of ${number(total)}</strong> schools would enroll fewer undergraduates in ${year} than in fall 2024. Across all schools in the comparison, gains and losses add up to ${number(Math.abs(delta))} ${delta<0?'fewer':'more'} undergraduates.</p>`+`<p class="finding"><strong>${sets[0].length} schools</strong> score 3 or higher and face a modeled decline by ${year}. They enrolled ${number(sum(sets[0],s=>s.fall_2024))} students across all levels in fall 2024.</p>
  ${exposureMap(year)}<div class="quadrants">${sets.map((a,i)=>`<button data-group="${i}">${groups[i]}<strong>${number(a.length)}</strong>${percent(a.length/total)} of ${number(total)}</button>`).join('')}</div>`;
}
showMatrix();
byId('horizon').onchange=()=>{showMatrix();page=0;renderExplorer()};
byId('matrix').onclick=event=>{
  const btn=event.target.closest('button');
  if(!btn)return;
  for(const id of ['availability','pattern','direction','query','sector','band'])byId(id).value='';
  byId('group').value=btn.dataset.group;
  page=0;renderExplorer();jumpToResults();
};
function snapshot(s){
  const [first,last]=[s.pipeline[0],s.pipeline[5]];
  const yieldRate=row=>row[1]>0&&row[2]!=null?row[2]/row[1]:null;
  const pair=(a,b,fmt=number)=>a==null||b==null?'—':fmt(a)+' → '+fmt(b);
  const count=(level,i)=>s.history[i][level][0];
  const mix=level=>pair(count(level,0),count(level,5));
  const realChange=k=>fixed.includes(s)&&s.annual[0][k]>0&&s.annual[5][k]!=null
    ?signed(s.annual[5][k]/s.annual[0][k]*window.editorial.cpi[0]/window.editorial.cpi[5]-1):'—';
  const facts=[
    ['Recruiting and retention',['Applications',pair(first[0],last[0])],['New enrollments',pair(first[2],last[2])],['Yield',pair(yieldRate(first),yieldRate(last),percent)],['Retention',pair(first[8],last[8],percent)]],
    ['Student mix',['Undergraduate',mix(0)],['Graduate',mix(1)],['All students',mix(2)]],
    ['Finances after inflation',['Revenue',realChange('total_revenue')],['Net tuition',realChange('net_tuition')],['Expenses',realChange('total_expenses')],['Result trend, 2022–24',s.trajectory]]
  ];
  return `<h3>2019 to 2024</h3><div class="brief">${facts.map(([title,...rows])=>`<article><h4>${title}</h4>${rows.map(([label,val])=>`<div>${label} <b>${val}</b></div>`).join('')}</article>`).join('')}</div>
  ${debtSample.includes(s)?`<p>2020–24 · Debt after inflation <b>${signed(debtChange(s))}</b> · Fall enrollment <b>${signed(enrollmentChange(s))}</b></p>`:''}
    <h3>Undergraduate outlook</h3>${eligible(s)?`<p class="note">Fall 2024 · ${number(s.ug_base)} undergraduates</p>
  ${[2030,2035,2041].map(y=>`<div class="projection"><b>${y}</b><div><i style="width:${100*s['ug_'+y]/Math.max(s.ug_base,s.ug_2030,s.ug_2035,s.ug_2041)}%"></i></div><span>${number(s['ug_'+y])} (${signed(change(s,y))})</span></div>`).join('')}`:'<p>Insufficient data for a comparable outlook.</p>'}`;
}
byId('sector-risk').innerHTML = ['Public','Private nonprofit'].map(sector=>`<div class="sector"><h3>${sector}</h3>${riskChart(roster.filter(s=>s.control===sector))}</div>`).join('')+
  ['GASB','FASB'].map(form=>`<details><summary>${form} reporting-form distribution</summary>${riskChart(roster.filter(s=>s.form===form))}</details>`).join('');
byId('enrollment-trends').innerHTML = [0,1].map(level=>enrollmentChart(roster,level)).join('');
const {bands,sensitivity}=validation.review;
const flagged=bands.slice(2,5);
const elevatedEvents=sum(flagged,b=>b.events);
const flaggedN=sum(flagged,b=>b.n);
const otherEvents=bands[0].events+bands[1].events;
const otherN=bands[0].n+bands[1].n;
const eventTotal=sum(bands,b=>b.events);
byId('risk-check').innerHTML=`<h3>How much can the scores tell us?</h3>
<p>We applied the same rules to FY2021 accounts and looked for closure records in the 2023 and 2024 IPEDS directories. We found them for <b>${elevatedEvents} of ${flaggedN} schools (${percent(elevatedEvents/flaggedN)})</b> in bands 3–5 and <b>${otherEvents} of ${number(otherN)} (${percent(otherEvents/otherN)})</b> in bands 1–2.</p>
<p>The upper bands captured only ${elevatedEvents} of ${eventTotal} records. Three schools with a closure record were unrated. A low score offers no guarantee a campus will stay open. <a href="#validation">See the historical test and its limits</a>.</p>`;
const pastRows=bands.map(({n,events},i)=>`<tr><th scope="row">${labels[i]}</th><td>${number(n)}</td><td>${events}</td><td>${percent(events/n)}</td></tr>`).join('');
const cutoffNames={reserve:'Expendable assets / expenses below',debt:'Debt / revenue above',loss:'Result / revenue below'};
const alternatives=sensitivity.map(r=>`<tr><th scope="row">${cutoffNames[r.key]} ${percent(r.key==='loss'?-r.level:r.level)}</th><td>${r.changed}</td><td>${r.exposed}</td></tr>`).join('');
const reviewText=`<h3>What happened after FY2021?</h3>
<p>We matched ${number(sum(bands,b=>b.n))} members of the roster active in the 2021 directory to later records by UNITID. We counted each institution once if the <a href="https://nces.ed.gov/ipeds/datacenter/DataFiles.aspx">IPEDS directories</a> for 2023 or 2024 recorded status D or M and a closure date in those calendar years. We excluded combined status C. A missing record never counted as a closure.</p>
<div class="table-scroll"><table><thead><tr><th>FY2021 band</th><th>Schools</th><th>Closure records</th><th>Share</th></tr></thead><tbody>${pastRows}</tbody></table></div>
<p>Directory closures can involve reorganizations and do not establish financial failure. The original roster is selective, the period includes pandemic disruptions and the upper bands are small. The zero in High illustrates why the five bands cannot be read as five calibrated odds of closure. This retrospective comparison uses revised data and does not establish when a warning could have been issued.</p>
<h3>How much do the thresholds matter?</h3>
<p>We recalculated the FY2024 flags from dollar amounts and reproduced all 1,849 classifications. Moving only the debt threshold from 100% to 80% or 120% of revenue changes the number in bands 3–5 from 244 to 293 or 217. These are judgment calls. The historical test cannot establish an optimal cutoff.</p>
<details><summary>Change one cutoff at a time</summary><div class="table-scroll"><table><thead><tr><th>Alternative rule</th><th>Changed band</th><th>Scores 3–5</th></tr></thead><tbody>${alternatives}</tbody></table></div></details>`;
const validationRows = Object.entries(validation.thresholds).map(([scale,counts])=>
  `<tr><th scope="row">${Number(scale)===1?'Baseline':Number(scale)===.8?'Thresholds × 0.8':'Thresholds × 1.2'}</th>${labels.map(l=>`<td>${number(counts[l]||0)}</td>`).join('')}</tr>`).join('');
byId('validation-content').innerHTML = reviewText+`<h3>Moving all three thresholds together</h3><p>The table varies the asset, debt, and severe-deficit cutoffs together by 20% in either direction.</p>
<div class="table-scroll"><table><thead><tr><th scope="col">Cutoffs</th>${labels.map(l=>`<th scope="col">${l}</th>`).join('')}</tr></thead><tbody>${validationRows}</tbody></table></div>
<p>Three selected examples show the much later FY2023 classifications. Annual statements may have appeared after closure decisions.</p>
<ul>${validation.closures.map(row=>`<li>${esc(row.name)} · ${esc(row.band)}. <a href="${esc(row.source)}">Closure source</a></li>`).join('')}</ul>`;

const shocks=[0,0,0];
let horizonStart=2024,horizons=[2027,2029,2034];
const {data:marketsData,forecast}=window.Recruitment;
const states=Object.keys(marketsData.pools).sort();
byId('pool-state').innerHTML=['US',...states].map(st=>`<option>${st}</option>`).join('');
function comparison(labels,columns){
  const header=['2024',...horizons.slice(1)];
  return '<div class="market-grid"><span>Group</span>'+header.map(y=>'<strong>'+y+'</strong>').join('')+
    labels.map((label,i)=>'<span>'+label+'</span>'+columns.map((values,j)=>{
      const v=values[i],base=columns[0][i];
      return '<span>'+number(Math.round(v))+(j&&base?'<small>'+signed(v/base-1)+'</small>':'')+'</span>';
    }).join('')).join('')+'</div>';
}
function poolView(){
  const st=byId('pool-state').value;
  const columns=[2024,...horizons.slice(1)].map(y=>
    (st==='US'?states:[st]).reduce((a,k)=>[marketsData.grads[k][y],...marketsData.pools[k][marketsData.years.indexOf(y)]].map((v,j)=>v+a[j]),[0,0,0,0,0]));
  byId('pool-view').innerHTML=comparison(['High school graduates','Ages 18–24','Ages 25–34','Ages 35–64','Ages 65+'],columns);
}
byId('pool-state').onchange=poolView;
poolView();
const modeled=roster.filter(s=>s.scenario);
const priced=modeled.filter(s=>s.scenario.price);
const availability=s=>!s.scenario?'none':s.scenario.price?'both':'enroll';
const signedCount=v=>v==null?'—':(Math.round(v)>0?'+':'')+number(Math.round(v)||0);
const dollars=v=>v==null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2,signDisplay:'exceptZero'}).format(Math.round(v));
function options(){
  return {path:byId('recovery').value,mode:byId('local').value,trend:+byId('trend').value,shocks};
}
function controls(){
  return '<div class="shocks">'+['In-state','Out-of-state','International'].map((label,i)=>
    `<fieldset><legend>${label}</legend>${[-10,-5,0,5,10].map(n=>`<button type="button" data-market="${i}" data-step="${n}" aria-pressed="${shocks[i]===n}">${n?(n>0?'+':'')+n+'%':'Hold'}</button>`).join('')}</fieldset>`).join('')+'</div>';
}
const compactUSD=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2});
function stressRows(s){
  const heads=s?s.fall_2024:sum(modeled,item=>item.fall_2024);
  const tuition=s?s.annual[5]?.net_tuition:sum(priced,item=>item.annual[5].net_tuition);
  const revenue=s?s.annual[5]?.total_revenue:sum(priced,item=>item.annual[5].total_revenue);
  const settings=options();
  const items=s?[s]:modeled;
  const mix=[];
  const results=[2024,...horizons].map(y=>{
    const values=[0,0,0,0,0],counts=Array(8).fill(0);
    for(const item of items){
      const {changes,fees,groups,paths}=forecast(item,y,y===2024?{}:settings);
      [...groups,...paths].forEach((v,k)=>counts[k]+=v);
      changes.forEach((v,k)=>values[k]+=v);
      fees.forEach((v,k)=>{if(v!=null){values[k+2]+=v;values[4]+=v}});
    }
    if(s&&!s.scenario.price)values.fill(null,2);
    if(y!==horizons[0])mix.push(counts);
    const [ug,pg,,,delta]=values;
    const total=number(Math.round(heads+ug+pg));
    const future=delta==null?'—':compactUSD.format(tuition+delta);
    const exposure=delta==null?'—':signed(delta/revenue);
    return {year:y,values,total,future,exposure,change:signed((ug+pg)/heads)};
  });
  results.shift();
  if(!s){
    const last=results.at(-1);
    byId('tuition-reading').textContent='By '+last.year+', the selected scenario changes annual net tuition by '+dollars(last.values[4])+' across '+number(priced.length)+' schools, at 2024 prices. The estimate holds aid and study loads constant.';
  }
  const peak=Math.max(1,...results.flatMap(r=>r.values.slice(0,2).map(Math.abs)));
  return `<div class="stress-grid">${results.map(({year,values:v,total,future,exposure,change})=>`<article>
    <h4>${year-horizonStart} years · ${year}</h4>
    <div class="future">Projected enrollment <strong>${total}</strong> ${change} vs. fall 2024</div>
    ${['Undergraduate','Graduate'].map((label,k)=>`<div>${label} change <b>${signedCount(v[k])}</b></div>
      <div class="change-track"><i style="width:${50*Math.abs(v[k])/peak}%;${v[k]<0?'right:50%;background:#ad4c32':'left:50%'}"></i></div>
      <small>Tuition change ${dollars(v[k+2])}</small>`).join('')}
    <div class="combined">Projected annual net tuition <strong>${future}</strong>
    <div>Tuition change <b>${dollars(v[4])}</b></div>
    <div>As % of FY2024 revenue <b>${exposure}</b></div></div></article>`).join('')}</div>`+mixView(mix,s,settings);
}
function mixView(mix,s,settings){
  const site=s&&marketsData.sites[s.uid];
  const local=site&&({recent:site.county,historical:site.historic&&site.county,urban:site.city})[settings.mode];
  const note=s&&settings.mode!=='state'?(local?'Local adjustment for '+esc(local):'No local match. State baseline applied.'):'';
  const share=mix.map(a=>a.slice(0,3).map(x=>x/(a[0]+a[1]+a[2])));
  return `<p>${note}</p><details><summary>Enrollment by market and pathway</summary>
    <p>Estimated shares in 2024, ${horizons[1]} and ${horizons[2]}</p>
    ${['In-state','Out-of-state','International'].map((label,i)=>`<div>${label} &nbsp; ${share.map(a=>percent(a[i])).join(' → ')}</div>`).join('')}
    ${comparison(['In-state','Out-of-state','International'],mix)}
    <p>The same students by pathway</p>
    ${comparison(['First-time','Transfer in','Continuing','Nondegree','Graduate'],mix.map(a=>a.slice(3)))}</details>`;
}
function scenarioProfile(s){
  const m=s.scenario;
  return '<h3>Recruitment stress test</h3>'+(m?`<p>${percent(m.home)} of entrants with covered origins came from in state. ${m.price?'Estimated net tuition per weighted student $'+number(Math.round(m.price))+'.':'Tuition estimate unavailable.'}</p>
    <p>Age 25+ among undergraduates (${m.ageYears[0]}) · ${percent(1-m.age[0][0])}${m.pg?' and graduates ('+m.ageYears[1]+') · '+percent(1-m.age[1][0]):''}.</p>
    <p>Changes apply across all profiles. <a href="#stress">See assumptions and totals</a>.</p>${controls()}<div data-results="${s.uid}" aria-live="polite">${stressRows(s)}</div>`:
    `<p>${esc(s.scenario_status)}. We cannot calculate a comparable scenario.</p>`);
}
byId('coverage').textContent=`Enrollment estimates cover ${number(modeled.length)} institutions. Tuition totals cover the ${number(priced.length)} with comparable financial data. `;
byId('national-controls').innerHTML=controls();
byId('national-results').innerHTML=stressRows();
document.addEventListener('click',event=>{
  const button=event.target.closest('button[data-market]');
  if(!button)return;
  shocks[+button.dataset.market]=+button.dataset.step;
  document.querySelectorAll('button[data-market]').forEach(b=>b.setAttribute('aria-pressed',String(shocks[+b.dataset.market]===+b.dataset.step)));
  refreshScenarios();
});
function refreshScenarios(){
  horizonStart=+byId('clock').value;
  horizons=[3,5,10].map(n=>horizonStart+n);
  poolView();
  byId('national-results').innerHTML=stressRows();
  document.querySelectorAll('[data-results]').forEach(el=>el.innerHTML=stressRows(roster.find(s=>s.uid===el.dataset.results)));
}
for(const id of ['clock','local','recovery','trend'])byId(id).onchange=refreshScenarios;
function profile(s) {
  return `<details><summary><strong>${esc(s.name)}</strong><span>${esc(s.state)} · ${esc(s.control)}</span>
    <span class="tag" style="--swatch:${colors[labels.indexOf(s.band)]}">${score(s)}</span></summary>
    <p>${esc(s.reason)}. ${esc(s.form||'Finance form unavailable')} · FY2024.</p>
    ${s.risk_score?`<p>Result / revenue <b>${percent(s.result_ratio)}</b> · Expendable assets / expenses <b>${percent(s.asset_ratio)}</b> · Debt / revenue <b>${percent(s.debt_ratio)}</b></p>`:''}
    ${snapshot(s)}
    ${scenarioProfile(s)}
    <p><a href="?school=${s.uid}#explorer">Link to this profile</a></p>
    ${detailed.has(s.uid)?`<p><a href="cases.html#school-${s.uid}">Open detailed financial profile and scenarios</a></p>`:''}</details>`;
}
byId('band').insertAdjacentHTML('beforeend',labels.map(label=>`<option>${label}</option>`).join(''));
const pageSize=6;
byId('clear-all').onclick=()=>{
  for(const id of ['availability','pattern','group','direction','query','sector','band'])byId(id).value='';
  page=0;renderExplorer();byId('query').focus();
};
function jumpToResults(){
  byId('filter-panel').open=false;
  byId('explorer').scrollIntoView();
  byId('query').focus({preventScroll:true});
}
let page=0;
function renderExplorer() {
  const q=byId('query').value.trim().toLowerCase();
  const sector=byId('sector').value, band=byId('band').value;
  const matches=roster.filter(s=>(!byId('availability').value||availability(s)===byId('availability').value)&&(!byId('pattern').value||(byId('pattern').value==='debt'?debtGroup:diverging).has(s))&&(!byId('group').value||groupIndex(s)===Number(byId('group').value))&&
    (!byId('direction').value||s.trajectory===byId('direction').value)&&(!sector||s.control===sector)&&(!band||s.band===band)&&
    (!q||s.name.toLowerCase().includes(q)||s.state.toLowerCase()===q||s.uid===q));
  const pages=Math.max(1,Math.ceil(matches.length/pageSize));
  page=Math.min(page,pages-1);
  const filters=[...document.querySelectorAll('.filters select')].filter(el=>el.value);
  byId('active-filters').textContent=filters.map(el=>el.selectedOptions[0].textContent).join(' · ');
  byId('filtered-risk').innerHTML=!matches.length?'<p>No matches. Try another name or clear the filters.</p>':
    matches.length>1&&matches.length<roster.length?'<details><summary>Risk breakdown for '+number(matches.length)+' matches</summary>'+riskChart(matches)+'</details>':'';
  byId('roster').innerHTML=matches.slice(page*pageSize,(page+1)*pageSize).map(profile).join('');
  byId('page').textContent=matches.length?`Page ${page+1} of ${pages} · ${number(matches.length)} matches`:'0 matches';
  byId('prev').disabled=page===0;
  byId('next').disabled=page+1===pages;
}
for(const id of ['availability','pattern','group','direction','query','sector','band']) byId(id).addEventListener(id==='query'?'input':'change',()=>{page=0;renderExplorer();});
for(const id of ['prev','next'])byId(id).onclick=()=>{
  page+=id==='prev'?-1:1;
  renderExplorer();
  byId('roster').querySelector('summary')?.focus();
};
const focusUid=new URLSearchParams(location.search).get('school');
if(roster.some(s=>s.uid===focusUid))byId('query').value=focusUid;
renderExplorer();
if(focusUid && byId('query').value===focusUid)byId('roster').querySelector('details').open=true;
function openValidation(){
  if(location.hash==='#validation'){
    byId('validation').open=true;
    byId('validation').scrollIntoView();
  }
}
window.addEventListener('hashchange',openValidation);
byId('risk-check').querySelector('a').onclick=()=>{byId('validation').open=true};
openValidation();
