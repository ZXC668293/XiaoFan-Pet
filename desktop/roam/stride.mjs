import { links, cornerFrames } from './corners.mjs'
import contacts from './contacts.json' with { type: 'json' }
import { legs, direction } from '../../tools/fan/directions.mjs'
// Poses and floor travel are measured in the original 1440 px, 24 fps shots.
// Always play whole frames. Never reflect a frame or animate the face separately.
export const strideSize = 1440
export const pages = Array.from({ length: 13 }, (_, i) => i)
export const sides = ['left', 'right']
export const sheet = (side, frame) =>
  (side === 'upRight' ? 'upRightGemini' : side) + '-' + (frame >> 3) + '.webp'
const left = [
  [0, 0],
  [11, 0],
  [14, 8],
  [17, 36],
  [19, 60],
  [23, 188],
  [25, 272],
  [27, 313],
  [28, 337],
  [30, 415],
  [33, 527],
  [35, 578],
  [37, 615],
  [40, 722],
  [44, 880],
  [46, 922],
  [48, 956],
  [51, 1060],
  [54, 1174],
  [56, 1212],
  [58, 1264],
  [62, 1400],
  [65, 1490],
  [67, 1521],
  [68, 1542],
  [71, 1647],
  [74, 1748],
  [77, 1811],
  [79, 1838],
  [83, 1962],
  [87, 2030],
  [90, 2041],
  [96, 2041],
]
const right = [
  [0, 0],
  [9, 0],
  [11, 7],
  [15, 82],
  [17, 102],
]
for (let n = 0; n < 6; n++) {
  let f = 17 + n * 10,
    d = 102 + n * 312
  right.push([f + 2, d + 76], [f + 5, d + 188], [f + 7, d + 255], [f + 9, d + 297], [f + 10, d + 312])
}
right.push([80, 2102], [84, 2149], [86, 2155], [96, 2155])
// A complete pair of steps, and shorter cuts matched on the shoes.
function track(keys, loop, skip, still = 95) {
  return { keys, loop, skip, still }
}
export const headings = ['right', 'left', 'down', 'up', 'downRight', 'downLeft', 'upRight', 'upLeft']
export const atlases = [...headings, 'pivotLeft', 'pivotRight']
export const titles = {
  right: '向右',
  left: '向左',
  down: '向前',
  up: '往远处',
  downRight: '右下',
  downLeft: '左下',
  upRight: '右上',
  upLeft: '左上',
  pivotLeft: '转向左',
  pivotRight: '转向右',
}
export const vectors = Object.fromEntries(legs.map(({ h, v }, i) => [headings[i], [h, v]]))
vectors.pivotLeft = vectors.left
vectors.pivotRight = vectors.right
export function feet(side, i) {
  switch (side) {
    case 'up':
      return -3 + 20 * Math.min(1, i / 78)
    case 'downRight':
      return -4 + 9 * Math.min(1, i / 18, (96 - i) / 16)
    case 'upLeft':
      return -3 + 21 * Math.min(1, i / 19) + (7 * Math.max(0, i - 79)) / 17
    case 'upRight':
      return 4 + Math.min(1, Math.max(0, (i - 20) / 7), (96 - i) / 10) * 9
    case 'pivotRight':
      return 19
    case 'pivotLeft':
      return 4
    case 'right':
      return 0
    default:
      return -4
  }
}
export const steps = {
  down: track(
    [
      [0, 0],
      [5, 0],
      [13, 78],
      [77, 1130],
      [88, 1210],
      [96, 1210],
    ],
    [55, 76],
    [
      [15, 76],
      [13, 64],
      [36, 78],
      [55, 76],
      [64, 74],
    ],
  ),
  up: track(
    [
      [0, 0],
      [6, 0],
      [15, 94],
      [76, 1122],
      [85, 1180],
      [96, 1180],
    ],
    [47, 71],
    [
      [18, 66],
      [46, 71],
      [50, 62],
    ],
  ),
  downRight: track(
    [
      [0, 0],
      [6, 0],
      [14, 101],
      [78, 1780],
      [85, 1841],
      [96, 1841],
    ],
    [27, 47],
    [
      [16, 77],
      [30, 71],
      [52, 73],
      [57, 67],
    ],
  ),
  downLeft: track(
    [
      [0, 0],
      [5, 0],
      [13, 76],
      [79, 1730],
      [87, 1811],
      [96, 1811],
    ],
    [39, 63],
    [
      [16, 76],
      [26, 74],
      [28, 64],
      [39, 63],
      [52, 64],
    ],
  ),
  upLeft: track(
    [
      [0, 0],
      [6, 0],
      [16, 156],
      [81, 1662],
      [92, 1819],
      [96, 1819],
    ],
    [27, 52],
    [
      [16, 81],
      [29, 77],
      [43, 68],
      [46, 62],
      [64, 79],
    ],
    96,
  ),
  upRight: track(
    [
      [0, 0],
      [6, 0],
      [13, 59],
      [18, 117],
      [25, 274],
      [31, 457],
      [36, 527],
      [42, 696],
      [48, 837],
      [53, 917],
      [59, 1081],
      [66, 1273],
      [71, 1354],
      [77, 1486],
      [81, 1520],
      [86, 1534],
      [96, 1534],
    ],
    [28, 62],
    [
      [20, 67],
      [20, 54],
      [28, 62],
      [40, 74],
      [53, 68],
    ],
    96,
  ),
  left: {
    keys: left,
    loop: [53, 74],
    skip: [
      [18, 77],
      [22, 71],
      [31, 72],
      [40, 71],
      [53, 74],
      [60, 70],
    ],
    still: 94,
  },
  right: {
    keys: right,
    loop: [26, 46],
    skip: [
      [17, 76],
      [20, 70],
      [26, 66],
      [40, 70],
      [48, 68],
      [60, 70],
    ],
    still: 94,
  },
}
function distance(keys, i) {
  let k = 1
  while (i > keys[k][0]) k++
  const [a, x] = keys[k - 1],
    [b, y] = keys[k]
  return x + ((i - a) * (y - x)) / (b - a)
}
for (const v of Object.values(steps)) {
  v.pos = Array.from({ length: 97 }, (_, i) => distance(v.keys, i))
  v.delta = v.pos.map((n, i) => (i ? n - v.pos[i - 1] : 0))
}
// A cut [a,b] replaces the pose at a by the matching pose at b. Count
// only the actual stance travel of the retained frames, including repeats.
function cutList(v, start, target, end) {
  const [a, b] =
    start < v.loop[1] - 1
      ? v.loop
      : v.skip.find(([a, b]) => b >= 72 && b - a >= 18 && b - a <= 28) || [52, 72]
  const candidates = [[], ...v.skip.filter(([p]) => p > start + 1).map((pair) => [pair])]
  const base = v.pos[end] - v.pos[start]
  const length = v.pos[b - 1] - v.pos[a - 1]
  const repeat = Math.max(0, Math.round((target - base) / length))
  if (repeat > 0 && start < b) candidates.push(Array.from({ length: repeat }, () => [b, a]))
  const travel = (cuts) => cuts.reduce((d, [p, q]) => d + v.pos[p - 1] - v.pos[q - 1], base)
  return candidates.sort((a, b) => Math.abs(travel(a) - target) - Math.abs(travel(b) - target))[0]
}
function append(seq, from, to, side, start, end, cuts, kind, rate) {
  const v = steps[side]
  let path = [],
    sum = 0,
    n = 0
  for (let i = start; i <= end; i++) {
    if (cuts[n]?.[0] === i) i = cuts[n++][1]
    sum += path.length ? v.delta[i] : 0
    path.push({ i, sum })
  }
  for (let j = 0; j < path.length; j++) {
    const { i, sum: s } = path[j]
    const p = sum ? s / sum : 0
    const phase = kind || (i < 17 ? 'start' : i < 77 ? 'walk' : 'stop')
    seq.push({ side, i, phase, rate, x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p })
  }
  if ((side === 'upLeft' || side === 'up') && end === v.still) {
    // Both shots finish looking left. Complete the return on the planted foot.
    for (let i = 86; i <= 93; i++)
      seq.push({ i, side: 'left', phase: kind || 'stop', rate: 1.2, x: to.x, y: to.y })
  }
}
// Finish in the current direction with a short bounded deceleration.
function brake(seq, at, prev, w, bounds, limit = Infinity) {
  const { side, i } = prev,
    v = steps[side],
    [h, k] = vectors[side]
  const cut = v.skip.find(([p, q]) => p > i + 1 && q >= 65)
  const end = Math.max(i, v.still)
  const extra = v.pos[end] - v.pos[i] - (cut ? v.pos[cut[1] - 1] - v.pos[cut[0] - 1] : 0)
  const d = Math.max(0, Math.min(w * 0.14, (extra * w) / strideSize, limit)) / Math.hypot(h, k)
  const point = {
    x: clamp(at.x + h * d, bounds.left, bounds.right),
    y: clamp(at.y + k * d, bounds.top, bounds.bottom),
  }
  append(seq, at, point, side, i, end, cut ? [cut] : [], 'brake', 1.52)
  return point
}
const clamp = (n, a = -Infinity, b = Infinity) => Math.max(a, Math.min(b, n))
// Exit the right turn before the unwanted second turn in the source.
const pivots = {
  pivotLeft: {
    out: 'left',
    end: 73,
    exit: 36,
    entry: [
      [17, 29],
      [24, 27],
      [31, 35],
      [34, 27],
      [37, 29],
      [46, 27],
      [51, 35],
      [52, 36],
      [61, 35],
      [65, 27],
      [67, 28],
      [74, 27],
    ],
  },
  pivotRight: {
    out: 'right',
    end: 54,
    exit: 21,
    entry: [
      [18, 18],
      [26, 27],
      [27, 28],
      [34, 17],
      [41, 23],
      [44, 26],
      [51, 23],
      [54, 16],
      [57, 19],
      [64, 26],
      [67, 18],
      [75, 16],
    ],
  },
}
function pivot(seq, at, prev, w, limits, side) {
  const t = pivots[side]
  let from = prev.origin,
    first = prev.first
  if (prev.side !== side) {
    const pair = t.entry.find(([f]) => f >= prev.i) || t.entry.at(-1)
    first = pair[1]
    from = at.x
    for (let i = prev.i; i <= pair[0]; i++)
      seq.push({ side: prev.side, i, phase: 'brake', rate: 1.38, x: from, y: at.y })
  }
  const end = t.end,
    sign = side === 'pivotLeft' ? 1 : -1
  for (let i = prev.side === side ? prev.i : first; i <= end; i++) {
    const p = (i - first) / (end - first)
    const x =
      i === end ? from : clamp(from + sign * w * 0.1 * Math.sin(p * Math.PI), limits.left, limits.right)
    seq.push({
      side,
      i,
      phase: 'brake',
      rate: side === 'pivotLeft' ? 1.48 : 1.32,
      x,
      y: at.y,
      origin: from,
      first,
    })
  }
  return { x: from, y: at.y }
}
const heading = (a, b) => headings[legs.indexOf(direction(b.x - a.x, b.y - a.y))]
// Join the current supporting foot to a shoulder turn. A second click in a
// turn retains only the part from the frame on screen to the next eighth turn.
function corner(span, at, to, w, prev, side, limits, stop) {
  const distance = Math.hypot(to.x - at.x, to.y - at.y)
  const old = prev.arc?.heading || prev.side
  if (
    !prev.arc &&
    (stop ||
      !side ||
      old === side ||
      !steps[old] ||
      prev.i > 75 ||
      (!old.match(/Left|Right/) && !side.match(/Left|Right/)))
  )
    return
  const poses = []
  let start
  if (prev.arc) {
    const { end, step, heading } = prev.arc
    for (let i = prev.i; (end - i) * step >= 0; i += step) poses.push({ ...prev, i })
    start = prev.arc.exit || 18
    if (stop) side = old
  } else if (prev.i < 12) {
    // The old foot has barely moved. Unwind just the shoulder anticipation.
    for (let i = prev.i; i >= Math.min(prev.i, 4); i--)
      span.push({ side: old, i, x: at.x, y: at.y, phase: 'brake', rate: 1.45 })
    return { at }
  }
  const chain = links(old, side)
  const match = contacts[old + '-' + side]?.[clamp(prev.i - 12, 0, 63)]
  if (!prev.arc) {
    for (let i = 0; i < match >> 6; i++) poses.push({ side: old, i: prev.i + i })
  }
  if (old !== side) start = match & 63
  const turns = cornerFrames(chain, side)
  for (const pose of turns) {
    const { heading } = pose.arc
    pose.arc.exit = heading === side ? start : 18
    poses.push(pose)
  }
  const final = poses.at(-1)
  // The last picture and the start of the following step are often identical.
  if (final.side === side && final.i === start) start++
  const [h, k] = vectors[prev.side]
  const speed = Math.hypot(h, k)
  const vx = prev.vx ?? h / speed,
    vy = prev.vy ?? k / speed
  const n = poses.length
  const inset = Math.min(w * 0.13, w * 0.0085 * n, stop ? w * 0.05 : distance * 0.22)
  const bend = {
    x: clamp(at.x + vx * inset, limits.left, limits.right),
    y: clamp(at.y + vy * inset, limits.top, limits.bottom),
  }
  const out = stop
    ? 0
    : Math.min(0.28, (w * 0.009 * n) / Math.max(1, Math.hypot(to.x - bend.x, to.y - bend.y)))
  const exit = { x: bend.x + (to.x - bend.x) * out, y: bend.y + (to.y - bend.y) * out }
  let before = at
  for (const [j, pose] of poses.entries()) {
    const u = j / n,
      v = 1 - u
    const x = v * v * at.x + 2 * u * v * bend.x + u * u * exit.x
    const y = v * v * at.y + 2 * u * v * bend.y + u * u * exit.y
    const d = Math.hypot(x - before.x, y - before.y)
    span.push({
      ...pose,
      x: clamp(x, limits.left, limits.right),
      y: clamp(y, limits.top, limits.bottom),
      course: side,
      phase: stop ? 'brake' : 'bend',
      rate: pose.arc && pose.side.startsWith('down') && (pose.i >= 86 || pose.i <= 7) ? 1.58 : 1.24,
      vx: d > 0.01 ? (x - before.x) / d : vx,
      vy: d > 0.01 ? (y - before.y) / d : vy,
    })
    before = { x, y }
  }
  if (stop) {
    brake(span, exit, { side, i: start }, w, limits, w * 0.06)
    return { stop: true }
  }
  return { at: exit, start }
}
export function planStride(from, to, w, previous = null, limits = {}, stop = false) {
  const span = []
  let at = { ...from },
    side = heading(at, to),
    start
  stop = stop || !side
  const join = previous && corner(span, at, to, w, previous, side, limits, stop)
  if (join?.stop) return span
  if (join) {
    at = join.at
    start = join.start
  } else if (previous) {
    let prev = previous
    const sameAxis = sides.includes(prev.side) && sides.includes(side)
    if (
      pivots[prev.side] ||
      (!stop &&
        sameAxis &&
        prev.side !== side &&
        prev.i >= 17 &&
        prev.i < 74 &&
        Math.abs(to.x - at.x) > 0.38 * w)
    ) {
      const id = pivots[prev.side] ? prev.side : side === 'left' ? 'pivotLeft' : 'pivotRight'
      at = pivot(span, at, prev, w, limits, id)
      prev = { side: pivots[id].out, i: pivots[id].exit }
      side = heading(at, to)
    }
    const d = Math.hypot(to.x - at.x, to.y - at.y)
    if (!stop && prev.side === side && prev.i < 71) start = prev.i
    else {
      at = brake(span, at, prev, w, limits, prev.side === side ? d : Infinity)
      if (stop) return span
      if (Math.hypot(to.x - at.x, to.y - at.y) < 1) {
        Object.assign(span.at(-1), to)
        return span
      }
      side = heading(at, to)
    }
  }
  if (!side) return span
  const v = steps[side]
  start ??= side === 'upRight' ? 1 : side === 'up' || side === 'upLeft' || side === 'downLeft' ? 2 : 5
  const target = (Math.hypot(to.x - at.x, to.y - at.y) * strideSize) / w
  const cuts = cutList(v, start, target, v.still)

  append(span, at, to, side, start, v.still, cuts, null, target < 530 ? 1.32 : 1)
  span.at(-1).x = to.x
  span.at(-1).y = to.y
  return span
}
// A repeatable sample, including three live redirects. Fit the course to
// the available quadrant and always return to the user's initial position.
export function planTour(origin, w, box) {
  const dx = box.right - origin.x >= origin.x - box.left ? box.right - origin.x : box.left - origin.x
  const dy = box.bottom - origin.y > origin.y - box.top ? box.bottom - origin.y : box.top - origin.y
  const reach = Math.min(w * 1.45, 0.96 * Math.abs(dx), 0.96 * Math.abs(dy))
  if (reach < 5) return []
  const strideWidth = Math.min(w, reach / 0.78)
  const x = reach * Math.sign(dx),
    y = reach * Math.sign(dy)
  let at = { ...origin },
    last = null
  const seq = []
  for (const [h, k] of [
    [1, 0.78],
    [0.04, 1],
    [0.95, 0.06],
    [0, 0],
  ]) {
    const to = { x: origin.x + h * x, y: origin.y + k * y }
    const path = planStride(at, to, strideWidth, last, box)
    if (h === 0) {
      seq.push(...path)
      break
    }
    const mid = { x: (at.x + to.x) / 2, y: (at.y + to.y) / 2 }
    let score = Infinity,
      cut = 0
    for (const [i, pose] of path.entries()) {
      if (pose.phase !== 'walk' || pose.i > 72) continue
      const d = Math.hypot(pose.x - mid.x, pose.y - mid.y)
      if (d < score) {
        score = d
        cut = i
      }
    }
    if (!cut) return []
    last = path[cut]
    seq.push(...path.slice(0, cut))
    at = { x: last.x, y: last.y }
  }
  return seq
}
export function frameAt(side, i) {
  const v = steps[side]
  return { side, i, x: (v.pos[i] * (side === 'left' ? -1 : 1)) / strideSize }
}
