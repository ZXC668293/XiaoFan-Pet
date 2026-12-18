import { cues, makePicker } from './perform.mjs'
export function voicePlayer(base, available, report) {
  const choose = makePicker()
  let volume = 0.65,
    enabled = available,
    current = null,
    fired = false,
    last = '',
    key = '',
    suspended = false,
    plays = 0
  function clear() {
    if (current) {
      current.pause()
      current = null
    }
  }
  function start(action) {
    if (action !== 'idle') clear()
    key = action
    fired = false
    suspended = false
  }
  function show(frame) {
    if (!cues[key] || fired || frame < cues[key][0]) return
    fired = true
    if (!enabled) return
    clear()
    last = choose(key)
    const sound = new Audio(base + last + '.wav')
    current = sound
    sound.volume = volume
    sound.onended = () => {
      if (current === sound) current = null
    }
    sound.play().then(
      () => {
        plays++
      },
      (e) => {
        if (current === sound && e.name !== 'AbortError') report('配音播放失败 · ' + last)
      },
    )
  }
  return {
    start,
    show,
    level(value) {
      volume = Math.max(0, Math.min(value / 100, 1))
      enabled = available && volume > 0
      if (!enabled) clear()
      else if (current) current.volume = volume
    },
    enable(v) {
      enabled = available && v
      if (!enabled) clear()
    },
    pause(v) {
      suspended = v
      if (current) {
        if (v) current.pause()
        else current.play().catch(() => {})
      }
    },
    info: () => ({ enabled, key, last, plays, playing: !!current && !suspended }),
  }
}
