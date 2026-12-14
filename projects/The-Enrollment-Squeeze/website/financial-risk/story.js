'use strict';
const schools = window.schoolStory;
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
const pct = value => value === '' || value == null ? '—' :
  new Intl.NumberFormat('en-US', {style:'percent', maximumFractionDigits:1, minimumFractionDigits:1, signDisplay:'exceptZero'}).format(Number(value));
const count = value => value === '' || value == null ? '—' : Number(value).toLocaleString('en-US');
const money = value => value === '' || value == null ? '—' :
  new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', maximumFractionDigits:1}).format(Number(value)/1e6);
const labels = ['Low','Moderate','Elevated','High','Very high','Unrated'];
document.querySelector('#overview').innerHTML = labels.map((label, i) => {
  const count = schools.filter(s => s.research_label === label).length;
  return '<div><strong>'+count+'</strong><span>'+(i<5 ? (i+1)+' · ' : '')+label+'</span></div>';
}).join('');

function table(title, rows, fields) {
  const header = fields.map(([label]) => '<th scope="col">'+label+'</th>').join('');
  const body = rows.map(row => '<tr>'+fields.map(([,key,format],i) =>
    i === 0 ? '<th scope="row">'+escape(row[key])+'</th>' : '<td>'+escape(format(row[key],row))+'</td>'
  ).join('')+'</tr>').join('');
  return '<div class="tables" tabindex="0" role="region" aria-label="'+escape(title)+'"><table><caption>'+title+'</caption><thead><tr>'+header+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}

function historyChanges(school) {
  const first = school.history[0];
  const last = school.history.at(-1);
  const measures = [['Net tuition','net_tuition'],['Expenses','expenses'],['Debt','plant_related_debt']];
  return '<div class="changes"><b>Real change, FY2019 to FY2024</b>' + measures.map(([label,key]) => {
    const column = key+'_2025_dollars';
    const value = Number(first[column]) > 0 && last[column] !== '' &&
      !(key === 'plant_related_debt' && school.history.some(row => row.plant_debt_quality_note))
      ? Number(last[column])/Number(first[column])-1 : null;
    return `<div><span>${label}</span><strong>${pct(value)}</strong></div>`;
  }).join('')+'</div>';
}

function trendChart(school, title, key, format) {
  const rows = school.history;
  const values = rows.map(row => row[key] === '' || row[key] == null ? null : Number(row[key]));
  const observed = values.filter(Number.isFinite);
  if (!observed.length) return '';
  const low = Math.min(...observed), high = Math.max(...observed);
  const padding = (high-low)*.12 || Math.max(Math.abs(high)*.05,1);
  const point = (value,index) => [8+index*56, 10+94*(high+padding-value)/(high-low+2*padding)];
  const segments = values.map((value,index) => {
    if (!index || !Number.isFinite(value) || !Number.isFinite(values[index-1])) return '';
    const a = point(values[index-1],index-1), b = point(value,index);
    return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
  }).join('');
  const dots = values.map((value,index) => {
    if (!Number.isFinite(value)) return '';
    const [x,y] = point(value,index);
    return `<circle cx="${x}" cy="${y}" r="3"><title>${rows[index].year}: ${escape(format(value))}</title></circle>`;
  }).join('');
  return `<figure class="trend"><figcaption><strong>${title}</strong><span>${escape(format(values[0]))} → ${escape(format(values.at(-1)))}</span></figcaption>
    <svg viewBox="0 0 296 116" role="img" aria-label="${escape(rows.map((r,i)=>r.year+' '+format(values[i])).join(', '))}">
      <path d="M8 10H288 M8 57H288 M8 104H288" class="guides"/>${segments}${dots}
    </svg><div class="trend-years">${rows.map(r=>'<span>'+r.year+'</span>').join('')}</div></figure>`;
}

