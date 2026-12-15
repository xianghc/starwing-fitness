// This layer sits behind the 3D track and is capped independently of the game clock.
const {PI,sin,cos}=Math
const tau=PI*2
const frac=x=>x-Math.floor(x)
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)')

function flareTexture(color){
  const tile=document.createElement('canvas')
  tile.width=tile.height=96
  const ctx=tile.getContext('2d')
  const paint=ctx.createRadialGradient(48,48,0,48,48,48)
  paint.addColorStop(0,'#ffffff')
  paint.addColorStop(.13,color+'de')
  paint.addColorStop(.45,color+'54')
  paint.addColorStop(1,color+'00')
  ctx.fillStyle=paint;ctx.fillRect(0,0,96,96)
  return tile
}

export function createWeather(canvas){
  const c=canvas.getContext('2d')
  let w,h,unit,frameKey=''
  const textures=new Map()
  function glow(x,y,r,color,strength=1){
    if(!textures.has(color))textures.set(color,flareTexture(color))
    c.globalAlpha=strength
    c.drawImage(textures.get(color),x-r,y-r,2*r,2*r)
    c.globalAlpha=1
  }
  function resize(width,height){
    w=width;h=height;unit=Math.min(w,h)
    const ratio=Math.min(1.3,devicePixelRatio,1440/Math.max(w,h))
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
    c.setTransform(ratio,0,0,ratio,0,0)
    frameKey=''
  }
  function stars(t,color){
    for(let i=0;i<48;i++){
      const drift=frac(.382*i+t*(.028+.006*(i%5)))
      const x=frac(i*.748-.062*drift)*w
      const y=(1-drift)*h
      const intensity=(.5+.5*sin(i*13.2+t*2.5))*sin(PI*drift)
      glow(x,y,unit*(.003+.011*intensity),i%3?color:'#ddfaff',intensity*.84)
    }
    // Short streaks high in the sky, clear of the text.
    for(let i=0;i<3;i++){
      const phase=frac(t*.21+i/3)*4
      if(phase>1)continue
      const x=w*(.4+i*.225-.34*phase),y=h*(.04+.196*phase)
      const fill=c.createLinearGradient(x,y,x+.1*w,y-.058*h)
      fill.addColorStop(0,color);fill.addColorStop(1,color+'00')
      c.strokeStyle=fill;c.lineWidth=1.6;c.globalAlpha=sin(phase*PI)
      c.beginPath();c.moveTo(x,y);c.lineTo(x+.1*w,y-.058*h);c.stroke()
      glow(x,y,unit*.019,color,sin(phase*PI))
    }
  }
  function lava(t,boss){
    // Glowing molten fountains follow parabolic arcs under gravity.
    for(let group=0;group<6;group++){
      const west=group%2
      const baseX=(west?.09:.91)+(west?1:-1)*.057*(group%3)
      const baseY=(boss?.8:.56)+(group%3)*.09
      const clock=t*.54+group*.418
      glow(w*baseX,h*baseY,.129*unit,'#ff6209',.41+.24*cos(clock*tau))
      for(let j=0;j<13;j++){
        const k=group*13+j
        const u=frac(clock+j*.053)
        const x=w*baseX+(u-.06)*unit*.235*sin(k*24.57)
        const lift=(.135+.15*frac(k*.38))*unit
        const y=h*baseY-4*lift*u*(1-u)
        const size=unit*(.004+.004*(j%3))
        c.globalAlpha=sin(PI*u)
        c.strokeStyle=j%2?'#ffb323':'#ff6520';c.lineWidth=size*.48
        c.beginPath();c.moveTo(x,y);c.lineTo(x-unit*.006*sin(k*24.57),y+.055*lift*(1-2*u));c.stroke()
        glow(x,y,size*1.86,'#ff710b',sin(PI*u))
      }
    }
    for(let i=0;i<58;i++){
      const f=frac(t*(.09+.012*(i%7))+i*.57)
      const x=(frac(i*.641)+.022*sin(i+t*2+f*7))*w
      glow(x,h*(.93-.9*f),unit*(.005+.009*frac(i*.28)),'#ff7822',sin(f*PI))
    }
  }
  function blizzard(t){
    // Two flowing curtains of aurora with different periods and amplitudes.
    for(let j=0;j<2;j++){
      const grad=c.createLinearGradient(0,0,0,h*.25)
      const color=j?'#58ffab':'#45cbff'
      grad.addColorStop(0,color+'00');grad.addColorStop(.55,color+'65');grad.addColorStop(1,color+'00')
      c.fillStyle=grad
      c.beginPath();c.moveTo(0,0)
      for(let i=0;i<=90;i++){
        const x=i/90,y=.132+.046*sin(17*x+t*1.28+j)+.036*sin(8*x-.86*t+j*2)+.021*cos(27*x-t*1.77)
        c.lineTo(x*w,y*h)
      }
      c.lineTo(w,0);c.closePath();c.fill()
    }
    for(let i=0;i<132;i++){
      const depth=frac(i*.417)
      const fall=frac(t*(.1+.27*depth)+i*.712)
      const x=w*frac(i*.618+t*.052+.034*sin(t*1.67+i)+.014*cos(fall*7))
      const y=fall*h
      const r=(.0016+.0046*depth**3)*unit
      c.globalAlpha=.3+.68*depth
      c.fillStyle='#efffff'
      c.beginPath();c.arc(x,y,r,0,tau);c.fill()
      if(depth>.84)glow(x,y,r*3.2,'#96faff',.72)
    }
    c.globalAlpha=1
  }
  function mirage(t,boss){
    for(const side of [-1,1]){
      const x=w*(.5+side*.36),y=h*(boss?.62:.48)+unit*.04*sin(t*1.6+side)
      c.save()
      c.translate(x,y);c.rotate(.29*side)
      const r=unit*.128
      for(let j=0;j<3;j++){
        c.rotate(.58*sin(t+j))
        c.strokeStyle=['#ffee7cb5','#cc9affcf','#71fbffb0'][j];c.lineWidth=1.5
        const phase=side*t*(1+j*.32)+2*j
        c.beginPath();c.ellipse(0,0,r,r*.42,0,phase,phase+5.7);c.stroke()
        glow(r*cos(phase),r*.42*sin(phase),unit*.036,'#ffb333')
      }
      glow(0,0,r*.96,'#ab37ff',.8)
      c.restore()
    }
    for(let i=0;i<55;i++){
      const u=frac(t*(.074+.035*(i%4))+i*.331)
      const x=w*(frac(i*.6259)+.04*sin(7*u+i)),y=h*(1-u)
      const r=unit*(.006+.012*frac(i*.693))
      c.save()
      c.translate(x,y);c.rotate(t*2+i)
      c.fillStyle=i%4?'#ffe192':'#72f5ff'
      c.globalAlpha=sin(u*PI)*.88
      const edge=r*.46*cos(i+t*3)
      c.beginPath();c.moveTo(0,-r);c.lineTo(edge,0);c.lineTo(0,r);c.lineTo(-edge,0);c.fill()
      c.restore()
    }
  }
  function draw(t,state,planet,accent){
    const key=[state,planet,accent,lowMotion.matches?0:Math.floor(t*30)].join('/')
    if(key===frameKey)return
    frameKey=key
    c.clearRect(0,0,w,h)
    if(lowMotion.matches)return
    c.save()
    c.globalCompositeOperation='lighter'
    if(state==='home')stars(t,accent)
    if(state==='boss'||state==='run'){
      const boss=state==='boss'
      if(planet==='lava')lava(t,boss)
      if(planet==='ice')blizzard(t)
      if(planet==='mirage')mirage(t,boss)
      const beat=(1+.5*sin(t*4))
      glow(w*.5,h*(boss?.55:.344),unit*(boss?.168:.095)*beat,planet==='mirage'?'#20ccff':'#ff9320',.54)
    }
    c.restore()
  }
  return {resize,draw}
}
