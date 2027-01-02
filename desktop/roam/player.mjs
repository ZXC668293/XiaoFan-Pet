import { legs, direction, bound, ground, size } from '../../tools/fan/directions.mjs'
import { night } from '../../preview/scenery.ts'
import { newTake, sample, requestTurn, matchStep, label, hz, peak } from './take.mjs'
import { dropY, newLift, liftNext, liftOffset, liftRate } from './perform.mjs'
import track from './heart-track.json' with { type: 'json' }
import cup from './cup-track.json' with { type: 'json' }
import gestures from './gestures.json' with { type: 'json' }
import { showInvitation } from './invitation.mjs'
import { dialogue, margin } from './dialogue.mjs'
import { voicePlayer } from './speech.mjs'
import { sheet, planStride, planTour, feet, vectors, titles } from './stride.mjs'
import { shine } from './spark.mjs'
import {
  drawOrbit,
  sleepHeadAnchor,
  drawDrinkPrompt,
  hitDrinkPrompt,
  drawGoddessAuraBack,
  drawGoddessAuraFront,
  drawSkinActionAccent,
} from './overlays.mjs'

const native = window.roam
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const stage = document.querySelector('#stage')
const pet = document.getElementById('fan')

// Apply to the character canvas only. Bubbles, menu controls and hit masks
// live outside it. Keep the action transition from overriding a faded pet.
function setPetTransparency(percent) {
  if (!Number.isFinite(percent)) return
  const fade = Math.max(0, Math.min(80, Math.round(percent)))
  if (fade) pet.style.setProperty('opacity', String((100 - fade) / 100), 'important')
  else pet.style.removeProperty('opacity')
}
// Performance: never request willReadFrequently — hit-testing uses precomputed
// bitmasks, never getImageData, so keeping the canvas GPU/compositor-friendly avoids stalls.
const host = pet.getContext('2d')
const speech = voicePlayer(
  './voices/',
  __VOICE_SET__,
  status,
  __VOICE_DURATIONS__,
  (active) => {
    if (native?.voiceActive) native.voiceActive(active)
    if (window.__FAN_ON_VOICE__) window.__FAN_ON_VOICE__(active)
  },
)
const bubble = dialogue(stage || document.body, !!native, speech)
if (native) Object.assign(pet.style, { position: 'absolute', top: margin + 'px', left: '0' })

// Single VP9 decoder element to keep Chromium video frame pools bounded.
const video = document.createElement('video')
video.muted = true
video.playsInline = true
video.preload = 'auto'
video.addEventListener('error', () => {
  if (!video.error || !video.hasAttribute('src')) return
  status('片段读取失败 · ' + video.dataset.action)
  failure = true
})

function decodeMaskMap(obj) {
  const out = {}
  for (const [k, data] of Object.entries(obj || {})) {
    const raw = atob(data)
    const arr = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i)
    out[k] = arr
  }
  return out
}

const defaultMasks = decodeMaskMap(__MASKS__)
let masks = defaultMasks
let silhouette = new Uint8Array(0),
  offset = 0

const defaultBase = './clips/'
const defaultClips = {
  ...Object.fromEntries(Object.entries(gestures).map(([key, item]) => [key, defaultBase + item.stem + '.webm'])),
  yawn: defaultBase + '31-Yawn.webm',
  sleep: defaultBase + '32-Sleep.webm',
  wake: defaultBase + '33-Wake.webm',
  heart: defaultBase + '35-Heart.webm',
  turn: defaultBase + '15-Turn.webm',
  idle: defaultBase + 'idle.webm',
  pat: defaultBase + 'pat.webm',
  sip: defaultBase + '05-Sip-v3.webm',
  look: defaultBase + '28-LookV2.webm',
  tipsy: defaultBase + '26-Tipsy.webm',
  entry: defaultBase + '30-Entry.webm',
  jealous: defaultBase + 'jealous.webm',
  call: defaultBase + 'call.webm',
}

// Active skin state (default "fan" uses original ./clips/ untouched)
let skin = {
  id: 'fan',
  baseUrl: defaultBase,
  hasStride: true,
  hasWalk: false,
  clips: null,
  theme: 'default',
}

function skinHasAction(key) {
  if (skin.id === 'fan' || !skin.clips) return !!defaultClips[key]
  return !!skin.clips[key]
}

function clipUrlFor(key) {
  if (skin.id === 'fan' || !skin.clips) return defaultClips[key] || defaultBase + key + '.webm'
  if (skin.clips[key]) return skin.baseUrl + skin.clips[key]
  if (skin.clips.idle) return skin.baseUrl + skin.clips.idle
  return defaultClips.idle
}

const SKIN_ACTION_LABELS = {
  goddess: {
    singVocal: '圣咏主唱',
    singKeys: '古希腊金竖琴',
    musicSway: '圣光轻摇',
    cheersPose: '圣光共饮',
    openArms: '羽翼怀抱',
    offer: '丰饶赐福',
    heart: '静谧祈愿',
    smile: '温柔垂眸',
    wave: '圣光挥手',
    pat: '垂首受抚',
    sip: '轻抿甘露',
    look: '圣洁凝视',
    savor: '甘露回味',
    sober: '清泉醒神',
    starPick: '捧星赐愿',
    snowWish: '圣夜星愿',
    teaseStep: '轻羽靠近',
    cheerJump: '圣光欢欣',
    magicKey: '圣域金钥',
    pointerHug: '轻护光标',
    peek: '羽翼轻掩',
    paint: '描绘星轨',
    greet: '圣光迎候',
    glare: '轻嗔别过头',
    wink: '圣光微眨',
    snuggle: '羽翼轻拥',
    jealous: '微嗔吃醋',
    poke: '轻触脸颊',
  },
  original: {
    singVocal: '驻唱主唱',
    musicSway: '微醺轻摇',
    toast: '举杯敬酒',
    cheersPose: '魅惑碰杯',
    toastCheer: '举杯比耶',
    openArms: '微醺邀舞',
    smile: '托腮坏笑',
    shush: '嘘·心火保密',
    heart: '魔焰送心',
    pat: '享受摸头',
    sip: '仰头小酌',
    look: '歪头眨眼',
    tipsy: '微醺摇晃',
    savor: '闭眼品酒',
    sober: '微醺回神',
    glare: '叉腰赌气',
    wink: '眨眼暗号',
    snuggle: '撒娇贴贴',
    jealous: '叉腰吃醋',
    poke: '戳脸吃惊',
    glassTrick: '酒诡倒扣杯',
    magicKey: '万魔殿金钥',
    peek: '指缝偷看',
    teaseStep: '吧台贴近',
    starPick: '恶魔摘星',
    cheerJump: '微醺欢呼',
  },
}

function actionDisplayLabel(key) {
  return SKIN_ACTION_LABELS[skin.id]?.[key] || gestures[key]?.label || ''
}

function resolveJukeboxClip(style) {
  if (skinHasAction(style)) return style
  if ((style === 'singGuitar' || style === 'singKeys') && skinHasAction('singKeys')) return 'singKeys'
  if (skinHasAction('singVocal')) return 'singVocal'
  if (skinHasAction('musicSway')) return 'musicSway'
  return 'idle'
}

function applySkin(desc, announce = false, playNow = true) {
  if (!desc || desc.id === 'fan' || desc.status !== 'ready') {
    skin = { id: 'fan', baseUrl: defaultBase, hasStride: true, hasWalk: false, clips: null, theme: 'default' }
    masks = defaultMasks
  } else {
    skin = {
      id: desc.id,
      baseUrl: desc.baseUrl,
      hasStride: false,
      hasWalk: !!(desc.clips?.walkLeft && desc.clips?.walkRight),
      clips: desc.clips,
      theme: desc.theme || 'default',
    }
    masks = desc.masks ? decodeMaskMap(desc.masks) : defaultMasks
  }
  bubble.setSkin(skin.theme)
  if (!skin.hasStride && !skin.hasWalk && mode !== 'off') mode = 'off'
  if (current) {
    current.removeAttribute('src')
    current.load()
  }
  if (playNow) {
    if (jukeboxState.playing) {
      startJukeboxPerformance(false)
      if (announce) bubble.say('skinSwitch')
    } else {
      play('idle', announce ? 'skinSwitch' : 'quiet')
      if (announce) bubble.say('skinSwitch')
    }
  }
}

let frame = 0,
  frameIsRaf = false,
  current,
  at,
  w,
  area,
  route,
  generation = 0,
  hit = false,
  drag = false,
  pointer,
  ready = false
let take = null,
  baseline = 0,
  choosing = false
let mode = 'off',
  alarm = 0,
  paused = false,
  failure = false
let selftestMode = false
let gpuAccel = false

// 0.3.0 settings & autonomous schedulers
let shortIdleEnabled = true
let neglectSleepEnabled = true
let drinkPromptEnabled = true
let shortIdleTimer = 0
let lastShortIdleKey = ''
let lastInteractionAt = performance.now()
let neglectTimer = 0

// Sleep glasses & wake scatter animation state
let sleepStartAt = 0
let wakeScatterAt = 0

// Timed drink request state
let drinkTimer = 0
let drinkAsking = false
let drinkAskStartedAt = 0
let drinkTimeoutId = 0
let tipsySwayUntil = 0

// Fling physics & dizzy stars state
let fling = null
let flingFrame = 0
let dizzyUntil = 0
let dizzyAnchor = [384, 72]
let dragSamples = []
let dragTilt = 0

// Beat squash pulse & jukebox / system music sway state
let beatPulseAt = -1000
let jukeboxState = { playing: false, style: 'singVocal' }
let swayActive = false

// Simple horizontal walker for non-stride skins (e.g. original, goddess)
let skinWalk = null
let skinWalkFrame = 0

// Farewell exit animation state
let farewellActive = false
let farewellStartAt = 0

// Performance: coalesced native window placement & same-frame render skip
let pendingPlace = null
let placeRaf = 0
let lastRenderSig = ''
let perfDraws = 0
let perfSkips = 0

