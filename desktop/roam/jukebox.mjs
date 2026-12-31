// Jukebox renderer + WebAudio beat onset detector + optional Windows system audio sway.
const api = window.jukeboxApi

const FALLBACK_RABBIT_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="36" r="18" fill="#2b242f" stroke="#ff8fb1" stroke-width="2"/><ellipse cx="16" cy="24" rx="6" ry="15" transform="rotate(-24 16 24)" fill="#2b242f" stroke="#ff8fb1" stroke-width="1.5"/><ellipse cx="48" cy="24" rx="6" ry="15" transform="rotate(24 48 24)" fill="#2b242f" stroke="#ff8fb1" stroke-width="1.5"/><circle cx="25" cy="34" r="3.5" fill="#e6285a"/><circle cx="39" cy="34" r="3.5" fill="#e6285a"/><circle cx="24" cy="33" r="1.2" fill="#fff"/><circle cx="38" cy="33" r="1.2" fill="#fff"/><path d="M29 41 Q32 44 35 41" fill="none" stroke="#ffb7ce" stroke-width="1.8" stroke-linecap="round"/></svg>',
  )

const flankRabbits = [...document.querySelectorAll('.flank-rabbit')]
for (const img of document.querySelectorAll('.rabbit-img')) {
  img.addEventListener('error', () => {
    if (img.src !== FALLBACK_RABBIT_SVG) img.src = FALLBACK_RABBIT_SVG
  })
}
let rabbitHopTimer = 0
function pulseRabbits() {
  for (const r of flankRabbits) r.classList.add('hop')
  clearTimeout(rabbitHopTimer)
  rabbitHopTimer = setTimeout(() => {
    for (const r of flankRabbits) r.classList.remove('hop')
  }, 110)
}

const nowTitle = document.getElementById('nowTitle')
const beatBadge = document.getElementById('beatBadge')
const beatBar = document.getElementById('beatBar')
const curTime = document.getElementById('curTime')
const durTime = document.getElementById('durTime')
const seekBar = document.getElementById('seekBar')
const volBar = document.getElementById('volBar')
const volVal = document.getElementById('volVal')
const playBtn = document.getElementById('playBtn')
const stopBtn = document.getElementById('stopBtn')
const prevBtn = document.getElementById('prevBtn')
const nextBtn = document.getElementById('nextBtn')
const loopBtn = document.getElementById('loopBtn')
const closeBtn = document.getElementById('closeBtn')
const styleBar = document.getElementById('styleBar')
const fileInput = document.getElementById('fileInput')
const builtinList = document.getElementById('builtinList')
const localList = document.getElementById('localList')
const subStatus = document.getElementById('subStatus')

const STYLES = ['singVocal', 'singKeys', 'singDrums', 'singGuitar']
let styleMode = 'singVocal'
let activeStyle = 'singVocal'
let singleLoop = false
let baseVolume = 0.75
let ducking = false
let tracks = [] // { id, name, url, builtin, playable }
let currentIndex = -1
let styleTimer = 0
let seeking = false

const audio = new Audio()
audio.crossOrigin = 'anonymous'
audio.volume = baseVolume

// WebAudio onset detector for jukebox audio
let actx = null
let analyser = null
let sourceNode = null
let freqData = null
let prevSpec = null
let fluxHistory = []
let lastBeatAt = 0

function ensureAudioGraph() {
  if (actx) {
    if (actx.state === 'suspended') actx.resume().catch(() => {})
    return
  }
  actx = new AudioContext()
  analyser = actx.createAnalyser()
  analyser.fftSize = 512
  analyser.smoothingTimeConstant = 0.55
  sourceNode = actx.createMediaElementSource(audio)
  sourceNode.connect(analyser)
  analyser.connect(actx.destination)
  freqData = new Uint8Array(analyser.frequencyBinCount)
  prevSpec = new Float32Array(analyser.frequencyBinCount)
}

function fmt(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return m + ':' + String(s).padStart(2, '0')
}

function applyVolume() {
  audio.volume = Math.max(0, Math.min(1, baseVolume * (ducking ? 0.7 : 1)))
}

function pickStyle() {
  if (styleMode !== 'random') return styleMode
  const others = STYLES.filter((s) => s !== activeStyle)
  return others[Math.floor(Math.random() * others.length)]
}

function reportState() {
  const playing = !audio.paused && !!audio.src && currentIndex >= 0
  api?.state({
    playing,
    style: activeStyle,
    title: currentIndex >= 0 && tracks[currentIndex] ? tracks[currentIndex].name : '',
  })
  playBtn.textContent = playing ? '⏸ 暂停' : '▶ 播放'
  beatBadge.textContent = playing ? '演出中' : swayActive ? '听歌摇摆' : '待机'
}

function scheduleRandomStyle() {
  clearInterval(styleTimer)
  if (styleMode !== 'random') return
  styleTimer = setInterval(() => {
    if (!audio.paused && currentIndex >= 0) {
      activeStyle = pickStyle()
      reportState()
    }
  }, 14000)
}

