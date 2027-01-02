// Bridge between the shared web player and the Plasma applet.
// QML polls `window.__FAN_PLASMA__.poll()` through WebEngineView.runJavaScript:
// no QWebChannel script or qrc access is needed, so the mask reports work in
// every QtWebEngine installation. The page also queues menu/picker requests.
const app = () => window.__FAN_APP__

let desired = null
let appliedTimer = 0
let pendingMenu = null
let pendingPick = false
let lastMaskJson = ''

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
      volume: voice ? 65 : 0,
      bank: selected,
      dialogues: desired.dialogues !== false,
    },
  })
  app().setDialogues(desired.dialogues !== false)
  if (desired.groundClick !== undefined) window.__FAN_NO_GROUND_CLICK__ = !desired.groundClick
}

function currentMask() {
  const dialog = document.querySelector('#invitation')
  if (dialog) {
    return {
      modal: true,
      width: window.innerWidth,
      height: window.innerHeight,
      rects: [],
    }
  }
  if (!app() || typeof app().review !== 'function') return null
  const r = app().review()
  if (!r || !r.ready) return null
  const rects = buildRects(r.maskFrame, r.maskOriginX, r.maskOriginY, r.maskSize)
  hotspotRects(r, rects)
  if (!rects.length) return null
  return {
    modal: false,
    width: window.innerWidth,
    height: window.innerHeight,
    rects,
    active: r.active || '',
  }
}

function poll() {
  var mask = null
  try {
    const m = currentMask()
    if (m) {
      const js = JSON.stringify(m)
      if (js !== lastMaskJson) lastMaskJson = js
      mask = m
    }
  } catch (e) {
    mask = null
  }
  var menu = pendingMenu
  var pick = pendingPick
  pendingMenu = null
  pendingPick = false
  return JSON.stringify({
    appReady: !!app(),
    mask: mask,
    menu: menu,
    pick: pick,
  })
}

let voice = false
let shortIdle = true
let drinkPrompt = true
let selected = Object.keys(__VOICE_SET__)[0]
const skinCache = new Map()
async function loadPlasmaSkin(id) {
  if (!id || id === 'fan') {
    app()?.setSkin({ id: 'fan' }, true)
    return
  }
  try {
    let desc = skinCache.get(id)
    if (!desc) {
      const metaRes = await fetch('./skins/' + id + '/skin.json')
      if (!metaRes.ok) return
      const meta = await metaRes.json()
      let masks = null
      try {
        const mRes = await fetch('./skins/' + id + '/hit-masks.json')
        if (mRes.ok) masks = await mRes.json()
      } catch {}
      desc = { ...meta, id, baseUrl: './skins/' + id + '/clips/', masks }
      skinCache.set(id, desc)
    }
    app()?.setSkin(desc, true)
  } catch {}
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
  act: (key) => {
    if (key === 'toggleBank') {
      selected = selected === 'v3' ? 'v2' : 'v3'
      app()?.setBank(selected)
      return
    }
    if (key === 'toggleVoice') {
      voice = !voice
      app()?.setVoice(voice)
      return
    }
    if (key === 'toggleShortIdle') {
      shortIdle = !shortIdle
      app()?.setShortIdle(shortIdle)
      return
    }
    if (key === 'toggleDrinkPrompt') {
      drinkPrompt = !drinkPrompt
      app()?.setDrinkPrompt(drinkPrompt)
      return
    }
    if (typeof key === 'string' && key.startsWith('skin:')) {
      loadPlasmaSkin(key.slice(5))
      return
    }
    app()?.act(key)
  },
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
  setGroundClick: (v) => {
    window.__FAN_NO_GROUND_CLICK__ = !v
  },
  poll,
}

window.__FAN_PICK__ = () => {
  pendingPick = true
}

window.addEventListener('resize', () => {
  if (appliedTimer) return
  appliedTimer = setTimeout(applyConfig, 40)
})
window.addEventListener(
  'contextmenu',
  (e) => {
    e.preventDefault()
    e.stopPropagation()
    pendingMenu = { x: Math.round(e.clientX), y: Math.round(e.clientY) }
  },
  true,
)
