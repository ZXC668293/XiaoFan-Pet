;(function () {
  'use strict'

  const fanApp = window.__FAN_APP__
  const voiceToggle = document.getElementById('voiceToggle')
  if (!fanApp?.hasVoice) voiceToggle.closest(".setting-card").remove()
  voiceToggle.onclick = () => {
    nativeState.voiceEnabled = !nativeState.voiceEnabled
    call('setVoiceEnabled', nativeState.voiceEnabled)
    applyVoice()
  }
  if(fanApp?.banks?.length>1){
    const choose=document.getElementById('voiceStyle')
    let index=0
    const sync=()=>{choose.textContent='点击切换 · '+fanApp.banks[index].slice(1)+' 号'}
    sync()
    choose.hidden=false
    choose.onclick=()=>{index=(index+1)%fanApp.banks.length;fanApp.setBank(fanApp.banks[index]);sync()}
  }
  const bridge = window.xiaofan || null
  const body = document.body
  const menuHandle = document.getElementById('menuHandle')
  const menuPanel = document.getElementById('menuPanel')
  const menuScrim = document.getElementById('menuScrim')
  const menuClose = document.getElementById('menuClose')
  const categoryTabs = document.getElementById('categoryTabs')
  const menuContent = document.getElementById('menuContent')
  const pickHint = document.getElementById('pickHint')
  const sizeRange = document.getElementById('sizeRange')
  const sizeValue = document.getElementById('sizeValue')
  const sizeDown = document.getElementById('sizeDown')
  const sizeUp = document.getElementById('sizeUp')
  const alwaysTopToggle = document.getElementById('alwaysTopToggle')
  const dialoguesToggle = document.getElementById('dialoguesToggle')
  const shortIdleToggle = document.getElementById('shortIdleToggle')
  const drinkPromptToggle = document.getElementById('drinkPromptToggle')
  const skinGrid = document.getElementById('skinGrid')
  const modeLabel = document.getElementById('modeLabel')
  const modeNote = document.getElementById('modeNote')
  const requestAccessibility = document.getElementById('requestAccessibility')
  const requestOverlay = document.getElementById('requestOverlay')
  const exitPet = document.getElementById('exitPet')
  const quickHome = document.getElementById('quickHome')
  const quickSettings = document.getElementById('quickSettings')
  const hiddenHome = document.getElementById('home')
  const hiddenReverse = document.getElementById('reverse')
  const petCanvas = document.getElementById('fan')
  const overlayPage = new URLSearchParams(location.search).get('overlay') === '1'

  const versions = document.getElementById('versions')
  if (overlayPage) versions.remove()
  else versions.onclick = () => call('versionOptions')

  let nativeState = {
    mode: overlayPage ? 'overlay' : 'inapp',
    isOverlay: overlayPage,
    compactOverlay: false,
    scale: 1,
    alwaysOnTop: true,
    dialogues: true,
    voiceEnabled: false,
    skin: 'fan',
    shortIdle: true,
    drinkPrompt: true,
    menuY: 0.35,
    accessibilityEnabled: false,
    useAccessibility: false,
    overlayAllowed: false,
    petEnabled: true,
  }
  const skinCache = new Map()
  let activeSkinId = 'fan'
  let safe = { top: 0, right: 0, bottom: 0, left: 0 }
  let menuOpen = false
  let currentCategory = 'interact'
  let lastLayoutKey = ''
  let lastUiKey = ''
  let lastPetKey = ''
  let lastUiSentAt = 0
  let lastPetSentAt = 0
  let lastPickActive = false
  let sizeTimer = 0

  function call(name, ...args) {
    if (!bridge || typeof bridge[name] !== 'function') return null
    try {
      return bridge[name](...args)
    } catch (error) {
      console.warn('native call failed:', name, error)
      return null
    }
  }

  function parseJson(text, fallback) {
    if (!text) return fallback
    try {
      const value = JSON.parse(String(text))
      return value && typeof value === 'object' ? value : fallback
    } catch {
      return fallback
    }
  }

  function readState() {
    const value = parseJson(call('state'), null)
    if (!value) return nativeState
    return {
      ...nativeState,
      ...value,
      scale: Number.isFinite(Number(value.scale)) ? Number(value.scale) : 1,
      menuY: Number.isFinite(Number(value.menuY)) ? Number(value.menuY) : 0.35,
      isOverlay: value.isOverlay === undefined ? overlayPage : !!value.isOverlay,
    }
  }

  function readSafe() {
    const value = parseJson(call('safeArea'), null)
    if (!value) return safe
    const read = (key) => (Number.isFinite(Number(value[key])) ? Math.max(0, Number(value[key])) : 0)
    return { top: read('top'), right: read('right'), bottom: read('bottom'), left: read('left') }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value))
  }

  function updateSafeVariables() {
    body.style.setProperty('--safe-top', safe.top + 'px')
    body.style.setProperty('--safe-right', safe.right + 'px')
    body.style.setProperty('--safe-bottom', safe.bottom + 'px')
    body.style.setProperty('--safe-left', safe.left + 'px')
  }

  function positionHandle() {
    const height = menuHandle.offsetHeight || 86
    const topMin = safe.top + 8
    const topMax = Math.max(topMin, window.innerHeight - safe.bottom - height - 8)
    const fraction = clamp(Number(nativeState.menuY) || 0, 0, 1)
    menuHandle.style.top = Math.round(topMin + (topMax - topMin) * fraction) + 'px'
  }

  function updateDialogueSetting() {
    if (fanApp && typeof fanApp.setDialogues === 'function') {
      fanApp.setDialogues(nativeState.dialogues !== false)
    }
  }

  function updateToggle(button, value, labels) {
    if (!button) return
    button.setAttribute('aria-checked', String(!!value))
    button.textContent = value ? labels[0] : labels[1]
  }

  function refreshSettingsUi() {
    const percent = Math.round(nativeState.scale * 100)
    if (sizeRange && document.activeElement !== sizeRange) sizeRange.value = String(percent)
    if (sizeValue) sizeValue.textContent = percent + '%'
    updateToggle(alwaysTopToggle, nativeState.alwaysOnTop, ['已开启', '已关闭'])
    updateToggle(dialoguesToggle, nativeState.dialogues, ['已开启', '已关闭'])
    updateToggle(shortIdleToggle, nativeState.shortIdle !== false, ['已开启', '已关闭'])
    updateToggle(drinkPromptToggle, nativeState.drinkPrompt !== false, ['已开启', '已关闭'])
    if (skinGrid) {
      for (const btn of skinGrid.querySelectorAll('[data-skin]')) {
        btn.setAttribute('aria-pressed', String(btn.dataset.skin === (nativeState.skin || 'fan')))
      }
    }

    const labels = {
      accessibility: '无障碍悬浮',
      overlay: '普通悬浮',
      inapp: '应用内',
    }
    if (modeLabel) modeLabel.textContent = labels[nativeState.mode] || '应用内'
    if (modeNote) {
      if (!nativeState.alwaysOnTop) {
        modeNote.textContent = '已关闭置顶，离开应用后小梵会隐藏。'
      } else if (nativeState.compactOverlay) {
        modeNote.textContent =
          '已启用 Android 8–12 兼容悬浮窗：按住小梵可跨应用拖动位置，点击右侧手柄展开菜单。'
      } else if (nativeState.mode === 'accessibility') {
        modeNote.textContent = '已连接无障碍服务，离开应用后小梵会悬浮显示。'
      } else if (nativeState.mode === 'overlay') {
        modeNote.textContent =
          '普通悬浮已获授权，离开应用后小梵会略微透明。'
      } else if (nativeState.alwaysOnTop) {
        modeNote.textContent =
          '当前只在应用内显示。请在下方选择悬浮方式，或检查所需权限。'
      } else {
        modeNote.textContent = '当前只在应用内显示。'
      }
    }

    if (requestAccessibility) {
      requestAccessibility.hidden = false
      requestAccessibility.setAttribute('aria-pressed', String(nativeState.mode === 'accessibility'))
    }
    if (requestOverlay) {
      requestOverlay.hidden = false
      requestOverlay.setAttribute('aria-pressed', String(nativeState.mode === 'overlay'))
    }
  }

  const actionGroups = document.getElementById('actionGroups')
  const actionPage = menuContent.querySelector('[data-page="action"]')
  // Keep the chosen section while this instance is open. The tab bar does not scroll away.
  actionGroups.addEventListener('click', (event) => {
    const choice = event.target.closest('[data-group]')
    if (!choice) return
    for (const tab of actionGroups.querySelectorAll('[data-group]')) {
      tab.setAttribute('aria-pressed', String(tab === choice))
    }
    for (const row of actionPage.querySelectorAll('[data-section]')) {
      row.hidden = row.dataset.section !== choice.dataset.group
    }
    actionPage.scrollTop = 0
  })

  function setCategory(category) {
    const next = ['interact', 'action', 'jukebox', 'move', 'settings'].includes(category) ? category : 'interact'
    currentCategory = next
    actionGroups.hidden = next !== 'action'
    for (const tab of categoryTabs.querySelectorAll('[data-category]')) {
      const on = tab.dataset.category === next
      tab.setAttribute('aria-selected', String(on))
    }
    for (const page of menuContent.querySelectorAll('[data-page]')) {
      const on = page.dataset.page === next
      page.hidden = !on
      if (on) page.scrollTop = 0
    }
    if (next === 'settings') refreshSettingsUi()
  }

  function syncSkinActionButtons(skinDesc) {
    const clips = skinDesc && skinDesc.id !== 'fan' ? skinDesc.clips || {} : null
    const alwaysOk = new Set(['idle', 'entry', 'yawn', 'nap', 'sleep', 'wake', 'bye', 'wave', 'look', 'lift', 'demo', 'tour', 'luckyCup', 'soberIce', 'invite'])
    for (const btn of document.querySelectorAll('[data-act]')) {
      const k = btn.dataset.act
      if (!clips) {
        btn.disabled = false
        btn.style.display = ''
        continue
      }
      const ok = alwaysOk.has(k) || !!clips[k]
      btn.disabled = !ok
      btn.style.display = ok ? '' : 'none'
    }
  }

  async function applySkinChoice(id, announce = false) {
    const target = id || 'fan'
    if (!fanApp || typeof fanApp.setSkin !== 'function') return
    if (target === 'fan') {
      activeSkinId = 'fan'
      syncSkinActionButtons({ id: 'fan' })
      fanApp.setSkin({ id: 'fan' }, announce)
      return
    }
    try {
      let cached = skinCache.get(target)
      if (!cached) {
        const metaRes = await fetch('./skins/' + target + '/skin.json')
        if (!metaRes.ok) return
        const meta = await metaRes.json()
        let masks = null
        try {
          const mRes = await fetch('./skins/' + target + '/hit-masks.json')
          if (mRes.ok) masks = await mRes.json()
        } catch {}
        cached = { ...meta, id: target, baseUrl: './skins/' + target + '/clips/', masks }
        skinCache.set(target, cached)
      }
      activeSkinId = target
      syncSkinActionButtons(cached)
      fanApp.setSkin(cached, announce)
    } catch {}
  }

  function openMenu(category) {
    setCategory(category || 'interact')
    menuOpen = true
    menuScrim.hidden = false
    menuPanel.hidden = false
    body.classList.add('menu-open')
    pickHint.hidden = true
    sendUiTouch(true)
  }

  function closeMenu() {
    if (!menuOpen) return
    menuOpen = false
    menuScrim.hidden = true
    menuPanel.hidden = true
    body.classList.remove('menu-open')
    sendUiTouch(true)
  }

  function toggleMenu() {
    if (menuOpen) closeMenu()
    else openMenu()
  }

  function layoutIfNeeded(force = false) {
    if (!fanApp || typeof fanApp.configure !== 'function') return
    const width = window.innerWidth
    const height = window.innerHeight
    const compact = !!nativeState.compactOverlay && !menuOpen
    const safeWidth = Math.max(1, compact ? width : width - safe.left - safe.right)
    const safeHeight = Math.max(1, compact ? height : height - safe.top - safe.bottom)
    let petWidth
    if (compact) {
      petWidth = Math.max(40, Math.min(safeWidth * 0.88, safeHeight * 0.72))
    } else {
      const base = Math.min(safeWidth * 0.42, safeHeight * 0.55, 320)
      const widthLimit = safeWidth * 0.8
      const heightLimit = safeHeight * 0.8
      petWidth = Math.max(40, Math.min(base * nativeState.scale, widthLimit, heightLimit))
    }
    const key = [
      compact ? 1 : 0,
      width,
      height,
      safe.top,
      safe.right,
      safe.bottom,
      safe.left,
      Math.round(petWidth * 10) / 10,
    ].join('|')
    if (!force && key === lastLayoutKey) {
      positionHandle()
      return
    }
    lastLayoutKey = key

    const area = compact
      ? { x: 0, y: 0, width: safeWidth, height: safeHeight }
      : { x: safe.left, y: safe.top, width: safeWidth, height: safeHeight }
    const previous = fanApp.review ? fanApp.review() : null
    let at
    if (compact) {
      at = { x: area.width * 0.5, y: area.height - 6 }
    } else if (previous && previous.area && previous.at) {
      const px = (previous.at.x - previous.area.x) / previous.area.width
      const py = (previous.at.y - previous.area.y) / previous.area.height
      at = {
        x: area.x + clamp(px, 0, 1) * area.width,
        y: area.y + clamp(py, 0, 1) * area.height,
      }
    } else {
      at = { x: area.x + area.width * 0.5, y: area.y + area.height }
    }
    fanApp.configure({ area, w: petWidth, at })
    positionHandle()
    sendUiTouch(true)
  }

  // Both WebViews read the same private preference. Never leave an off-screen
  // player speaking after handing control to the other window.
  function applyVoice() {
    if (!fanApp?.hasVoice) return
    const enabled = nativeState.voiceEnabled === true
    fanApp.setVoice(enabled && !document.hidden)
    updateToggle(voiceToggle, enabled, ['已开启', '已关闭'])
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) nativeState = readState()
    applyVoice()
  })

  function applyDialogues() {
    updateDialogueSetting()
    refreshSettingsUi()
  }

  function applyNativeState() {
    nativeState = readState()
    safe = readSafe()
    updateSafeVariables()
    body.classList.toggle('overlay', !!nativeState.isOverlay)
    applyDialogues()
    applyVoice()
    if (fanApp?.setShortIdle) fanApp.setShortIdle(nativeState.shortIdle !== false)
    if (fanApp?.setDrinkPrompt) fanApp.setDrinkPrompt(nativeState.drinkPrompt !== false)
    if ((nativeState.skin || 'fan') !== activeSkinId) applySkinChoice(nativeState.skin || 'fan', false)
    layoutIfNeeded()
    positionHandle()
  }

  function sendUiTouch(force = false) {
    if (!bridge || !nativeState.isOverlay || typeof bridge.setUiTouch !== 'function') return
    const dialog = document.querySelector('dialog[open]')
    const pick = lastPickActive
    const fullScreen = menuOpen || !!dialog || pick
    let key
    let rects = []
    if (fullScreen) {
      key = 'full'
    } else {
      const rect = menuHandle.getBoundingClientRect()
      rects = [{ x: rect.left, y: rect.top, w: rect.width, h: rect.height }]
      key = rects.map((r) => [r.x.toFixed(1), r.y.toFixed(1), r.w.toFixed(1), r.h.toFixed(1)].join(',')).join(';')
    }
    if (!force && key === lastUiKey) return
    lastUiKey = key
    lastUiSentAt = Date.now()
    call('setUiTouch', JSON.stringify(rects), fullScreen)
  }

  function sendPetTouch(now, review) {
    if (!bridge || !nativeState.isOverlay || nativeState.compactOverlay || typeof bridge.setPetTouch !== 'function')
      return
    if (!review) return
    const key = [
      review.maskFrame,
      review.maskOriginX.toFixed(1),
      review.maskOriginY.toFixed(1),
      review.maskSize.toFixed(1),
      review.active,
    ].join('|')
    if (key === lastPetKey) return
    const throttleMs = review.active === 'idle' || review.active === 'sleep' ? 150 : 80
    if (now - lastPetSentAt < throttleMs) return
    lastPetKey = key
    lastPetSentAt = now
    call('setPetTouch', review.maskFrame || '', review.maskOriginX, review.maskOriginY, review.maskSize)
  }

  function tick(now) {
    if (fanApp && fanApp.review) {
      const review = fanApp.review()
      const dialogOpen = !!document.querySelector('dialog[open]')
      const pickActive = review.active === 'point'
      if (pickActive !== lastPickActive) {
        lastPickActive = pickActive
        sendUiTouch()
      }
      if (pickHint) pickHint.hidden = !(pickActive && !menuOpen)
      if (menuOpen && dialogOpen) closeMenu()
      if (Date.now() - lastUiSentAt > 1500) lastUiKey = ''
      sendUiTouch()
      sendPetTouch(now, review)
    }
    requestAnimationFrame(tick)
  }

  // WebView dispatches click after pointerup. Keep the handle in place until
  // that click is delivered, so it cannot activate a freshly revealed menu row.
  let suppressHandleClick = false
  menuHandle.addEventListener('click', (event) => {
    if (event.detail && suppressHandleClick) return
    toggleMenu()
  })
  menuHandle.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return
    suppressHandleClick = false
    const startY = event.clientY
    const startTop = menuHandle.getBoundingClientRect().top
    const height = menuHandle.offsetHeight || 86
    let moved = false
    menuHandle.setPointerCapture(event.pointerId)
    menuHandle.classList.add('dragging')

    const onMove = (moveEvent) => {
      if (moveEvent.pointerId !== event.pointerId) return
      const dy = moveEvent.clientY - startY
      if (Math.abs(dy) > 10) moved = true
      if (!moved) return
      const min = safe.top + 8
      const max = Math.max(min, window.innerHeight - safe.bottom - height - 8)
      const nextTop = clamp(startTop + dy, min, max)
      menuHandle.style.top = Math.round(nextTop) + 'px'
      const fraction = max > min ? (nextTop - min) / (max - min) : 0
      nativeState.menuY = clamp(fraction, 0, 1)
      sendUiTouch()
    }
    const onUp = (upEvent) => {
      if (upEvent.pointerId !== event.pointerId) return
      menuHandle.classList.remove('dragging')
      menuHandle.removeEventListener('pointermove', onMove)
      menuHandle.removeEventListener('pointerup', onUp)
      menuHandle.removeEventListener('pointercancel', onUp)
      suppressHandleClick = moved || upEvent.type !== 'pointerup'
      if (moved) call('setMenuY', nativeState.menuY)
    }
    menuHandle.addEventListener('pointermove', onMove)
    menuHandle.addEventListener('pointerup', onUp)
    menuHandle.addEventListener('pointercancel', onUp)
  })

  menuScrim.addEventListener('click', closeMenu)
  menuClose.addEventListener('click', closeMenu)

  categoryTabs.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-category]')
    if (!tab) return
    setCategory(tab.dataset.category)
  })

  menuPanel.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (!button) return
    if (button.dataset.special === 'home') {
      if (hiddenHome) hiddenHome.click()
      closeMenu()
      return
    }
    if (button.dataset.special === 'reverse') {
      if (hiddenReverse) hiddenReverse.click()
      closeMenu()
      return
    }
    if (button === quickHome) {
      if (hiddenHome) hiddenHome.click()
      closeMenu()
      return
    }
    if (button === quickSettings) {
      setCategory('settings')
      return
    }
    if (button.dataset.act || button.dataset.mode) closeMenu()
  })

  if (sizeRange) {
    sizeRange.addEventListener('input', () => {
      const percent = Number(sizeRange.value)
      if (!Number.isFinite(percent)) return
      nativeState.scale = clamp(percent / 100, 0.6, 1.8)
      if (sizeValue) sizeValue.textContent = Math.round(percent) + '%'
      call('setScale', nativeState.scale)
      clearTimeout(sizeTimer)
      sizeTimer = setTimeout(() => {
        layoutIfNeeded(true)
        refreshSettingsUi()
      }, 80)
    })
  }

  function changeScale(delta) {
    const next = clamp(Number((nativeState.scale + delta).toFixed(2)), 0.6, 1.8)
    nativeState.scale = next
    if (sizeRange) sizeRange.value = String(Math.round(next * 100))
    if (sizeValue) sizeValue.textContent = Math.round(next * 100) + '%'
    call('setScale', next)
    clearTimeout(sizeTimer)
    sizeTimer = setTimeout(() => {
      layoutIfNeeded(true)
      refreshSettingsUi()
    }, 60)
  }
  if (sizeDown) sizeDown.addEventListener('click', () => changeScale(-0.1))
  if (sizeUp) sizeUp.addEventListener('click', () => changeScale(0.1))

  if (alwaysTopToggle) {
    alwaysTopToggle.addEventListener('click', () => {
      nativeState.alwaysOnTop = !nativeState.alwaysOnTop
      call('setAlwaysOnTop', nativeState.alwaysOnTop)
      refreshSettingsUi()
    })
  }
  if (dialoguesToggle) {
    dialoguesToggle.addEventListener('click', () => {
      nativeState.dialogues = !nativeState.dialogues
      call('setDialogues', nativeState.dialogues)
      applyDialogues()
    })
  }
  if (shortIdleToggle) {
    shortIdleToggle.addEventListener('click', () => {
      nativeState.shortIdle = nativeState.shortIdle === false
      call('setShortIdle', nativeState.shortIdle)
      if (fanApp?.setShortIdle) fanApp.setShortIdle(nativeState.shortIdle)
      refreshSettingsUi()
    })
  }
  if (drinkPromptToggle) {
    drinkPromptToggle.addEventListener('click', () => {
      nativeState.drinkPrompt = nativeState.drinkPrompt === false
      call('setDrinkPrompt', nativeState.drinkPrompt)
      if (fanApp?.setDrinkPrompt) fanApp.setDrinkPrompt(nativeState.drinkPrompt)
      refreshSettingsUi()
    })
  }
  if (skinGrid) {
    skinGrid.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-skin]')
      if (!btn) return
      const id = btn.dataset.skin || 'fan'
      nativeState.skin = id
      call('setSkin', id)
      applySkinChoice(id, true)
      refreshSettingsUi()
      closeMenu()
    })
  }

  // Android 8.0-12 compact overlay drag relay: dragging the pet moves the native overlay window.
  if (petCanvas) {
    let compactDrag = null
    petCanvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!nativeState.compactOverlay || menuOpen || !e.isPrimary) return
        compactDrag = { id: e.pointerId, lastX: e.screenX, lastY: e.screenY, moved: false }
      },
      true,
    )
    petCanvas.addEventListener(
      'pointermove',
      (e) => {
        if (!compactDrag || compactDrag.id !== e.pointerId) return
        const dx = e.screenX - compactDrag.lastX
        const dy = e.screenY - compactDrag.lastY
        if (!compactDrag.moved && Math.hypot(dx, dy) < 6) return
        compactDrag.moved = true
        compactDrag.lastX = e.screenX
        compactDrag.lastY = e.screenY
        call('moveOverlayBy', dx, dy)
        e.stopPropagation()
      },
      true,
    )
    const endCompactDrag = (e) => {
      if (compactDrag && compactDrag.id === e.pointerId) compactDrag = null
    }
    petCanvas.addEventListener('pointerup', endCompactDrag, true)
    petCanvas.addEventListener('pointercancel', endCompactDrag, true)
  }

  // Built-in Android Jukebox (session-only local import via ObjectURL + WebAudio beat pulse + voice ducking)
  const jbFile = document.getElementById('jbFile')
  const jbImport = document.getElementById('jbImport')
  const jbList = document.getElementById('jbList')
  const jbTitle = document.getElementById('jbTitle')
  const jbStatus = document.getElementById('jbStatus')
  const jbPlay = document.getElementById('jbPlay')
  const jbNext = document.getElementById('jbNext')
  const jbStop = document.getElementById('jbStop')
  const jbVolume = document.getElementById('jbVolume')
  const jbStyles = ['singVocal', 'singKeys', 'singDrums', 'singGuitar']
  const jbAudio = new Audio()
  jbAudio.preload = 'metadata'
  let jbTracks = []
  let jbIndex = -1
  let jbStyleMode = 'random'
  let jbBaseVol = 0.7
  let jbVoiceActive = false
  let jbCtx = null
  let jbAnalyser = null
  let jbBins = null
  let jbAvgEnergy = 0
  let jbLastBeat = 0
  let jbBeatRaf = 0

  function syncJbVol() {
    jbAudio.volume = clamp(jbBaseVol * (jbVoiceActive ? 0.3 : 1), 0, 1)
  }
  window.__FAN_ON_VOICE__ = (active) => {
    jbVoiceActive = !!active
    syncJbVol()
  }
  function pickJbStyle() {
    if (jbStyleMode !== 'random') return jbStyleMode
    return jbStyles[Math.floor(Math.random() * jbStyles.length)]
  }
  function ensureJbAnalyser() {
    if (jbAnalyser) return
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    try {
      jbCtx = new AC()
      const src = jbCtx.createMediaElementSource(jbAudio)
      jbAnalyser = jbCtx.createAnalyser()
      jbAnalyser.fftSize = 256
      jbBins = new Uint8Array(jbAnalyser.frequencyBinCount)
      src.connect(jbAnalyser)
      jbAnalyser.connect(jbCtx.destination)
    } catch {}
  }
  function pumpJbBeat() {
    if (jbAudio.paused || jbAudio.ended) {
      jbBeatRaf = 0
      return
    }
    if (jbAnalyser && jbBins) {
      jbAnalyser.getByteFrequencyData(jbBins)
      let sum = 0
      for (let i = 1; i < 16; i++) sum += jbBins[i]
      const e = sum / 15
      jbAvgEnergy = jbAvgEnergy * 0.9 + e * 0.1
      const now = performance.now()
      if (e > jbAvgEnergy * 1.28 && e > 92 && now - jbLastBeat > 260) {
        jbLastBeat = now
        if (fanApp?.pulseBeat) fanApp.pulseBeat()
      }
    }
    jbBeatRaf = requestAnimationFrame(pumpJbBeat)
  }
  function renderJbList() {
    if (!jbList) return
    jbList.innerHTML = ''
    if (!jbTracks.length) {
      const tip = document.createElement('div')
      tip.className = 'setting-note'
      tip.textContent = '点上方按钮导入本机歌曲，小梵就会跟着节拍演唱！'
      jbList.appendChild(tip)
      return
    }
    for (let i = 0; i < jbTracks.length; i++) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'jb-item'
      btn.setAttribute('aria-pressed', String(i === jbIndex && !jbAudio.paused))
      const nameSpan = document.createElement('span')
      nameSpan.textContent = jbTracks[i].name
      const tagSpan = document.createElement('span')
      tagSpan.className = 'jb-tag'
      tagSpan.textContent = jbTracks[i].tag || '本地'
      btn.append(nameSpan, tagSpan)
      btn.onclick = () => playJbTrack(i)
      jbList.appendChild(btn)
    }
  }
  async function loadBuiltinSongs() {
    try {
      const res = await fetch('./songs/songs.json')
      if (!res.ok) return
      const list = await res.json()
      if (!Array.isArray(list)) return
      for (const s of list) {
        if (!s?.file) continue
        jbTracks.push({
          name: s.title || s.file.replace(/\.[^.]+$/, ''),
          url: './songs/' + encodeURIComponent(s.file),
          tag: s.tag || '原创自训',
          builtin: true,
        })
      }
      if (jbTracks.length && jbStatus) jbStatus.textContent = `已内置 ${jbTracks.length} 首小梵原创曲，点一下即唱`
      renderJbList()
    } catch {}
  }
  loadBuiltinSongs()
  function playJbTrack(index) {
    if (!jbTracks.length) {
      if (jbStatus) jbStatus.textContent = '请先点下方按钮导入本机音频文件'
      return
    }
    jbIndex = ((index % jbTracks.length) + jbTracks.length) % jbTracks.length
    const track = jbTracks[jbIndex]
    jbAudio.src = track.url
    syncJbVol()
    ensureJbAnalyser()
    if (jbCtx && jbCtx.state === 'suspended') jbCtx.resume().catch(() => {})
    jbAudio.play().then(() => {
      if (jbTitle) jbTitle.textContent = track.name
      if (jbStatus) jbStatus.textContent = '正在演唱 · 节拍联动已开启'
      if (jbPlay) jbPlay.textContent = '暂停'
      if (fanApp?.setJukebox) fanApp.setJukebox({ playing: true, style: pickJbStyle() })
      renderJbList()
      if (!jbBeatRaf) jbBeatRaf = requestAnimationFrame(pumpJbBeat)
    }).catch(() => {
      if (jbStatus) jbStatus.textContent = '音频解码失败，请换一首 MP3/WAV/OGG'
    })
  }
  function stopJb() {
    jbAudio.pause()
    jbAudio.currentTime = 0
    if (jbBeatRaf) cancelAnimationFrame(jbBeatRaf)
    jbBeatRaf = 0
    if (jbPlay) jbPlay.textContent = '播放'
    if (jbStatus) jbStatus.textContent = jbTracks.length ? '已停止播放' : '导入本机音频即可跟随节拍开唱'
    if (fanApp?.setJukebox) fanApp.setJukebox({ playing: false, style: 'singVocal' })
    renderJbList()
  }
  jbAudio.addEventListener('ended', () => {
    if (jbTracks.length > 1) playJbTrack(jbIndex + 1)
    else stopJb()
  })
  if (jbImport && jbFile) {
    jbImport.onclick = () => jbFile.click()
    jbFile.onchange = () => {
      const files = [...(jbFile.files || [])]
      if (!files.length) return
      const startAt = jbTracks.length
      for (const f of files) {
        jbTracks.push({ name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f), tag: '本地', builtin: false })
      }
      jbFile.value = ''
      renderJbList()
      playJbTrack(startAt)
    }
  }
  if (jbPlay) {
    jbPlay.onclick = () => {
      if (!jbTracks.length) return jbFile?.click()
      if (jbAudio.paused) {
        if (jbIndex < 0) playJbTrack(0)
        else {
          if (jbCtx && jbCtx.state === 'suspended') jbCtx.resume().catch(() => {})
          jbAudio.play().then(() => {
            jbPlay.textContent = '暂停'
            if (jbStatus) jbStatus.textContent = '正在演唱 · 节拍联动已开启'
            if (fanApp?.setJukebox) fanApp.setJukebox({ playing: true, style: pickJbStyle() })
            if (!jbBeatRaf) jbBeatRaf = requestAnimationFrame(pumpJbBeat)
            renderJbList()
          }).catch(() => {})
        }
      } else {
        jbAudio.pause()
        jbPlay.textContent = '播放'
        if (jbStatus) jbStatus.textContent = '已暂停'
        if (fanApp?.setJukebox) fanApp.setJukebox({ playing: false, style: 'singVocal' })
        renderJbList()
      }
    }
  }
  if (jbNext) jbNext.onclick = () => playJbTrack(jbIndex + 1)
  if (jbStop) jbStop.onclick = stopJb
  if (jbVolume) {
    jbVolume.oninput = () => {
      jbBaseVol = clamp(Number(jbVolume.value) / 100, 0, 1)
      syncJbVol()
    }
  }
  for (const btn of document.querySelectorAll('[data-jb-style]')) {
    btn.addEventListener('click', () => {
      jbStyleMode = btn.dataset.jbStyle || 'random'
      for (const b of document.querySelectorAll('[data-jb-style]')) {
        b.setAttribute('aria-pressed', String(b === btn))
      }
      if (!jbAudio.paused && fanApp?.setJukebox) {
        fanApp.setJukebox({ playing: true, style: pickJbStyle() })
      }
    })
  }
  window.addEventListener('pagehide', () => {
    for (const t of jbTracks) if (!t.builtin && t.url.startsWith('blob:')) URL.revokeObjectURL(t.url)
  })
  if (requestAccessibility) {
    requestAccessibility.addEventListener('click', () => {
      call('requestAccessibility')
    })
  }
  if (requestOverlay) {
    requestOverlay.addEventListener('click', () => {
      call('useOverlayMode')
    })
  }
  if (exitPet) {
    exitPet.addEventListener('click', () => {
      call('stopPet')
    })
  }

  document.addEventListener('contextmenu', (event) => event.preventDefault())
  window.addEventListener('resize', () => {
    safe = readSafe()
    updateSafeVariables()
    layoutIfNeeded()
    positionHandle()
  })
  window.addEventListener('focus', () => {
    applyNativeState()
  })

  window.__xiaofanSync = function () {
    // 原生在应用内/悬浮切换时会清空触摸区域，这里必须让下一次上报不再命中旧缓存。
    lastUiKey = ''
    lastPetKey = ''
    lastPetSentAt = 0
    applyNativeState()
    sendUiTouch(true)
    return true
  }

  // 播放器在网页模式下先按预览布局绘制一次；Android 外壳接手后立即换成安全区域布局。
  applyNativeState()
  sendUiTouch(true)
  requestAnimationFrame(tick)
})()
