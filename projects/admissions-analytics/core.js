(function(root){
 'use strict';
 function parseCSV(text){
  text=text.replace(/^\uFEFF/,'');let rows=[],row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
   else if(c===','&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x!==''))rows.push(row);row=[];cell='';}else cell+=c;
  }if(quoted)throw Error('Unclosed CSV quote');if(cell||row.length){row.push(cell);rows.push(row);}const headers=rows.shift()||[];
  if(new Set(headers).size!==headers.length)throw Error('Duplicate CSV headers');
  return rows.map(r=>{if(r.length!==headers.length)throw Error('CSV row has an unexpected number of fields');return Object.fromEntries(headers.map((h,i)=>[h,r[i]]));});
 }
 function date(v){const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T]|$)/);if(!m)return null;const t=Date.UTC(+m[1],+m[2]-1,+m[3]),d=new Date(t);return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]?t:null;}
 function number(v){if(v==null||String(v).trim()==='')return null;const n=Number(v);return Number.isFinite(n)&&n>=0?n:null;}
 const excluded=new Set(['Non-Marketing','Career','Agent','Duplicate','Suspicious']);
 function normalise(raw){const keys=Object.keys(raw[0]||{}), tours=keys.filter(k=>k.startsWith('Date of Tour (')),apps=keys.filter(k=>k.startsWith('Application Submit Date (')),statuses=keys.filter(k=>k.startsWith('Enquiry Status (')),completed=keys.filter(k=>k.startsWith('Tour Completed ('));
  return raw.map(r=>({created:date(r['Create Date']),status:r['Enquiry Status']||'Unknown',source:r['Original Traffic Source']||'Unknown',hear:r['How did you hear about us?']||'Unknown',clicks:number(r['Marketing emails clicked']),contacts:number(r['Number of times contacted']),forms:number(r['Number of Form Submissions']),uniqueForms:number(r['Number of Unique Forms Submitted']),campuses:Array.from({length:Math.max(tours.length,apps.length,statuses.length)},(_,i)=>({tour:date(r[tours[i]]),application:date(r[apps[i]]),completed:String(r[completed[i]]||'').toLowerCase()==='yes',interested:!!(r[tours[i]]||r[apps[i]]||r[statuses[i]])})),excluded:excluded.has(r['Enquiry Status'])}));
 }
 function median(a){if(!a.length)return null;const b=[...a].sort((a,b)=>a-b),i=Math.floor(b.length/2);return b.length%2?b[i]:(b[i-1]+b[i])/2;}
 function interval(rows,type){let vals=[],invalid=0,pairs=0;for(const r of rows){let valid=[];for(const c of r.campuses){let a=type===2?c.tour:r.created,b=type===0?c.tour:c.application;if(a===null||b===null)continue;pairs++;const days=(b-a)/86400000;if(days<0||(type===2&&r.created!==null&&a<r.created))invalid++;else valid.push(days);}if(valid.length)vals.push(Math.min(...valid));}return {n:vals.length,median:median(vals),invalid,pairs};}
 function summarise(all){const rows=all.filter(r=>!r.excluded);return {total:rows.length,excluded:all.length-rows.length,enrolled:rows.filter(r=>r.status==='Enrolled').length,withdrawn:rows.filter(r=>r.status==='Withdrawn').length,drop:rows.filter(r=>r.status==='Drop').length,future:rows.filter(r=>r.status==='Future Prospect').length,tour:rows.filter(r=>r.campuses.some(c=>c.tour!==null)).length,application:rows.filter(r=>r.campuses.some(c=>c.application!==null)).length,hearKnown:rows.filter(r=>r.hear!=='Unknown').length,intervals:[0,1,2].map(t=>interval(rows,t)),clickKnown:rows.filter(r=>r.clicks!==null).length,rows};}
 const api={parseCSV,normalise,summarise,median,date};if(typeof module!=='undefined')module.exports=api;root.Analytics=api;
})(typeof window==='undefined'?globalThis:window);
