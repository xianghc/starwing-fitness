export const heroes=[
  ['storm','赤雷','80% 13%','#ff513e',0],
  ['hero','曜翼','80% 13%','#ffd13e',30],
  ['wolf','霜狼','83% 9%','#4edaff',100],
  ['jade','翠翎','98% 15%','#24ec99',220]
]
export const skins=[['原装',null,0],['紫电','#bc7bff',15],['极光','#59fce6',70],['烈阳','#ffdc44',160]]
export const dayKey=(date=new Date())=>[date.getFullYear(),date.getMonth()+1,date.getDate()].join('-')
export function read(){
  const defaults={hero:0,skin:0,days:{},log:[],total:0,trophies:{},bonus:false}
  try{return {...defaults,...JSON.parse(localStorage.getItem('starwing-beat-v1'))}}
  catch{return defaults}
}
export function save(data){
  try{localStorage.setItem('starwing-beat-v1',JSON.stringify(data));return true}catch{return false}
}
export function streak(data,today=new Date()){
  let n=0
  const date=new Date(today)
  if(!data.days[dayKey(date)])date.setDate(date.getDate()-1)
  while(data.days[dayKey(date)]){n++;date.setDate(date.getDate()-1)}
  return n
}
export function stats(g,settings,camera,player){
  return {date:dayKey(),minutes:settings.minutes,mode:settings.mode,camera,player,light:settings.light,
    score:g.score,perfect:g.perfect,best:g.best,hits:g.hits,total:g.total,active:Math.round(g.active),
    wins:g.wins,supers:g.supers,byMove:g.byMove,trophies:g.plan.filter(p=>p.cleared).map(p=>p.enemy)}
}
export function record(data,result){
  const rewards=[]
  data.log.unshift(result)
  data.log.length=Math.min(data.log.length,30)
  if(!result.camera||!result.hits)return rewards
  const before=data.total,today=data.days[result.date]||0
  data.total+=result.hits
  data.days[result.date]=today+result.hits
  for(const [key,name,,,goal] of heroes)if(goal>before&&goal<=data.total)rewards.push(name+'英雄')
  for(const [name,,goal] of skins)if(goal>before&&goal<=data.total)rewards.push(name+'拳套')
  for(const name of result.trophies){
    if(!data.trophies[name])rewards.push(name+'徽章')
    data.trophies[name]=(data.trophies[name]||0)+1
  }
  if(today<30&&data.days[result.date]>=30){
    rewards.push('每日任务完成')
    if(!data.bonus){data.bonus=true;rewards.push('极夜星背景')}
  }
  return rewards
}
