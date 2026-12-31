import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { discoverSkins } from '../desktop/roam/skins.mjs'

// 1. Verify built-in skins under assets/skins/
const builtin = discoverSkins('assets')
const byId = Object.fromEntries(builtin.map((s) => [s.id, s]))
assert.equal(byId.fan?.status, 'ready')
assert.equal(byId.original?.status, 'ready')
assert.equal(byId.goddess?.status, 'ready')
assert.equal(byId.goddess?.theme, 'goddess')
assert.equal(Object.keys(byId.original.clips).length, 8)
assert.equal(Object.keys(byId.goddess.clips).length, 8)
assert(byId.original.masks && Object.keys(byId.original.masks).length >= 8)
assert(byId.goddess.masks && Object.keys(byId.goddess.masks).length >= 8)

// 2. Verify external hot-loaded skin discovery & pending/incomplete skin fallback
const tmp = mkdtempSync(join(tmpdir(), 'xiaofan-skin-test-'))
try {
  // Valid custom external skin
  const okDir = join(tmp, 'custom_ok')
  mkdirSync(join(okDir, 'clips'), { recursive: true })
  copyFileSync('assets/skins/original/clips/idle.webm', join(okDir, 'clips', 'idle.webm'))
  writeFileSync(
    join(okDir, 'skin.json'),
    JSON.stringify({ id: 'custom_ok', name: '测试皮肤', status: 'ready', clips: { idle: 'idle.webm' } }),
  )

  // Incomplete/pending custom external skin (missing idle.webm) must NOT appear as ready
  const badDir = join(tmp, 'custom_pending')
  mkdirSync(join(badDir, 'clips'), { recursive: true })
  writeFileSync(
    join(badDir, 'skin.json'),
    JSON.stringify({ id: 'custom_pending', name: '缺失素材', status: 'ready', clips: { idle: 'missing.webm' } }),
  )

  // Path traversal stem attempt must be ignored
  const travDir = join(tmp, 'custom_trav')
  mkdirSync(join(travDir, 'clips'), { recursive: true })
  writeFileSync(
    join(travDir, 'skin.json'),
    JSON.stringify({ id: 'custom_trav', name: '非法路径', status: 'ready', clips: { idle: '../idle.webm' } }),
  )

  const found = discoverSkins('assets', [tmp])
  const map = Object.fromEntries(found.map((s) => [s.id, s]))
  assert.equal(map.custom_ok?.status, 'ready')
  assert.equal(map.custom_ok?.builtin, false)
  assert(map.custom_ok.baseUrl.startsWith('file:///') && map.custom_ok.baseUrl.endsWith('/clips/'))
  assert.equal(map.custom_pending, undefined)
  assert.equal(map.custom_trav, undefined)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

console.log('Skins OK: 3 builtin ready (fan, original, goddess) + external hot-load & fallback verified')
