import assert from 'node:assert/strict'
import { lines, linePicker } from '../desktop/roam/dialogue.mjs'
import { newLift, liftNext } from '../desktop/roam/perform.mjs'
import { direction } from './fan/directions.mjs'
import gestures from '../desktop/roam/gestures.json' with { type: 'json' }
import masks from '../assets/hit-masks.json' with { type: 'json' }
assert.equal(Object.keys(lines).length, 26)
assert.equal(Object.values(lines).flat().length, 68)
assert.equal(typeof linePicker(), 'function')
assert.equal(direction(0, 0), null)
assert.equal(
  new Set(
    [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].map(([x, y]) => direction(x, y).name),
  ).size,
  8,
)
assert.equal(gestures.toast.stem, '44-Toast')
assert(gestures.toast.open < gestures.toast.impact && gestures.toast.impact <= gestures.toast.until)
let lift = newLift()
for (let i = 0; i < 100; i++) lift = liftNext(lift)
lift.held = false
for (let i = 0; i < 400 && lift; i++) lift = liftNext(lift)
assert(!lift)
for (const [name, b64] of Object.entries(masks)) {
  const m = Buffer.from(b64, 'base64')
  for (let i = 0; i < m.length; i += 512) assert(m.subarray(i, i + 512).some(Boolean), name)
}
console.log('UI data OK: 26 situations, 68 lines, eight directions, lift, toast and masks')
