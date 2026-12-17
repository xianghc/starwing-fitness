// Original score and game cues. Render each backing track once, off the game clock.
(() => {
  'use strict'
  const hz = midi => 440 * 2 ** ((midi - 69) / 12)
  const scores = {
    pulse: { bpm: 120, roots: [41,43,45,48], minor: [2], hook: [
      [69,72,77,76,72,69], [71,74,79,74,76,74],
      [72,76,81,79,76,72], [67,72,79,76,74,72]
    ] },
    drive: { bpm: 132, roots: [40,43,45,47], minor: [0,2], hook: [
      [64,71,76,79,76,71], [67,74,79,83,79,74],
      [69,72,76,81,84,81], [71,78,83,78,75,71]
    ] },
    stars: { bpm: 120, roots: [48,43,45,41], minor: [2], hook: [
      [76,79,81,79,76,72], [74,79,83,81,79,74],
      [76,81,84,83,81,79], [77,76,72,69,72,74]
    ] },
    run: { bpm: 130, roots: [45,41,48,43], minor: [0], hook: [
      [69,76,79,81,76,72], [69,72,76,77,76,72],
      [67,72,76,79,76,72], [71,74,79,81,79,74]
    ] },
    boss: { bpm: 144, roots: [45,45,41,43], minor: [0,1], hook: [
      [69,69,76,72,69,67], [69,76,81,79,76,72],
      [65,69,72,77,76,72], [67,71,74,79,74,71]
    ] }
  }

  function gain(ctx, out, volume) {
    const g = ctx.createGain()
    g.gain.value = volume
    g.connect(out)
    return g
  }

  const noiseBuffers = new WeakMap()
  function noiseBuffer(ctx) {
    if (noiseBuffers.has(ctx)) return noiseBuffers.get(ctx)
    const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = hiss.getChannelData(0)
    for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1
    noiseBuffers.set(ctx,hiss)
    return hiss
  }
  function instrument(ctx, out) {
    return (type, t, length, volume, from, to=from, attack=.004, decay=.025) => {
      const envelope = gain(ctx, out, 0)
      const g = envelope.gain
      g.setValueAtTime(0,t)
      g.linearRampToValueAtTime(volume,t+attack)
      g.exponentialRampToValueAtTime(volume*decay,t+length*.93)
      g.linearRampToValueAtTime(0,t+length)
      const noise = type==='noise'
      const source = noise ? ctx.createBufferSource() : ctx.createOscillator()
      let pitch
      if (noise) {
        source.buffer = noiseBuffer(ctx)
        source.loop = true
        const filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.Q.value = 1.1
        source.connect(filter).connect(envelope)
        pitch = filter.frequency
      } else {
        source.type = type
        source.connect(envelope)
        pitch = source.frequency
      }
      pitch.setValueAtTime(from,t)
      if (from!==to) pitch.exponentialRampToValueAtTime(to,t+length*.78)
      source.start(t)
      source.stop(t+length)
    }
  }

  async function render(name) {
    const {bpm,roots,minor,hook} = scores[name]
    const rate = 32000, step = 15/bpm, size = Math.round(128*step*rate)
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
    const ctx = new Offline(1, size+rate, rate)
    const play = instrument(ctx,ctx.destination)
    const hard = name==='boss'||name==='drive', bright = name==='stars'
    for (let bar=0; bar<8; bar++) {
      const i = bar%4, root = roots[i], time = n => (16*bar+n)*step
      const chord = [root+12,root+(minor.includes(i)?15:16),root+19]
      const fill = i===3
      for (let beat=0; beat<4; beat++) {
        const t = time(beat*4)
        // Short transient and pitched body of the kick, then an offbeat open hat.
        play('sine',t,.085,hard ? .52 : .4,175,53,.002,.23)
        play('sine',t+.014,.31,.36,72,45,.035,.008)
        play('noise',t,.025,bright ? .13 : .24,3700,800)
        play('noise',t+2*step,.14,.076,9000,6300)
        play('noise',t+3*step,.055,.036,7400)
        if (beat%2) {
          play('triangle',t,.145,.15,230,140)
          for (const offset of [0,.013,.027]) play('noise',t+offset,offset===.027 ? .19 : .047,hard ? .21 : .16,2200,1200)
        }
        if (!bright) {
          // Swell back into the space behind each kick.
          for (const note of [root,root+7,root+12]) {
            const f = hz(note)
            play('sawtooth',t+.025,step*3.7,hard ? .062 : .032,f*.993,f,.09,.3)
            play('triangle',t+.025,step*3.7,.052,f*1.006,f,.085,.26)
          }
        }
      }
      if (fill) for (let n=13; n<16; n++) {
        play('noise',time(n),.08,.025*(n-10),2800,1300)
        play('sine',time(n),.14,.14,220-(n-13)*33,85)
      }
      if (!i) play('noise',time(0),.84,.12,8000,4000,.01)
      const bass = hard ? [0,2,3,5,6,8,10,11,13,14,15] : [0,2,5,6,8,10,13,14]
      for (const n of bass) {
        const f = hz(root-12+(n===3||n===13?12:n===10?7:0))
        const d = step*([0,6,8,10,14].includes(n)?1.86:.96)
        play('triangle',time(n),d,.25,f,f,.012,.26)
        play('sine',time(n),d,.12,f*2,f*2,.008,.1)
        play('sawtooth',time(n),d,hard ? .112 : .036,f*2,f*2,.009,.14)
      }
      for (const n of (bright?[2,6,10,14]:[2,5,10,13])) {
        for (const note of chord) {
          const f = hz(note)
          play('triangle',time(n),.29,.063,f*.997)
          play(bright?'sine':'sawtooth',time(n),.19,.026,f*1.003)
        }
      }
      // Answer the first four bars with a different rhythm and a high counterline.
      const rhythm = bar<4 ? [0,3,6,8,11,14] : [0,2,5,7,10,12]
      hook[i].forEach((note,k) => {
        const t = time(rhythm[k]), f = hz(note)
        play('triangle',t,.31,.12,f,f,.012,.085)
        if (hard) play('sawtooth',t,.22,.064,f*1.004,f,.019,.18)
        else play('sine',t,.21,.058,f*2.004)
        play('sine',t+3*step,.27,.039,f)
        if (bar>=4) play('triangle',t+step,.15,.052,hz(chord[k%3]+12))
      })
    }
    const rendered = await ctx.startRendering()
    const samples = rendered.getChannelData(0)
    // Fold the release tails into the start to keep the loop seamless.
    for (let i=0; i<rate; i++) samples[i] += samples[size+i]
    return samples.slice(0,size)
  }

  const preferences = {}
  let ctx, effects, play, track, wanted, current, held = false
  const loops = new Map()
  let position
  function unlock() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)()
        effects = gain(ctx,ctx.destination,preferences.sound ? 1 : 0)
        play = instrument(ctx,effects)
      }
      if (ctx.state!=='running') ctx.resume().catch(()=>{})
    } catch { /* Games are playable without Web Audio. */ }
  }

  function sync() {
    const name = preferences.music && !held && !document.hidden ? wanted : null
    if (!ctx || name===current) return
    current = name
    if (track) {
      const t = ctx.currentTime
      track.volume.gain.cancelScheduledValues(t)
      track.volume.gain.setTargetAtTime(0,t,.022)
      track.source.stop(t+.13)
      track = null
    }
    if (!name) return
    if (!loops.has(name)) loops.set(name,render(name).then(data=>{
      const buffer = ctx.createBuffer(1,data.length,32000)
      buffer.copyToChannel(data,0)
      return buffer
    }))
    loops.get(name).then(buffer=>{
      if (current!==name || track) return
      const source = ctx.createBufferSource(), volume = gain(ctx,ctx.destination,0)
      track = {source,volume}
      source.buffer = buffer
      source.loop = true
      source.connect(volume)
      volume.gain.setTargetAtTime(.48,ctx.currentTime,.012)
      // Rhythm mode supplies its transport so late rendering and unmuting stay on beat.
      source.start(0,position ? Math.max(0,position())%buffer.duration : 0)
    }).catch(()=>{
      loops.delete(name)
      if (current===name) current = null
    })
  }
  function music(name,clock) {
    position = clock
    wanted = name
    held = false
    sync()
  }
  function hold(value) {
    if (held!==value) { held = value; sync() }
  }
  function quiet() {
    if (!ctx) return
    // Retire all scheduled cues as well, including the long warp and fanfare.
    effects.gain.setTargetAtTime(0,ctx.currentTime,.01)
    effects = gain(ctx,ctx.destination,preferences.sound ? 1 : 0)
    play = instrument(ctx,effects)
  }
  function cue(id, value=0) {
    if (!preferences.sound || document.hidden) return
    if (!ctx) unlock()
    if (!play) return
    const t = ctx.currentTime
    const sweep = (from,to,d,v,type='sine',attack=.006) => play(type,t,d,v,from,to,attack)
    const air = (from,to,d,v,attack) => sweep(from,to,d,v,'noise',attack)
    function sparkle(notes, spacing=.068, v=.105) {
      notes.forEach((note,i)=>{
        const start = t+i*spacing, f = hz(note)
        play('sine',start,.28,v,f)
        play('triangle',start,.115,v*.44,f*2)
      })
    }
    switch(id) {
      case 'select': sparkle([72+value,79+value]); break
      case 'equip': air(460,3100,.23,.15); sparkle([60+value,67+value,72+value]); break
      case 'tick': sweep(490,395,.14,.13,'triangle'); break
      case 'go': sparkle([72,79,84]); break
      case 'warp':
        air(180,4800,1.88,.22,.94)
        sweep(78,680,1.9,.11,'triangle',.67)
        play('sine',t+1.52,.69,.25,155,42)
        break
      case 'boss':
        sweep(180,45,.78,.28,'triangle')
        air(1800,190,.55,.32)
        play('sawtooth',t+.16,.54,.067,112,55)
        break
      case 'jump': air(430,2900,.26,.14); sweep(265,830,.33,.135,'triangle',.07); break
      case 'slide': air(2200,540,.18,.23,.055); break
      case 'duck': air(1350,160,.29,.24); sweep(235,82,.22,.105); break
      case 'star': {
        const note = [72,76,79,81,84,88][value%6]
        sparkle([note,note+7],.057,.082)
        break
      }
      case 'perfect': sparkle([76,79,84],.045,.088); break
      case 'miss': sweep(230,124,.18,.11,'triangle'); break
      case 'hurt': air(1800,160,.24,.27); sweep(240,46,.42,.18,'sawtooth'); break
      case 'hit':
        air(2600,370,.125,.43,.018)
        sweep(230+value*9,52,.21,.31,'triangle',.022)
        if (value%3===0) sparkle([76,81,84],.045,.09)
        break
      case 'shield': air(6600,2300,.43,.36); sparkle([91,86,93,88,96],.052); break
      case 'win': sparkle([72,76,79,84,79,84,88],.115,.14); break
      case 'lose': sparkle([69,67,64,57],.14,.13); break
      case 'card': air(850,5400,.65,.19,.22); sparkle([72,79,84,88,91],.09); break
    }
  }
  for (const key of ['sound','music']) {
    try { preferences[key] = localStorage.getItem('planet-'+key)!=='false' }
    catch { preferences[key] = true }
    const buttons = document.querySelectorAll('[data-audio="'+key+'"]')
    function update() {
      for (const button of buttons) {
        button.setAttribute('aria-pressed',preferences[key])
        button.title = (preferences[key]?'关闭':'开启')+(key==='sound'?'音效':'背景音乐')
      }
    }
    update()
    for (const button of buttons) button.onclick = () => {
      unlock()
      preferences[key] = !preferences[key]
      try { localStorage.setItem('planet-'+key,preferences[key]) } catch {}
      update()
      if (key==='music') sync()
      else { quiet(); cue('select') }
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) quiet()
    sync()
  })
  window.SportsAudio = {unlock, music, hold, cue, quiet}
})()
