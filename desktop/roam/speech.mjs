import captions from './captions.json' with { type: 'json' }
import { cues, makePicker } from './perform.mjs'
export function voicePlayer(base, banks, report, durations = {}) {
  const tags = Object.keys(banks)
  const available = tags.length > 0
  let bank = tags[0]
  const choose = makePicker()
  let volume = 0.65,
    enabled = false,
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
    // A short action may return to idle before the voice has finished.
    if (action === 'idle' && !suspended) {
      fired = true
      return
    }
    clear()
    last = ''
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
    if (!banks[bank].includes(last)) {
      last = ''
      return
    }
    const sound = new Audio(base + bank + '_' + last + '.wav')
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
        if (current !== sound) return
        current = null
        if (e.name !== 'AbortError') report('配音播放失败 · ' + last)
      },
    )
  }
  return {
    start,
    show,
    durationMs: () => (enabled && fired && last && durations[bank]?.[last]) || 0,
    caption: () => (enabled && fired && last && captions[last]) || '',
    select(v) {
      if (tags.includes(v) && v !== bank) {
        clear()
        last = ''
        bank = v
      }
    },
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
        else {
          const sound = current
          sound.play().catch(() => { if (current === sound) clear() })
        }
      }
    },
    info: () => ({ enabled, bank, key, last, plays, playing: !!current && !suspended }),
  }
}
