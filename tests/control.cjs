const assert=require('node:assert/strict'),P=require('../docs/assets/control'),Film=require('../docs/assets/film')
const recover={r1:'source',r2:'gauge',edge:'source',spin:'spin',water:'water',blade:'blade',gas:'gas',stop:'stop'}
function go(s,manual=false){
 let iterations=0
 do{
  const before=s.phase
  if(manual)assert.equal(P.cmd(s,'step',(s.phase+1)%12),false)
  assert(P.cmd(s,manual?'step':'go',before))
  while(s.state==='run'){
   P.tick(s)
   assert(++iterations<4000)
   assert(s.pressure>0&&s.pressure<=101325)
   if(s.power)assert(s.door===0&&s.wafer&&s.back&&s.turbo===1&&s.cooling&&s.pressure>=.38&&s.pressure<=.62)
   if(s.rough)assert(!s.gate&&!s.vent)
   if(s.door>0)assert(!s.gate&&!s.power&&s.pressure===101325)
   if(s.phase<8)assert.equal(s.thickness,0)
   if(s.phase===8&&s.elapsed===100){
    P.cmd(s,'pause');const t=JSON.stringify(s);P.tick(s);assert.equal(JSON.stringify(s),t)
    assert(!P.cmd(s,'door'));assert(!P.cmd(s,'arc'));assert(P.cmd(s,manual?'step':'go',8))
   }
  }
  if(manual&&s.state==='ready')assert.equal(s.phase,before+1)
 }while(s.state==='ready')
}
function inspect(s){
 assert(!P.cmd(s,'release'));assert(!P.cmd(s,'judge'))
 assert(P.cmd(s,'check','trend'))
 if(!s.trip){assert(P.cmd(s,'check','map'));assert(!P.cmd(s,'judge'));assert(P.cmd(s,'check','witness'))}
 assert(P.cmd(s,'judge'))
}
function complete(s,manual){
 if(s.order!=='base'){
  assert.equal(s.state,'hold');assert(!P.cmd(s,'fix',s.bad));assert(P.cmd(s,'isolate'))
  const key=recover[s.order]
  for(const k of Object.keys(P.fixes))if(k!==key)assert(!P.cmd(s,'fix',k))
  assert.equal(s.mistakes,6);assert(P.cmd(s,'fix',key))
  for(let i=1;i<=2;i++){assert(!P.cmd(s,'release'));go(s,manual);inspect(s);assert.equal(s.passed,i)}
  assert.deepEqual(s.history.map(a=>a.piece),[1,2,3]);assert.deepEqual(s.history.map(a=>a.status),['隔离','通过','通过'])
 }
 assert.equal(s.state,'confirm');assert(P.cmd(s,'release'));assert.equal(s.state,'done')
 assert(!P.cmd(s,'go'))
}
for(const manual of [false,true]){
 const obs={}
 for(const k of Object.keys(P.orders)){
  const s=P.create(k);go(s,manual)
  if(s.trip){
   assert(!s.power&&!s.flow&&!s.gate&&!s.rpm)
   const [a,b]=s.rows.slice(-2)
   assert.equal(a[0],b[0]);assert.equal(a[7],300);assert.equal(b[7],0)
   if(k==='spin')assert.equal(a[6],0)
   if(k==='water')assert.equal(a[10],0)
  }
  else {
   assert.equal(s.time,345)
   assert(Math.abs(s.film.seconds-100)<1e-6)
   obs[k]=Film.read(s.film,s.gain,'nine')
   if(k==='edge')assert(obs[k].pass&&!Film.read(s.film,s.gain).pass)
  }
  inspect(s);complete(s,manual)
 }
 assert(Math.abs(obs.r1.mean-obs.r2.mean)<1e-8)
}
for(let i=0;i<12;i++){
 let s=P.create();P.cmd(s,'go')
 for(let iter=0;s.phase<i&&iter<3600;iter++)P.tick(s)
 assert.equal(s.phase,i);P.cmd(s,'stop');assert(!s.flow&&!s.power&&!s.gate&&!s.rough&&!s.rpm)
 assert(!P.cmd(s,'go'));assert(!P.cmd(s,'release'))
}
for(const k of Object.keys(P.orders).slice(1)){
 const s=P.create(k);assert(P.cmd(s,'stop'));inspect(s);assert(P.cmd(s,'isolate'));assert(P.cmd(s,'fix','stop'))
 assert.equal(s.case,k);assert(!s.fixed&&!s.verify);assert(!P.cmd(s,'release'))
 go(s);inspect(s);assert.equal(s.state,'hold');assert.equal(s.bad,recover[k])
}
console.log('PASS 7 interrupted fault lots retain original condition')
assert(Math.abs(P.pressure(10,0,.04,300)-10.1)<1e-12)
assert(Math.abs(P.pressure(10,60,0,2)-10/Math.E)<1e-12)
assert.throws(()=>P.pressure(1,-1,0,1))
console.log('PASS 8 orders x manual + auto; 12 interruption points; premature release, pause, wrong repairs, isolation, two fresh witnesses, mass balance')