const SHORT_IDLE_POOL = ['stretch', 'sip', 'popcorn', 'diary', 'teaseStep', 'savor', 'wink', 'singAlong']
const SKIN_SHORT_IDLE_POOLS = {
  original: ['sip', 'toast', 'smile', 'wink', 'savor', 'glassTrick', 'teaseStep', 'shush'],
  goddess: ['offer', 'starPick', 'paint', 'savor', 'wink', 'heart', 'smile', 'wave'],
}
const names = ['向右', '向左', '向前', '往远处', '右下', '左下', '右上', '左上']

function status(msg) {
  if (native) native.status(msg)
  else {
    const el = document.querySelector('#state')
    if (el) el.textContent = msg
  }
}

function noteInteraction() {
  lastInteractionAt = performance.now()
}

function scheduleVideoFrame(el, cb) {
  if (typeof el.requestVideoFrameCallback === 'function') {
    frameIsRaf = false
    frame = el.requestVideoFrameCallback(cb)
  } else {
    // Fallback for older Android WebViews (API 26-29) lacking requestVideoFrameCallback
    frameIsRaf = true
    frame = requestAnimationFrame((now) => cb(now, { mediaTime: el.currentTime }))
  }
}

function cancelVideoFrame(el) {
  if (!frame) return
  if (frameIsRaf) cancelAnimationFrame(frame)
  else if (el && typeof el.cancelVideoFrameCallback === 'function') el.cancelVideoFrameCallback(frame)
  frame = 0
}

function frameSize() {
  const maxDpr = native && !gpuAccel ? 1.5 : 2
  const r = Math.min(devicePixelRatio || 1, maxDpr) * w
  pet.width = pet.height = Math.round(r)
  pet.style.width = pet.style.height = w + 'px'
  host.imageSmoothingQuality = 'medium'
  lastRenderSig = ''
}

function flushPlace() {
  placeRaf = 0
  if (!pendingPlace) return
  const p = pendingPlace
  pendingPlace = null
  if (native) native.place(p)
}

function position(p, immediate = false) {
  at = p
  bubble.place(at, w, area)
  if (native) {
    if (immediate) {
      if (placeRaf) {
        cancelAnimationFrame(placeRaf)
        placeRaf = 0
      }
      pendingPlace = null
      native.place(p)
    } else {
      pendingPlace = p
      if (!placeRaf) placeRaf = requestAnimationFrame(flushPlace)
    }
  } else {
    pet.style.transform = 'translate3d(' + (p.x - w * 0.5) + 'px,' + (p.y - (w * ground) / size) + 'px,0)'
  }
}

function media(key) {
  const url = clipUrlFor(key)
  if (video.dataset.action !== key || video.dataset.url !== url || !video.hasAttribute('src')) {
    video.dataset.action = key
    video.dataset.url = url
    video.src = url
  } else if (video.currentTime) {
    video.currentTime = 0
  }
  return video
}

function activeSkinAccent(actKey) {
  if (skin.id === 'original') {
    if (actKey === 'heart' || actKey === 'snuggle') return 'originalHeart'
    if (actKey === 'cheersPose' || actKey === 'toastCheer' || actKey === 'magicKey' || (actKey === 'toast' && clinkAt >= 0))
      return 'originalCheers'
  } else if (skin.theme === 'goddess') {
    if (actKey === 'offer' || actKey === 'cheersPose' || actKey === 'starPick' || actKey === 'openArms' || actKey === 'magicKey' || actKey === 'paint')
      return 'goddessBless'
  }
  return ''
}

function hasDynamicOverlay(now) {
  if (skin.theme === 'goddess') return true
  const actKey = current?.dataset.action
  if (actKey === 'sleep' || actKey === 'toast' || activeSkinAccent(actKey)) return true
  if (actKey === 'wake' && wakeScatterAt && now - wakeScatterAt < 460) return true
  if (drinkAsking) return true
  if (drag && !skin.hasStride) return true
  if (Math.abs(dragTilt) > 0.002) return true
  if (now < dizzyUntil) return true
  if (now < tipsySwayUntil) return true
  if (now - beatPulseAt < 150) return true
  if (farewellActive) return true
  return false
}

function render(el, stamp = el.currentTime, footOffset = 0) {
  if (el.readyState < 2) return
  const actKey = el.dataset.action
  const m = masks[actKey] || masks.idle || defaultMasks.idle
  silhouette = m
  const fIdx = Math.round(stamp * 24)
  offset = Math.min(Math.max(0, fIdx) * 512, Math.max(0, silhouette.length - 512))
  const now = performance.now()
  const basePx = Math.round((footOffset * pet.height) / size)
  const sig = `${skin.id}|${actKey}|${offset}|${basePx}`
  if (!hasDynamicOverlay(now) && sig === lastRenderSig) {
    perfSkips++
    return
  }
  lastRenderSig = sig
  perfDraws++
  baseline = basePx

  // Compute subtle beat squash or tipsy wobble transform
  let scaleY = 1
  let scaleX = 1
  let rot = 0
  const beatAge = now - beatPulseAt
  if (beatAge >= 0 && beatAge < 130 && !reduced.matches) {
    const t = Math.sin((beatAge / 130) * Math.PI)
    scaleY = 1 - 0.038 * t
    scaleX = 1 + 0.024 * t
  }
  if (now < tipsySwayUntil && !reduced.matches) {
    const rem = Math.min(1, (tipsySwayUntil - now) / 1000)
    rot = Math.sin(now * 0.0085) * 0.045 * rem
  }
  if (!reduced.matches) {
    if (drag && !skin.hasStride) {
      rot += dragTilt + Math.sin(now * 0.011) * 0.032
      scaleY *= 1.022
      scaleX *= 0.985
    } else if (Math.abs(dragTilt) > 0.002) {
      dragTilt *= 0.82
      rot += dragTilt
    } else {
      dragTilt = 0
    }
  }

  host.clearRect(0, 0, pet.width, pet.height)
  if (skin.theme === 'goddess') {
    drawGoddessAuraBack(host, pet.width, now, reduced.matches)
  }
  host.save()
  if (scaleX !== 1 || scaleY !== 1 || rot !== 0) {
    const pivotX = pet.width * 0.5
    const pivotY = drag && !skin.hasStride ? (pet.height * 175) / 768 : (pet.height * 695) / 768 + baseline
    host.translate(pivotX, pivotY)
    if (rot) host.rotate(rot)
    host.scale(scaleX, scaleY)
    host.translate(-pivotX, -pivotY)
  }
  host.drawImage(el, 0, baseline, pet.width, pet.height)
  host.restore()
  if (skin.theme === 'goddess') {
    drawGoddessAuraFront(host, pet.width, now, reduced.matches)
  }
  const accent = activeSkinAccent(actKey)
  if (accent) {
    drawSkinActionAccent(host, pet.width, accent, now, reduced.matches)
  }

  // Draw active canvas overlays on top
  if (actKey === 'sleep') {
    const [ax, ay] = sleepHeadAnchor(fIdx, skin.id)
    const fade = Math.min(1, (now - sleepStartAt) / 450)
    drawOrbit(host, pet.width, {
      kind: 'glasses',
      cx: ax,
      cy: Math.max(46, ay + 6),
      nowMs: now,
      periodMs: 3000,
      fade,
      reduced: reduced.matches,
    })
  } else if (actKey === 'wake' && wakeScatterAt && now - wakeScatterAt < 450) {
    const scatter = (now - wakeScatterAt) / 450
    const [ax, ay] = sleepHeadAnchor(0, skin.id)
    drawOrbit(host, pet.width, {
      kind: 'glasses',
      cx: ax,
      cy: Math.max(46, ay + 6),
      nowMs: now,
      periodMs: 3000,
      fade: 1,
      scatter,
      reduced: reduced.matches,
    })
  }

  if (now < dizzyUntil) {
    const fade = Math.min(1, (dizzyUntil - now) / 260)
    drawOrbit(host, pet.width, {
      kind: 'stars',
      cx: dizzyAnchor[0],
      cy: dizzyAnchor[1],
      nowMs: now,
      periodMs: 1150,
      fade,
      reduced: reduced.matches,
    })
  }

  if (drinkAsking && actKey === 'idle') {
    const prog = (now - drinkAskStartedAt) / 20000
    drawDrinkPrompt(host, pet.width, now, prog, reduced.matches)
  }

  if (!ready) {
    ready = true
    if (native) native.ready()
  }
}

function clearDrinkAsk() {
  drinkAsking = false
  clearTimeout(drinkTimeoutId)
  drinkTimeoutId = 0
}

function scheduleDrinkPrompt() {
  clearTimeout(drinkTimer)
  if (!drinkPromptEnabled || selftestMode || paused || choosing) return
  const delay = 180000 + Math.random() * 180000 // 3–6 minutes
  drinkTimer = setTimeout(() => {
    if (
      !drinkPromptEnabled ||
      selftestMode ||
      paused ||
      choosing ||
      drag ||
      fling ||
      jukeboxState.playing ||
      swayActive ||
      farewellActive ||
      current?.dataset.action !== 'idle'
    ) {
      scheduleDrinkPrompt()
      return
    }
    triggerDrinkAsk()
  }, delay)
}

function triggerDrinkAsk() {
  if (current?.dataset.action !== 'idle' || drinkAsking) return
  drinkAsking = true
  drinkAskStartedAt = performance.now()
  bubble.say('drinkAsk')
  status('想喝一杯')
  clearTimeout(drinkTimeoutId)
  drinkTimeoutId = setTimeout(() => {
    if (!drinkAsking) return
    clearDrinkAsk()
    bubble.say('drinkTimeout')
    status('待机')
    scheduleDrinkPrompt()
  }, 20000)
}