function schoolOutlook(school) {
  const cases = [['adverse_competition','Lose share'],['demographic_only','Hold share'],['recruitment_recovery','Gain share']];
  const charts = [2029,2031,2036].map((year,i) => {
    const scenarios = school.scenarios.filter(row=>Number(row.target_year)===year);
    const bars = cases.map(([key,label]) => {
      const value = Number(scenarios.find(row=>row.scenario===key).modeled_entrant_equivalent_change_pct);
      return `<div class="outlook-row"><span>${label}</span><div class="track" aria-hidden="true"><span class="bar ${value<0?'loss':''}" style="left:${75+Math.min(0,value)*250}%;width:${Math.abs(value)*250}%"></span></div><strong>${pct(value)}</strong></div>`;
    }).join('');
    return `<figure class="outlook"><figcaption><a href="#y${year}">${[3,5,10][i]} years · ${year}</a></figcaption>
      ${bars}<div class="outlook-row" aria-hidden="true"><div class="scale"><span>−30%</span><span class="zero">0%</span><span>+10%</span></div></div></figure>`;
  }).join('');
  const coverage = pct(school.origin_coverage).replace('+','');
  const home = pct(school.home_share).replace('+','');
  const scenario = school.scenarios.find(row=>row.target_year==='2036' && row.scenario==='demographic_only');
  const growth = Number(scenario.weighted_high_school_graduate_pool_change);
  const offset = 1/(1+growth)-1;
  return `<h3>What recruitment could look like</h3><p class="note">Home-state concentration is ${home} in ${escape(school.home_state)} among entrants with known U.S. origins (coverage ${coverage}). To hold its entering class size in those markets by 2036, the school would need ${offset>0 ? pct(offset).replace('+','')+' more recruitment share, in relative terms' : 'no increase in recruitment share'}, assuming constant college participation.</p><div class="outlook-grid">${charts}</div>
  <p class="note">Change from the 2026 baseline for first-time undergraduates from known U.S. recruiting origins. Lose and gain scenarios change recruitment share by 5% relative to holding share.</p>`;
}

function pathway(school) {
  const latest = school.history.at(-1);
  const part = (n,d) => n != null && d > 0 ? pct(n/d).replace('+','') : '—';
  const readiness = [
    latest.SATPCT > 0 && latest.SATVR50 && latest.SATMT50 ? `SAT medians ${latest.SATVR50} reading and writing and ${latest.SATMT50} math (${latest.SATPCT}% submitted)` : '',
    latest.ACTPCT > 0 && latest.ACTCM50 ? `ACT median ${latest.ACTCM50} (${latest.ACTPCT}% submitted)` : ''
  ].filter(Boolean).join('. ');
  const stages = [['Applicants',latest.applications],['Admitted',latest.admissions],['Enrolled',latest.admitted_enrolled]];
  const bar = ([label,total]) => `<div class="outlook-row"><span>${label}</span><div class="track pathway-track" aria-hidden="true"><span class="bar" style="width:${Number(latest.applications)>0 ? 100*Number(total)/Number(latest.applications) : 0}%"></span></div><strong>${count(total)}</strong></div>`;
  return `<h3>Where the entering class changes size</h3>
    <div class="trend-grid"><figure class="outlook"><figcaption>Fall 2024 first-time undergraduate admissions</figcaption>${stages.map(bar).join('')}
    <p class="note">Admit rate ${part(latest.admissions,latest.applications)} · enrollment yield ${part(latest.admitted_enrolled,latest.admissions)}</p></figure>
    <figure class="outlook"><figcaption>Fall 2023 cohort retained in fall 2024</figcaption>
    <p><b>${part(latest.RET_NMF,latest.RRFTCTA)}</b> full-time · ${count(latest.RET_NMF)} of ${count(latest.RRFTCTA)}</p>
    <p><b>${part(latest.RET_NMP,latest.RRPTCTA)}</b> part-time · ${count(latest.RET_NMP)} of ${count(latest.RRPTCTA)}</p></figure></div>
    <p class="note">Admissions count applications to this institution. Retention follows a separate, earlier cohort.</p>
    <p><b>Academic preparation.</b> ${readiness ? escape(readiness)+'. Scores describe test submitters.' : 'Comparable submitted-score medians are unavailable in this extract.'}</p>
    <details class="pathway-history"><summary>Annual admissions and retention since 2019</summary>
      ${table('Fall reporting year',school.history,[['Fall','year'],['Applications','applications',count],['Admitted','admissions',count],['Enrolled','admitted_enrolled',count],['Yield','admissions_yield',v=>pct(v).replace('+','')],['Full-time retention','RET_PCF',(v,r)=>part(r.RET_NMF,r.RRFTCTA)],['Part-time retention','RET_PCP',(v,r)=>part(r.RET_NMP,r.RRPTCTA)]])}
    </details>`;
}

