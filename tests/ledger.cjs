// Deterministic public baseline, failure traces, and a full wrong-repair exercise.
const P=require('../docs/assets/control'),F=require('../docs/assets/film')
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
function write(name,rows){
 const csv=rows.map(r=>r.map(e=>'"'+String(e).replaceAll('"','""')+'"').join(',')).join('\n')+'\n'
 fs.writeFileSync(path.join(__dirname,'../docs/data',name+'.csv'),'\ufeff'+csv)
}
function run(s){
 A(P.cmd(s,'go'))
 while(s.state==='run'){P.tick(s);A(s.time<1100)}
}
let matrix=[['工单','时刻 s','停点','九点均值 nm','九点最低 nm','317点均值 nm','317点最低 nm','NU %','标准样片 nm','独立中心 nm','处理']]
const traces=[['工单','t s','片号','步骤0基','P Pa','Ar sccm','阀位比','rpm','W','挡板比例','中心nm','冷却','前级','分子泵速度比','粗抽','复压']]
for(let id of Object.keys(P.orders)){
 const s=P.create(id);run(s)
 const a=s.trip?null:F.read(s.film,s.gain,'nine'),b=s.trip?null:F.read(s.film,s.gain)
 const val=n=>n===undefined?'':n.toFixed(4)
 matrix.push([P.orders[id],s.time,s.trip||'片外',val(a?.mean),val(a?.min),val(b?.mean),val(b?.min),val(b?.nu),b?s.gain*100:'',b?s.thickness.toFixed(2):'',!b?'隔离中断片':b.pass?'待签核':'隔离超限片'])
 for(const r of s.rows)traces.push([id,...r])
 if(id==='r2'){
  for(let i=0;i<3;i++){
   for(let k of ['map','witness','trend'])A(P.cmd(s,'check',k))
   A(P.cmd(s,'judge'))
   if(!i){A(P.cmd(s,'isolate'));A(!P.cmd(s,'fix','source'));A(P.cmd(s,'fix','gauge'))}
   if(i<2)run(s)
  }
  A(s.state==='confirm'&&s.passed===2&&s.mistakes===1)
  write('replay',[['序号','t s','片号','类型','阶段','动作','结果','Pa','功率 W','挡板比例','rpm','模型中心 nm'],...s.events])
  console.log('Replay stops before approval:',s.events.length,'events')
 }
}
write('orders',matrix);write('trace',traces)
console.log('Traces',traces.length-1)
