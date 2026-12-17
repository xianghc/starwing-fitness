import {figure} from '../run/boost.js?v=4'
import {createWeather} from '../run/weather.js'
import {actions} from './chart.js'
export const colors=['#48e9ff','#ffe262','#ff6377']
const tips={block:'cross',left:'leanL',right:'leanR'}
export function demo(id){
  if(!['L','R','push','open','spread','low'].includes(id))return figure(tips[id]||id)
  const crouch=id==='low', open=id==='open', wide=open||id==='spread'
  const y=crouch?23:0
  const arm=left=>{
    const hit=id==='push'||(left?id==='L':id==='R')
    return `<g transform="${left?'':'translate(120 0) scale(-1 1)'}">
      <path d="M51 ${76+y} L${crouch?'28 97 32':open?'32 93 18':'44 96 42'} 116" stroke="${crouch||open?'#ffcf4e':'#85edff'}"/>
      <path d="M44 ${41+y} l${wide?'-36 0':hit?'-14 8 2 -17':'-12 23 13 -8'}" stroke="${hit||wide?'#ffde5d':'#85edff'}"/>
      ${hit?'<path d="M34 38V9m-10 11L34 8l10 12" stroke="#ffdd55" stroke-width="5"/><circle cx="34" cy="38" r="10" stroke="#f5ab32" fill="#fff491"/>':''}</g>`
  }
  return `<svg class="move-demo" viewBox="0 0 120 128" fill="none" aria-hidden="true">
    <g stroke-width="9" stroke-linejoin="round" stroke-linecap="round">
    <g transform="translate(0 ${y})">
      <path d="M43 38H77L70 79H50Z" fill="#2184d2" stroke="#81eaff" stroke-width="3"/>
      <path d="M45 13L60 3L75 13V25L60 34L45 25Z" fill="#abfaff" stroke="none"/>
      <path d="M48 17L60 22L72 17L69 25L60 28L51 25Z" fill="#081d4c" stroke="none"/>
    </g>${arm(true)}${arm(false)}
    ${crouch?'<path d="M91 13v28m-9-9 9 9 9-9" stroke="#ffdc52" stroke-width="6"/>':''}
    </g></svg>`
}
const tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(1,x))
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
export function arena(canvas,sky){
  const c=canvas.getContext('2d'),weather=createWeather(sky)
  let w,h,u,x,y,r,off,gap,now=0,gloves=[-5,-5],sparks=[],shock=null
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    if(!w||!h)return
    const ratio=Math.min(1.65,devicePixelRatio,1900/Math.max(w,h))
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);c.setTransform(ratio,0,0,ratio,0,0)
    weather.resize(w,h)
    u=Math.min(w,h);x=w/2;y=h*(w>h?.548:.53)
    r=Math.min(w*.102,h*.085);gap=Math.min(w*.313,h*.454)
    off=Math.min(w*.37,h*.66)
  }
  addEventListener('resize',resize)
  resize()
  function line(points,color,size=1,close=false){
    c.beginPath()
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    if(close){c.closePath();c.fillStyle=color;c.fill()}
    else{c.lineWidth=size;c.strokeStyle=color;c.stroke()}
  }
  function circle(x,y,r,color,weight=0,a=0,b=tau){
    c.beginPath();c.arc(x,y,r,a,b)
    if(weight){c.strokeStyle=color;c.lineWidth=weight;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function lane(side,color,pulse){
    const dx=gap*side
    const glow=c.createLinearGradient(0,h*.31,0,h*.69)
    glow.addColorStop(0,color+'00');glow.addColorStop(.57,color+'35');glow.addColorStop(1,color+'00')
    line([x,h*.31,x+dx*1.65-2*r,h*.69,x+dx*1.65+2*r,h*.69],glow,1,true)
    for(const k of [-1,1])line([x,h*.31,x+dx*1.65+2*r*k,h*.69],glow,3)
    c.save();c.translate(x+dx,y)
    circle(0,0,r,'#05082073')
    circle(0,0,r,color,2.8)
    circle(0,0,r*.8,'#ffffff55',1)
    for(let j=0;j<4;j++)circle(0,0,r*(1.13+.08*pulse),color,r*.075,j*1.571+.31,j*1.571+1.26)
    c.fillStyle=color;c.font='900 '+r*.47+'px Arial';c.textAlign='center';c.textBaseline='middle'
    c.fillText(['左','中','右'][side+1],0,1)
    c.restore()
  }
  function note(n,delta,look){
    const col=colors[n.side+1]
    const a=1-clamp(delta/look), p=a*(.55+.45*a)
    const px=x+n.side*gap*p,py=h*.31+(y-h*.31)*p
    const size=r*(.25+.56*p)
    c.save()
    c.globalAlpha=clamp(a*4+.13)
    c.translate(px,py)
    if(!reduce.matches){
      const flare=c.createRadialGradient(0,0,0,0,0,size*1.52)
      flare.addColorStop(0,col);flare.addColorStop(1,col+'00')
      circle(0,0,size*1.52,flare)
    }
    const ball=c.createRadialGradient(-.22*size,-.42*size,size*.05,0,0,size)
    ball.addColorStop(0,'#ffffff');ball.addColorStop(.3,col);ball.addColorStop(.81,['#0570de','#ff8b18','#e11247'][n.side+1]);ball.addColorStop(1,col)
    circle(0,0,size,ball)
    circle(0,0,size,'#fff',1.6)
    if(delta<=n.early)circle(0,0,r*(1+Math.max(0,delta)),col,3)
    c.fillStyle='#071334';c.font='1000 '+size*.85+'px Arial';c.textAlign='center';c.textBaseline='middle'
    c.fillText(actions[n.id][0].slice(0,1),0,1)
    c.restore()
  }
  // Forearm, wrist cuff and individually plated knuckles are articulated around the wrist.
  function glove(side,accent,t){
    const punch=Math.sin(clamp((t-gloves[side<0?0:1])/.32)*Math.PI)
    const col=colors[side+1], baseX=x+side*off
    const unit=Math.min(w/625,h/540)
    const tipX=baseX+side*(gap-off)*punch,tipY=h*(.89-.28*punch)+Math.sin(t*4)*u*.005
    c.save()
    c.translate(tipX,tipY);c.scale(-side*unit,unit)
    c.rotate(.24-.22*punch)
    const poly=(v,col)=>line(v,col,1,true)
    const len=h/unit*(.21+.32*punch)
    poly([-46,22,-63,len,53,len,40,15],'#080c28')
    poly([-36,33,-49,len,-28,len,-12,25],accent)
    poly([-47,16,-45,51,32,55,44,18],'#39587d')
    poly([-45,21,-43,39,28,44,39,26],col)
    c.rotate(-.16+.16*punch)
    poly([-70,-15,-57,-64,-24,-80,37,-68,54,-39,69,-14,58,13,34,34,-38,26],'#071028')
    poly([-63,-11,-49,-51,-10,-60,42,-47,38,-5,18,24,-38,17],'#1a3c6b')
    for(let j=0;j<4;j++){
      const X=-53+j*24, Y=-66+Math.abs(j-1.35)*7
      poly([X,Y+5,X+6,Y-6,X+22,Y-5,X+25,Y+23,X+17,Y+30,X,Y+21],'#476795')
      poly([X,Y+1,X+6,Y-7,X+20,Y-6,X+23,Y+11,X+4,Y+13],col)
      line([X+4,Y,X+8,Y-5,X+19,Y-4],'#ffffff',3)
    }
    poly([-53,-26,-18,-37,33,-30,26,4,-7,18,-43,4],accent)
    poly([-43,-19,-11,-30,27,-23,-8,-10],'#fff9')
    poly([32,-12,46,-46,59,-39,62,-13,46,10,26,13],col)
    poly([-27,-14,12,-17,-6,3],'#0e163e')
    line([-27,-14,-7,-7,11,-17],col,4)
    c.restore()
  }
  function hit(result){
    const {side,power,defeated}=result
    if(side<=0)gloves[0]=now
    if(side>=0)gloves[1]=now
    shock={x:x+side*gap,t:now,color:colors[side+1],big:power||defeated||result.broken}
    if(reduce.matches)return
    for(let i=0;i<(shock.big?55:18);i++){
      const angle=Math.random()*tau, speed=u*(Math.random()*.48+.22)
      sparks.push({x:shock.x,t:now,dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed,color:i%3?shock.color:'#ffffff'})
    }
  }
  function draw(time,view,g,accent){
    now=time
    const p=g?.phase,live=view==='play'&&p&&!p.rest
    weather.draw(time,view==='home'?'home':live?'boss':'',p?.world||'lava',accent)
    c.clearRect(0,0,w,h)
    if(!live){shock=null;sparks=[];gloves=[-5,-5];return}
    const pulse=1-(g.t/p.beat)%1
    const center=g.current?.side===0
    const n=g.current
    if(n?.burst){
      const size=u*.126,cy=h*.30
      c.save();c.translate(x,cy)
      const outline=[]
      for(let j=0;j<6;j++)outline.push(size*Math.sin(tau*j/6),size*Math.cos(tau*j/6))
      line(outline,'#1d92ff70',1,true)
      line([...outline,...outline.slice(0,2)],'#8efbff',2)
      for(let j=0;j<4;j++)circle((j-1.5)*size*.35,0,size*.115,j<(n.burst===1?0:g.shield)?'#ffed74':'#081848')
      c.restore()
    }
    if(n&&n.t-g.t<1.15){
      const f=clamp(1-(n.t-g.t)/1.15)
      c.save()
      if(n.id==='low'){
        const top=h*(.31+f*.13)
        c.shadowBlur=10;c.shadowColor='#ff3865'
        line([0,top,w,top],'#ff2157',u*.023)
        line([0,top,w,top],'#fff2b7',u*.006)
      }else if(n.id==='left'||n.id==='right'){
        const pos=x-n.side*(w*.55-f*w*.38)
        for(const k of [1,2,3]){
          const dx=pos+n.side*k*r*.58
          line([dx,h*.34,dx+n.side*r*.52,h*.45,dx,h*.56],'#ffbb74aa',r*.18)
        }
      }else if(n.id.startsWith('knee')){
        c.beginPath();c.ellipse(x+gap*n.side,y+r,r*(2-f),r*.32,0,0,tau)
        c.strokeStyle='#ffef83';c.lineWidth=3;c.stroke()
      }
      c.restore()
    }
    for(const side of [-1,1])lane(side,colors[side+1],pulse)
    if(center)lane(0,colors[1],pulse)
    const look=1.72
    for(let i=Math.min(g.cursor+4,p.notes.length-1);i>=g.cursor;i--){
      const n=p.notes[i],delta=n.t-g.t
      if(delta<=look)note(n,delta,look)
    }
    if(shock){
      const f=(time-shock.t)/.45
      if(f>=1)shock=null
      else{
        c.globalAlpha=1-f
        circle(shock.x,y,r*(.8+f*(shock.big?4:1.36)),shock.color,6*(1-f))
        line([shock.x,y,x,h*.29],'#ffffffaa',6*(1-f))
        c.globalAlpha=1
      }
    }
    sparks=sparks.filter(s=>{
      const age=time-s.t
      if(age>.44)return false
      const px=s.x+s.dx*age,py=y+s.dy*age+u*.38*age*age
      line([px,py,px+s.dx*.048,py+s.dy*.048],s.color,3*(1-age/.44))
      return true
    })
    for(const side of [-1,1])glove(side,accent,time)
  }
  return {draw,hit}
}
