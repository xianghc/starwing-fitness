import * as T from '../../vendor/three.module.min.js'

const {sin,cos,PI}=Math
const gold=0xffaf25, blue=0x1639cc, navy=0x131742, ivory=0xe4f4ff, red=0xf40b2b
const materials=new Map()
function mat(c){
  if(c.isMaterial||Array.isArray(c)) return c
  if(!materials.has(c)) materials.set(c,new T.MeshPhongMaterial({color:c,flatShading:true,shininess:22,specular:0x474052}))
  return materials.get(c)
}
const lit=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide})
const sun=lit(0xffed5d), orange=lit(0xff7016), cyan=lit(0x52ffff), hot=lit(0xff2b46)
function add(parent,obj,x=0,y=0,z=0){
  parent.add(obj);obj.position.set(x,y,z);return obj
}
const group=(p,...pos)=>add(p,new T.Group(),...pos)
function mesh(p,geo,c,...pos){return add(p,new T.Mesh(geo,mat(c)),...pos)}
const cube=new T.BoxGeometry(), ball=new T.IcosahedronGeometry(1,1)
function form(p,geo,c,x,y,z,w,h,d){
  const m=mesh(p,geo,c,x,y,z)
  m.scale.set(w,h,d)
  return m
}
const box=(p,...a)=>form(p,cube,...a)
const orb=(p,...a)=>form(p,ball,...a)
function armor(p,color,y,top,base,height,depth=1){
  const m=mesh(p,new T.CylinderGeometry(top,base,height,8),color,0,y,0)
  m.scale.z=depth
  return m
}
function spike(p,c,x,y,z,dx,dy,dz,r){
  const v=new T.Vector3(dx,dy,dz)
  const m=mesh(p,new T.ConeGeometry(r,v.length(),5),c,x+dx/2,y+dy/2,z+dz/2)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
  return m
}
function crystal(p,x,y,ang,len,edge=sun,core=orange){
  const g=group(p,x,y,.22)
  g.rotation.z=ang
  const blade=(color,w,h,z)=>{
    const poly=new T.Shape()
    poly.moveTo(0,0);poly.lineTo(-w,h*.39);poly.lineTo(0,h);poly.lineTo(w,h*.39);poly.closePath()
    const m=mesh(g,new T.ShapeGeometry(poly),color,0,0,z)
    m.material.side=T.DoubleSide
  }
  blade(gold,.172,len,0)
  blade(edge,.146,len*.97,.006)
  blade(core,.117,len*.91,.012)
  blade(edge,.033,len*.88,.02)
  orb(g,gold,0,0,0,.12,.115,.09)
  return g
}

