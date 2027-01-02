// Obsidian-sakura custom HTML context menu with black bunny mascot header.
const api = window.menuApi

const FALLBACK_RABBIT_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="36" r="18" fill="#2b242f" stroke="#ff8fb1" stroke-width="2"/><ellipse cx="16" cy="24" rx="6" ry="15" transform="rotate(-24 16 24)" fill="#2b242f" stroke="#ff8fb1" stroke-width="1.5"/><ellipse cx="48" cy="24" rx="6" ry="15" transform="rotate(24 48 24)" fill="#2b242f" stroke="#ff8fb1" stroke-width="1.5"/><circle cx="25" cy="34" r="3.5" fill="#e6285a"/><circle cx="39" cy="34" r="3.5" fill="#e6285a"/><circle cx="24" cy="33" r="1.2" fill="#fff"/><circle cx="38" cy="33" r="1.2" fill="#fff"/><path d="M29 41 Q32 44 35 41" fill="none" stroke="#ffb7ce" stroke-width="1.8" stroke-linecap="round"/></svg>',
  )

for (const img of document.querySelectorAll('.rabbit-img')) {
  img.addEventListener('error', () => {
    if (img.src !== FALLBACK_RABBIT_SVG) img.src = FALLBACK_RABBIT_SVG
  })
}

const body = document.getElementById('body')
const drinkBadge = document.getElementById('drinkBadge')
const skinBadge = document.getElementById('skinBadge')
const classicBtn = document.getElementById('classicBtn')
const quitBtn = document.getElementById('quitBtn')

function send(cmd, arg) {
  api?.command(cmd, arg)
}

function makeButton(label, onClick, opts = {}) {
  const b = document.createElement('button')
  b.textContent = label
  if (opts.cls) b.className = opts.cls
  if (opts.active) b.classList.add('active')
  if (opts.disabled) b.disabled = true
  b.onclick = onClick
  return b
}

function makeTransparencyControl(initial) {
  const box = document.createElement('div')
  box.className = 'pet-fade'
  const label = document.createElement('label')
  label.htmlFor = 'petTransparency'
  label.append('小梵透明度')
  const percent = document.createElement('output')
  percent.setAttribute('for', label.htmlFor)
  const range = document.createElement('input')
  range.type = 'range'
  range.id = label.htmlFor
  range.min = '0'
  range.max = '80'
  range.step = '1'
  const preview = (save) => {
    percent.textContent = range.value + '%'
    range.setAttribute('aria-valuetext', percent.textContent)
    if (save) send('petTransparency', range.valueAsNumber)
  }
  range.value = String(initial ?? 0)
  range.oninput = () => preview(true)
  const reset = makeButton('恢复默认', () => {
    range.value = '0'
    preview(true)
  })
  reset.setAttribute('aria-label', '恢复小梵默认透明度')
  box.append(label, percent, reset, range)
  preview(false)
  return box
}

function makeToggle(label, checked, onClick) {
  const b = document.createElement('button')
  b.className = 'row-btn' + (checked ? ' active' : '')
  b.innerHTML = `<span></span><span class="pill"></span>`
  b.querySelector('span').textContent = label
  b.querySelector('.pill').textContent = checked ? '已开' : '关闭'
  b.onclick = onClick
  return b
}

function makeDetails(title, open, contentEl) {
  const d = document.createElement('details')
  if (open) d.open = true
  const s = document.createElement('summary')
  s.textContent = title
  d.append(s, contentEl)
  return d
}

const ALBUM_SLOTS = [
  'peek', 'pointerHug', 'stretch', 'powerHug', 'pawPrint', 'magicKey', 'glassTrick', 'joystick',
  'hopGreet', 'nuzzleDash', 'catEars', 'rabbit', 'popcorn', 'diary', 'popUp', 'starPick',
  'cheerJump', 'snowWish', 'teaseStep', 'offer', 'savor', 'startle', 'balance', 'sober',
  'piano', 'greet', 'paint', 'glare', 'wink', 'snuggle', 'dash', 'catch',
  'singVocal', 'singKeys', 'singDrums', 'singGuitar', 'musicSway', 'cheersPose', 'singAlong', 'openArms',
  'toastCheer',
]
const ALBUM_SLOT_MAP = Object.fromEntries(ALBUM_SLOTS.map((k, i) => [k, i]))

function makeAlbumButton(key, label, onClick) {
  const b = document.createElement('button')
  b.className = 'album-btn'
  const idx = ALBUM_SLOT_MAP[key]
  if (idx !== undefined) {
    const icon = document.createElement('span')
    icon.className = 'act-thumb'
    icon.setAttribute('aria-hidden', 'true')
    const col = idx % 8
    const row = Math.floor(idx / 8)
    icon.style.backgroundPosition = `${((col / 7) * 100).toFixed(5)}% ${((row / 5) * 100).toFixed(5)}%`
    b.append(icon)
  }
  const text = document.createElement('span')
  text.textContent = label
  b.append(text)
  b.onclick = onClick
  return b
}

