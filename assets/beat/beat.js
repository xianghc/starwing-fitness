import {Motion,measure} from '../run/motion.js?v=4'
import {Session,actions,modes} from './chart.js'
import {arena,demo,colors} from './arena.js'
import {Boxer} from './boxer.js'
import {read,save,heroes,skins,dayKey,streak,record,stats} from './record.js'

const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
const text=(el,value)=>{if(el.textContent!==String(value))el.textContent=value}
const time=s=>Math.floor(Math.max(0,s)/60).toString().padStart(2,'0')+':'+(Math.floor(Math.max(0,s))%60).toString().padStart(2,'0')
const audio=window.SportsAudio,modal=$('dialog'),video=$('video'),motion=new Motion()
const render=arena($('#board'),$('#sky'))
const data=read(),settings={mode:1,minutes:10,light:false,family:false}
let view='home',g,camera=false,session=0,detector,boxer,controller,cam
let player=1,first,previous=0,lastSeen=0,lastFrame=0,lastVideo=-1
let countdown=0,shown='',flashUntil=0,accent,closeAction,usedFallback=false
let phaseStart=0,frameTime=0
const percent=r=>Math.round(100*r.hits/r.total)+'%'
const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on))

function setView(name){
  view=document.body.dataset.view=name
  const busy=['calibrate','count','play','lost'].includes(view)
  $('#pause').hidden=$('#hud').hidden=!busy
  $('aside').hidden=!camera||!cam||!busy
  $('#fight').hidden=view!=='play'||g.phase.rest
  $('#manualPad').hidden=camera
  $('#message').hidden=!['count','calibrate','lost'].includes(view)&&!(view==='play'&&g.phase.rest)
  if(view!=='play')audio.music(null)
  previous=performance.now()
}
function message(title,body){
  text($('#message h2'),title)
  text($('#message p'),body)
}
function popup(title,body,buttons,onClose){
  closeAction=onClose||buttons[buttons.length-1][1]
  text($('dialog h2'),title)
  $('article').innerHTML=body
  const footer=$('footer')
  footer.replaceChildren()
  for(const [label,fn] of buttons){
    const b=document.createElement('button')
    if(!footer.children.length)b.className='primary'
    b.textContent=label
    b.onclick=()=>{modal.close();fn()}
    footer.append(b)
  }
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
modal.oncancel=e=>{e.preventDefault();modal.close();closeAction?.()}
function equip(){
  const [id,name,crop,color]=heroes[data.hero]
  accent=skins[data.skin][1]||color
  const style=document.body.style
  style.setProperty('--hero','url(../run/'+id+'.webp)')
  style.setProperty('--crop',crop)
  style.setProperty('--accent',accent)
  text($('#locker b'),name+' · '+skins[data.skin][0])
  text($('#locker small'),'今日动作 '+(data.days[dayKey()]||0)+' / 30')
}
function choices(){
  for(const [selector,values,key] of [['#mode',[0,1,2],'mode'],['#duration',[1,3,5,10],'minutes']]){
    $$(selector+' button').forEach((b,i)=>{
      pressed(b,settings[key]===values[i])
      b.onclick=()=>{
        settings[key]=values[i]
        if(key==='mode')settings.light=i===0
        choices();audio.cue('select',i)
      }
    })
  }
  for(const key of ['light','family']){
    const b=$('#'+key)
    pressed(b,settings[key])
    b.onclick=()=>{settings[key]=!settings[key];choices();audio.cue('select')}
  }
  text($('#subtitle'),settings.family?'每人 '+settings.minutes+' 分钟 · 轮流挑战同一组动作':
    settings.light?'轻节奏 · 提膝与下蹲换成上肢动作':['宽松节拍 · 跟随图示慢慢做','跟着鼓点出拳，击破星球守卫','密集节拍 · 左右交替连击'][settings.mode])
}
const close=()=>{}
$('#guide').onclick=()=>popup('跟着节拍动起来',
  '<p><strong>体感准备</strong>　固定手机，留出手脚活动空间，正对镜头并放下双手。尽量让膝盖入镜，动作幅度以舒适为准。画面只在本机处理。</p>'+
    '<p><strong>看球入圈</strong>　蓝色用左侧，红色用右侧，黄色按中间图示。球进入光圈时完成动作。出拳后收回，侧闪后回中，连续命中 8 次自动释放必杀技。终极对决时左右交替连续命中 4 拳可破盾。</p>'+
  '<p><strong>触屏试玩</strong>　点击对应区域，键盘用 A、空格、D。试玩不累计体感任务。双人轮流时，两位玩家使用相同设置。</p>'+
  '<p><strong>训练计划</strong>　踏步热身 → 熔岩星 → 冰封星 → 补水休息 → 雷暴星 → 终极对决 → 舒展放松。可随时暂停。</p>'+
  '<div class="grid">'+Object.entries(actions).map(([id,a])=>'<div>'+demo(id)+a[0]+'</div>').join('')+'</div>',
  [['知道了',close]])
function locker(){
  const item=(key,i,name,goal,icon='')=>'<button data-'+key+'="'+i+'" aria-pressed="'+(data[key]===i)+'" '+(data.total<goal?'disabled':'')+'>'+icon+name+'<small>'+(data.total<goal?goal+' 次解锁':data[key]===i?'使用中':'已解锁')+'</small></button>'
  popup('英雄装备','<strong>累计体感动作 '+data.total+' 次</strong> · 连续 '+streak(data)+' 天'+
    '<div class="grid suits">'+heroes.map(([id,name,crop,hue,goal],i)=>item('hero',i,name,goal,'<i style="--hue:'+hue+';background:url(../run/'+id+'.webp) '+crop+'/440% auto"></i>')).join('')+'</div>'+
    '拳套涂装<div class="grid suits">'+skins.map(([name,hue,goal],i)=>item('skin',i,name,goal,'<em style="background:'+(hue||heroes[data.hero][3])+'"></em>')).join('')+'</div>'+
    '<div class="row">极夜星 · 热身与放松 '+(data.bonus?'<button id="night">'+(data.night?'已启用':'启用')+'</button>':'每日完成 30 次解锁')+'</div>'+
    '<strong>守卫徽章</strong><div class="grid suits">'+['熔晶兽','冰霜巨猿','雷暴试炼','幻羽凰'].map((n,i)=>'<div><i style="--hue:#6ff;background:url(../run/'+['lava','ice','mirage','mirage'][i]+'.webp) center 12%/220%;'+(data.trophies[n]?'':'filter:grayscale(1);opacity:.48')+'"></i>'+n+' × '+(data.trophies[n]||0)+'</div>').join('')+'</div>',
    [['返回',close]])
  for(const key of ['hero','skin'])for(const b of $$('[data-'+key+']')){
    b.onclick=()=>{data[key]=Number(b.dataset[key]);save(data);equip();audio.cue('equip');locker()}
  }
  if($('#night'))$('#night').onclick=()=>{data.night=!data.night;save(data);locker()}
}
$('#locker').onclick=locker
const label=r=>(r.camera?'体感':'试玩')+' · '+modes[r.mode]+' '+(r.partial?time(r.seconds):r.minutes+' 分钟')+(r.light?' · 低冲击':'')
function report(r){
  const rows=[['总得分',r.score],['完成率',percent(r)],['动作数',r.hits+'/'+r.total],['完美节拍',r.perfect],['最高连击',r.best],[r.camera?'有效动作时间':'命中时间',time(r.active)]]
  return label(r)+'<div class="grid">'+rows.map(([name,value])=>'<div><b>'+value+'</b>'+name+'</div>').join('')+'</div>'+
    '击败守卫 '+r.wins+' / 4　·　必杀技 '+r.supers+' 次<br>'+
    '<small>有效时间按命中间隔估算，每次最多计 1.5 秒。</small>'+
    (r.hits?'<details><summary>查看动作分布</summary>'+Object.entries(r.byMove).map(([id,n])=>actions[id][0]+' × '+n).join('　')+'</details>':'')
}
function logs(){
  popup('训练战绩','连续体感 '+streak(data)+' 天 · 今日 '+(data.days[dayKey()]||0)+' 次<br>每天完成 30 个体感动作解锁极夜星'+
    (data.log.length?data.log.map((r,i)=>'<div class="row"><span>'+r.date+'　'+label(r)+'<br>玩家 '+r.player+' · '+r.score+' 分　'+percent(r)+'</span><button data-log="'+i+'">详情</button></div>').join(''):'<p>完成训练后，这里会保留最近 30 局记录。</p>'),[['返回',close]])
  for(const b of $$('[data-log]'))b.onclick=()=>popup('本局详情',report(data.log[b.dataset.log]),[['返回战绩',logs]])
}
$('#logs').onclick=logs

function release(){
  session++
  controller?.abort()
  cam?.getTracks().forEach(track=>track.stop())
  cam=null
  video.srcObject=null
  $('aside').hidden=true
}
function home(){
  release()
  modal.close()
  first=null
  g=null
  camera=false
  audio.quiet()
  setView('home')
  equip()
}
function error(message){
  release()
  setView('error')
  popup('体感暂不可用','',[['重新连接',connect],['改用触屏重新开始',()=>start(false)],['返回首页',home]])
  text($('article'),message)
}
async function connect(){
  release()
  audio.unlock()
  if(!navigator.mediaDevices?.getUserMedia)return error('请通过 HTTPS 使用支持摄像头的浏览器。')
  const token=session
  controller=new AbortController()
  setView('loading')
  popup('准备摄像头','请允许摄像头访问。画面仅在本机处理，固定好手机，双手自然放下。',[['先用触屏试玩',()=>start(false)],['取消',home]])
  let modelPhase=false
  try{
    const input=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:800},height:{ideal:600}},audio:false})
    if(token!==session){input.getTracks().forEach(t=>t.stop());return}
    cam=input
    input.getVideoTracks()[0].onended=()=>{if(token===session)error('摄像头已断开，请重新连接。')}
    video.srcObject=input
    await video.play()
    if(token!==session)return
    if(!detector){
      modelPhase=true
      text($('dialog h2'),'准备体感模式')
      const model=await window.PoseLoader.load($('article'),controller.signal)
      if(token!==session){model.close();return}
      detector=model
    }
    motion.reset()
    lastVideo=-1;lastSeen=lastFrame=0
    modal.close()
    setView('calibrate')
    message('准备','正对镜头，双手放下，让肩膀、腰和膝盖入镜')
    text($('aside span'),'请居中站稳')
  }catch(e){
    if(token===session)error(modelPhase?e.message:e.name==='NotAllowedError'?'请在浏览器中允许摄像头访问。':'无法启动摄像头，请检查连接或关闭占用摄像头的应用。')
  }
}
function start(useCam,next=false){
  release()
  modal.close()
  player=next?2:1
  if(!next)first=null
  camera=useCam
  audio.unlock();audio.quiet()
  usedFallback=false
  g=new Session(settings)
  $('#timeline').innerHTML=g.plan.map(p=>'<i style="flex:'+p.duration+'"></i>').join('')
  setupPhase()
  if(camera)connect()
  else count()
}
$('#start').onclick=()=>start(true)
$('#manual').onclick=()=>start(false)
function count(){
  countdown=3
  setView('count')
  message('3',startLine())
  audio.cue('tick')
}
function startLine(){
  return (settings.family?'玩家 '+player+' · ':'')+(usedFallback?'膝盖未入镜，使用上肢动作':camera?'跟图做动作，光球入圈时命中':'球入圈时，点左 / 中 / 右区')
}
function play(){
  setView('play')
  phaseStart=performance.now()/1000-g.t
  audio.music(g.phase.song,()=>performance.now()/1000-phaseStart)
  shown=''
}
function pause(){
  if(view==='loading'){home();return}
  if(!['calibrate','play','count','lost'].includes(view))return
  release()
  setView('pause')
  audio.quiet()
  popup('训练暂停',g.phase.name+'　·　'+g.score+' 分　·　剩余 '+time(Math.ceil(g.length-g.phase.start-g.t)),
    [['继续训练',resume],['结束并查看报告',()=>finish(true)],['返回首页',home]],resume)
}
function resume(){
  audio.unlock()
  if(camera)connect()
  else count()
}
$('#pause').onclick=pause
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();audio.quiet()}})
addEventListener('pagehide',home)
function finish(partial=false){
  release()
  setView('finish')
  const r=stats(g,settings,camera,player)
  if(partial){
    r.total=g.plan.slice(0,g.index).reduce((n,p)=>n+p.notes.length,0)+g.cursor
    r.total=Math.max(1,r.total)
    r.seconds=Math.floor(g.phase.start+g.t)
    r.partial=true
  }
  const rewards=record(data,r)
  const saved=save(data)
  audio.cue('win')
  let title=partial?'本次训练':'训练完成', compare=''
  let buttons=[['再来一局',()=>start(camera)],['返回首页',home]]
  if(settings.family&&!partial){
    if(player===1){
      first=r;title='玩家 1 完成'
      buttons=[['换玩家 2 开始',()=>start(camera,true)],['返回首页',home]]
    }else{
      title=first.score===r.score?'双方平局':(first.score>r.score?'玩家 1':'玩家 2')+' 获胜'
      compare='<div class="row">玩家 1　'+first.score+' 分 <strong>VS</strong> 玩家 2　'+r.score+' 分</div>玩家 2 · '
    }
  }
  popup(title,compare+report(r)+(rewards.length?'<p><strong>'+rewards.join(' · ')+'</strong></p>':'')+
    (saved?'':'<p>浏览器未允许保存记录。</p>'),buttons)
}