const suits={
  hero:[blue,ivory,gold,red,navy,sun],
  wolf:[0xe0faff,0xa0c9ff,0x20abff,0xf3fcff,0x121e55,cyan],
  jade:[0x00884f,0xffffca,0xffbe2c,0x16c787,0x00394d,lit(0x9cff6a)],
  storm:[0xcd0733,0xac1232,0xffb52d,0x160e21,0x180e23,lit(0xff5320)]
}
function buildHero(scene,id){
  const [blue,ivory,gold,red,navy,glow]=suits[id]
  const wolf=id==='wolf',jade=id==='jade',storm=id==='storm'
  const hero=group(scene), pelvis=group(hero,0,1.19), body=group(pelvis)
  body.scale.x=storm?1.18:jade?.89:1
  const limbs=[]
  armor(body,navy,.27,.35,.205,.55,.75)
  armor(body,ivory,.43,.415,.21,.36,.69)
  armor(body,blue,.56,.413,.29,.19,.71)
  armor(body,gold,.14,.235,.26,.085,.77)
  orb(pelvis,navy,0,0,0,.27,.2,.19)
  orb(body,red,0,.68,0,.34,.13,.29)
  orb(body,gold,0,.49,-.255,.19,.18,.09)
  orb(body,glow,0,.49,-.33,.11,.115,.058)
  orb(body,gold,0,.49,.26,.15,.15,.06)
  orb(body,glow,0,.49,.31,.09,.09,.035)
  const head=group(body,0,.976,-.04)
  orb(head,blue,0,0,0,.256,.282,.256)
  orb(head,0x030921,0,-.018,-.09,.251,.24,.208)
  const spinner=group(body,0,.52,.33)
  const plume=group(wolf?pelvis:head,0,wolf?.02:.23,wolf?.19:.14)
  const segments=[]
  if(storm){
    mesh(spinner,new T.TorusGeometry(.69,.086,6,40),navy)
    mesh(spinner,new T.TorusGeometry(.69,.042,6,40),sun,0,0,.076)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      box(spinner,gold,.69*sin(a),.69*cos(a),.09,.145,.235,.09).rotation.z=-a
    }
    spike(head,glow,0,.21,0,0,.26,-.08,.075)
  }else if(wolf||jade){
    let joint=plume
    for(let j=0;j<8;j++){
      joint=group(joint,0,0,j===0?0:.13)
      const r=(wolf?.088:.06)+sin(j*.44)*(wolf?.107:.057)
      orb(joint,wolf?(j<5?blue:cyan):(j<5?0x21eaac:glow),0,0,.05,r,r,.18)
      segments.push(joint)
    }
    if(jade)orb(head,gold,0,.235,.14,.106,.104,.13)
  }else{
    spike(head,orange,0,.21,0,0,.39,.375,.142)
    spike(head,sun,0,.17,.1,0,.21,.42,.105)
  }
  spike(head,gold,0,.27,-.075,0,-.235,-.24,.098)
  for(const s of [-1,1]){
    spike(head,ivory,s*.197,-.05,0,s*.12,.222,.155,.091)
    box(head,cyan,s*.096,-.056,-.274,.217,.028,.032).rotation.z=s*.45
    box(head,ivory,s*.19,.084,.124,.078,.226,.12).rotation.z=-s*.35
    const blades=[]
    if(wolf){
      spike(head,blue,s*.158,.12,0,s*.135,.381,.06,.151)
      spike(head,navy,s*.163,.137,.09,s*.118,.31,.015,.087)
      for(let k=0;k<3;k++){
        spike(body,k===1?cyan:0x298fff,s*(.32+k*.075),.59,.08,s*(.14+.11*k),.55-k*.11,.16,.112)
        spike(body,blue,s*.16,.68,.13,s*(.23+k*.065),.145-k*.112,.095,.09)
      }
    }else if(jade){
      for(let k=0;k<3;k++){
        spike(head,gold,s*.19,.02,.035,s*.222,.31-.093*k,.137,.064)
        blades.push(crystal(body,s*.29,.57-k*.076,-s*(.82+k*.431),1.21-k*.125,glow,0x00a862))
      }
    }else if(storm){
      spike(head,gold,s*.125,.097,0,s*.296,.179,0,.104)
      spike(head,sun,s*.38,.25,0,s*.133,.275,.06,.079)
      armor(head,blue,-.11,.24,.309,.145,.88)
    }else blades.push(crystal(body,s*.24,.54,-s*.92,1.04),crystal(body,s*.25,.46,-s*1.86,.89))
    const thigh=group(pelvis,s*.155,0,0)
    armor(thigh,blue,-.26,.154,.102,.5,.94)
    armor(thigh,ivory,-.138,.158,.14,.22)
    armor(thigh,gold,-.259,.144,.133,.04)
    const shin=group(thigh,0,-.52,0)
    orb(shin,navy,0,0,0,.113,.125,.127)
    armor(shin,ivory,-.28,.136,.091,.44,1.14)
    armor(shin,blue,-.159,.14,.127,.18,1.21)
    armor(shin,gold,-.071,.15,.145,.05,1.24)
    orb(shin,blue,0,-.537,-.08,.13,.119,.228)
    box(shin,gold,0,-.612,-.078,.242,.074,.404)
    const arm=group(body,s*.39,.556,0)
    armor(arm,navy,-.214,.106,.08,.4)
    orb(arm,ivory,s*.036,-.04,0,.19,.18,.196)
    armor(arm,gold,-.135,.186,.16,.065)
    const fore=group(arm,0,-.407,0)
    armor(fore,blue,-.185,.134,.096,.329,1.08)
    armor(fore,gold,-.051,.139,.139,.081)
    orb(fore,navy,0,-.404,0,.104,.13,.117)
    armor(fore,ivory,-.33,.115,.1,.08)
    if(storm){
      for(let j=0;j<3;j++){
        armor(arm,j===1?gold:blue,.02-j*.08,.219+j*.025,.255+j*.025,.095)
      }
      armor(fore,navy,-.24,.157,.18,.287)
      armor(fore,blue,-.21,.184,.192,.193)
      armor(fore,glow,-.321,.18,.181,.028)
    }
    limbs.push({s,thigh,shin,arm,fore,blades})
  }
  // Each ribbon is a strip attached to the collar, swept by the runner's speed.
  const ribbons=(id==='hero'?[0,1]:[]).map(k=>{
    const geo=new T.PlaneGeometry(1,1,1,15)
    const cloth=mesh(body,geo,lit(k?0xff3540:0xba0b33))
    cloth.frustumCulled=false
    return geo.attributes.position
  })
  return function animate(t,mode,offset,jump,duck,move){
    const run=mode==='run', flying=mode==='warp'
    const a=run?t*11.6:1.2
    hero.position.set(offset,jump,0)
    hero.rotation.y=-.15*move
    pelvis.position.y=1.19+(run?.058*sin(a*2):.015*sin(2*t))-duck*.56
    body.rotation.x=flying?-1:-.24-.73*duck
    body.rotation.y=.16*cos(a)
    head.rotation.x=-body.rotation.x*.66
    body.rotation.z=-.11*move
    if(storm)spinner.rotation.z=t*1.65
    if(wolf||jade){
      plume.rotation.x=wolf?.64:-.47
      plume.rotation.y=(wolf?-.52:.42)+.25*sin(t*5)
      for(const [k,part] of segments.entries()){
        part.rotation.x=(wolf?-.107:.23)+.088*sin(t*7-k*.64)
        part.rotation.y=move*.05+.074*cos(t*5-k*.55)
      }
    }
    for(const {s,thigh,shin,arm,fore,blades} of limbs){
      const stride=s*sin(a)
      thigh.rotation.x=flying?.1*s:jump>.08?.67+.53*s:.13+.8*stride*(1-duck)+duck*.92
      thigh.rotation.z=s*.065
      shin.rotation.x=jump>.08?-1.05:-.24-.95*Math.max(0,s*cos(a))*(1-duck)-1.82*duck
      arm.rotation.z=s*(flying?1.35:.25)
      arm.rotation.x=-.27-stride*.83
      fore.rotation.x=1.2
      for(let i=0;i<blades.length;i++){
        blades[i].rotation.y=s*(-.34+(jade?.35:.16)*sin(t*6+i*.46))
        if(jade)blades[i].rotation.z=-s*(.82+i*.431+.16*sin(t*6-i*.27))
      }
    }
    ribbons.forEach((attr,k)=>{
      for(let j=0;j<16;j++){
        const u=j/15
        for(let n=0;n<2;n++){
          const x=-.14-u*.62+u*.17*sin(5*u-4*t)+k*.09
          const y=.7-.62*u+.16*sin(8*u-6*t)*u+(n-.5)*(.21-.105*u)-k*u*.18
          attr.setXYZ(j*2+n,x,y,.2+u*1.36+n*.034)
        }
      }
      attr.needsUpdate=true
    })
  }
}

