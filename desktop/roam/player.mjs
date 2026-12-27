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
const native = window.roam
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const stage = document.querySelector('#stage')
const pet = document.getElementById('fan')
const host = pet.getContext('2d', { willReadFrequently: !!native })
const speech = voicePlayer('./voices/', __VOICE_SET__, status, __VOICE_DURATIONS__)
const bubble = dialogue(stage || document.body, !!native, speech)
if (native) Object.assign(pet.style, { position: 'absolute', top: margin + 'px', left: '0' })
// The canvas keeps the last pose while the next source opens. Pausing a
// different element per action leaves Chromium's VP9 frame pools alive.
const video = document.createElement('video')
video.muted = true
video.playsInline = true
video.preload = 'auto'
video.addEventListener('error', () => {
  if (!video.error || !video.hasAttribute('src')) return
  status('片段读取失败 · ' + video.dataset.action)
  failure = true
})
const masks = Object.fromEntries(Object.entries(__MASKS__).map(([k, data]) => [k, atob(data)]))
let silhouette = '',
  offset = 0
const base = './clips/'
const clips = {
  ...Object.fromEntries(
    Object.entries(gestures).map(([key, item]) => [
      key,
      base + item.stem + '.webm',
    ]),
  ),
  yawn: base + '31-Yawn.webm',
  sleep: base + '32-Sleep.webm',
  wake: base + '33-Wake.webm',
  heart: base + '35-Heart.webm',
  turn: base + '15-Turn.webm',
  idle: base + 'idle.webm',
  pat: base + 'pat.webm',
  sip: base + '05-Sip-v3.webm',
  look: base + '28-LookV2.webm',
  tipsy: base + '26-Tipsy.webm',
  entry: base + '30-Entry.webm',
  jealous: base + 'jealous.webm',
  call: base + 'call.webm',
}
let frame = 0,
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
const names = ['向右', '向左', '向前', '往远处', '右下', '左下', '右上', '左上']
function status(msg) {
  if (native) native.status(msg)
  else document.querySelector('#state').textContent = msg
}
function frameSize() {
  const r = Math.min(devicePixelRatio, 2.5) * w
  pet.width = pet.height = Math.round(r)
  pet.style.width = pet.style.height = w + 'px'
  host.imageSmoothingQuality = 'high'
}
function position(p) {
  at = p
  bubble.place(at, w, area)
  if (native) native.place(p)
  else pet.style.transform = 'translate3d(' + (p.x - w * 0.5) + 'px,' + (p.y - (w * ground) / size) + 'px,0)'
}
function media(key) {
  if (video.dataset.action !== key || !video.hasAttribute('src')) {
    video.dataset.action = key
    video.src = clips[key] || base + key + '.webm'
  } else if (video.currentTime) video.currentTime = 0
  return video
}
function render(el, stamp = el.currentTime, footOffset = 0) {
  if (el.readyState < 2) return
  silhouette = masks[el.dataset.action]
  offset = Math.min(Math.round(stamp * 24) * 512, silhouette.length - 512)
  host.clearRect(0, 0, pet.width, pet.height)
  baseline = Math.round((footOffset * pet.height) / size)
  host.drawImage(el, 0, baseline, pet.width, pet.height)
  if (!ready) {
    ready = true
    if (native) native.ready()
  }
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
  if (mode === 'off' || paused || drag || choosing || take || lift || current?.dataset.action !== 'idle')
    return
  alarm = setTimeout(
    () => {
      if (mode === 'rail') {
        if (at.y < area.y + area.height - 2) return home(strollLine())
        const mid = area.x + area.width * 0.5
        // A voluntary rightward stroll can use the entire unscaled shot.
        // Do not overshoot a point explicitly chosen by the user.
        const room = bound(Infinity, at.y, area, w).x - at.x
        if (at.x <= mid && room >= (peak * w) / size) {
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
// One full 4x2 RGBA atlas is 12.5 MiB. Keep the visible sheet and one
// look-ahead, even during reversals. Do not decode a lift on every click.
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
  img.src = base + 'frames/' + key
  img.decode().catch(() => {})
  cache.set(key, img)
  return img
}
function limits() {
  const a = bound(-Infinity, -Infinity, area, w),
    b = bound(Infinity, Infinity, area, w)
  return { left: a.x, right: b.x, top: a.y, bottom: b.y }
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
      const next = drive.index + 1
      if (next >= seq.length) {
        play('idle')
        return
      }
      const pose = seq[next]
      const img = pageOf(pose)
      for (let n = next + 1; n <= next + 6 && n < seq.length; n++) {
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
        drive.index = next
        drawTile(img, side, i, feet(side, i))
        position({ x: pose.x, y: pose.y })
        // Render first. A rejected move, a loading atlas or a braking pose is silent.
        if (next === 0 && !stopping) bubble.show(0)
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
  if (!stride?.shown) return play('idle')
  if (stride.stopping && !paused) return
  const poses = planStride(at, at, w, stride.shown, limits(), true)
  beginStride(poses, poses.at(-1), null, true)
}
let landing = null
function settle() {
  if (landing) position(landing)
  landing = null
}
function strideDemo() {
  settle()
  const start = { ...at },
    box = limits()
  const sign = box.right - start.x >= start.x - box.left ? 1 : -1
  const target = bound(start.x + sign * w * 1.47, start.y, area, w)
  if (Math.abs(target.x - at.x) < 3) return play('idle')
  const out = planStride(start, target, w)
  const back = planStride(target, start, w)
  if (!native) document.querySelector('#marker').hidden = true
  beginStride([...out, ...back], start, 'demo')
}
const asleep = () => ['yawn', 'sleep'].includes(current?.dataset.action)
let doze = '',
  breaths = 0
function startNap(kind) {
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
  bubble.hide()
  if (native) return native.invite()
  choosing = true
  askInvitation()
  showInvitation(answer, './icon.png')
}
function act(key) {
  if (key === 'sleep' || key === 'nap') return startNap(key)
  if (key === 'yawn') {
    if (asleep()) return wake()
    play('yawn')
    doze = 'only'
    return
  }
  if (key === 'tour') {
    settle()
    const seq = planTour(at, w, limits())
    if (!seq.length) return strideDemo()
    if (!native) document.querySelector('#marker').hidden = true
    return beginStride(seq, { ...at }, 'tour')
  }
  if (key === 'invite') return invite()
  if (key === 'wake' || (key === 'look' && asleep())) return wake()
  if (key === 'demo') strideDemo()
  else if (key === 'lift') grab(true)
  else if (key === 'bye' || key === 'wave') play('wave', 'bye')
  else if (key === 'entry') play('entry')
  else play(key)
}
function cancel(toVideo = false) {
  if (liftFrame) cancelAnimationFrame(liftFrame)
  lift = null
  liftFrame = 0
  if (stride) {
    cancelAnimationFrame(strideFrame)
    stride = null
  }
  if (toVideo) clearPages()
  clearTimeout(alarm)
  generation++
  route = null
  take = null
  if (!native) document.querySelector('#reverse').hidden = true
  if (current) {
    current.pause()
    if (frame) current.cancelVideoFrameCallback(frame)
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
// The liquid and rim are measured in the 768px desktop cut, not in elapsed
// milliseconds. A real click is accepted only while that frame is on screen.
function cupAction(x, y) {
  const key = current?.dataset.action
  const px = (x * 768) / w,
    py = (y * 768) / w
  if (key === 'idle' && silhouette === masks.idle && Math.hypot(px - 223, py - 350) < 45) return 'toast'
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
  if (!yes || !react || pointer || paused || choosing || current?.dataset.action !== 'idle') return
  if (performance.now() - lastLook < 14000) return
  hoverTimer = setTimeout(() => {
    if (pointer || paused || !react || choosing || current?.dataset.action !== 'idle') return
    lastLook = performance.now()
    play('look', 'look', true)
  }, 1100)
}
function play(key, line = key, invited = false, follow = null) {
  settle()
  cancel(true)
  clinkAt = -1
  missed = false
  if (key === 'entry') landing = { ...at }
  if (key === 'pat' && performance.now() - lastPat < 12000) {
    line = 'more'
    lastPat = -Infinity
  }
  if (!['yawn', 'sleep'].includes(key)) doze = ''
  bubble.start(line)
  const floor = at.y
  if (!native) document.querySelector('#marker').hidden = true
  paused = false
  if (!native) document.querySelector('#pause').textContent = '暂停'
  const token = generation
  const old = current?.dataset.action
  const el = media(key)
  current = el
  if (key === 'turn') {
    take = newTake(at, w, bound(Infinity, at.y, area, w).x)
    if (!native) document.querySelector('#reverse').hidden = false
  }
  let shown = false
  el.loop = key === 'idle' || key === 'sleep'
  let lastTime = -1
  el.playbackRate = 1
  if (!el.loop)
    el.onended = () => {
      if (generation !== token) return
      if (key === 'yawn') return play(doze === 'only' ? 'idle' : 'sleep')
      if (follow === 'hesitate') return play('jealous', 'hesitate')
      if (follow) return play(follow)
      if (key === 'pat' && line !== 'more') lastPat = performance.now()
      if (invited && !hit && react && !choosing && !pointer) {
        if (performance.now() - unanswered < 90000) {
          unanswered = -Infinity
          return play('jealous', 'ignored')
        }
        unanswered = performance.now()
      }
      if (key === 'sip') {
        if (performance.now() - lastDrink < 30000) {
          lastDrink = -Infinity
          return play('tipsy')
        }
        lastDrink = performance.now()
      }
      play('idle')
    }
  status(
    line === 'bye'
      ? '明天见'
      : line === 'more'
        ? '再摸摸我嘛'
        : (gestures[key]?.label ??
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
          }[key]),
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
            { opacity: 0.93, translate: '0 1.5%' },
            { opacity: 1, translate: '0 -0.6%', offset: 0.6 },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: 160, easing: 'ease-out' },
        )
      }
    }
    // Just the yawn ends on the last open-eyed pose before her chin drops.
    if (key === 'yawn' && doze === 'only' && meta.mediaTime * hz >= 80) return play('idle')
    if (key === 'sleep' && meta.mediaTime < lastTime) {
      breaths++
      if (doze === 'nap' && breaths >= 2) return wake()
    }
    lastTime = meta.mediaTime
    if (!choosing) bubble.show(Math.round(meta.mediaTime * hz))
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
        frame = el.requestVideoFrameCallback(tick)
        el.currentTime = (action.seek + 0.01) / hz
        return
      }
      if (!action) {
        frame = el.requestVideoFrameCallback(tick)
        return
      }
      position({ x: action.x, y: action.y })
      y = action.baseline
      if (label(prev) !== label(take.frame) && !take.join) status('可灵 · ' + label(take.frame))
      if (!native && !matchStep(take.frame)) document.querySelector('#reverse').hidden = true
    }
    render(el, meta.mediaTime, y)
    if (key === 'toast' && !choosing) {
      const i = offset / 512
      shine(host, pet.width, i, clinkAt, reduced.matches)
      if (i >= gestures.toast.until + 8 && clinkAt === -1 && !missed && !pointer) {
        missed = true
        bubble.say('missed')
      }
    }
    frame = el.requestVideoFrameCallback(tick)
  }
  frame = el.requestVideoFrameCallback(tick)
  el.play().catch((e) => {
    if (token === generation && e.name !== 'AbortError') {
      failure = true
      status('播放失败 · ' + key)
    }
  })
}
function walk(point, response = 'go') {
  settle()
  let to = bound(point.x, point.y, area, w)
  const dx = to.x - at.x,
    dy = to.y - at.y,
    dist = Math.hypot(dx, dy)
  if (dist < 3) {
    if (stride) return stopStride()
    play('idle')
    return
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
  if (asleep()) return
  if (m === 'rail' && at.y < area.y + area.height - 2) home()
  else if (m === 'off') stride ? stopStride() : play('idle')
  else if (!route) next()
}
function togglePause() {
  paused = !paused
  speech.pause(paused)
  bubble.pause(paused)
  if (paused) {
    current?.pause()
    clearTimeout(alarm)
  } else {
    current?.play()
    if (current?.dataset.action === 'idle') next()
  }
  document.querySelector('#pause').textContent = paused ? '继续' : '暂停'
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
    bubble.enable(d.settings.dialogues)
  }
  area = d.area
  w = d.w
  frameSize()
  position(bound(d.at.x, d.at.y, area, w))
  play(d.arrive ? 'entry' : 'idle')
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
  if (candy(x, y) || fingertip(x, y) || cupAction(x, y)) return true
  y -= (baseline * w) / pet.height
  if (x < 0 || x >= w || y < 0 || y >= w) return false
  const i = Math.floor((x * 64) / w) + Math.floor((y * 64) / w) * 64
  return !!(silhouette.charCodeAt(offset + (i >> 3)) & (1 << (i & 7)))
}
let lift = null,
  liftFrame = 0,
  holdDelay = 0,
  consumed = false