let pendingDrinkSleep = false
function acceptDrinkRequest() {
  clearDrinkAsk()
  noteInteraction()
  if (native?.drinkClink) native.drinkClink()
  else handleDrinkStage({ stage: 1, count: 1 })
  scheduleDrinkPrompt()
}

function handleDrinkStage({ stage: st, count }) {
  const clipKey = skinHasAction('cheersPose')
    ? 'cheersPose'
    : skinHasAction('toast')
      ? 'toast'
      : skinHasAction('wave')
        ? 'wave'
        : 'idle'
  const lineKey = st >= 3 ? 'drinkStage3' : st === 2 ? 'drinkStage2' : 'drinkStage1'
  pendingDrinkSleep = st >= 3
  if (st === 2) tipsySwayUntil = performance.now() + 7500
  if (clipKey === 'idle') {
    bubble.say(lineKey)
    if (pendingDrinkSleep) {
      pendingDrinkSleep = false
      setTimeout(() => startNap('nap'), 2400)
    }
  } else {
    play(clipKey, lineKey)
    bubble.say(lineKey)
  }
  if (count === 3 || count === 6) {
    setTimeout(() => {
      if (current?.dataset.action === 'idle' && !asleep() && !jukeboxState.playing) bubble.say('ruleTrick')
    }, 6500)
  }
}

function scheduleShortIdle() {
  clearTimeout(shortIdleTimer)
  if (
    !shortIdleEnabled ||
    selftestMode ||
    paused ||
    drag ||
    choosing ||
    take ||
    lift ||
    fling ||
    jukeboxState.playing ||
    swayActive ||
    farewellActive ||
    drinkAsking ||
    current?.dataset.action !== 'idle'
  )
    return
  const delay = 25000 + Math.random() * 25000 // 25–50s random
  shortIdleTimer = setTimeout(() => {
    if (
      !shortIdleEnabled ||
      selftestMode ||
      paused ||
      drag ||
      choosing ||
      take ||
      lift ||
      fling ||
      jukeboxState.playing ||
      swayActive ||
      farewellActive ||
      drinkAsking ||
      current?.dataset.action !== 'idle'
    )
      return
    triggerShortIdle()
  }, delay)
}

function triggerShortIdle() {
  const basePool = SKIN_SHORT_IDLE_POOLS[skin.id] || SHORT_IDLE_POOL
  const pool = basePool.filter((k) => skinHasAction(k) && k !== lastShortIdleKey)
  const fallback = basePool.filter((k) => skinHasAction(k))
  const list = pool.length ? pool : fallback
  if (!list.length) return false
  const pick = list[Math.floor(Math.random() * list.length)]
  lastShortIdleKey = pick
  const talk = Math.random() < 1 / 3
  play(pick, talk ? pick : 'quiet')
  return pick
}

function startNeglectWatcher() {
  clearInterval(neglectTimer)
  neglectTimer = setInterval(() => {
    if (
      !neglectSleepEnabled ||
      selftestMode ||
      paused ||
      choosing ||
      drag ||
      fling ||
      jukeboxState.playing ||
      swayActive ||
      farewellActive ||
      asleep() ||
      current?.dataset.action !== 'idle'
    )
      return
    if (performance.now() - lastInteractionAt >= 900000) {
      // 15 minutes with no interaction -> gently fall asleep
      startNap('auto')
    }
  }, 10000)
}

let playTurnNext = true
let lastWander = -Infinity
function strollLine() {
  const now = performance.now()
  if (now - lastWander < 60000) return 'quiet'
  lastWander = now
  return 'wander'
}
function next() {
  clearTimeout(alarm)
  scheduleShortIdle()
  if (
    mode === 'off' ||
    paused ||
    drag ||
    choosing ||
    take ||
    lift ||
    fling ||
    jukeboxState.playing ||
    swayActive ||
    farewellActive ||
    drinkAsking ||
    current?.dataset.action !== 'idle'
  )
    return
  if (!skin.hasStride && !skin.hasWalk) return
  alarm = setTimeout(
    () => {
      if (mode === 'rail') {
        if (at.y < area.y + area.height - 2) return home(strollLine())
        const mid = area.x + area.width * 0.5
        const room = bound(Infinity, at.y, area, w).x - at.x
        if (skin.hasStride && at.x <= mid && room >= (peak * w) / size) {
          const useTurn = playTurnNext
          playTurnNext = !playTurnNext
          if (useTurn) return play('turn', strollLine())
        }
        const dx = w * (0.72 + Math.random() * 1.3) * (at.x > mid ? -1 : 1)
        walk({ x: at.x + dx, y: area.y + area.height }, strollLine())
      } else {
        const point = () => ({
          x: area.x + Math.random() * area.width,
          y: area.y + Math.random() * area.height,
        })
        let p
        for (let n = 0; n < 20; n++) {
          p = bound(...Object.values(point()), area, w)
          const d = Math.hypot(at.x - p.x, at.y - p.y)
          if (d > w * 0.48 && d < w * 2.55) break
        }
        walk(p, strollLine())
      }
    },
    native ? 13000 + Math.random() * 12000 : 1250,
  )
}

// Stride atlas LRU cache (2 sheets)
const cache = new Map()
let stride = null,
  strideFrame = 0
function dropPage(key) {
  cache.get(key).removeAttribute('src')
  cache.delete(key)
}
function clearPages() {
  for (const key of cache.keys()) dropPage(key)
}
const pageOf = (pose) => {
  const key = sheet(pose.side, pose.i)
  if (cache.has(key)) {
    const img = cache.get(key)
    cache.delete(key)
    cache.set(key, img)
    return img
  }
  if (cache.size >= 2) dropPage(cache.keys().next().value)
  const img = new Image()
  img.decoding = 'async'
  img.src = defaultBase + 'frames/' + key
  img.decode().catch(() => {})
  cache.set(key, img)
  return img
}
function limits() {
  const a = bound(-Infinity, -Infinity, area, w),
    b = bound(Infinity, Infinity, area, w)
  return { left: a.x, right: b.x, top: a.y, bottom: b.y }
}

// Full 2D 8-direction walker for custom/built-in skins (supports single target or multi-waypoint queue)
const SKIN_DIR_FROM_LEG = {
  '07-Walk-Right': 'right',
  '08-Walk-Left': 'left',
  '09-Walk-Down': 'down',
  '10-Walk-Up': 'up',
  '11-Walk-DownRight': 'downRight',
  '12-Walk-DownLeft': 'downLeft',
  '13-Walk-UpRight': 'upRight',
  '14-Walk-UpLeft': 'upLeft',
}

const SKIN_WALK_CLIP = {
  right: 'walkRight',
  left: 'walkLeft',
  down: 'walkDown',
  up: 'walkUp',
  downRight: 'walkDownRight',
  downLeft: 'walkDownLeft',
  upRight: 'walkUpRight',
  upLeft: 'walkUpLeft',
}

function resolveSkinWalkClip(heading, dx, dy) {
  const exact = SKIN_WALK_CLIP[heading]
  if (exact && skinHasAction(exact)) return exact
  // Graceful fallback for external MOD skins that only provide left/right or 4-way walk clips
  if (heading === 'downRight' || heading === 'upRight') {
    if (skinHasAction('walkRight')) return 'walkRight'
  }
  if (heading === 'downLeft' || heading === 'upLeft') {
    if (skinHasAction('walkLeft')) return 'walkLeft'
  }
  if (heading === 'down' && skinHasAction('walkDown')) return 'walkDown'
  if (heading === 'up' && skinHasAction('walkUp')) return 'walkUp'
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'walkRight' : 'walkLeft'
  return dx >= 0 ? 'walkRight' : 'walkLeft'
}

function beginSkinWalk(goalOrWaypoints, response = 'go') {
  doze = ''
  cancel(true)
  const rawList = Array.isArray(goalOrWaypoints) ? goalOrWaypoints : [goalOrWaypoints]
  const waypoints = rawList.map((pt) => bound(pt.x, pt.y, area, w))
  while (waypoints.length && Math.hypot(waypoints[0].x - at.x, waypoints[0].y - at.y) < 3) waypoints.shift()
  if (!waypoints.length) return play('idle')

  const token = generation
  let curEl = null
  let curClip = ''
  let segStartAt = performance.now()
  let lastHeading = ''

  const bindSegment = (target) => {
    const dx = target.x - at.x
    const dy = target.y - at.y
    const dir = direction(dx, dy)
    const heading = SKIN_DIR_FROM_LEG[dir?.name] || (dx >= 0 ? 'right' : 'left')
    const clipKey = resolveSkinWalkClip(heading, dx, dy)
    if (clipKey !== curClip || !curEl) {
      curClip = clipKey
      curEl = media(clipKey)
      current = curEl
      curEl.loop = true
      curEl.playbackRate = 1
      curEl.play().catch(() => {})
    }
    if (heading !== lastHeading) {
      lastHeading = heading
      status('步行 · ' + (titles[heading] || '走动') + ' · 走动')
    }
    segStartAt = performance.now()
  }

  bubble.start(response)
  bubble.show(0)
  bindSegment(waypoints[0])
  if (!native) {
    const rev = document.querySelector('#reverse')
    if (rev) rev.hidden = false
  }

  const baseSpeed = w * 0.64 // px/s
  let lastT = performance.now()
  skinWalk = { goal: waypoints[waypoints.length - 1], waypoints, token }

  const step = (now) => {
    if (!skinWalk || skinWalk.token !== generation) return
    const dt = Math.min(0.05, Math.max(0.004, (now - lastT) / 1000))
    lastT = now
    if (!paused && !choosing) {
      const target = skinWalk.waypoints[0]
      const dx = target.x - at.x
      const dy = target.y - at.y
      const dist = Math.hypot(dx, dy)
      if (dist <= 2.0) {
        position(target, true)
        skinWalk.waypoints.shift()
        if (!skinWalk.waypoints.length) {
          skinWalk = null
          if (!native) {
            const rev = document.querySelector('#reverse')
            if (rev) rev.hidden = true
          }
          play('idle')
          return
        }
        bindSegment(skinWalk.waypoints[0])
      } else {
        const accel = Math.min(1, Math.max(0.35, (now - segStartAt) / 160))
        const decel = skinWalk.waypoints.length === 1 ? Math.min(1, Math.max(0.35, dist / (baseSpeed * 0.18))) : 1
        const stepDist = Math.min(dist, baseSpeed * accel * decel * dt)
        position({ x: at.x + (dx / dist) * stepDist, y: at.y + (dy / dist) * stepDist })
        if (curEl) render(curEl, curEl.currentTime, 0)
      }
    }
    skinWalkFrame = requestAnimationFrame(step)
  }
  skinWalkFrame = requestAnimationFrame(step)
}