function renderLists() {
  builtinList.innerHTML = ''
  localList.innerHTML = ''
  const builtins = tracks.filter((t) => t.builtin)
  const locals = tracks.filter((t) => !t.builtin)
  for (const t of builtins) {
    const idx = tracks.indexOf(t)
    const row = document.createElement('div')
    row.className = 'track' + (t.playable ? '' : ' locked') + (idx === currentIndex ? ' active' : '')
    row.innerHTML = `<span class="name"></span><span class="tag"></span>`
    row.querySelector('.name').textContent = t.name
    row.querySelector('.tag').textContent = t.playable ? '内置' : '08 制作中'
    if (t.playable) row.onclick = () => playTrack(idx)
    builtinList.append(row)
  }
  for (const t of locals) {
    const idx = tracks.indexOf(t)
    const row = document.createElement('div')
    row.className = 'track' + (idx === currentIndex ? ' active' : '')
    row.innerHTML = `<span class="name"></span><span class="tag">本地</span>`
    row.querySelector('.name').textContent = t.name
    row.onclick = () => playTrack(idx)
    localList.append(row)
  }
}

function initTracks(privateSongs = []) {
  // Clean up prior object URLs if re-initialized
  tracks = []
  if (Array.isArray(privateSongs) && privateSongs.length) {
    for (const s of privateSongs) {
      tracks.push({ id: s.id, name: s.title, url: s.url, builtin: true, playable: true })
    }
  } else {
    tracks.push(
      { id: 'slot1', name: '小梵新歌 · 敬请期待 01', url: '', builtin: true, playable: false },
      { id: 'slot2', name: '小梵新歌 · 敬请期待 02', url: '', builtin: true, playable: false },
      { id: 'slot3', name: '小梵新歌 · 敬请期待 03', url: '', builtin: true, playable: false },
    )
  }
  renderLists()
}

function playableIndices() {
  return tracks.map((t, i) => (t.playable ? i : -1)).filter((i) => i >= 0)
}

function playTrack(index) {
  const t = tracks[index]
  if (!t || !t.playable || !t.url) return
  ensureAudioGraph()
  currentIndex = index
  activeStyle = pickStyle()
  audio.src = t.url
  audio.loop = singleLoop
  applyVolume()
  nowTitle.textContent = t.name
  renderLists()
  audio.play().then(
    () => {
      scheduleRandomStyle()
      reportState()
    },
    () => {
      subStatus.textContent = '音频解码失败，请换一首常见格式（MP3/WAV/OGG/M4A）'
      reportState()
    },
  )
}

function stopPlayback() {
  clearInterval(styleTimer)
  audio.pause()
  audio.currentTime = 0
  beatBar.style.width = '0%'
  reportState()
}

function stepTrack(dir) {
  const list = playableIndices()
  if (!list.length) return
  const pos = list.indexOf(currentIndex)
  const next = pos < 0 ? list[0] : list[(pos + dir + list.length) % list.length]
  playTrack(next)
}

playBtn.onclick = () => {
  if (currentIndex < 0) {
    const list = playableIndices()
    if (list.length) playTrack(list[0])
    else subStatus.textContent = '请先点「添加本地歌曲」选择你的音乐文件'
    return
  }
  if (audio.paused) {
    ensureAudioGraph()
    audio.play().then(() => {
      scheduleRandomStyle()
      reportState()
    }, () => {})
  } else {
    audio.pause()
    reportState()
  }
}

stopBtn.onclick = stopPlayback
prevBtn.onclick = () => stepTrack(-1)
nextBtn.onclick = () => stepTrack(1)
loopBtn.onclick = () => {
  singleLoop = !singleLoop
  audio.loop = singleLoop
  loopBtn.setAttribute('aria-pressed', String(singleLoop))
}
closeBtn.onclick = () => api?.hide()

volBar.oninput = () => {
  baseVolume = Number(volBar.value) / 100
  volVal.textContent = volBar.value + '%'
  applyVolume()
}

seekBar.oninput = () => {
  seeking = true
}
seekBar.onchange = () => {
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    audio.currentTime = (Number(seekBar.value) / 1000) * audio.duration
  }
  seeking = false
}

styleBar.onclick = (e) => {
  const b = e.target.closest('[data-style]')
  if (!b) return
  styleMode = b.dataset.style
  for (const x of styleBar.querySelectorAll('[data-style]')) {
    x.setAttribute('aria-pressed', String(x === b))
  }
  activeStyle = pickStyle()
  if (!audio.paused && currentIndex >= 0) {
    scheduleRandomStyle()
    reportState()
  }
}

fileInput.onchange = () => {
  const files = [...(fileInput.files || [])]
  if (!files.length) return
  let firstAdded = -1
  for (const f of files) {
    const url = URL.createObjectURL(f)
    const cleanName = f.name.replace(/\.[^.]+$/, '')
    const idx = tracks.length
    tracks.push({ id: 'local_' + idx, name: cleanName, url, builtin: false, playable: true })
    if (firstAdded < 0) firstAdded = idx
  }
  fileInput.value = ''
  renderLists()
  if (audio.paused && firstAdded >= 0) playTrack(firstAdded)
}

