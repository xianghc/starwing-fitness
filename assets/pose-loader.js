// Both games share the same on-device model and verified download cache.
(() => {
  'use strict'
  const base = new URL('../',document.currentScript.src)
  const url = path => new URL(path,base).href
  const timeout = '连接超时，请检查网络后重试。已缓存的部分可以继续使用。'
  let attempts = 0

  function limit(job,ms,message,signal) {
    return new Promise((resolve,reject)=>{
      const cancel = () => reject(new DOMException('Cancelled','AbortError'))
      const timer = setTimeout(()=>reject(new Error(message)),ms)
      signal.addEventListener('abort',cancel,{once:true})
      if (signal.aborted) cancel()
      job.then(resolve,reject).finally(()=>{
        clearTimeout(timer)
        signal.removeEventListener('abort',cancel)
      })
    })
  }

  async function verified(bytes,part) {
    if (bytes.length!==part.size) return false
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
    return Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')===part.hash
  }

  async function download(part,cache,signal,progress) {
    const path = url(part.file)
    if (cache) {
      try {
        const hit = await cache.match(path)
        if (hit) {
          const bytes = new Uint8Array(await hit.arrayBuffer())
          if (await verified(bytes,part)) {
            progress(part.size)
            return bytes
          }
          await cache.delete(path)
        }
      } catch { /* Storage may be restricted in private browsing. */ }
    }
    for (let attempt=0;attempt<3;attempt++) {
      if (signal.aborted) throw new DOMException('Cancelled','AbortError')
      const request = new AbortController()
      const abort = () => request.abort()
      signal.addEventListener('abort',abort,{once:true})
      let timer
      const resetTimer = () => {
        clearTimeout(timer)
        timer = setTimeout(abort,20000)
      }
      try {
        resetTimer()
        const res = await fetch(path,{signal:request.signal,cache:attempt?'reload':'default'})
        if (!res.ok) throw new Error('HTTP '+res.status)
        let bytes
        if (res.body?.getReader) {
          bytes = new Uint8Array(part.size)
          const reader = res.body.getReader()
          let offset = 0
          while (true) {
            const {value,done} = await reader.read()
            if (done) break
            resetTimer()
            bytes.set(value,offset)
            offset += value.length
            progress(offset)
          }
          if (offset!==part.size) throw new Error('Incomplete')
        } else bytes = new Uint8Array(await res.arrayBuffer())
        if (!await verified(bytes,part)) throw new Error('Invalid checksum')
        progress(bytes.length)
        if (cache) await cache.put(path,new Response(bytes)).catch(()=>{})
        return bytes
      } catch (err) {
        if (signal.aborted) throw err
        if (attempt===2) throw new Error('识别文件下载中断，请切换网络或重试。')
        progress(0,true)
      } finally {
        clearTimeout(timer)
        signal.removeEventListener('abort',abort)
      }
    }
  }

  async function binaries(files,signal,report) {
    const compressed = typeof DecompressionStream==='function'
    const sets = files.map(file=>compressed ? file.parts.map(part=>({
      ...part,file:'assets/pose-pack/'+part.hash.slice(0,16)+'.bin'
    })) : [file])
    const queue = sets.flat()
    const total = queue.reduce((sum,p)=>sum+p.size,0)
    let cache
    if (compressed) {
      try { cache = await caches.open('starwing-pose-v1') } catch {}
    }
    let loaded = 0, index = 0
    report(0,total)
    async function worker() {
      while (index<queue.length) {
        const part = queue[index++]
        let previous = 0
        part.bytes = await download(part,cache,signal,(count,retry)=>{
          loaded += count-previous
          previous = count
          report(loaded,total,retry)
        })
      }
    }
    await Promise.all([worker(),worker(),worker()])
    return Promise.all(sets.map(async (parts,i)=>{
      if (!compressed) return parts[0].bytes
      const stream = new Blob(parts.map(p=>p.bytes)).stream().pipeThrough(new DecompressionStream('gzip'))
      const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
      if (bytes.length!==files[i].size) throw new Error('解压失败，请重新加载。')
      return bytes
    }))
  }

  async function load(container,signal,options={}) {
    container.innerHTML = '<div class="pose-load"><strong role="status">正在连接动作识别引擎</strong><progress max="100" aria-label="识别文件下载进度"></progress><span></span><small></small></div>'
    const [status,bar,info,note] = container.firstElementChild.children
    const begin = performance.now()
    let last = begin, retrying = 0
    const tick = () => {
      const now = performance.now()
      const tip = now<retrying ? '网络波动，自动重试中' :
        now-last>8000 ? '网络较慢，可先用触屏试玩' : '画面只在本机处理'
      note.textContent = tip+' · '+Math.round((now-begin)/1000)+' 秒'
    }
    tick()
    const clock = setInterval(tick,500)
    const report = (loaded,total,retry) => {
      if (retry) retrying = performance.now()+3500
      last = performance.now()
      const percent = Math.floor(loaded*100/total)
      bar.value = percent
      status.textContent = '准备体感文件　'+percent+'%'
      info.textContent = (loaded/1e6).toFixed(1)+' / '+(total/1e6).toFixed(1)+' MB'
    }
    let wasmURL, abandoned = false
    try {
      if (!window.WebAssembly || !window.crypto?.subtle) throw new Error('请用新版浏览器通过 HTTPS 打开游戏。')
      const library = url('vendor/vision_bundle.js')+(attempts++?'?retry='+attempts:'')
      const [api,manifest] = await limit(Promise.all([
        import(library),
        fetch(url('assets/pose-pack/index.json'),{signal}).then(r=>r.json())
      ]),30000,timeout,signal)
      const files = await api.FilesetResolver.forVisionTasks(url('vendor/wasm'))
      const wasm = files.wasmBinaryPath.includes('nosimd') ? manifest.plain : manifest.simd
      const [binary,model] = await limit(binaries([wasm,manifest.pose],signal,report),180000,timeout,signal)
      status.textContent = '正在启动动作识别'
      info.textContent = '文件已就绪，请正对镜头站好'
      bar.removeAttribute('value')
      wasmURL = URL.createObjectURL(new Blob([binary],{type:'application/wasm'}))
      const ready = api.PoseLandmarker.createFromOptions({...files,wasmBinaryPath:wasmURL},{
        baseOptions:{modelAssetBuffer:model,delegate:'CPU'},
        runningMode:'VIDEO',numPoses:1,...options
      })
      ready.then(model=>{ if (abandoned) model.close() },()=>{})
      return await limit(ready,35000,'识别引擎启动超时，请重试或换用新版浏览器。',signal)
    } catch (error) {
      abandoned = true
      if (signal.aborted) throw error
      const message = /^[\u4e00-\u9fff]/.test(error.message) ? error.message :
        wasmURL ? '识别引擎启动失败，请重试或换用新版浏览器。' : '识别文件加载失败，请检查网络后重试。'
      throw new Error(message)
    } finally {
      clearInterval(clock)
      if (wasmURL) URL.revokeObjectURL(wasmURL)
    }
  }
  window.PoseLoader = {load}
})()