function beginStride(seq, goal, response = 'go', stopping = false) {
  doze = ''
  const visible = stride?.shown
  cancel()
  if (!seq.length) return play('idle')
  bubble.start(stopping ? 'quiet' : response)
  paused = false
  current = null
  route = { from: { ...at }, to: { ...goal }, horizontal: at.y === goal.y }
  stride = { seq, index: -1, shown: visible || null, goal, stopping, token: generation }
  if (!native) {
    document.querySelector('#pause').textContent = '暂停'
    document.querySelector('#reverse').hidden = stopping
    if (stopping) document.querySelector('#marker').hidden = true
  }
  const drive = stride
  let due = 0,
    phase = ''
  const tick = (time) => {
    if (generation !== drive.token) return
    if (paused || choosing) due = 0
    if (!paused && !choosing && time >= due) {
      const nextIdx = drive.index + 1
      if (nextIdx >= seq.length) {
        position(at, true)
        play('idle')
        return
      }
      const pose = seq[nextIdx]
      const img = pageOf(pose)
      for (let n = nextIdx + 1; n <= nextIdx + 6 && n < seq.length; n++) {
        if (pose.side !== seq[n].side || pose.i >> 3 !== seq[n].i >> 3) {
          pageOf(seq[n])
          break
        }
      }
      if (img.complete) {
        if (!img.naturalWidth) {
          failure = true
          play('idle')
          status('步行素材加载失败')
          return
        }
        const { i, side } = pose
        const key = (pose.course || side) + pose.phase
        if (phase !== key) {
          status(
            '步行 · ' +
              titles[pose.course || side] +
              ' · ' +
              {
                start: '起步',
                walk: '走动',
                stop: '收步',
                bend: '转身',
                brake: stopping ? '收步' : '换重心',
              }[pose.phase],
          )
          phase = key
        }
        drive.shown = pose
        drive.index = nextIdx
        drawTile(img, side, i, feet(side, i))
        position({ x: pose.x, y: pose.y })
        if (nextIdx === 0 && !stopping) bubble.show(0)
        const ms = 1000 / (hz * pose.rate)
        due = Math.max(due + ms, time + ms - 16)
      }
    }
    strideFrame = requestAnimationFrame(tick)
  }
  pageOf(seq[0])
  strideFrame = requestAnimationFrame(tick)
}

function stopStride() {
  if (skinWalk) {
    skinWalk = null
    return play('idle')
  }
  if (!stride?.shown) return play('idle')
  if (stride.stopping && !paused) return
  const poses = planStride(at, at, w, stride.shown, limits(), true)
  beginStride(poses, poses.at(-1), null, true)
}

let landing = null
function settle() {
  if (landing) position(landing, true)
  landing = null
}

function strideDemo() {
  settle()
  const start = { ...at },
    box = limits()
  const sign = box.right - start.x >= start.x - box.left ? 1 : -1
  const target = bound(start.x + sign * w * 1.47, start.y, area, w)
  if (Math.abs(target.x - at.x) < 3) return play('idle')
  if (!skin.hasStride) return skin.hasWalk ? beginSkinWalk([target, start], 'demo') : play('idle')
  const out = planStride(start, target, w)
  const back = planStride(target, start, w)
  if (!native) document.querySelector('#marker').hidden = true
  beginStride([...out, ...back], start, 'demo')
}

const asleep = () => ['yawn', 'sleep'].includes(current?.dataset.action)
let doze = '',
  breaths = 0
function startNap(kind) {
  clearDrinkAsk()
  if (asleep()) {
    doze = kind
    breaths = 0
    if (current.dataset.action === 'sleep') status(doze === 'nap' ? '打盹中' : '睡着了')
    return
  }
  play('yawn', kind === 'auto' ? 'quiet' : 'yawn')
  doze = kind
  breaths = 0
}
function wake() {
  if (!asleep()) return
  wakeScatterAt = performance.now()
  play('wake', doze === 'auto' ? 'quiet' : 'wake')
}

let fromHeart = false
function askInvitation() {
  bubble.start('quiet')
  speech.start('invitation')
  speech.show(0)
}
function answer(choice) {
  speech.start('quiet')
  const alreadyOffered = fromHeart
  fromHeart = false
  choosing = false
  if (choice === 'cancel') {
    next()
    return
  }
  if (choice === 'no') return play('jealous')
  play('entry', 'entry', false, choice === 'hesitated' ? 'hesitate' : alreadyOffered ? null : 'heart')
}
function invite(gift = false) {
  if (choosing) return
  fromHeart = gift
  clearTimeout(hoverTimer)
  clearTimeout(alarm)
  clearTimeout(shortIdleTimer)
  clearDrinkAsk()
  bubble.hide()
  if (native) return native.invite()
  choosing = true
  askInvitation()
  showInvitation(answer, './icon.png')
}

function entryLineForTime() {
  if (selftestMode) return 'entry'
  const h = new Date().getHours()
  const m = new Date().getMinutes()
  if (h >= 5 && (h < 10 || (h === 10 && m <= 30))) return 'morning'
  if (h === 23 && m >= 30 || h < 5) return 'lateNight'
  return 'entry'
}

function startFarewell() {
  if (farewellActive) return
  farewellActive = true
  farewellStartAt = performance.now()
  clearDrinkAsk()
  clearTimeout(shortIdleTimer)
  clearTimeout(drinkTimer)
  const key = skinHasAction('greet') ? 'greet' : skinHasAction('wave') ? 'wave' : 'idle'
  play(key, 'farewell')
  bubble.say('farewell')
  status('告别中')
  // Fly gently upward after greeting before quitting
  const startY = at.y
  const token = generation
  const fly = () => {
    if (!farewellActive || token !== generation) return
    const elapsed = performance.now() - farewellStartAt
    if (elapsed > 1700) {
      const t = Math.min(1, (elapsed - 1700) / 1300)
      const ease = t * t
      const desiredY = startY - (startY - area.y + w * 0.45) * ease
      position({ x: at.x, y: desiredY }, true)
      if (t >= 1) {
        if (native?.farewellDone) native.farewellDone()
        return
      }
    }
    requestAnimationFrame(fly)
  }
  requestAnimationFrame(fly)
}

// 8 canonical in-game drinks from PUKEY GODDESS SHOT TRICK (dialogue.txt SYS_02BOT_*)
const LUCKY_CUPS = [
  { line: 'luckyCupLucifer', clips: ['toastCheer', 'cheersPose', 'toast', 'offer'] },
  { line: 'luckyCupAsmodeus', clips: ['savor', 'smile', 'toast', 'offer'] },
  { line: 'luckyCupBelphegor', clips: ['savor', 'cheersPose', 'smile', 'offer'] },
  { line: 'luckyCupMammon', clips: ['toastCheer', 'wink', 'cheersPose', 'offer'] },
  { line: 'luckyCupBeelzebub', clips: ['cheersPose', 'toast', 'savor', 'offer'] },
  { line: 'luckyCupSatan', clips: ['toastCheer', 'cheersPose', 'toast', 'offer'] },
  { line: 'luckyCupSpiritus', clips: ['tipsy', 'cheersPose', 'heart', 'offer'], tipsy: true },
  { line: 'luckyCupWater', clips: ['glare', 'sober', 'jealous', 'smile'], sober: true },
]
let lastLuckyIdx = -1

