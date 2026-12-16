import {Motion,measure,matchesMove} from './motion.js?v=4'
import {moveInfo,figure,beginBoost,readPose,holdTime} from './boost.js?v=4'
import {createScene} from './scene.js'
import {planets,buildCourse} from './levels.js?v=4'
import {createWeather} from './weather.js'

const $=s=>document.querySelector(s)
const dialog=$('dialog'), video=$('video'), canvas=$('#fx'),ctx=canvas.getContext('2d')
const motion=new Motion()
const clamp=(n,l=0,h=1)=>Math.min(h,Math.max(l,n))
let level=planets[0],selected=0,holding=false
const $signal=$('#signal')
const $boost=$('#boost'), $response=$('#response'), $meter=$('.meter i')
let moveKey='',targetMove
const pattern=[0,1,0,1,1,0,0,1,0,0,1,1,0,1,1,0]
const targetHand=()=>pattern[level.hp-game.hp]
let state='home',game={},items=[],camera=false,draw3d,playingTime=0
let detector,source,loading,token=0,lastFrame=0,lastSeen=0,lastVideo=-1,valid=false
let width,height,scale,previous=0,fx=[],afterCal='warp',pausedState
const $tip=$('#tip'),$cue=$('#cue'),$mov=$('#movement')
function text(el,s){if(el.textContent!==s)el.textContent=s}
const audio=window.SportsAudio
function read(){try{return JSON.parse(localStorage.getItem('starwing-v1'))||{}}catch{return {}}}
function store(data){
  try{localStorage.setItem('starwing-v1',JSON.stringify(data));return true}catch{return false}
}
const data=read()
const heroes=[
  {id:'hero',name:'曜翼',color:'#ffe575',crop:'80% 13%',card:'solar-wing'},
  {id:'wolf',name:'霜狼',color:'#84f6ff',crop:'83% 9%'},
  {id:'jade',name:'翠翎',color:'#98ff91',crop:'80% 15%'},
  {id:'storm',name:'赤雷',color:'#ff8c64',crop:'81% 16%'}
]
const weather=createWeather($('#atmosphere'))
let hero=heroes.find(h=>h.id===data.hero)||heroes[0]
function paintHero(el,h){
  el.style.setProperty('--hero-color',h.color)
  el.style.setProperty('--portrait','url('+h.id+'.webp) '+h.crop+'/430% auto #09163d')
}
function equip(h,remember=true){
  hero=h
  game.hero=h.id
  paintHero(document.body,h)
  document.body.style.setProperty('--hero-art','url('+h.id+'.webp)')
  for(const b of document.querySelectorAll('[data-hero]'))b.setAttribute('aria-pressed',b.dataset.hero===h.id)
  if(remember){
    audio.cue('equip',heroes.indexOf(h)*2)
    data.hero=h.id
    store(data)
  }
}
function roster(el,card=false){
  for(const h of heroes){
    const b=document.createElement('button')
    b.dataset.hero=h.id
    b.setAttribute('aria-pressed',h.id===hero.id)
    paintHero(b,h)
    b.className=card?'':'portrait'
    b.innerHTML=(card?'<img alt="" src="'+(h.card||h.id)+'.webp">':'<i></i>')+h.name
    b.onclick=()=>{equip(h);if(card)dialog.close()}
    el.append(b)
  }
}
roster($('#crew'))
equip(hero,false)
function bestKey(mode){return selected?level.id+'-'+mode:mode}
function record(){
  const lines=[]
  if(data[bestKey('pose')])lines.push('体感最高 '+data[bestKey('pose')])
  if(data[bestKey('manual')])lines.push('试玩最高 '+data[bestKey('manual')])
  text($('#record'),lines.join('　/　')||'单人挑战　·　建议横屏游玩')
  planets.forEach((p,i)=>$('#planets').children[i].dataset.won=!!data[p.key])
}
function select(i){
  selected=i
  level=planets[i]
  document.title='星翼英雄 · '+level.name
  text($('#menu .kicker span'),'第'+'一二三'[i]+'关　/　'+level.name)
  text($('#menu p'),level.intro)
  text($('#boss span'),level.boss)
  text($('dialog .kicker'),'星翼英雄　/　0'+(i+1)+'　'+level.name)
  $('#world').style.backgroundImage='url('+level.id+'.webp)'
  planets.forEach((p,n)=>$('#planets').children[n].setAttribute('aria-pressed',i===n))
  record()
}
planets.forEach((p,i)=>{
  const b=document.createElement('button')
  b.style.setProperty('--art','url('+p.id+'.webp)')
  b.textContent=p.name
  b.onclick=()=>{select(i);audio.cue('select',i*2)}
  $('#planets').append(b)
})
function popup(title,html,actions){
  text($('h2'),title)
  $('article').innerHTML=html
  $('footer').replaceChildren()
  actions.forEach(([label,fn],i)=>{
    const b=document.createElement('button')
    b.className=i?'alt':'gold'
    b.textContent=label
    b.onclick=()=>{dialog.close();fn()}
    $('footer').append(b)
  })
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
dialog.oncancel=e=>{
  if(state!=='home')e.preventDefault()
}
$('#rules').onclick=()=>popup('怎么玩',`
<p><strong>01　站位</strong>　手机横放并固定，正对镜头，肩、腰、双手入镜。请清空周围空间。画面只在本机处理。</p>
<p><strong>02　穿越峡谷</strong>　左右移步换道，回到原位回中。双手上举或原地跳过岩石，下蹲通过横梁。遇到小怪换道。张开双臂可吸取邻道星星。</p>
<p><strong>03　星能挑战</strong>　每关两次，跑道会暂停。照图保持动作约半秒，每个加 100 分。连续完成两个回复一颗心，最多三颗。可跳过，不扣分。</p>
<p><strong>04　挑战${level.boss}</strong>　挥手后收回，或举起再放下。${level.rules}</p>
<p><strong>试玩</strong>　方向键或滑动控制，连击时点屏幕${selected===2?'左右两侧':'或按空格'}。Esc 暂停。</p>`,[['动作示范',showMoves],['知道了',()=>{}]])
function showMoves(){
  const groups=planets.map(p=>{
    const cards=p.boosts.flat().map(id=>'<div>'+figure(id)+moveInfo(id).title+'</div>').join('')
    return '<strong>'+p.name+'</strong><div class="move-list">'+cards+'</div>'
  }).join('')
  popup('星能动作示范',groups+'跟图做，保持约半秒。提膝也可换成单举同侧手。',[['返回玩法',()=>$('#rules').click()],['关闭',()=>{}]])
}
function book(showHeroes){
  const count=heroes.length+planets.filter(p=>data[p.key]).length
  const tabs='<div class="tabs"><button id="runners">出战英雄</button><button id="monsters">守关怪兽</button></div>'
  const beasts=planets.map(p=>`<div><img src="${p.card}.png" alt="${p.boss}" class="${data[p.key]?'':'locked'}">${data[p.key]?p.boss+' × '+Number(data[p.key]):p.name+' · 待解锁'}</div>`).join('')
  popup('卡牌图鉴　'+count+' / '+(heroes.length+planets.length),tabs+(showHeroes?
    '<div class="heroCards"></div>点击卡牌，切换出战英雄':
    '<div class="cards">'+beasts+'</div>通关后开启卡包，收集各星球的守关怪兽'),[['返回',()=>{}]])
  if(showHeroes)roster($('.heroCards'),true)
  $('#runners').setAttribute('aria-pressed',showHeroes)
  $('#monsters').setAttribute('aria-pressed',!showHeroes)
  $('#runners').onclick=()=>book(true)
  $('#monsters').onclick=()=>book(false)
}
$('#book').onclick=()=>book(false)
$('#full').hidden=!document.fullscreenEnabled
$('#full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}
}

function resize(){
  width=canvas.clientWidth;height=canvas.clientHeight
  scale=Math.min(devicePixelRatio,1.6)
  canvas.width=width*scale;canvas.height=height*scale
  ctx.setTransform(scale,0,0,scale,0,0)
  weather.resize(width,height)
}
resize()
addEventListener('resize',resize)

function change(next){
  holding=false
  moveKey=''
  touch=null
  $boost.hidden=next!=='boost'
  if(next==='boost')showMove()
  $signal.hidden=true
  state=next
  document.body.dataset.state=next
  text($cue,'');text($tip,'');text($('#combo'),'')
  $('aside').hidden=!camera||!source||!['calibrate','run','boost','boss','warp'].includes(state)
  $('#boss').hidden=state!=='boss'
  $('#pad').hidden=state!=='run'||camera
  $('#progress').hidden=state!=='run'
  $('#pause').disabled=!['calibrate','run','boost','boss','warp'].includes(state)
  $('#world').style.backgroundSize=next==='boss'?'max(100%, 238dvh) 160%':''
  const active=next==='run'||next==='boss'
  audio.music(next==='boost'?'run':active?next:null)
  if(['home','paused','error'].includes(next))audio.quiet()
  if(next==='warp'||next==='boss')audio.cue(next)
  if(active)game.grace=.65
  previous=performance.now()
}
function reset(){
  game={level,hero:hero.id,shield:false,charge:0,elapsed:0,fight:0,warp:0,hp:level.hp,score:0,lives:3,combo:0,best:0,
    boostIndex:0,completed:0,boost:null,x:0,lane:0,lastLane:0,move:0,jump:0,duck:0,down:false,jumpTime:0,duckTime:0,
    spread:false,feedback:'',feedbackTime:0,flash:0,lastHit:-3,grace:0}
  items=buildCourse(level)
  fx=[]
  updateHUD()
}
function stopCamera(){
  token++
  loading?.abort()
  loading=null
  source?.getTracks().forEach(t=>t.stop())
  source=null
  video.srcObject=null
  $('aside').hidden=true
}
function home(){
  stopCamera()
  dialog.close()
  camera=false
  reset();record();change('home')
}
function fail(message){
  stopCamera()
  change('error')
  popup('体感暂不可用','',[
    ['触屏 / 键盘试玩',()=>start(false)],
    ['重新尝试体感',()=>{audio.unlock();openCamera(afterCal)}],
    ['返回首页',home]
  ])
  text($('article'),message)
}
async function openCamera(next){
  afterCal=next
  if(!navigator.mediaDevices?.getUserMedia)return fail('请使用 HTTPS 或本机地址，并允许浏览器访问摄像头。')
  change('loading')
  popup('准备摄像头','请允许访问摄像头。画面仅在本地处理。<br>固定手机，退后至肩膀、腰部和双手入镜。',[
    ['先用触屏试玩',()=>{stopCamera();start(false)}],['取消',home]
  ])
  loading=new AbortController()
  let preparing=false
  const current=++token
  try{
    const cam=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:800},height:{ideal:600}},audio:false})
    if(token!==current){cam.getTracks().forEach(t=>t.stop());return}
    source=cam
    cam.getVideoTracks()[0].onended=()=>{if(token===current)fail('摄像头已断开，请重新连接。')}
    video.srcObject=source
    await video.play()
    if(token!==current)return
    if(!detector){
      preparing=true
      text($('h2'),'准备体感模式')
      const model=await window.PoseLoader.load($('article'),loading.signal)
      if(token!==current){model.close();return}
      detector=model
    }
    if(token!==current)return
    dialog.close()
    motion.reset();lastVideo=-1;lastFrame=lastSeen=0;valid=false
    change('calibrate')
    text($tip,'双手放下，正对镜头站稳')
    text($mov,'等待入镜')
  }catch(err){
    if(token===current)fail(preparing?err.message:err.name==='NotAllowedError'?'未获得摄像头权限，请检查网站权限。':'无法启动摄像头或姿态模型，请检查设备和浏览器。')
  }
}
function track(now){
  if(now-lastFrame<48||video.readyState<2||lastVideo===video.currentTime){
    if(now-lastSeen>520)valid=false
    return
  }
  lastFrame=now;lastVideo=video.currentTime
  let pose
  try{pose=measure(detector.detectForVideo(video,now).landmarks[0])}
  catch{fail('动作识别中断，请重试。');return}
  if(!pose){
    if(now-lastSeen>420)valid=false
    if(state==='calibrate')text($mov,motion.calibrate(null))
    return
  }
  lastSeen=now;valid=true
  if(state==='calibrate'){
    text($mov,motion.calibrate(pose))
    if(motion.base)change(afterCal)
    return
  }
  if(state==='boost'){
    const round=game.boost
    readPose(round,matchesMove(round.ids[round.index],pose,motion.base),now)
    text($mov,round.ready>0?'动作完成':round.held>0?'保持动作':targetMove.title)
    return
  }
  const m=motion.detect(pose)
  game.spread=m.spread;game.down=m.down
  game.lane=m.lane
  if(state==='run'&&m.jump)action('jump')
  if(state==='boss'&&m.strikes.length){
    if(level.id==='mirage'&&m.strikes.length>1)feedback('一次挥一只手')
    else strike(m.strikes[0])
  }
  text($mov,state==='boss'?(game.shield?'平展双臂':'挥手后收回'):game.jumpTime?'跳跃':m.down?'下蹲':m.spread?'吸星':['左道','中道','右道'][m.lane+1])
}
function start(useCamera){
  if(!draw3d)return popup('无法启动 3D 画面','请使用启用 WebGL 的新版浏览器。',[['返回',home]])
  reset();audio.unlock();audio.quiet();audio.cue('go')
  camera=useCamera
  if(camera)openCamera('warp')
  else change('warp')
}
$('#pose').onclick=()=>start(true)
$('#manual').onclick=()=>start(false)
function pause(){
  if(!['warp','run','boost','boss','calibrate'].includes(state))return
  pausedState=state==='calibrate'?afterCal:state
  stopCamera()
  change('paused')
  popup('已暂停','当前得分　'+game.score+'<div class="roster" role="group" aria-label="切换英雄"></div>',[['继续游戏',()=>{audio.unlock();camera?openCamera(pausedState):change(pausedState)}],['返回首页',home]])
  roster($('.roster'))
}
$('#pause').onclick=pause
document.onvisibilitychange=()=>{if(document.hidden)state==='loading'?home():pause()}
addEventListener('pagehide',home)