function graduateOutlook(school) {
  const population = window.marketContext.graduate.population;
  const latest = school.history.at(-1);
  const domestic = Number(latest.domestic_graduate);
  const international = Number(latest.international_graduate);
  const base = year => domestic * population[year]/population[2024];
  return `<h3>Graduate enrollment</h3><div class="trend-grid">
    ${trendChart(school,'Domestic graduate students','domestic_graduate',count)}
    ${trendChart(school,'International graduate students','international_graduate',count)}
    </div>
    ${table('Graduate enrollment sensitivity · students', [2029,2031,2036].map(year=>({year, lower:Math.round(base(year)*.95+international), same:Math.round(base(year)+international), upper:Math.round(base(year)*1.05+international)})),
      [['Year','year'],['Lose share','lower',count],['Hold share','same',count],['Gain share','upper',count]])}
    <p class="note">Illustrative national scenario. Domestic graduate headcount scales with the U.S. population ages 25–34 from fall 2024, with participation held fixed and recruitment share varied by ±5%. International graduate headcount stays at its 2024 level. The age group is a proxy for the potential market and includes people without a bachelor’s degree. Adult learners outside the age range and program-level differences are unmodeled. <a href="https://www.census.gov/data/datasets/2023/demo/popproj/2023-popproj.html">Census projection data</a></p>`;
}

function financialConnection(school) {
  const last = school.accounts.at(-1);
  const fmt = value => value == null || value === '' ? 'Unavailable' : money(value)+'m';
  const loss = school.international_stress;
  return `<h3>How much financial room is there?</h3>
    <div class="changes"><b>FY${escape(last.fiscal_year)} financial evidence</b>
    <div><span>Net tuition</span><strong>${fmt(last.net_tuition)}</strong></div>
    <div><span>Operating cash flow</span><strong>${fmt(last.operating_cash_flow)}</strong></div>
    <div><span>Debt outstanding</span><strong>${fmt(last.borrowings)}</strong></div></div>
    <p class="note">A smaller entering class or weaker retention can reduce tuition receipts. The financial effect depends on aid, tuition rates, the student mix and how long students remain enrolled. Cash flow and principal payments show different parts of the capacity to absorb a shortfall.</p>
    <p class="note">${loss ? 'At FY2025 prices and modeled net yields, a 20% decline in the international student stock implies '+fmt(loss)+' in annual net tuition exposure.' : 'A comparable international tuition stress estimate is unavailable for this school.'} The domestic and graduate scenarios show headcount exposure. The provisional university-wide band above reflects the latest available financial evidence.</p>`;
}


function millions(value) {
  return value == null || value === '' ? '—' : money(value)+'m';
}

function debtSchedule(school) {
  const schedules = school.debt_schedules || [];
  if (!schedules.length) return '<p>Annual campus debt payments are unavailable on a comparable basis. UT Austin’s campus and system financing require reconciliation.</p>';
  return schedules.map(schedule => {
    const rows = schedule.payments.map(row=>({...row,total:row.interest == null ? null : row.principal+row.interest}));
    if (schedule.later_principal != null) rows.push({
      year:'After FY'+schedule.payments.at(-1).year,
      principal:schedule.later_principal,
      interest:schedule.later_interest,
      total:schedule.later_interest == null ? null : schedule.later_principal+schedule.later_interest
    });
    const columns = [['Fiscal year','year'],['Principal','principal',millions]];
    if (rows.some(r=>r.interest != null)) columns.push(['Interest','interest',millions],['Principal + interest','total',millions]);
    return `<details class="pathway-history"><summary>Debt schedule · FY${schedule.statement_year} statement</summary>
    ${table('Scheduled payments · nominal dollars',rows,columns)}
    <p class="note">${escape(schedule.scope)} <a href="${escape(schedule.source)}">Financial statements, PDF page ${schedule.page}</a>.</p></details>`;
  }).join('');
}

