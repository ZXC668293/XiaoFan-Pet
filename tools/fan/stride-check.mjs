import assert from 'node:assert/strict'
import { headings, vectors, planStride, steps, sides } from '../../desktop/roam/stride.mjs'
for (const w of [192, 254, 344]) {
  for (const side of sides) {
    const sign = side === 'right' ? 1 : -1
    const source = { x: 1920, y: 600 }
    for (const dx of [9, 33, 58, 90, 120, 200, 310, 450, 690, 1300, 1680]) {
      const target = { x: source.x + dx * sign, y: 600 }
      const path = planStride(source, target, w)
      assert.equal(path[0].side, side)
      assert.equal(path.at(-1).x, target.x)
      assert.equal(path.at(-1).y, target.y)
      let pos = source.x
      for (const p of path) {
        assert.ok((p.x - pos) * sign >= -1e-6)
        assert.ok(Math.abs(p.x - pos) < w * 0.055)
        assert.ok(p.i >= 0 && p.i <= 96)
        pos = p.x
      }
      if (dx > 1000) assert.ok(path.some((p, i) => i > 0 && p.i < path[i - 1].i))
    }
    for (let i = 5; i <= steps[side].still; i++) {
      const old = { side, i }
      for (const dx of [-1, 1]) {
        const target = { x: source.x + 700 * dx, y: 600 }
        const path = planStride(source, target, w, old, {
          left: Math.min(1913, target.x),
          right: Math.max(1927, target.x),
        })
        assert.equal(path[0].i, i)
        assert.equal(path[0].x, source.x)
        assert.equal(path.at(-1).x, target.x)
        for (const [k, p] of path.entries()) {
          if (p.phase === 'brake' && sign !== dx) assert.ok(p.x >= 1913 && p.x <= 1927)
          if (k)
            assert.ok(
              Math.abs(p.x - path[k - 1].x) < w * 0.06,
              'Sliding in ' + side + ' on replan at ' + i,
            )
        }
      }
      const stop = planStride(source, source, w, old, { left: 1913, right: 1927 }, true)
      assert.ok(stop.every((p) => p.x >= 1913 && p.x <= 1927 && p.phase === 'brake' && p.side === side))
    }
  }
}
console.log('Stride plans PASS · 3 sizes, both sides, all live start frames')
const limits = { left: 0, right: 1920, top: 0, bottom: 1080 }
let checks = 0
const verify = (seq, target) => {
  if (target) {
    const last = seq.at(-1)
    assert.ok(Math.hypot(last.x - target.x, last.y - target.y) < 0.01)
  }
  for (const p of seq)
    assert.ok(
      p.x >= 0 &&
        p.x <= 1920 &&
        p.y >= 0 &&
        p.y <= 1080 &&
        Number.isInteger(p.i) &&
        p.i >= 0 &&
        p.i < 97,
    )
  checks++
}

for (const side of headings) {
  const [h, v] = vectors[side]
  const center = { x: 960, y: 540 }
  const end = { x: center.x + 475 * h, y: center.y + 475 * v }
  const poses = planStride(center, end, 254)
  assert.equal(poses[0].side, side)
  verify(poses, end)
  for (const old of poses.filter((p, i) => i % 5 === 0)) {
    const at = { x: old.x, y: old.y }
    for (const dest of headings) {
      const [a, b] = vectors[dest]
      const goal = { x: at.x + 50 * a, y: at.y + 50 * b }
      const seq = planStride(at, goal, 254, old, limits)
      assert.equal(seq[0].side, old.side)
      assert.equal(seq[0].i, old.i)
      verify(seq, goal)
    }
  }
}
for (const h of [-1, 1]) {
  const at = { x: 900, y: 500 }
  const target = { x: at.x - 560 * h, y: 500 }
  const turn = planStride(at, target, 254, { side: h === 1 ? 'right' : 'left', i: 35 }, limits)
  const middle = turn.filter((p) => p.side.startsWith('pivot'))
  assert.ok(middle.length > 20)
  for (const prev of middle) {
    const at = { x: prev.x, y: prev.y }
    verify(planStride(at, at, 254, prev, limits, true))
    for (const dest of headings) {
      const [a, b] = vectors[dest]
      const goal = { x: prev.x + 340 * a, y: prev.y + 340 * b }
      const seq = planStride(at, goal, 254, prev, limits)
      assert.equal(seq[0].i, prev.i)
      assert.equal(seq[0].side, prev.side)
      assert.ok(Math.abs(seq[0].x - prev.x) < 1e-6)
      verify(seq, goal)
    }
  }
}
console.log('Retarget and interrupt eight-way routes PASS', checks)
