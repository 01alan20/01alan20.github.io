 'use strict';
const R=window.REPORT,$=id=>document.getElementById(id);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n===null?'Below 10':n.toLocaleString('en'),pct=(n,d)=>d?`${(100*n/d).toFixed(1)}%`:'—';
function bars(items,denominator){const max=Math.max(1,...items.map(x=>x.count||0));return items.map(x=>`<div class="bar-row"><span>${esc(x.label)}</span><div class="bar-track"><div class="bar-fill" style="width:${100*(x.count||0)/max}%"></div></div><span class="bar-value">${fmt(x.count)}${denominator&&x.count!==null?` <small>${pct(x.count,denominator)}</small>`:''}</span></div>`).join('');}
function table(headers,rows){return `<table><thead><tr>${headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((v,i)=>i?`<td>${esc(v)}</td>`:`<th scope="row">${esc(v)}</th>`).join('')}</tr>`).join('')}</tbody></table>`;}
const metrics=[['Enquiries',R.total],['Visit or event recorded',R.visit],['Currently enrolled',R.enrolled],['Enrolment history',R.ever]];
$('kpis').innerHTML=metrics.map(([label,n])=>`<div class="kpi"><span>${label}</span><strong>${fmt(n)}</strong></div>`).join('');
const peak=Math.max(...R.quarters.map(x=>x.count));
$('trend').innerHTML=R.quarters.map((q,i)=>`<div class="trend-col"><div class="trend-value">${fmt(q.count)}</div><div class="trend-bar" style="height:${108*q.count/peak}px" title="${esc(q.label)}: ${q.count} enquiries${i===0||i===R.quarters.length-1?' (partial quarter)':''}"></div><span>${q.label.replace(' ','<br>')}${i===0||i===R.quarters.length-1?'<small>Partial</small>':''}</span></div>`).join('');
$('timing').innerHTML=R.intervals.map((t,i)=>`<div class="timing-row" title="Median calendar days among valid date pairs. Inconsistent dates excluded; repeat visits may be overwritten."><div>${['Enquiry to tour date','Enquiry to application','Tour date to application'][i]}<small>${fmt(t.n)} valid records</small></div><strong>${t.median} <span>days</span></strong></div>`).join('');
const decisions={leaders:['Build on the school’s community',`${pct(R.ever,R.total)} of enquiries have enrolment history. Focus the next discussion on how families discover the school and connect through visits and events.`],marketing:['Make community recommendations easier','Parents and word of mouth are the largest combined source of discovery answers. Support recommendations alongside search.'],admissions:['Give each enquiry a clear next step',`${fmt(R.visit)} enquiries have a visit or event recorded. Make the invitation and follow-up easy for families to act on.`]};
function audience(role){$('decision').innerHTML=`<h3>${decisions[role][0]}</h3><p>${decisions[role][1]}</p>`;}
document.querySelectorAll('[data-role]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-role]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));audience(b.dataset.role);}));audience('leaders');
$('connection').innerHTML=bars([{label:'Visit or event recorded',count:R.visit},{label:'No visit or event recorded',count:R.total-R.visit}],R.total);
$('history-share').textContent=pct(R.ever,R.total);
function channels(key){$('channels').innerHTML=bars([...R.sources].sort((a,b)=>(b[key]||0)-(a[key]||0)).map(s=>({label:s.label,count:s[key]})),key==='count'?R.total:null);}
document.querySelectorAll('[data-channel]').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('[data-channel]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));channels(b.dataset.channel);}));channels('count');
const discovery=R.discovery.filter(x=>x.label!=='Unknown');$('hear').innerHTML=bars(discovery,R.discoveryKnown);
$('community-share').textContent=pct(discovery.find(x=>x.label==='Parents & word of mouth').count,R.discoveryKnown);
$('discovery-coverage').textContent=`${fmt(R.discoveryKnown)} answers · ${pct(R.discoveryKnown,R.total)} response coverage`;
function engagement(){const e=R.engagement[$('metric').value];$('engagement-chart').innerHTML=table(['Outcome','People','Activity recorded','Median activity'],e.outcomes.map(o=>[o.label,fmt(o.count),`${fmt(o.recorded)} (${pct(o.recorded,o.count)})`,o.median===null?'—':String(o.median)]));
$('engagement-insight').textContent=$('metric').value==='clicks'?'Recorded email clicks have the same median for enrolled and dropped enquiries. Low coverage limits what this comparison can tell us.':'Activity counts show the contact recorded against each outcome. Event timestamps would help explain the sequence.';}
$('metric').addEventListener('change',engagement);engagement();
