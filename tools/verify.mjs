import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { atlases, sheet } from '../desktop/roam/stride.mjs'
import gestures from '../desktop/roam/gestures.json' with { type: 'json' }
import manifest from '../assets/manifest.json' with { type: 'json' }
import masks from '../assets/hit-masks.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }

export const assets = Object.keys(manifest.files)
export const hash = (data) => createHash('sha256').update(data).digest('hex')
function list(dir) {
  assert(lstatSync(dir).isDirectory(), dir)
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = dir + '/' + e.name
    assert(e.isDirectory() || e.isFile(), 'Unexpected link: ' + p)
    return e.isDirectory() ? list(p) : [p]
  })
}
const names = list('assets').sort()
assert.deepEqual(names, [...assets, 'assets/manifest.json'].sort())
assert.equal(manifest.version, pkg.version)
assert.equal(manifest.fps, 24)
for (const p of assets) {
  assert(
    /^assets\/(?:icon\.png|hit-masks\.json|clips\/(?:[a-zA-Z0-9_-]+\.webm|frames\/[a-zA-Z0-9_-]+\.webp))$/.test(
      p,
    ),
    p,
  )
  assert.equal(hash(readFileSync(p)), manifest.files[p], p)
}
const videos = [
  '31-Yawn',
  '32-Sleep',
  '33-Wake',
  '35-Heart',
  '15-Turn',
  'idle',
  'pat',
  '05-Sip-v3',
  '28-LookV2',
  '26-Tipsy',
  '30-Entry',
  'jealous',
  'call',
  ...Object.values(gestures).map((g) => g.stem),
]
assert.deepEqual(
  assets.filter((f) => f.endsWith('.webm')).sort(),
  videos.map((v) => 'assets/clips/' + v + '.webm').sort(),
)
const frames = [...atlases, 'lift'].flatMap((s) =>
  Array.from({ length: s === 'lift' ? 15 : 13 }, (_, i) => 'assets/clips/frames/' + sheet(s, 8 * i)),
)
assert.deepEqual(assets.filter((f) => f.endsWith('.webp')).sort(), frames.sort())
const durations = {
  idle: 120,
  pat: 120,
  sip: 120,
  entry: 117,
  jealous: 120,
  call: 120,
  turn: 121,
  look: 73,
  tipsy: 121,
  yawn: 123,
  sleep: 63,
  wake: 54,
  heart: 240,
  lift: 120,
  ...Object.fromEntries(atlases.map((k) => [k, 97])),
  ...Object.fromEntries(Object.entries(gestures).map(([k, v]) => [k, v.out - v.in])),
}
assert.deepEqual(Object.keys(masks).sort(), Object.keys(durations).sort())
for (const [key, n] of Object.entries(durations)) {
  const bytes = Buffer.from(masks[key], 'base64')
  assert.equal(bytes.length, n * 512, key)
  assert.equal(bytes.toString('base64'), masks[key])
}
console.log(
  'Assets OK:',
  videos.length,
  'clips,',
  frames.length,
  'sheets,',
  Object.keys(masks).length,
  'hit maps',
)