function render(st) {
  body.innerHTML = ''
  const galleryUrl =
    st.skin === 'original' || st.skin === 'goddess'
      ? `url('./skins/${st.skin}/gallery.webp')`
      : "url('./clips/frames/ActionGallery.webp')"
  document.documentElement.style.setProperty('--action-gallery', galleryUrl)
  drinkBadge.textContent = `今天陪她喝了 ${st.drinkCount || 0} 杯`
  const curSkin = (st.skins || []).find((s) => s.id === st.skin)
  skinBadge.textContent = curSkin ? curSkin.name.replace(/（默认）/, '') : 'Q版·小梵'

  // 「梵诡」rule-bender easter egg: at 3+ cups, exit button teases! (still quits normally)
  quitBtn.textContent = st.ruleTrickExit ? '再陪我一分钟嘛 ♥' : '退出小梵'
  quitBtn.onclick = () => send('quit')
  classicBtn.onclick = () => send('toggle', 'classicMenu')

  const labelFor = (k, def) => st.skinLabels?.[k] || def

  // Quick interactive bar (skin-aware labels; hide unavailable actions)
  const quick = document.createElement('div')
  quick.className = 'quick'
  quick.append(
    makeButton(st.napping ? '轻声叫醒' : (st.skin === 'fan' ? '叫小梵 · 歪头' : '叫小梵 · ' + labelFor('look', '歪头')), () => send('act', 'look'), { cls: 'accent' }),
    makeButton('💬 和小梵聊天（AI）', () => send('chat')),
    makeButton('🎵 打开点歌台', () => send('jukebox'), { cls: st.jukeboxPlaying ? 'active' : '' }),
  )
  const primaryDrinkKey = st.skin === 'goddess' ? 'offer' : 'toast'
  if (st.available?.[primaryDrinkKey]) {
    quick.append(
      makeButton(
        st.skin === 'goddess' ? '✨ 丰饶赐福' : st.skin === 'original' ? '🥂 举杯敬酒' : '🥂 和小梵碰杯',
        () => send('act', primaryDrinkKey),
      ),
    )
  }
  quick.append(
    makeButton('🎲 万魔殿幸运杯', () => send('act', 'luckyCup')),
    makeButton('🧊 递杯冰水醒酒', () => send('act', 'soberIce'), { cls: (st.drinkCount || 0) >= 2 ? 'active' : '' }),
    makeButton('💌 爱心邀请', () => send('invite')),
  )
  if (st.available?.pat) {
    quick.append(makeButton(labelFor('pat', '摸摸头'), () => send('act', 'pat')))
  }
  body.append(quick)

  // Skins section
  const skinGrid = document.createElement('div')
  skinGrid.className = 'stack'
  for (const sk of st.skins || []) {
    const ready = sk.status === 'ready'
    const row = makeButton(
      ready ? sk.name : `${sk.name}（制作中）`,
      () => send('skin', sk.id),
      { cls: 'row-btn', active: st.skin === sk.id, disabled: !ready },
    )
    const pill = document.createElement('span')
    pill.className = 'pill'
    pill.textContent = st.skin === sk.id ? '使用中' : ready ? '切换' : '待完成'
    row.append(pill)
    skinGrid.append(row)
  }
  body.append(makeDetails('✨ 换装形态', true, skinGrid))

  // Album action groups (filter to currently available actions for active skin)
  const sections = [
    ['stage', '🎤 舞台演出'],
    ['tricks', '🎀 桌面把戏'],
    ['moments', '✨ 奇遇时刻'],
    ['theatre', '🎭 小梵剧场'],
  ]
  for (const [sec, title] of sections) {
    const items = (st.albums?.[sec] || []).filter((it) => st.available?.[it.key])
    if (!items.length) continue
    const g = document.createElement('div')
    g.className = 'grid'
    for (const it of items) {
      g.append(makeAlbumButton(it.key, it.label, () => send('act', it.key)))
    }
    body.append(makeDetails(`${title} (${items.length})`, sec === 'stage', g))
  }

  // Sleep & Nap
  const sleepStack = document.createElement('div')
  sleepStack.className = 'stack'
  const sg = document.createElement('div')
  sg.className = 'grid'
  sg.style.padding = '0'
  sg.append(
    makeButton('只打个哈欠', () => send('act', 'yawn')),
    makeButton('打个盹', () => send('act', 'nap')),
    makeButton('让小梵睡觉', () => send('act', 'sleep')),
    makeButton('轻声叫醒', () => send('act', 'wake'), { disabled: !st.napping }),
  )
  sleepStack.append(
    sg,
    makeToggle('短待机自动找事做', st.shortIdle, () => send('toggle', 'shortIdle')),
    makeToggle('电脑空闲 3 分钟入睡', st.autoSleep, () => send('toggle', 'autoSleep')),
    makeToggle('15 分钟没理她就入睡', st.neglectSleep, () => send('toggle', 'neglectSleep')),
  )
  body.append(makeDetails('🌙 待机与睡觉', false, sleepStack))

  // Walk & Navigation
  const walkStack = document.createElement('div')
  walkStack.className = 'stack'
  const modeGrid = document.createElement('div')
  modeGrid.className = 'grid three'
  modeGrid.style.padding = '0'
  for (const [k, label] of [
    ['rail', '沿任务栏'],
    ['free', '自由散步'],
    ['off', '停下'],
  ]) {
    modeGrid.append(
      makeButton(label, () => send('mode', k), {
        active: st.mode === k,
        disabled: k !== 'off' && !st.canWalk,
      }),
    )
  }
  const navGrid = document.createElement('div')
  navGrid.className = 'grid'
  navGrid.style.padding = '0'
  navGrid.append(
    makeButton('选个落脚点…', () => send('pick'), { disabled: !st.canWalk }),
    makeButton('走回任务栏', () => send('home'), { disabled: !st.canWalk }),
    makeButton('现在回头', () => send('turnNow'), { disabled: !st.canTurn }),
    makeButton('回到主屏中央', () => send('recall')),
  )
  walkStack.append(modeGrid, navGrid)
  body.append(makeDetails('🐾 漫步与位置', false, walkStack))

  // More actions (filtered by skin availability, using skin-specific labels)
  const moreList = [
    ['entry', '再来一次登场'],
    ['sip', labelFor('sip', '喝一口')],
    ['lift', '提起演示'],
    ['tipsy', labelFor('tipsy', '我才没醉')],
    ['heart', labelFor('heart', '送你一颗心')],
    ['call', '撒娇招呼'],
    ['smile', labelFor('smile', '夸夸她')],
    ['poke', labelFor('poke', '戳戳脸颊')],
    ['shush', labelFor('shush', '嘘，替我保密')],
    ['jealous', labelFor('jealous', '吃醋了')],
    ['point', '看那边 · 指路'],
    ['bye', labelFor('wave', '明天见 · 挥手')],
    ['tour', '斜向连续改道'],
    ['demo', '左右往返'],
    ['turn', '可灵漫步'],
  ].filter(([k]) => st.available?.[k])
  if (moreList.length) {
    const mg = document.createElement('div')
    mg.className = 'grid'
    for (const [k, label] of moreList) mg.append(makeButton(label, () => send('act', k)))
    body.append(makeDetails('🎬 更多动作', false, mg))
  }

  // Settings
  const setStack = document.createElement('div')
  setStack.className = 'stack'
  const sizeGrid = document.createElement('div')
  sizeGrid.className = 'grid three'
  sizeGrid.style.padding = '0'
  for (const [n, label] of [
    [192, '小号'],
    [254, '标准'],
    [344, '大号'],
  ]) {
    sizeGrid.append(makeButton(label, () => send('size', n), { active: st.w === n }))
  }
  setStack.append(sizeGrid, makeTransparencyControl(st.petTransparency))

  if (st.voiced) {
    const volGrid = document.createElement('div')
    volGrid.className = 'grid four'
    volGrid.style.padding = '0'
    for (const v of [0, 35, 65, 100]) {
      volGrid.append(makeButton(v ? v + '%' : '静音', () => send('volume', v), { active: st.volume === v }))
    }
    setStack.append(volGrid)
  }

  setStack.append(
    makeToggle('定时讨酒共饮', st.drinkPrompt, () => send('toggle', 'drinkPrompt')),
    makeToggle('显示对话气泡', st.dialogues, () => send('toggle', 'dialogues')),
    makeToggle('主动回应鼠标停留', st.react, () => send('toggle', 'react')),
    makeToggle('启动时播放爱心邀请', st.intro, () => send('toggle', 'intro')),
    makeToggle('保持窗口置顶', st.onTop, () => send('toggle', 'onTop')),
    makeToggle(
      st.fullscreenHide && !st.hotkeyReady
        ? '隐身快捷键（Ctrl+Shift+H 被占用）'
        : '全屏隐身快捷键（Ctrl+Shift+H）',
      st.fullscreenHide,
      () => send('toggle', 'fullscreenHide'),
    ),
    makeButton(
      st.hotkeyReady ? '🌙 暂时隐身小梵（按快捷键或点托盘恢复）' : '🌙 暂时隐身小梵（左键托盘图标恢复）',
      () => send('toggle', 'toggleHideNow'),
      { cls: 'row-btn' },
    ),
  )
  if (st.isWin) {
    setStack.append(
      makeToggle('听电脑音乐跟拍摇摆', st.musicSway, () => send('toggle', 'musicSway')),
      makeToggle('硬件加速（重启生效）', st.gpuAccel, () => send('toggle', 'gpuAccel')),
    )
  }
  if (st.canUpdate) {
    setStack.append(
      makeButton('检查版本更新', () => send('checkUpdate'), { cls: 'row-btn' }),
      makeToggle('每日自动检查更新', st.autoCheck, () => send('toggle', 'autoCheck')),
    )
  }
  body.append(makeDetails('⚙ 设置与偏好', false, setStack))
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') api?.close()
})
window.addEventListener('contextmenu', (e) => e.preventDefault())

api?.receive(render)
