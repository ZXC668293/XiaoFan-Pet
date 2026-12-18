// Eight sectors, starting at the front and turning towards screen right.
// The two near-profile clips on each side match directly on the planted foot.
export const ring = ['down', 'downRight', 'right', 'upRight', 'up', 'upLeft', 'left', 'downLeft']
const cw = [
  ['downRight', 5, 16],
  null,
  ['upRight', 10, 19],
  ['upRight', 74, 83],
  ['up', 79, 82],
  ['upLeft', 84, 91],
  null,
  ['downLeft', 77, 90],
]
const ccw = [
  ['downLeft', 3, 14],
  ['downRight', 78, 91],
  null,
  ['upRight', 19, 10],
  ['upRight', 83, 74],
  ['up', 82, 79],
  ['upLeft', 9, 16],
  null,
]
// A tail contains at most one partial eighth-turn. New clicks never queue
// an entire old route. The leaf target may be replaced at any time.
export function links(from, to) {
  const pieces = []
  let a = ring.indexOf(from)
  const b = ring.indexOf(to)
  if (a < 0 || b < 0 || a === b) return pieces
  const delta = (b - a + 8) % 8
  const dir = delta === 4 ? (a < 4 ? -1 : 1) : delta < 4 ? 1 : -1
  while (a !== b) {
    const arc = (dir === 1 ? cw : ccw)[a]
    a = (a + dir + 8) % 8
    if (arc) pieces.push([...arc, ring[a]])
  }
  // The new northeast take contains a continuous turn through the back.
  // Keep the hair and tail in that same shot until the other shoulder appears.
  for (let i = 0; i < pieces.length - 1; i++) {
    const [id, lo, hi] = pieces[i]
    const [next, , , end] = pieces[i + 1]
    if (id === 'upRight' && lo === 74 && next === 'up') {
      pieces.splice(i, 2, ['upRight', 74, 85, end])
    } else if (id === 'up' && hi === 79 && next === 'upRight') {
      pieces.splice(i, 2, ['upRight', 85, 74, end])
    }
  }
  if (from === 'right' && pieces[0]?.[0] !== 'upRight') pieces.unshift(['right', 77, 80, 'downRight'])
  if (to === 'right' && (from === 'downRight' || pieces.at(-1)?.[0] === 'downRight'))
    pieces.push(['right', 80, 76, 'right'])
  return pieces
}
export function cornerFrames(chain, course) {
  const result = []
  for (const [side, start, end, heading] of chain) {
    const step = Math.sign(end - start) || 1
    for (let i = start; step * (end - i) >= 0; i += step) {
      result.push({ side, i, course, arc: { end, step, heading } })
    }
  }
  return result
}