function cashflowAssessment(outlook,value) {
  if (outlook.cashflow_2025 == null) return '—';
  const result = outlook.cashflow_2025+value;
  if (result < 0) return millions(result)+(outlook.cashflow_2025 < 0 ? ' · stays negative' : ' · turns negative');
  return millions(result)+(outlook.cashflow_2025 < 0 ? ' · turns nonnegative' : ' · stays nonnegative');
}

function breakEven(outlook, rows) {
  if (outlook.cashflow_2025 == null) return '';
  const yields = ['domestic_undergraduate','domestic_graduate'].map(group => {
    const headcount = outlook.headcounts[group];
    return headcount > 0 ? outlook.groups[group]/headcount : null;
  });
  const estimates = rows.map(row => {
    const gap = Math.max(0, -(outlook.cashflow_2025+row.total));
    const equivalents = netYield => gap===0 ? 0 : netYield>0 ? Math.ceil(gap/netYield) : null;
    return {year:row.year,gap,ug:equivalents(yields[0]),pg:equivalents(yields[1])};
  });
  return table('Operating cash-flow break-even',estimates,[['Year','year'],['Cash-flow gap','gap',millions],
    ['Additional undergraduate equivalents','ug',count],['Additional graduate equivalents','pg',count]]) +
    '<p class="note">Each column is an alternative at that group’s modeled annual net tuition. An equivalent can come from recruitment or retention. This calculation holds costs fixed and excludes debt principal.</p>';
}

function liquidityTimeline(school) {
  const schedule = school.debt_schedules?.find(item=>item.statement_year===Number(school.financial_year));
  const first = schedule?.payments[0];
  return `<h3>Liquidity and debt timeline</h3>
    <p>At the FY${escape(school.financial_year)} statement date, disclosed financial assets available within a year were <b>${millions(school.available_financial_assets_usd)}</b>. These assets can include more than cash. ${first ? 'FY'+first.year+' scheduled principal in the disclosed debt table was '+millions(first.principal)+'.' : 'Comparable next-year principal is unavailable from that statement.'}</p>
    ${school.unitid==='165015' ? '<p class="note">The FY2025 Brandeis statement records a mandatory put in 2035 for Series T-2 bonds. <a href="https://projects.propublica.org/nonprofits/display_audit/2025-06-GSAFAC-0000413531">FY2025 audit, PDF page 24</a>.</p>' : ''}
    ${school.unitid==='144740' ? '<p class="note">The Illinois Finance Authority authorized a Series 2026 refunding of some outstanding obligations in September 2026. The FY2025 schedule predates that authorization. <a href="https://www.il-fa.com/wp-content/uploads/2026/09/Public-Board-Book-v1.1.pdf#page=25">Authority resolution</a>.</p>' : ''}
    ${debtSchedule(school)}`;
}

const scenarioGroups = [['in-state','In-state origin'],['out-of-state','Out-of-state origin'],['international','International enrollment']];
function scenarioControls() {
  const options = [[-10,'−10%'],[-5,'−5%'],[0,'Hold'],[5,'+5%'],[10,'+10%']]
    .map(([value,label])=>`<option value="${value}" ${value===0?'selected':''}>${label}</option>`).join('');
  return scenarioGroups.map(([key,label])=>`<label>${label} <select data-scenario="${key}">${options}</select></label>`).join('');
}
function scenarioKey(panel) {
  return scenarioGroups.map(([key])=>Number(panel.querySelector(`[data-scenario="${key}"]`).value)).join(',');
}

function signedCount(value) { return value > 0 ? '+'+count(value) : count(value); }