audio.addEventListener('timeupdate', () => {
  if (!seeking && Number.isFinite(audio.duration) && audio.duration > 0) {
    seekBar.value = String(Math.round((audio.currentTime / audio.duration) * 1000))
    curTime.textContent = fmt(audio.currentTime)
    durTime.textContent = fmt(audio.duration)
  }
})
audio.addEventListener('ended', () => {
  if (!singleLoop) stepTrack(1)
})

// ---- Optional Windows System Loopback Music Sway ----
let swayEnabled = false
let swayActive = false
let loopCtx = null
let loopAnalyser = null
let loopStream = null
let loopFreq = null
let loopPrev = null
let loopFluxHist = []
let musicStartAt = 0
let lastSoundAt = 0
let lastLoopBeatAt = 0

function stopLoopback() {
  if (loopStream) {
    for (const t of loopStream.getTracks()) t.stop()
    loopStream = null
  }
  if (loopCtx) {
    loopCtx.close().catch(() => {})
    loopCtx = null
  }
  loopAnalyser = null
  if (swayActive) {
    swayActive = false
    api?.swayState(false)
  }
  musicStartAt = 0
  lastSoundAt = 0
  reportState()
}

async function startLoopback() {
  if (loopStream) return
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: true })
    for (const vt of stream.getVideoTracks()) vt.stop()
    const audioTracks = stream.getAudioTracks()
    if (!audioTracks.length) throw Error('未能获取系统音频流')
    loopStream = stream
    loopCtx = new AudioContext()
    loopAnalyser = loopCtx.createAnalyser()
    loopAnalyser.fftSize = 512
    loopAnalyser.smoothingTimeConstant = 0.55
    const src = loopCtx.createMediaStreamSource(new MediaStream(audioTracks))
    src.connect(loopAnalyser)
    loopFreq = new Uint8Array(loopAnalyser.frequencyBinCount)
    loopPrev = new Float32Array(loopAnalyser.frequencyBinCount)
    loopFluxHist = []
    musicStartAt = 0
    lastSoundAt = 0
    audioTracks[0].onended = () => {
      if (swayEnabled) {
        swayEnabled = false
        stopLoopback()
        api?.swayError('系统音频捕获已中断')
      }
    }
  } catch (err) {
    swayEnabled = false
    stopLoopback()
    api?.swayError('无法监听系统音乐：' + (err?.message || '权限或音频设备不可用'))
  }
}

function analyzeFlux(an, freq, prev, hist) {
  an.getByteFrequencyData(freq)
  // Focus on bass & kick band (bins 2..36) for rhythm onset
  let flux = 0
  let energy = 0
  for (let i = 2; i < 36; i++) {
    const v = freq[i] / 255
    energy += v
    const d = v - prev[i]
    if (d > 0) flux += d
    prev[i] = v
  }
  energy /= 34
  hist.push(flux)
  if (hist.length > 28) hist.shift()
  const avg = hist.reduce((a, b) => a + b, 0) / Math.max(1, hist.length)
  return { flux, avg, energy }
}

// Unified 30fps analysis loop for both jukebox playback and system loopback
setInterval(() => {
  const now = performance.now()
  const jukeboxPlaying = !audio.paused && !!audio.src && currentIndex >= 0
  if (jukeboxPlaying && analyser) {
    const { flux, avg, energy } = analyzeFlux(analyser, freqData, prevSpec, fluxHistory)
    beatBar.style.width = Math.min(100, Math.round(energy * 165)) + '%'
    if (flux > Math.max(0.45, avg * 1.48) && energy > 0.08 && now - lastBeatAt > 240) {
      lastBeatAt = now
      pulseRabbits()
      api?.beat(Math.min(1, flux / 3))
    }
    if (swayActive) {
      swayActive = false
      api?.swayState(false)
    }
    return
  }
  if (swayEnabled && loopAnalyser) {
    const { flux, avg, energy } = analyzeFlux(loopAnalyser, loopFreq, loopPrev, loopFluxHist)
    const audible = energy > 0.055
    if (audible) {
      lastSoundAt = now
      if (!musicStartAt) musicStartAt = now
      if (!swayActive && now - musicStartAt >= 4000) {
        swayActive = true
        api?.swayState(true)
        reportState()
      }
      if (swayActive && flux > Math.max(0.42, avg * 1.46) && now - lastLoopBeatAt > 250) {
        lastLoopBeatAt = now
        api?.beat(Math.min(1, flux / 3))
      }
    } else if (lastSoundAt && now - lastSoundAt >= 6000) {
      musicStartAt = 0
      if (swayActive) {
        swayActive = false
        api?.swayState(false)
        reportState()
      }
    }
  }
}, 33)

api?.receive((key, arg) => {
  if (key === 'init') {
    initTracks(arg?.privateSongs || [])
  } else if (key === 'duck') {
    ducking = !!arg
    applyVolume()
  } else if (key === 'sway') {
    swayEnabled = !!arg
    if (swayEnabled) startLoopback()
    else stopLoopback()
  } else if (key === 'stop') {
    stopPlayback()
  }
})

initTracks([])
api?.ready()
