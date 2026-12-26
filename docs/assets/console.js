'use strict'
const $=id=>document.getElementById(id)
const P=window.PVD, F=window.Film
let s=P.create(),tab=0,view='cut',part='chamber',plot=0,mapMode='nine',replay=false,lastAuto=0,saveMsg='',lesson=0,lastHTML='',scene=null,clock=0
const parts={
 chamber:['真空腔体','有效容积 120 L。关门后由粗抽支路降压，再切换高真空支路。观察两段压降斜率。'],
 door:['装片门','开门要求腔体已复压且工艺侧隔离。操作中点击试开门，检查拒绝记录。'],
 target:['偏心靶源','直流磁控溅射。预溅射时挡板关闭，功率已接通，晶圆有效膜量尚为零。'],
 shutter:['靶挡板','先确认全开限位再计时。打开“挡板设计”查看中间角度扫掠干涉。'],
 stage:['旋转载台','监视设定 12 rpm 与编码器反馈。失速触发停机，不能靠增加时间补偿。'],
 cooling:['冷却回路','本模型用水流许可信号联锁靶电源，不求解热流场。'],
 gas:['氩气 MFC','流量设定 20 sccm。结合节流阀和压力历史判断流量与抽气能力。'],
 pump:['机械泵','粗抽时开启旁路，高真空阶段用于维持分子泵前级。'],
 turbo:['分子泵','粗抽完成后再升速。仅用归一化转速反馈，没有转子惯性与前级压力模型。'],
 gate:['高真空与节流','稳压时通过阀开度调节有效抽速，若阀卡住，实际压力可能快速越限。'],
 gauge:['压力规','腔压趋势使用以 10 为底的对数轴。实际宽量程读数存在气体种类和切换误差。']
}
const tabs=['操控','部件','排障','记录','原理'],stateNames={ready:'待操作',run:'运行',pause:'时钟暂停',inspect:'量测',tripped:'联锁停机',hold:'隔离片',isolated:'维护模拟',confirm:'待人工放行',done:'已放行'}
const stageNames=['装片','抽气','本底','稳压','预溅','沉积','停机','量测']
const stageIndex=[0,0,1,1,2,3,4,5,5,6,6,6,7]
const fmt=p=>p>=1000?p.toFixed(0):p<.01?p.toExponential(2):p.toFixed(3)
const btn=(a,b,t,c='')=>'<button data-'+a+'="'+b+'" class="'+c+'">'+t+'</button>'
const ui=(id,t,style)=>btn('ui',id,t,style),op=(id,t,style)=>btn('op',id,t,style)
const rows=(a)=>a.map(([key,t])=>'<div>'+key+'<b>'+t+'</b></div>').join('')
const chips=(a)=>a.map(([key,val])=>'<span class="tag '+(val?'live':'')+'">'+(val?'● ':'○ ')+key+'</span>').join('')
const logRows=['序号','模拟秒','片号','类型','当前阶段','事件','描述','腔压 Pa','靶功率 W','挡板开度','转速 rpm','模型中心膜厚 nm']
const traceRows=['模拟秒','片号','步骤','腔压 Pa','氩气 sccm','高阀开度','转速 rpm','功率 W','挡板开度','中心膜厚 nm','冷却','前级','分子泵速度比','粗抽阀','复压阀']
function exportCSV(table,name){
 const csv=table.map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')
 const el=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
 el.href=url;el.download='SP300-'+s.order+'-'+name+'.csv';el.click();setTimeout(()=>URL.revokeObjectURL(url),6000)
}
function diagnostic(){
 let t='<h3>'+stateNames[s.state]+'　·　'+(s.verify?'复验 '+Math.min(2,s.passed+1):'工单片')+'</h3>'
 if(s.state==='inspect'||s.state==='tripped'){
  if(!s.trip)t+='<p>九点初筛　'+P.summary(F.read(s.film,s.gain,'nine'))+'</p>'
  let k=s.trip?{trend:'检查停机快照'}:{map:'317 点复测',witness:'标准片与独立监控',trend:'核对转速与计时'}
  for(const [id,text] of Object.entries(k))t+=s.checks[id]?'<p class="result">'+s.checks[id]+'</p>':btn('check',id,text)
  return t+'<div class="flex">'+op('judge','综合判片','primary')+op('release','尝试直接放行')+'</div>'
 }
 if(s.state==='hold'||s.state==='isolated'){
  t+='<p class="result">'+Object.values(s.checks).join(' ')+'</p>'
  if(s.state==='hold')return t+op('isolate','隔离当前片，进入模拟维护','primary')
  return t+'<p>选择要验证的措施。错误措施会保留故障。</p><div class="grid">'+Object.entries(P.fixes).map(([id,text])=>btn('fix',id,text)).join('')+'</div>'
 }
 if(s.state==='confirm'||s.state==='done')return '<h3>'+stateNames[s.state]+'</h3>'+historyList()+(s.state==='confirm'?op('release','人工确认放行','primary'):'<p>已完成。切换工单可开始另一轮。</p>')+ui('events','事件 CSV')
 return '<h3>排障条件</h3><p>系统会在联锁报警或片外量测时暂停。先观察腔压、转台反馈、挡板位置与功率。</p>'+op('door','试开门')+op('arc','尝试越步点火')+'<p>量测窗口　均值 84–92 nm、最低 ≥ 78 nm，半极差 / 均值小于 13.5%。标准片偏差须小于 2%。</p>'+historyList()
}
function historyList(){return s.history.map((r,i)=>'<p class="result">#'+r.piece+' '+r.cycle+' · '+r.status+(r.map?'　均值 '+r.map.mean.toFixed(2)+' nm':'　未完整沉积')+' '+btn('hist',i,'查看曲线')+'</p>').join('')}
function control(){
 if(!['ready','pause','run'].includes(s.state))return diagnostic()
 let u='<h3>'+(s.phase+1)+' / 12　'+P.phase[s.phase]+'　<small>点击当前步骤可单步执行</small></h3>'
 u+='<div class="grid">'+P.phase.map((a,i)=>btn('step',i,(i<s.phase?'✓ ':i+1+'　')+a,i===s.phase?'primary':i<s.phase?'ok':'')).join('')+'</div>'
 return u+'<div class="flex">'+op('door','试开门')+op('arc','尝试越步点火')+'</div>'+chips([['门闭合',!s.door],['冷却',s.cooling],['粗抽',s.rough],['前级',s.back],['分子泵',s.turbo===1],['挡板全开',s.open===1]])
}
function pane(){
 if(tab===0)return control()
 if(tab===1)return '<h3>'+parts[part][0]+'</h3><p>'+parts[part][1]+'</p><div class="grid">'+Object.entries(parts).map(([k,v])=>btn('part',k,v[0],k===part?'primary':'')).join('')+'</div>'
 if(tab===2)return diagnostic()
 if(tab===3)return '<h3>片历与最近事件　'+s.events.length+' 条</h3>'+historyList()+'<ol reversed start="'+s.events.length+'">'+s.events.slice(-32).reverse().map(e=>'<li><b>'+e[1].toFixed(1)+' s　#'+e[2]+' '+e[5]+'</b><br>'+e[6]+'</li>').join('')+'</ol>'
 return '<h3>三个工程问题</h3><p>为什么 20 sccm 能稳在 0.5 Pa？因为有效抽速可调。看节流阀能否跟踪，不能只看进气。</p><p>挡板开了就能镀膜吗？须检查行程和放电条件。两端都安全仍可能在半途碰撞。</p><p>中心剂量达标等于全片合格吗？九点初筛可能漏掉边缘低点，查看膜厚图与独立监控。</p><p><a href="report.html">查公式与实机差距</a>　<a href="shutter.html">设计验证</a>　<a href="film.html">量测研究</a></p>'+ui('lesson','逐步学操作')
}
const plots=[['腔压 · Pa',3,-4,6,'log'],['氩气 · sccm',4,0,24],['阀位 · %',5,0,100],['转速 · rpm',6,0,15],['功率 · W',7,0,360],['挡板 · %',8,0,100],['膜厚 · nm',9,0,110]]
let prev=-1
function setup(id){
 const c=$(id),w=c.clientWidth,h=c.clientHeight
 if(!w||!h)return []
 const d=Math.min(2,window.devicePixelRatio||1)
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);return [g,w,h]
}
function chart(){
 const [g,w,h]=setup('trace'); if(!g)return
 let log=prev<0?s.rows:s.history[prev].rows, first=log[0][0],end=Math.max(350,log.at(-1)[0]-first)
 const [,col,low,hi,scale]=plots[plot],X=t=>48+(w-66)*t/end,Y=y=>11+(hi-y)*(h-37)/(hi-low)
 g.font='11px Consolas,monospace';g.strokeStyle='#dce7ec';g.fillStyle='#416372'
 for(let i=0;i<=5;i++){
  let k=low+(hi-low)*i/5;g.beginPath();g.moveTo(48,Y(k));g.lineTo(w-18,Y(k));g.stroke()
  g.fillText(scale?'1e'+k:String(+k.toFixed(1)),7,Y(k)+4)
  let x=X(i*end/5);g.fillText(i===5?Math.round(end)+'s':String(Math.round(i*end/5)),x-10,h-6)
 }
 g.fillStyle='#d7eee65e'
 const start=log.find(r=>r[2]===8),stop=log.find(r=>r[2]===9)
 if(start)g.fillRect(X(start[0]-first),11,X((stop||log.at(-1))[0]-first)-X(start[0]-first),h-37)
 g.beginPath();g.strokeStyle='#007879';g.lineWidth=2
 for(const r of log){
  const v=scale?Math.log10(r[col]):r[col]*([5,8].includes(col)?100:1)
  g.lineTo(X(r[0]-first),Y(v))
 }
 g.stroke()
}
function diagram(){
 const [g,w,h]=setup('flat');if(!g)return
 const a=Math.min(w/490,h/330)
 g.save();g.translate((w-a*490)/2,(h-a*330)/2);g.scale(a,a)
 g.lineWidth=3;g.font='bold 14px system-ui';g.textAlign='center'
 function box(x,y,b,d,t,on){g.fillStyle=on?'#087e79':'#163f57';g.fillRect(x,y,b,d);g.fillStyle='white';g.fillText(t,x+b/2,y+d/2+5)}
 g.strokeStyle='#476578';g.strokeRect(99,32,265,210);g.fillStyle='#f3f8fa';g.fillRect(102,35,259,204)
 if(s.power){g.fillStyle='#7644ec4d';g.beginPath();g.moveTo(237,67);g.lineTo(307,67);g.lineTo(320,s.open===1?188:99);g.lineTo(s.open===1?149:218,s.open===1?188:99);g.fill()}
 box(233,39,82,31,'靶 '+s.power+' W',s.power);box(195-s.open*85,90,130,18,'挡板 '+Math.round(s.open*100)+'%',s.open)
 box(146,193,170,32,'载台 '+s.rpm+' rpm',s.rpm)
 if(s.wafer){g.fillStyle='#b98338';g.fillRect(145,185,174,5);g.fillStyle='#f5e3a0';g.fillRect(231+80*Math.cos(s.angle),185,7,5)}
 box(14,72,95,31,'Ar '+s.flow,s.flow);box(350,77,122,31,'冷却 '+(s.cooling?'通':'关'),s.cooling)
 box(133,257,90,30,'粗抽旁路',s.rough);box(234,257,91,30,'高阀 '+Math.round(s.gate*100)+'%',s.gate)
 box(334,257,125,30,'分子泵 '+Math.round(s.turbo*100)+'%',s.turbo);box(18,257,104,30,'前级泵',s.back)
 g.fillStyle='#134052';g.fillText(fmt(s.pressure)+' Pa',229,150);g.fillText('门 '+(s.door?'开':'闭'),59,185);g.restore()
}
function lens(k){
 view=!scene&&k!=='map'?'flat':k
 $('flat').hidden=view!=='flat';$('map').hidden=view!=='map';$('machine').hidden=['flat','map'].includes(view)
 if(!$('machine').hidden){scene.resize();scene.view(view)}
 for(const e of $('lens').querySelectorAll('button'))e.classList.toggle('on',e.dataset.v===view)
}
function render(){
 let msg=saveMsg||s.note, st=s.state
 $('state').textContent=stateNames[st];$('lot').textContent='W'+String(s.piece).padStart(2,'0')+(s.verify?' · 复验片':' · 工单片')
 $('phase').textContent=P.phase[s.phase]||'片外量测'
 $('time').textContent=s.time.toFixed(1)+' s'
 $('mode').textContent=replay?'复演中 · 手动操作接管':'教学模拟'
 $('msg').textContent=msg
 $('msg').classList.toggle('warn',!!s.alarm||['拒绝','误修'].includes(s.events.at(-1)[5]))
 $('gauges').innerHTML=rows([['腔压 Pa',fmt(s.pressure)],['Ar · sccm',s.flow.toFixed(1)],['高阀开度',Math.round(s.gate*100)+' %'],['靶源功率 W',s.power],['转台 rpm',s.rpm],['挡板行程',Math.round(s.open*100)+' %']])
 $('run').disabled=!['pause','ready'].includes(st)
 $('run').textContent=st==='pause'?'▶ 继续运行':'▶ 连续运行'
 document.querySelector('[data-op="pause"]').disabled=st!=='run'
 document.querySelector('[data-op="stop"]').disabled=!['run','ready','pause'].includes(st)
 $('route').innerHTML=stageNames.map((x,i)=>'<span class="'+(i===stageIndex[s.phase]?'now':i<stageIndex[s.phase]?'past':'')+'">'+x+'</span>').join('')
 let html=pane()
 if(html!==lastHTML){$('panel').innerHTML=html;lastHTML=html}
 for(const e of $('tabs').children)e.classList.toggle('on',+e.dataset.tab===tab)
 $('stamp').textContent=view==='map'?'片上坐标 · '+(mapMode==='nine'?'九点':'317 点'):view==='flat'?'功能示意 · 部件可在右栏选择':'拖动旋转 · 滚轮缩放 · 点击部件查询'
 $('plotName').textContent=prev<0?'本片 · 浅绿为沉积区间':'历史 W'+s.history[prev].piece+' · 点曲线回本片'
 chart()
 if(view==='flat')diagram()
 else if(view==='map'){
  const out=F.draw($('waferPlot'),s.film,s.gain,mapMode)
  $('map').querySelector('span').textContent=(s.phase<12?'教学预览 · ':'片外量测 · ')+(out.mean>0?P.summary(out):'等待沉积')
 }else scene.update(s)
}
function chooseTab(i){tab=i;$('panel').scrollTop=0}
function action(k,v){
 journal.push([s.steps,k,v])
 let n=s.piece
 P.cmd(s,k,v)
 if(s.piece!==n){prev=-1;lens('cut');mapMode='nine';chooseTab(0)}
 if(['judge','fix','isolate','release'].includes(k)&&s.piece===n)chooseTab(2)
 if(k==='check'&&v==='map'){mapMode='dense';lens('map')}
 if(k==='stop')chooseTab(2)
 if(k==='fix'&&s.state==='ready'&&s.verify===0)saveMsg='原工单故障仍待检查。再次运行可复现。'
 render()
}
function startJob(k,show=false){
 s=P.create(k);prev=-1;saveMsg='';clock=0;replay=show;mapMode='nine';$('job').value=k
 chooseTab(0);lens('cut');if(show){$('speed').value='60';plot=0;action('go')}
 render()
}
function autoplay(){
 if(!replay||performance.now()-lastAuto<1450)return
 lastAuto=performance.now()
 if(s.state==='inspect'){
  for(let c of ['map','witness','trend'])if(!s.checks[c])return action('check',c)
  return action('judge')
 }
 if(s.state==='hold')return action('isolate')
 if(s.state==='isolated')return action('fix',s.mistakes?'gauge':'source')
 if(s.state==='ready')return action('go')
 if(s.state==='confirm')replay=false
}
const lessons=[
 ['从整机找到溅射路径','选“腔体剖面”，点靶源和转台。选“靶源”从下向上看水冷组件，切换“泵阀管线”看两条抽气路径。','为什么装片门现在打开？','初始腔室处于大气状态，靶电源断开。装片后要关门并检查冷却。'],
 ['自己完成一次开机','选标称验证。在操控中顺次点放入基片、关门与冷却、旁路粗抽。误点后面的步骤时，会出现拒绝记录。','暂停时能否直接开门？','暂停冻结仿真时间，腔压没有自动复原。开门许可依然无效。'],
 ['看懂抽气曲线','时钟 30 倍，点连续运行。压力纵轴按十倍分度，观察粗抽、分子泵升速和高真空段，待进气后再次上升。','稳压后是否仍在抽气？','是。氩气持续输入，节流使抽走的气量接近平衡。'],
 ['辨认预溅射','在预溅阶段暂停，比较功率、挡板曲线与膜厚图。切换到挡板俯视并继续观察。','为什么已放电但基片没有累计膜厚？','仿真假设挡板全开计时之前不计入有效剂量。真实过渡漏通量需要校验。'],
 ['量测两张看起来一样的片','分别运行膜偏薄 A、B。记下九点读数与独立中心监控，再查已知 100 nm 标准片。','薄膜仪低读时先加时间吗？','先看标准片。若它也低读，盲目补时可能让真实薄膜过厚。'],
 ['从误修走到返验','进入排障复演。第一次处理故意选错，观察报警和原片履历。复验用两张新的验证片。','能直接用修复后的第一片放行吗？','本工单要求两片独立通过，之后还需人工确认。这个数字只属于教学规则。'],
 ['找出采样漏检','选择九点误放行。记下九点初筛最低值，再按 317 点复测。用膜厚实验改变速率和测点。','为什么九点通过仍要隔离？','稀疏位置没有覆盖密图最薄处。317 点仍是抽样，不能代替真实连续面。'],
 ['看报警发生的瞬间','分别运行挡板不到位、冷却、转台及压力工单。查停机快照，核对触发前后的功率和压力，完成隔离。','能照这个流程维修真机吗？','不能。模型省略能源处置、真实延迟、设备许可及现场程序。']
]
function lessonPage(){
 const [title,body,q,a]=lessons[lesson]
 $('lessons').querySelector('article').innerHTML='<small>操作课 · '+(lesson+1)+' / 8</small><h2>'+title+'</h2><p>'+body+'</p><details><summary>'+q+'</summary><p>'+a+'</p></details><hr>'+lessons.map((_,i)=>btn('course',i,i+1,i===lesson?'primary':'')).join('')+'<p>关掉课程即可继续，仿真时钟在阅读期间冻结。</p>'
 if(!$('lessons').open)$('lessons').showModal()
}
function restore(){
 const [job,steps,ops]=JSON.parse(localStorage.getItem('sp300.v1'))
 if(!Number.isSafeInteger(steps)||steps<0||steps>200000||ops.length>5000)throw Error()
 let t=P.create(job)
 function seek(n){
  if(!Number.isInteger(n)||n<t.steps||n>steps)throw Error()
  while(t.steps<n){if(t.state!=='run')throw Error();P.tick(t)}
 }
 for(const [n,k,v] of ops){seek(n);P.cmd(t,k,v??undefined)}
 seek(steps)
 s=t;journal=ops;prev=-1;mapMode=s.checks.map?'dense':'nine';$('job').value=job;chooseTab(0);lens('cut')
 if(s.state==='run')action('pause')
}
let journal=[]
function switchJob(job,auto){
 const reset=()=>{journal=[];startJob(job,auto);selectPlot(0)}
 if(!s.steps&&s.events.length===1)return reset()
 $('job').value=s.order;$('replace').returnValue='no'
 $('replace').onclose=()=>{if($('replace').returnValue==='yes')reset()}
 $('replace').showModal()
}
function selectPlot(n){
 plot=n;prev=-1
 for(const e of $('plotTabs').querySelectorAll('button'))e.classList.toggle('on',+e.dataset.plot===n)
}
function focus(k){
 if(!Object.hasOwn(parts,k))return
 part=k;chooseTab(1)
 if(view==='map')lens('cut')
 if(view!=='flat'){
  view=scene.focus(k)||view
  for(const e of $('lens').querySelectorAll('button'))e.classList.toggle('on',e.dataset.v===view)
 }
 render()
}
function manual(id){
 if(id==='reset')switchJob(s.order,false)
 if(id==='events')exportCSV([logRows,...s.events],'events')
 if(id==='data')exportCSV([traceRows,...s.history.filter(r=>r.piece!==s.piece).flatMap(r=>r.rows),...s.rows],'trace')
 if(id==='save'||id==='load'){
  try{
   if(id==='save'&&(s.steps>200000||journal.length>5000)){
    saveMsg='已超出存档上限，请导出 CSV。上一次存档已保留。';return
   }
   if(id==='save')localStorage.setItem('sp300.v1',JSON.stringify([s.order,s.steps,journal]))
   else restore()
   saveMsg=id==='save'?'当前练习已保存到本浏览器。':'进度恢复，运动需手动继续。'
  }catch{saveMsg='无有效进度或存储不可用。可导出事件与曲线。'}
 }
 if(id==='lesson')lessonPage()
}
$('job').innerHTML=Object.entries(P.orders).map(([id,t])=>'<option value="'+id+'">'+t+'</option>').join('')
$('job').onchange=()=>switchJob($('job').value,false)
$('tabs').innerHTML=tabs.map((t,i)=>btn('tab',i,t)).join('')
$('plotTabs').innerHTML=plots.map(([t],i)=>btn('plot',i,t)).join('')+'<small id="plotName"></small>'
$('waferPlot').width=760;$('waferPlot').height=590
$('trace').onclick=()=>{prev=-1;render()}
$('teach').onclick=lessonPage
$('screen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
$('replay').onclick=e=>{e.preventDefault();switchJob('r2',true)}
$('home').onclick=e=>{e.preventDefault();chooseTab(0);lens('cut');render()}
document.addEventListener('click',e=>{
 const node=e.target.closest('button');if(!node)return
 const d=node.dataset
 if(d.op||d.step||d.check||d.fix||d.ui==='load'){replay=false;saveMsg=''}
 if(d.v)lens(d.v)
 if(d.part)focus(d.part)
 if(d.tab)chooseTab(+d.tab)
 if(d.plot)selectPlot(+d.plot)
 if(d.hist){prev=+d.hist;$('trace').scrollIntoView({block:'nearest'})}
 if(d.op)action(d.op)
 if(d.step)action('step',+d.step)
 if(d.check)action('check',d.check)
 if(d.fix)action('fix',d.fix)
 if(d.ui)manual(d.ui)
 if(d.course){lesson=+d.course;lessonPage()}
 render()
})
try{scene=window.PVDScene?.($('machine'),focus)}catch(e){console.warn('3D unavailable',e.message)}
if(!scene)for(const node of $('lens').children)if(!['flat','map'].includes(node.dataset.v))node.disabled=true
window.addEventListener('resize',()=>{scene?.resize();render()})
const init=location.hash==='#replay'
selectPlot(0);startJob(init?'r2':'base',init)
if(location.hash==='#learn')lessonPage()
let last=performance.now(),lastDraw=0
function loop(now){
 const dt=Math.min(.35,(now-last)/1000);last=now
 if(!document.querySelector('dialog[open]')&&!document.hidden){
  if(s.state==='run'){
   clock+=dt*Number($('speed').value)*10
   while(s.state==='run'&&clock>=1){P.tick(s);clock--}
   if(s.state!=='run'){
    lastAuto=now;clock=0
    if(s.state==='inspect'){chooseTab(2);lens('map')}
    if(s.state==='tripped')chooseTab(2)
   }
   if(now-lastDraw>60||s.state!=='run'){saveMsg='';render();lastDraw=now}
  }else autoplay()
 }
 requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