function signedMillions(value) { return value > 0 ? '+'+millions(value) : millions(value); }

function renderFinancialCases(panel,school) {
  const outlook = school.financial_outlook;
  const key = scenarioKey(panel);
  const cases = [2029,2031,2036].map(year=>outlook.cases[year+','+key]);
  const available = outlook.groups && Object.keys(outlook.groups).length>0;
  const bridge = '<div class="outlook-bridge" aria-label="Enrollment to cash flow by horizon">' + cases.map(row=>{
    const years = row.year-2026;
    const cash = outlook.cashflow_2025 != null && row.total != null ? outlook.cashflow_2025+row.total : null;
    return `<section class="bridge-row" aria-label="${years}-year outlook">
      <h4>${years} years <span>${row.year}</span></h4>
      <div class="bridge-level"><span>Undergraduate</span><strong>${signedCount(row.ug_students)}</strong><small>students</small>
        ${available?`<b>${signedMillions(row.undergrad)}</b><small>net tuition</small>`:''}</div>
      <div class="bridge-level"><span>Postgraduate</span><strong>${signedCount(row.pg_students)}</strong><small>students</small>
        ${available?`<b>${signedMillions(row.graduate)}</b><small>net tuition</small>`:''}</div>
      <div class="bridge-total"><span>Combined net tuition change</span><strong>${signedMillions(row.total)}</strong>
        <span>Operating cash flow after change</span><strong>${millions(cash)}</strong>
        ${cash==null?'':`<small>${millions(outlook.cashflow_2025)} baseline ${row.total<0?'−':'+'} ${millions(Math.abs(row.total))} tuition</small>`}</div>
      </section>`;
  }).join('')+'</div>';
  const legend = '<p class="note">Student changes are relative to the 2026 baseline. Dollar values are annual in FY2025 dollars.</p>';
  if (!available) {
    panel.querySelector('.financial-results').innerHTML = bridge + legend + '<p class="note">'+escape(outlook.status.replace(/^withheld:\s*/,''))+'. Tuition and cash-flow estimates are unavailable.</p>';
    return;
  }
  const bound = Math.max(1,...Object.values(outlook.cases).map(row=>Math.max(Math.abs(row.low),Math.abs(row.high))));
  const chart = cases.map(row=>{
    const from = 50+Math.min(0,row.total)/bound*50;
    const width = Math.abs(row.total)/bound*50;
    const low = 50+row.low/bound*50;
    const interval = (row.high-row.low)/bound*50;
    return `<div class="row"><b>${row.year}</b><div class="finance-track" aria-hidden="true">
      <span class="finance-range" style="left:${low}%;width:${interval}%"></span>
      <span class="bar ${row.total<0?'loss':''}" style="left:${from}%;width:${width}%"></span>
      </div><span class="value">${millions(row.total)}</span></div>`;
  }).join('');
  const debt = (school.debt_schedules || []).find(s=>s.statement_year===Number(school.financial_year));
  const rows = cases.map(row=>{
    const payment = debt?.payments.find(item=>item.year===row.year);
    return {...row,cashflow:cashflowAssessment(outlook,row.total),principal:payment?.principal,
      debtService:payment?.interest == null ? null : payment.principal+payment.interest,
      range:millions(row.low)+' to '+millions(row.high)};
  });
  panel.querySelector('.financial-results').innerHTML = bridge + legend + `
    <details class="pathway-history"><summary>See ranges, scheduled debt payments and break-even</summary>
    <div class="finance-chart"><p class="note">Annual change in net tuition · FY2025 dollars. Thin line shows the assumption range.</p>${chart}</div>
    ${table('Financial exposure by horizon',rows,[['Year','year'],['Undergraduate tuition','undergrad',millions],
      ['Postgraduate tuition','graduate',millions],
      ['Total tuition change','total',millions],['Assumption range','range',escape],
      ['FY2025 cash flow + tuition change','cashflow',escape],['Scheduled principal · nominal','principal',millions],['Principal + interest · nominal','debtService',millions]])}
    ${breakEven(outlook,rows)}</details>`;
}

