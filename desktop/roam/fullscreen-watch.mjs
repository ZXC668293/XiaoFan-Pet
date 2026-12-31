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
