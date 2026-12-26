// Frozen-temperature gas balance; no ignition or machine interface.
;(function(root){
'use strict'
const node=typeof module==='object',P=node?require('./control.js'):root.PVD
const V=120,F=1.68875,Q0=.04,h=.1,goal=.5
const clamp=(x,l,r)=>Math.max(l,Math.min(x,r))
function q(s){return Q0+F*s.display*s.factor}
function row(s){return [s.n/10,s.p,s.gate*100,s.display,+s.pi,s.dwell/10]}
function create(job='free'){
 if(!['free','A','B'].includes(job))throw Error('未知实验')
 const s={job,p:job==='free'?.28:goal,gate:.45,display:20,factor:job==='B'?.7:1,n:0,pi:job!=='free',dwell:0,integral:0,rows:[]}
 if(s.pi){s.gate=q(s)/50;s.integral=(s.gate-(Q0+20*F)/50)/.4}
 s.rows.push(row(s));return s
}
function adjust(s,key,x){
 if(typeof x!=='number'||!Number.isFinite(x))throw RangeError(key)
 if(key==='gate'&&x>=.12&&x<=1){s.gate=x;s.pi=false}
 else if(key==='display'&&x>=6&&x<=26)s.display=x
 else throw RangeError(key)
 s.dwell=0
}
function mode(s,on){
 if(on&&!s.pi)s.integral=clamp((s.gate-(Q0+F*s.display)/50-.85*(s.p-goal))/.4,-1,1)
 s.pi=!!on
}
function tick(s){
 if(s.pi){
  const err=s.p-goal,ff=(Q0+F*s.display)/50,signal=ff+.85*err+.4*s.integral
  if((signal<1||err<0)&&(signal>.12||err>0))s.integral=clamp(s.integral+h*err,-1,1)
  s.gate+=.25*(clamp(ff+.85*err+.4*s.integral,.12,1)-s.gate)
 }
 s.p=P.pressure(s.p,100*s.gate,q(s),h)
 s.dwell=Math.abs(s.p-goal)<=.005?s.dwell+1:0
 s.n++;s.rows.push(row(s))
 if(s.rows.length>12001)s.rows.splice(0,1000)
}
function identify(t){
 if(!Array.isArray(t)||t.length!==3||!t.every(x=>Number.isFinite(x)&&x>0))throw RangeError('压力读数无效')
 const [p0,p1,p2]=t,a=(p2-p1)/(p1-p0)
 if(!(a>0&&a<1)||Math.abs(p1-p0)<1e-9)throw RangeError('稳态三点无法辨识')
 const speed=-V*Math.log(a),limit=(p1-a*p0)/(1-a)
 return {speed,limit,flow:(speed*limit-Q0)/F}
}
function pulse(s){
 const u=100*s.gate,t=[q(s)/u+.05]
 for(let i=0;i<2;i++)t.push(P.pressure(t[i],u,q(s),1))
 return {t,...identify(t)}
}
const api={create,mode,adjust,tick,pulse,identify,q}
if(node){module.exports=api;return}
const $=id=>document.getElementById(id)
let s=create(),paused=false,acc=0,last=performance.now(),rig,observed=false,estimated=false
const hint={
 gas:'上游为氩气输入。显示值可能存在偏差，需要另用参考测量核实。',
 pump:'粗抽支路关闭。前级泵继续为分子泵维持前级真空。',
 gate:'高真空通路已接通。节流阀改变腔口有效抽速。绿色虚线为连通路径。',
 turbo:'分子泵处于额定转速。抽速改变来自节流阀，不代表改变分子泵转速。',
 gauge:'压力规只能观测压力，同一压力可能由不同气载和抽速形成。',
 chamber:'定容等温模型，120 L。抽走的气载与流入相等时腔压稳定。'
}
function lens(id){
 for(const k of ['vac','cut','whole'])$(k).classList.toggle('active',id===k)
 $('hint').textContent=id==='vac'?hint.gate:'点击气路、阀门或压力规查看信号。虚拟靶源保持断电。'
}
try{
 rig=root.PVDScene($('rig'),k=>{
  const v=rig.focus(k)
  if(['vac','cut','whole'].includes(v))lens(v)
  $('hint').textContent=hint[k]||'当前只进行调压。靶源断电，无晶圆、无沉积。'
 })
}catch(_){rig=null}
if(rig){rig.view('vac')}
else{
 $('rig').style.cssText='height:auto;padding:22px;line-height:2.2'
 $('rig').textContent='二维气路　氩气输入 → 真空腔 → 节流阀 → 分子泵 → 前级泵。粗抽旁路已关闭。'
 $('hint').textContent='当前未启用 WebGL，调压、曲线及辨识均可使用。'
}
for(const k of ['vac','cut','whole']){
 $(k).disabled=!rig;$(k).onclick=()=>{rig.view(k);lens(k)}
}
function draw(){
 const c=$('plot'),w=c.clientWidth,H=c.clientHeight
 if(!w||!H)return
 const d=Math.min(2,window.devicePixelRatio||1)
 if(c.width!==Math.round(w*d)||c.height!==Math.round(H*d)){c.width=Math.round(w*d);c.height=Math.round(H*d)}
 const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,H)
 const r=s.rows.slice(-361),start=r[0][0],values=r.map(p=>p[1])
 const lo=Math.min(.45,Math.floor(Math.min(...values)*20)/20),hi=Math.max(.55,Math.ceil(Math.max(...values)*20)/20)
 const X=t=>46+(t-start)*(w-70)/36,Y=p=>14+(hi-p)*(H-41)/(hi-lo)
 g.font='11px Consolas, monospace';g.fillStyle='#466273'
 for(let i=0;i<=4;i++){
  let v=lo+(hi-lo)*i/4
  g.strokeStyle='#d8e6ed';g.beginPath();g.moveTo(46,Y(v));g.lineTo(w-24,Y(v));g.stroke()
  g.fillText(v.toFixed(3),6,Y(v)+4)
  let t=start+9*i;g.fillText(t.toFixed(0)+'s',X(t)-10,H-7)
 }
 g.fillStyle='#40cf9e46';g.fillRect(46,Y(.505),w-70,Math.max(2,Y(.495)-Y(.505)))
 g.strokeStyle='#08785e';g.setLineDash([6,4]);g.beginPath();g.moveTo(46,Y(goal));g.lineTo(w-24,Y(goal));g.stroke()
 g.setLineDash([]);g.lineWidth=2;g.strokeStyle='#125b98';g.beginPath()
 for(const [t,p] of r)g.lineTo(X(t),Y(p))
 g.stroke();g.lineWidth=1;g.fillStyle='#085d93'
 g.beginPath();g.arc(X(s.n/10),Y(s.p),4,0,Math.PI*2);g.fill()
}
function render(){
 $('gate').value=(s.gate*100).toFixed(1);$('flow').value=s.display
 $('valve').textContent=$('uv').textContent=(s.gate*100).toFixed(3)
 $('valve').textContent+=' %'
 $('meter').textContent=$('fv').textContent=s.display.toFixed(1)
 $('meter').textContent+=' sccm'
 $('pv').textContent=s.p.toFixed(4)
 $('hold').style.width=Math.min(100,s.dwell*100/30)+'%'
 $('stable').textContent=s.dwell>=30?'已稳定 '+(s.dwell/10).toFixed(1)+' s':'窗口内 '+(s.dwell/10).toFixed(1)+' s'
 $('clock').textContent=(s.n/10).toFixed(1)+' s'
 $('pause').textContent=paused?'继续':'暂停'
 $('pi').classList.toggle('active',s.pi);$('manual').classList.toggle('active',!s.pi)
 for(const el of document.querySelectorAll('[data-job]'))el.classList.toggle('active',s.job===el.dataset.job)
 $('task').textContent='已预演 6 s。'+(s.job==='free'?(s.pi?'自动调压中。改变流量，比较反馈前后的压力。':'把进气保持在 20 sccm。压力偏高时，试着增大抽气阀开度。'):'样本 '+s.job+' · '+(s.pi?'自动调压，观察补偿后的阀位。':'已接管阀门。点同一张样本卡可恢复预置稳态。'))
 rig?.update({time:s.n/10,door:0,wafer:false,power:0,gate:s.gate,turbo:1,back:true,cooling:true,pressure:s.p,flow:s.display})
 draw()
}
function clear(msg){
 observed=false;estimated=false;$('proof').textContent=msg;$('result').textContent=''
}
function start(job){
 s=create(job);for(let i=0;i<60;i++)tick(s);paused=false;acc=0;last=performance.now()
 clear(job==='free'?'先试手动调压，再选择样本 A 和 B。':'样本 '+job+' 已加载。单看稳态压力无法区分实际气载。')
 render()
}
function evidence(){
 const msg=['取样时刻 '+(s.n/10).toFixed(1)+' s，显示 '+s.display.toFixed(1)+' sccm，阀位 '+(s.gate*100).toFixed(3)+'%。']
 if(observed)msg.push('独立参考读数 '+(s.factor*s.display).toFixed(2)+' sccm。')
 if(estimated){
  const o=pulse(s)
  msg.push('冻结当前输入的虚拟副本，三点压力为 '+o.t.map(v=>v.toFixed(6)).join(' → ')+' Pa。')
  msg.push('估算抽速 '+o.speed.toFixed(3)+' L/s，折算实际供气 '+o.flow.toFixed(2)+' sccm。')
 }
 $('proof').replaceChildren(...msg.map(x=>{let p=document.createElement('p');p.textContent=x;return p}))
}
$('ref').onclick=()=>{observed=true;evidence()}
$('identify').onclick=()=>{estimated=true;evidence()}
$('reset').onclick=()=>start('free')
for(const b of document.querySelectorAll('[data-job]'))b.onclick=()=>start(b.dataset.job)
for(const b of document.querySelectorAll('[data-vote]'))b.onclick=()=>{
 const el=$('result');el.className='warning'
 if(!observed&&!estimated){el.textContent='缺少参考证据。请先读独立流量计或辨识抽速。';return}
 if((b.dataset.vote==='ok')!==(s.factor===1)){el.textContent='重新比较显示值与实际读数，不能只根据压力判定。';return}
 el.className='result'
 el.textContent=s.factor===1?'判断正确。显示与实际一致。切到样本 B 比较阀位。':'判断正确。实际供气少了 30%。在预置稳态下，控制器收小阀门补偿了这部分气载。'
}
$('flow').oninput=()=>{adjust(s,'display',Number($('flow').value));clear('流量设定已变，重新取样。');render()}
$('gate').oninput=()=>{adjust(s,'gate',Number($('gate').value)/100);clear('阀位已变，重新取样。');render()}
$('manual').onclick=()=>{mode(s,false);render()}
$('pi').onclick=()=>{mode(s,true);render()}
$('pause').onclick=()=>{paused=!paused;acc=0;last=performance.now();render()}
$('step').onclick=()=>{paused=true;acc=0;for(let i=0;i<10;i++)tick(s);render()}
$('csv').onclick=()=>{
 const csv=['time_s,pressure_Pa,gate_percent,indicated_sccm,PI,in_band_s',...s.rows.map(r=>r.join(','))].join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='SP300-pressure-'+s.job+'.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
window.addEventListener('resize',draw)
function loop(now){
 if(!paused&&!document.hidden){
  acc+=clamp((now-last)/1000,0,.5)
  if(acc>=h){while(acc>=h){tick(s);acc-=h}render()}
 }
 last=now;requestAnimationFrame(loop)
}
start('free');requestAnimationFrame(loop)
})(globalThis)
