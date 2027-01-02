import { updateMenu } from './update.mjs'
import { createFocusHideController, createWindowGroupHideHelper } from './fullscreen-watch.mjs'
import { discoverSkins } from './skins.mjs'
import { buildSystemPrompt, loadExtraLore, parseActionReply } from './persona-lore.mjs'
import {
  normalizeBaseUrl,
  describeTargetHost,
  canSendExtraLore,
  resolveConfigOnSave,
  shouldAcceptChatResponse,
  readLimitedResponseText,
} from './chat-security.mjs'
import {
  app,
  dialog,
  shell,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  powerMonitor,
  screen,
  nativeImage,
  session,
  safeStorage,
  globalShortcut,
} from 'electron'
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync, readdirSync, lstatSync } from 'node:fs'
import { join, dirname, basename } from 'node:path'
import { pathToFileURL } from 'node:url'
import { bound, ground, size } from '../../tools/fan/directions.mjs'
import { margin } from './dialogue.mjs'
import gestures from './gestures.json' with { type: 'json' }
const base = __dirname

const selftest = process.argv.includes('--roam-check')
const linux = process.platform === 'linux'
const isWin = process.platform === 'win32'
const wantsWayland =
  process.argv.includes('--fan-wayland') ||
  process.argv.some(
    (a) =>
      a === '--ozone-platform=wayland' ||
      a === '--ozone-platform=wayland-egl' ||
      (a === '--ozone-platform' && process.argv[process.argv.indexOf(a) + 1] === 'wayland'),
  )
const sessionWayland = !!process.env.WAYLAND_DISPLAY || process.env.XDG_SESSION_TYPE === 'wayland'
const x11Flag = process.argv.some(
  (a, i) => a === '--ozone-platform=x11' || (a === '--ozone-platform' && process.argv[i + 1] === 'x11'),
)
const x11Available = linux && !!process.env.DISPLAY && !wantsWayland && (!sessionWayland || x11Flag)
const waylandFallback = linux && !x11Available

app.setName(__PRODUCT__)
app.setPath('userData', join(app.getPath('appData'), selftest ? __APP_NAME__ + '-check' : __APP_NAME__))
const prefsFile = join(app.getPath('userData'), 'preferences.json')

function localDateKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

let savedPrefs = {}
if (!selftest) {
  try {
    savedPrefs = JSON.parse(readFileSync(prefsFile, 'utf8')) || {}
  } catch {}
}

let gpuAccel = savedPrefs.gpuAccel === true
// Keep conservative software compositing on Windows unless opted-in via gpuAccel or --fan-gpu.
if (isWin && !gpuAccel && !process.argv.includes('--fan-gpu')) app.disableHardwareAcceleration()
if (!app.requestSingleInstanceLock()) app.exit(0)

let w = 254,
  win,
  at,
  display,
  tray,
  mode = 'off',
  panel,
  interval,
  timer,
  label = '',
  canHit = false
const updates = { auto: false, last: 0 }
let updateItems = () => []
const banks = Object.keys(__VOICE_SET__)
let bank = banks[0]
let petTransparency = 0
let transparencySave
let volume = 0,
  dialogues = true,
  react = true,
  autoSleep = true,
  shortIdle = true,
  neglectSleep = true,
  drinkPrompt = true,
  fullscreenHide = true,
  musicSway = false,
  classicMenu = false,
  intro = false,
  onTop = true,
  activeSkinId = 'fan',
  drinkCount = 0,
  drinkDate = localDateKey()

if (!selftest) {
  if ([192, 254, 344].includes(savedPrefs.w)) w = savedPrefs.w
  if (Number.isInteger(savedPrefs.petTransparency) && savedPrefs.petTransparency >= 0 && savedPrefs.petTransparency <= 80)
    petTransparency = savedPrefs.petTransparency
  if (['off', 'free', 'rail'].includes(savedPrefs.mode)) mode = savedPrefs.mode
  if ([0, 35, 65, 100].includes(savedPrefs.voiceVolume)) volume = savedPrefs.voiceVolume
  if (banks.includes(savedPrefs.bank)) bank = savedPrefs.bank
  updates.auto = savedPrefs.autoCheck === true
  if (Number.isFinite(savedPrefs.lastCheck) && savedPrefs.lastCheck <= Date.now()) updates.last = savedPrefs.lastCheck
  dialogues = savedPrefs.dialogues !== false
  autoSleep = savedPrefs.autoSleep !== false
  shortIdle = savedPrefs.shortIdle !== false
  neglectSleep = savedPrefs.neglectSleep !== false
  drinkPrompt = savedPrefs.drinkPrompt !== false
  fullscreenHide = savedPrefs.fullscreenHide !== false
  musicSway = isWin ? savedPrefs.musicSway === true : false
  classicMenu = savedPrefs.classicMenu === true
  intro = savedPrefs.intro === true
  react = savedPrefs.react !== false
  onTop = savedPrefs.onTop !== false
  if (typeof savedPrefs.skin === 'string') activeSkinId = savedPrefs.skin
  if (savedPrefs.drinkDate === localDateKey() && Number.isInteger(savedPrefs.drinkCount) && savedPrefs.drinkCount >= 0) {
    drinkCount = savedPrefs.drinkCount
    drinkDate = savedPrefs.drinkDate
  }
  if (Number.isFinite(savedPrefs.at?.x) && Number.isFinite(savedPrefs.at?.y)) at = { x: savedPrefs.at.x, y: savedPrefs.at.y }
}

// Discover built-in skins + hot-loaded skins from app-adjacent skins/ and userData/skins/
const externalSkinDirs = [join(app.getPath('userData'), 'skins')]
if (app.isPackaged) externalSkinDirs.push(join(dirname(process.execPath), 'skins'))
else externalSkinDirs.push(join(base, 'user-skins'))
let skinCatalog = discoverSkins(base, externalSkinDirs)
if (!skinCatalog.some((s) => s.id === activeSkinId && s.status === 'ready')) activeSkinId = 'fan'

function currentSkin() {
  return skinCatalog.find((s) => s.id === activeSkinId && s.status === 'ready') || skinCatalog[0]
}

function syncDrinkDate() {
  const today = localDateKey()
  if (drinkDate !== today) {
    drinkDate = today
    drinkCount = 0
  }
}

function recordDrinkClink() {
  syncDrinkDate()
  drinkCount++
  const stage = drinkCount >= 7 ? 3 : drinkCount >= 4 ? 2 : 1
  remember()
  return { count: drinkCount, stage }
}

function remember() {
  if (selftest || (!at && !waylandFallback) || !win || win.isDestroyed()) return
  syncDrinkDate()
  try {
    mkdirSync(app.getPath('userData'), { recursive: true })
    writeFileSync(
      prefsFile + '.tmp',
      JSON.stringify({
        w,
        bank,
        voiceVolume: volume,
        petTransparency,
        autoCheck: updates.auto,
        lastCheck: updates.last,
        dialogues,
        react,
        autoSleep,
        shortIdle,
        neglectSleep,
        drinkPrompt,
        fullscreenHide,
        musicSway,
        classicMenu,
        gpuAccel,
        intro,
        onTop,
        mode,
        skin: activeSkinId,
        drinkCount,
        drinkDate,
        at,
      }),
    )
    renameSync(prefsFile + '.tmp', prefsFile)
  } catch (err) {
    console.warn('无法保存设置', err.code)
  }
  syncTray()
}

let fallbackMenu
function syncTray() {
  if (tray && waylandFallback && fallbackMenu) tray.setContextMenu(fallbackMenu())
  if (tray && linux && !waylandFallback) tray.setContextMenu(menu())
}

function recall() {
  if (!win || win.isDestroyed()) return
  if (fsWatcher?.isHidden()) fsWatcher.setHidden(false)
  if (waylandFallback) {
    win.show()
    win.focus()
    return
  }
  const box = screen.getPrimaryDisplay().workArea
  at = { x: box.x + box.width / 2, y: box.y + box.height }
  configure()
  win.showInactive()
}
app.on('second-instance', recall)

const prefs = (name) => ({
  preload: join(base, name + '.cjs'),
  backgroundThrottling: !selftest,
  sandbox: true,
  nodeIntegration: false,
  contextIsolation: true,
  autoplayPolicy: 'no-user-gesture-required',
  devTools: false,
})

function send(k, p) {
  if (win && !win.isDestroyed()) win.webContents.send('roam', k, p)
}

const napping = () => label === '打哈欠' || label === '睡着了' || label === '打盹中'
const canTurn = () =>
  label.startsWith('步行 ·') || ['可灵漫步', '可灵 · 转身起步', '可灵 · 向右走'].includes(label)

function actionAvailable(key) {
  const sk = currentSkin()
  if (sk.id === 'fan' || !sk.clips) return true
  if (key === 'demo' || key === 'tour') return !!(sk.hasStride || sk.hasWalk)
  if (key === 'lift') return true
  if (['yawn', 'nap', 'sleep', 'wake', 'bye', 'wave', 'entry', 'idle', 'look'].includes(key)) {
    const mapped = key === 'nap' ? 'sleep' : key === 'bye' ? 'wave' : key === 'look' ? (sk.clips.look ? 'look' : 'wave') : key
    return !!sk.clips[mapped] || !!sk.clips.idle
  }
  return !!sk.clips[key]
}