function act(key) {
  noteInteraction()
  clearDrinkAsk()
  if (key === 'dropAudio') {
    bubble.say('dropAudio')
    return
  }
  if (key === 'soberIce') {
    tipsySwayUntil = 0
    clearDrinkAsk()
    const clip = skinHasAction('sober') ? 'sober' : skinHasAction('smile') ? 'smile' : skinHasAction('wave') ? 'wave' : 'idle'
    const line = skin.theme === 'goddess' ? 'soberIceGoddess' : 'soberIce'
    play(clip, line)
    bubble.say(line)
    status('醒酒中')
    return
  }
  if (key === 'luckyCup') {
    let idx = Math.floor(Math.random() * LUCKY_CUPS.length)
    if (idx === lastLuckyIdx) idx = (idx + 1 + Math.floor(Math.random() * (LUCKY_CUPS.length - 1))) % LUCKY_CUPS.length
    lastLuckyIdx = idx
    const pick = LUCKY_CUPS[idx]
    const clip = pick.clips.find((c) => skinHasAction(c)) || 'wave'
    if (pick.tipsy) tipsySwayUntil = performance.now() + 5500
    if (pick.sober) tipsySwayUntil = 0
    play(clip, pick.line)
    bubble.say(pick.line)
    status('幸运杯')
    return
  }
  if (key === 'farewell') return startFarewell()
  if (key === 'sleep' || key === 'nap') return startNap(key)
  if (key === 'yawn') {
    if (asleep()) return wake()
    play('yawn')
    doze = 'only'
    return
  }
  if (key === 'tour') {
    settle()
    if (!skin.hasStride) {
      if (!skin.hasWalk) return play('idle')
      const box = limits()
      const cx = Math.min(Math.max(at.x, box.left + w * 0.65), box.right - w * 0.65)
      const cy = Math.min(Math.max(at.y, box.top + w * 0.65), box.bottom - w * 0.65)
      const rx = Math.min(w * 0.95, Math.max(w * 0.45, (box.right - box.left) * 0.28))
      const ry = Math.min(w * 0.65, Math.max(w * 0.35, (box.bottom - box.top) * 0.26))
      const pts = [
        { x: cx + rx, y: cy + ry },
        { x: cx + rx * 0.4, y: cy - ry },
        { x: cx - rx, y: cy - ry * 0.6 },
        { x: cx - rx * 0.3, y: cy + ry },
        { x: at.x, y: at.y },
      ]
      if (!native) document.querySelector('#marker').hidden = true
      return beginSkinWalk(pts, 'tour')
    }
    const seq = planTour(at, w, limits())
    if (!seq.length) return strideDemo()
    if (!native) document.querySelector('#marker').hidden = true
    return beginStride(seq, { ...at }, 'tour')
  }
  if (key === 'invite') return invite()
  if (key === 'wake' || (key === 'look' && asleep())) return wake()
  if (key === 'demo') strideDemo()
  else if (key === 'lift') grab(true)
  else if (key === 'bye' || key === 'wave') {
    const line = skin.theme === 'goddess' && !selftestMode && Math.random() < 0.5 ? 'goddessWish' : 'bye'
    play('wave', line)
  } else if (key === 'entry') play('entry', entryLineForTime())
  else {
    // Goddess skin serene bespoke voices (avoid forcing hyped Q-chibi lines onto gentle sacred poses)
    let line = key
    if (skin.theme === 'goddess' && !selftestMode) {
      if (key === 'singKeys') line = 'goddessLyre'
      else if (key === 'singVocal') line = 'goddessHymn'
      else if (['offer', 'openArms', 'cheerJump', 'greet'].includes(key)) line = 'goddessBless'
      else if (['heart', 'magicKey', 'paint'].includes(key)) line = 'goddessPray'
      else if (key === 'sober') line = 'soberIceGoddess'
      else if (['starPick', 'snowWish', 'smile', 'peek', 'pointerHug'].includes(key) && Math.random() < 0.6) line = 'goddessWish'
    }
    play(key, line)
  }
}

function cancel(toVideo = false) {
  if (liftFrame) cancelAnimationFrame(liftFrame)
  lift = null
  liftFrame = 0
  if (flingFrame) cancelAnimationFrame(flingFrame)
  fling = null
  flingFrame = 0
  if (skinWalkFrame) cancelAnimationFrame(skinWalkFrame)
  skinWalk = null
  skinWalkFrame = 0
  if (stride) {
    cancelAnimationFrame(strideFrame)
    stride = null
  }
  if (toVideo) clearPages()
  clearTimeout(alarm)
  clearTimeout(shortIdleTimer)
  generation++
  route = null
  take = null
  lastRenderSig = ''
  if (!native) {
    const rev = document.querySelector('#reverse')
    if (rev) rev.hidden = true
  }
  if (current) {
    current.pause()
    cancelVideoFrame(current)
    current.onended = null
    if (!toVideo) {
      current.removeAttribute('src')
      current.load()
      current = null
    }
  }
  frame = 0
}

function turnNow() {
  if (skinWalk) {
    const curGoal = skinWalk.waypoints?.[0] || skinWalk.goal
    const dx = curGoal.x - at.x
    const dy = curGoal.y - at.y
    const len = Math.hypot(dx, dy) || 1
    const dest = bound(at.x - (dx / len) * w * 1.25, at.y - (dy / len) * w * 1.25, area, w)
    if (Math.hypot(dest.x - at.x, dest.y - at.y) < 3) return stopStride()
    return beginSkinWalk(dest, 'reverse')
  }
  if (stride) {
    if (stride.stopping) return
    const side = stride.shown?.course || stride.shown?.side || stride.seq[0].side
    const [h, v] = vectors[side]
    const d = (w * 1.35) / Math.hypot(h, v)
    const dest = bound(at.x - h * d, at.y - v * d, area, w)
    if (Math.hypot(dest.x - at.x, dest.y - at.y) < 3) return stopStride()
    return walk(dest, 'reverse')
  }
  if (!take || !requestTurn(take)) return
  if (!native) document.querySelector('#reverse').hidden = true
  if (paused && !native) togglePause()
  status('准备回头')
  bubble.say('reverse')
}

let lastDrink = -Infinity,
  lastPat = -Infinity
let clinkAt = -1,
  missed = false

function cupAction(x, y) {
  const key = current?.dataset.action
  const px = (x * 768) / w,
    py = (y * 768) / w
  if (key === 'idle' && skin.id === 'fan' && silhouette === masks.idle && Math.hypot(px - 223, py - 350) < 45)
    return 'toast'
  if (key === 'idle' && skin.id === 'original' && Math.hypot(px - 244, py - 200) < 46)
    return 'toast'
  if (key === 'toast' && skin.id === 'original') {
    if (Math.hypot(px - 215, py - 180) > 54) return ''
    const i = offset / 512
    return i >= 6 && i <= 64 && clinkAt < 0 ? 'cheers' : 'hold'
  }
  if (key !== 'toast' || silhouette !== masks.toast) return ''
  const i = offset / 512
  const [cx, cy, rim] = cup[i]
  const r = Math.max(36, (10 * 768) / w)
  if (Math.hypot(px - cx, Math.max(0, rim - py, py - cy)) > r) return ''
  return i >= gestures.toast.open && i <= gestures.toast.until && clinkAt < 0 ? 'cheers' : 'hold'
}

function clink() {
  if (clinkAt >= 0 || current?.dataset.action !== 'toast') return
  clinkAt = offset / 512
  bubble.say('cheers')
  status('碰杯成功')
}

let hoverTimer = 0,
  lastLook = -Infinity,
  unanswered = -Infinity,
  react = true

function observe(yes) {
  clearTimeout(hoverTimer)
  if (!yes || !react || pointer || paused || choosing || jukeboxState.playing || swayActive || current?.dataset.action !== 'idle')
    return
  if (!skinHasAction('look') && !skinHasAction('wave')) return
  if (performance.now() - lastLook < 14000) return
  hoverTimer = setTimeout(() => {
    if (pointer || paused || !react || choosing || jukeboxState.playing || swayActive || current?.dataset.action !== 'idle')
      return
    lastLook = performance.now()
    play(skinHasAction('look') ? 'look' : 'wave', 'look', true)
  }, 1100)
}

function play(key, line = key, invited = false, follow = null, forceLoop = false) {
  if (!skinHasAction(key)) {
    if (key === 'look' && skinHasAction('wave')) key = 'wave'
    else key = 'idle'
  }
  settle()
  cancel(true)
  clinkAt = -1
  missed = false
  if (key === 'entry') landing = { ...at }
  if (key === 'sleep') sleepStartAt = performance.now()
  if (key === 'pat' && performance.now() - lastPat < 12000) {
    line = 'more'
    lastPat = -Infinity
  }
  if (!['yawn', 'sleep'].includes(key)) doze = ''
  bubble.start(line)
  const floor = at.y
  if (!native) {
    const mk = document.querySelector('#marker')
    if (mk) mk.hidden = true
  }
  paused = false
  if (!native) {
    const ps = document.querySelector('#pause')
    if (ps) ps.textContent = '暂停'
  }
  const token = generation
  const old = current?.dataset.action
  const el = media(key)
  current = el
  if (key === 'turn') {
    take = newTake(at, w, bound(Infinity, at.y, area, w).x)
    if (!native) document.querySelector('#reverse').hidden = false
  }
  let shown = false
  el.loop = forceLoop || key === 'idle' || key === 'sleep'
  let lastTime = -1
  el.playbackRate = 1
  if (!el.loop)
    el.onended = () => {
      if (generation !== token) return
      if (farewellActive) return
      if (pendingDrinkSleep) {
        pendingDrinkSleep = false
        return startNap('nap')
      }
      if (key === 'yawn') return play(doze === 'only' ? 'idle' : 'sleep')
      if (follow === 'hesitate') return play('jealous', 'hesitate')
      if (follow) return play(follow)
      if (key === 'pat' && line !== 'more') lastPat = performance.now()
      if (invited && !hit && react && !choosing && !pointer && skinHasAction('jealous')) {
        if (performance.now() - unanswered < 90000) {
          unanswered = -Infinity
          return play('jealous', 'ignored')
        }
        unanswered = performance.now()
      }
      if (key === 'sip' && skinHasAction('tipsy')) {
        if (performance.now() - lastDrink < 30000) {
          lastDrink = -Infinity
          return play('tipsy')
        }
        lastDrink = performance.now()
      }
      if (jukeboxState.playing) return startJukeboxPerformance(false)
      if (swayActive) return startSwayLoop()
      play('idle')
    }
  status(
    farewellActive
      ? '告别中'
      : line === 'bye'
        ? '明天见'
        : line === 'more'
          ? '再摸摸我嘛'
          : (actionDisplayLabel(key) ||
            {
              yawn: '打哈欠',
              sleep: doze === 'nap' ? '打盹中' : '睡着了',
              wake: '睡眼惺忪',
              heart: '送你一颗心',
              entry: '落地问候',
              jealous: '吃醋了',
              idle: '待机',
              sip: '小酌一口',
              pat: '摸摸头',
              turn: '可灵漫步',
              look: '歪头回应',
              tipsy: '我才没醉',
              call: '轻声招呼',
            }[key] || '待机'),
  )
  if (key === 'idle') next()
  const tick = (_, meta) => {
    if (generation !== token) return
    if (!shown) {
      shown = true
      if (
        !['sleep', 'yawn', 'wake', 'heart', 'entry'].includes(key) &&
        !['sleep', 'wake', 'heart'].includes(old) &&
        key !== 'turn' &&
        old !== 'turn' &&
        old &&
        old !== key &&
        !reduced.matches
      ) {
        pet.getAnimations().forEach((a) => a.cancel())
        pet.animate(
          [
            { opacity: 0.94, translate: '0 1.4%' },
            { opacity: 1, translate: '0 -0.5%', offset: 0.6 },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: 150, easing: 'ease-out' },
        )
      }
    }
    if (key === 'yawn' && doze === 'only' && meta.mediaTime * hz >= (skin.id === 'fan' ? 80 : 48)) return play('idle')
    if (key === 'sleep' && meta.mediaTime < lastTime) {
      breaths++
      if (doze === 'nap' && breaths >= 2) return wake()
    }
    lastTime = meta.mediaTime
    const curFrame = Math.round(meta.mediaTime * hz)
    // Non-Q skins use shorter 60-76f clips, so trigger speech/bubble reliably at 0.25s instead of Q-chibi's 66-76f offsets
    if (!choosing) bubble.show(skin.id === 'fan' ? curFrame : curFrame >= 6 ? Math.max(curFrame, 999) : curFrame)
    let y = key === 'tipsy' ? -4 : 0
    if (key === 'entry') {
      const desired = dropY(Math.round(meta.mediaTime * hz), area.y, floor, w)
      const pos = bound(at.x, desired, area, w)
      if (pos.y !== at.y) position(pos)
      y = ((desired - pos.y) * size) / w
    }
    if (take) {
      const prev = take.frame
      const action = sample(take, Math.round(meta.mediaTime * hz))
      if (action?.seek) {
        scheduleVideoFrame(el, tick)
        el.currentTime = (action.seek + 0.01) / hz
        return
      }
      if (!action) {
        scheduleVideoFrame(el, tick)
        return
      }
      position({ x: action.x, y: action.y })
      y = action.baseline
      if (label(prev) !== label(take.frame) && !take.join) status('可灵 · ' + label(take.frame))
      if (!native && !matchStep(take.frame)) document.querySelector('#reverse').hidden = true
    }
    render(el, meta.mediaTime, y)
    if (key === 'toast' && skin.id === 'fan' && !choosing) {
      const i = offset / 512
      shine(host, pet.width, i, clinkAt, reduced.matches)
      if (i >= gestures.toast.until + 8 && clinkAt === -1 && !missed && !pointer) {
        missed = true
        bubble.say('missed')
      }
    }
    scheduleVideoFrame(el, tick)
  }
  scheduleVideoFrame(el, tick)
  el.play().catch((e) => {
    if (token === generation && e.name !== 'AbortError') {
      failure = true
      status('播放失败 · ' + key)
    }
  })
}

