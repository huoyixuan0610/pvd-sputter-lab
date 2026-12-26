'use strict'
const A=require('node:assert/strict')
const {cases,measure,disk}=require('../docs/assets/blade.js')
const near=(a,b,e=1e-6)=>A(Math.abs(a-b)<e, a+' != '+b)
const good=measure(cases.base),hit=measure(cases.hit)
A(good.pass)
near(good.values.closure,2.484980624)
near(good.values.opening,56.310928379)
near(good.values.sweep,24.620381151)
near(good.values.wall,105.78106862)
near(hit.closest,47.726311)
near(hit.nominal(hit.closest),-7.66068747)
A(hit.start>74&&hit.end>74)
for(const [k,bad] of Object.entries({small:'closure',slack:'closure',hot:'sweep',short:'opening',hit:'sweep'})){
  A.deepEqual(measure(cases[k]).bad,[bad])
}
A(measure({...cases.hot,heat:0}).pass)
for(const key of Object.keys(cases.base)){
  for(const v of [-1,NaN,Infinity,undefined,1e4])A.throws(()=>measure({...cases.base,[key]:v}),RangeError)
}
const rad=Math.PI/180
// Independent Cartesian rotation and uniform angular grid. Endpoints included.
for(const p of [...Object.values(cases),{radius:100,probe:130,err:4,heat:80,stop:110}]){
 let nearest=1e4
 for(let i=0;i<=25000;i++){
   const t=i*p.stop/25000,a=t*rad
   const x=110*Math.cos(a)-100*Math.sin(a), z=110*Math.sin(a)+100*Math.cos(a)-100
   near(disk(t)[0],x);near(disk(t)[1],z)
   nearest=Math.min(nearest,Math.hypot(x,z-p.probe)-22-p.radius)
 }
 const m=measure(p)
 near(nearest,m.nominal(m.closest),.00001)
}
// Property test: physically perturb the assembly instead of subtracting a stack.
// Disproof search only, no interpretation as field failure probabilities.
let seed=1846
const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const ge=(v,lower)=>A(v>=lower-1e-7, v+' under '+lower)
for(let i=0;i<12000;i++){
 const p={radius:65+35*rand(),probe:130+90*rand(),err:4*rand(),heat:80*rand(),stop:35+75*rand()}
 const {values:v}=measure(p)
 const alpha=16e-6,T=p.heat*rand(),eta=1+T*alpha,phase=360*rand()*rad,phi=360*rand()*rad
 const P=[.5*Math.cos(phase),-100+.5*Math.sin(phase)]
 const Z=[.5*Math.cos(phi),p.probe+.5*Math.sin(phi)]
 const R=(p.radius+.4*rand()-.2)*eta
 const plate=t=>{
    const a=rad*(t+(rand()*2-1)*p.err)
    return [P[0]+eta*(110*Math.cos(a)-100*Math.sin(a)),P[1]+eta*(110*Math.sin(a)+100*Math.cos(a))]
 }
 const closed=plate(0),opened=plate(p.stop),mid=plate(rand()*p.stop)
 ge(R-d(closed,[110*243.5/280,0])-(150-100*243.5/280),v.closure)
 ge(d(Z,mid)-22-R,v.sweep)
 ge(300-Math.hypot(...mid)-R,v.wall)
 const ratio=(243.5+rand()*36.5)/280
 const C=[110*ratio,0],beam=150-100*ratio
 ge(d(C,opened)-beam-R,v.opening)
 for(let f=0;f<=10;f++){
    const q=opened.map((x,k)=>P[k]+(x-P[k])*f/10)
    ge(d(q,C)-beam-12.2*eta,v.opening)
    ge(d(q,Z)-22-12.2*eta,v.sweep)
    ge(300-Math.hypot(...q)-12.2*eta,v.wall)
 }
}
console.log('PASS blade geometry: 6 scenarios, 7 x 25001 angle checks and 12000 perturbed assemblies')
