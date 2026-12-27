import { updateMenu } from './update.mjs'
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
} from 'electron'
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { bound, ground, size } from '../../tools/fan/directions.mjs'
import { margin } from './dialogue.mjs'
import gestures from './gestures.json' with { type: 'json' }
const base = __dirname

const selftest = process.argv.includes('--roam-check')
// Linux desktop integration (window placement, global cursor polling and
// click-through) relies on X11. Under Wayland sessions Electron is pointed at
// the XWayland server when DISPLAY is available; pure Wayland cannot position
// a top-level window or read the global pointer, so it gets an in-app window.
const linux = process.platform === 'linux'
const wantsWayland =
  process.argv.includes('--fan-wayland') ||
  process.argv.some(
    (a) =>
      a === '--ozone-platform=wayland' ||
      a === '--ozone-platform=wayland-egl' ||
      (a === '--ozone-platform' && process.argv[process.argv.indexOf(a) + 1] === 'wayland'),
  )
// Electron cannot switch ozone platforms after launch. Launchers pass
// `--ozone-platform=x11` under Wayland sessions with XWayland; without it the
// renderer runs on native Wayland where positioning and global cursor polling
// are unavailable, so fall back to the in-app window instead of a stuck overlay.
const sessionWayland = !!process.env.WAYLAND_DISPLAY || process.env.XDG_SESSION_TYPE === 'wayland'
const x11Flag = process.argv.some(
  (a, i) => a === '--ozone-platform=x11' || (a === '--ozone-platform' && process.argv[i + 1] === 'x11'),
)
const x11Available = linux && !!process.env.DISPLAY && !wantsWayland && (!sessionWayland || x11Flag)
const waylandFallback = linux && !x11Available
// Transparent VP9 + small 2D canvas. On Windows the extra compositor's
// surfaces cost more memory and CPU than painting this one small sprite.
// Leave an opt-in fallback for machines with different display drivers.
if (process.platform === 'win32' && !process.argv.includes('--fan-gpu')) app.disableHardwareAcceleration()
app.setName(__PRODUCT__)
app.setPath('userData', join(app.getPath('appData'), selftest ? __APP_NAME__ + '-check' : __APP_NAME__))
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
const prefsFile = join(app.getPath('userData'), 'preferences.json')
const updates = { auto: false, last: 0 }
let updateItems = () => []
const banks = Object.keys(__VOICE_SET__)
let bank = banks[0]
let volume = 0,
  dialogues = true,
  react = true,
  autoSleep = true,
  intro = false,
  onTop = true