function startJukeboxPerformance(announce = true) {
  clearDrinkAsk()
  clearTimeout(shortIdleTimer)
  const key = resolveJukeboxClip(jukeboxState.style)
  const line = !announce
    ? 'quiet'
    : skin.theme === 'goddess'
      ? key === 'singKeys'
        ? 'goddessLyre'
        : 'goddessHymn'
      : 'jukeboxStart'
  play(key, line, false, null, true)
  if (announce) bubble.say(line)
  status('点歌台 · ' + (actionDisplayLabel(key) || '演出中'))
}

function startSwayLoop() {
  if (asleep() || jukeboxState.playing || drag || fling || farewellActive) return
  clearDrinkAsk()
  clearTimeout(shortIdleTimer)
  const key = skinHasAction('musicSway') ? 'musicSway' : 'idle'
  play(key, 'quiet', false, null, true)
  status('听歌摇摆中')
}

function walk(point, response = 'go') {
  settle()
  let to = bound(point.x, point.y, area, w)
  const dx = to.x - at.x,
    dy = to.y - at.y,
    dist = Math.hypot(dx, dy)
  if (dist < 3) {
    if (stride || skinWalk) return stopStride()
    play('idle')
    return
  }
  if (!skin.hasStride) {
    if (skin.hasWalk) return beginSkinWalk(to, response)
    return play('idle')
  }
  if (!native) {
    const marker = document.querySelector('#marker')
    marker.hidden = false
    marker.style.left = to.x + 'px'
    marker.style.top = to.y + 'px'
  }
  beginStride(planStride(at, to, w, stride?.shown, limits()), to, response)
}

function home(response = 'home') {
  walk({ x: at.x, y: area.y + area.height }, response)
}

function setMode(m) {
  mode = m
  if (!native) {
    for (const b of document.querySelectorAll('[data-mode]'))
      b.setAttribute('aria-pressed', String(m === b.dataset.mode))
  }
  if (asleep() || jukeboxState.playing) return
  if (m === 'rail' && at.y < area.y + area.height - 2) home()
  else if (m === 'off') stride || skinWalk ? stopStride() : play('idle')
  else if (!route) next()
}

function togglePause(force) {
  const nextVal = force === undefined ? !paused : !!force
  if (paused === nextVal) return
  paused = nextVal
  speech.pause(paused)
  bubble.pause(paused)
  if (paused) {
    current?.pause()
    clearTimeout(alarm)
    clearTimeout(shortIdleTimer)
  } else {
    current?.play().catch(() => {})
    if (current?.dataset.action === 'idle') next()
  }
  if (!native) {
    const ps = document.querySelector('#pause')
    if (ps) ps.textContent = paused ? '继续' : '暂停'
  }
}

function configure(d) {
  landing = null
  bubble.hide()
  release()
  clearTimeout(hoverTimer)
  if (d.settings) {
    mode = d.settings.mode
    react = d.settings.react
    speech.select(d.settings.bank)
    speech.level(d.settings.volume)
    setPetTransparency(d.settings.petTransparency)
    bubble.enable(d.settings.dialogues)
    if (d.settings.shortIdle !== undefined) shortIdleEnabled = !!d.settings.shortIdle
    if (d.settings.neglectSleep !== undefined) neglectSleepEnabled = !!d.settings.neglectSleep
    if (d.settings.drinkPrompt !== undefined) drinkPromptEnabled = !!d.settings.drinkPrompt
    if (d.settings.selftest !== undefined) selftestMode = !!d.settings.selftest
    if (d.settings.gpuAccel !== undefined) gpuAccel = !!d.settings.gpuAccel
    if (d.settings.skinDesc) applySkin(d.settings.skinDesc, false, false)
  }
  area = d.area
  w = d.w
  frameSize()
  position(bound(d.at.x, d.at.y, area, w), true)
  const playKey = d.arrive ? 'entry' : 'idle'
  const lineKey = d.arrive ? entryLineForTime() : 'quiet'
  play(playKey, lineKey)
  if (!selftestMode) {
    startNeglectWatcher()
    scheduleDrinkPrompt()
  }
}

function candy(x, y) {
  if (current?.dataset.action !== 'heart' || silhouette !== masks.heart) return false
  const p = track.points[offset / 512 - track.start]
  return !!p && Math.hypot(x / w - p[0] / 768, y / w - p[1] / 768) < 0.091
}
function fingertip(x, y) {
  if (!(native || window.__FAN_PICK__) || current?.dataset.action !== 'point' || silhouette !== masks.point)
    return false
  const i = offset / 512
  if (i < 39 || i > 139) return false
  const raising = Math.min(1, (i - 39) / 15)
  const cx = 559 + raising * 44
  const cy = 265 + raising * 23
  return Math.hypot(x / w - cx / 768, y / w - cy / 768) <= 0.067
}
const inside = (x, y) => {
  if (drinkAsking && current?.dataset.action === 'idle' && hitDrinkPrompt(x, y, w)) return true
  if (candy(x, y) || fingertip(x, y) || cupAction(x, y)) return true
  y -= (baseline * w) / pet.height
  if (x < 0 || x >= w || y < 0 || y >= w) return false
  const i = Math.floor((x * 64) / w) + Math.floor((y * 64) / w) * 64
  return !!(silhouette[offset + (i >> 3)] & (1 << (i & 7)))
}

let lift = null,
  liftFrame = 0,
  holdDelay = 0,
  consumed = false

function drawTile(img, side, i, dy) {
  silhouette = masks[side] || defaultMasks[side]
  offset = i * 512
  baseline = Math.round((dy * pet.height) / size)
  lastRenderSig = ''
  host.clearRect(0, 0, pet.width, pet.height)
  host.drawImage(
    img,
    (i % 4) * 640,
    Math.floor((i % 8) / 4) * 640,
    640,
    640,
    0,
    baseline,
    pet.width,
    pet.height,
  )
}

function grab(demo = false) {
  if (!skin.hasStride) {
    // Non-stride skins still allow dragging (and lifted wiggle demo) with smooth pendulum tilt
    if (demo) {
      cancel(true)
      const el = media('idle')
      current = el
      el.loop = true
      el.play().catch(() => {})
      drag = true
      dragTilt = 0.08
      bubble.say('lift')
      status('被提起来了')
      const token = generation
      const startT = performance.now()
      const wiggle = (now) => {
        if (token !== generation) return
        const elap = now - startT
        dragTilt = Math.sin(elap * 0.012) * 0.11
        render(el, el.currentTime, -16 * Math.sin(Math.min(1, elap / 1600) * Math.PI))
        if (elap >= 1600) {
          drag = false
          dragTilt = 0
          play('idle')
          return
        }
        liftFrame = requestAnimationFrame(wiggle)
      }
      liftFrame = requestAnimationFrame(wiggle)
      return
    }
    drag = true
    bubble.say('lift')
    status('被提起来了')
    return
  }
  if (demo) settle()
  else landing = null
  doze = ''
  cancel()
  paused = false
  drag = !demo
  current = null
  bubble.start('lift')
  if (!native) {
    document.querySelector('#pause').textContent = '暂停'
    document.querySelector('#marker').hidden = true
  }
  const token = generation
  lift = newLift()
  let due = 0,
    lastPhase = '',
    shown = 0
  function tick(time) {
    if (!lift || token !== generation) return
    if (paused) due = 0
    if (!paused && time >= due) {
      const img = pageOf({ side: 'lift', i: lift.i })
      let ahead = lift
      for (let n = 0; n < 6 && ahead; n++) {
        ahead = liftNext(ahead)
        if (ahead && ahead.i >> 3 !== lift.i >> 3) {
          pageOf({ side: 'lift', i: ahead.i })
          break
        }
      }
      if (img.complete) {
        if (!img.naturalWidth) {
          failure = true
          drag = false
          play('idle')
          status('提起动画加载失败')
          return
        }
        if (lastPhase !== lift.phase) {
          lastPhase = lift.phase
          status({ raise: '被提起来了', kick: '悬空蹬腿', release: '松手', land: '站稳啦' }[lastPhase])
        }
        drawTile(img, 'lift', lift.i, liftOffset(lift))
        if (!choosing) bubble.show(lift.i)
        const ms = 1000 / (hz * liftRate(lift))
        due = Math.max(due + ms, time + ms - 14)
        if (demo && ++shown >= 80) lift.held = false
        lift = liftNext(lift)
        if (!lift) {
          play('idle')
          return
        }
      }
    }
    liftFrame = requestAnimationFrame(tick)
  }
  liftFrame = requestAnimationFrame(tick)
}

