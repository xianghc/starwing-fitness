// Each phase has a fixed duration. Note times are integer beats in its music loop.
export const actions={
  L:['左拳','左手向前伸出，再收回',-1],
  R:['右拳','右手向前伸出，再收回',1],
  push:['双手前推','双手同时向前推，再收回',0],
  low:['下蹲','屈膝下沉，再站直',0],
  left:['向左闪','向左侧移或侧倾，再回中',-1],
  right:['向右闪','向右侧移或侧倾，再回中',1],
  kneeL:['左提膝','左膝抬起再放下',-1],
  kneeR:['右提膝','右膝抬起再放下',1],
  open:['开合步','侧迈一步，张开双臂，再并拢',0],
  block:['交叉防御','双手在胸前交叉，再打开',0],
  reachL:['左斜伸','左臂向斜上方伸展，再放下',-1],
  reachR:['右斜伸','右臂向斜上方伸展，再放下',1],
  spread:['展臂','双臂向两侧平举，再放下',0],
  tapL:['左手碰肩','左手碰右肩，右手放下',-1],
  tapR:['右手碰肩','右手碰左肩，左手放下',1]
}
export const modes=['儿童','日常','进阶']
export const stages=[
  ['热身星球','踏步热身','ice','stars',120,'kneeL kneeR kneeL kneeR spread tapL tapR reachL reachR'],
  ['熔岩星','熔晶兽','lava','run',130,'L R L R left right L R push L R block'],
  ['冰封星','冰霜巨猿','ice','pulse',120,'kneeL kneeR low L R open kneeL kneeR push left right low'],
  ['能量补给','休息一下','ice',null,0,''],
  ['雷暴星','雷暴试炼','mirage','drive',132,'L R push block left right open kneeL kneeR L R low'],
  ['终极对决','幻羽凰','mirage','boss',144,'L R L R push low L R block left right open kneeL kneeR push'],
  ['放松星球','舒展放松','ice','stars',120,'reachL reachR spread tapL tapR left right']
]
const durations={
  1:[8,12,10,4,9,10,7],
  3:[18,36,36,9,36,27,18],
  5:[30,60,60,15,60,45,30],
  10:[60,120,120,30,120,90,60]
}
export function makePlan({minutes,mode,light}){
  let start=0
  return stages.map(([name,enemy,world,song,bpm,pattern],i)=>{
    const duration=durations[minutes][i], rest=i===3, fight=[1,2,4,5].includes(i)
    const notes=[], seq=pattern.split(' ')
    const beat=60/bpm
    if(!rest){
      let n=0, pos=Math.ceil(1.65/beat)
      while(pos*beat<duration-.54){
        const raw=seq[n%seq.length]
        const id=light ? ({kneeL:'reachL',kneeR:'reachR',low:'block',open:'spread'}[raw]||raw) : raw
        const jab=id==='L'||id==='R'
        const burst=jab&&i===5&&n%seq.length<4?n%seq.length+1:0
        const gap=!fight?(mode===0?4:3):jab?(mode===0?3:mode===2&&seq[(n+1)%seq.length].length===1?1:2):mode===0?4:3
        notes.push({id,t:pos*beat,burst,side:actions[id][2]})
        pos+=gap
        n++
      }
      for(const [j,note] of notes.entries()){
        const window=[.62,.46,.34][mode]
        note.early=Math.min(window,j?(note.t-notes[j-1].t)*.5:window)
        note.late=Math.min(window,j+1<notes.length?(notes[j+1].t-note.t)*.5:duration-note.t)
      }
    }
    const goal=fight?Math.max(1,Math.ceil(notes.length*[.48,.63,.76][mode])):0
    const phase={name,enemy,world,song,bpm,beat,duration,start,notes,rest,fight,goal,i}
    start+=duration
    return phase
  })
}

export class Session{
  constructor(settings){
    this.plan=makePlan(settings)
    this.length=settings.minutes*60
    this.total=this.plan.reduce((a,p)=>a+p.notes.length,0)
    this.score=this.hits=this.perfect=this.best=this.combo=this.active=this.wins=this.supers=0
    this.byMove={}
    this.index=-1
    this.next()
  }
  next(){
    this.phase=this.plan[++this.index]
    this.t=this.cursor=this.damage=this.combo=this.shield=0
    this.lastActive=0
    return this.phase
  }
  get current(){return this.phase.notes[this.cursor]}
  advance(dt){
    this.t+=dt
    let missed=false
    while(this.current&&this.t>this.current.t+this.current.late){
      if(this.current.burst)this.shield=0
      this.cursor++
      this.combo=0
      missed=true
    }
    return missed
  }
  hit(id){
    const note=this.current
    if(!note||id!==note.id)return
    const error=this.t-note.t
    if(error < -note.early || error > note.late||this.t-this.lastActive<.13)return
    const perfect=Math.abs(error)<=.16
    const power=++this.combo%8===0
    if(note.burst===1)this.shield=0
    if(note.burst)this.shield++
    const broken=note.burst===4&&this.shield===4
    const points=(perfect?120:80)+Math.min(this.combo-1,20)*4+(power?240:0)+(broken?160:0)
    this.best=Math.max(this.best,this.combo)
    this.score+=points
    this.hits++
    if(perfect)this.perfect++
    if(power)this.supers++
    // Count only the time near a successful action; never credit idle time between attempts.
    this.active+=Math.min(1.5,this.t-this.lastActive)
    this.lastActive=this.t
    this.byMove[id]=(this.byMove[id]||0)+1
    const before=this.damage
    this.damage+=(power?3:1)+(broken?2:0)
    const defeated=before<this.phase.goal&&this.damage>=this.phase.goal
    if(defeated){this.wins++;this.phase.cleared=true}
    this.cursor++
    return {perfect,power,points,defeated,broken,side:note.side}
  }
}