function drawTile(img, side, i, dy) {
  silhouette = masks[side]
  offset = i * 512
  baseline = Math.round((dy * pet.height) / size)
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
  unanswered = -Infinity
  clearTimeout(hoverTimer)
  consumed = true
  pointer = {
    pick: (e.shiftKey && !!(native || window.__FAN_PICK__)) || fingertip(e.offsetX, e.offsetY),
    gift: candy(e.offsetX, e.offsetY),
    cup: cupAction(e.offsetX, e.offsetY),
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
  clearTimeout(holdDelay)
  holdDelay = setTimeout(grip, 215)
}
pet.onpointermove = (e) => {
  if (!pointer || e.pointerId !== pointer.id) return
  pointer.dx = e.screenX - pointer.x
  pointer.dy = e.screenY - pointer.y
  if (!drag && Math.hypot(pointer.dx, pointer.dy) > 4) grip()
  else if (drag) position(bound(pointer.from.x + pointer.dx, pointer.from.y + pointer.dy, area, w))
}
function up(e) {
  if (pointer?.id !== e.pointerId) return
  const moved = drag,
    pick = pointer.pick,
    gift = pointer.gift,
    drink = pointer.generation === generation && pointer.cup
  if (moved && e.type === 'pointerup') {
    position(bound(pointer.from.x + e.screenX - pointer.x, pointer.from.y + e.screenY - pointer.y, area, w))
  }
  release()
  if (moved) return
  if (e.type !== 'pointerup') {
    if (current?.dataset.action === 'idle') next()
    return
  }
  if (pick) return native ? native.pick() : window.__FAN_PICK__()
  if (asleep()) return wake()
  if (gift || candy(e.offsetX, e.offsetY)) return invite(true)
  if (drink === 'toast') return play('toast')
  if (drink === 'cheers' || (drink === 'hold' && cupAction(e.offsetX, e.offsetY) === 'cheers')) return clink()
  if (drink === 'hold') return
  if (current?.dataset.action === 'idle' && Math.hypot(e.offsetX / w - 0.593, e.offsetY / w - 0.382) < 0.055)
    return play('poke')
  if (
    current?.dataset.action === 'idle' &&
    Math.abs(e.offsetX / w - 0.5) < 0.07 &&
    Math.abs(e.offsetY / w - 0.523) < 0.047
  )
    return play('heart')
  if (take || stride) turnNow()
  else act(e.offsetY < w * 0.43 ? 'pat' : 'sip')
}
pet.onpointerup = pet.onpointercancel = pet.onlostpointercapture = up
if (!native)
  window.addEventListener('blur', () => {
    if (pointer) release()
  })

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
      if (p >= 180 && current?.dataset.action === 'idle' && !choosing && !pointer && !paused) startNap('auto')
      if (p < 4 && doze === 'auto') wake()
    }
    if (key === 'answer') answer(p)
    if (key === 'bank') speech.select(p)
    if (key === 'level') speech.level(p)
    if (key === 'react') {
      react = !!p
      clearTimeout(hoverTimer)
      unanswered = -Infinity
    }
    if (key === 'drop' && pointer) release()
    if (key === 'mode') setMode(p)
    if (key === 'dialogues') bubble.enable(p)
    if (key === 'go') walk(p)
    if (key === 'home') home()
    if (key === 'act') act(p)
    if (key === 'turnNow') turnNow()
    if (key === 'choose') {
      if (p === 'invitation') askInvitation()
      else bubble.start('quiet')
      choosing = true
      clearTimeout(alarm)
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
  native.init()
} else {
  const bg = document.getElementById('sky')
  const resize = () => {
    let width = stage.clientWidth,
      height = stage.clientHeight
    const scale = Math.min(devicePixelRatio, 2)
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
  const tone=document.getElementById('voiceStyle')
  if(tone && Object.keys(__VOICE_SET__).length>1){
    tone.hidden=false
    const sync=()=>{tone.textContent='音色 · '+speech.info().bank.slice(1)+' 号'}
    sync()
    tone.onclick=()=>{speech.select(speech.info().bank==='v3'?'v2':'v3');sync()}
  }
  const sound = document.querySelector('#voice')
  if (!__VOICED__) sound.hidden = true
  sound.onclick = () => {
    const v = !speech.info().enabled
    speech.enable(v)
    sound.textContent = v ? '声音 · 开' : '声音 · 关'
    sound.setAttribute('aria-pressed', String(v))
  }
  const pad = document.querySelector('#pad')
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
        // Give a direction audition room even at the edge.
        if ((x && Math.abs(dest.x - at.x) < len * 0.75) || (y && Math.abs(dest.y - at.y) < len * 0.75)) {
          if (stride) play('idle')
          position(bound(area.width / 2 - (x * len) / 2, (area.height + w * 0.89 - y * len) / 2, area, w))
        }
        walk({ x: at.x + x * len, y: at.y + y * len })
      }
    }
    pad.append(b)
  }
  document.getElementById('reverse').onclick = turnNow
  document.getElementById('pause').onclick = togglePause
  document.getElementById('home').onclick = () => home()
  window.review = () => ({
    at,
    mode,
    ready,
    take,
    failure,
    route,
    paused,
    w,
    area,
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
    maskFrame: btoa(silhouette.slice(offset, offset + 512)),
    maskOriginX: at.x - w * 0.5,
    maskOriginY: at.y - (w * ground) / size + (baseline * w) / pet.height,
    maskSize: w,
  })
  // Android 外壳复用预览播放器，只通过这组固定入口调整布局和对话显示。
  window.__FAN_APP__ = {
    configure: (d) => configure(d),
    hasVoice: __VOICED__,
    banks: Object.keys(__VOICE_SET__),
    setBank: (v) => speech.select(v),
    setVoice: (v) => speech.level(v ? 65 : 0),
    setDialogues: (v) => bubble.enable(!!v),
    act: (k) => act(k),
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
    review: window.review,
  }
}
