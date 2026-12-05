const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context={window:{}};vm.runInNewContext(fs.readFileSync('aggregates.js','utf8'),context);const r=context.window.REPORT;
assert.equal(r.sources.reduce((n,x)=>n+x.count,0),r.total);
assert.equal(r.quarters.reduce((n,x)=>n+x.count,0),r.total);
assert.equal(r.discovery.reduce((n,x)=>n+x.count,0),r.total);
assert.equal(r.discovery.filter(x=>x.label!=='Unknown').reduce((n,x)=>n+x.count,0),r.discoveryKnown);
assert.ok(r.ever>=r.enrolled&&r.ever<=r.total);
for(const group of [r.sources,r.discovery,r.quarters])for(const x of group)assert.ok(x.count>=20);
for(const x of r.sources)assert.ok(x.ever===null||x.ever===0||x.ever>=10);
const text=fs.readFileSync('index.html','utf8');
for(const unwanted of ['eyebrow','Synthetic demonstration','Analyse a private CSV','Reset to demo','BEHIND THE NUMBERS','step-no','<footer','Explore self-report versus recorded source'])assert.ok(!text.includes(unwanted),unwanted);
const publicData=JSON.stringify(r);for(const forbidden of ['Email','Phone Number','First Name','Last Name','Record ID','Message','campuses','created'])assert.ok(!publicData.includes('"'+forbidden+'"'));
console.log('Aggregate reconciliation, publication groups, privacy structure and requested removals passed.');

assert.equal(r.discovery.reduce((n,x)=>n+x.ever,0),r.ever);
assert.equal(r.experiences.reduce((n,x)=>n+x.count,0),r.total);
assert.equal(r.experiences.reduce((n,x)=>n+x.ever,0),r.ever);
for(const c of r.cohorts)for(const x of [...c.discovery,...c.search]){assert.ok(x.count===null||x.count>=20);assert.ok(x.ever===null||x.ever===0||x.ever>=10);}
assert.ok(r.sources.find(x=>x.label==='Paid Search'));assert.ok(r.sources.find(x=>x.label==='Organic Search'));
console.log('Discovery and attendance outcomes reconcile; search sources remain separate; cohort suppression passed.');