// Parabolic fling physics with edge bounce, landing squash, and 1.6s dizzy stars
function startFling(vx, vy) {
  cancel(true)
  const box = limits()
  const maxSpeed = 2800
  const spd = Math.hypot(vx, vy)
  if (spd > maxSpeed) {
    vx = (vx / spd) * maxSpeed
    vy = (vy / spd) * maxSpeed
  }
  const el = media('idle')
  current = el
  el.loop = true
  el.play().catch(() => {})
  status('飞出去啦')
  const token = generation
  let x = at.x,
    y = at.y
  let lastT = performance.now()
  let bounces = 0
  const gravity = 2400
  const restitution = 0.55
  fling = { token }

  const step = (now) => {
    if (!fling || fling.token !== generation) return
    const dt = Math.min(0.033, Math.max(0.004, (now - lastT) / 1000))
    lastT = now
    vy += gravity * dt
    x += vx * dt
    y += vy * dt

    if (x < box.left) {
      x = box.left
      vx = Math.abs(vx) * restitution
      bounces++
    } else if (x > box.right) {
      x = box.right
      vx = -Math.abs(vx) * restitution
      bounces++
    }
    if (y < box.top) {
      y = box.top
      vy = Math.abs(vy) * restitution
      bounces++
    }
    if (y >= box.bottom) {
      y = box.bottom
      if (Math.abs(vy) > 420 && bounces < 3) {
        vy = -Math.abs(vy) * 0.38
        vx *= 0.65
        bounces++
        beatPulseAt = now // landing squash pulse
      } else {
        // Landed on taskbar! Squash + 1.6s dizzy stars
        position({ x, y: box.bottom }, true)
        fling = null
        beatPulseAt = now
        dizzyAnchor = skin.id === 'fan' ? [384, 72] : [384, 58]
        dizzyUntil = now + 1600
        play('idle', 'dizzy')
        bubble.say('dizzy')
        status('头晕中')
        setTimeout(() => {
          if (current?.dataset.action === 'idle' && performance.now() >= dizzyUntil - 50) status('待机')
        }, 1650)
        return
      }
    }
    position({ x, y })
    render(el, el.currentTime, 0)
    flingFrame = requestAnimationFrame(step)
  }
  flingFrame = requestAnimationFrame(step)
}

function release() {
  clearTimeout(holdDelay)
  pointer = null
  drag = false
  if (lift) lift.held = false
}

function grip() {
  if (!pointer || drag) return
  grab()
  position(bound(pointer.from.x + pointer.dx, pointer.from.y + pointer.dy, area, w))
}

pet.onpointerdown = (e) => {
  if (e.button !== 0 || pointer || !ready || !inside(e.offsetX, e.offsetY)) return
  noteInteraction()
  unanswered = -Infinity
  clearTimeout(hoverTimer)
  consumed = true
  dragSamples = [{ t: performance.now(), x: e.screenX, y: e.screenY }]
  pointer = {
    pick: (e.shiftKey && !!(native || window.__FAN_PICK__)) || fingertip(e.offsetX, e.offsetY),
    gift: candy(e.offsetX, e.offsetY),
    cup: cupAction(e.offsetX, e.offsetY),
    drinkBadge: drinkAsking && current?.dataset.action === 'idle' && hitDrinkPrompt(e.offsetX, e.offsetY, w),
    generation,
    id: e.pointerId,
    x: e.screenX,
    y: e.screenY,
    dx: 0,
    dy: 0,
    from: { ...at },
  }
  pet.setPointerCapture(e.pointerId)
  clearTimeout(alarm)
  clearTimeout(shortIdleTimer)
  clearTimeout(holdDelay)
  holdDelay = setTimeout(grip, 215)
}

pet.onpointermove = (e) => {
  if (!pointer || e.pointerId !== pointer.id) return
  const now = performance.now()
  dragSamples.push({ t: now, x: e.screenX, y: e.screenY })
  while (dragSamples.length > 2 && now - dragSamples[0].t > 100) dragSamples.shift()
  pointer.dx = e.screenX - pointer.x
  pointer.dy = e.screenY - pointer.y
  if (!drag && Math.hypot(pointer.dx, pointer.dy) > 4) grip()
  else if (drag) {
    if (!skin.hasStride && dragSamples.length >= 2) {
      const a = dragSamples[dragSamples.length - 2]
      const b = dragSamples[dragSamples.length - 1]
      const dt = Math.max(8, b.t - a.t)
      const targetTilt = Math.max(-0.18, Math.min(0.18, -((b.x - a.x) / dt) * 0.14))
      dragTilt = dragTilt * 0.65 + targetTilt * 0.35
    }
    position(bound(pointer.from.x + pointer.dx, pointer.from.y + pointer.dy, area, w))
  }
}

function up(e) {
  if (pointer?.id !== e.pointerId) return
  const moved = drag,
    pick = pointer.pick,
    gift = pointer.gift,
    drinkBadge = pointer.drinkBadge,
    drink = pointer.generation === generation && pointer.cup
  let flingVx = 0,
    flingVy = 0
  if (moved && e.type === 'pointerup') {
    position(bound(pointer.from.x + e.screenX - pointer.x, pointer.from.y + e.screenY - pointer.y, area, w), true)
    const now = performance.now()
    while (dragSamples.length > 2 && now - dragSamples[0].t > 110) dragSamples.shift()
    if (dragSamples.length >= 2) {
      const a = dragSamples[0],
        b = dragSamples.at(-1)
      const dt = (b.t - a.t) / 1000
      if (dt > 0.012 && dt < 0.2) {
        flingVx = (b.x - a.x) / dt
        flingVy = (b.y - a.y) / dt
      }
    }
  }
  release()
  dragSamples = []
  if (moved) {
    if (!selftestMode && Math.hypot(flingVx, flingVy) > 1200) {
      startFling(flingVx, flingVy)
    }
    return
  }
  if (e.type !== 'pointerup') {
    if (current?.dataset.action === 'idle') next()
    return
  }
  if (pick) return native ? native.pick() : window.__FAN_PICK__()
  if (asleep()) return wake()
  if (drinkBadge || drinkAsking) return acceptDrinkRequest()
  if (gift || candy(e.offsetX, e.offsetY)) return invite(true)
  if (drink === 'toast') return play('toast')
  if (drink === 'cheers' || (drink === 'hold' && cupAction(e.offsetX, e.offsetY) === 'cheers')) return clink()
  if (drink === 'hold') return
  if (
    skin.id === 'fan' &&
    current?.dataset.action === 'idle' &&
    Math.hypot(e.offsetX / w - 0.593, e.offsetY / w - 0.382) < 0.055
  )
    return play('poke')
  if (
    skin.id === 'fan' &&
    current?.dataset.action === 'idle' &&
    Math.abs(e.offsetX / w - 0.5) < 0.07 &&
    Math.abs(e.offsetY / w - 0.523) < 0.047
  )
    return play('heart')
  if (take || stride || skinWalk) turnNow()
  else if (skinHasAction('pat') || skinHasAction('sip')) act(e.offsetY < w * 0.43 ? 'pat' : 'sip')
  else if (skin.theme === 'goddess') act(e.offsetY < w * 0.45 ? 'smile' : 'offer')
  else if (skinHasAction('smile') && skinHasAction('toast')) act(e.offsetY < w * 0.45 ? 'smile' : 'toast')
  else act('wave')
}

pet.onpointerup = pet.onpointercancel = pet.onlostpointercapture = up
if (!native)
  window.addEventListener('blur', () => {
    if (pointer) release()
  })

const buildReviewSnapshot = () => {
  const slice = silhouette.subarray(offset, offset + 512)
  let bin = ''
  for (let i = 0; i < slice.length; i++) bin += String.fromCharCode(slice[i])
  const now = performance.now()
  return {
    at,
    mode,
    ready,
    take,
    failure,
    route,
    paused,
    w,
    area,
    skin: skin.id,
    shortIdleEnabled,
    neglectSleepEnabled,
    drinkPromptEnabled,
    drinkAsking,
    sleepGlasses: current?.dataset.action === 'sleep',
    dizzy: now < dizzyUntil,
    jukebox: jukeboxState,
    swayActive,
    perf: { draws: perfDraws, skips: perfSkips },
    stride: stride
      ? { index: stride.index, length: stride.seq.length, pose: stride.shown, stopping: stride.stopping }
      : null,
    lift,
    drag,
    doze,
    breaths,
    choosing,
    frame: offset / 512,
    heart: current?.dataset.action === 'heart' ? track.points[offset / 512 - track.start] : null,
    voice: speech.info(),
    active: lift ? 'lift' : stride ? (stride.shown || stride.seq[0]).side : current?.dataset.action,
    maskFrame: btoa(bin),
    maskOriginX: at.x - w * 0.5,
    maskOriginY: at.y - (w * ground) / size + (baseline * w) / pet.height,
    maskSize: w,
  }
}

