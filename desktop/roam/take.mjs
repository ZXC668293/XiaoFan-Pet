// One full turn from the generated take, 24 frames/s, on a 1440 px stage.
// Offset keys cancel the backward travel of each load-bearing shoe. No part
// of the image is repositioned independently. Entries are [frame, x, y].
const contacts = [
  [0, 0, 0],
  [15, 0, 0],
  [21, 4, 0],
  [25, 14, 0],
  [28, 32, 0],
  [30, 51, 0],
  [32, 77, 3],
  [36, 144, 6],
  [40, 222, 6],
  [44, 296, 4],
  [47, 352, 4],
  [51, 446, 4],
  [55, 546, 4],
  [58, 609, 2],
  [61, 669, 5],
  [65, 761, 7],
  [69, 851, 5],
  [72, 916, 4],
  [76, 991, 4],
  [79, 1046, 4],
  [82, 1087, 4],
  [85, 1129, 4],
  [88, 1159, 2],
  [91, 1175, 0],
  [94, 1179, 1],
  [96, 1173, 2],
  [98, 1141, 5],
  [101, 1082, 2],
  [104, 1056, 0],
  [108, 1049, 0],
  [120, 1049, 0],
]
export const lastFrame = 120,
  peak = 1179,
  hz = 24
export function displacement(frame) {
  const f = Math.max(0, Math.min(lastFrame, frame))
  let i = 1
  while (contacts[i][0] < f) i++
  const [a, x, y] = contacts[i - 1],
    [b, X, Y] = contacts[i]
  const p = (f - a) / (b - a)
  return { x: x + (X - x) * p, y: y + (Y - y) * p }
}
// Pairs from the same take with the same planted foot / foot swing. Use a
// full stride when possible. If the heel is already turning let it play out.
export function matchStep(f) {
  if (f < 38) return [38, 66]
  if (f < 45) return [45, 59]
  if (f < 53) return [53, 67]
  return null
}
export function newTake(from, width, right) {
  return {
    from: { ...from },
    scale: width / 1440,
    room: Math.max(0, right - from.x),
    frame: 0,
    cut: 0,
    join: null,
    requested: false,
    awaiting: 0,
  }
}
export function requestTurn(take) {
  if (take.requested) return false
  take.join = matchStep(take.frame)
  take.requested = !!take.join
  return take.requested
}
export function sample(take, number) {
  if (take.awaiting && number < take.awaiting) return null
  take.awaiting = 0
  if (take.join && number >= take.join[0]) {
    const [a, b] = take.join
    take.join = null
    if (number <= a + 2) {
      take.cut = displacement(b).x - displacement(a).x
      take.awaiting = b + number - a
      return { seek: take.awaiting }
    }
  }
  take.frame = number
  const delta = displacement(number)
  // Keep the whole shot inside the work area. No teleport if the right edge is close.
  const slope = Math.min(take.scale, take.room / peak)
  return {
    x: take.from.x + (delta.x - take.cut) * slope,
    y: take.from.y,
    baseline: delta.y,
  }
}
export const label = (f) =>
  f < 15
    ? '看向右边'
    : f < 29
      ? '转身起步'
      : f < 53
        ? '向右走'
        : f < 77
          ? '准备掉头'
          : f < 95
            ? '掉头'
            : f < 103
              ? '收步'
              : '站稳'