const SKIN_LABELS = {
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

function skinLabelFor(key, fallback) {
  return SKIN_LABELS[activeSkinId]?.[key] || fallback
}

// Discover built-in royalty-free original songs (sung by Apache 2.0 own-trained XiaoFan model)
function loadBuiltinSongs() {
  const dir = join(base, 'songs')
  if (!existsSync(dir)) return []
  const metaPath = join(dir, 'songs.json')
  if (existsSync(metaPath)) {
    try {
      const list = JSON.parse(readFileSync(metaPath, 'utf8'))
      if (Array.isArray(list)) {
        return list
          .filter((it) => it && typeof it.file === 'string' && /^[A-Za-z0-9_.-]+\.(ogg|mp3|wav)$/i.test(it.file) && existsSync(join(dir, it.file)))
          .map((it, i) => ({
            id: it.id || 'builtin_' + i,
            title: it.title || it.file.replace(/\.[^.]+$/, ''),
            tag: it.tag || '原创自训',
            url: './songs/' + encodeURIComponent(it.file),
          }))
      }
    } catch {}
  }
  try {
    return readdirSync(dir)
      .filter((f) => /\.(ogg|mp3|wav)$/i.test(f))
      .sort()
      .map((f, i) => ({
        id: 'builtin_' + i,
        title: f.replace(/\.[^.]+$/, ''),
        tag: '原创自训',
        url: './songs/' + encodeURIComponent(f),
      }))
  } catch {
    return []
  }
}

// Discover optional private-songs directory (present ONLY in private local builds, never in public repo)
function loadPrivateSongs() {
  const dir = join(base, 'private-songs')
  if (!existsSync(dir)) return []
  try {
    const files = readdirSync(dir).filter((f) => /\.(mp3|wav|ogg|m4a|flac)$/i.test(f)).sort()
    return files.map((f, i) => ({
      id: 'priv_' + i,
      title: f.replace(/\.[^.]+$/, ''),
      url: './private-songs/' + encodeURIComponent(f),
    }))
  } catch {
    return []
  }
}

// ---- Optional BYOK / Local-Ollama AI Companion Chat ----
const chatConfigFile = join(app.getPath('userData'), 'ai-chat-config.json')
const userLoreDir = join(app.getPath('userData'), 'lore')
const extraLoreDirs = [userLoreDir, app.isPackaged ? join(dirname(process.execPath), 'lore') : join(base, 'lore')]
let chatWin = null
let chatHistory = [] // { role: 'user'|'assistant', content, actionLabel? }
let sessionVolatileKey = '' // Only used in RAM if OS safeStorage is unavailable; NEVER written plaintext to disk
let activeChatAbort = null
let chatSessionGen = 0

function resetChatSession() {
  chatSessionGen++
  if (activeChatAbort) {
    try {
      activeChatAbort.abort()
    } catch {}
    activeChatAbort = null
  }
  chatHistory = []
}

function readChatConfig() {
  const empty = { baseUrl: '', model: '', apiKey: '', hasKey: false, sendExtraLore: false, loreAuthorizedUrl: '' }
  if (selftest || !existsSync(chatConfigFile)) return empty
  try {
    const raw = JSON.parse(readFileSync(chatConfigFile, 'utf8')) || {}
    let apiKey = ''
    if (typeof raw.encryptedKey === 'string' && raw.encryptedKey) {
      try {
        if (safeStorage.isEncryptionAvailable()) {
          apiKey = safeStorage.decryptString(Buffer.from(raw.encryptedKey, 'base64'))
        }
      } catch {}
    } else if (sessionVolatileKey) {
      apiKey = sessionVolatileKey
    }
    const norm = normalizeBaseUrl(raw.baseUrl || '')
    const baseUrl = norm.ok ? norm.url : ''
    const loreNorm = normalizeBaseUrl(raw.loreAuthorizedUrl || '')
    const rawLoreAuth = loreNorm.ok ? loreNorm.url : ''
    const allowLore = canSendExtraLore({
      baseUrl,
      sendExtraLore: raw.sendExtraLore === true,
      loreAuthorizedUrl: rawLoreAuth,
    })
    return {
      baseUrl,
      model: typeof raw.model === 'string' ? raw.model : '',
      apiKey,
      hasKey: !!apiKey,
      sendExtraLore: allowLore,
      loreAuthorizedUrl: allowLore ? rawLoreAuth : '',
    }
  } catch {
    return empty
  }
}

function writeChatConfig({ baseUrl, model, apiKey, sendExtraLore = false, loreAuthorizedUrl = '' }) {
  mkdirSync(app.getPath('userData'), { recursive: true })
  const allowLore = canSendExtraLore({ baseUrl, sendExtraLore: !!sendExtraLore, loreAuthorizedUrl })
  const payload = {
    baseUrl,
    model,
    sendExtraLore: allowLore,
    loreAuthorizedUrl: allowLore ? baseUrl : '',
  }
  let keyVolatile = false
  if (apiKey) {
    if (safeStorage.isEncryptionAvailable()) {
      payload.encryptedKey = safeStorage.encryptString(apiKey).toString('base64')
      sessionVolatileKey = ''
    } else {
      // Security: NEVER fall back to writing plaintext API keys to disk.
      sessionVolatileKey = apiKey
      keyVolatile = true
    }
  } else {
    sessionVolatileKey = ''
  }
  writeFileSync(chatConfigFile + '.tmp', JSON.stringify(payload, null, 2), 'utf8')
  renameSync(chatConfigFile + '.tmp', chatConfigFile)
  return { keyVolatile }
}

function countExtraLoreFiles() {
  let n = 0
  for (const dir of extraLoreDirs) {
    if (!dir || !existsSync(dir)) continue
    try {
      n += readdirSync(dir).filter((f) => /\.(md|txt)$/i.test(f) && !f.startsWith('.')).length
    } catch {}
  }
  return n
}

function ensureChatWindow(showWindow = true) {
  if (chatWin && !chatWin.isDestroyed()) {
    if (showWindow) {
      chatWin.show()
      chatWin.focus()
    }
    return chatWin
  }
  const area = (display || screen.getPrimaryDisplay()).workArea
  const cw = 528,
    ch = 580
  chatWin = new BrowserWindow({
    width: cw,
    height: ch,
    x: Math.round(area.x + area.width - cw - 36),
    y: Math.round(area.y + area.height - ch - 36),
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: onTop,
    skipTaskbar: false,
    show: false,
    hasShadow: false,
    webPreferences: prefs('chat-preload'),
  })
  chatWin.setIcon(nativeImage.createFromPath(join(base, 'icon.png')))
  chatWin.on('close', (e) => {
    if (!quitting) {
      e.preventDefault()
      chatWin.hide()
    }
  })
  chatWin.once('ready-to-show', () => {
    if (showWindow && !selftest && chatWin && !chatWin.isDestroyed()) {
      chatWin.show()
      chatWin.focus()
    }
  })
  chatWin.loadFile(join(base, 'chat.html')).catch(() => {})
  return chatWin
}

// ---- Jukebox Window & System Loopback ----
let jukeboxWin = null
let jukeboxReady = false
let jukeboxPlaying = false
let pendingDroppedTracks = []

function sendJukebox(k, p) {
  if (jukeboxWin && !jukeboxWin.isDestroyed() && jukeboxReady) jukeboxWin.webContents.send('jukebox', k, p)
}

function ensureJukeboxWindow(showWindow = true) {
  if (jukeboxWin && !jukeboxWin.isDestroyed()) {
    if (showWindow) {
      jukeboxWin.show()
      jukeboxWin.focus()
    }
    return jukeboxWin
  }
  const area = (display || screen.getPrimaryDisplay()).workArea
  const jw = 518,
    jh = 540
  jukeboxReady = false
  jukeboxWin = new BrowserWindow({
    width: jw,
    height: jh,
    x: Math.round(area.x + area.width - jw - 28),
    y: Math.round(area.y + area.height - jh - 28),
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: onTop,
    skipTaskbar: false,
    show: false,
    hasShadow: false,
    webPreferences: prefs('jukebox-preload'),
  })
  jukeboxWin.setIcon(nativeImage.createFromPath(join(base, 'icon.png')))
  jukeboxWin.on('close', (e) => {
    if (!quitting) {
      e.preventDefault()
      jukeboxWin.hide()
    }
  })
  jukeboxWin.once('ready-to-show', () => {
    if (showWindow && !selftest && jukeboxWin && !jukeboxWin.isDestroyed()) {
      jukeboxWin.show()
      jukeboxWin.focus()
    }
  })
  jukeboxWin.loadFile(join(base, 'jukebox.html')).catch(() => {})
  return jukeboxWin
}

// ---- Custom Obsidian-Sakura HTML Context Menu ----
let menuWin = null

function changePetTransparency(value) {
  if (!Number.isInteger(value) || value < 0 || value > 80 || value === petTransparency) return
  petTransparency = value
  send('petTransparency', value)
  // Continuous preview via IPC, one preferences write after the drag.
  clearTimeout(transparencySave)
  transparencySave = setTimeout(remember, 180)
}

function buildMenuState() {
  syncDrinkDate()
  const sk = currentSkin()
  const albumSecs = { stage: [], tricks: [], moments: [], theatre: [] }
  for (const [key, item] of Object.entries(gestures)) {
    if (!item.album) continue
    const sec = item.section ?? 'theatre'
    if (albumSecs[sec]) albumSecs[sec].push({ key, label: skinLabelFor(key, item.label) })
  }
  const availKeys = [
    ...Object.keys(gestures),
    'entry', 'lift', 'tipsy', 'heart', 'call', 'smile', 'poke', 'shush', 'jealous',
    'point', 'bye', 'tour', 'demo', 'turn', 'pat', 'sip', 'toast', 'yawn', 'nap', 'sleep', 'wake', 'look',
  ]
  const available = Object.fromEntries(availKeys.map((k) => [k, actionAvailable(k)]))
  return {
    napping: napping(),
    canTurn: canTurn(),
    canWalk: !!(sk.hasStride || sk.hasWalk),
    skin: activeSkinId,
    skinLabels: SKIN_LABELS[activeSkinId] || {},
    skins: skinCatalog.map((s) => ({ id: s.id, name: s.name, status: s.status })),
    albums: albumSecs,
    available,
    drinkCount,
    ruleTrickExit: drinkCount >= 3,
    jukeboxPlaying,
    w,
    voiced: __VOICED__,
    petTransparency,
    volume,
    mode,
    dialogues,
    react,
    shortIdle,
    autoSleep,
    neglectSleep,
    drinkPrompt,
    fullscreenHide,
    hotkeyReady: !!fsWatcher?.isRegistered(),
    musicSway,
    gpuAccel,
    intro,
    onTop,
    isWin,
    canUpdate: !selftest && process.arch === 'x64' && (linux || isWin),
    autoCheck: updates.auto,
  }
}

function closeHtmlMenu() {
  if (menuWin && !menuWin.isDestroyed()) menuWin.hide()
}

function openHtmlMenu(cursorPt) {
  const pt = cursorPt || screen.getCursorScreenPoint()
  const disp = screen.getDisplayNearestPoint(pt)
  const area = disp.workArea
  const mw = 456
  const mh = Math.min(560, Math.max(380, area.height - 24))
  let mx = Math.round(pt.x + 8)
  let my = Math.round(pt.y - mh + 40)
  if (mx + mw > area.x + area.width) mx = Math.round(pt.x - mw - 8)
  if (mx < area.x) mx = area.x + 4
  if (my < area.y) my = area.y + 4
  if (my + mh > area.y + area.height) my = area.y + area.height - mh - 4

  if (!menuWin || menuWin.isDestroyed()) {
    menuWin = new BrowserWindow({
      width: mw,
      height: mh,
      x: mx,
      y: my,
      frame: false,
      transparent: true,
      resizable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      hasShadow: false,
      webPreferences: prefs('menu-preload'),
    })
    menuWin.on('blur', () => {
      if (!selftest) closeHtmlMenu()
    })
    menuWin.on('closed', () => {
      menuWin = null
    })
    menuWin.loadFile(join(base, 'menu.html')).then(() => {
      if (!menuWin || menuWin.isDestroyed()) return
      menuWin.webContents.send('menu-state', buildMenuState())
      menuWin.setAlwaysOnTop(true, 'pop-up-menu')
      if (!selftest) {
        menuWin.show()
        menuWin.focus()
      }
    }).catch(() => {})
  } else {
    menuWin.setBounds({ x: mx, y: my, width: mw, height: mh })
    menuWin.webContents.send('menu-state', buildMenuState())
    menuWin.setAlwaysOnTop(true, 'pop-up-menu')
    if (!selftest) {
      menuWin.show()
      menuWin.focus()
    }
  }
}

function setSkin(id, announce = true) {
  const target = skinCatalog.find((s) => s.id === id && s.status === 'ready')
  if (!target) return false
  activeSkinId = target.id
  if (!target.hasStride && !target.hasWalk && mode !== 'off') {
    mode = 'off'
    send('mode', 'off')
  }
  send('skin', { ...target, announce })
  sendJukebox('skin', { id: target.id })
  remember()
  return true
}

function toggleSetting(key) {
  if (key === 'shortIdle') {
    shortIdle = !shortIdle
    send('shortIdle', shortIdle)
  } else if (key === 'autoSleep') {
    autoSleep = !autoSleep
    if (!autoSleep) send('idleTime', 0)
  } else if (key === 'neglectSleep') {
    neglectSleep = !neglectSleep
    send('neglectSleep', neglectSleep)
  } else if (key === 'drinkPrompt') {
    drinkPrompt = !drinkPrompt
    send('drinkPrompt', drinkPrompt)
  } else if (key === 'dialogues') {
    dialogues = !dialogues
    send('dialogues', dialogues)
    if (!dialogues && label === '待机' && actionAvailable('shush')) send('act', 'shush')
  } else if (key === 'react') {
    react = !react
    send('react', react)
  } else if (key === 'intro') {
    intro = !intro
  } else if (key === 'onTop') {
    onTop = !onTop
    win?.setAlwaysOnTop(onTop)
    jukeboxWin?.setAlwaysOnTop(onTop)
    chatWin?.setAlwaysOnTop(onTop)
  } else if (key === 'fullscreenHide') {
    fullscreenHide = !fullscreenHide
    fsWatcher?.setEnabled(fullscreenHide && !selftest)
  } else if (key === 'toggleHideNow') {
    fsWatcher?.toggleHidden()
    return
  } else if (key === 'musicSway' && isWin) {
    musicSway = !musicSway
    if (musicSway) {
      ensureJukeboxWindow(false)
      setTimeout(() => sendJukebox('sway', true), 400)
    } else {
      sendJukebox('sway', false)
      send('sway', false)
    }
  } else if (key === 'classicMenu') {
    classicMenu = !classicMenu
    closeHtmlMenu()
  } else if (key === 'gpuAccel' && isWin) {
    gpuAccel = !gpuAccel
  } else if (key === 'autoCheck') {
    const items = updateItems()
    const autoItem = items.find((i) => i.type === 'checkbox')
    if (autoItem?.click) autoItem.click({ checked: !updates.auto })
    return
  }
  remember()
}

// ---- Graceful Farewell Exit ----
let quitting = false
let farewellTimer = 0

function forceExitNow() {
  quitting = true
  clearTimeout(farewellTimer)
  fsWatcher?.stop()
  app.quit()
}

function requestQuit() {
  if (selftest || waylandFallback || quitting || !win || win.isDestroyed() || !win.isVisible()) {
    return forceExitNow()
  }
  quitting = true
  closeHtmlMenu()
  send('act', 'farewell')
  farewellTimer = setTimeout(() => {
    fsWatcher?.stop()
    app.quit()
  }, 3500)
}

function menu() {
  syncDrinkDate()
  const sk = currentSkin()
  const canWalk = !!(sk.hasStride || sk.hasWalk)
  return Menu.buildFromTemplate([
    {
      label: napping() ? '轻声叫醒' : (activeSkinId === 'fan' ? '叫小梵 · 歪头回应' : '叫小梵 · ' + skinLabelFor('look', '歪头回应')),
      click: () => send('act', 'look'),
    },
    { label: '💬 和小梵聊天（AI）', click: () => ensureChatWindow(true) },
    { label: '🎵 打开点歌台', click: () => ensureJukeboxWindow(true) },
    ...(actionAvailable(activeSkinId === 'goddess' ? 'offer' : 'toast')
      ? [
          {
            label: activeSkinId === 'goddess' ? '✨ 丰饶赐福' : activeSkinId === 'original' ? '🥂 举杯敬酒' : '和小梵碰杯',
            click: () => send('act', activeSkinId === 'goddess' ? 'offer' : 'toast'),
          },
        ]
      : []),
    { label: '🎲 万魔殿幸运杯', click: () => send('act', 'luckyCup') },
    { label: '🧊 递杯冰水醒酒', click: () => send('act', 'soberIce') },
    { label: `今天陪她喝了 ${drinkCount} 杯`, enabled: false },
    {
      label: '换装形态',
      submenu: skinCatalog.map((s) => ({
        label: s.status === 'ready' ? s.name : `${s.name}（制作中）`,
        type: 'radio',
        checked: activeSkinId === s.id,
        enabled: s.status === 'ready',
        click: () => setSkin(s.id, true),
      })),
    },
    ...[
      ['stage', '舞台演出'],
      ['tricks', '桌面把戏'],
      ['moments', '奇遇时刻'],
      ['theatre', '小梵剧场'],
    ]
      .map(([section, title]) => {
        const sub = Object.entries(gestures)
          .filter(([key, item]) => item.album && (item.section ?? 'theatre') === section && actionAvailable(key))
          .map(([key, item]) => ({ label: skinLabelFor(key, item.label), click: () => send('act', key) }))
        return sub.length ? { label: title, submenu: sub } : null
      })
      .filter(Boolean),
    { label: '爱心邀请', click: invite },
    {
      label: '打盹与睡觉',
      submenu: [
        { label: '只打个哈欠', click: () => send('act', 'yawn') },
        { label: '打个盹 · 过一会儿醒', click: () => send('act', 'nap') },
        { label: '让小梵睡觉', click: () => send('act', 'sleep') },
        { label: '轻声叫醒', enabled: napping(), click: () => send('act', 'wake') },
        { type: 'separator' },
        {
          label: '短待机自动找事做',
          type: 'checkbox',
          checked: shortIdle,
          click: () => toggleSetting('shortIdle'),
        },
        {
          label: '电脑空闲 3 分钟后入睡',
          type: 'checkbox',
          checked: autoSleep,
          click: () => toggleSetting('autoSleep'),
        },
        {
          label: '15 分钟没理她就入睡',
          type: 'checkbox',
          checked: neglectSleep,
          click: () => toggleSetting('neglectSleep'),
        },
      ],
    },
    {
      label: '更多动作',
      submenu: [
        ['entry', '再来一次登场'],
        ['lift', '提起演示 · 也可按住拖动'],
        ['tipsy', skinLabelFor('tipsy', '我才没醉')],
        ['heart', skinLabelFor('heart', '送你一颗心')],
        ['call', '撒娇招呼'],
        ['smile', skinLabelFor('smile', '夸夸她')],
        ['poke', skinLabelFor('poke', '戳戳脸颊')],
        ['shush', skinLabelFor('shush', '嘘，替我保密')],
        ['jealous', skinLabelFor('jealous', '吃醋了')],
        ['point', '看那边 · 点指尖选落脚点'],
        ['bye', skinLabelFor('wave', '明天见 · 挥手鞠躬')],
        null,
        ['tour', '斜向连续改道'],
        ['demo', '左右往返 · 连续步行'],
        ['turn', '可灵漫步 · 完整动作'],
      ]
        .filter((x) => x === null || actionAvailable(x[0]))
        .map((x) => (x === null ? { type: 'separator' } : { label: x[1], click: () => send('act', x[0]) })),
    },
    ...(__VOICED__
      ? [
          {
            label: '日语配音',
            submenu: [
              ...(banks.length > 1
                ? [
                    ...banks.map((id) => ({
                      label: '音色 ' + id.slice(1) + ' 号',
                      type: 'radio',
                      checked: bank === id,
                      click: () => {
                        bank = id
                        send('bank', id)
                        if (volume === 0) {
                          volume = 65
                          send('level', volume)
                        }
                        remember()
                      },
                    })),
                    { type: 'separator' },
                  ]
                : []),
              ...[0, 35, 65, 100].map((v) => ({
                label: v ? v + '%' : '静音',
                type: 'radio',
                checked: volume === v,
                click: () => {
                  volume = v
                  send('level', volume)
                  remember()
                },
              })),
            ],
          },
        ]
      : []),
    {
      label: '定时讨酒共饮',
      type: 'checkbox',
      checked: drinkPrompt,
      click: () => toggleSetting('drinkPrompt'),
    },
    {
      label: '显示对话气泡',
      type: 'checkbox',
      checked: dialogues,
      click: () => toggleSetting('dialogues'),
    },
    {
      label: '主动回应鼠标停留',
      type: 'checkbox',
      checked: react,
      click: () => toggleSetting('react'),
    },
    {
      label: fsWatcher?.isHidden()
        ? '显示小梵（退出隐身）'
        : fsWatcher?.isRegistered()
          ? '暂时隐身小梵（Ctrl+Shift+H）'
          : '暂时隐身小梵（托盘点击恢复）',
      click: () => fsWatcher?.toggleHidden(),
    },
    {
      label: fullscreenHide && !fsWatcher?.isRegistered()
        ? '全屏隐身快捷键（Ctrl+Shift+H 已被其他程序占用）'
        : '全屏隐身快捷键（Ctrl+Shift+H）',
      type: 'checkbox',
      checked: fullscreenHide,
      click: () => toggleSetting('fullscreenHide'),
    },
    ...(isWin
      ? [
          {
            label: '听电脑音乐跟拍摇摆',
            type: 'checkbox',
            checked: musicSway,
            click: () => toggleSetting('musicSway'),
          },
        ]
      : []),
    {
      label: '使用经典菜单',
      type: 'checkbox',
      checked: classicMenu,
      click: () => toggleSetting('classicMenu'),
    },
    { type: 'separator' },
    { label: '现在回头', enabled: canTurn(), click: () => send('turnNow') },
    ...(actionAvailable('sip') ? [{ label: skinLabelFor('sip', '喝一口'), click: () => send('act', 'sip') }] : []),
    ...(actionAvailable('pat') ? [{ label: skinLabelFor('pat', '摸摸头'), click: () => send('act', 'pat') }] : []),
    { type: 'separator' },
    {
      label: '启动时播放爱心邀请',
      type: 'checkbox',
      checked: intro,
      click: () => toggleSetting('intro'),
    },
    { label: '选个落脚点…   Shift + 单击', enabled: canWalk, click: select },
    { label: '走回任务栏', enabled: canWalk, click: () => send('home') },
    ...[
      ['rail', '沿任务栏散步'],
      ['free', '桌面自由散步'],
      ['off', '停下散步'],
    ].map(([key, text]) => ({
      label: text,
      type: 'radio',
      enabled: key === 'off' || canWalk,
      checked: mode === key,
      click: () => {
        mode = key
        send('mode', key)
        remember()
      },
    })),
    { type: 'separator' },
    {
      label: '保持置顶',
      type: 'checkbox',
      checked: onTop,
      click: () => toggleSetting('onTop'),
    },
    ...(isWin
      ? [
          {
            label: '硬件加速（重启生效）',
            type: 'checkbox',
            checked: gpuAccel,
            click: () => toggleSetting('gpuAccel'),
          },
        ]
      : []),
    {
      label: '大小',
      submenu: [192, 254, 344].map((n) => ({
        label: n === 192 ? '小号' : n === 254 ? '标准' : '大号',
        type: 'radio',
        checked: n === w,
        click: () => {
          w = n
          configure()
        },
      })),
    },
    {
      label: '小梵透明度 · ' + petTransparency + '%',
      submenu: [0, 20, 40, 60, 80].map((value) => ({
        label: value === 0 ? '0% · 默认' : value + '%',
        type: 'radio',
        checked: petTransparency === value,
        click: () => changePetTransparency(value),
      })),
    },
    { label: '回到主屏中央', click: recall },
    ...updateItems(),
    { label: drinkCount >= 3 ? '再陪我一分钟嘛 ♥（退出）' : '退出小梵', click: requestQuit },
  ])
}

let invitation, idlePoll, fsWatcher, windowHideGroup
function invite() {
  if (panel || invitation || !display) return
  closeHtmlMenu()
  const area = display.workArea
  const width = Math.min(1170, Math.round(area.width * 0.96), Math.round(area.height * 1.34))
  const height = Math.ceil(width / 1.44)
  const board = new BrowserWindow({
    width,
    height,
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2),
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    hasShadow: false,
    webPreferences: prefs('invite'),
  })
  invitation = board
  send('choose', 'invitation')
  let answer = 'cancel'
  const dismiss = () => {
    if (!board.isDestroyed()) board.close()
  }
  const dismissOnAnswer = (e, v) => {
    if (e.sender !== board.webContents || !['yes', 'no', 'hesitated', 'cancel'].includes(v)) return
    answer = v
    dismiss()
  }
  ipcMain.on('answer', dismissOnAnswer)
  board.once('ready-to-show', () => {
    if (!selftest && !board.isDestroyed()) {
      board.setAlwaysOnTop(true, 'pop-up-menu')
      board.show()
      board.focus()
    }
  })
  board.on('closed', () => {
    ipcMain.off('answer', dismissOnAnswer)
    invitation = null
    send('resume')
    send('answer', answer)
  })
  board.once('blur', dismiss)
  board.webContents.once('render-process-gone', dismiss)
  board.loadFile(join(base, 'invite.html')).catch(dismiss)
}

