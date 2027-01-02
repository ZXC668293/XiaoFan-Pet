import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { lines, linePicker } from '../desktop/roam/dialogue.mjs'
import { newLift, liftNext } from '../desktop/roam/perform.mjs'
import { direction } from './fan/directions.mjs'
import gestures from '../desktop/roam/gestures.json' with { type: 'json' }
import masks from '../assets/hit-masks.json' with { type: 'json' }
assert.equal(Object.keys(lines).length, 101)
assert.equal(Object.values(lines).flat().length, 237)
const album = Object.entries(gestures).filter(([, g]) => g.album)
assert.equal(album.length, 41)
const preview = readFileSync(new URL('../desktop/roam/preview.html', import.meta.url), 'utf8')
for (const [key, g] of album) {
  assert(g.label && Number.isInteger(g.cue) && g.cue >= 0 && g.cue < g.out - g.in, key)
  assert(new Set(lines[key]).size >= 2, key)
  assert.equal(preview.split(`data-act="${key}"`).length, 2, key)
}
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
console.log('UI data OK: 101 situations, 237 lines, 41 theatre/stage actions, eight directions, lift, toast and masks')
