import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { atlases, sheet } from '../desktop/roam/stride.mjs'
import gestures from '../desktop/roam/gestures.json' with { type: 'json' }
import manifest from '../assets/manifest.json' with { type: 'json' }
import masks from '../assets/hit-masks.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }

import { voiceFiles } from '../desktop/roam/perform.mjs'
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
// The v3 voice pack is optional. Upstream keeps it outside the public asset
// manifest; this fork includes it for the 0.4.9-xuyuan release. Only exact cue
// filenames and the audited checksum list are accepted.
const pack = 'assets/voices/manifest.json'
export const voiced = names.includes(pack)
const audioHashes = voiced ? JSON.parse(readFileSync(pack, 'utf8')) : {}
export const voiceSet = {}
export const voiceDurations = {}
if (voiced) {
  const tags = Object.keys(audioHashes)
  assert(tags.length && tags.length <= 2)
  for (const tag of tags) {
    assert(['v2', 'v3'].includes(tag))
    const keys = Object.keys(audioHashes[tag]).sort()
    assert.deepEqual(keys, [...voiceFiles].sort(), 'Incomplete voice pack ' + tag)
    voiceDurations[tag] = {}
    if (Object.keys(voiceSet).length) assert.deepEqual(keys, voiceSet[tags[0]])
    for (const k of keys) {
      assert(voiceFiles.includes(k))
      const file = 'assets/voices/' + tag + '_' + k + '.wav'
      assert(names.includes(file))
      const bytes = readFileSync(file)
      assert.equal(hash(bytes), audioHashes[tag][k], file)
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
      assert.equal(bytes.readUInt16LE(20), 1)
      assert.equal(bytes.readUInt16LE(22), 1)
      assert.equal(bytes.readUInt32LE(24), 24000)
      assert.equal(bytes.readUInt16LE(34), 16)
      assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
      assert(bytes.length > 12000 && bytes.length < 480000)
      voiceDurations[tag][k] = Math.ceil(bytes.length / 48)
      assets.push(file)
    }
    voiceSet[tag] = keys
  }
}
assert.deepEqual(names, [...assets, 'assets/manifest.json', ...(voiced ? [pack] : [])].sort())
// The asset manifest and voice digests are the upstream v0.2.9 set. The fork
// package version is newer, so compare against its recorded upstream version.
assert.equal(manifest.version, pkg.xuyuan?.upstreamVersion ?? pkg.version)
assert.equal(manifest.fps, 24)
for (const p of assets) {
  assert(
    /^assets\/(?:icon\.png|voices\/[A-Za-z0-9_]+\.wav|hit-masks\.json|clips\/(?:[a-zA-Z0-9_-]+\.webm|frames\/[a-zA-Z0-9_-]+\.webp))$/.test(
      p,
    ),
    p,
  )
  if (!p.endsWith('.wav')) assert.equal(hash(readFileSync(p)), manifest.files[p], p)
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
const gallery = 'assets/clips/frames/ActionGallery.webp'
assert.deepEqual(assets.filter((f) => f.endsWith('.webp')).sort(), [...frames, gallery].sort())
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