function select() {
  if (panel || invitation) return
  closeHtmlMenu()
  send('choose')
  const box = display.workArea
  const picker = new BrowserWindow({
    ...box,
    transparent: true,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    webPreferences: prefs('choose'),
  })
  panel = picker
  picker.setAlwaysOnTop(true, 'pop-up-menu')
  picker.on('closed', () => {
    panel = null
    clearTimeout(timer)
    send('resume')
  })
  picker.once('ready-to-show', () => {
    if (!selftest && !picker.isDestroyed()) {
      picker.show()
      picker.focus()
    }
  })
  picker.on('blur', () => {
    if (!picker.isDestroyed()) picker.close()
  })
  picker.loadFile(join(base, 'choose.html'))
  timer = setTimeout(() => {
    if (!picker.isDestroyed()) picker.close()
  }, 15000)
}

function placeWindow(x, y) {
  win.setBounds({ x, y, width: w, height: w + 2 * margin })
}
function placeAtAnchor() {
  placeWindow(Math.round(at.x - w / 2), Math.round(at.y - (w * ground) / size) - margin)
}
function configure(arrive = false) {
  display = screen.getPrimaryDisplay()
  const area = display.workArea
  w = Math.min(w, area.width, area.height)
  at = at || {
    x: area.x + area.width * (selftest ? 0.38 : 0.29),
    y: area.y + area.height,
  }
  at = bound(at.x, at.y, area, w)
  placeAtAnchor()
  send('config', {
    area,
    w,
    at,
    arrive,
    settings: {
      mode,
      react: react && !selftest,
      bank,
      volume,
      petTransparency,
      dialogues,
      shortIdle: shortIdle && !selftest,
      neglectSleep: neglectSleep && !selftest,
      drinkPrompt: drinkPrompt && !selftest,
      selftest,
      gpuAccel,
      skinDesc: currentSkin(),
    },
  })
  syncTray()
}

