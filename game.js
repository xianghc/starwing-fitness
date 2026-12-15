'use strict'
const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const lobby = $('#lobby'), arena = $('#arena'), modal = $('#modal')
const canvas = $('canvas'), ctx = canvas.getContext('2d'), video = $('video')
const star = new Image()
star.src = 'assets/star.svg'
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>'
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem('planet-'+key)) ?? fallback }
  catch { return fallback }
}
function save(key, value) {
  try { localStorage.setItem('planet-'+key, JSON.stringify(value)); return true }
  catch { return false }
}
let duration = 60, enabled = read('sound',true), audio
function sound(...notes) {
  if (!enabled) return
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)()
    if (audio.state === 'suspended') audio.resume()
    notes.forEach((hz,i) => {
      const osc = audio.createOscillator(), gain = audio.createGain()
      const start = audio.currentTime + i * .088
      osc.frequency.value = hz
      gain.gain.setValueAtTime(.001, start)
      gain.gain.exponentialRampToValueAtTime(.105, start+.012)
      gain.gain.exponentialRampToValueAtTime(.001, start+.27)
      osc.connect(gain).connect(audio.destination)
      osc.start(start)
      osc.stop(start+.29)
    })
  } catch { /* Audio is optional. */ }
}
function syncSound() {
  for (const button of $$('.audio')) {
    button.innerHTML = icon(enabled ? 'sound':'mute')
    button.title = button.ariaLabel = enabled ? '关闭音效':'开启音效'
  }
}
syncSound()
$$('.audio').forEach(button => button.onclick = () => {
  enabled = !enabled
  save('sound',enabled)
  syncSound()
  sound(660,880)
})
const screenBtn = $('.screen')
screenBtn.hidden = !document.fullscreenEnabled
screenBtn.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch { screenBtn.hidden = true }
}
document.onfullscreenchange = () => {
  screenBtn.innerHTML = icon(document.fullscreenElement ? 'shrink':'expand')
  screenBtn.ariaLabel = document.fullscreenElement ? '退出全屏':'进入全屏'
}
$$('[data-time]').forEach(button => button.onclick = () => {
  duration = Number(button.dataset.time)
  for (const b of $$('[data-time]')) b.setAttribute('aria-pressed',b === button)
  sound(490+duration*3)
})

let dismiss
function popup(symbol,title,body,actions,close = home) {
  dismiss = close
  $('#badge').innerHTML = symbol === 'star' ? '<img src="assets/star.svg" alt="">' : icon(symbol)
  $('#heading').textContent = title
  $('#body').innerHTML = body
  $('#actions').replaceChildren()
  actions.forEach(([label,fn],i) => {
    const b = document.createElement('button')
    b.textContent = label
    if (i === 0) b.className = 'primary'
    b.onclick = fn
    $('#actions').append(b)
  })
  if (!modal.open) modal.showModal()
  $('#actions button')?.focus({preventScroll:true})
}
$('.dismiss').onclick = () => dismiss()
modal.oncancel = e => { e.preventDefault(); dismiss() }
const closeModal = () => modal.close()
$('#rules').onclick = () => popup('help','玩法说明',`
  <div class="guide">
  <p><b>1　站好位置</b><br>选好时长，允许摄像头访问。正对镜头，让肩膀和双手入镜，举起一只手准备。</p>
  <p><b>2　伸手摘星</b><br>让手上的光圈碰到星星。每颗星 10 分，连续命中有加分，最高每颗 20 分。错过一颗会中断连击。</p>
  <p><b>3　轮流挑战</b><br>在相同时长下比比谁得分高。试玩时用鼠标或手指点星星。</p>
  <p class="note">请先清空周围空间，量力伸展，无需跳跃。</p></div>`,[['知道了',closeModal]],closeModal)
function historyList() {
  const list = read('history',[])
  return Array.isArray(list) ? list.filter(item => item && ['time','score','duration','combo'].every(k => Number.isFinite(item[k]))) : []
}
$('#records').onclick = () => {
  const entries = historyList().slice(0,10).map(r => {
    const day = new Date(r.time)
    return `<div class="entry"><div>${r.camera?'体感':'试玩'} · ${r.duration} 秒<small>${day.toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</small></div><span>${r.combo} 连击</span><b>${r.score} 分</b></div>`
  }).join('')
  popup('trophy','挑战记录',entries ? '<p class="note">本机最近 10 次挑战 · 体感与试玩分别计分</p>'+entries : '<p>还没有记录，完成一轮挑战就能看到成绩啦！</p>',[['返回首页',closeModal]],closeModal)
}

