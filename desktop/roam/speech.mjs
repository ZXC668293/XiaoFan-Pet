import captions from './captions.json' with { type: 'json' }
import { cues, makePicker } from './perform.mjs'
export function voicePlayer(base, banks, report, durations = {}, onActive = null) {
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
    plays = 0,
    activeFlag = false
  function notifyActive(v) {
    if (activeFlag === v) return
    activeFlag = v
    if (onActive) onActive(v)
  }
  function clear() {
    if (current) {
      current.pause()
      current = null
    }
    notifyActive(false)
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
      if (current === sound) {
        current = null
        notifyActive(false)
      }
    }
    sound.play().then(
      () => {
        plays++
        if (current === sound) notifyActive(true)
      },
      (e) => {
        if (current !== sound) return
        current = null
        notifyActive(false)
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
        if (v) {
          current.pause()
          notifyActive(false)
        } else {
          const sound = current
          sound.play().then(
            () => {
              if (current === sound) notifyActive(true)
            },
            () => {
              if (current === sound) clear()
            },
          )
        }
      }
    },
    info: () => ({ enabled, bank, key, last, plays, playing: !!current && !suspended }),
  }
}
