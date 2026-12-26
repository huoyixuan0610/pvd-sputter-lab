'use strict';
(() => {
  const $ = id=>document.getElementById(id);
  const controls = [
    ['rate','中心速率','nm/s',.7,1.3,.001,3],
    ['gain','量具增益','×',.8,1.2,.001,3],
    ['rpm','承片台转速','rpm',0,20,.1,1],
    ['seconds','开挡时长','s',50,150,1,0]
  ];
  const examples = [
    ['标称片',1.02,1,12,100],
    ['九点漏检',.97,1,12,100],
    ['承片台停转',1.02,1,0,100],
    ['速率降 10%',.918,1,12,100],
    ['增益降 10%',1.02,.9,12,100],
    ['量测临界区',1.005,1,12,100]
  ];
  const plans = {
    nine:'九点 · R120',grid120:'317 点 · R120',
    nine135:'九点 · R135',dense:'317 点 · R135'
  };
  const n = (x,digits=2)=>x===null?'—':x.toFixed(digits);
  let frame=null, latest, probe={mode:'dense',index:1};
  const status = (r,end) => !end ? '<b>生长中</b>' : r.pass?'<b class="ok">通过</b>':'<b class="bad">未过</b>';
  function cause(r) {
    const issues=[];
    if (r.mean<84) issues.push('均值低');
    if (r.mean>92) issues.push('均值高');
    if (r.min<78) issues.push('最低点偏低');
    if (r.nu!==null && r.nu>=13.5) issues.push('不均匀度超限');
    return issues.join('、')||'三项均通过';
  }
  function inspect() {
    const r=latest.maps[probe.mode], p=r.points[probe.index];
    $('probe').textContent=plans[probe.mode]+'  ·  X '+n(p.x,1)+' mm，Z '+n(p.y,1)+' mm　读数 '+n(p.t,3)+' nm';
  }
  function show() {
    const [rate,gain,rpm,seconds]=controls.map(([id,,unit,,,,digits])=>{
      const value=+$(id).value;
      $(id+'Value').textContent=n(value,digits)+' '+unit;
      return value;
    });
    const t=seconds*Number($('time').value)/100;
    const end=Number($('time').value)===100;
    $('clock').textContent=n(t,1)+' / '+seconds+' s';
    const f=Film.create();
    Film.step(f,t,0,t*rpm*Math.PI/30,rate);
    // The upper bound is attained when a stationary site sits beneath the source.
    const locked=$('lock').checked;
    const ceiling=locked?Math.ceil(rate*seconds*gain*(90500/78400)**2/5)*5:null;
    $('legend').textContent=locked?'色标固定为本次配方的覆盖范围。':'色标按两张图的共同范围变化。重放时自动锁定。';
    $('nm').textContent=n(rate*t*gain,2)+' nm';
    $('revs').textContent=n(t*rpm/60,2)+' 圈';
    const maps={};
    for (const id of Object.keys(plans)) {
      const visible = id==='nine'||id==='dense';
      const r=maps[id]=visible?Film.draw($(id),f,gain,id,ceiling):Film.read(f,gain,id);
      if (visible) {
        const cells=['均值 nm','最低 nm','NU %','判定'].map((label,i)=>{
          const content=i===3?status(r,end):'<b>'+n([r.mean,r.min,r.nu][i])+'</b>';
          return '<div>'+label+content+'</div>';
        });
        $(id+'Read').innerHTML=cells.join('');
      }
    }
    latest={maps,rate,gain,rpm,t,seconds};
    inspect();
    $('matrix').innerHTML=Object.entries(maps).map(([k,r])=>'<tr><td>'+plans[k]+'</td><td>'+n(r.mean)+'</td><td>'+n(r.min)+'</td><td>'+n(r.nu)+'</td><td>'+status(r,end)+'</td></tr>').join('');
    const {nine,dense,nine135}=maps;
    const changes = nine.pass!==nine135.pass;
    $('finding').textContent=!end?'当前是中途快照。等开挡累计时间达到设定值，再判断是否合格。':
      '原九点'+cause(nine)+'。只移动四个外点后，'+cause(nine135)+'。密图'+cause(dense)+'。'+
      (changes?'相同点数下，覆盖范围已改变判定。':'对照四行，均值也受采样权重影响。');
    $('why').textContent='比较“速率降 10%”与“增益降 10%”。两片中心读数相同，光靠膜厚图能分清吗？';
    $('reference').textContent='标准片读数 '+n(gain*100)+' nm，估计增益 '+n(gain,3)+'。按标准片校正后的中心厚度 '+n(dense.points[0].t/gain)+' nm。'+
      (t>0?'对应平均中心速率 '+n(dense.points[0].t/gain/t,3)+' nm/s。':'尚未开始沉积。');
  }
  function pause() {
    if (frame!==null) cancelAnimationFrame(frame);
    frame=null;
    $('play').textContent='▶　'+(['0','100'].includes($('time').value)?'重放生长':'继续生长');
  }
  function resetStandard() {
    $('reference').hidden=true;
    $('reveal').textContent='测量 100 nm 标准片';
    $('reveal').setAttribute('aria-expanded','false');
  }
  for (const [id,label,unit,min,max,step] of controls) {
    const div=document.createElement('div');
    div.innerHTML='<div class="row"><label for="'+id+'">'+label+'</label><output id="'+id+'Value"></output></div>'+
      '<input type="range" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'">';
    $('knobs').appendChild(div);
    $(id).oninput=()=>{
      pause(); resetStandard();
      for(const b of $('cases').children){b.classList.remove('pick');b.setAttribute('aria-pressed','false');}
      show();
    };
  }
  for (const [title,...values] of examples) {
    const b=document.createElement('button');
    b.textContent=title;
    b.onclick=()=>{
      for (const a of $('cases').children){a.classList.toggle('pick',a===b);a.setAttribute('aria-pressed',String(a===b));}
      controls.forEach(([id],i)=>{$(id).value=values[i];});
      $('time').value=100;
      $('lock').checked=false;
      pause(); resetStandard(); show();
    };
    $('cases').appendChild(b);
  }
  $('time').oninput=()=>{pause();show();};
  $('lock').onchange=show;
  $('play').onclick=()=>{
    if(frame!==null){pause();return;}
    if (Number($('time').value)>=100) $('time').value=0;
    $('lock').checked=true;
    $('play').textContent='Ⅱ　暂停生长';
    const start=performance.now(), p=Number($('time').value);
    function next(now) {
      $('time').value=Math.min(100,p+(now-start)/100);
      show();
      if (Number($('time').value)<100) frame=requestAnimationFrame(next); else pause();
    }
    frame=requestAnimationFrame(next);
  };
  $('reveal').onclick=()=>{
    const close=!$('reference').hidden;
    $('reference').hidden=close;
    $('reveal').textContent=close?'测量 100 nm 标准片':'收起标准片读数';
    $('reveal').setAttribute('aria-expanded',String(!close));
  };
  for (const mode of ['dense','nine']) {
    $(mode).onclick=e=>{
      const canvas=$(mode), rect=canvas.getBoundingClientRect();
      const {cx,cy,r}=Film.layout(canvas.width,canvas.height);
      const x=((e.clientX-rect.left)*canvas.width/rect.width-cx)*150/r;
      const y=(cy-(e.clientY-rect.top)*canvas.height/rect.height)*150/r;
      if(Math.hypot(x,y)>150)return;
      let best=Infinity;
      latest.maps[mode].points.forEach((p,index)=>{
        const d=Math.hypot(x-p.x,y-p.y);
        if (d<best) {best=d;probe={mode,index};}
      });
      inspect();
    };
  }
  $('csv').onclick=()=>{
    const {maps,rate,gain,rpm,t,seconds}=latest;
    const rows=['mode,point,x_mm,z_mm,t_nm,rate_nm_s,gain,rpm,elapsed_s,planned_s'];
    for (const [k,map] of Object.entries(maps)) map.points.forEach(({x,y,t:v},i)=>{
      rows.push([k,i+1,x,y,v,rate,gain,rpm,t,seconds].join(','));
    });
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([rows.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
    a.download='pvd-sites.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  $('audit').innerHTML=window.filmAudit.map(q=>'<tr><td>'+n(q.rate,3)+'</td><td>'+(q.reference_pass?'通过':'未过')+
    '</td><td>'+q.nine+'</td><td>'+q.nine135+'</td><td>'+q.dense+'</td></tr>').join('');
  $('cases').children[1].click();
})();