function combinedFinancialOutlook(school) {
  const outlook = school.financial_outlook;
  const names = {domestic_undergraduate:'Domestic undergraduate',domestic_graduate:'Domestic graduate',
    international_undergraduate:'International undergraduate',international_graduate:'International graduate'};
  const allocation = Object.entries(outlook.groups).map(([key,amount])=>({name:names[key],amount}));
  if (outlook.residual) allocation.push({name:'Other tuition, kept constant',amount:outlook.residual});
  const covered = outlook.reported_tuition ? pct((outlook.reported_tuition-outlook.residual)/outlook.reported_tuition).replace('+','') : '';
  return `<h3>University-wide financial outlook</h3>
    <p><b>Financial starting point.</b> ${escape(school.research_label)} provisional vulnerability (FY${escape(school.financial_year)}). FY2025 operating cash flow used in this sensitivity: ${millions(outlook.cashflow_2025)}.</p>
    <p>In-state and out-of-state controls change recruitment share relative to each group’s projected market. They use first-time undergraduate recruiting origins and a shared domestic net tuition estimate. The postgraduate split uses those same origin weights as a proxy and scales the market with the national population ages 25–34. The international control changes headcount at both levels. Prices and average tuition discounts stay fixed at FY2025 levels.</p>
    <div class="financial-panel" data-financial="${escape(school.unitid)}">
      ${scenarioControls()}
      <div class="financial-results" aria-live="polite"></div>
    </div>
    <p class="note">The FY2025 cash-flow comparison shows what happens if each dollar of tuition change flows through to operating cash flow and other revenue and costs stay fixed. Principal in the outlook table comes from the same statement vintage as the displayed risk band. Amounts are in nominal dollars. Blank years may be included in a later-years total below.</p>
    ${allocation.length ? `<details class="pathway-history"><summary>Tuition allocated by student group · ${covered} of FY2025 net tuition</summary>
    ${outlook.reported_levels ? table('Reported FY2025 net tuition by degree level',outlook.reported_levels,[['Level','name'],['Net tuition','amount',millions]]) : ''}
    ${table('Modeled FY2025 net tuition',allocation,[['Student group','name'],['Net tuition','amount',millions]])}
    <p class="note">${escape(outlook.group_basis)}. These allocations use published prices, enrollment and assumed student load and net yield. Reported total net tuition was ${millions(outlook.reported_tuition)}. <a href="${escape(outlook.source)}">Tuition source, PDF page ${escape(outlook.page)}</a>.</p>
    <p class="note">The undergraduate model follows up to four entering cohorts and repeats the observed first-year retention rate for each additional year. It bounds the overlap between domestic status and known U.S. origin from the two reported totals. Graduate enrollment follows the Census age 25–34 proxy. The range varies overlap, part-time load and relative international net yield. It describes sensitivity to assumptions rather than a statistical interval.</p>
    </details>` : ''}${liquidityTimeline(school)}`;
}