function feedback(s,time=.76){game.feedback=s;game.feedbackTime=time}
function burst(x,y,color,n=15){
  for(let i=0;i<n;i++){
    const a=Math.random()*6.283,v=(.12+Math.random()*.43)*height
    fx.push({x,y,dx:v*Math.cos(a),dy:v*Math.sin(a),t:.46,color})
  }
}
function finish(won){
  stopCamera()
  change('result')
  const key=bestKey(camera?'pose':'manual')
  data[key]=Math.max(game.score,data[key]||0)
  const saved=store(data)
  record()
  audio.cue(won?'win':'lose')
  const report=`得分 <strong>${game.score}</strong>　最高连击 <strong>${game.best}</strong><br>星能动作 ${game.completed} / 4　·　加分 ${game.completed*100}<br>${camera?'体感':'试玩'}最高分　${data[key]}${saved?'':'<br>本次记录仅在当前页面保存'}`
  if(!won)return popup(game.lives?'晶核还剩 '+game.hp+' 点能量':'挑战中断',report,[['重新挑战',()=>start(camera)],['返回首页',home]])
  popup(level.name+'通关',report,[['开启星球卡包',()=>{
    data[level.key]=Number(data[level.key]||0)+1
    const kept=store(data)
    audio.cue('card')
    const next=planets[selected+1]
    const options=next?[[ '跃迁至'+next.name,()=>{select(selected+1);start(camera)}]]:[['再来一局',()=>start(camera)]]
    options.push(['返回首页',home])
    popup('获得'+level.boss+' × 1','<img class="reward" src="'+level.card+'.png" alt="'+level.boss+'"><br>'+(kept?'已加入图鉴 · 共 '+data[level.key]+' 张':'本次卡牌仅在当前页面保存'),options)
  }]])
}
function strike(hand){
  if(state!=='boss'||game.shield||game.fight-game.lastHit<.21)return
  if(level.id==='mirage'&&hand!==targetHand()){
    game.combo=0;feedback('换另一侧',.45);audio.cue('miss')
    return
  }
  game.feedbackTime=0
  if(game.fight-game.lastHit>1.8)game.combo=0
  game.lastHit=game.fight
  game.lastHand=hand
  game.hp--;game.combo++
  if(level.id==='ice'&&game.hp>0&&game.hp%5===0){
    game.shield=true;game.charge=0;holding=false
  }
  game.best=Math.max(game.best,game.combo)
  game.score+=50+game.combo*5
  burst(width*.5,height*.55,hero.color,32)
  audio.cue('hit',game.combo)
  if(game.hp<=0)finish(true)
}
function showMove(){
  const r=game.boost, id=r.ids[r.index]
  targetMove=moveInfo(id)
  r.held=0;r.matchedAt=0
  text($('#stage'),(r.index+1)+' / 2')
  $('#demo').innerHTML=figure(id)
  text($('#boost h3'),targetMove.title)
  text($('#instruction'),camera?targetMove.hint:targetMove.hint+' · 按住 '+targetMove.arrow)
  $('#boostKeys').hidden=camera
  for(const key of document.querySelectorAll('[data-move]'))key.classList.toggle('goal',key.dataset.move===targetMove.key)
  text($response,r.ready>0?'动作完成  +100':camera?'照图保持约半秒':'按住亮起的方向键')
  $meter.style.transform='scaleX('+(r.ready>0?1:0)+')'
  text($('#seconds'),r.time.toFixed(1)+' s')
}
function leaveBoost(){
  const r=game.boost
  if(state!=='boost')return
  game.boost=null
  game.down=game.spread=false
  // Finish an overhead pose without immediately triggering a jump.
  if(camera)motion.high=true
  game.jump=game.jumpTime=game.duck=game.duckTime=0
  game.feedbackTime=0
  change('run')
  if(r.done)feedback('星能挑战完成  +200',1.35)
}
$('#skipBoost').onclick=leaveBoost
function boostStep(dt){
  const r=game.boost
  if(r.ready>0){
    r.ready=Math.max(0,r.ready-dt)
    if(r.ready<=0){
      if(r.done)return leaveBoost()
      r.index++
      moveKey=''
      showMove()
      audio.cue('tick')
    }
    return
  }
  r.time=Math.max(0,r.time-dt)
  text($('#seconds'),r.time.toFixed(1)+' s')
  if(!camera)r.held=moveKey===targetMove.key?r.held+dt:0
  const amount=clamp(r.held/holdTime)
  $meter.style.transform='scaleX('+amount+')'
  text($response,amount?'保持动作…':camera?'照图保持约半秒':moveKey?'换个方向试试':'按住亮起的方向键')
  if(amount>=1){
    r.done=r.index===r.ids.length-1
    r.ready=r.done ? .85 : .48
    game.completed++
    game.score+=100
    const heal=r.done&&game.lives<3
    if(heal)game.lives++
    text($response,heal?'完成 +100　♥ +1':'动作完成  +100')
    audio.cue(r.done?'card':'perfect')
    burst(width*.5,height*.4,hero.color,28)
  }else if(!r.time)leaveBoost()
}
for(const key of document.querySelectorAll('[data-move]')){
  key.onpointerdown=e=>{
    if(camera||state!=='boost')return
    key.setPointerCapture(e.pointerId)
    moveKey=key.dataset.move
  }
}
function action(id){
  if(state==='boss'){
    if(level.id!=='mirage')strike(game.hp%2)
    else if(id==='left'||id==='right')strike(id==='right'?1:0)
    return
  }
  if(state!=='run')return
  if(id==='left'||id==='right')game.lane=clamp(game.lane+(id==='left'?-1:1),-1,1)
  if(id==='duck'){game.duckTime=1.05;game.jumpTime=0}
  if(id==='jump'&&game.jumpTime<=.18){game.jumpTime=1.14;game.duckTime=0;audio.cue('jump')}
}
document.addEventListener('keydown',e=>{
  if(e.repeat||dialog.open)return
  if(e.code==='Escape'){pause();return}
  const key={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',ArrowDown:'duck',KeyS:'duck',Space:'jump'}[e.code]
  if(key&&state==='boost'&&!camera){
    e.preventDefault()
    moveKey=key==='jump'?'up':key==='duck'?'down':key
    return
  }
  if(key&&['run','boss'].includes(state)){
    e.preventDefault()
    if(!camera){
      if(e.code==='Space'&&game.shield)holding=true
      action(key)
    }
  }
})
addEventListener('keyup',e=>{
  if(e.code==='Space')holding=false
  if(state==='boost')moveKey=''
})
for(const event of ['pointerup','pointercancel','blur'])addEventListener(event,()=>{holding=false;moveKey=''})
for(const b of document.querySelectorAll('[data-action]'))b.onpointerdown=()=>action(b.dataset.action)
let touch
$('main').onpointerdown=e=>{
  if(camera||e.target.closest('button, a'))return
  if(state==='boss'){
    if(game.shield)holding=true
    else strike(e.clientX>width/2?1:0)
  }
  if(state==='run')touch={x:e.clientX,y:e.clientY,id:e.pointerId}
}
$('main').onpointerup=e=>{
  if(camera||state!=='run'||!touch||touch.id!==e.pointerId)return
  const x=e.clientX-touch.x,y=e.clientY-touch.y
  touch=null
  if(Math.max(Math.abs(x),Math.abs(y))<18)return
  action(Math.abs(x)>Math.abs(y)?(x>0?'right':'left'):(y>0?'duck':'jump'))
}
function updateHUD(){
  const sec=Math.max(0,Math.ceil(state==='boss'?level.fight-game.fight:level.run+level.fight-game.elapsed))
  text($('#timer'),'0'+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'))
  text($('#life span'),'♥'.repeat(game.lives)+'♡'.repeat(3-game.lives))
  text($('#points span'),String(game.score))
  $('#progress i').style.transform='scaleX('+game.elapsed/level.run+')'
  $('#boss i').style.transform='scaleX('+game.hp/level.hp+')'
  text($('#boss b'),game.hp+' / '+level.hp)
}
function run(dt){
  game.elapsed+=dt
  game.jumpTime=Math.max(0,game.jumpTime-dt)
  game.duckTime=Math.max(0,game.duckTime-dt)
  const phase=game.jumpTime/1.14
  game.jump=phase*(1-phase)*7.5
  const ducking=(game.duckTime||game.down)&&!phase
  if(ducking&&!game.duck)audio.cue('duck')
  if(game.lane!==game.lastLane){
    audio.cue('slide')
    game.lastLane=game.lane
  }
  game.duck=clamp(game.duck+dt*10*(ducking?1:-1))
  game.move=clamp((game.lane-game.x)*3,-1,1)
  game.x+=clamp(game.lane-game.x,-dt*4.9,dt*4.9)
  game.flash=Math.max(0,game.flash-dt)
  game.feedbackTime-=dt
  let prompt=''
  for(const o of items){
    if(o.done)continue
    const ahead=o.at-game.elapsed
    const same=o.kind==='wall'||Math.abs(o.lane-game.x)<.54
    if(o.kind==='star'){
      if(ahead<0){
        o.done=true
        if(same||(game.spread&&Math.abs(o.lane-game.x)<1.2)){
          game.score+=20
          burst(width*.5+game.x*Math.min(height*.43,width*.32),height*.72,'#fff156',7)
          audio.cue('star',Math.floor(game.score/20))
        }
      }
      continue
    }
    if(o.kind==='ghost'){
      if(ahead<=0){
        o.done=true
        if(same){game.score+=60;feedback('识破幻象  +60');audio.cue('perfect')}
      }else if(ahead<1.8)prompt='穿过光环幻象'
      continue
    }
    if(o.kind==='wall'&&ahead>0&&ahead<2.05){
      prompt=ahead> .85?'冰墙接近 · 准备下蹲':'↓ 现在下蹲'
    }else if(ahead<1.72&&ahead>0&&same){
      prompt=o.kind==='beast'?'换道躲避小怪':(o.kind==='duck'?'↓ 下蹲或换道':camera?'↑ 举双手或换道':'↑ 跳跃或换道')
    }
    if(ahead<=0){
      o.done=true
      if(!same)continue
      if((['jump','ice'].includes(o.kind)&&game.jump>.52)||(['duck','wall'].includes(o.kind)&&game.duck>.38)){
        feedback('完美躲避  +50')
        game.score+=50;audio.cue('perfect')
      }else if(!game.flash){
        game.lives--;game.flash=1.1;audio.cue('hurt')
        if(game.lives<=0)return finish(false)
        feedback('受击　−1 ♥')
      }
    }
  }
  // Freeze just after a wave and let the player re-centre before the next one.
  const next=level.boosts[game.boostIndex]
  if(next&&game.elapsed>=level.waves[game.boostIndex===0?1:7][0]+.56){
    game.boost=beginBoost(next)
    game.boostIndex++
    change('boost')
    audio.cue('equip')
    return
  }
  if(game.elapsed>=level.run){change('boss');return}
  text($cue,game.feedbackTime>0?game.feedback:'')
  text($tip,prompt|| (game.elapsed>level.run-1.6?'准备连击'+level.boss:game.elapsed<3?(camera?'左右移步换道 · 展臂吸星':'左右换道 · 上跳下蹲'):''))
}
function step(dt){
  if(game.grace>0){
    game.grace-=dt
    text($cue,state==='boss'?'击破晶核':'出发！')
    return
  }
  if(state==='boost')return boostStep(dt)
  if(state==='warp'){
    game.warp+=dt
    text($cue,'跃迁 · '+level.name)
    text($tip,level.briefing)
    if(game.warp>2.4)change('run')
  }else if(state==='run')run(dt)
  else if(state==='boss'){
    game.fight+=dt
    text($cue,'')
    game.feedbackTime-=dt
    $signal.hidden=level.id!=='mirage'&&!game.shield
    if(game.shield){
      game.charge=clamp(game.charge+dt*((camera?game.spread:holding)?1.4:-.65))
      $signal.style.left='50%'
      text($signal,'蓄力　'+Math.floor(game.charge*100)+'%')
      text($tip,camera?'平展双臂，保持至破盾':'长按屏幕或空格破盾')
      if(game.charge>=1){
        game.shield=false
        burst(width/2,height*.55,'#99ffff',40)
        feedback('破盾成功');audio.cue('shield')
      }
    }else if(level.id==='mirage'){
      $signal.style.left=targetHand()?'78%':'22%'
      text($signal,targetHand()?'右 →':'← 左')
      text($tip,camera?'按提示挥动左手或右手':'按左右键或点击对应半屏')
    }else text($tip,camera?'左右手交替挥出并收回':'连续点击屏幕或按空格')
    text($('#combo'),game.feedbackTime>0?game.feedback:game.fight-game.lastHit<1.5?game.combo+' 连击':'')
    if(game.fight>=level.fight)finish(false)
  }
}
function effects(dt){
  ctx.clearRect(0,0,width,height)
  weather.draw(playingTime,state,level.id,hero.color)
  if(state==='warp'){
    const r=game.warp/2.4
    ctx.fillStyle='rgba(16,11,69,'+Math.sin(r*Math.PI)*.93+')'
    ctx.fillRect(0,0,width,height)
    ctx.save()
    ctx.translate(width/2,height*.4)
    for(let j=0;j<140;j++){
      const a=j*2.4,d=(j*.103+r*1.75)%1
      const x=Math.cos(a)*width,y=Math.sin(a)*height
      ctx.beginPath();ctx.moveTo(x*d*d,y*d*d)
      ctx.lineTo(x*d*d*1.46,y*d*d*1.46)
      ctx.strokeStyle=['#99eeff','#7868ff',hero.color][j%3]
      ctx.lineWidth=3*d;ctx.stroke()
    }
    ctx.restore()
  }
  if(state==='run'&&game.flash>.76){
    ctx.fillStyle='rgba(255,26,53,'+(game.flash-.76)+')';ctx.fillRect(0,0,width,height)
  }
  if(state==='boss'){
    const since=game.fight-game.lastHit
    ctx.save()
    ctx.translate(width*.5,height*.55)
    const r=Math.min(width*.116,height*.088)*(1+.05*Math.sin(playingTime*8))
    if(game.shield){
      ctx.fillStyle='#00aeffb8';ctx.strokeStyle='#b6ffff';ctx.lineWidth=5
      ctx.beginPath()
      for(let i=0;i<6;i++)ctx.lineTo(r*1.6*Math.cos(i*Math.PI/3),r*1.6*Math.sin(i*Math.PI/3))
      ctx.closePath();ctx.fill();ctx.stroke()
      ctx.beginPath();ctx.strokeStyle='#ffe569';ctx.lineWidth=10
      ctx.arc(0,0,r*1.69,-Math.PI/2,Math.PI*(2*game.charge-.5))
      ctx.stroke()
    }
    ctx.lineWidth=4;ctx.strokeStyle='#abffff';ctx.shadowBlur=12;ctx.shadowColor='#1ddcff'
    for(let i=0;i<4;i++){
      ctx.rotate(Math.PI/2)
      ctx.beginPath();ctx.arc(0,0,r,.12,1.42);ctx.stroke()
    }
    if(since<.2){
      ctx.globalAlpha=1-since*5
      ctx.strokeStyle=hero.color;ctx.lineWidth=18
      ctx.beginPath();ctx.moveTo((game.lastHand?1:-1)*width*.34,height*.5);ctx.lineTo(0,0);ctx.stroke()
      ctx.beginPath();ctx.arc(0,0,r*(1+since*3),0,7);ctx.stroke()
    }
    ctx.restore()
  }
  for(const f of fx){
    f.t-=dt;f.x+=f.dx*dt;f.y+=f.dy*dt;f.dy+=height*.78*dt
    ctx.fillStyle=f.color
    ctx.fillRect(f.x,f.y,11*f.t,18*f.t)
  }
  fx=fx.filter(f=>f.t>0)
}
let lastMenuDraw=0
function frame(now){
  requestAnimationFrame(frame)
  if(dialog.open||document.hidden)return
  if(state==='home'){
    if(now-lastMenuDraw>40){weather.draw(now/1000,state,level.id,hero.color);lastMenuDraw=now}
    return
  }
  const dt=clamp((now-previous)/1000,0,.15)
  previous=now
  if(camera&&source)track(now)
  if(dialog.open)return
  const lost=camera&&!valid&&state!=='calibrate'
  audio.hold(lost)
  if(lost&&state==='boost'){
    const r=game.boost
    r.held=r.matchedAt=0
    text($response,'计时暂停 · 请回到镜头中')
    $meter.style.transform='scaleX(0)'
  }else if(lost){
    text($cue,'计时暂停')
    text($tip,'请回到镜头中，让肩膀和腰部入镜')
  }else{
    playingTime+=dt
    step(dt)
  }
  if(dialog.open)return
  updateHUD()
  draw3d?.(state,playingTime,game,items)
  effects(dt)
}
function selectLinkedPlanet(){
  const i=planets.findIndex(p=>location.hash==='#'+p.id)
  if(state==='home'&&!dialog.open)select(i<0?0:i)
}
addEventListener('hashchange',selectLinkedPlanet)
selectLinkedPlanet()
home()
try{draw3d=createScene($('#scene'))}catch(e){console.error(e)}
requestAnimationFrame(frame)