// State transitions are driven by one animation loop. A token invalidates pending
// camera operations if the player leaves while the permission prompt is open.
let state = 'home', camera = false, session = 0, detectorPromise, detector, stream
let width, height, box, shoulders, hands = [], prevFrame, lastVideoTime, lastDetection
let readyMs, countdown, remaining, score, combo, best, hits, target, delay, side, effects
const hint = message => { if ($('#hint').textContent !== message) $('#hint').textContent = message }
function stopCamera() {
  session++
  if (stream) stream.getTracks().forEach(t => t.stop())
  stream = null
  video.srcObject = null
}
function home() {
  stopCamera()
  state = 'home'
  modal.close()
  arena.hidden = true
  lobby.hidden = false
  hands = []
}
async function getDetector() {
  const {PoseLandmarker,FilesetResolver} = await import('./vendor/vision_bundle.js')
  const files = await FilesetResolver.forVisionTasks('./vendor/wasm')
  return PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:'./assets/pose.task',delegate:'CPU'},
    runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.52,minTrackingConfidence:.5
  })
}
function cameraError(message) {
  stopCamera()
  state = 'error'
  popup('camera','暂时无法开启体感','<p>'+message+'</p>',[['免摄像头试玩',()=>start(false)],['重新尝试',()=>start(true)]])
}
async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia || location.protocol === 'file:') {
    cameraError('请通过 localhost 或 HTTPS 打开游戏，并使用支持摄像头的浏览器。')
    return
  }
  const token = ++session
  state = 'loading'
  popup('camera','开启摄像头','<p>请允许浏览器访问摄像头。</p><p class="note">仅在本地识别动作，不录制、不上传。</p>',[['取消',home]])
  let phase = 'camera'
  try {
    const input = await navigator.mediaDevices.getUserMedia({
      video:{facingMode:'user',width:{ideal:960},height:{ideal:720}},audio:false
    })
    if (session !== token) { input.getTracks().forEach(t=>t.stop()); return }
    stream = input
    input.getVideoTracks()[0].onended = () => {
      if (session === token) cameraError('摄像头连接已断开，请检查设备后重试。')
    }
    video.srcObject = input
    await video.play()
    if (session !== token) return
    phase = 'model'
    $('#body p').textContent = '正在加载本地动作识别模型…'
    detectorPromise ||= getDetector().catch(e => { detectorPromise = null; throw e })
    detector = await detectorPromise
    if (session !== token) return
    showArena()
    if (document.hidden) pause()
  } catch (error) {
    if (session !== token) return
    const tips = {
      NotAllowedError:'摄像头访问未获允许。请在浏览器的网站设置中允许摄像头后重试。',
      NotFoundError:'没有找到摄像头，请连接设备后重试。',
      NotReadableError:'摄像头可能被其他程序占用，请关闭占用它的程序后重试。'
    }
    cameraError(phase === 'model' ? '本地模型加载失败，请确认游戏文件完整，并使用新版浏览器。' : tips[error.name] || '请检查摄像头连接和浏览器权限。')
  }
}
function start(useCamera) {
  stopCamera()
  camera = useCamera
  video.hidden = !camera
  remaining = duration*1000
  score = hits = best = combo = 0
  side = Math.random() < .5 ? -1 : 1
  sound(523,659)
  if (camera) openCamera()
  else showArena()
}
$('#start').onclick = () => start(true)
$('#trial').onclick = () => start(false)

function resize() {
  width = canvas.clientWidth
  height = canvas.clientHeight
  const ratio = Math.min(2,window.devicePixelRatio || 1)
  canvas.width = width*ratio
  canvas.height = height*ratio
  ctx.setTransform(ratio,0,0,ratio,0,0)
  const scale = camera ? Math.min(width/video.videoWidth,height/video.videoHeight) : 1
  const w = camera ? video.videoWidth*scale : width
  const h = camera ? video.videoHeight*scale : height
  box = {x:(width-w)/2,y:(height-h)/2,w,h}
  target = shoulders = null
  hands = []
  effects = []
  delay = readyMs = 0
  lastVideoTime = -1
}
function showArena() {
  modal.close()
  lobby.hidden = true
  arena.hidden = false
  resize()
  updateHud()
  prevFrame = performance.now()
  lastDetection = 0
  $('#count').textContent = ''
  hint(camera ? '正对镜头，让肩膀和双手入镜' : '用鼠标或手指点击星星')
  if (camera) state = 'ready'
  else beginCountdown()
}
function beginCountdown() {
  state = 'countdown'
  countdown = 3000
  $('#count').textContent = 3
  sound(440)
  if (camera) hint('准备好，伸手摘星！')
}
function pause() {
  if (!['ready','countdown','playing'].includes(state)) return
  state = 'paused'
  if (camera) stopCamera()
  const resume = () => camera ? openCamera() : showArena()
  popup('pause','挑战暂停',`<p>剩余 ${Math.ceil(remaining/1000)} 秒　·　当前 ${score} 分</p>`,[['继续挑战',resume],['结束并返回首页',home]],resume)
}
$('#pauseBtn').onclick = pause
document.addEventListener('keydown',e => {
  if (modal.open || e.repeat) return
  if (e.key === 'Escape' || (e.code === 'Space' && !arena.hidden)) {
    e.preventDefault()
    pause()
  }
})
document.addEventListener('visibilitychange',() => {
  if (!document.hidden) return
  if (state === 'loading') home()
  else pause()
})
window.addEventListener('pagehide',home)
window.addEventListener('resize',() => {
  if (['playing','ready','countdown'].includes(state)) resize()
})
video.onresize = () => { if (camera && video.videoWidth && !arena.hidden && state !== 'loading') resize() }

