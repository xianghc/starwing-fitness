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
  return {x,y,hip,span,feet,hands:[15,16].map(i=>seen(i)?points[i]:null),depth:avg(11,'z')}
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
