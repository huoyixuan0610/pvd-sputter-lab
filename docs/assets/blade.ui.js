'use strict'
;(()=>{
 const {disk,cases,measure,bx,br}=window.Blade
 const $=id=>document.getElementById(id), by=q=>document.querySelectorAll(q)
 const labels={closure:'闭合遮蔽',opening:'全开避让',sweep:'探头全程',wall:'内壁全程'}
 const hints={closure:'增加盘半径或收紧止挡偏差，再复核全开和途中净空。',opening:'增大开角，再查扫掠路径。',sweep:'让探头远离盘心扫掠轨迹，缩小挡板前先检查遮蔽。',wall:'复查盘半径、回转范围和腔壁。'}
 const controls=[
  ['radius','盘半径','mm',65,100,.5],['probe','探头位置 Z','mm',130,220,.1],
  ['stop','全开转角','°',35,110,1],['err','止挡角偏差','°',0,4,.1],['heat','温升上限','K',0,80,5]
 ]
 const sf=(v,n=2)=>v.toFixed(n), fill=(id,s)=>$(id).textContent=s
 function attrs(node,dict){for(const [k,v] of Object.entries(dict))node.setAttribute(k,v)}
 let p,m,theta=0,play=0
 for(const [k,label,unit,lo,hi,step] of controls){
   const row=document.createElement('label')
   row.innerHTML='<span>'+label+'</span><input type="range" id="'+k+'" min="'+lo+'" max="'+hi+'" step="'+step+'" aria-label="'+label+'"><output id="'+k+'Val"></output>'
   $('controls').appendChild(row)
   $(k).oninput=()=>{pause();p[k]=Number($(k).value); show()}
 }
 function graph(){
   const step=p.stop/160,t=Array.from({length:161},(_,i)=>i*step)
   const y0=Math.min(-8,m.bound(m.closest)-3)
   const y1=Math.max(m.nominal(0),m.nominal(p.stop))+8
   const W=Math.min(880,Math.max(340,$('graph').clientWidth)),span=W-80;attrs($('graph'),{viewBox:'0 0 '+W+' 184'});const X=a=>50+span*a/p.stop, Y=v=>153-143*(v-y0)/(y1-y0)
   const dots=f=>t.map(x=>sf(X(x))+','+sf(Y(f(x)))).join(' ')
   const line=(f,color,dash)=>'<polyline points="'+dots(f)+'" stroke="'+color+'" stroke-width="2.6" stroke-dasharray="'+dash+'" fill="none"/>'
   let s='<rect x="50" width="'+span+'" y="'+Y(m.need)+'" height="'+(153-Y(m.need))+'" fill="#ffe3dc"/>'
   for(let i=0;i<5;i++){
      const v=y0+i*(y1-y0)/4
      s+='<path d="M50 '+Y(v)+'H'+(W-30)+' " stroke="#d7e4e9"/><text x="42" y="'+(Y(v)+5)+'" text-anchor="end">'+sf(v,0)+'</text>'
   }
   for(let i=0;i<=5;i++){
      const j=p.stop*i/5
      s+='<text x="'+X(j)+'" y="174" text-anchor="middle">'+sf(j,1)+'°</text>'
   }
   s+=line(m.nominal,'#587797','5 4')+line(m.bound,'#008078','none')
   s+='<path id="pin" stroke="#284556" stroke-dasharray="3 4"/><circle id="dot" r="5" stroke="white" stroke-width="2"/>'
   $('graph').innerHTML=s
   return {X,Y}
 }
 let curves
 function draw(){
    theta=Math.max(0,Math.min(p.stop,theta))
    const [x,y]=disk(theta), now=m.bound(theta), clash=now<m.need
    $('theta').value=theta
    fill('degree',sf(theta,1)+'°')
    fill('meter','探头下界 '+sf(now)+' mm')
    $('meter').classList.toggle('risk',clash)
    for(const id of ['shield','hub'])attrs($(id),{cx:x,cy:y})
    attrs($('shield'),{r:p.radius,fill:clash?'#c56552':'url(#steel)'})
    for(const n of by('.bar'))attrs(n,{x2:x,y2:y})
    attrs($('sep'),{x1:0,y1:p.probe,x2:x,y2:y})
    attrs($('pin'),{d:'M'+curves.X(theta)+' 8 V153'})
    attrs($('dot'),{cx:curves.X(theta),cy:curves.Y(now),fill:clash?'#af391f':'#008078'})
    fill('caption','盘心 X '+sf(x,1)+'　Z '+sf(y,1)+' mm　·　名义探头净空 '+sf(m.nominal(theta))+' mm'+(m.nominal(theta)<0?'　已相交':clash?'　储备不足':''))
 }
 function pause(){cancelAnimationFrame(play);play=0;fill('play','▶ 扫过全程')}
 function show(key){
    m=measure(p)
    for(const btn of by('[data-key]'))btn.setAttribute('aria-pressed',btn.dataset.key===key?'true':'false')
    for(const [k,_,u] of controls){
       $(k).value=p[k];fill(k+'Val',(k==='err'?'±':'')+p[k]+' '+u)
    }
    $('theta').max=p.stop
    attrs($('cone'),{cx:bx,r:br})
    attrs($('probe'),{transform:'translate(0 '+p.probe+')'})
    const q=disk(p.stop)
    $('trailer').innerHTML=[disk(0),q].map(([x,y])=>'<circle r="'+p.radius+'" cx="'+x+'" cy="'+y+'"/>').join('')
    attrs($('arc'),{d:'M110 0 A'+Blade.L+' '+Blade.L+' 0 0 1 '+q.join(' ')})
    fill('decision',m.pass?'✓　四项通过':'需改进　'+m.bad.length+' 项')
    $('decision').classList.toggle('risk',!m.pass)
    $('values').innerHTML=Object.entries(m.values).map(([k,v])=>'<div class="'+(v<m.need?'risk':'')+'">'+labels[k]+'<small>下界</small><strong>'+sf(v,Math.abs(v-2)<.01?5:2)+'<small> mm</small></strong></div>').join('')
    const rec=m.pass?'误差下界均 ≥ 2 mm。试试把探头移近转轴，再比较行程中段。':m.bad.map(k=>hints[k]).join(' ')
    fill('answer',rec+' 这组误差下，闭合要求半径至少 '+sf(Math.ceil(m.limits.closure*100)/100)+' mm。')
    fill('readout','起点 '+sf(m.start)+'　｜　终点 '+sf(m.end)+'　｜　最小 '+sf(m.values.sweep)+' mm，出现在 '+sf(m.closest)+'°')
    curves=graph();draw()
 }
 function setCase(key){
   pause();p={...cases[key]};theta=key==='hit'||key==='hot'?measure(p).closest:key==='short'?p.stop:0
   show(key)
 }
 for(const b of by('[data-key]'))b.onclick=()=>setCase(b.dataset.key)
 $('theta').oninput=()=>{pause();theta=Number($('theta').value);draw()}
 $('critical').onclick=()=>{pause();theta=m.closest;draw()}
 $('play').onclick=()=>{
   if(play){pause();return}
   const start=performance.now()
   fill('play','Ⅱ 暂停')
   function frame(t){
     const u=Math.max(0,Math.min(1,(t-start)/4600))
     theta=p.stop*(1-Math.cos(Math.PI*u))/2;draw()
     if(u===1)pause()
     else play=requestAnimationFrame(frame)
   }
   play=requestAnimationFrame(frame)
 }
 $('csv').onclick=()=>{
    const lines=['radius_mm,probe_Z_mm,stop_deg,err_deg,heat_K,theta_deg,X_mm,Z_mm,probe_nominal_mm,probe_lower_mm,coverage_lower_mm,open_lower_mm,wall_lower_mm,required_mm']
    const angles=Array.from({length:p.stop*10+1},(_,i)=>i/10)
    if(m.closest!==p.stop)angles.push(m.closest)
    for(const t of angles.sort((a,b)=>a-b)){
      lines.push([p.radius,p.probe,p.stop,p.err,p.heat,t,...disk(t),m.nominal(t),m.bound(t),m.values.closure,m.values.opening,m.values.wall,m.need].map(n=>sf(n,7)).join(','))
    }
    const u=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}))
    const a=document.createElement('a');a.href=u;a.download='blade-sweep.csv';a.click()
    setTimeout(()=>URL.revokeObjectURL(u),2000)
 }
 setCase('base')
 window.addEventListener('resize',()=>{curves=graph();draw()})
})()
