/* Cutaway of an educational single-chamber sputter tool. Units are mm.
   The physical source, stage and shutter coordinates match the experiment.
   Utility lines, vacuum skid, envelope and glow are illustrative. */
window.PVDScene = function PVDScene(host, onPick) {
  'use strict'
  const T=window.THREE
  if(!T || location.search.includes('flat'))return null
  let gl
  try {gl=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'})}
  catch(_){return null}
  const scene=new T.Scene(),camera=new T.OrthographicCamera(),canvas=gl.domElement
  const old=host.style.position
  if(getComputedStyle(host).position==='static')host.style.position='relative'
  const layer=document.createElement('div'),hud=document.createElement('canvas'),ctx=hud.getContext('2d')
  layer.style.cssText='position:absolute;inset:0;overflow:hidden;background:radial-gradient(ellipse at 48% 39%,#f5fbff 0%,#bed3e1 96%)'
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab'
  canvas.setAttribute('aria-label','溅射腔三维模型，拖动旋转，滚轮缩放，点击部件查看信号')
  hud.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  host.append(layer);layer.append(canvas,hud)
  const {PI,sin,cos,max,min,atan2,hypot}=Math,TAU=2*PI,rad=PI/180
  const clamp=(x,a=0,b=1)=>min(b,max(a,x))
  const vec=(...v)=>new T.Vector3(...v)
  const ink=0x243a50,graphite=0x415971,ss=0x91a8bb,bright=0xc8d9e5,white=0xe2ecf1,
    night=0x142537,blue=0x13649e,teal=0x019ba1,copper=0xd78239,yellow=0xffb522,
    red=0xd44339,green=0x00efac
  // Studio light cards built entirely in memory. No external texture requests.
  const textures=[]
  function panel(w,h,fn) {
    const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);return c
  }
  const env=new T.CubeTexture(Array.from({length:6},(_,i)=>panel(128,128,(c,w,h)=>{
    let g=c.createLinearGradient(0,0,0,h)
    for(const [v,color] of [[0,'#e7f1ff'],[.38,'#182f4a'],[.46,'#ffffff'],[.57,'#e2edff'],[.62,'#0f1b2a'],[1,'#d8ebf7']])g.addColorStop(v,color)
    c.fillStyle=i===2?'#eef7ff':i===3?'#314456':g;c.fillRect(0,0,w,h)
    c.fillStyle='#ffffff';c.fillRect(21,3,17,82);c.fillRect(44,3,4,82)
    c.fillStyle='#25374e';c.fillRect(75,0,6,h);c.fillRect(89,0,12,h)
  })))
  env.colorSpace=T.SRGBColorSpace;env.needsUpdate=true;textures.push(env)
  const used=new Map()
  function material(c,special=false) {
    if(c?.isMaterial)return c
    if(!special&&used.has(c))return used.get(c)
    let metal=[ss,bright,white,copper,graphite].includes(c)
    const m=new T.MeshPhongMaterial({color:c,specular:metal?0x868b95:0x38404a,shininess:metal?62:34,
      envMap:metal?env:null,combine:T.MixOperation,reflectivity:metal?.22:0,side:T.DoubleSide})
    if(!special)used.set(c,m)
    return m
  }
  scene.add(new T.HemisphereLight(0xf5fbff,0x97b5cf,1.45))
  for(let [x,y,z,p,c] of [[-860,870,720,1.95,0xfff5e8],[700,350,-400,1.52,0xdecfff],[400,100,920,.65,0xe6faff]]){
    let l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l)
  }
  const groups=[]
  function group(id,x=0,y=0,z=0,parent=scene){
    const g=new T.Group();g.position.set(x,y,z);g.name=id;parent.add(g);groups.push(g);return g
  }
  function mesh(g,geo,c,x,y,z){
    let m=new T.Mesh(geo,material(c));m.position.set(x,y,z);g.add(m);return m
  }
  function box(g,x,y,z,w,h,d,c){return mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z)}
  function cyl(g,x,y,z,r,h,c,axis='y',n=48){
    const m=mesh(g,new T.CylinderGeometry(r,r,h,n),c,x,y,z)
    if(axis==='x')m.rotation.z=-PI/2
    if(axis==='z')m.rotation.x=PI/2
    return m
  }
  function ring(g,x,y,z,r,t,c,axis='y'){
    const m=mesh(g,new T.TorusGeometry(r,t,8,72),c,x,y,z)
    if(axis==='x')m.rotation.y=PI/2
    if(axis==='y')m.rotation.x=PI/2
    return m
  }
  function pipe(g,r,c,...points){
    for(let i=1;i<points.length;i++){
      let a=vec(...points[i-1]),b=vec(...points[i]),v=b.clone().sub(a)
      const m=cyl(g,...a.clone().lerp(b,.5).toArray(),r,v.length(),c,'y',20)
      m.quaternion.setFromUnitVectors(vec(0,1,0),v.normalize())
      if(i+1<points.length)mesh(g,new T.SphereGeometry(r,20,12),c,...points[i])
    }
  }
  function bolts(g,x,y,z,r,n,sz=5,c=graphite,start=0,end=TAU){
    for(let i=0;i<n;i++){
      const a=start+(end-start)*(i+.5)/n
      cyl(g,x+r*sin(a),y,z+r*cos(a),sz,sz*1.1,c,'y',6)
    }
  }
  function arc(g,r,R,y,h,start,end,c){
    const path=new T.Shape()
    path.absarc(0,0,R,start,end,false)
    path.absarc(0,0,r,end,start,true)
    path.closePath()
    const m=mesh(g,new T.ExtrudeGeometry(path,{depth:h,curveSegments:72,bevelEnabled:false}),c,0,y,0)
    m.rotation.x=-PI/2;return m
  }
  function sign(g,x,y,z,w,h,caption,bg='#112f4a',fg='#d9fbff'){
    const m=new T.MeshBasicMaterial({side:T.DoubleSide})
    let last
    const q=mesh(g,new T.PlaneGeometry(w,h),m,x,y,z)
    q.write=(s)=>{
      if(last===s)return
      last=s
      if(!m.map){
        const tx=new T.CanvasTexture(panel(384,88,()=>{}));textures.push(tx)
        tx.colorSpace=T.SRGBColorSpace;m.map=tx
      }
      const c=m.map.image.getContext('2d')
      c.fillStyle=bg;c.fillRect(0,0,384,88);c.fillStyle=fg
      c.font='bold 59px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(s,192,49,364)
      m.map.needsUpdate=true
    }
    q.write(caption);return q
  }
  function mist(g,x,y,z,w,d,color,opacity){
    const tex=new T.CanvasTexture(panel(96,96,c=>{
      let gg=c.createRadialGradient(48,48,1,48,48,48)
      gg.addColorStop(0,'#fff');gg.addColorStop(.55,'#ffffffa0');gg.addColorStop(1,'#ffffff00')
      c.fillStyle=gg;c.fillRect(0,0,96,96)
    }));textures.push(tex)
    const m=mesh(g,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:tex,transparent:true,opacity,color,depthWrite:false,side:T.DoubleSide}),x,y,z)
    m.rotation.x=-PI/2;return m
  }
  // Frame and service deck.
  const base=group('chamber')
  mist(base,0,-388,0,1820,1260,0x223e56,.57)
  box(base,0,-307,0,1390,134,718,ink)
  box(base,0,-320,0,1395,101,724,graphite)
  box(base,0,-231,0,1410,27,735,night)
  box(base,0,-214,0,1410,12,735,ss)
  for(let i=-2;i<=2;i++){
    const x=i*277
    box(base,x,-304,363,270,115,8,i===0?ink:white)
    if(!i)sign(base,x,-303,368,208,45,'SP   300')
    else{
      box(base,x,-275,371,75,14,8,ink)
      for(let j=0;j<9;j++)box(base,x+(j-4)*20,-327,368,12,31,3,graphite)
    }
    for(let dx of [-123,123])cyl(base,x+dx,-350,370,4,5,ss,'z',6)
  }
  for(let x of [-625,625])for(let z of [-301,301])cyl(base,x,-377,z,34,18,night)
  for(let x of [-201,201])for(let z of [-163,163]){
    cyl(base,x,-168,z,22,94,ss);cyl(base,x,-199,z,37,18,graphite)
  }
  // Cut the front half away without moving any of the working axes.
  const shell=group('chamber'),front=group('chamber'),lid=group('chamber'),cutaway=group('chamber')
  mist(base,0,-206,0,850,775,0x172c40,.7)
  for(const [x,z,a,b] of [[-606,40,190,175],[441,0,232,259],[616,0,228,301]])
    mist(base,x,-206,z,a,b,0x102638,.66)
  mist(base,0,-84,0,438,438,0x0c2033,.85)
  for(const x of [-634,634])for(const z of [-320,320])cyl(base,x,-206,z,7,5,ink,'y',6)
  cyl(shell,0,-109,0,334,29,ss,'y',96);cyl(shell,0,-91,0,300,7,graphite,'y',96)
  ring(shell,0,-85,0,285,3,ss);bolts(shell,0,-90,0,323,40,6)
  for(const [g,start,end] of [[shell,0,PI],[front,PI,TAU]]){
    if(g===front){
      arc(g,300,311,-94,81,start,end,ss);arc(g,300,311,94,219,start,end,ss)
      arc(g,300,311,-13,107,start,PI*1.3,ss);arc(g,300,311,-13,107,PI*1.7,end,ss)
    }else arc(g,300,311,-94,407,start,end,ss)
    for(let y of [300,279,-71,-51])arc(g,311,319,y,7,start,end,bright)
    arc(g,296,334,313,16,start,end,ss)
    arc(g,298,334,329,5,start,end,ink)
    arc(g,298,334,334,14,start,end,bright)
    bolts(g,0,352,0,321,20,7,graphite,g===shell?PI/2:-PI/2,g===shell?PI*1.5:PI/2)
  }
  cyl(lid,0,331,0,300,32,ss,'y',96)
  for(const x of [-305.5,305.5])box(cutaway,x,109,1,11,406,2,yellow)
  // Port on a side hinge. Hinge and chamber are hidden in cutaway mode.
  const jamb=group('door'),door=group('door',-218,42,337)
  for(const x of [-198,198])box(jamb,x,42,272,39,145,119,graphite)
  for(const y of [-24,106])box(jamb,0,y,279,429,29,106,graphite)
  box(door,218,0,9,436,143,23,bright)
  box(door,218,0,24,405,122,8,ss)
  for(const y of [-45,45]){cyl(door,0,y,0,16,49,graphite);box(door,35,y,22,77,25,18,graphite)}
  for(const [z,r,c] of [[30,58,graphite],[38,50,bright],[43,42,night],[45,35,blue]])cyl(door,218,0,z,r,9,c,'z')
  box(door,389,0,52,14,97,18,ink)
  for(const y of [-40,40])box(door,389,y,37,14,13,25,graphite)
  sign(door,103,0,28.5,92,22,'LOAD')
  // Stage surface is y=0 at the top of a 300 mm wafer.
  const stage=group('stage'),rotor=group('stage'),wafer=group('stage',0,0,0,rotor)
  cyl(stage,0,-146,0,69,53,graphite);cyl(stage,0,-187,0,46,41,blue)
  cyl(stage,0,-80,0,91,15,ss);bolts(stage,0,-70,0,77,12)
  cyl(rotor,0,-51,0,45,46,bright)
  for(const [y,r,h,c] of [[-27,150,10,graphite],[-18,160,9,bright],[-11,157,6,teal],[-5,161,8,ss]])
    cyl(rotor,0,y,0,r,h,c,'y',80)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    box(rotor,sin(a)*161,-13,cos(a)*161,i?7:17,16,2,i?ink:yellow).rotation.y=a
  }
  const film=material(0x245097,true)
  cyl(wafer,0,-.5,0,150,1,film,'y',96)
  ring(wafer,0,-.3,0,149,.85,0x6cc8f7)
  // Index on the rotating holder, outside the active surface.
  box(rotor,0,.4,155,17,2,9,yellow)

  // Source, DC feedthrough and cooling circuit. Matching the mechanical study.
  const gun=group('target'),feed=group('target'),water=group('cooling')
  for(const [y,r,h,c] of [[284,50,8,copper],[293,54,10,graphite],[303,60,10,white],
    [318,67,20,ss],[334,60,20,ink],[352,81,12,bright],[376,55,36,blue],[400,59,11,ss]]){
    cyl(gun,110,y,0,r,h,c)
  }
  bolts(gun,110,361,0,71,10,4)
  ring(gun,110,281,0,36,1.7,0x9d411a)
  cyl(feed,110,423,0,14,35,ink)
  pipe(feed,9,ink,[110,431,0],[110,457,-40],[164,459,-249],[231,398,-303],[231,-199,-303])
  const dclamp=material(ink,true)
  box(feed,248,81,-317,125,315,67,blue)
  box(feed,248,-141,-317,100,133,44,graphite)
  box(feed,248,-200,-317,136,15,78,ss)
  mist(feed,248,-206,-317,214,126,0x102638,.56)
  mist(water,-422,-206,-188,250,327,0x102638,.66)
  for(let i=0;i<5;i++)box(feed,247,208-i*17,-279,87,7,10,ink)
  cyl(feed,247,59,-281,12,12,dclamp,'z')
  for(let i of [-1,1]){
    const color=i<0?0x1581cb:copper
    cyl(water,110,411,32*i,11,17,graphite)
    pipe(water,7,color,[110,419,32*i],[110,442+i*14,32*i],[73,442+i*14,32*i+38*i],
      [-228,442+i*14,-188+i*31],[-391,442+i*14,-188+i*31],[-422,405,-188+i*31],[-422,120,-188+i*31])
    cyl(water,-422,144,-188+i*31,15,34,ss)
  }
  box(water,-422,-40,-188,129,315,182,white)
  box(water,-422,49,-92,117,90,11,ink)
  sign(water,-422,67,-85,92,20,'COOLANT')
  const coolLamp=material(ink,true)
  for(let x of [-452,-427,-402])cyl(water,x,29,-84,8,6,coolLamp,'z')
  // Pivot at (0,-100) in XZ. Positive angle takes the shutter towards -X.
  const arm=group('shutter',0,0,-100),drive=group('shutter'),probe=group('gauge')
  cyl(arm,0,300.75,0,12,100.5,graphite)
  cyl(arm,110,245,100,82,3,bright,'y',72)
  ring(arm,110,245,100,81,1.45,copper)
  box(arm,55,248.5,50,hypot(110,100),4,20,copper).rotation.y=-atan2(100,110)
  cyl(drive,0,350,-100,46,13,ss);bolts(drive,0,360,-100,36,8,4)
  cyl(drive,0,375,-100,28,43,graphite)
  cyl(drive,0,400,-100,29,11,yellow)
  box(arm,12,407,0,29,4,6,night)
  cyl(probe,0,286,180,22,120,graphite)
  cyl(probe,0,229,180,22,6,bright)
  cyl(probe,0,350,180,47,13,ss);bolts(probe,0,359,180,38,8,4)
  cyl(probe,0,380,180,23,51,ink)
  cyl(probe,0,406,180,24,10,teal)
  // View above deck with lid removed. The dotted ring is the target projection.
  const plan=group('target')
  for(let n=0;n<24;n++){
    const a=n*TAU/24
    box(plan,110+50*sin(a),280,50*cos(a),8,1,3,0xe87511).rotation.y=a
  }
  // Pressure tap and service-side capacitance gauge.
  const gauge=group('gauge')
  pipe(gauge,18,ss,[-276,208,0],[-379,208,0],[-379,299,0])
  for(let x of [-325,-338])cyl(gauge,x,208,0,41,11,bright,'x')
  cyl(gauge,-379,286,0,38,15,ss)
  box(gauge,-379,332,0,134,86,82,ink)
  box(gauge,-379,332,43,128,80,7,bright)
  sign(gauge,-379,352,47,90,18,'P  /  Pa','#cadbe6','#112f4a')
  const reading=sign(gauge,-379,322,47,111,32,'1.01e5','#052c42','#5dffdf')
  // Ar source, regulator, MFC, isolation valve and chamber connection.
  const gas=group('gas'),gasLamp=material(ink,true)
  cyl(gas,-606,-52,40,57,306,teal);cyl(gas,-606,-201,40,61,12,ink)
  mesh(gas,new T.SphereGeometry(57,36,24),teal,-606,101,40)
  for(const y of [-119,62])cyl(gas,-606,y,40,59,15,bright)
  cyl(gas,-606,164,40,17,31,copper);cyl(gas,-606,183,40,28,11,red)
  cyl(gas,-606,167,68,24,22,ink,'z')
  cyl(gas,-606,167,81,20,5,white,'z')
  box(gas,-602,172,86,4,22,2,red).rotation.z=-.64
  sign(gas,-606,-10,99,85,41,'Ar','#125158')
  pipe(gas,7,teal,[-606,166,40],[-568,166,40],[-550,121,40],[-550,70,40],[-276,70,40])
  box(gas,-470,71,40,114,45,64,ss)
  for(let x of [-530,-410,-341])cyl(gas,x,70,40,16,15,copper,'x',6)
  box(gas,-470,143,40,87,103,56,blue)
  box(gas,-470,142,70,82,81,6,ink)
  sign(gas,-470,162,74,69,19,'MFC')
  const flowVal=sign(gas,-470,130,74,69,24,'0.0','#032f3e','#58efdc')
  cyl(gas,-367,77,40,25,47,graphite)
  cyl(gas,-367,112,40,23,35,bright)
  cyl(gas,-367,131,40,20,8,gasLamp)
  cyl(gas,-311,70,40,27,19,ss,'x')
  // High vacuum path at the right-hand side; gate, butterfly and TMP in series.
  const pump=group('pump'),turbo=group('turbo'),gate=group('gate'),blade=group('gate',441,38,0)
  const highLight=material(ink,true),roughLight=material(ink,true),foreLight=material(ink,true)
  pipe(gate,47,ss,[284,107,0],[441,107,0],[441,67,0])
  for(let x of [320,382])cyl(gate,x,107,0,66,14,bright,'x')
  box(gate,351,174,0,48,260,136,graphite)
  box(gate,351,316,0,59,26,144,bright)
  cyl(gate,351,364,0,37,84,ink)
  cyl(gate,351,405,0,36,12,highLight)
  sign(gate,351,258,70,42,21,'HV')
  const gateIndicator=group('gate')
  box(gateIndicator,351,123,72,25,13,6,yellow)
  for(let y of [0,26,56,82])cyl(gate,441,y,0,66,11,bright)
  cyl(gate,441,41,0,52,67,graphite)
  cyl(gate,441,38,77,34,67,ink,'z')
  cyl(gate,441,38,114,29,10,white,'z')
  box(blade,0,0,122,9,48,4,blue)
  for(let [y,r,h,c] of [[-15,74,20,ss],[-75,69,106,blue],[-143,74,31,bright],[-178,62,39,graphite],[-200,77,15,ss]])
    cyl(turbo,441,y,0,r,h,c)
  for(let i=0;i<8;i++)ring(turbo,441,-38-11*i,0,69,2,ss)
  box(turbo,441,-78,68,112,62,19,ink)
  sign(turbo,441,-64,78,85,20,'TMP')
  const speedVal=sign(turbo,441,-91,78,83,21,'0%','#082c42','#99ffe6')
  // Common backing manifold. Roughing bypass and foreline have separate isolation.
  pipe(pump,14,ss,[492,-150,0],[570,-150,0],[570,-29,0],[605,-29,0])
  cyl(pump,535,-150,0,24,30,graphite,'x')
  cyl(pump,535,-129,0,17,26,foreLight)
  pipe(pump,17,bright,[246,186,-141],[287,186,-171],[573,186,-171],[573,-29,-171],[573,-29,0])
  for(let x of [357,435])cyl(pump,x,186,-171,33,13,ss,'x')
  cyl(pump,487,186,-171,30,68,ink,'x')
  cyl(pump,487,228,-171,25,72,bright)
  cyl(pump,487,267,-171,25,12,roughLight)
  sign(pump,487,212,-139,63,23,'RV')
  box(pump,617,-121,0,126,156,209,white)
  box(pump,618,-105,109,117,114,18,blue)
  for(let i=0;i<6;i++)box(pump,618,-104-i*9,120,82,4,5,night)
  sign(pump,618,-78,119,94,20,'DRY')
  cyl(pump,616,-39,0,32,19,graphite)
  for(let x of [572,664])box(pump,x,-201,0,26,13,194,ink)
  const backingLamp=material(ink,true)
  cyl(pump,667,-56,119,7,5,backingLamp,'z')
  // Keep frame costs modest on software GL. Merge fixed surfaces by group and material.
  for(const g of groups){
    const sets=new Map()
    for(const m of g.children){
      if(!m.isMesh || m.material.transparent || m.material.map)continue
      if(!sets.has(m.material))sets.set(m.material,[])
      sets.get(m.material).push(m)
    }
    for(const [mat,list] of sets){
      if(list.length<2)continue
      const n=list.reduce((sum,m)=>sum+m.geometry.attributes.position.count,0)
      const p=new Float32Array(n*3), normal=new Float32Array(n*3), index=[]
      let pos=0
      for(const m of list){
        m.updateMatrix();const geom=m.geometry.applyMatrix4(m.matrix),atts=geom.attributes
        p.set(atts.position.array,pos*3);normal.set(atts.normal.array,pos*3)
        if(geom.index){for(const i of geom.index.array)index.push(pos+i)}
        else for(let i=0;i<atts.position.count;i++)index.push(pos+i)
        pos+=atts.position.count;g.remove(m);geom.dispose()
      }
      let geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.BufferAttribute(p,3))
      geom.setAttribute('normal',new T.BufferAttribute(normal,3))
      geom.setIndex(index);mesh(g,geom,mat,0,0,0)
    }
  }
  // Deterministic trajectories illustrate line of sight. They do not drive the model.
  const plasma=group('target')
  const glow=new T.PointLight(0xa65aff,26000,300,1.7)
  glow.position.set(110,264,0);plasma.add(glow)
  const emission=new T.MeshBasicMaterial({color:0xe7bdff,transparent:true,opacity:.94})
  ring(plasma,110,274,0,35,4,emission)
  const flame=mesh(plasma,new T.SphereGeometry(1,48,24),
    new T.MeshBasicMaterial({color:0xa448ff,transparent:true,opacity:.51,blending:T.AdditiveBlending,depthWrite:false}),110,272,0)
  flame.scale.set(55,12,55)
  const count=610,positions=new Float32Array(3*count),fog=new T.BufferGeometry()
  const rays=Array.from({length:count},(_,i)=>{
    const r=147*Math.sqrt((i+.5)/count),a=i*2.39996,b=i*23.8347
    return [110+33*sin(b),33*cos(b),r*cos(a),r*sin(a),(i*.26794919243)%1]
  })
  fog.setAttribute('position',new T.BufferAttribute(positions,3))
  const dust=new T.Points(fog,new T.PointsMaterial({color:0xe9b5ff,transparent:true,opacity:.98,size:2.2,depthWrite:false}))
  dust.frustumCulled=false;plasma.add(dust)
  function sputter(t,theta){
    const x=110*cos(theta)-100*sin(theta),z=-100+110*sin(theta)+100*cos(theta)
    const p=(273-247)/273
    for(let i=0;i<count;i++){
      let [ax,az,bx,bz,f]=rays[i],u=(f+3.4*t)%1
      let intercepted=hypot(ax+(bx-ax)*p-x,az+(bz-az)*p-z)<82
      positions[i*3]=ax+(bx-ax)*u
      positions[i*3+1]=intercepted&&u>p?-9000:273*(1-u)
      positions[i*3+2]=az+(bz-az)*u
    }
    fog.attributes.position.needsUpdate=true
  }

  const vent=group('gas'),ventLight=material(ink,true)
  pipe(vent,11,ss,[-278,117,-81],[-328,117,-81],[-328,215,-220])
  cyl(vent,-328,228,-220,24,35,graphite);cyl(vent,-328,249,-220,23,8,ventLight)
  cyl(vent,-328,271,-220,15,35,ss)
  const marker=s=>s?'开':'关'
  const names={chamber:'真空腔',target:'磁控靶',shutter:'摆动挡板',stage:'旋转载台',gas:'氩气流量',pump:'前级泵',turbo:'分子泵',gate:'高阀组',gauge:'真空计',cooling:'冷却水',door:'装载门'}
  const anchor={
    chamber:[270,3,-80],target:[148,297,10],stage:[-80,-6,90],
    gas:[-473,155,78],pump:[618,-95,119],turbo:[441,-86,74],gate:[349,238,73],
    gauge:[-379,335,45],cooling:[-316,426,-160],door:[0,30,370]
  }
  const views={
    // Orthographic azimuth, elevation, look-at point, frame width and height, callout columns.
    cut:[-10,14,[0,14,0],1650,1090,['cooling','gas','stage'],['target','shutter','turbo']],
    whole:[27,21,[0,-22,0],1830,1250,['gauge','gas','door'],['target','gate','pump']],
    top:[0,89.99,[0,116,0],1000,820,['shutter','stage'],['target','chamber']],
    vac:[167,14,[384,60,-28],1060,879,['turbo','pump'],['gate','chamber']],
    gun:[-14,-23,[58,319,6],861,488,['cooling','shutter'],['target','gauge']]
  }
  let kind='cut',az,el,look,zoom=1,w=0,h=0,dpr=1,selected='',dead=false
  let s={time:0,pressure:101325,rpm:0,angle:0,open:0,door:1,wafer:false,power:0,flow:0,
    cooling:false,rough:false,turbo:0,gate:0,back:false,vent:false,thickness:0}
  const items=[]
  function animateState(){
    const q=clamp(s.open)*95*rad
    arm.rotation.y=-q;door.rotation.y=-clamp(s.door)*101*rad
    rotor.rotation.y=-s.angle;wafer.visible=!!s.wafer
    film.color.set(0x2d5081).lerp(new T.Color(0xd7b891),clamp(s.thickness/102))
    gateIndicator.position.y=clamp(s.gate)*75
    blade.rotation.z=-clamp(s.gate)*PI/2
    const light=(m,on)=>{m.color.set(on?green:ink);m.emissive.set(on?0x007b68:0)}
    light(dclamp,s.power>0);light(coolLamp,s.cooling);light(roughLight,s.rough);light(gasLamp,s.flow>0)
    light(highLight,s.gate>0);light(foreLight,s.turbo>0&&s.back);light(backingLamp,s.back);light(ventLight,s.vent)
    const p=s.pressure<.01||s.pressure>=1000?s.pressure.toExponential(1):s.pressure.toPrecision(3)
    reading.write(p);speedVal.write(Math.round(100*s.turbo)+'%');flowVal.write(s.flow.toFixed(1))
    const covered=kind==='whole'||kind==='vac',top=kind==='top'
    front.visible=lid.visible=jamb.visible=door.visible=covered
    cutaway.visible=!covered
    gun.visible=water.visible=!top;feed.visible=!top&&kind!=='vac';plan.visible=top
    plasma.visible=s.power>0&&!top
    if(plasma.visible)sputter(s.time,q)
    anchor.shutter=[110*cos(q)-100*sin(q),245,-100+110*sin(q)+100*cos(q)]
    anchor.turbo=kind==='vac'?[441,-66,-63]:[441,-86,74]
    anchor.pump=kind==='vac'?[618,-95,-100]:[618,-95,119]
    anchor.chamber=kind==='vac'?[153,120,-266]:[270,3,-80]
    anchor.door=[-218+218*cos(door.rotation.y),42,337-218*sin(door.rotation.y)]
    anchor.gauge=kind==='gun'?[0,246,180]:[-379,335,45]
    anchor.target=top?[110,280,0]:[144,kind==='gun'?280:302,20]
    const v={
      chamber:p+' Pa',target:s.power+' W',shutter:Math.round(q/rad)+'°',stage:s.rpm+' rpm',
      gas:s.flow+' sccm',pump:marker(s.back)+(kind==='vac'?'  旁路'+marker(s.rough):''),turbo:Math.round(s.turbo*100)+'%',gate:Math.round(100*s.gate)+'%',
      gauge:p+' Pa',cooling:marker(s.cooling),door:marker(s.door>.5)
    }
    for(const item of items){
      const key=item.id,txt=top&&key==='target'?'靶面投影':kind==='gun'&&key==='gauge'?'探头柱':names[key]
      const label=txt+(w<565||top||kind==='gun'?'':'  '+v[key])
      if(item.btn.textContent!==label)item.btn.textContent=label
    }
  }
  function project(v){
    const p=vec(...v).project(camera)
    return [(p.x+1)*w*.5,(1-p.y)*h*.5]
  }
  function draw(){
    if(dead||!w||!h)return
    const wide=w/h,sv=views[kind],height=max(sv[3]/wide,sv[4])/zoom
    const dist=3800
    camera.position.set(sin(az)*cos(el)*dist,sin(el)*dist,cos(az)*cos(el)*dist).add(look)
    camera.lookAt(look)
    Object.assign(camera,{left:-wide*height/2,right:wide*height/2,top:height/2,bottom:-height/2,near:1,far:9200})
    camera.updateProjectionMatrix()
    gl.render(scene,camera)
    ctx.clearRect(0,0,w,h)
    if(kind==='vac'){
      // Internal routing overlay. Stroke positions follow the actual centre lines.
      const route=(active,...points)=>{
        const path=points.map(project)
        ctx.save();ctx.lineJoin=ctx.lineCap='round'
        ctx.beginPath();for(const v of path)ctx.lineTo(...v)
        ctx.strokeStyle='#112b44c9';ctx.lineWidth=5;ctx.stroke()
        ctx.strokeStyle=active?'#47ffd8':'#d7e2e9';ctx.lineWidth=2
        if(active){ctx.setLineDash([8,6]);ctx.lineDashOffset=-s.time*8}
        ctx.stroke();ctx.restore()
      }
      route(s.rough&&s.back,[246,186,-141],[287,186,-171],[573,186,-171],[573,-29,-171],[573,-29,0],[615,-29,0])
      route(s.gate>0,[284,107,0],[441,107,0],[441,0,0])
      route(s.turbo>0&&s.back,[441,0,0],[441,-150,0],[570,-150,0],[570,-29,0],[615,-29,0])
    }
    const mobile=w<565,topSpace=mobile?13:19
    const col=[[],[]]
    for(let t of items){
      [t.x,t.y]=project(anchor[t.id])
      let off=t.x<0||t.x>w||t.y<0||t.y>h
      if(off){t.btn.style.visibility='hidden';continue}
      col[t.side].push(t)
    }
    for(const [side,ls] of col.entries()){
      ls.sort((a,b)=>a.y-b.y)
      const n=ls.length
      for(const [i,t] of ls.entries()){
        // Mobile labels occupy the upper and lower margins, not the chamber.
        const a=n===1?.5:i/(n-1)
        const yy=mobile&&n>1?topSpace+a*(h-2*topSpace-(side?0:32)):
          clamp(t.y,topSpace+i*30,h-topSpace-(n-i-1)*30-(side?0:32))
        t.yy=max(yy,i?ls[i-1].yy+30:topSpace)
        const active=t.id===selected
        const color=active?'#dd7706':'#14546c'
        const x=side?w-10:10
        Object.assign(t.btn.style,{visibility:'visible',top:t.yy+'px',background:active?'#904a00':'#102e44f2',
          borderColor:active?'#ffce78':'#bad7e3',fontSize:mobile?'10px':'11px',padding:mobile?'3px 5px':'4px 7px'})
        ctx.beginPath();ctx.moveTo(x,t.yy);ctx.lineTo(x+.52*(t.x-x),t.yy);ctx.lineTo(t.x,t.y)
        ctx.lineWidth=2.5;ctx.strokeStyle='#ffffff96';ctx.stroke()
        ctx.lineWidth=1.1;ctx.strokeStyle=color;ctx.stroke()
        ctx.beginPath();ctx.arc(t.x,t.y,active?4.5:3.1,0,TAU);ctx.fillStyle=active?'#ffb531':'#79fbea';ctx.fill();ctx.stroke()
      }
    }
    if(selected&&anchor[selected]&&!items.find(t=>t.id===selected)){
      const [x,y]=project(anchor[selected]);ctx.beginPath();ctx.arc(x,y,10,0,TAU)
      ctx.lineWidth=3;ctx.strokeStyle='#ff9d00';ctx.stroke()
    }
  }
  function resize(){
    if(dead)return
    const W=layer.clientWidth,H=layer.clientHeight,ratio=min(1.75,window.devicePixelRatio||1)
    if(!W||!H||w===W&&h===H&&ratio===dpr)return
    w=W;h=H;dpr=ratio;gl.setPixelRatio(dpr);gl.setSize(w,h,false)
    hud.width=w*dpr;hud.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)
    animateState();draw()
  }
  function view(id){
    if(dead||!Object.hasOwn(views,id))return
    kind=id;const [a,e,v,,,left,right]=views[id]
    selected='';az=a*rad;el=e*rad;look=vec(...v);zoom=1
    for(const t of items)t.btn.remove()
    items.length=0
    for(const [side,list] of [left,right].entries())for(const key of list){
      let btn=document.createElement('button');btn.type='button'
      btn.style.cssText='position:absolute;'+(side?'right':'left')+':5px;transform:translateY(-50%);font:600 11px/1.25 Arial,"Microsoft YaHei",sans-serif;min-height:0;min-width:0;width:auto;height:auto;cursor:pointer;letter-spacing:0;white-space:nowrap;border:1px solid;border-radius:4px;color:#f7feff;box-shadow:0 1px 4px #0f2e4d26'
      btn.dataset.pvd=key;btn.onclick=()=>pick(key);layer.append(btn)
      items.push({id:key,btn,side})
    }
    animateState();draw()
  }
  function focus(id){
    if(dead)return
    if(!Object.hasOwn(names,id)){selected='';draw();return kind}
    if(!items.some(t=>t.id===id)){
      view(({door:'whole',pump:'vac',gate:'vac',gauge:'whole',chamber:'vac'})[id]||'cut')
    }
    selected=id;draw();return kind
  }
  function pick(id){focus(id);onPick?.(id)}
  function update(next){if(!dead){Object.assign(s,next);animateState();draw()}}
  const caster=new T.Raycaster(),touch=new Map()
  const gap=()=>{let [a,b]=touch.values();return hypot(a.x-b.x,a.y-b.y)}
  let drag=null,pinch=null
  const handlers={
    pointerdown(e){
      touch.set(e.pointerId,{x:e.clientX,y:e.clientY})
      canvas.setPointerCapture(e.pointerId)
      drag={a:az,e:el,x:e.clientX,y:e.clientY}
      if(touch.size>=2){pinch={gap:max(2,gap()),zoom};drag=null}
      canvas.style.cursor='grabbing'
    },
    pointermove(e){
      if(!touch.has(e.pointerId))return
      touch.set(e.pointerId,{x:e.clientX,y:e.clientY})
      if(touch.size>=2&&pinch){zoom=clamp(pinch.zoom*gap()/pinch.gap,.58,4);draw();return}
      if(!drag)return
      let dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(hypot(dx,dy)<4)return
      drag.moved=true;az=drag.a-dx*.008;el=clamp(drag.e+dy*.008,-1.52,1.5706);draw()
    },
    pointerup(e){
      touch.delete(e.pointerId)
      if(drag&&!drag.moved){
        const rect=canvas.getBoundingClientRect()
        caster.setFromCamera({x:(e.clientX-rect.left)*2/w-1,y:1-(e.clientY-rect.top)*2/h},camera)
        const hit=caster.intersectObjects(scene.children,true).find(r=>{
          if(!r.object.isMesh||r.object.material.transparent)return false
          for(let o=r.object;o;o=o.parent)if(!o.visible)return false
          return Object.hasOwn(names,r.object.parent.name)
        })
        if(hit)pick(hit.object.parent.name)
      }
      drag=null;pinch=null;canvas.style.cursor='grab'
    },
    pointercancel(){touch.clear();drag=pinch=null;canvas.style.cursor='grab'},
    wheel(e){e.preventDefault();zoom=clamp(zoom*Math.exp(-clamp(e.deltaY,-180,180)*.0016),.58,4);draw()}
  }
  for(const [name,f] of Object.entries(handlers))canvas.addEventListener(name,f,{passive:false})
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;ro?.observe(host)
  function dispose(){
    if(dead)return
    dead=true;ro?.disconnect()
    scene.traverse(q=>{q.geometry?.dispose();q.material?.dispose()})
    for(const tx of textures)tx.dispose()
    gl.dispose();layer.remove();host.style.position=old
  }
  view('cut');resize()
  return {view,focus,update,resize,dispose}
}