if (!selftest) {
  try {
    const saved = JSON.parse(readFileSync(prefsFile, 'utf8'))
    if ([192, 254, 344].includes(saved.w)) w = saved.w
    if (['off', 'free', 'rail'].includes(saved.mode)) mode = saved.mode
    if ([0, 35, 65, 100].includes(saved.voiceVolume)) volume = saved.voiceVolume
    if (banks.includes(saved.bank)) bank = saved.bank
    updates.auto = saved.autoCheck === true
    if (Number.isFinite(saved.lastCheck) && saved.lastCheck <= Date.now()) updates.last = saved.lastCheck
    dialogues = saved.dialogues !== false
    autoSleep = saved.autoSleep !== false
    intro = saved.intro === true
    react = saved.react !== false
    onTop = saved.onTop !== false
    if (Number.isFinite(saved.at?.x) && Number.isFinite(saved.at?.y)) at = { x: saved.at.x, y: saved.at.y }
  } catch {}
}
function remember() {
  if (selftest || (!at && !waylandFallback) || !win || win.isDestroyed()) return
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
        intro,
        onTop,
        mode,
        at,
      }),
    )
    renameSync(prefsFile + '.tmp', prefsFile)
  } catch (err) {
    console.warn('无法保存设置', err.code)
  }
  syncTray()
}
// On Linux the tray menu is owned by the desktop's StatusNotifier host, so
// checkmarks and enabled items only update when a fresh menu is attached.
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
function menu() {
  return Menu.buildFromTemplate([
    {
      label: napping() ? '轻声叫醒' : '叫小梵 · 歪头回应',
      click: () => send('act', 'look'),
    },
    { label: '和小梵碰杯', click: () => send('act', 'toast') },
    ...[
      ['tricks', '桌面把戏'],
      ['moments', '奇遇时刻'],
      ['theatre', '小梵剧场'],
    ].map(([section, title]) => ({
      label: title,
      submenu: Object.entries(gestures)
        .filter(([, item]) => item.album && (item.section ?? 'theatre') === section)
        .map(([key, item]) => ({ label: item.label, click: () => send('act', key) })),
    })),
    { label: '爱心邀请', click: invite },
    {
      label: '打盹与睡觉',
      submenu: [
        { label: '只打个哈欠', click: () => send('act', 'yawn') },
        { label: '打个盹 · 过一会儿醒', click: () => send('act', 'nap') },
        { label: '让小梵睡觉', click: () => send('act', 'sleep') },
        {
          label: '轻声叫醒',
          enabled: napping(),
          click: () => send('act', 'wake'),
        },
        { type: 'separator' },
        {
          label: '电脑空闲 3 分钟后入睡',
          type: 'checkbox',
          checked: autoSleep,
          click: (item) => {
            autoSleep = item.checked
            if (!autoSleep) send('idleTime', 0)
            remember()
          },
        },
      ],
    },
    {
      label: '更多动作',
      submenu: [
        { label: '再来一次登场', click: () => send('act', 'entry') },
        { label: '提起演示 · 也可按住拖动', click: () => send('act', 'lift') },
        { label: '我才没醉', click: () => send('act', 'tipsy') },
        { label: '送你一颗心', click: () => send('act', 'heart') },
        { label: '撒娇招呼', click: () => send('act', 'call') },
        { label: '夸夸她', click: () => send('act', 'smile') },
        { label: '戳戳脸颊', click: () => send('act', 'poke') },
        { label: '嘘，替我保密', click: () => send('act', 'shush') },
        { label: '吃醋了', click: () => send('act', 'jealous') },
        { label: '看那边 · 点指尖选落脚点', click: () => send('act', 'point') },
        { label: '明天见 · 挥手鞠躬', click: () => send('act', 'bye') },
        { type: 'separator' },
        { label: '斜向连续改道', click: () => send('act', 'tour') },
        { label: '左右往返 · 连续步行', click: () => send('act', 'demo') },
        { label: '可灵漫步 · 完整动作', click: () => send('act', 'turn') },
      ],
    },
    ...(__VOICED__
      ? [
          {
            label: '日语配音',
            submenu: [
              ...(banks.length > 1 ? [...banks.map((id) => ({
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
              { type: 'separator' }] : []),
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
      label: '显示对话气泡',
      type: 'checkbox',
      checked: dialogues,
      click: (item) => {
        dialogues = item.checked
        send('dialogues', dialogues)
        if (!dialogues && label === '待机') send('act', 'shush')
        remember()
      },
    },
    {
      label: '主动回应鼠标停留',
      type: 'checkbox',
      checked: react,
      click: (item) => {
        react = item.checked
        send('react', react)
        remember()
      },
    },
    { type: 'separator' },
    {
      label: '现在回头',
      enabled: label.startsWith('步行 ·') || ['可灵漫步', '可灵 · 转身起步', '可灵 · 向右走'].includes(label),
      click: () => send('turnNow'),
    },
    { label: '喝一口', click: () => send('act', 'sip') },
    { label: '摸摸头', click: () => send('act', 'pat') },
    { type: 'separator' },
    {
      label: '启动时播放爱心邀请',
      type: 'checkbox',
      checked: intro,
      click: (item) => {
        intro = item.checked
        remember()
      },
    },
    { label: '选个落脚点…   Shift + 单击', click: select },
    { label: '走回任务栏', click: () => send('home') },
    ...[
      ['rail', '沿任务栏散步'],
      ['free', '桌面自由散步'],
      ['off', '停下散步'],
    ].map(([key, text]) => ({
      label: text,
      type: 'radio',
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
      click: (item) => {
        onTop = item.checked
        win.setAlwaysOnTop(onTop)
        remember()
      },
    },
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
      label: '回到主屏中央',
      click: recall,
    },
    ...updateItems(),
    { label: '退出小梵', click: () => app.quit() },
  ])
}
let invitation, idlePoll
function invite() {
  if (panel || invitation || !display) return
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
// On Windows at fractional scaling, setPosition() reads the previous window
// size back in rounded DIPs. Reusing that value on every frame expanded a
// 254 × 410 surface to 1550 × 1732 in nine walks at 150%. Always supply the
// original logical dimensions, including the two dialogue margins.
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
    settings: { mode, react: react && !selftest, bank, volume, dialogues },
  })
  syncTray()
}
function lock(nav) {
  nav.setWindowOpenHandler(() => ({ action: 'deny' }))
  nav.on('will-navigate', (e) => e.preventDefault())
}
app.on('web-contents-created', (_, nav) => lock(nav))
// Wayland without XWayland: keep the same offline player, but inside a
// normal resizable window where the user can interact with every control.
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
  if (!selftest && process.arch === 'x64' && (linux || process.platform === 'win32'))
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
    // Opacity 0 lets some X11 compositors report the window as occluded and
    // throttle requestAnimationFrame; keep the Linux test window mapped.
    if (process.platform === 'win32') win.setOpacity(0)
    win.webContents.on('console-message', (event) => console.log('renderer', event.message))
  }
  win.once('ready-to-show', () => win.showInactive())
  setClickThrough(true)
  const icon = nativeImage.createFromPath(join(base, 'icon.png'))
  tray = new Tray(icon.resize({ width: 32, height: 32 }))
  tray.setToolTip('小梵桌宠 · 小梵剧场　右键菜单')
  if (linux) tray.setContextMenu(menu())
  else tray.on('right-click', () => tray.popUpContextMenu(menu()))
  tray.on('click', recall)
  ipcMain.on('init', () => configure(!intro))
  ipcMain.on('pick', (e) => {
    if (e.sender === win.webContents) select()
  })
  ipcMain.on('invite', (e) => {
    if (e.sender === win.webContents) invite()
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
  ipcMain.on('menu', () => {
    if (linux) menu().popup({ window: win })
    else tray.popUpContextMenu(menu())
  })
  ipcMain.once('ready', () => {
    if (intro) invite()
    if (!selftest)
      idlePoll = setInterval(() => {
        if (!autoSleep || panel || invitation || win.isDestroyed()) return
        const seconds = powerMonitor.getSystemIdleTime()
        if (seconds >= 180 || seconds < 4) send('idleTime', seconds)
      }, 1600)
    interval = setInterval(() => {
      if (win.isDestroyed()) return
      const [x, y] = win.getPosition(),
        p = screen.getCursorScreenPoint()
      if (!selftest && (canHit || (p.x >= x && p.x < x + w && p.y >= y + margin && p.y < y + margin + w)))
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
      configure()
    })
  await win.loadFile(join(base, 'pet.html'))
})
app.on('before-quit', () => {
  if (waylandFallback || label !== '落地问候') remember()
  clearInterval(interval)
  clearInterval(idlePoll)
  clearTimeout(timer)
  tray?.destroy()
})
app.on('window-all-closed', () => app.quit())
if (selftest)
  setTimeout(() => {
    console.error('Playback timeout', label)
    app.exit(1)
  }, 135000)
async function test() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const initial = { x: at.x, y: display.workArea.y + display.workArea.height }
  const verifySize = () => {
    const [width, height] = win.getContentSize()
    if (Math.abs(width - w) > 2 || Math.abs(height - w - 2 * margin) > 2)
      throw Error('Window grew after movement ' + JSON.stringify({ width, height, w, margin }))
  }
  // Use the real autoplay path, with the native window kept invisible.
  const until = async (cond, ms) => {
    for (let i = 0; i < ms; i += 50) {
      if (cond()) return
      await sleep(50)
    }
    throw Error('Expected motion not observed ' + JSON.stringify({ label, at }))
  }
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
  // Check click-through hit testing without moving the system cursor.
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
  const anchor = { ...at }
  send('idleTime', 179)
  await sleep(110)
  if (label !== '待机') throw Error('Early auto-nap')
  send('idleTime', 181)
  await until(() => label === '打哈欠', 1500)
  await until(() => label === '睡着了', 6750)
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
  await until(() => !invitation && label === '落地问候', 2400)
  await until(() => label === '吃醋了', 6900)
  if (Math.hypot(at.x - anchor.x, at.y - anchor.y) > 1.5)
    throw Error('Changed the resting point during invite')
  console.log('NATIVE NIGHT PASS')
  send('act', 'yawn')
  await until(() => label === '打哈欠', 1100)
  await until(() => label === '待机', 5000)
  send('act', 'tour')
  await until(() => label.includes('走动'), 3200)
  mouse('mouseDown', 127, 104, ['shift'])
  mouse('mouseUp', 127, 104, ['shift'])
  await until(() => panel && !panel.webContents.isLoading(), 2200)
  await sleep(130)
  const frozen = { ...at }
  await sleep(370)
  if (at.x !== frozen.x || at.y !== frozen.y) throw Error('The route moved during selection')
  panel.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })
  await until(() => !panel && label.includes('转身'), 5500)
  await until(() => label === '待机', 15000)
  if (Math.hypot(at.x - anchor.x, at.y - anchor.y) > 1.5) throw Error('A demo did not return home')
  verifySize()
  console.log('NATIVE TOUR PASS')
}