function renderSchools() {
  const list = document.querySelector('#schools');
  const open = new Set([...list.querySelectorAll('details[open]')].map(el=>el.id));
  const ordered = [...schools].sort((a,b) => {
    if (sort.value === 'name') return a.institution.localeCompare(b.institution);
    if (sort.value === 'tuition') return realChange(a)-realChange(b);
    return (Number(b.research_band)||0)-(Number(a.research_band)||0) || a.institution.localeCompare(b.institution);
  });
  list.innerHTML = ordered.map(s => {
    const id = 'school-'+s.unitid;
    const risk = s.research_band ? s.research_band+' / 5 '+s.research_label : 'Unrated';
    return `<details id="${id}" ${open.has(id)?'open':''}><summary><strong>${escape(s.institution)}</strong><span class="band ${Number(s.research_band)>=4?'high':''}">${escape(risk)}</span><span class="meta">FY${escape(s.financial_year)} · ${escape(s.financial_direction)} · real tuition since 2019 ${pct(realChange(s))}</span></summary>
      <p>${escape(s.reason)}. Data confidence: ${escape(s.data_confidence)}.</p>
      ${String(s.unitid)==='144050'?'<p><strong>December 2026 update.</strong> Chicago reported a university budget deficit of $127 million in FY2026, down from $160 million in FY2025. This budget excludes Medicine and the Marine Biological Laboratory. The FY2025 assessment below uses consolidated accounts. <a href="https://provost.uchicago.edu/actions-budget">Read the updated budget and debt figures</a>.</p>':''}
      ${pathway(s)}
      <div class="trend-grid">
        ${trendChart(s,'Fall enrollment','total_enrollment',count)}
        ${trendChart(s,'Net tuition · 2025 dollars','net_tuition_2025_dollars',v=>v == null ? '—' : money(v)+'m')}
      </div>
      <p class="note">IPEDS history through 2024. Each chart has its own scale. The risk band uses the more recent financial evidence shown below.</p>
      ${financialConnection(s)}
      ${combinedFinancialOutlook(s)}
      <details class="profile-evidence"><summary>Explore enrollment trends, recruitment assumptions and financial records</summary>
      ${schoolOutlook(s)}
      ${graduateOutlook(s)}
      ${historyChanges(s)}
      <p class="note">A negative debt change means the balance fell. A positive change means it rose. Compare debt with revenue, cash flow and available assets to judge whether it is becoming easier or harder to carry. <a href="#debt-definition">How debt is measured</a></p>
      ${table('Fall enrollment history · IPEDS headcounts',s.history,[['Fall','year'],['All students','total_enrollment',count],['First-time undergraduates','first_time_undergraduate',count],['International students','international_enrollment',count]])}
      ${table('IPEDS financial history · millions of 2025 dollars',s.history,[['Fiscal year','year'],['Net tuition','net_tuition_2025_dollars',money],['Expenses','expenses_2025_dollars',money],['Debt','plant_related_debt_2025_dollars',(v,r)=>r.plant_debt_quality_note?'—':money(v)]])}
      ${table('Recent financial statements · millions of nominal dollars',s.accounts,[['Fiscal year','fiscal_year'],['Operating revenue','operating_revenue',money],['Operating expenses','operating_expenses',money],['Net tuition','net_tuition',money],['Debt','borrowings',money],['Operating cash flow','operating_cash_flow',money],['Available assets','available_financial_assets_one_year',money]])}
      <p class="note">${escape(s.limitations || '')}</p>
      <p class="note">${escape(s.accounts.at(-1).borrowing_basis)}. ${escape(s.accounts.at(-1).operating_basis)}.</p>
      <p><a href="${escape(s.financial_source_url)}">Financial source</a></p></details></details>`;
  }).join('');
  for (const panel of list.querySelectorAll('[data-financial]')) {
    const school = schools.find(s=>s.unitid===panel.dataset.financial);
    panel.addEventListener('change',()=>renderFinancialCases(panel,school));
    renderFinancialCases(panel,school);
  }
}
function realChange(s) {
  return Number(s.history.at(-1).net_tuition_2025_dollars)/Number(s.history[0].net_tuition_2025_dollars)-1;
}
const sort = document.querySelector('#sort');
sort.addEventListener('change', renderSchools);
renderSchools();

