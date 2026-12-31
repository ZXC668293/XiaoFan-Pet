import { updateMenu } from './update.mjs'
import { createFullscreenWatcher } from './fullscreen-watch.mjs'
import { discoverSkins } from './skins.mjs'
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
} from 'electron'
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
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
let volume = 0,
  dialogues = true,
  react = true,
  autoSleep = true,
  shortIdle = true,
  neglectSleep = true,
  drinkPrompt = true,
  fullscreenHide = isWin,
  musicSway = false,
  classicMenu = false,
  intro = false,
  onTop = true,
  activeSkinId = 'fan',
  drinkCount = 0,
  drinkDate = localDateKey()

if (!selftest) {
  if ([192, 254, 344].includes(savedPrefs.w)) w = savedPrefs.w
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
  fullscreenHide = isWin ? savedPrefs.fullscreenHide !== false : false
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
  if (['yawn', 'nap', 'sleep', 'wake', 'bye', 'wave', 'entry', 'idle', 'look'].includes(key)) {
    const mapped = key === 'nap' ? 'sleep' : key === 'bye' ? 'wave' : key === 'look' ? 'wave' : key
    return !!sk.clips[mapped] || !!sk.clips.idle
  }
  return !!sk.clips[key]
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

// ---- Jukebox Window & System Loopback ----
let jukeboxWin = null
let jukeboxReady = false
let jukeboxPlaying = false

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

function buildMenuState() {
  syncDrinkDate()
  const sk = currentSkin()
  const albumSecs = { stage: [], tricks: [], moments: [], theatre: [] }
  for (const [key, item] of Object.entries(gestures)) {
    if (!item.album) continue
    const sec = item.section ?? 'theatre'
    if (albumSecs[sec]) albumSecs[sec].push({ key, label: item.label })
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
    skins: skinCatalog.map((s) => ({ id: s.id, name: s.name, status: s.status })),
    albums: albumSecs,
    available,
    drinkCount,
    ruleTrickExit: drinkCount >= 3,
    jukeboxPlaying,
    w,
    voiced: __VOICED__,
    volume,
    mode,
    dialogues,
    react,
    shortIdle,
    autoSleep,
    neglectSleep,
    drinkPrompt,
    fullscreenHide,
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
  } else if (key === 'fullscreenHide' && isWin) {
    fullscreenHide = !fullscreenHide
    fsWatcher?.setEnabled(fullscreenHide && !selftest)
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
      label: napping() ? '轻声叫醒' : '叫小梵 · 歪头回应',
      click: () => send('act', 'look'),
    },
    { label: '🎵 打开点歌台', click: () => ensureJukeboxWindow(true) },
    { label: '和小梵碰杯', enabled: actionAvailable('toast'), click: () => send('act', 'toast') },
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
          .map(([key, item]) => ({ label: item.label, click: () => send('act', key) }))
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
        ['tipsy', '我才没醉'],
        ['heart', '送你一颗心'],
        ['call', '撒娇招呼'],
        ['smile', '夸夸她'],
        ['poke', '戳戳脸颊'],
        ['shush', '嘘，替我保密'],
        ['jealous', '吃醋了'],
        ['point', '看那边 · 点指尖选落脚点'],
        ['bye', '明天见 · 挥手鞠躬'],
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
    ...(isWin
      ? [
          {
            label: '全屏游戏/视频自动隐藏',
            type: 'checkbox',
            checked: fullscreenHide,
            click: () => toggleSetting('fullscreenHide'),
          },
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
    { label: '喝一口', enabled: actionAvailable('sip'), click: () => send('act', 'sip') },
    { label: '摸摸头', enabled: actionAvailable('pat'), click: () => send('act', 'pat') },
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
    { label: '回到主屏中央', click: recall },
    ...updateItems(),
    { label: drinkCount >= 3 ? '再陪我一分钟嘛 ♥（退出）' : '退出小梵', click: requestQuit },
  ])
}

let invitation, idlePoll, fsWatcher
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
  tray.setToolTip('小梵桌宠 0.3.0 · 右键菜单')
  if (linux) tray.setContextMenu(menu())
  else tray.on('right-click', () => tray.popUpContextMenu(menu()))
  tray.on('click', recall)

  fsWatcher = createFullscreenWatcher((isFullscreen) => {
    if (!win || win.isDestroyed() || selftest || quitting) return
    if (isFullscreen) {
      closeHtmlMenu()
      send('pause', true)
      win.hide()
    } else {
      win.showInactive()
      send('pause', false)
    }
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

  // Jukebox IPC (strict sender validation)
  ipcMain.on('jukebox-ready', (e) => {
    if (!jukeboxWin || e.sender !== jukeboxWin.webContents) return
    jukeboxReady = true
    sendJukebox('init', { privateSongs: loadPrivateSongs() })
    if (musicSway && isWin) sendJukebox('sway', true)
  })
  ipcMain.on('jukebox-hide', (e) => {
    if (jukeboxWin && e.sender === jukeboxWin.webContents) jukeboxWin.hide()
  })
  ipcMain.on('jukebox-state', (e, st) => {
    if (!jukeboxWin || e.sender !== jukeboxWin.webContents || !st || typeof st !== 'object') return
    jukeboxPlaying = !!st.playing
    const style = ['singVocal', 'singKeys', 'singDrums', 'singGuitar'].includes(st.style) ? st.style : 'singVocal'
    send('jukebox', { playing: jukeboxPlaying, style })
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
      if (fullscreenHide && isWin) fsWatcher.setEnabled(true)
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
  fsWatcher?.stop()
  if (waylandFallback || label !== '落地问候') remember()
  clearInterval(interval)
  clearInterval(idlePoll)
  clearTimeout(timer)
  clearTimeout(farewellTimer)
  if (jukeboxWin && !jukeboxWin.isDestroyed()) jukeboxWin.destroy()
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
    return b.hidden ? null : {text:b.textContent,action:b.dataset.action,top:r.top,bottom:r.bottom,through:getComputedStyle(b).pointerEvents}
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

  // 5. Skin switching (goddess -> original -> fan fallback)
  if (skinCatalog.some((s) => s.id === 'goddess' && s.status === 'ready')) {
    setSkin('goddess', false)
    await sleep(450)
    if ((await snap()).skin !== 'goddess') throw Error('Goddess skin switch failed')
    const st = buildMenuState()
    if (st.available.peek) throw Error('Unsupported action not hidden in goddess skin')
  }
  if (skinCatalog.some((s) => s.id === 'original' && s.status === 'ready')) {
    setSkin('original', false)
    await sleep(450)
    if ((await snap()).skin !== 'original') throw Error('Original skin switch failed')
  }
  setSkin('fan', false)
  await sleep(450)
  if ((await snap()).skin !== 'fan') throw Error('Fallback to fan skin failed')
  console.log('SKINS PASS')

  // 6. Custom HTML menu render & parity check
  openHtmlMenu({ x: 300, y: 300 })
  await sleep(500)
  const btnCount = await menuWin.webContents.executeJavaScript('document.querySelectorAll("button").length')
  if (btnCount < 30) throw Error('HTML menu missing controls: ' + btnCount)
  closeHtmlMenu()
  console.log('HTML MENU PASS:', btnCount, 'controls')
}
