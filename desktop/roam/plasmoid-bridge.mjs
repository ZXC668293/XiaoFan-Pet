// Bridge between the shared web player and the Plasma applet.
// QML owns the overlay window, input mask and right-click menu; the page
// reports the current hit silhouette so transparent areas stay click-through.
const app = () => window.__FAN_APP__

let channel = null
let desired = null
let appliedTimer = 0
let pollTimer = 0
let lastMask = ''

function buildRects(maskBase64, originX, originY, size) {
  if (!maskBase64 || !size) return []
  const bytes = atob(maskBase64)
  const cell = size / 64
  const rows = []
  for (let y = 0; y < 64; y++) {
    const runs = []
    let start = -1
    for (let x = 0; x < 64; x++) {
      const i = y * 64 + x
      const hit = !!(bytes.charCodeAt(i >> 3) & (1 << (i & 7)))
      if (hit && start < 0) start = x
      if (!hit && start >= 0) {
        runs.push([start, x])
        start = -1
      }
    }
    if (start >= 0) runs.push([start, 64])
    rows.push(runs)
  }
  const open = new Map()
  const rects = []
  const emit = (key, item, yEnd) => {
    const [a, b] = key.split(':').map(Number)
    rects.push([
      Math.floor(originX + a * cell),
      Math.floor(originY + item.y0 * cell),
      Math.ceil((b - a) * cell),
      Math.ceil((yEnd - item.y0) * cell),
    ])
  }
  for (let y = 0; y < 64; y++) {
    const seen = new Set()
    for (const [a, b] of rows[y]) {
      const key = a + ':' + b
      seen.add(key)
      if (!open.has(key)) open.set(key, { y0: y })
    }
    for (const [key, item] of open) {
      if (!seen.has(key)) {
        emit(key, item, y)
        open.delete(key)
      }
    }
  }
  for (const [key, item] of open) emit(key, item, 64)
  return rects
}

function hotspotRects(r, rects) {
  const w = r.maskSize
  if (!w) return
  const addDisk = (x, y, radius) => {
    const cx = r.maskOriginX + (x * w) / 768
    const cy = r.maskOriginY + (y * w) / 768
    const rr = Math.max(8, radius * w)
    rects.push([Math.round(cx - rr), Math.round(cy - rr), Math.round(rr * 2), Math.round(rr * 2)])
  }
  if (r.active === 'heart' && Array.isArray(r.heart)) addDisk(r.heart[0], r.heart[1], 0.11)
  if (r.active === 'point' && Number.isFinite(r.frame)) {
    const i = Math.round(r.frame)
    if (i >= 39 && i <= 139) {
      const raising = Math.min(1, (i - 39) / 15)
      addDisk(559 + raising * 44, 265 + raising * 23, 0.1)
    }
  }
}

function applyConfig() {
  clearTimeout(appliedTimer)
  appliedTimer = 0
  if (!desired || !app()) return
  app().configure({
    area: desired.area,
    w: desired.w,
    at: desired.at,
    settings: {
      mode: desired.mode || 'off',
      react: desired.react !== false,
      volume: 65,
      dialogues: desired.dialogues !== false,
    },
  })
  app().setDialogues(desired.dialogues !== false)
}

function scheduleApply() {
  if (appliedTimer) return
  appliedTimer = setTimeout(applyConfig, 40)
}

function reportMask() {
  if (!channel || !app()) return
  const dialog = document.querySelector('#invitation')
  if (dialog) {
    const payload = JSON.stringify({
      modal: true,
      width: window.innerWidth,
      height: window.innerHeight,
      rects: [],
      active: '',
    })
    if (payload !== lastMask) {
      lastMask = payload
      channel.updateMask(payload)
    }
    return
  }
  const r = app().review()
  if (!r || !r.ready) return
  const rects = buildRects(r.maskFrame, r.maskOriginX, r.maskOriginY, r.maskSize)
  hotspotRects(r, rects)
  const payload = JSON.stringify({
    modal: false,
    width: window.innerWidth,
    height: window.innerHeight,
    rects,
    active: r.active || '',
    sleeping: ['yawn', 'sleep'].includes(r.active),
  })
  if (payload !== lastMask) {
    lastMask = payload
    channel.updateMask(payload)
  }
}

function startPolling() {
  if (pollTimer) return
  pollTimer = setInterval(reportMask, 60)
  reportMask()
}

function connect() {
  if (!window.qt || !window.qt.webChannelTransport || typeof QWebChannel === 'undefined') {
    setTimeout(connect, 120)
    return
  }
  new QWebChannel(window.qt.webChannelTransport, (ch) => {
    channel = ch.objects && ch.objects.xiaofan
    if (!channel) {
      setTimeout(connect, 120)
      return
    }
    channel.ready()
    startPolling()
  })
}

window.__FAN_PLASMA__ = {
  configure: (cfg) => {
    const prev = app()?.review?.()
    if (desired && prev && prev.ready && prev.at && Number.isFinite(prev.at.x)) {
      cfg = { ...cfg, at: { x: prev.at.x, y: prev.at.y } }
    }
    desired = cfg
    applyConfig()
  },
  act: (key) => app()?.act(key),
  go: (p) => app()?.go(p),
  home: () => app()?.home(),
  turnNow: () => app()?.turnNow(),
  invite: () => app()?.invite(),
  setMode: (m) => {
    if (desired) desired.mode = m
    app()?.setMode(m)
  },
  setReact: (v) => {
    if (desired) desired.react = !!v
    app()?.setReact(!!v)
  },
  setDialogues: (v) => {
    if (desired) desired.dialogues = !!v
    app()?.setDialogues(!!v)
  },
  reportMask,
}

window.__FAN_PICK__ = () => {
  if (channel) channel.requestPick()
}

window.addEventListener('resize', scheduleApply)
window.addEventListener(
  'contextmenu',
  (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (channel) channel.menu(Math.round(e.clientX), Math.round(e.clientY))
  },
  true,
)
// The web preview's resize handler recomputes its default layout and pet
// size; re-assert the Plasma configuration right after it runs.
connect()