function setupPhase(){
  const p=g.phase
  const night=data.bonus&&data.night&&!p.fight&&!p.rest
  $('#art').classList.toggle('night',!!night)
  document.body.style.setProperty('--world','url(../run/'+p.world+'.webp)')
  text($('#enemy'),(night?'极夜星':p.name)+' · '+p.enemy)
  shown=''
  flashUntil=0
  text($('#flash'),'')
  text($('#chain'),'')
  paint()
}
function flash(s,color,period=.52){
  flashUntil=performance.now()+period*1000
  text($('#flash'),s)
  $('#flash').style.color=color
}
function paint(){
  const p=g.phase,elapsed=p.start+g.t
  text($('#clock'),time(Math.ceil(g.length-elapsed)))
  text($('#points b'),g.score)
  const left=Math.max(0,p.goal-g.damage)
  text($('#hp'),p.fight?(left?left+' / '+p.goal:'已击破'):time(Math.ceil(p.duration-g.t)))
  $('.bar i').style.transform='scaleX('+(p.fight?left/p.goal:Math.max(0,1-g.t/p.duration))+')'
  text($('#chain'),g.combo>1?g.combo+' 连击':'')
  if(performance.now()>flashUntil)text($('#flash'),'')
  const bars=$('#timeline').children
  for(const s of g.plan)bars[s.i].style.setProperty('--done',Math.max(0,Math.min(100,100*(elapsed-s.start)/s.duration))+'%')
  if(p.rest){
    message('补给 '+Math.ceil(p.duration-g.t),'休息一下，适量补水 · 下一站雷暴星')
    return
  }
  const n=g.current
  $('#call').classList.toggle('onbeat',!!n&&g.t>=n.t-n.early)
  if(shown===n)return
  shown=n
  $('#call').hidden=!n
  if(!n){text($('#next'),'');return}
  const [label,hint]=actions[n.id]
  document.body.style.setProperty('--tone',colors[n.side+1])
  text($('#call b'),n.burst?'破盾 '+n.burst+'/4 · '+label:label)
  text($('#call p'),camera?hint:('点'+['左','中','右'][n.side+1]+'区 · '+['A','空格','D'][n.side+1]))
  $('#glyph').innerHTML=demo(n.id)
  text($('#next'),p.notes[g.cursor+1]?'下一拍　'+actions[p.notes[g.cursor+1].id][0]:'本段最后一拍')
  for(const b of $$('#manualPad button'))b.classList.toggle('lit',Number(b.dataset.side)===n.side)
}
function attempt(id){
  if(view!=='play'||!g.current)return
  const n=g.current
  const result=g.hit(id)
  if(!result){
    if(!camera||n.id===id)flash(n.id!==id?'换个方向':'稍早了','#fff',.26)
    return
  }
  const {defeated,perfect,power,points,broken}=result
  flash((broken?'破盾成功':defeated?'击破守卫':power?'星翼必杀':perfect?'完美':'命中')+' +'+points,perfect||power?'#ffe86b':'#9effff')
  render.hit(result)
  audio.cue(defeated?'win':power||broken?'shield':n.id==='L'||n.id==='R'||n.id==='push'?'hit':'perfect',Math.min(18,g.combo))
  paint()
}
function manual(side){
  if(view!=='play'||camera||!g.current)return
  attempt(g.current.side===side?g.current.id:'wrong')
}
for(const b of $$('#manualPad button'))b.onpointerdown=()=>manual(Number(b.dataset.side))
$('main').addEventListener('pointerdown',e=>{
  if(e.target.closest('button,a')||camera||view!=='play')return
  const x=e.clientX/innerWidth
  manual(x<.355?-1:x>.645?1:0)
})
document.addEventListener('keydown',e=>{
  if(e.repeat||modal.open)return
  if(e.code==='Escape'){pause();return}
  const side={KeyA:-1,KeyD:1,ArrowLeft:-1,ArrowRight:1,Space:0,ArrowDown:0,ArrowUp:0}[e.code]
  if(side!==undefined&&view==='play'){e.preventDefault();manual(side)}
})
function track(now){
  if(video.readyState<2||lastVideo===video.currentTime||now-lastFrame<36)return
  lastFrame=now;lastVideo=video.currentTime
  let pose
  try{pose=measure(detector.detectForVideo(video,now).landmarks[0])}
  catch{detector.close();detector=null;error('动作识别中断，请重新连接。');return}
  if(!pose){
    if(view==='calibrate')text($('aside span'),motion.calibrate(null))
    return
  }
  lastSeen=now
  if(view==='calibrate'){
    text($('aside span'),motion.calibrate(pose))
    if(motion.base){
      boxer=new Boxer(motion.base)
      if(!usedFallback&&!settings.light&&!pose.knees.every(k=>k&&k.y<.99)){
        usedFallback=true
        for(const p of g.plan)for(const n of p.notes){
          n.id=({kneeL:'reachL',kneeR:'reachR',open:'spread'})[n.id]||n.id
        }
      }
      text($('aside span'),'识别正常')
      count()
    }
    return
  }
  if(view==='lost'){count();return}
  const events=boxer.read(pose,now,settings.light)
  if(view==='play'&&g.current&&events.has(g.current.id))attempt(g.current.id)
  const movement=events.has('push')?'push':events.values().next().value
  if(movement)text($('aside span'),actions[movement][0])
}
function update(now){
  if(modal.open||document.hidden)return
  const dt=Math.max(0,(now-previous)/1000)
  previous=now
  if(camera&&cam&&(view==='calibrate'||!g.phase.rest))track(now)
  if(modal.open)return
  if(camera&&['count','play'].includes(view)&&!g.phase.rest&&now-lastSeen>700){
    setView('lost')
    message('计时暂停','请回到镜头中央，让肩膀和腰部入镜')
    text($('aside span'),'等待入镜')
  }
  if(view==='count'){
    const before=Math.ceil(countdown)
    countdown-=Math.min(dt,.2)
    if(countdown<=0){play();audio.cue('go')}
    else if(Math.ceil(countdown)!==before){message(Math.ceil(countdown),startLine());audio.cue('tick')}
  }else if(view==='play'){
    if(dt>1.5){pause();return}
    if(g.advance(dt))flash('跟上下一拍','#d2eeff',.31)
    if(g.t>=g.phase.duration){
      if(!g.next()){finish();return}
      setupPhase()
      play()
      if(!g.phase.rest){
        lastSeen=now
        audio.cue(g.phase.fight?'boss':'go')
        flash(g.phase.name,'#fff6aa',1.06)
      }
    }
    paint()
  }
  render.draw(now/1000,view,g,accent)
}
function frame(now){
  requestAnimationFrame(frame)
  if(view==='home'&&now-frameTime<40)return
  frameTime=now
  update(now)
}
equip()
choices()
home()
requestAnimationFrame(frame)