function road(scene){
  const g=group(scene)
  const cv=document.createElement('canvas')
  cv.width=1024;cv.height=1024
  const c=cv.getContext('2d')
  for(let band=0;band<4;band++){
    let y=band*256
    const fill=c.createLinearGradient(0,y,0,y+256)
    fill.addColorStop(0,'#18233f');fill.addColorStop(.18,'#374b6b');fill.addColorStop(.9,'#273254');fill.addColorStop(1,'#495378')
    c.fillStyle=fill;c.fillRect(0,y,1024,256)
    c.fillStyle='#091227';c.fillRect(0,y,1024,6)
    for(let j=0;j<3;j++){
      let x=j*1024/3
      c.strokeStyle='#182742';c.lineWidth=3
      c.beginPath();c.moveTo(x+43,y);c.lineTo(x+66,y+23);c.lineTo(x+276,y+23);c.lineTo(x+298,y);c.stroke()
      c.fillStyle='#142243'
      for(const dx of [26,310])c.fillRect(x+dx,y+204,6,26)
    }
  }
  for(let i=0;i<=3;i++){
    const x=i*1024/3
    c.shadowColor=i%3?'#00d5ff':'#ff571e';c.shadowBlur=28
    c.fillStyle=c.shadowColor
    for(let j=0;j<4;j++) c.fillRect(x-5,0,10,1024)
    c.fillStyle='#f3ffff';c.fillRect(x-1.7,0,3.4,1024)
  }
  const texture=new T.CanvasTexture(cv)
  texture.colorSpace=T.SRGBColorSpace;texture.wrapT=T.RepeatWrapping;texture.repeat.y=6;texture.anisotropy=4
  const floor=mesh(g,new T.PlaneGeometry(10.8,96),new T.MeshBasicMaterial({map:texture}),0,0,-42)
  floor.rotation.x=-PI/2
  const rails=group(g)
  for(const s of [-1,1]){
    box(g,navy,5.53*s,.06,-42,.32,.32,96)
    box(g,orange,5.53*s,.23,-42,.085,.025,96)
    for(let i=0;i<13;i++){
      box(rails,0x3c475f,5.5*s,.31,-i*6,.45,.73,.62)
      box(rails,cyan,5.5*s,.43,-i*6+.32,.17,.4,.035)
    }
  }
  return (distance,visible,id)=>{
    const tint=id==='mirage'?0xff76ee:id==='ice'?0x6fffff:0xffffff
    floor.material.color.setHex(tint)
    g.visible=visible
    rails.position.z=distance%6
    texture.offset.y=distance/16
  }
}
function obstacle(kind){
  const g=new T.Group()
  if(kind==='star'){
    const shape=new T.Shape()
    for(let j=0;j<10;j++){
      const a=j*PI/5, r=j%2?.227:.455
      shape[j?'lineTo':'moveTo'](r*sin(a),r*cos(a))
    }
    shape.closePath()
    const geo=new T.ExtrudeGeometry(shape,{depth:.104,bevelThickness:.05,bevelSize:.035,bevelSegments:1})
    mesh(g,geo,[sun,orange])
    g.position.y=.9
  }else if(kind==='wall'){
    box(g,0x078ddc,0,2.46,0,10.8,1.6,.52)
    for(const y of [1.67,3.27])box(g,cyan,0,y,.25,10.8,.095,.12)
    for(let i=-1;i<=1;i++){
      for(const s of [-1,1])for(let row=0;row<2;row++){
        box(g,sun,i*3.6+s*.3,2.18+row*.5,.34,.81,.18,.11).rotation.z=s*.63
      }
    }
    for(let i=-12;i<=12;i++)spike(g,i%2?cyan:ivory,i*.43,3.22,0,.16,.4+.52*Math.abs(sin(i*9)),.06,.3)
  }else if(kind==='ice'){
    for(let i=-3;i<=3;i++)spike(g,i%2?0x149bff:0x58faff,i*.29,0,0,i*.07,1.36-.24*Math.abs(i),.12,.38)
    for(const s of [-1,1])for(let i=0;i<2;i++)box(g,sun,s*.23,1.65+i*.36,0,.62,.14,.14).rotation.z=-s*.61
  }else if(kind==='ghost'){
    const spirit=obstacle('beast')
    const light=new T.MeshBasicMaterial({color:0x5affff,transparent:true,opacity:.24,depthWrite:false})
    spirit.traverse(o=>{if(o.isMesh)o.material=light})
    g.add(spirit)
    mesh(g,new T.TorusGeometry(1.47,.094,6,36),cyan,0,1.47,.1)
    mesh(g,new T.TorusGeometry(1.61,.035,6,36),sun,0,1.47,.1)
  }else if(kind==='jump'){
    const geo=new T.DodecahedronGeometry(1,0)
    form(g,geo,0x412b4f,0,.35,0,1.24,.91,1)
    form(g,geo,0x291937,-.57,.2,.45,.58,.51,.55)
    const edges=add(g,new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:0xff8131})),0,.35,0)
    edges.scale.set(1.25,.92,1.01)
    for(const s of [-1,1])for(let i=0;i<2;i++) box(g,sun,s*.23,1.65+i*.36,0,.62,.14,.14).rotation.z=-s*.61
    for(let j=0;j<6;j++) spike(g,orange,-.8+j*.31,.02,.65,0,.39+.11*sin(j),.2,.132)
  }else if(kind==='duck'){
    for(const s of [-1,1]){
      box(g,navy,s*1.55,1.32,0,.19,2.64,.31)
      box(g,hot,s*1.55,1.32,.18,.05,2.64,.08)
      for(let i=0;i<2;i++) box(g,cyan,s*.23,1.98+i*.32,.28,.62,.125,.09).rotation.z=s*.6
    }
    box(g,0x6b1644,0,2.16,0,3.12,.98,.44)
    for(const y of [1.67,2.65]) box(g,hot,0,y,0,3.18,.081,.55)
  }else{
    orb(g,0x521555,0,1.1,0,1.02,1,.9)
    orb(g,0x311641,0,1.63,.27,.93,.78,.8)
    orb(g,0x7f2550,0,1.3,.95,.54,.27,.25)
    orb(g,orange,0,.77,.77,.23,.23,.2)
    for(const s of [-1,1]){
      spike(g,cyan,s*.55,1.94,.17,s*.61,.83,-.02,.24)
      orb(g,sun,s*.36,1.71,.99,.213,.105,.073).rotation.z=s*.33
      orb(g,0x37204c,s*.72,.28,.42,.4,.32,.5)
      spike(g,ivory,s*.25,1.4,1.12,0,-.27,.03,.085)
      spike(g,orange,s*.89,1.32,0,s*.54,.22,-.12,.23)
    }
  }
  return g
}

