// All distances use the player's calibrated proportions. X follows the mirrored preview.
export function measure(points){
  const seen=i=>points?.[i]?.visibility>.5
  if(![11,12,23,24].every(seen)) return null
  const avg=(i,k)=>(points[i][k]+points[i+1][k])/2
  const x=1-(avg(11,'x')+avg(23,'x'))/2
  const y=avg(11,'y'),hip=avg(23,'y')
  const span=Math.abs(points[11].x-points[12].x)
  if(x<.06||x>.94||hip-y<.075||span<.05||hip>1.02) return null
  const feet=seen(27)&&seen(28)?[points[27].y,points[28].y]:null
  const pair=i=>[i,i+1].map(k=>seen(k)?points[k]:null)
  return {x,y,hip,span,feet,shoulders:pair(11),elbows:pair(13),hands:pair(15),hips:pair(23),knees:pair(25),depth:avg(11,'z')}
}

// Pose indices follow the player's own left and right, including in the mirror preview.
export function matchesMove(id,p,base){
  if(!p||!base)return false
  const h=base.hip-base.y, w=base.span, mid=(p.shoulders[0].x+p.shoulders[1].x)/2
  const side=id.endsWith('R')?1:0, other=1-side
  const [a,b]=p.hands, hand=p.hands[side], rest=p.hands[other]
  const sign=Math.sign(p.shoulders[side].x-mid)
  const close=(point,target,dx,dy)=>point&&Math.abs(point.x-target.x)<w*dx&&Math.abs(point.y-target.y)<h*dy
  const chest=q=>q.y>p.y-h*.13&&q.y<p.y+h*.58
  const lowered=q=>q&&q.y>p.y+h*.48
  if(id.startsWith('knee')){
    const knee=p.knees[side],leg=p.knees[other]
    const lifted=knee&&leg&&knee.y<.995&&knee.y<leg.y-h*.26&&
      knee.y<p.hips[side].y+h*.62&&leg.y>p.hips[other].y+h*.44
    const singleArm=hand&&hand.y<p.y-h*.4&&lowered(rest)
    return !!(lifted||singleArm)
  }
  if(id.startsWith('lean')){
    const tilt=(p.shoulders[side].y-p.shoulders[other].y)/h
    const shift=(mid-(p.hips[0].x+p.hips[1].x)/2)*sign/w
    return tilt>.115&&shift>.105
  }
  if(!a||!b)return false
  if(id.startsWith('tap'))return !!close(hand,p.shoulders[other],.42,.24)&&lowered(rest)
  if(id.startsWith('reach'))return hand.y<p.y-h*.33&&(hand.x-mid)*sign>w*.83&&lowered(rest)
  if(id==='prayer')return chest(a)&&chest(b)&&Math.abs(a.x-b.x)<w*.36&&(a.x-b.x)*sign>-w*.16&&
    Math.abs(a.y-b.y)<h*.23&&Math.abs((a.x+b.x)/2-mid)<w*.31
  if(id==='cross')return chest(a)&&chest(b)&&(a.x-b.x)*sign<-w*.23
  if(id==='hips')return p.hands.every((q,i)=>{
    const e=p.elbows[i]
    return e&&close(q,p.hips[i],.37,.38)&&q.y<p.hips[i].y+h*.09&&
      Math.abs(q.x-mid)>w*.24&&Math.abs(e.x-mid)>Math.abs(q.x-mid)+w*.1
  })
  if(id==='flex')return p.elbows.every((e,i)=>e&&Math.abs(e.y-p.y)<h*.36&&
    Math.abs(e.x-mid)>w*.67&&p.hands[i].y<e.y-h*.28&&Math.abs(p.hands[i].x-e.x)<w*.51)
  return false
}
export class Motion {
  constructor(){this.reset()}
  reset(){
    this.base=null
    this.samples=[]
    this.high=false
    this.lane=0
    this.extended=[false,false]
  }
  calibrate(pose){
    if(!pose||Math.abs(pose.x-.5)>.13){
      this.samples=[]
      return '请居中站立，让肩膀和腰部入镜'
    }
    if(!pose.hands.every(p=>p && p.y>pose.y)){
      this.samples=[]
      return '双手自然放下，保持入镜'
    }
    if(this.samples.length && Math.abs(pose.x-this.samples[0].x)>.046) this.samples=[]
    this.samples.push(pose)
    if(this.samples.length>=16){
      this.base={...pose}
      for(const k of ['x','y','hip','span'])this.base[k]=this.samples.reduce((a,p)=>a+p[k],0)/this.samples.length
    }
    return '站稳校准　'+Math.round(100*this.samples.length/16)+'%'
  }
  detect(p){
    const b=this.base,h=b.hip-b.y
    const dx=(p.x-b.x)/Math.max(.106,Math.min(.27,b.span))
    const raised=p.hands.every(w=>w && w.y<p.y-h*.29)
    const air=p.feet&&b.feet&&p.feet.every((y,i)=>y<b.feet[i]-h*.14) && p.hip<b.hip-h*.21 && p.y<b.y-h*.15
    const down=p.hip>b.hip+h*.21 && p.y>b.y+h*.21
    const spread=p.hands.every(w=>w&&Math.abs(w.y-p.y)<h*.35) && Math.abs(p.hands[0].x-p.hands[1].x)>b.span*2
    if(Math.abs(dx)>.55)this.lane=Math.sign(dx)
    else if(Math.abs(dx)<.31)this.lane=0
    const jump=!!(raised||air)&&!this.high
    if(raised||air)this.high=true
    else if(p.hands.every(w=>!w||w.y>p.y-.07*h) && p.hip>b.hip-h*.11)this.high=false
    const strikes=[]
    p.hands.forEach((w,i)=>{
      if(!w)return
      const reach=p.depth-w.z
      const out=w.y<p.y-h*.12|| (reach>b.span*.91&&w.y<p.y+h*.55)
      if(out&&!this.extended[i]){strikes.push(i);this.extended[i]=true}
      if(w.y>p.y+h*.065 && (reach<b.span*.68||w.y>p.y+h*.55))this.extended[i]=false
    })
    return {down,jump,spread,lane:this.lane,strikes}
  }
}
