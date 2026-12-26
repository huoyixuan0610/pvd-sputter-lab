/* Planar lower bounds. Units mm, K, degrees. No control interface. */
(function(global){
'use strict'
const L=Math.hypot(110,100), rad=Math.PI/180, a0=Math.atan2(100,110)
const alpha=16e-6, pivot=[0,-100], horn=12, shaft=[110,0]
const fraction=(280-243.5)/280, bx=110*(1-fraction), br=50+100*fraction
const hit=(Math.PI/2-a0)/rad, disk=theta=>[L*Math.cos(a0+theta*rad),L*Math.sin(a0+theta*rad)-100]
const baseline={radius:82,probe:180,err:0.5,heat:60,stop:95}
const cases={base:baseline,small:{...baseline,radius:70},hit:{...baseline,probe:145},slack:{...baseline,err:2},short:{...baseline,stop:45},hot:{...baseline,probe:157.3,heat:80}}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function toLink(p,q){
 const u=q[0],v=q[1]+100,f=Math.max(0,Math.min(1,(p[0]*u+(p[1]+100)*v)/(L*L)))
 return dist(p,[u*f,v*f-100])
}
function measure(opt){
 const {radius:R,probe:z,err,heat,stop}=opt
 for(const [k,l,h] of [['radius',65,100],['probe',130,220],['err',0,4],['heat',0,80],['stop',35,110]]){
   if(!Number.isFinite(opt[k])||opt[k]<l||opt[k]>h)throw new RangeError(k)
 }
 const D=2*L*Math.sin(err*rad/2)+.5+alpha*L*heat
 const Rhi=R+.2+alpha*heat*(R+.2), Rlo=R-.2
 const arm=horn+.2+alpha*heat*(horn+.2)
 const pos=[0,z],bound=(t)=>dist(disk(t),pos)-Rhi-22-D-.5
 const nominal=t=>dist(disk(t),pos)-R-22
 const closest=Math.min(stop,hit)
 const start=bound(0), end=bound(stop), sweep=bound(closest)
 const closure=Rlo-D-br-dist(shaft,[bx,0])
 const q=disk(stop), b=[bx,0], rb=160-bx
 const opening=Math.min(dist(b,q)-Rhi,toLink(b,q)-arm)-D-rb
 const wall=300-Math.max(110,Math.hypot(...q))-D-Rhi
 const need=2
 const values={closure,opening,sweep,wall}
 const limits={closure:br+dist(shaft,b)+D+need+.2, probe:L-100+22+Rhi+D+.5+need}
 const bad=Object.keys(values).filter(k=>values[k]<need)
 return {values,bad,limits,D,closest,nominal,bound,start,end,Rhi,Rlo,need,pass:bad.length===0}
}
const api={L,hit,alpha,rad,pivot,bx,br,disk,measure,baseline,cases}
if(typeof module!=='undefined')module.exports=api
else global.Blade=api
})(globalThis)
