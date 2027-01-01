import { cues } from './perform.mjs'
import captions from './captions.json' with { type: 'json' }
import { ground, size } from '../../tools/fan/directions.mjs'

// Reserve equal room above and below. The canvas and hit masks keep their original size.
export const margin = 136
// A single set of keys drives spoken captions and the silent fallback.
// Both modes keep all the original replies, including direct movement controls.
export const lines = Object.fromEntries(
  Object.entries(cues).map(([key, [, ...ids]]) => [key, ids.map((id) => captions[id])]),
)
export function linePicker(random = Math.random) {
  const previous = new Map()
  return (key) => {
    const options = lines[key]
    const pool = options.length > 1 ? options.filter((t) => t !== previous.get(key)) : options
    const text = pool[Math.floor(random() * pool.length)]
    previous.set(key, text)
    return text
  }
}

export function dialogue(parent, native, speech) {
  const node = document.createElement('div')
  node.id = 'fan-dialogue'
  node.setAttribute('role', 'status')
  node.setAttribute('aria-live', 'polite')
  node.hidden = true
  parent.append(node)
  const style = document.createElement('style')
  style.textContent = `
    #fan-dialogue {
      position:absolute;overflow:visible;pointer-events:none;user-select:none;box-sizing:border-box;z-index:2;
      color:#45273e;background:linear-gradient(175deg,#fffcf8 30%,#ffe8ee);
      border:1.5px solid #e490a9;border-radius:17px;padding:7px 12px;
      text-align:center;font:600 var(--fan-font)/1.42 "Microsoft YaHei UI","Microsoft YaHei",sans-serif;
      width:max-content;white-space:normal;text-wrap:balance;line-break:strict;
      box-shadow:0 3px 8px #34162f32,inset 0 0 0 2px #fff9f8;
      transform:translateX(-50%);transform-origin:50% 100%;
    }
    #fan-dialogue::before {content:"♥";color:#c84471;margin-right:5px}
    #fan-dialogue::after {
      content:"";position:absolute;left:calc(50% - 5px);bottom:-6px;width:9px;height:9px;
      background:#ffe8ee;border:solid #e490a9;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)
    }
    #fan-dialogue.below::after{top:-6px;bottom:auto;transform:rotate(225deg);background:#fffcf8}
    #fan-dialogue.below{transform-origin:50% 0}
    #fan-dialogue[data-mood="pout"]{color:#fff5fa;background:#52233f;box-shadow:0 3px 9px #4a12394a}
    #fan-dialogue[data-mood="pout"]::after{background:#52233f}
    #fan-dialogue[data-mood="pout"]::before{color:#ff96b4}
    #fan-dialogue[data-mood="dream"]::before{content:"☾";color:#754b93}
    #fan-dialogue[data-skin="goddess"]{color:#4d3820;background:linear-gradient(175deg,#fffef8 30%,#fbf0d6);border-color:#d4ab57;box-shadow:0 3px 10px #5c401433,inset 0 0 0 2px #fffdf5}
    #fan-dialogue[data-skin="goddess"]::before{content:"✦";color:#c8962e}
    #fan-dialogue[data-skin="goddess"]::after{background:#fbf0d6;border-color:#d4ab57}
    #fan-dialogue[data-skin="goddess"].below::after{background:#fffef8}
    @keyframes fan-say {0%{opacity:0;scale:.92} 7%,89%{opacity:1;scale:1} 100%{opacity:0}}
    @media(prefers-reduced-motion:no-preference){#fan-dialogue:not([hidden]){animation:fan-say var(--fan-time) both}}
  `
  document.head.append(style)
  const pick = linePicker()
  let enabled = true,
    timer,
    remaining = 0,
    expiresAt = 0,
    paused = false,
    key = '',
    fired = false,
    loc
  function hide() {
    clearTimeout(timer)
    remaining = 0
    node.hidden = true
    node.textContent = ''
  }
  function place(at, w, area) {
    loc = { at, w, area }
    if (node.hidden) return
    const top = at.y - (w * ground) / size
    const h = node.offsetHeight
    const need = Math.max(margin, h + 14)
    const below = top - area.y < need && at.y + need <= area.y + area.height
    node.classList.toggle('below', below)
    const x = native ? w / 2 : at.x
    const y = native ? margin : top
    node.style.left = x + 'px'
    let bubbleTop = below ? y + (w * ground) / size + 10 : y - h - 5
    if (native) {
      const winH = w + 2 * margin
      bubbleTop = below ? Math.min(winH - h - 8, bubbleTop) : Math.max(6, bubbleTop)
    } else if (parent?.clientHeight) {
      bubbleTop = Math.max(6, Math.min(parent.clientHeight - h - 8, bubbleTop))
      const bw = node.offsetWidth
      if (bw && parent.clientWidth) {
        node.style.left = Math.max(bw / 2 + 6, Math.min(parent.clientWidth - bw / 2 - 6, x)) + 'px'
      }
    }
    node.style.top = bubbleTop + 'px'
  }
  function display(action, caption) {
    if (!enabled || !loc || !lines[action]) return
    hide()
    const text = caption || pick(action),
      ms = Math.max(2100 + text.length * 75, speech.durationMs() + 430)
    node.dataset.mood = ['ignored', 'jealous', 'hesitate', 'poke', 'missed', 'drinkTimeout', 'dizzy', 'ruleTrick', 'luckyCupWater'].includes(action)
      ? 'pout'
      : ['yawn', 'wake', 'bye', 'farewell', 'lateNight', 'drinkStage3', 'luckyCupSpiritus'].includes(action)
        ? 'dream'
        : 'normal'
    node.dataset.action = action
    node.style.setProperty('--fan-time', ms + 'ms')
    const fontPx = text.length > 26 ? Math.min(15.5, Math.max(12.5, loc.w * 0.054)) : Math.min(17, Math.max(14, loc.w * 0.061))
    node.style.setProperty('--fan-font', fontPx + 'px')
    node.style.maxWidth = (native ? Math.min(loc.w - 14, 292) : Math.min(Math.max(loc.w + 24, 236), 304)) + 'px'
    node.textContent = text
    void node.offsetWidth
    node.hidden = false
    place(loc.at, loc.w, loc.area)
    remaining = ms
    expiresAt = performance.now() + remaining
    if (!paused) timer = setTimeout(hide, remaining)
  }
  function start(action) {
    pause(false)
    key = action === 'point' && !native && !window.__FAN_PICK__ ? 'pointPreview' : action
    fired = false
    speech.start(key)
    if (action !== 'idle') hide()
  }
  // Select one take when the matching frame is painted, even with text hidden.
  // Menu replies and video replies go through the same path, never pick twice.
  function show(i) {
    if (fired || !cues[key] || i < cues[key][0]) return
    fired = true
    speech.show(i)
    display(key, speech.caption())
  }
  function say(action) {
    start(action)
    if (cues[key]) show(cues[key][0])
  }
  function pause(value) {
    if (paused === value) return
    paused = value
    node.style.animationPlayState = paused ? 'paused' : 'running'
    if (node.hidden) return
    clearTimeout(timer)
    if (paused) remaining = Math.max(0, expiresAt - performance.now())
    else {
      expiresAt = performance.now() + remaining
      timer = setTimeout(hide, remaining)
    }
  }
  function sayCustom(text, mood = 'normal') {
    const clean = String(text || '').trim()
    if (!enabled || !loc || !clean) return
    hide()
    const clipped = clean.length > 110 ? clean.slice(0, 108) + '…' : clean
    const ms = Math.min(9500, Math.max(2800, 2200 + clipped.length * 85))
    node.dataset.mood = mood === 'pout' || mood === 'dream' ? mood : 'normal'
    node.dataset.action = 'custom'
    node.style.setProperty('--fan-time', ms + 'ms')
    const fontPx = clipped.length > 56 ? Math.min(14.5, Math.max(12, loc.w * 0.05)) : Math.min(16, Math.max(13, loc.w * 0.056))
    node.style.setProperty('--fan-font', fontPx + 'px')
    node.style.maxWidth = (native ? Math.min(loc.w - 12, 300) : Math.min(Math.max(loc.w + 24, 240), 310)) + 'px'
    node.textContent = clipped
    void node.offsetWidth
    node.hidden = false
    place(loc.at, loc.w, loc.area)
    remaining = ms
    expiresAt = performance.now() + remaining
    if (!paused) timer = setTimeout(hide, remaining)
  }
  return {
    place, hide, say, sayCustom, start, show, pause,
    setSkin(id) {
      if (id === 'goddess') node.dataset.skin = 'goddess'
      else delete node.dataset.skin
    },
    enable(v) {
      enabled = !!v
      if (!enabled) hide()
    },
  }
}