function lock(nav) {
  nav.setWindowOpenHandler(() => ({ action: 'deny' }))
  nav.on('will-navigate', (e) => e.preventDefault())
}
app.on('web-contents-created', (_, nav) => lock(nav))

async function startWaylandFallback() {
  win = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 640,
    minHeight: 480,
    title: '小梵桌宠 · 应用内模式（Wayland）',
    autoHideMenuBar: true,
    webPreferences: {
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
      devTools: false,
    },
  })
  const icon = nativeImage.createFromPath(join(base, 'icon.png'))
  win.setIcon(icon)
  fallbackMenu = () =>
    Menu.buildFromTemplate([
      { label: '小梵桌宠 · 应用内模式（Wayland）', enabled: false },
      { label: '显示窗口', click: recall },
      { type: 'separator' },
      ...updateItems(),
      { label: '退出小梵', click: () => app.quit() },
    ])
  tray = new Tray(icon.resize({ width: 32, height: 32 }))
  tray.setToolTip('小梵桌宠 · 应用内模式（Wayland）')
  if (linux) tray.setContextMenu(fallbackMenu())
  else tray.on('right-click', () => tray.popUpContextMenu(fallbackMenu()))
  tray.on('click', recall)
  win.on('close', () => app.quit())
  await win.loadFile(join(base, 'preview.html'))
}