window.review = buildReviewSnapshot

if (native) {
  native.receive((key, p) => {
    if (key === 'config') configure(p)
    if (key === 'hit' && ready && !pointer) {
      const val = inside(p.x, p.y)
      if (val !== hit) {
        hit = val
        native.hit(val)
        observe(val)
      }
    }
    if (key === 'idleTime') {
      if (p >= 180 && current?.dataset.action === 'idle' && !choosing && !pointer && !paused && !jukeboxState.playing)
        startNap('auto')
      if (p < 4 && doze === 'auto') wake()
    }
    if (key === 'answer') answer(p)
    if (key === 'bank') speech.select(p)
    if (key === 'level') speech.level(p)
    if (key === 'petTransparency') setPetTransparency(p)
    if (key === 'react') {
      react = !!p
      clearTimeout(hoverTimer)
      unanswered = -Infinity
    }
    if (key === 'shortIdle') {
      shortIdleEnabled = !!p
      if (shortIdleEnabled) scheduleShortIdle()
      else clearTimeout(shortIdleTimer)
    }
    if (key === 'neglectSleep') {
      neglectSleepEnabled = !!p
      noteInteraction()
    }
    if (key === 'drinkPrompt') {
      drinkPromptEnabled = !!p
      if (drinkPromptEnabled) scheduleDrinkPrompt()
      else {
        clearTimeout(drinkTimer)
        clearDrinkAsk()
      }
    }
    if (key === 'drinkStage') handleDrinkStage(p)
    if (key === 'triggerDrinkAsk') triggerDrinkAsk()
    if (key === 'triggerShortIdle') triggerShortIdle()
    if (key === 'triggerFling') startFling(p?.vx ?? 1500, p?.vy ?? -900)
    if (key === 'pause') togglePause(!!p)
    if (key === 'skin') applySkin(p, !!p?.announce)
    if (key === 'jukebox') {
      const wasPlaying = jukeboxState.playing
      const prevStyle = jukeboxState.style
      jukeboxState = { playing: !!p?.playing, style: p?.style || 'singVocal' }
      if (jukeboxState.playing) {
        if (!wasPlaying || prevStyle !== jukeboxState.style) startJukeboxPerformance(!wasPlaying)
      } else if (wasPlaying) {
        const isPause = p?.reason === 'pause'
        play('idle', isPause ? 'quiet' : 'jukeboxStop')
        if (!isPause) bubble.say('jukeboxStop')
      }
    }
    if (key === 'beat') {
      beatPulseAt = performance.now()
    }
    if (key === 'sway') {
      swayActive = !!p
      if (swayActive && !jukeboxState.playing && !asleep()) startSwayLoop()
      else if (!swayActive && current?.dataset.action === 'musicSway') play('idle')
    }
    if (key === 'drop' && pointer) release()
    if (key === 'mode') setMode(p)
    if (key === 'dialogues') bubble.enable(p)
    if (key === 'go') walk(p)
    if (key === 'home') home()
    if (key === 'sayCustom' && p && typeof p === 'object') {
      noteInteraction()
      if (p.act && skinHasAction(p.act) && !asleep() && !jukeboxState.playing) {
        play(p.act, 'quiet')
      }
      bubble.sayCustom(p.text, p.mood)
    }
    if (key === 'act') act(p)
    if (key === 'turnNow') turnNow()
    if (key === 'choose') {
      if (p === 'invitation') askInvitation()
      else bubble.start('quiet')
      choosing = true
      clearTimeout(alarm)
      clearTimeout(shortIdleTimer)
    }
    if (key === 'resume') {
      choosing = false
      if (current?.dataset?.action === 'idle') next()
    }
  })
  pet.oncontextmenu = (e) => {
    e.preventDefault()
    if (!pointer) native.menu()
  }
  window.addEventListener('dragover', (e) => {
    e.preventDefault()
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
  })
  window.addEventListener('drop', (e) => {
    e.preventDefault()
    const files = [...(e.dataTransfer?.files || [])]
    if (files.length && native.dropAudio) native.dropAudio(files)
  })
  native.init()
} else {
  const bg = document.getElementById('sky')
  const resize = () => {
    let width = stage.clientWidth,
      height = stage.clientHeight
    const scale = Math.min(devicePixelRatio || 1, 2)
    bg.width = width * scale
    bg.height = height * scale
    night(bg.getContext('2d'), bg.width, bg.height)
    let prior = area
    let box = { x: 0, y: 0, width, height: (height * 569.6) / 640 }
    configure({
      area: box,
      w: Math.min(height * 0.52, width * 0.53, 384),
      at: prior
        ? {
            x: (at.x * width) / prior.width,
            y: (at.y * box.height) / prior.height,
          }
        : { x: width * 0.31, y: box.height },
    })
  }
  resize()
  window.addEventListener('resize', resize)
  stage.addEventListener(
    'pointerdown',
    () => {
      consumed = false
    },
    true,
  )
  stage.onclick = (e) => {
    const r = stage.getBoundingClientRect()
    if (consumed) {
      consumed = false
      return
    }
    if (window.__FAN_NO_GROUND_CLICK__) return
    walk({ x: e.clientX - r.left, y: e.clientY - r.top })
  }
  for (let b of document.querySelectorAll('[data-mode]')) b.onclick = () => setMode(b.dataset.mode)
  for (let b of document.querySelectorAll('[data-act]')) b.onclick = () => act(b.dataset.act)
  stage.onpointermove = (e) => {
    const on = e.target === pet && inside(e.offsetX, e.offsetY)
    if (on !== hit) {
      hit = on
      observe(on)
    }
  }
  stage.onpointerleave = () => {
    hit = false
    observe(false)
  }
  const tone = document.getElementById('voiceStyle')
  if (tone && Object.keys(__VOICE_SET__).length > 1) {
    tone.hidden = false
    const sync = () => {
      tone.textContent = '音色 · ' + speech.info().bank.slice(1) + ' 号'
    }
    sync()
    tone.onclick = () => {
      speech.select(speech.info().bank === 'v3' ? 'v2' : 'v3')
      sync()
    }
  }
  const sound = document.querySelector('#voice')
  if (sound) {
    if (!__VOICED__) sound.hidden = true
    sound.onclick = () => {
      const v = !speech.info().enabled
      speech.enable(v)
      sound.textContent = v ? '声音 · 开' : '声音 · 关'
      sound.setAttribute('aria-pressed', String(v))
    }
  }
  const pad = document.querySelector('#pad')
  if (pad) {
    for (let [i, glyph] of ['↖', '↑', '↗', '←', '•', '→', '↙', '↓', '↘'].entries()) {
      const b = document.createElement('button')
      let x = (i % 3) - 1,
        y = Math.floor(i / 3) - 1
      b.textContent = glyph
      b.title = x || y ? names[legs.indexOf(direction(x, y))] : '停下'
      b.onclick = () => {
        if (!x && !y) return setMode('off')
        mode = 'off'
        for (const button of document.querySelectorAll('[data-mode]'))
          button.setAttribute('aria-pressed', String(button.dataset.mode === 'off'))
        if (x || y) {
          if (take) play('idle')
          const len = Math.min(w * 0.64, area.height * 0.28)
          const dest = bound(at.x + x * len, at.y + y * len, area, w)
          if ((x && Math.abs(dest.x - at.x) < len * 0.75) || (y && Math.abs(dest.y - at.y) < len * 0.75)) {
            if (stride) play('idle')
            position(bound(area.width / 2 - (x * len) / 2, (area.height + w * 0.89 - y * len) / 2, area, w), true)
          }
          walk({ x: at.x + x * len, y: at.y + y * len })
        }
      }
      pad.append(b)
    }
  }
  const revBtn = document.getElementById('reverse')
  if (revBtn) revBtn.onclick = turnNow
  const pauseBtn = document.getElementById('pause')
  if (pauseBtn) pauseBtn.onclick = () => togglePause()
  const homeBtn = document.getElementById('home')
  if (homeBtn) homeBtn.onclick = () => home()

  window.__FAN_APP__ = {
    configure: (d) => configure(d),
    hasVoice: __VOICED__,
    banks: Object.keys(__VOICE_SET__),
    setBank: (v) => speech.select(v),
    setPetTransparency,
    setVoice: (v) => speech.level(v ? 65 : 0),
    setDialogues: (v) => bubble.enable(!!v),
    setShortIdle: (v) => {
      shortIdleEnabled = !!v
      if (shortIdleEnabled) scheduleShortIdle()
      else clearTimeout(shortIdleTimer)
    },
    setDrinkPrompt: (v) => {
      drinkPromptEnabled = !!v
      if (drinkPromptEnabled) scheduleDrinkPrompt()
      else {
        clearTimeout(drinkTimer)
        clearDrinkAsk()
      }
    },
    setSkin: (desc, announce = true) => applySkin(desc, announce),
    setJukebox: (st) => {
      const wasPlaying = jukeboxState.playing
      const prevStyle = jukeboxState.style
      jukeboxState = { playing: !!st?.playing, style: st?.style || 'singVocal' }
      if (jukeboxState.playing) {
        if (!wasPlaying || prevStyle !== jukeboxState.style) startJukeboxPerformance(!wasPlaying)
      } else if (wasPlaying) {
        const isPause = st?.reason === 'pause'
        play('idle', isPause ? 'quiet' : 'jukeboxStop')
        if (!isPause) bubble.say('jukeboxStop')
      }
    },
    pulseBeat: () => {
      beatPulseAt = performance.now()
    },
    act: (k) => act(k),
    sayCustom: (text, mood) => bubble.sayCustom(text, mood),
    go: (p) => walk(p),
    home: () => home(),
    turnNow: () => turnNow(),
    setMode: (m) => setMode(m),
    setReact: (v) => {
      react = !!v
      clearTimeout(hoverTimer)
      unanswered = -Infinity
    },
    invite: () => invite(),
    review: buildReviewSnapshot,
  }
}