function updateHud() {
  $('#score').textContent = score
  $('#combo').textContent = combo > 1 ? combo+' 连击' : ''
  $('#timer').textContent = Math.ceil(remaining/1000)
  $('.timebar div').style.transform = 'scaleX('+remaining/(duration*1000)+')'
}
function finish() {
  state = 'finished'
  stopCamera()
  sound(523,659,784,1047)
  const list = historyList()
  const key = 'best-'+(camera?'pose':'trial')+duration
  const old = Number(read(key,0)) || 0
  const high = Math.max(old,score)
  const stored = save(key,high) && save('history',[{time:Date.now(),duration,camera,score,hits,combo:best},...list].slice(0,10))
  popup('star',score>old ? '刷新最高分！':'挑战完成！',`
    <p>${duration} 秒${camera?'体感挑战':'试玩'} · 最高分 ${high}</p>
    <div class="summary"><div><b>${score}</b>总得分</div><div><b>${hits}</b>摘星数</div><div><b>${best}</b>最高连击</div></div>
    ${stored?'':'<p>浏览器未允许保存记录</p>'}`,[['再来一局',()=>start(camera)],['返回首页',home]])
}

// Convert model coordinates to the same mirrored, letterboxed space as the video.
function track(now) {
  if (video.readyState < 2 || now-lastDetection < 40 || video.currentTime === lastVideoTime) {
    if (now-lastDetection > 550) { hands = []; shoulders = null; readyMs = 0 }
    return
  }
  const frameTime = now-lastDetection
  lastDetection = now
  lastVideoTime = video.currentTime
  let points
  try { points = detector.detectForVideo(video,now).landmarks[0] }
  catch { cameraError('动作识别中断，请重新尝试。'); return }
  const visible = i => points && points[i].visibility > .48
  const at = i => ({x:box.x+(1-points[i].x)*box.w,y:box.y+points[i].y*box.h})
  hands = []
  shoulders = null
  if (visible(11) && visible(12)) {
    const a = at(11), b = at(12)
    const span = Math.abs(a.x-b.x)
    const x = (a.x+b.x)/2, y = (a.y+b.y)/2
    if (span > box.w*.055 && x>box.x+box.w*.18 && x<box.x+box.w*.82 && y<box.y+box.h*.89) {
      shoulders = {x,y,span}
      for (const i of [15,16]) {
        if (!visible(i)) continue
        const p = at(i)
        if (visible(i+4)) {
          const finger = at(i+4)
          p.x += .58*(finger.x-p.x)
          p.y += .58*(finger.y-p.y)
        }
        if (p.x>box.x && p.x<box.x+box.w && p.y>box.y && p.y<box.y+box.h) hands.push(p)
      }
    }
  }
  if (state === 'ready') {
    const raised = shoulders && hands.some(p=>p.y < shoulders.y)
    readyMs = raised ? readyMs + Math.min(frameTime,150) : 0
    hint(!shoulders ? '请站在画面中央，让上半身入镜' : raised ? '保持举手，马上开始！' : '举起一只手，准备开始')
    if (readyMs >= 420) beginCountdown()
  }
}
function radius() {
  return clamp(Math.min(box.w,box.h)*.076,22,80)
}
function spawn() {
  const r = radius()
  const safeTop = Math.max(box.y,$('#hud').getBoundingClientRect().bottom+8)
  const safeBottom = Math.min(box.y+box.h,height*.89)
  const center = shoulders || {x:width/2,y:height*.5,span:width*.22}
  const reach = camera ? center.span : Math.min(width,height)*.37
  const dy = (Math.random()*2.1-1.22)
  let x = center.x+side*(camera ? reach*(.75+Math.random()*.87) : width*(.08+Math.random()*.34))
  let y = center.y+dy*reach
  x = clamp(x,box.x+r*1.2,box.x+box.w-r*1.2)
  y = clamp(y,safeTop+r*1.15,safeBottom-r*1.15)
  if (hands.some(p=>Math.hypot(p.x-x,p.y-y)<r*1.7)) {
    y = clamp(y+(dy>0?-1:1)*Math.max(reach,r*3.5),safeTop+r*1.15,safeBottom-r*1.15)
  }
  const life = (camera ? 2750 : 2100) - Math.min(hits*25,680)
  target = {x,y,r,life,left:life}
  side *= -1
}
function hit(p,margin) {
  if (state !== 'playing' || !target) return
  const {x,y,r} = target
  if (Math.hypot(p.x-x,p.y-y)>r+margin) return
  hits++
  combo++
  best = Math.max(best,combo)
  const gain = 10+Math.min(combo-1,10)
  score += gain
  effects.push({x,y,r,gain,age:0})
  target = null
  delay = camera ? 320 : 220
  sound(523+Math.min(9,combo)*38,784+Math.min(9,combo)*55)
  hint('')
  updateHud()
}
canvas.onpointerdown = event => {
  if (!camera) hit({x:event.offsetX,y:event.offsetY},8)
}
function draw(now,dt) {
  ctx.clearRect(0,0,width,height)
  if (target) {
    const {x,y,r,left,life} = target
    ctx.save()
    ctx.translate(x,y)
    ctx.strokeStyle = '#ffffffa0'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0,0,r*1.1,0,Math.PI*2)
    ctx.stroke()
    ctx.strokeStyle = left/life < .25 ? '#ff744a' : '#ffe644'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(0,0,r*1.1,-Math.PI/2,Math.PI*(2*left/life-.5))
    ctx.stroke()
    ctx.rotate(.15*Math.sin(now*.007))
    ctx.shadowBlur = 24
    ctx.shadowColor = '#ffbc00'
    ctx.drawImage(star,-r,-r,r*2,r*2)
    ctx.restore()
  }
  for (const hand of hands) {
    ctx.beginPath()
    ctx.arc(hand.x,hand.y,radius()*.5,0,2*Math.PI)
    ctx.fillStyle = '#00e0ff99'
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = 'white'
    ctx.stroke()
  }
  effects = effects.filter(e => e.age < 620)
  for (const e of effects) {
    e.age += dt
    const t = Math.min(1,e.age/620)
    ctx.save()
    ctx.globalAlpha = 1-t*t
    ctx.translate(e.x,e.y)
    for (let i=0; i<9; i++) {
      ctx.rotate(2*Math.PI/9)
      const size = e.r*.45*(1-t)
      ctx.drawImage(star,-size/2,e.r*(.48+1.65*t),size,size)
    }
    ctx.textAlign = 'center'
    ctx.font = '900 '+Math.max(26,e.r*.84)+'px sans-serif'
    ctx.strokeStyle = '#14498e'
    ctx.lineWidth = 6
    ctx.fillStyle = '#fff478'
    ctx.strokeText('+'+e.gain,0,-t*e.r)
    ctx.fillText('+'+e.gain,0,-t*e.r)
    ctx.restore()
  }
}
function frame(now) {
  requestAnimationFrame(frame)
  if (!['ready','playing','countdown'].includes(state)) return
  const dt = Math.max(0,now-prevFrame)
  prevFrame = now
  if (camera) track(now)
  if (state === 'countdown') {
    countdown -= dt
    const n = Math.ceil(countdown/1000)
    if (n<=0) {
      state = 'playing'
      $('#count').textContent = ''
      hint(camera ? '用手上的光圈碰星星' : '用鼠标或手指点击星星')
      sound(880,1047)
    } else if ($('#count').textContent !== String(n)) {
      $('#count').textContent = n
      sound(440)
    }
  } else if (state === 'playing') {
    if (camera && !shoulders) {
      hint('计时已停，请回到画面中央')
      draw(now,dt)
      return
    }
    if (camera && !hands.length) hint('请让手出现在镜头中')
    else if (camera) hint(hits ? '' : '用手上的光圈碰星星')
    remaining = Math.max(0,remaining-dt)
    updateHud()
    if (!remaining) { finish(); return }
    if (!target && (delay-=dt)<=0) spawn()
    if (target && (target.left-=dt)<=0) {
      combo = 0
      target = null
      delay = 180
    }
    for (const p of hands) hit(p,radius()*.5)
  }
  draw(now,dt)
}
requestAnimationFrame(frame)