// Recycle two rows of scenery beyond the guardrails. The instances never enter a lane.
function scenery(scene){
  const lowMotion=matchMedia('(prefers-reduced-motion: reduce)')
  const geo=new T.OctahedronGeometry(1)
  const fragments=add(scene,new T.InstancedMesh(geo,mat(0xffffff),18))
  const facets=add(scene,new T.InstancedMesh(geo,lit(0xffffff),18))
  const node=new T.Object3D(),tint=new T.Color()
  fragments.frustumCulled=facets.frustumCulled=false
  const colors={
    lava:[0x41162f,0xff772a],ice:[0x38b4ff,0xc3ffff],mirage:[0x883cff,0xffbafc]
  }
  return (id,run,t,distance)=>{
    fragments.visible=facets.visible=run&&!lowMotion.matches
    if(!fragments.visible)return
    const [base,edge]=colors[id]
    for(let i=0;i<18;i++){
      const side=i%2?1:-1
      const z=(distance*.8+i*17.38)%58-54
      const size=.38+.16*(i%4)
      const height=id==='ice'?1.84:id==='mirage'?1.34:.86
      const rise=id==='lava'?2.3*Math.abs(sin(t*1.45+i)):id==='ice'?.25:1.8
      node.position.set(side*(6.86+i%3*.92),rise+.65*sin(t*1.73+i*3),z)
      node.scale.set(size*.75,height*size,size*.82)
      node.rotation.set(id==='lava'?t+i:.2,t*1.52+i,.24*sin(t*1.7+i))
      node.updateMatrix()
      fragments.setMatrixAt(i,node.matrix)
      fragments.setColorAt(i,tint.setHex(base))
      node.scale.multiplyScalar(1.055)
      node.scale.y*=.78+.05*sin(t*3+i)
      node.updateMatrix()
      facets.setMatrixAt(i,node.matrix)
      facets.setColorAt(i,tint.setHex(edge))
    }
    for(const batch of [fragments,facets]){
      batch.instanceMatrix.needsUpdate=true
      batch.instanceColor.needsUpdate=true
    }
  }
}

