'use strict';
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const F=require('../docs/assets/film.js');
const near=(a,b,tol=1e-9)=>assert(Math.abs(a-b)<=tol,a+' <> '+b);
const dose=(rate=1.02,rpm=12,t=100,phase=0)=>F.step(F.create(),t,phase,phase+t*rpm*Math.PI/30,rate);
const regular=dose(), stopped=dose(1.02,0), blind=dose(.97);
assert(F.read(regular).pass);
assert(F.read(regular,1,'nine').pass);
assert(!F.read(stopped).pass);
assert(F.read(stopped).nu>50);
near(F.read(stopped).mean,F.read(regular).mean,.01);
assert(F.read(blind,1,'nine').pass);
assert(!F.read(blind).pass);
assert(!F.read(blind,1,'nine135').pass);
assert(F.read(blind,1,'grid120').pass);
assert(!F.read(F.create()).pass);
assert.equal(F.read(F.create()).nu,null);
assert(!F.read(regular,0).pass);
assert.deepEqual(F.step(F.create(),0,0,0,0),F.create());
const steep=F.read(dose(1,0,1,-Math.PI/2),1,'nine');
assert(steep.points.find(p=>p.y===120).t>steep.points.find(p=>p.y===-120).t);
assert.throws(()=>F.read(regular,1,'wrong'));
assert.throws(()=>F.step(F.create(),-1,0,1,1));
assert.throws(()=>F.step(F.create(),1,0,NaN,1));
assert.throws(()=>F.step(F.create(),1,0,1,-1));
assert.throws(()=>F.read({...regular,nm:[NaN,...regular.nm.slice(1)]}));
let f=F.create();
for(let i=0;i<1000;i++){
  if(i===417) f=JSON.parse(JSON.stringify(f));
  F.step(f,.1,i*Math.PI/25,(i+1)*Math.PI/25,1.02);
}
near(f.seconds,100);
regular.nm.forEach((v,i)=>near(v,f.nm[i]));
const half=dose(1.02,12,50);
F.step(half,50,20*Math.PI,20*Math.PI,1.02);
half.nm.forEach((v,i)=>near(v,.5*(regular.nm[i]+stopped.nm[i])));
const gain=F.read(regular,.9), rate=F.read(dose(.918));
gain.points.forEach((p,i)=>near(p.t,rate.points[i].t));
near(gain.points[0].t/.9,102);
near(rate.points[0].t,91.8);
assert(!gain.pass&&!rate.pass);
const input=fs.readFileSync(path.join(__dirname,'../docs/data/film-oracle.csv'),'utf8').trim().split(/\r?\n/).slice(1);
const cache=new Map();
let worst=0, worstFast=0;
for(const row of input) {
  const [rpm,r,sec,phase,mode,x,y,v]=row.split(',');
  const key=[rpm,r,sec,phase,mode].join('/');
  if(!cache.has(key)) {
    const many=F.create();
    const omega=+rpm*Math.PI/30;
    for (let i=0;i<Math.round(+sec*10);i++) {
      F.step(many,.1,+phase+i*.1*omega,+phase+(i+1)*.1*omega,+r);
    }
    cache.set(key,[dose(+r,+rpm,+sec,+phase),many].map(g=>F.read(g,1,mode).points));
  }
  const [all,small]=cache.get(key);
  const idx=all.findIndex(p=>Math.abs(p.x-(+x))<1e-7&&Math.abs(p.y-(+y))<1e-7);
  assert(idx>=0);
  worst=Math.max(worst,Math.abs(all[idx].t-(+v)));
  worstFast=Math.max(worstFast,Math.abs(small[idx].t-(+v)));
}
assert.equal(input.length,1630);
assert(worst<.00001&&worstFast<.00001);
const audit=fs.readFileSync(path.join(__dirname,'../docs/data/film-audit.csv'),'utf8').trim().split(/\r?\n/);
assert.equal(audit.length,6);
assert.equal(audit[1],'0.97,0,1000,1000,0,0');
const script=fs.readFileSync(path.join(__dirname,'../docs/assets/filmstudy.audit.js'),'utf8').trim();
const page=JSON.parse(script.slice('window.filmAudit='.length,-1));
assert.deepEqual(page.map(q=>Object.values(q).join(',')),audit.slice(1).map(s=>s.replace(/^1\.0,/,'1,')));
const design=fs.readFileSync(path.join(__dirname,'../docs/data/film-doe.csv'),'utf8').trim().split(/\r?\n/).slice(1);
assert.equal(design.filter(line=>line.includes(',holdout,')).length,20);
for(const block of [1,2,3]){
  const runs=design.map(s=>s.split(',')).filter(r=>+r[1]===block&&r[2]==='train');
  assert.equal(runs.length,9);assert.equal(new Set(runs.map(r=>r[3]+'/'+r[4])).size,9);
}
console.log('PASS film: '+input.length+' oracle comparisons per path, max discrepancy (nm)',worst,worstFast);
console.log('PASS plans, QC, stationary exposure, pause, dose vs gain, stalled half-run, JSON restore, bad inputs');
