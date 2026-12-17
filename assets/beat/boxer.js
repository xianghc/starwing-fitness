import {matchesMove} from '../run/motion.js?v=4'

// Normalized to the player's calibrated shoulder width and torso height.
// A new punch needs a forward excursion from a retracted position.
export class Boxer {
  constructor(base){
    this.base=base
    this.arms=[null,null]
    this.latched=new Set()
    this.last=-Infinity
  }
  read(p,now,light){
    if(now-this.last>450){this.arms=[null,null];this.latched.clear()}
    this.last=now
    const events=new Set(), b=this.base, w=b.span, h=b.hip-b.y
    const edge=(id,on,reset=!on)=>{
      if(on&&!this.latched.has(id)){events.add(id);this.latched.add(id)}
      else if(reset)this.latched.delete(id)
    }
    const dx=(p.x-b.x)/w
    const drop=Math.min(p.hip-b.hip,p.y-b.y)/h
    edge('low',drop>.215,drop<.095)
    for(const [side,id] of [[-1,'left'],[1,'right']]){
      const tilt=matchesMove(side<0?'leanL':'leanR',p,b)
      edge(id,side*dx>.34||tilt,side*dx<.17&&!tilt)
    }
    for(const id of ['tapL','tapR','reachL','reachR','block']){
      edge(id,matchesMove(id==='block'?'cross':id,p,b))
    }
    const wide=p.hands.every(a=>a&&Math.abs(a.y-p.y)<h*.46)
      &&Math.abs(p.hands[0].x-p.hands[1].x)>w*2
    edge('spread',wide)
    const feet=p.feet&&b.feet&&p.knees.every(k=>k&&k.y<1)
    const open=wide&&(!feet||Math.abs(p.knees[0].x-p.knees[1].x)>w*.98||Math.abs(dx)>.23)
    edge('open',open)
    for(const i of [0,1]){
      const k=p.knees[i],other=p.knees[1-i]
      const lift=k&&other&&k.y<.995&&other.y-k.y>h*.22&&k.y<p.hips[i].y+h*.68
      edge(i?'kneeR':'kneeL',lift,!lift&&(!k||!other||other.y-k.y<h*.11))
      const hand=p.hands[i], shoulder=p.shoulders[i]
      if(!hand){this.arms[i]=null;continue}
      const forward=(shoulder.z-hand.z)/w
      const outside=(hand.x-shoulder.x)*(i?-1:1)/w
      const height=(hand.y-p.y)/h
      const ready=height>.55||(forward<.77&&outside<.49)
      const a=this.arms[i] ||= {min:forward,armed:ready,at:-Infinity,peak:forward}
      if(ready||forward<a.peak-.43&&outside<.49){
        a.armed=true
        a.min=Math.min(forward,.53)
        a.peak=forward
      }
      const thrust=forward>(light?.78:.93)&&forward-a.min>(light?.29:.4)
      const across=outside>(light?.68:.92)
      if(a.armed&&height>-.39&&height<.57&&(thrust||across)){
        a.armed=false;a.at=now;a.peak=forward
        events.add(i?'R':'L')
      }
    }
    if((events.has('L')||events.has('R'))&&this.arms.every(a=>a&&!a.armed&&now-a.at<205))events.add('push')
    return events
  }
}
