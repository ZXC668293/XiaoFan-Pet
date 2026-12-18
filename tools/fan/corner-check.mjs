import assert from 'node:assert/strict'
import { headings, vectors, planStride, planTour } from '../../desktop/roam/stride.mjs'
import { links } from '../../desktop/roam/corners.mjs'
const bounds = { left: -2200, right: 2200, top: -1200, bottom: 1200 }
let count = 0,
  interrupts = 0,
  worst = 0,
  largest = 0,
  worstStart = ''
function verify(path, prev, to, w) {
  const first = path[0],
    last = path.at(-1)
  assert.equal(first.i, prev.i)
  assert.equal(first.side, prev.side)
  assert.ok(Math.hypot(first.x - prev.x, first.y - prev.y) < 1e-6)
  if (to) assert.ok(Math.hypot(to.x - last.x, to.y - last.y) < 0.01)
  let p = first
  for (const q of path) {
    const dist = Math.hypot(q.x - p.x, q.y - p.y) / w
    if (dist > worst) {
      worst = dist
      worstStart = [prev.side, prev.i, q.side, q.i].join(' ')
    }
    assert.ok(
      q.x >= bounds.left - 1e-6 &&
        q.y >= bounds.top - 1e-6 &&
        q.x <= bounds.right + 1e-6 &&
        q.y <= bounds.bottom + 1e-6,
    )
    assert.ok(
      dist < 0.063 && q.i >= 0 && q.i < 97 && q.rate > 0,
      [prev.side, prev.i, q.side, q.i, w, dist].join(' '),
    )
    p = q
  }
  count++
}
for (const w of [192, 254, 344])
  for (const old of headings)
    for (const goal of headings) {
      if (goal === old || (!/[LR]/.test(goal) && !/[LR]/.test(old))) continue
      const [a, b] = vectors[old],
        [x, y] = vectors[goal]
      const time = links(old, goal)
      for (let i = 12; i <= 75; i++) {
        const p = { side: old, i, x: 0, y: 0 }
        const d = i % 3 === 0 ? 55 : i % 3 === 1 ? w * 1.3 : 990
        const to = { x: x * d, y: y * d }
        const path = planStride(p, to, w, p, bounds)
        verify(path, p, to, w)
        const bent = path.filter((q) => q.phase === 'bend')
        assert.ok(bent.length > 0 && bent.length <= 42)
        largest = Math.max(largest, bent.length)
        assert.equal(path[bent.length].side, goal)
        if (time.length) assert.ok(bent.some((q) => q.arc))
        if (i !== 36) continue
        for (const q of bent.filter((p) => p.arc)) {
          verify(planStride(q, q, w, q, bounds, true), q, null, w)
          for (const next of headings) {
            const [x, y] = vectors[next]
            const dest = { x: q.x + 360 * x, y: q.y + 360 * y }
            const path = planStride(q, dest, w, q, bounds)
            verify(path, q, dest, w)
            interrupts++
          }
        }
      }
      // Old heading toward an edge. The new goal is wholly inside the stage.
      const p = { side: old, i: 33, x: (a * x <= 0 ? a : 0) * 2199, y: (b * y <= 0 ? b : 0) * 1199 }
      const target = { x: p.x + x * 500, y: p.y + y * 500 }
      verify(planStride(p, target, w, p, bounds), p, target, w)
    }
console.log({ count, interrupts, largest, worst, worstStart })
let tours = 0
for (const w of [192, 254, 344])
  for (const [width, height] of [
    [1920, 1040],
    [1366, 700],
    [1024, 680],
    [720, 480],
    [600, 430],
  ]) {
    const box = { left: w * 0.49, right: width - w * 0.49, top: w * 0.89, bottom: height }
    for (const x of [box.left, width * 0.31, width * 0.5, box.right])
      for (const y of [box.top, (box.top + height) * 0.5, height]) {
        const seq = planTour({ x, y }, w, box)
        assert.ok(seq.length)
        const walks = new Set(seq.filter((p) => p.phase === 'walk').map((p) => p.side))
        assert.equal(walks.size, 4)
        assert.ok([...walks].every((v) => v.includes('Right') || v.includes('Left')))
        assert.ok(Math.hypot(seq.at(-1).x - x, seq.at(-1).y - y) < 0.01)
        assert.ok(
          seq.every(
            (p) =>
              p.x >= box.left - 0.001 &&
              p.x <= box.right + 0.001 &&
              p.y >= box.top - 0.001 &&
              p.y <= box.bottom + 0.001,
          ),
        )
        tours++
      }
  }
console.log(tours, 'four-diagonal tours PASS')