function setClickThrough(ignore) {
  if (linux) win.setIgnoreMouseEvents(ignore)
  else win.setIgnoreMouseEvents(ignore, ignore ? { forward: true } : undefined)
}

app.whenReady().then(async () => {
  // Windows loopback audio handler for optional system music beat sway (in-memory only, never recorded)
  if (isWin && session.defaultSession?.setDisplayMediaRequestHandler) {
    session.defaultSession.setDisplayMediaRequestHandler((_, callback) => {
      callback({ audio: 'loopback' })
    })
  }
  powerMonitor.on('shutdown', forceExitNow)

  if (!selftest && process.arch === 'x64' && (linux || isWin))
    updateItems = updateMenu({
      app,
      shell,
      dialog,
      prefsFile,
      remember,
      settings: updates,
      refresh: () => syncTray(),
    })
  if (waylandFallback) {
    if (selftest) throw Error('Wayland 原生环境无法定位桌面窗口，请通过 X11/XWayland 运行桌面自测')
    await startWaylandFallback()
    return
  }
  win = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    focusable: false,
    alwaysOnTop: onTop,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: prefs('preload'),
  })
  if (selftest) {
    win.webContents.setAudioMuted(true)
    if (isWin) win.setOpacity(0)
    win.webContents.on('console-message', (event) => console.log('renderer', event.message))
  }
  win.once('ready-to-show', () => win.showInactive())
  setClickThrough(true)

  const icon = nativeImage.createFromPath(join(base, 'icon.png'))
  tray = new Tray(icon.resize({ width: 32, height: 32 }))
  tray.setToolTip('小梵桌宠 0.3.1 · 右键菜单')
  if (linux) tray.setContextMenu(menu())
  else tray.on('right-click', () => tray.popUpContextMenu(menu()))
  tray.on('click', recall)

  windowHideGroup = createWindowGroupHideHelper(
    () => ({
      pet: win,
      transients: [menuWin, panel, invitation],
      companions: [chatWin, jukeboxWin],
    }),
    { onPause: (p) => send('pause', p) },
  )

  fsWatcher = createFocusHideController(globalShortcut, (isHidden) => {
    if (!win || win.isDestroyed() || quitting) return
    if (selftest && !globalThis.__FAN_TEST_ALLOW_HIDE__) return
    windowHideGroup.apply(isHidden)
    syncTray()
  })

  ipcMain.on('init', () => configure(!intro))
  ipcMain.on('pick', (e) => {
    if (e.sender === win.webContents) select()
  })
  ipcMain.on('invite', (e) => {
    if (e.sender === win.webContents) invite()
  })
  ipcMain.on('farewell-done', (e) => {
    if (e.sender === win.webContents && quitting) forceExitNow()
  })
  ipcMain.on('drink-clink', (e) => {
    if (e.sender !== win.webContents) return
    send('drinkStage', recordDrinkClink())
  })
  ipcMain.on('voice-active', (e, active) => {
    if (e.sender === win.webContents) sendJukebox('duck', !!active)
  })
  ipcMain.on('picked', (e, p) => {
    if (!panel || e.sender !== panel.webContents) return
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      const bounds = panel.getContentBounds()
      if (selftest) console.log('Picker', bounds, p)
      send('go', { x: p.x + bounds.x, y: p.y + bounds.y })
    }
    panel.close()
  })
  ipcMain.on('place', (e, p) => {
    if (e.sender !== win.webContents || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return
    at = bound(p.x, p.y, display.workArea, w)
    placeAtAnchor()
  })
  ipcMain.on('status', (_, s) => {
    const wasNapping = napping()
    label = s
    if (s === '待机') remember()
    if (napping() !== wasNapping) syncTray()
    if (selftest && /失败/.test(s)) throw Error(s)
    if (selftest) console.log(s)
  })
  ipcMain.on('hit', (_, v) => {
    canHit = !!v
    setClickThrough(!canHit)
  })
  ipcMain.on('menu', (e) => {
    if (e.sender !== win.webContents) return
    if (classicMenu) {
      if (linux) menu().popup({ window: win })
      else tray.popUpContextMenu(menu())
    } else {
      openHtmlMenu()
    }
  })

  // Custom HTML Menu IPC (strict command whitelist + sender check)
  ipcMain.on('menu-close', (e) => {
    if (menuWin && e.sender === menuWin.webContents) closeHtmlMenu()
  })
  ipcMain.on('menu-cmd', (e, payload) => {
    if (!menuWin || e.sender !== menuWin.webContents || !payload || typeof payload !== 'object') return
    const { cmd, arg } = payload
    // Do not rebuild or hide the menu under an active slider.
    if (cmd === 'petTransparency') return changePetTransparency(arg)
    const keepOpen = cmd === 'toggle' && arg !== 'classicMenu'
    if (!keepOpen) closeHtmlMenu()
    if (cmd === 'act' && typeof arg === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(arg)) {
      send('act', arg)
    } else if (cmd === 'mode' && ['off', 'free', 'rail'].includes(arg)) {
      mode = arg
      send('mode', arg)
      remember()
    } else if (cmd === 'size' && [192, 254, 344].includes(arg)) {
      w = arg
      configure()
      remember()
    } else if (cmd === 'volume' && [0, 35, 65, 100].includes(arg)) {
      volume = arg
      send('level', arg)
      remember()
    } else if (cmd === 'skin' && typeof arg === 'string') {
      setSkin(arg, true)
    } else if (cmd === 'toggle' && typeof arg === 'string') {
      toggleSetting(arg)
      if (keepOpen && menuWin && !menuWin.isDestroyed() && menuWin.isVisible()) {
        menuWin.webContents.send('menu-state', buildMenuState())
      }
    } else if (cmd === 'jukebox') {
      ensureJukeboxWindow(true)
    } else if (cmd === 'chat') {
      ensureChatWindow(true)
    } else if (cmd === 'invite') {
      invite()
    } else if (cmd === 'pick') {
      select()
    } else if (cmd === 'home') {
      send('home')
    } else if (cmd === 'turnNow') {
      send('turnNow')
    } else if (cmd === 'recall') {
      recall()
    } else if (cmd === 'checkUpdate') {
      const items = updateItems()
      if (items[0]?.click) items[0].click()
    } else if (cmd === 'quit') {
      requestQuit()
    }
  })

  // Drag-and-drop audio files onto 小梵 or Jukebox -> queue & play immediately
  ipcMain.on('drop-audio', (e, paths) => {
    const validSender = e.sender === win.webContents || (jukeboxWin && e.sender === jukeboxWin.webContents)
    if (!validSender || !Array.isArray(paths)) return
    const tracks = []
    for (const raw of paths.slice(0, 16)) {
      if (typeof raw !== 'string' || !/\.(mp3|wav|ogg|m4a|flac|aac|opus)$/i.test(raw)) continue
      try {
        if (!existsSync(raw) || !lstatSync(raw).isFile()) continue
        tracks.push({
          id: 'drop_' + Date.now() + '_' + tracks.length,
          title: basename(raw).replace(/\.[^.]+$/, ''),
          url: pathToFileURL(raw).href,
        })
      } catch {}
    }
    if (!tracks.length) return
    ensureJukeboxWindow(true)
    if (jukeboxReady) sendJukebox('addDropped', { tracks, autoPlay: true })
    else pendingDroppedTracks.push(...tracks)
    send('act', 'dropAudio')
  })

  // Optional BYOK / Local-Ollama AI Companion Chat IPC
  ipcMain.handle('chat-get-config', (e) => {
    if (!chatWin || e.sender !== chatWin.webContents) return null
    const cfg = readChatConfig()
    return {
      baseUrl: cfg.baseUrl,
      model: cfg.model,
      hasKey: cfg.hasKey,
      sendExtraLore: cfg.sendExtraLore,
      loreAuthorizedUrl: cfg.loreAuthorizedUrl,
      targetHost: describeTargetHost(cfg.baseUrl).host,
      loreCount: countExtraLoreFiles(),
      history: chatHistory.slice(-24),
    }
  })
  ipcMain.handle('chat-save-config', (e, next) => {
    if (!chatWin || e.sender !== chatWin.webContents || !next || typeof next !== 'object') return { ok: false }
    const norm = normalizeBaseUrl(next.baseUrl || '')
    if (!norm.ok) return { ok: false, error: norm.error }
    const model = String(next.model || '').trim()
    const prev = readChatConfig()
    const loreAuthNorm = normalizeBaseUrl(next.loreAuthorizedForUrl || '')
    const loreAuthorizedForUrl = loreAuthNorm.ok ? loreAuthNorm.url : ''
    const resolved = resolveConfigOnSave({
      prevUrl: prev.baseUrl,
      nextUrl: norm.url,
      prevKey: prev.apiKey,
      inputKey: next.apiKey,
      keepKey: !!next.keepKey,
      clearKey: !!next.clearKey,
      prevSendExtraLore: prev.sendExtraLore,
      prevLoreAuthorizedUrl: prev.loreAuthorizedUrl,
      nextSendExtraLore: next.sendExtraLore === true,
      loreAuthorizedForUrl,
    })
    if (resolved.urlChanged || next.clearKey) resetChatSession()
    const { keyVolatile } = writeChatConfig({
      baseUrl: norm.url,
      model,
      apiKey: resolved.apiKey,
      sendExtraLore: resolved.sendExtraLore,
      loreAuthorizedUrl: resolved.loreAuthorizedUrl,
    })
    return {
      ok: true,
      baseUrl: norm.url,
      model,
      hasKey: !!resolved.apiKey,
      sendExtraLore: resolved.sendExtraLore,
      loreAuthorizedUrl: resolved.loreAuthorizedUrl,
      urlChanged: resolved.urlChanged,
      loreRevoked: resolved.loreRevoked,
      keyVolatile,
      targetHost: describeTargetHost(norm.url).host,
      loreCount: countExtraLoreFiles(),
    }
  })
  ipcMain.handle('chat-clear', (e) => {
    if (!chatWin || e.sender !== chatWin.webContents) return false
    resetChatSession()
    return true
  })
  ipcMain.handle('chat-open-lore', (e) => {
    if (!chatWin || e.sender !== chatWin.webContents) return false
    mkdirSync(userLoreDir, { recursive: true })
    const readme = join(userLoreDir, '放这里就能让小梵记住.txt')
    if (!existsSync(readme)) {
      writeFileSync(
        readme,
        '把关于小梵的同人设定、角色情报或你的称呼习惯保存为 .txt 或 .md 文件放到本目录；\n在聊天窗口 ⚙ 设置里手动勾选「允许将扩展 lore/ 资料随消息发送」后才会生效哦！\n',
        'utf8',
      )
    }
    shell.openPath(userLoreDir).catch(() => {})
    return true
  })
  ipcMain.on('chat-hide', (e) => {
    if (chatWin && e.sender === chatWin.webContents) chatWin.hide()
  })
  ipcMain.handle('chat-send', async (e, userText) => {
    if (!chatWin || e.sender !== chatWin.webContents) return { ok: false, error: '无效请求' }
    const text = String(userText || '').trim().slice(0, 1000)
    if (!text) return { ok: false, error: '消息不能为空' }
    const cfg = readChatConfig()
    if (!cfg.baseUrl || !cfg.model) {
      return { ok: false, needConfig: true, error: '尚未配置 AI 接口。请先点左上角 ⚙ 选择本地 Ollama 或填写自有 HTTPS API。' }
    }
    const norm = normalizeBaseUrl(cfg.baseUrl)
    if (!norm.ok || !norm.url) {
      return { ok: false, needConfig: true, error: norm.error || '接口地址无效。' }
    }
    const availList = ['smile', 'toast', 'cheersPose', 'heart', 'shush', 'wave', 'offer', 'tipsy', 'pat', 'sip', 'singVocal', 'singKeys']
      .filter((k) => actionAvailable(k))
    const allowLore = canSendExtraLore(cfg)
    const systemPrompt = buildSystemPrompt({
      skinId: activeSkinId,
      drinkCount,
      jukeboxPlaying,
      availableActions: availList,
      extraLore: allowLore ? loadExtraLore(extraLoreDirs) : '',
    })
    const reqMessages = [
      { role: 'system', content: systemPrompt },
      ...chatHistory.slice(-14).map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: text },
    ]
    const endpoint = norm.url.endsWith('/chat/completions') ? norm.url : norm.url + '/chat/completions'
    const myGen = chatSessionGen
    const myUrl = norm.url
    const ac = new AbortController()
    activeChatAbort = ac
    const killer = setTimeout(() => ac.abort(), 30000)
    try {
      const headers = { 'Content-Type': 'application/json' }
      if (cfg.apiKey) headers.Authorization = 'Bearer ' + cfg.apiKey
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        redirect: 'error',
        body: JSON.stringify({
          model: cfg.model,
          messages: reqMessages,
          temperature: 0.85,
          max_tokens: 220,
        }),
        signal: ac.signal,
      })
      const rawBody = await readLimitedResponseText(res, 131072)
      if (!shouldAcceptChatResponse({ reqGen: myGen, currentGen: chatSessionGen, reqUrl: myUrl, currentUrl: readChatConfig().baseUrl })) {
        return { ok: false, stale: true, error: '对话已清空或配置已切换，已丢弃过期回复。' }
      }
      if (!res.ok) {
        const snippet = rawBody.slice(0, 140)
        return { ok: false, error: `接口返回 HTTP ${res.status}${snippet ? '：' + snippet : ''}` }
      }
      let data
      try {
        data = JSON.parse(rawBody)
      } catch {
        return { ok: false, error: '接口返回非 JSON 内容，请确认兼容 OpenAI /chat/completions 协议。' }
      }
      const rawReply = String(data?.choices?.[0]?.message?.content || '').trim()
      if (!rawReply) return { ok: false, error: '模型返回了空内容' }
      const { action, cleanText } = parseActionReply(rawReply, new Set(availList))
      const actionLabel = action ? skinLabelFor(action, gestures[action]?.label || action) : ''
      chatHistory.push({ role: 'user', content: text })
      chatHistory.push({ role: 'assistant', content: cleanText, actionLabel })
      if (chatHistory.length > 32) chatHistory = chatHistory.slice(-32)
      send('sayCustom', { text: cleanText, act: action, mood: action === 'jealous' ? 'pout' : 'normal' })
      return { ok: true, reply: cleanText, action, actionLabel }
    } catch (err) {
      if (myGen !== chatSessionGen) {
        return { ok: false, error: '请求已取消。' }
      }
      return {
        ok: false,
        error: err?.name === 'AbortError' ? '连接超时或已取消（30秒），请检查本地 Ollama 或网络。' : '连接失败：' + (err?.message || String(err)),
      }
    } finally {
      clearTimeout(killer)
      if (activeChatAbort === ac) activeChatAbort = null
    }
  })

  // Jukebox IPC (strict sender validation)
  ipcMain.on('jukebox-ready', (e) => {
    if (!jukeboxWin || e.sender !== jukeboxWin.webContents) return
    jukeboxReady = true
    sendJukebox('init', { builtinSongs: loadBuiltinSongs(), privateSongs: loadPrivateSongs(), skin: activeSkinId })
    if (pendingDroppedTracks.length) {
      sendJukebox('addDropped', { tracks: pendingDroppedTracks.splice(0), autoPlay: true })
    }
    if (musicSway && isWin) sendJukebox('sway', true)
  })
  ipcMain.on('jukebox-hide', (e) => {
    if (jukeboxWin && e.sender === jukeboxWin.webContents) jukeboxWin.hide()
  })
  ipcMain.on('jukebox-state', (e, st) => {
    if (!jukeboxWin || e.sender !== jukeboxWin.webContents || !st || typeof st !== 'object') return
    jukeboxPlaying = !!st.playing
    const style = ['singVocal', 'singKeys', 'singDrums', 'singGuitar', 'musicSway'].includes(st.style) ? st.style : 'singVocal'
    const reason = st.reason === 'pause' ? 'pause' : st.reason === 'stop' ? 'stop' : 'update'
    send('jukebox', { playing: jukeboxPlaying, style, reason })
  })
  ipcMain.on('jukebox-beat', (e, strength) => {
    if (!jukeboxWin || e.sender !== jukeboxWin.webContents) return
    if (Number.isFinite(strength)) send('beat', strength)
  })
  ipcMain.on('sway-state', (e, active) => {
    if (!jukeboxWin || e.sender !== jukeboxWin.webContents) return
    send('sway', !!active)
  })
  ipcMain.on('sway-error', (e, msg) => {
    if (!jukeboxWin || e.sender !== jukeboxWin.webContents) return
    musicSway = false
    send('sway', false)
    remember()
    if (!selftest) {
      dialog.showMessageBox({ type: 'info', title: '听歌摇摆提示', message: String(msg || '系统音频监听已关闭') }).catch(() => {})
    }
  })

  ipcMain.once('ready', () => {
    if (intro) invite()
    if (!selftest) {
      if (fullscreenHide) fsWatcher.setEnabled(true)
      if (musicSway && isWin) ensureJukeboxWindow(false)
      idlePoll = setInterval(() => {
        if (!autoSleep || panel || invitation || win.isDestroyed()) return
        const seconds = powerMonitor.getSystemIdleTime()
        if (seconds >= 180 || seconds < 4) send('idleTime', seconds)
      }, 1600)
    }
    // Performance optimization: only send hit IPC when cursor or window position actually changed
    let lastPx = -99999,
      lastPy = -99999,
      lastWx = -99999,
      lastWy = -99999,
      lastLabel = ''
    interval = setInterval(() => {
      if (win.isDestroyed() || !win.isVisible()) return
      const [x, y] = win.getPosition(),
        p = screen.getCursorScreenPoint()
      if (selftest) return
      const insideBox = p.x >= x && p.x < x + w && p.y >= y + margin && p.y < y + margin + w
      if (!canHit && !insideBox) return
      if (p.x === lastPx && p.y === lastPy && x === lastWx && y === lastWy && label === lastLabel) return
      lastPx = p.x
      lastPy = p.y
      lastWx = x
      lastWy = y
      lastLabel = label
      send('hit', { x: p.x - x, y: p.y - y - margin })
    }, 36)
    if (selftest)
      test()
        .then(() => {
          console.log('ROAM PASS')
          app.exit(0)
        })
        .catch((err) => {
          console.error(err)
          app.exit(1)
        })
  })
  for (const e of ['display-metrics-changed', 'display-removed', 'display-added'])
    screen.on(e, () => {
      panel?.close()
      invitation?.close()
      closeHtmlMenu()
      configure()
    })
  await win.loadFile(join(base, 'pet.html'))
})