export function createScene(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.1,135)
  scene.fog=new T.Fog(0x8875ab,26,89)
  add(scene,new T.HemisphereLight(0xfffaff,0xff8580,1.65))
  add(scene,new T.DirectionalLight(0xd6eaff,2.36),4,7,4)
  add(scene,new T.DirectionalLight(0xff9445,2.22),-4,3,-3)
  const avatars=new Map(),floor=road(scene),flyby=scenery(scene)
  const shadow=mesh(scene,new T.CircleGeometry(1,30),new T.MeshBasicMaterial({color:0x05081b,opacity:.6,transparent:true}))
  shadow.rotation.x=-PI/2
  const pool={}, templates={}
  for(const kind of ['star','jump','duck','beast','wall','ghost','ice']){
    templates[kind]=obstacle(kind)
    pool[kind]=[]
  }
  let width,height,lane
  let cleared=false
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight
    renderer.setPixelRatio(Math.min(1.6,devicePixelRatio,1600/Math.max(width,height)))
    renderer.setSize(width,height,false)
    camera.setViewOffset(width,height,0,.13*height,width,height)
    lane=Math.min(1,width/height*.83)
    camera.position.set(0,3.95,7.55)
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize',resize)
  return (mode,t,game,items)=>{
    const run=mode==='run'
    const show=run||mode==='warp'
    if(!show){
      if(!cleared)renderer.clear()
      cleared=true
      return
    }
    cleared=false
    const factor=Math.max(.36,lane)
    const {speed,id}=game.level
    const distance=game.elapsed*speed
    scene.fog.color.setHex(id==='ice'?0xb8eeff:id==='mirage'?0x9423a6:0x8875ab)
    // Preserve lane spacing on narrow displays by moving the camera higher and back.
    camera.position.set(0,3.95/factor,7.55/factor)
    floor(distance,run,id)
    flyby(id,run,t,distance)
    if(!avatars.has(game.hero)){
      const root=group(scene)
      avatars.set(game.hero,{root,animate:buildHero(root,game.hero)})
    }
    for(const [id,avatar] of avatars)avatar.root.visible=id===game.hero
    avatars.get(game.hero).animate(t,mode,game.x*3.6,game.jump,game.duck,game.move)
    shadow.visible=run
    shadow.position.set(game.x*3.6,.011,0);shadow.scale.set(.61,1.03,1)
    shadow.material.opacity=.64-game.jump*.16
    const counts={star:0,jump:0,duck:0,beast:0,wall:0,ghost:0,ice:0}
    if(run) for(const item of items){
      const z=(game.elapsed-item.at)*speed
      if(item.done||z>3.6||z< -54)continue
      const list=pool[item.kind],i=counts[item.kind]++
      const obj=list[i] ||= add(scene,templates[item.kind].clone())
      obj.visible=true
      obj.position.set(item.lane*3.6,item.kind==='star'?1+.12*sin(t*5+item.at):0,z)
      if(item.kind==='star')obj.rotation.y=.67*sin(t*4+item.at)
      if(item.kind==='beast')obj.position.y=.085*Math.abs(sin(t*8))
    }
    for(const kind in pool)for(let j=counts[kind];j<pool[kind].length;j++)pool[kind][j].visible=false
    renderer.render(scene,camera)
  }
}
