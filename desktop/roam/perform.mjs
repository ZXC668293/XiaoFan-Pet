// Source frame numbers, zero-based. Audio follows the frame actually painted,
// so a late decoder, a pause or an interrupted action cannot leave a stale line.
export const cues = {
  entry: [40, 'greet_01_B'],
  more: [20, 'touch_02'],
  jealous: [30, 'jealous_01'],
  hesitate: [22, 'jealous_02'],
  bye: [15, 'bye_01'],
  pat: [22, 'touch_01_A', 'touch_01_B'],
  lift: [5, 'drag_01_A', 'drag_01_B'],
  sip: [76, 'sip_01'],
  tipsy: [62, 'tipsy_01_A', 'tipsy_01_B', 'tipsy_01_C'],
  look: [13, 'look_01'],
  call: [17, 'idle_01'],
  yawn: [11, 'sleep_01'],
  wake: [5, 'call_01'],
  heart: [72, 'praise_01'],
}
export const voiceFiles = Object.values(cues).flatMap((v) => v.slice(1))
export function makePicker(random = Math.random) {
  const bags = new Map()
  const last = new Map()
  return (key) => {
    let bag = bags.get(key)
    if (!bag?.length) {
      bag = cues[key].slice(1)
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[bag[i], bag[j]] = [bag[j], bag[i]]
      }
      if (bag.length > 2 && bag.at(-1) === last.get(key)) bag.unshift(bag.pop())
      bags.set(key, bag)
    }
    const name = bag.pop()
    last.set(key, name)
    return name
  }
}
export const newLift = () => ({ i: 0, step: 1, held: true, phase: 'raise', loops: 0 })
// Only swing back inside the alternating kicking interval. The surprised
// intake and the recovery are one-shot events. The whole pose stays intact.
export function liftNext(p) {
  let { i, step, held, loops } = p
  if (held) {
    if (i === 76) {
      step = -1
      loops++
    }
    if (i === 36 && step < 0) step = 1
    return { i: i + step, held, step, loops, phase: i >= 29 ? 'kick' : 'raise' }
  }
  // Quick taps finish the intake first. Link at paired leg and skirt poses.
  if (i >= 119) return null
  if (i < 15) return { ...p, i: i + 1, phase: 'release' }
  if (i < 28) i = 92
  else if (i <= 39) i = 65 + (i - 28)
  else if (i <= 57) i = 67 + Math.round((i - 40) * 0.56)
  else if (i < 65) i = 73 + Math.floor((i - 58) * 0.5)
  else i++
  return { ...p, i, step: 1, phase: i >= 91 ? 'land' : 'release' }
}
export function liftRate({ held, i }) {
  return held ? (i < 28 ? 1.45 : 1) : i < 94 ? 1.7 : 1.3
}
export function liftOffset({ i }) {
  // Add a small compression and settle on the final contact, in 1440px units.
  if (i < 90) return 0
  const y = [0, 6, 15, 29, 39, 38, 31, 21, 9, 1, -6, -7, -2, 4, 7, 8, 7, 5, 4, 3, 2, 1, 0]
  return y[i - 90] || 0
}
export function dropY(i, top, floor, w) {
  const t = Math.min(1, i / 20)
  return top - w * 0.08 + (floor - top + w * 0.08) * t * (0.24 + 0.76 * t)
}
