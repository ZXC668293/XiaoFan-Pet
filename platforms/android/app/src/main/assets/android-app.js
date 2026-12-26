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
  const modeLabel = document.getElementById('modeLabel')
  const modeNote = document.getElementById('modeNote')
  const requestAccessibility = document.getElementById('requestAccessibility')
  const requestOverlay = document.getElementById('requestOverlay')
  const exitPet = document.getElementById('exitPet')
  const quickHome = document.getElementById('quickHome')
  const quickSettings = document.getElementById('quickSettings')
  const hiddenHome = document.getElementById('home')
  const hiddenReverse = document.getElementById('reverse')
  const overlayPage = new URLSearchParams(location.search).get('overlay') === '1'

  const versions = document.getElementById('versions')
  if (overlayPage) versions.remove()
  else versions.onclick = () => call('versionOptions')

  let nativeState = {
    mode: overlayPage ? 'overlay' : 'inapp',
    isOverlay: overlayPage,
    scale: 1,
    alwaysOnTop: true,
    dialogues: true,
    voiceEnabled: false,
    menuY: 0.35,
    accessibilityEnabled: false,
    useAccessibility: false,
    overlayAllowed: false,
    petEnabled: true,
  }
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

    const labels = {
      accessibility: '无障碍悬浮',
      overlay: '普通悬浮',
      inapp: '应用内',
    }
    if (modeLabel) modeLabel.textContent = labels[nativeState.mode] || '应用内'
    if (modeNote) {
      if (!nativeState.alwaysOnTop) {
        modeNote.textContent = '已关闭置顶，离开应用后小梵会隐藏。'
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
    const next = ['interact', 'action', 'move', 'settings'].includes(category) ? category : 'interact'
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
    const safeWidth = Math.max(1, width - safe.left - safe.right)
    const safeHeight = Math.max(1, height - safe.top - safe.bottom)
    const base = Math.min(safeWidth * 0.42, safeHeight * 0.55, 320)
    const widthLimit = safeWidth * 0.8
    const heightLimit = safeHeight * 0.8
    const petWidth = Math.max(40, Math.min(base * nativeState.scale, widthLimit, heightLimit))
    const key = [width, height, safe.top, safe.right, safe.bottom, safe.left, Math.round(petWidth * 10) / 10].join(
      '|',
    )
    if (!force && key === lastLayoutKey) {
      positionHandle()
      return
    }
    lastLayoutKey = key

    const area = { x: safe.left, y: safe.top, width: safeWidth, height: safeHeight }
    const previous = fanApp.review ? fanApp.review() : null
    let at
    if (previous && previous.area && previous.at) {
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
    if (!bridge || !nativeState.isOverlay || typeof bridge.setPetTouch !== 'function') return
    if (!review) return
    const key = [
      review.maskFrame,
      review.maskOriginX.toFixed(1),
      review.maskOriginY.toFixed(1),
      review.maskSize.toFixed(1),
      review.active,
    ].join('|')
    if (key === lastPetKey) return
    if (now - lastPetSentAt < 80) return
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
