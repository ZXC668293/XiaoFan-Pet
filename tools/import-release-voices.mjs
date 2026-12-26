// Restore the optional 0.2.9 runtime samples from an unpacked official release.
// This never downloads media or uses a voice account. Do not overwrite an existing pack.
import { readFileSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import expected from './voice-digests.json' with { type: 'json' }
import { voiceFiles } from '../desktop/roam/perform.mjs'

assert.equal(process.argv.length, 3, 'Pass the voices directory of the unpacked v0.2.9 release')
const src = resolve(process.argv[2])
const dst = resolve('assets/voices')
assert(lstatSync(src).isDirectory() && lstatSync('assets').isDirectory(), 'Expected real directories')
assert(!lstatSync(dst, { throwIfNoEntry: false }), 'Use a fresh checkout. Existing voice pack retained.')
assert.deepEqual(Object.keys(expected.v3).sort(), [...voiceFiles].sort())
const samples = voiceFiles.map((id) => {
  assert(/^[a-zA-Z0-9_]+$/.test(id))
  const name = 'v3_' + id + '.wav'
  const file = join(src, name)
  const stat = lstatSync(file)
  assert(stat.isFile() && stat.size <= 512000, 'Invalid track ' + name)
  const bytes = readFileSync(file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.v3[id], name)
  return [name, bytes]
})
mkdirSync(dst)
for (const [name, bytes] of samples) writeFileSync(join(dst, name), bytes, { flag: 'wx' })
writeFileSync(join(dst, 'manifest.json'), JSON.stringify(expected, null, 2) + '\n', { flag: 'wx' })
console.log('Restored and verified ' + samples.length + ' tracks for personal, non-commercial use.')
