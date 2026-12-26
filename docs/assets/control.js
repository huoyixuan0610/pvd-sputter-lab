/* DC magnetron sputter trainer. Same determinate 100 ms clock in browser & Node. */
(function(root){
'use strict'
const Film=typeof module==='object'?require('./film.js'):root.Film
const phase=['放入基片','关门与冷却','旁路粗抽','分子泵升速','本底确认','通氩与稳压','起转与预溅射','挡板开启','计时沉积','关挡与抽余气','隔离与复压','开门取片']
const orders={base:'01 · 标称验证',r1:'02 · 膜偏薄 A',r2:'03 · 膜偏薄 B',edge:'04 · 九点误放行',spin:'05 · 旋转异常',water:'06 · 放电中止',blade:'07 · 挡板不到位',gas:'08 · 压力不稳'}
const fixes={source:'校核源速率',gauge:'校正膜厚仪',spin:'恢复转台驱动',water:'恢复冷却回路',blade:'检查挡板行程',gas:'恢复节流执行器',stop:'查清停机条件'}
const causes={r1:'source',r2:'gauge',edge:'source',spin:'spin',water:'water',blade:'blade',gas:'gas',stop:'stop'}
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const atm=101325, V=120, q0=0.04, qAr=101325/60000
const fresh=()=>({door:1,wafer:false,back:false,gate:0,turbo:0,rough:false,power:0,pressure:atm,cooling:false,open:0,angle:0,rpm:0,flow:0,
  vent:false,thickness:0,phase:0,elapsed:0,dwell:0,I:0,film:Film.create(),gain:1,cert:1,source:1.02,
  observations:[],checks:{},trip:'',bad:'',state:'ready',auto:false,alarm:'',note:'装片门已打开，等待放入洁净基片。',sampled:false,rows:[],minRPM:12})
function create(order='base'){
 if(!Object.hasOwn(orders,order)) throw Error('unknown lot')
 let s={...fresh(),time:0,steps:0,order,case:order,events:[],history:[],piece:1,verify:0,fixed:false,mistakes:0,passed:0}
 event(s,'工单',orders[order]); sample(s);return s
}
function event(s,key,msg){
 s.note=msg
 s.events.push([s.events.length+1,s.time,s.piece,s.verify?'复验':'试片',phase[s.phase]||'片外量测',key,msg,s.pressure,s.power,s.open,s.rpm,s.thickness])
}
function sample(s){
 s.rows.push([s.time,s.piece,s.phase,s.pressure,s.flow,s.gate,s.rpm,s.power,s.open,s.thickness,+s.cooling,+s.back,s.turbo,+s.rough,+s.vent])
}
function refuse(s,why){event(s,'拒绝',why);return false}
function pressure(p,S,q,h){
 if(!(p>=0&&S>=0&&q>=0&&h>=0))throw Error('pressure domain')
 return S===0?p+h*q/V:p+(q/S-p)*(-Math.expm1(-h*S/V))
}
function trip(s,bad,msg){
 sample(s)
 event(s,'触发快照',msg+'。冷却许可 '+(s.cooling?'有':'无')+'，高阀 '+(100*s.gate).toFixed(1)+'%，切断动作前。')
 s.bad=bad;s.trip=msg;s.alarm=msg;s.state='tripped';s.auto=false
 s.power=0;s.flow=0;s.rpm=0;s.rough=false;s.gate=0;s.vent=false
 event(s,'切断',msg+'。模拟切断靶电源、停气、隔离，当前片待隔离处理。');sample(s)
}
function start(s){
 s.state='run';s.elapsed=s.dwell=0
 switch(s.phase){
 case 0: s.wafer=true;break
 case 1: s.cooling=true;break
 case 2: s.back=true;s.rough=true;break
 case 3: s.rough=false;break
 case 4: s.gate=1;break
 case 5: s.flow=20;s.gate=.62;s.I=0;break
 case 6: s.rpm=12;s.power=300;break
 case 7: break
 case 8: s.source=({r1:.918,edge:.97})[s.case]||1.02;s.gain=s.case==='r2'?.90:1;break
 case 9: s.power=0;s.flow=0;s.gate=1;s.rpm=0;break
 case 10: s.gate=0;s.vent=true;break
 case 11: s.back=false;s.turbo=0;s.cooling=false;break
 }
 event(s,'启动',phase[s.phase])
}
function advance(s){
 event(s,'到位',phase[s.phase]+'完成')
 s.phase++;s.elapsed=0;s.dwell=0;s.state='ready';sample(s)
 if(s.phase===phase.length){
  s.auto=false;s.state='inspect'
  const a=Film.read(s.film,s.gain,'nine')
  event(s,'片外九点',summary(a)+'。需独立核对再判定。')
 }else if(s.auto)start(s)
}
function summary(a){return '均值 '+a.mean.toFixed(2)+' nm，最低 '+a.min.toFixed(2)+' nm，NU '+a.nu.toFixed(2)+' %，'+(a.pass?'在窗口内':'窗口外')}
function tick(s){
 if(s.state!=='run')return
 const h=.1, i=s.phase
 s.time=++s.steps/10;s.elapsed++;const t=s.elapsed/10
 let done=false,S=0,q=q0
 if(i===0)done=t>=1
 if(i===1){s.door=clamp(1-t/2,0,1);done=t>=2}
 if(i===2){S=16;q=1.6}
 if(i===3){s.turbo=Math.min(1,t/55);done=t>=55}
 if(i===4)S=100
 if(i>=5&&i<=8){
   const err=s.pressure-.5
   s.I=clamp(s.I+h*err,-.65,.65)
   const cmd=clamp((s.flow*qAr+q0)/50+.40*err+.24*s.I,.12,1)
   s.gate+=.25*(cmd-s.gate)
   if(s.case==='gas'&&i===6&&t>=4)s.gate=.26
  S=s.gate*100;q+=s.flow*qAr
 }
 if(i===9){S=100;s.open=Math.max(0,1-t)}
 if(i===10){s.turbo=clamp(1-t/40,0,1);s.pressure=Math.min(atm,s.pressure+atm*h/38);done=t>=40&&s.pressure===atm;if(done)s.vent=false}
 if(i===11){s.door=clamp(t/2,0,1);if(t>=3){s.wafer=false;done=true}}
 if(i>=2&&i<=9)s.pressure=pressure(s.pressure,S,q,h)
 if(i===2&&s.pressure<=5){s.rough=false;done=true}
 if(i===4||i===5||i===9){
  const stable=i===4?s.pressure<=.0006:i===5?Math.abs(s.pressure-.5)<.005:s.pressure<=.001&&s.open===0
  s.dwell=stable?s.dwell+1:0;done=s.dwell>=30
 }
 if(i===6)done=t>=18
 if(i===7){
  s.open=Math.min(s.case==='blade'?.36:1,t/1.5)
  if(t>=2&&s.open<1)return trip(s,'blade','挡板开到位超时')
  done=s.open===1
 }
 if(i===8&&s.case==='water'&&t>=23)s.cooling=false
 if(i===8&&s.case==='spin'&&t>=22)s.rpm=0
 if(s.power>0){
  if(!s.cooling)return trip(s,'water','冷却流量许可丢失')
  if(s.door!==0||!s.wafer||!s.back||s.turbo<.99||s.gate<=0||s.pressure<.38||s.pressure>.62)return trip(s,'gas','放电压力或真空许可丢失')
  if(!s.rpm)return trip(s,'spin','载台编码器失速')
 }
 const a=s.angle;s.angle+=s.rpm*h*Math.PI/30
 if(i===8){
  if(s.open!==1||!s.power)return trip(s,'blade','沉积使能丢失')
  Film.step(s.film,h,a,s.angle,s.source)
  s.thickness+=s.source*h
  done=t>=100
  if(done){s.power=0;s.flow=0;s.rpm=0}
 }
 if(s.steps%5===0)sample(s)
 if(done)advance(s)
}
function check(s,key){
 if(!['inspect','tripped'].includes(s.state))return refuse(s,'需先停机或取出试片。')
 if(!['map','witness','trend'].includes(key)||s.checks[key])return refuse(s,'核查项已完成或无效。')
 if(s.state==='tripped'&&key!=='trend')return refuse(s,'受阻片隔离，不能代替完整样片。')
 let msg
 if(key==='map')msg=summary(Film.read(s.film,s.gain,'dense'))
 if(key==='witness')msg='100 nm 标准片实读 '+(s.gain*100).toFixed(1)+' nm，独立中心监控 '+s.thickness.toFixed(1)+' nm。'
 if(key==='trend'){
  const diag={gas:'节流反馈 26%，压力越窗。',water:'冷却许可断开，靶电源联锁动作。',spin:'电机指令 12 rpm，编码器 0 rpm。',blade:'开指令已发，行程反馈 36%，开限位未到。',stop:'操作员手动中止。'}
  msg=diag[s.bad]||'沉积 100 s，编码器 20 圈，全开限位持续。'
 }
 s.checks[key]=msg;event(s,'证据',msg);return true
}
function record(s,status){
 const a=s.thickness>0?Film.read(s.film,s.gain,'dense'):null
 s.history.push({piece:s.piece,status,cycle:s.verify?'复验':'试片',map:s.checks.map&&a?{mean:a.mean,min:a.min,nu:a.nu}:null,rows:s.rows,checks:{...s.checks},film:s.film,gain:s.gain})
}
function next(s){
 const n=s.piece+1
 Object.assign(s,fresh(),{piece:n,case:'base',verify:1})
 event(s,'新片','开始独立复验，第 '+(s.passed+1)+' / 2 片。');sample(s)
}
function cmd(s,k,v){
 if(s.state==='done')return false
 if(k==='pause'&&s.state==='run'){s.state='pause';event(s,'暂停','仿真时钟冻结，未模拟设备停机。');return true}
 if(k==='stop'&&['pause','run','ready'].includes(s.state)){
  trip(s,'stop','人工中止');return true
 }
 if(k==='door')return refuse(s,s.pressure<atm||s.power||s.gate||s.rough||s.back?'联锁拒绝，未复压或能源未隔离。':'请按装片、取片顺序操作。')
 if(k==='arc')return refuse(s,'禁止越步放电，请由关门、冷却、真空与稳压顺序申请。')
 if(k==='go'||k==='step'){
  if(!['ready','pause'].includes(s.state))return refuse(s,'先完成当前动作、探查或判片。')
  if(k==='step'&&s.phase!==v)return refuse(s,'顺序不符。当前允许 '+phase[s.phase]+'。')
  s.auto=k==='go'
  if(s.state==='ready')start(s)
  else {s.state='run';event(s,'继续','仿真时钟恢复。')}
  return true
 }
 if(k==='check')return check(s,v)
 if(k==='judge'){
  const trap=s.state==='tripped'
  if(!trap&&s.state!=='inspect')return refuse(s,'仅在报警或量测结束后判定。')
  if(!s.checks.trend||(!trap&&(!s.checks.map||!s.checks.witness)))return refuse(s,'缺少独立核查，暂不允许放行。')
  if(!trap&&Film.read(s.film,s.gain,'dense').pass&&Math.abs(1-s.gain)<.02){
   record(s,'通过')
   if(s.verify&&++s.passed<2){event(s,'复验','第一片独立通过。');next(s)}
   else {s.state='confirm';event(s,'待签核',s.verify?'独立复验 2 / 2，等待人工放行。':'基准片通过，等待人工放行。')}
  }else {
   record(s,'隔离')
   s.bad=s.bad||causes[s.case]
   s.state='hold';s.alarm=s.alarm||'膜厚窗口或量测系统异常'
   event(s,'隔离',s.alarm+'。保留原始片记录，进入虚拟维护。')
  }
  return true
 }
 if(k==='isolate'&&s.state==='hold'){
  s.state='isolated'
  event(s,'维护','切换至已完成隔离的虚拟维护场景。设备保持末帧，未模拟实体拆装及能源确认过程。');return true
 }
 if(k==='fix'&&s.state==='isolated'&&Object.hasOwn(fixes,v)){
  if(s.bad!==v){s.mistakes++;event(s,'误修',fixes[v]+' 未消除原故障，仍须隔离。');return false}
  if(v==='stop'&&s.case!=='base'){
   const n=s.piece+1
   event(s,'中止复归','仅完成人工中止复归。原工单未处理，需要重新试片。')
   Object.assign(s,fresh(),{piece:n,verify:0,passed:0,fixed:false})
   event(s,'新片','保留原工单条件，在新试片上重新执行。');sample(s);return true
  }
  event(s,'处理',fixes[v]+'。虚拟维护结束，原片保持隔离，转入新片验证。')
  s.fixed=true;s.passed=0;next(s);return true
 }
 if(k==='release'&&s.state==='confirm'&&(!s.fixed||s.passed===2)){
  s.state='done';event(s,'人工放行','本次练习结束，已保留每片记录。');return true
 }
 return refuse(s,'条件不满足，未执行。')
}
const api={create,cmd,tick,orders,fixes,phase,summary,pressure}
if(typeof module==='object')module.exports=api
else root.PVD=api
})(globalThis)
