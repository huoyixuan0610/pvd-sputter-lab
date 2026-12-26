// Parallel planes, off-axis effective source. Units: mm, s, rad, nm.
// The ledger contains only JSON numbers. Camera and sensor states are external.
(function(root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Film = api;
})(typeof window === 'undefined' ? globalThis : window, function() {
  'use strict';
  const TAU = 2 * Math.PI, A = 110, H = 280, C = H*H + A*A;
  const sites = [], plans = new Map();
  function register(name, radius, grid) {
    const indexes = [];
    function append(x,y) {
      const d = C + x*x + y*y;
      const cycle = C*C*d / Math.pow(d*d - 4*A*A*(x*x+y*y), 1.5);
      indexes.push(sites.length);
      sites.push({x,y,d,cycle});
    }
    append(0,0);
    if (grid) {
      for (let i=-10;i<=10;i++) for (let j=-10;j<=10;j++) {
        const k = i*i+j*j;
        if (k > 0 && k <= 100) append(radius*i/10,radius*j/10);
      }
    } else {
      const h = 80/Math.SQRT2;
      for (const s of [-1,1]) for (const t of [-1,1]) append(h*s,h*t);
      append(radius,0); append(-radius,0); append(0,radius); append(0,-radius);
    }
    plans.set(name,indexes);
  }
  register('dense',135,true);
  register('nine',120,false);
  register('grid120',120,true);
  register('nine135',135,false);
  const create = () => ({version:1, seconds:0, nm:Array(sites.length).fill(0)});
  function check(f) {
    if (!f || f.version!==1 || !Array.isArray(f.nm) || f.nm.length!==sites.length ||
        !Number.isFinite(f.seconds) || f.seconds < 0) throw Error('无效膜厚状态');
  }
  // Unwrapped angles. Integrate complete revolutions analytically, then
  // paired Gauss-Legendre nodes in each residual arc of at most 10 degrees.
  function step(f,dt,a,b,rate) {
    check(f);
    if (![dt,a,b,rate,b-a].every(Number.isFinite) || dt<0 || rate<0) throw RangeError('无效的积分输入');
    if (dt===0) return f;
    f.seconds += dt;
    if (rate===0) return f;
    const sweep = b-a, rem = sweep % TAU, all = dt*rate;
    const fraction = sweep===0 ? 1 : rem/sweep;
    if (fraction<1) {
      const dose = all*(1-fraction);
      for (let i=0;i<sites.length;i++) f.nm[i] += dose*sites[i].cycle;
    }
    if (fraction>0) {
      const n = Math.max(1,Math.ceil(Math.abs(rem)*36/TAU));
      const samples = rem===0 ? 1 : 2*n;
      const w = all*fraction*C*C/samples;
      for (let j=0;j<samples;j++) {
        const node = Math.floor(j/2)+.5+(j%2===0?-.5:.5)/Math.sqrt(3);
        const u = a + rem*node/n;
        const c = 2*A*Math.cos(u), s = 2*A*Math.sin(u);
        for (let i=0;i<sites.length;i++) {
          const p=sites[i], d=p.d-c*p.x+s*p.y;
          f.nm[i] += w/(d*d);
        }
      }
    }
    return f;
  }
  function read(f,gain=1,mode='dense') {
    check(f);
    if (!Number.isFinite(gain)||gain<0||!plans.has(mode)) throw RangeError('量测计划或增益无效');
    let min=Infinity, max=-Infinity, sum=0;
    const points=plans.get(mode).map(i=>{
      const {x,y}=sites[i], v=f.nm[i], t=v*gain;
      if (!Number.isFinite(v) || !Number.isFinite(t) || v<0) throw Error('无效膜厚读数');
      min=Math.min(min,t); max=Math.max(max,t); sum+=t;
      return {x,y,t};
    });
    const mean=sum/points.length;
    // nu is null before any material has accumulated. Do not allow an empty map.
    const nu=mean>0 ? 50*(max-min)/mean : null;
    const pass=mean>=84 && mean<=92 && min>=78 && nu!==null && nu<13.5;
    return {mean,min,max,nu,pass,points};
  }
  const palette=['#243875','#156f99','#0eadaa','#90d894','#fee673','#ee8b40','#aa3545'];
  function ramp(v) {
    const z=Math.min(1,Math.max(0,v))*(palette.length-1);
    const i=Math.min(Math.floor(z),palette.length-2);
    const a=parseInt(palette[i].slice(1),16), b=parseInt(palette[i+1].slice(1),16);
    return 'rgb('+[16,8,0].map(k=>Math.round((1-z+i)*((a>>k)&255)+(z-i)*((b>>k)&255))).join(',')+')';
  }
  function layout(w,h) {
    const r=Math.min(.365*w,.461*h);
    return {cx:(w-.50*r)/2,cy:h/2,r};
  }
  function draw(canvas,f,gain=1,mode='dense',fixedMax=null) {
    const result=read(f,gain,mode), {min,max,points}=result;
    const ctx=canvas.getContext('2d'), w=canvas.width,h=canvas.height;
    const {cx,cy,r}=layout(w,h);
    // A common scale across plans at the same dose. Zero dose is shown as gray.
    const dense=mode==='dense'?result:read(f,gain);
    const locked=Number.isFinite(fixedMax)&&fixedMax>0;
    const lo=locked?0:Math.min(min,dense.min), hi=locked?fixedMax:Math.max(max,dense.max);
    const unit=r/150;
    ctx.save();
    ctx.clearRect(0,0,w,h);
    ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.fillStyle='#e6edf5';ctx.fill();
    ctx.lineWidth=Math.max(.75,r*.008);ctx.strokeStyle='#7592ae';ctx.stroke();
    for (const d of [80,120,135]) {
      ctx.beginPath();ctx.arc(cx,cy,unit*d,0,TAU);ctx.strokeStyle='#c2cfdd';ctx.stroke();
    }
    const sparse=points.length===9;
    for(const {x,y,t} of points) {
      const px=cx+x*unit,py=cy-y*unit;
      ctx.fillStyle=max>0&&hi>lo?ramp((t-lo)/(hi-lo)):'#a7bacd';
      if(sparse) {
        ctx.beginPath();ctx.arc(px,py,.073*r,0,TAU);ctx.fill();
        ctx.strokeStyle='#ffffff';ctx.stroke();
      } else {
        const a=unit*(mode==='grid120'?11.9:13.4);
        ctx.fillRect(px-a/2,py-a/2,a,a);
      }
    }
    const x0=cx+r*1.09, y0=cy-r*.72, hh=r*1.44;
    const grad=ctx.createLinearGradient(0,y0+hh,0,y0);
    palette.forEach((color,i)=>grad.addColorStop(i/(palette.length-1),color));
    ctx.fillStyle=hi>lo?grad:'#a7bacd'; ctx.fillRect(x0,y0,.086*r,hh);
    ctx.fillStyle='#18344c';ctx.textBaseline='middle';
    ctx.font='600 '+(.107*r)+'px system-ui, sans-serif';
    ctx.fillText('nm',x0-.02*r,y0-r*.14);
    for (let j=0;j<3;j++) ctx.fillText((hi+(lo-hi)*j/2).toFixed(1),x0+.117*r,y0+hh*j/2);
    ctx.restore();
    return result;
  }
  return {create,step,read,draw,layout};
});