const horizons = document.querySelector('#horizons');
for (const [years,year] of [[3,2029],[5,2031],[10,2036]]) {
  horizons.insertAdjacentHTML('beforeend',`<section class="horizon" id="y${year}">
    <p class="kicker">${years}-year horizon</p><h2>${year} recruiting outlook</h2>
    <label for="case${year}">Recruitment scenario</label>
    <select id="case${year}"><option value="demographic_only">Hold recruitment share</option><option value="adverse_competition">Lose 5% of recruitment share</option><option value="recruitment_recovery">Gain 5% of recruitment share</option></select>
    <p class="note">Change in first-time entrants from known U.S. origins, relative to the 2026 baseline scenario. Select a school to see its finances. Hover over a percentage to see origin coverage.</p>
    <div class="plot" aria-label="${year} recruitment scenario for 17 institutions"></div></section>`);
  const select = document.querySelector('#case'+year);
  const plot = select.parentElement.querySelector('.plot');
  const render = () => {
    const results = schools.map(s => s.scenarios.find(r => Number(r.target_year) === year && r.scenario === select.value))
      .sort((a,b) => Number(a.modeled_entrant_equivalent_change_pct)-Number(b.modeled_entrant_equivalent_change_pct));
    plot.innerHTML = '<div class="row" aria-hidden="true"><div class="scale"><span>−30%</span><span class="zero">0%</span><span>+10%</span></div></div>'+results.map(r => {
      const value = Number(r.modeled_entrant_equivalent_change_pct);
      return `<div class="row"><a href="#school-${escape(r.unitid)}">${escape(r.institution)}</a><div class="track" aria-hidden="true"><span class="bar ${value<0?'loss':''}" style="left:${75+Math.min(0,value)*250}%;width:${Math.abs(value)*250}%"></span></div><span class="value" title="Known U.S. origins cover ${pct(r.origin_coverage_share_of_all_entrants).replace('+','')} of the entering class">${pct(value)}</span></div>`;
    }).join('');
  };
  select.addEventListener('change',render);
  render();
}
function openLinkedSchool() {
  const id = location.hash.slice(1);
  if (!id.startsWith('school-')) return;
  const school = document.getElementById(id);
  if (school) school.open = true;
}
window.addEventListener('hashchange',openLinkedSchool);
openLinkedSchool();

document.querySelector('#local-examples').innerHTML = window.marketContext.examples.map(example =>
  `<li><b>${escape(example.name)}</b> · ${pct(example.home/example.total).replace('+','')} of fall 2024 first-time undergraduates were California residents (${count(example.home)} of ${count(example.total)}).</li>`
).join('');

function renderFinancialComparison() {
  const year = Number(document.querySelector('#compare-year').value);
  const key = scenarioKey(document.querySelector('#compare-controls'));
  const rows = schools.map(school=>({
    school,
    estimate:school.financial_outlook.cases[year+','+key]
  })).sort((a,b)=>(a.estimate?.total ?? Infinity)-(b.estimate?.total ?? Infinity));
  const maximum = Math.max(1,...rows.map(row=>Math.abs(row.estimate?.total ?? 0)));
  document.querySelector('#financial-comparison').innerHTML = '<p class="note">Annual tuition change in FY2025 dollars. Bar scale adjusts to the selected scenario.</p>'+rows.map(({school,estimate})=>{
    const name = `<a href="#school-${escape(school.unitid)}">${escape(school.institution)}</a><small>${escape(school.research_label)} · FY${escape(school.financial_year)}</small>`;
    const value = estimate?.total;
    return `<div class="row finance-comparison-row"><span>${name}</span>
      <div class="finance-track" aria-hidden="true">${value != null ? `<span class="bar ${value<0?'loss':''}" style="left:${50+Math.min(0,value)/maximum*50}%;width:${Math.abs(value)/maximum*50}%"></span>` : ''}</div>
      <span class="value">${value != null ? millions(value) : 'Unavailable'}</span></div>`;
  }).join('');
}
const comparisonControls = document.querySelector('#compare-controls');
comparisonControls.innerHTML = scenarioControls();
comparisonControls.addEventListener('change',renderFinancialComparison);
document.getElementById('compare-year').addEventListener('change',renderFinancialComparison);
renderFinancialComparison();

document.querySelector('#financial-comparison').addEventListener('click',event=>{
  const link = event.target.closest('a[href^="#school-"]');
  if (!link) return;
  const profile = document.getElementById(link.hash.slice(1));
  const panel = profile?.querySelector('[data-financial]');
  if (!panel) return;
  profile.open = true;
  for (const [key] of scenarioGroups) {
    const selector = `[data-scenario="${key}"]`;
    panel.querySelector(selector).value = comparisonControls.querySelector(selector).value;
  }
  panel.dispatchEvent(new Event('change'));
});
