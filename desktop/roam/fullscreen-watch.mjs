// Zero-subprocess focus/boss-key hide controller for fullscreen gaming & videos.
// Uses Electron's native globalShortcut (no startup PowerShell polling subprocesses).

export function createFocusHideController(globalShortcut, onChange) {
  const ACCEL = 'CommandOrControl+Shift+H'
  let shortcutEnabled = false
  let registered = false
  let hidden = false

  function setHidden(next) {
    const val = !!next
    if (val === hidden) return hidden
    hidden = val
    onChange(hidden)
    return hidden
  }

  function toggleHidden() {
    return setHidden(!hidden)
  }

  function setShortcutEnabled(on) {
    const want = !!on
    if (want === shortcutEnabled) return registered
    shortcutEnabled = want
    if (!globalShortcut) {
      registered = false
      return false
    }
    try {
      if (want) {
        registered = !!globalShortcut.register(ACCEL, toggleHidden)
      } else {
        if (globalShortcut.isRegistered(ACCEL)) globalShortcut.unregister(ACCEL)
        registered = false
      }
    } catch {
      registered = false
    }
    return registered
  }

  function stop() {
    setShortcutEnabled(false)
    setHidden(false)
  }

  return {
    accelerator: ACCEL,
    setEnabled: setShortcutEnabled,
    setHidden,
    toggleHidden,
    isHidden: () => hidden,
    isRegistered: () => registered,
    stop,
  }
}

// Coordinated window-group hide/restore helper for boss-key (Ctrl+Shift+H).
// Hides pet, transient menus/overlays, and visible companion windows (chat/jukebox) together.
// On restore, restores ONLY previously visible & still-alive windows via showInactive(),
// never opening previously hidden windows, never stealing focus, and never recreating windows.
export function createWindowGroupHideHelper(getTargets, { onPause } = {}) {
  let restoreList = []

  function isAlive(w) {
    return !!(w && typeof w.isDestroyed === 'function' && !w.isDestroyed())
  }

  function apply(isHidden) {
    const t = (typeof getTargets === 'function' ? getTargets() : getTargets) || {}
    const pet = t.pet || null
    const transients = Array.isArray(t.transients) ? t.transients : []
    const companions = Array.isArray(t.companions) ? t.companions : []

    if (isHidden) {
      restoreList = []
      for (const w of transients) {
        if (isAlive(w) && typeof w.isVisible === 'function' && w.isVisible()) {
          w.hide()
        }
      }
      for (const w of companions) {
        if (isAlive(w) && typeof w.isVisible === 'function' && w.isVisible()) {
          restoreList.push(w)
          w.hide()
        }
      }
      if (typeof onPause === 'function') onPause(true)
      if (isAlive(pet)) {
        if (typeof pet.isVisible !== 'function' || pet.isVisible()) {
          restoreList.unshift(pet)
          pet.hide()
        }
      }
      return
    }

    const toRestore = restoreList
    restoreList = []
    for (const w of toRestore) {
      if (!isAlive(w)) continue
      if (typeof w.showInactive === 'function') w.showInactive()
      else if (typeof w.show === 'function') w.show()
    }
    if (typeof onPause === 'function') onPause(false)
  }

  function reset() {
    restoreList = []
  }

  return {
    apply,
    reset,
    snapshotCount: () => restoreList.length,
  }
}