app.on('before-quit', () => {
  quitting = true
  clearTimeout(transparencySave)
  windowHideGroup?.reset()
  fsWatcher?.stop()
  if (waylandFallback || label !== '落地问候') remember()
  clearInterval(interval)
  clearInterval(idlePoll)
  clearTimeout(timer)
  clearTimeout(farewellTimer)
  if (jukeboxWin && !jukeboxWin.isDestroyed()) jukeboxWin.destroy()
  if (chatWin && !chatWin.isDestroyed()) chatWin.destroy()
  if (menuWin && !menuWin.isDestroyed()) menuWin.destroy()
  tray?.destroy()
})
app.on('window-all-closed', () => app.quit())
if (selftest)
  setTimeout(() => {
    console.error('Playback timeout', label)
    app.exit(1)
  }, 165000)

async function test() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const initial = { x: at.x, y: display.workArea.y + display.workArea.height }
  const verifySize = () => {
    const [width, height] = win.getContentSize()
    if (Math.abs(width - w) > 2 || Math.abs(height - w - 2 * margin) > 2)
      throw Error('Window grew after movement ' + JSON.stringify({ width, height, w, margin }))
  }
  const until = async (cond, ms) => {
    for (let i = 0; i < ms; i += 50) {
      if (cond()) return
      await sleep(50)
    }
    throw Error('Expected motion not observed ' + JSON.stringify({ label, at }))
  }
  const snap = () => win.webContents.executeJavaScript('window.review()')

  await until(() => label === '落地问候' && at.y < initial.y - w * 0.45, 2500)
  const caption = () =>
    win.webContents.executeJavaScript(`(() => {
    const b=document.querySelector('#fan-dialogue'),r=b.getBoundingClientRect()
    return b.hidden ? null : {text:b.textContent,action:b.dataset.action,top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height,through:getComputedStyle(b).pointerEvents}
  })()`)
  await sleep(2150)
  const introLine = await caption()
  if (
    introLine?.action !== 'entry' ||
    introLine.top < 0 ||
    introLine.bottom > margin ||
    introLine.through !== 'none'
  )
    throw Error('Entry bubble ' + JSON.stringify(introLine))
  console.log('DIALOGUE PASS', introLine)
  await until(() => label === '待机' && at.y === initial.y, 6500)
  send('dialogues', false)
  send('act', 'look')
  await until(() => label === '歪头回应', 2500)
  await until(() => label === '待机', 5400)
  if (await caption()) throw Error('Disabled dialogue visible')
  send('dialogues', true)
  send('act', 'demo')
  await until(() => label.includes('向右 · 走动') && at.x > initial.x + 62, 4500)
  send('turnNow')
  await until(() => label.includes('向左 · 走动'), 4000)
  await until(() => label === '待机', 5600)
  if (at.x >= initial.x || at.y !== initial.y) throw Error('Reverse did not travel to the left')
  verifySize()
  at = null
  configure()
  await sleep(200)
  send('act', 'turn')
  await sleep(1060)
  send('turnNow')
  await sleep(3400)
  if (label !== '待机' || at.x - initial.x < 55 || at.x - initial.x > 110)
    throw Error('Early turn failed ' + JSON.stringify({ at, initial, label }))
  at = null
  configure()
  await sleep(300)
  const check = async (goal) => {
    send('go', goal)
    for (let i = 0; i < 168; i++) {
      await sleep(50)
      if (Math.hypot(goal.x - at.x, goal.y - at.y) <= 1.5 && label === '待机') {
        const [x, y] = win.getPosition()
        if (Math.hypot(x + w / 2 - goal.x, y + margin + (w * ground) / size - goal.y) > 2)
          throw Error('Window/anchor mismatch')
        return
      }
    }
    throw Error(JSON.stringify({ at, goal, label }))
  }
  await check({ x: at.x + 54, y: at.y })
  await check({ x: at.x, y: at.y - 43 })
  await check({ x: at.x - 38, y: at.y - 38 })
  send('go', { x: at.x - 120, y: at.y + 50 })
  await sleep(420)
  send('act', 'sip')
  await sleep(360)
  let spot = { ...at }
  await sleep(560)
  if (label !== '小酌一口' || at.x !== spot.x || at.y !== spot.y)
    throw Error('Movement survived interruption')
  await check(initial)
  send('hit', { x: w * 0.5, y: w * 0.4 })
  await sleep(330)
  if (!canHit) throw Error('Face hit lost')
  send('hit', { x: 0, y: 0 })
  await sleep(190)
  if (canHit) throw Error('Transparent corner blocked')
  const mouse = (type, x, y, mods = []) => {
    const [left, top] = win.getPosition()
    win.webContents.sendInputEvent({
      type,
      x,
      y: y + margin,
      globalX: left + x,
      globalY: top + y + margin,
      button: 'left',
      clickCount: 1,
      modifiers: type === 'mouseMove' ? ['leftButtonDown'] : mods,
    })
  }
  mouse('mouseDown', 127, 103)
  await until(() => label === '被提起来了', 2000)
  await until(() => label === '悬空蹬腿', 2600)
  if ((await caption())?.action !== 'lift') throw Error('Missing lift bubble')
  mouse('mouseMove', 172, 67)
  await until(() => at.x > initial.x + 28 && at.y < initial.y - 18, 1200)
  mouse('mouseUp', 127, 103)
  await until(() => label === '站稳啦', 2300)
  await until(() => label === '待机', 2400)
  await check(initial)
  send('act', 'tipsy')
  await until(() => label === '我才没醉', 1200)
  await until(() => label === '待机', 6700)
  select()
  await new Promise((resolve) => panel.webContents.once('did-finish-load', resolve))
  panel.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })
  await sleep(420)
  if (panel) throw Error('Could not cancel picker')
  select()
  await new Promise((resolve) => panel.webContents.once('did-finish-load', resolve))
  const local = {
    x: initial.x - display.workArea.x - 18,
    y: initial.y - display.workArea.y - 19,
  }
  panel.webContents.sendInputEvent({
    type: 'mouseDown',
    button: 'left',
    ...local,
    clickCount: 1,
  })
  await until(() => label === '待机' && Math.abs(at.x - initial.x + 18) < 2, 6200)
  if (panel || Math.abs(at.x - initial.x + 18) > 2 || Math.abs(at.y - initial.y + 19) > 2)
    throw Error('Picker mismatch ' + JSON.stringify({ at, initial, panel: !!panel }))
  send('idleTime', 179)
  await sleep(110)
  if (label !== '待机') throw Error('Early auto-nap')
  send('idleTime', 181)
  await until(() => label === '打哈欠', 1500)
  await until(() => label === '睡着了', 6750)
  // 0.3.0 check: orbiting cocktail glasses active while sleeping
  if (!(await snap()).sleepGlasses) throw Error('Sleep glasses overlay not active')
  send('idleTime', 1)
  await until(() => label === '睡眼惺忪', 1300)
  await until(() => label === '待机', 3500)
  send('act', 'sleep')
  await until(() => label === '打哈欠', 1000)
  await until(() => label === '睡着了', 6500)
  send('idleTime', 0)
  await sleep(350)
  if (label !== '睡着了') throw Error('Manual sleep interrupted by unrelated input')
  mouse('mouseDown', 127, 100)
  mouse('mouseUp', 127, 100)
  await until(() => label === '睡眼惺忪', 1400)
  await until(() => label === '待机', 3400)
  mouse('mouseDown', 127, 133)
  mouse('mouseUp', 127, 133)
  await until(() => label === '送你一颗心', 1800)
  await sleep(3960)
  mouse('mouseDown', 182, 72)
  mouse('mouseUp', 182, 72)
  await until(() => invitation && !invitation.webContents.isLoading(), 2200)
  await sleep(850)
  if (await caption()) throw Error('Bubble during invitation')
  invitation.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })
  await until(() => !invitation, 1700)
  invite()
  await new Promise((resolve) => invitation.webContents.once('did-finish-load', resolve))
  await sleep(920)
  const [iw, ih] = invitation.getContentSize()
  const clickInvite = (type, x, y) =>
    invitation.webContents.sendInputEvent({
      type,
      button: 'left',
      x: Math.round(iw * x),
      y: Math.round(ih * y),
      clickCount: 1,
    })
  clickInvite('mouseMove', 0.62, 0.59)
  await sleep(630)
  clickInvite('mouseMove', 0.39, 0.59)
  clickInvite('mouseDown', 0.39, 0.59)
  clickInvite('mouseUp', 0.39, 0.59)
  await until(() => !invitation, 1500)
  await until(() => label === '落地问候', 2000)
  await until(() => label === '吃醋了', 6200)
  console.log('NATIVE NIGHT PASS')
  send('act', 'yawn')
  await until(() => label === '打哈欠', 1200)
  await until(() => label === '待机', 4600)
  send('act', 'tour')
  await until(() => label.includes('右上'), 2000)
  await until(() => label === '待机', 14000)
  console.log('NATIVE TOUR PASS')

  // ---- 0.3.0 Self-Test Assertions ----
  // 1. Short idle trigger
  send('triggerShortIdle')
  await until(() => label !== '待机', 1500)
  const idleAction = label
  send('act', 'idle')
  await until(() => label === '待机', 1500)
  console.log('SHORT IDLE PASS:', idleAction)

  // 2. Timed drink request + daily counter + midnight reset
  drinkCount = 0
  drinkDate = '2020-01-01'
  syncDrinkDate()
  if (drinkCount !== 0 || drinkDate !== localDateKey()) throw Error('Midnight drink reset failed')
  const r1 = recordDrinkClink()
  if (r1.count !== 1 || r1.stage !== 1) throw Error('Drink stage 1 mismatch')
  drinkCount = 3
  const r2 = recordDrinkClink()
  if (r2.count !== 4 || r2.stage !== 2) throw Error('Drink stage 2 mismatch')
  drinkCount = 6
  const r3 = recordDrinkClink()
  if (r3.count !== 7 || r3.stage !== 3) throw Error('Drink stage 3 mismatch')
  drinkCount = 0
  send('triggerDrinkAsk')
  await until(() => label === '想喝一杯', 1000)
  if (!(await snap()).drinkAsking) throw Error('Drink prompt badge missing')
  send('act', 'idle')
  await until(() => label === '待机', 1000)
  console.log('DRINK SYSTEM PASS')

  // 3. Fling physics + landing + dizzy stars
  send('triggerFling', { vx: 1350, vy: -750 })
  await until(() => label === '飞出去啦', 1000)
  await until(() => label === '头晕中', 3500)
  if (!(await snap()).dizzy) throw Error('Dizzy stars not active after fling')
  await until(() => label === '待机', 2500)
  console.log('FLING DIZZY PASS')

  // 4. Jukebox start/stop & beat pulse
  send('jukebox', { playing: true, style: 'singVocal' })
  await until(() => label.includes('点歌台'), 1500)
  send('beat', 0.9)
  await sleep(160)
  send('jukebox', { playing: false, style: 'singVocal' })
  await until(() => label === '待机', 1500)
  console.log('JUKEBOX PASS')

  // 5. Skin switching + Multi-skin Jukebox + 2D Free Walking verification (goddess & original -> fan fallback)
  const wa = display.workArea
  if (skinCatalog.some((s) => s.id === 'goddess' && s.status === 'ready')) {
    setSkin('goddess', false)
    await sleep(450)
    if ((await snap()).skin !== 'goddess') throw Error('Goddess skin switch failed')
    const st = buildMenuState()
    if (st.available.joystick) throw Error('Unsupported action not hidden in goddess skin')
    if (!st.available.starPick || !st.available.tour) throw Error('Goddess expanded actions or 2D tour missing')
    const beforeG = (await snap()).at
    send('go', { x: beforeG.x + 90, y: Math.max(wa.y + 120, beforeG.y - 150) })
    await until(() => label.startsWith('步行 ·') && (label.includes('右上') || label.includes('往远处')), 1800)
    const walkCapG = await caption()
    if (!walkCapG || walkCapG.action !== 'go') throw Error('Goddess walking bubble missing: ' + JSON.stringify(walkCapG))
    await sleep(520)
    const afterG = (await snap()).at
    if (Math.abs(afterG.y - beforeG.y) < 12) throw Error(`Goddess 2D walk did not move vertically: ${beforeG.y} -> ${afterG.y}`)
    send('act', 'idle')
    await until(() => label === '待机', 1500)
    send('jukebox', { playing: true, style: 'singKeys' })
    await until(() => label.includes('古希腊金竖琴'), 1500)
    send('jukebox', { playing: false, style: 'singKeys', reason: 'pause' })
    await until(() => label === '待机', 1500)
    openHtmlMenu({ x: 300, y: 300 })
    await sleep(350)
    const gMenuCheck = await menuWin.webContents.executeJavaScript(`({
      gallery: getComputedStyle(document.documentElement).getPropertyValue('--action-gallery').trim(),
      hasLyre: document.body.textContent.includes('古希腊金竖琴'),
      hasDrums: document.body.textContent.includes('架子鼓独奏'),
    })`)
    if (!gMenuCheck.gallery.includes('skins/goddess/gallery.webp') || !gMenuCheck.hasLyre || gMenuCheck.hasDrums) {
      throw Error('Goddess menu mismatch: ' + JSON.stringify(gMenuCheck))
    }
    closeHtmlMenu()
  }
  if (skinCatalog.some((s) => s.id === 'original' && s.status === 'ready')) {
    setSkin('original', false)
    await sleep(450)
    if ((await snap()).skin !== 'original') throw Error('Original skin switch failed')
    const stO = buildMenuState()
    if (!stO.available.glassTrick || !stO.available.tour) throw Error('Original expanded actions or 2D tour missing')
    const beforeO = (await snap()).at
    send('go', { x: beforeO.x - 90, y: Math.min(wa.y + wa.height, beforeO.y + 120) })
    await until(() => label.startsWith('步行 ·') && (label.includes('左下') || label.includes('向前')), 1800)
    const walkCapO = await caption()
    if (!walkCapO || walkCapO.action !== 'go') throw Error('Original walking bubble missing: ' + JSON.stringify(walkCapO))
    await sleep(450)
    const afterO = (await snap()).at
    if (Math.abs(afterO.y - beforeO.y) < 12) throw Error(`Original 2D walk did not move vertically: ${beforeO.y} -> ${afterO.y}`)
    send('act', 'idle')
    await until(() => label === '待机', 1500)
    send('jukebox', { playing: true, style: 'singDrums' })
    await until(() => label.includes('驻唱主唱'), 1500)
    send('jukebox', { playing: false, style: 'singDrums' })
    await until(() => label === '待机', 1500)
  }
  setSkin('fan', false)
  await sleep(450)
  if ((await snap()).skin !== 'fan') throw Error('Fallback to fan skin failed')
  console.log('SKINS + 2D WALK + MULTI-SKIN JUKEBOX PASS')

  // 6. Community mini-interactions (Lucky Cup + multi-line bubble bounds + Ice Water Sober)
  send('act', 'luckyCup')
  await until(() => label === '幸运杯', 1500)
  await sleep(180)
  const lc = await caption()
  if (!lc || lc.top < 6 || lc.bottom > margin || lc.left < 4 || lc.right > w - 4)
    throw Error('LuckyCup bubble clipped: ' + JSON.stringify(lc))
  send('sayCustom', { text: '🎲 万魔殿幸运杯：抽中度数 9 的「地狱生命之水」！唔…有点上头了，亲爱的扶我一下…', mood: 'dream' })
  await sleep(120)
  const lcMax = await caption()
  if (!lcMax || lcMax.top < 6 || lcMax.left < 4 || lcMax.right > w - 4)
    throw Error('Longest LuckyCup bubble clipped: ' + JSON.stringify(lcMax))
  send('act', 'soberIce')
  await until(() => label === '醒酒中', 1500)
  send('act', 'idle')
  await until(() => label === '待机', 1500)
  console.log('COMMUNITY INTERACTIONS PASS', { lcTop: Math.round(lc.top), lcMaxTop: Math.round(lcMax.top), margin })

  // 7. Optional AI Companion Chat window + offline Lore prompt check (ZERO network call)
  const promptSample = buildSystemPrompt({ skinId: 'goddess', drinkCount: 2, availableActions: ['smile', 'offer'] })
  if (!promptSample.includes('丰饶女神') || !promptSample.includes('[ACT:')) {
    throw Error('AI Lore prompt missing required sections')
  }
  ensureChatWindow(false)
  await new Promise((resolve) => chatWin.webContents.once('did-finish-load', resolve))
  const chatInputOk = await chatWin.webContents.executeJavaScript('!!document.getElementById("baseUrl") && !!document.getElementById("sendBtn")')
  if (!chatInputOk) throw Error('AI Chat window controls missing')
  chatWin.hide()
  console.log('AI CHAT WINDOW PASS')

  // 8. Custom HTML menu render & parity check (Q-Fan restored)
  openHtmlMenu({ x: 300, y: 300 })
  await sleep(500)
  const fanMenuInfo = await menuWin.webContents.executeJavaScript(`({
    count: document.querySelectorAll('button').length,
    gallery: getComputedStyle(document.documentElement).getPropertyValue('--action-gallery').trim(),
    hasDrums: document.body.textContent.includes('架子鼓独奏'),
  })`)
  if (fanMenuInfo.count < 32 || !fanMenuInfo.gallery.includes('ActionGallery.webp') || !fanMenuInfo.hasDrums) {
    throw Error('HTML menu Q-Fan parity failed: ' + JSON.stringify(fanMenuInfo))
  }
  closeHtmlMenu()
  console.log('HTML MENU PASS:', fanMenuInfo.count, 'controls')

  // 9. Window-group boss-key hide/restore check (pet + chat + jukebox, without opening hidden windows)
  ensureJukeboxWindow(false)
  await new Promise((resolve) => jukeboxWin.webContents.once('did-finish-load', resolve))
  if (isWin) {
    chatWin.setOpacity(0)
    jukeboxWin.setOpacity(0)
  }
  chatWin.showInactive()
  jukeboxWin.hide()
  globalThis.__FAN_TEST_ALLOW_HIDE__ = true
  fsWatcher.setHidden(true)
  await sleep(120)
  if (win.isVisible() || chatWin.isVisible() || jukeboxWin.isVisible()) {
    throw Error('Window-group hide left visible window')
  }
  fsWatcher.setHidden(false)
  await sleep(120)
  if (!win.isVisible() || !chatWin.isVisible() || jukeboxWin.isVisible()) {
    throw Error('Window-group restore mismatch: ' + JSON.stringify({ pet: win.isVisible(), chat: chatWin.isVisible(), jb: jukeboxWin.isVisible() }))
  }
  globalThis.__FAN_TEST_ALLOW_HIDE__ = false
  chatWin.hide()
  jukeboxWin.hide()
  console.log('WINDOW GROUP HIDE PASS')
}
