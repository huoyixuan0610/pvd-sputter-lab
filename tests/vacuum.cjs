const v=require('../docs/assets/vacuum.js'),assert=require('node:assert/strict')
const near=(x,y,tol=1e-8)=>assert(Math.abs(x-y)<tol, x+' vs '+y)
function run(s,ticks){for(let i=0;i<ticks;i++)v.tick(s)}
for(let [k,a,g] of [['A',20,.6763],['B',14,.47365]]){
 let s=v.create(k)
 assert.equal(s.display,20);near(s.gate,g)
 run(s,29);assert.equal(s.dwell,29);run(s,1);assert.equal(s.dwell,30)
 near(s.p,.5);near(v.q(s),.04+1.68875*a)
 let before=JSON.stringify(s),x=v.pulse(s)
 near(x.speed,g*100);near(x.flow,a);assert.equal(JSON.stringify(s),before)
 for(let i of [.12,.35,.95,1]){
   v.adjust(s,'gate',i);assert(!s.pi);assert.equal(s.dwell,0)
   run(s,40)
   near(v.pulse(s).speed,i*100);near(v.pulse(s).flow,a)
 }
 v.mode(s,true);run(s,1400);near(s.p,.5,1e-5)
}
const s=v.create()
v.adjust(s,'gate',.7);run(s,250)
const e=v.q(s)/70
near(s.p,e+(.28-e)*Math.exp(-70*25/120))
v.mode(s,true);run(s,700);near(s.p,.5,1e-6)
v.adjust(s,'display',14);run(s,1200);near(s.gate,.47365,1e-6)
assert.throws(()=>v.identify([.5,.5,.5]))
assert.throws(()=>v.identify([0,1,2]))
assert.throws(()=>v.adjust(s,'gate',0))
assert.throws(()=>v.adjust(s,'display',NaN))
console.log('PASS pressure: transient, 3 s window, PI, 20/14 sccm, 8 pulse inversions, degenerate data rejected')
