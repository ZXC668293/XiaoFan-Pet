import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { discoverSkins } from '../desktop/roam/skins.mjs'
import { buildSystemPrompt, parseActionReply } from '../desktop/roam/persona-lore.mjs'
import {
  normalizeBaseUrl,
  describeTargetHost,
  canSendExtraLore,
  resolveKeyOnSave,
  resolveConfigOnSave,
  shouldAcceptChatResponse,
} from '../desktop/roam/chat-security.mjs'
import { createFocusHideController, createWindowGroupHideHelper } from '../desktop/roam/fullscreen-watch.mjs'

// 1. Verify built-in skins under assets/skins/
const builtin = discoverSkins('assets')
const byId = Object.fromEntries(builtin.map((s) => [s.id, s]))
assert.equal(byId.fan?.status, 'ready')
assert.equal(byId.original?.status, 'ready')
assert.equal(byId.goddess?.status, 'ready')
assert.equal(byId.goddess?.theme, 'goddess')
assert.equal(Object.keys(byId.original.clips).length, 40)
assert.equal(Object.keys(byId.goddess.clips).length, 41)
for (const walkKey of ['walkRight', 'walkLeft', 'walkDown', 'walkUp', 'walkDownRight', 'walkDownLeft', 'walkUpRight', 'walkUpLeft']) {
  assert.equal(byId.original.clips[walkKey], `${walkKey}.webm`, `original missing ${walkKey}`)
  assert.equal(byId.goddess.clips[walkKey], `${walkKey}.webm`, `goddess missing ${walkKey}`)
}
for (const origKey of ['pat', 'sip', 'tipsy', 'jealous', 'glassTrick', 'magicKey', 'toastCheer', 'singVocal']) {
  assert.equal(byId.original.clips[origKey], `${origKey}.webm`, `original missing ${origKey}`)
}
for (const godKey of ['pat', 'sip', 'starPick', 'openArms', 'magicKey', 'paint', 'singVocal', 'singKeys']) {
  assert.equal(byId.goddess.clips[godKey], `${godKey}.webm`, `goddess missing ${godKey}`)
}
assert(byId.original.masks && Object.keys(byId.original.masks).length >= 40)
assert(byId.goddess.masks && Object.keys(byId.goddess.masks).length >= 41)

// 1b. Verify AI Companion Lore & [ACT:...] parser
const pG = buildSystemPrompt({ skinId: 'goddess', drinkCount: 3, availableActions: ['offer', 'singKeys'] })
assert(pG.includes('丰饶女神') && pG.includes('古希腊') && pG.includes('singKeys'))
const parsedOk = parseActionReply('[ACT:smile] 嘿嘿，亲爱的真好！', new Set(['smile', 'wave']))
assert.equal(parsedOk.action, 'smile')
assert.equal(parsedOk.cleanText, '嘿嘿，亲爱的真好！')
const parsedBad = parseActionReply('[ACT:evilHack] hello', new Set(['smile']))
assert.equal(parsedBad.action, null)
assert.equal(parsedBad.cleanText, 'hello')

// 1c. Verify AI Chat security boundaries (HTTPS remote, loopback HTTP, strict key isolation on URL change)
assert.equal(normalizeBaseUrl('http://127.0.0.1:11434/v1/').url, 'http://127.0.0.1:11434/v1')
assert.equal(normalizeBaseUrl('http://localhost:11434/v1').ok, true)
assert.equal(normalizeBaseUrl('http://example.com/v1').ok, false)
assert.equal(normalizeBaseUrl('https://api.deepseek.com/v1/').url, 'https://api.deepseek.com/v1')
assert.equal(normalizeBaseUrl('https://user:pass@api.deepseek.com/v1').ok, false)
assert.equal(normalizeBaseUrl('file:///etc/passwd').ok, false)
const sameKeep = resolveKeyOnSave({ prevUrl: 'https://a.test/v1', nextUrl: 'https://a.test/v1', prevKey: 'k1', inputKey: '', keepKey: true })
assert.equal(sameKeep.apiKey, 'k1')
assert.equal(sameKeep.urlChanged, false)
const switched = resolveKeyOnSave({ prevUrl: 'https://a.test/v1', nextUrl: 'https://b.test/v1', prevKey: 'k1', inputKey: '', keepKey: true })
assert.equal(switched.apiKey, '')
assert.equal(switched.urlChanged, true)
const forgotten = resolveKeyOnSave({ prevUrl: 'https://a.test/v1', nextUrl: 'https://a.test/v1', prevKey: 'k1', clearKey: true })
assert.equal(forgotten.apiKey, '')

// 1d. Verify 0.3.1 AI service switch privacy (extra-lore authorization binding + stale response rejection)
assert.equal(describeTargetHost('http://127.0.0.1:11434/v1').host, '127.0.0.1:11434')
assert.equal(describeTargetHost('https://api.deepseek.com/v1').host, 'api.deepseek.com')
assert.equal(describeTargetHost('').empty, true)
assert.equal(canSendExtraLore({ baseUrl: 'https://a.test/v1', sendExtraLore: true, loreAuthorizedUrl: 'https://a.test/v1' }), true)
assert.equal(canSendExtraLore({ baseUrl: 'https://b.test/v1', sendExtraLore: true, loreAuthorizedUrl: 'https://a.test/v1' }), false)
assert.equal(canSendExtraLore({ baseUrl: 'https://a.test/v1', sendExtraLore: true, loreAuthorizedUrl: '' }), false)
// Switching URL WITHOUT explicit re-auth for B must revoke sendExtraLore even if caller passes nextSendExtraLore: true
const switchNoReauth = resolveConfigOnSave({
  prevUrl: 'https://a.test/v1',
  nextUrl: 'https://b.test/v1',
  prevKey: 'secretA',
  inputKey: '',
  keepKey: true,
  prevSendExtraLore: true,
  prevLoreAuthorizedUrl: 'https://a.test/v1',
  nextSendExtraLore: true,
  loreAuthorizedForUrl: 'https://a.test/v1',
})
assert.equal(switchNoReauth.urlChanged, true)
assert.equal(switchNoReauth.apiKey, '')
assert.equal(switchNoReauth.sendExtraLore, false)
assert.equal(switchNoReauth.loreAuthorizedUrl, '')
assert.equal(switchNoReauth.loreRevoked, true)
// Switching URL WITH explicit re-auth for B + new key succeeds for B
const switchWithReauth = resolveConfigOnSave({
  prevUrl: 'https://a.test/v1',
  nextUrl: 'https://b.test/v1',
  prevKey: 'secretA',
  inputKey: 'secretB',
  keepKey: false,
  prevSendExtraLore: true,
  prevLoreAuthorizedUrl: 'https://a.test/v1',
  nextSendExtraLore: true,
  loreAuthorizedForUrl: 'https://b.test/v1',
})
assert.equal(switchWithReauth.apiKey, 'secretB')
assert.equal(switchWithReauth.sendExtraLore, true)
assert.equal(switchWithReauth.loreAuthorizedUrl, 'https://b.test/v1')
// Same-URL save keeps key AND previously authorized extra lore
const sameUrlSave = resolveConfigOnSave({
  prevUrl: 'https://a.test/v1',
  nextUrl: 'https://a.test/v1',
  prevKey: 'secretA',
  inputKey: '',
  keepKey: true,
  prevSendExtraLore: true,
  prevLoreAuthorizedUrl: 'https://a.test/v1',
  nextSendExtraLore: true,
  loreAuthorizedForUrl: 'https://a.test/v1',
})
assert.equal(sameUrlSave.urlChanged, false)
assert.equal(sameUrlSave.apiKey, 'secretA')
assert.equal(sameUrlSave.sendExtraLore, true)
assert.equal(shouldAcceptChatResponse({ reqGen: 2, currentGen: 2, reqUrl: 'https://a.test/v1', currentUrl: 'https://a.test/v1' }), true)
assert.equal(shouldAcceptChatResponse({ reqGen: 2, currentGen: 3, reqUrl: 'https://a.test/v1', currentUrl: 'https://a.test/v1' }), false)
assert.equal(shouldAcceptChatResponse({ reqGen: 2, currentGen: 2, reqUrl: 'https://a.test/v1', currentUrl: 'https://b.test/v1' }), false)

// 1e. Verify 0.3.1 Window-Group Hide/Restore & Hotkey Conflict Handling
function makeMockWin(name, visible = true) {
  return {
    name,
    visible,
    destroyed: false,
    focusCount: 0,
    showInactiveCount: 0,
    isDestroyed() { return this.destroyed },
    isVisible() { return !this.destroyed && this.visible },
    hide() { if (!this.destroyed) this.visible = false },
    showInactive() { if (!this.destroyed) { this.visible = true; this.showInactiveCount++ } },
    focus() { this.focusCount++ },
  }
}
{
  const pet = makeMockWin('pet', true)
  const menu = makeMockWin('menu', true)
  const chat = makeMockWin('chat', true)
  const jukebox = makeMockWin('jukebox', false) // already hidden before boss-key
  let paused = false
  const group = createWindowGroupHideHelper(
    () => ({ pet, transients: [menu], companions: [chat, jukebox] }),
    { onPause: (p) => { paused = p } },
  )
  // Hide all visible windows together
  group.apply(true)
  assert.equal(pet.visible, false)
  assert.equal(menu.visible, false)
  assert.equal(chat.visible, false)
  assert.equal(jukebox.visible, false)
  assert.equal(paused, true)
  // Restore: pet + chat restore via showInactive; hidden jukebox & transient menu stay hidden; zero focus steals
  group.apply(false)
  assert.equal(pet.visible, true)
  assert.equal(chat.visible, true)
  assert.equal(jukebox.visible, false)
  assert.equal(menu.visible, false)
  assert.equal(pet.focusCount + chat.focusCount + jukebox.focusCount, 0)
  assert.equal(paused, false)
  // Consecutive toggle + companion destroyed while hidden
  jukebox.visible = true
  group.apply(true)
  assert.equal(pet.visible, false)
  assert.equal(chat.visible, false)
  assert.equal(jukebox.visible, false)
  chat.destroyed = true
  group.apply(false)
  assert.equal(pet.visible, true)
  assert.equal(jukebox.visible, true)
  assert.equal(chat.showInactiveCount, 1) // not called on destroyed window
  // Hotkey conflict detection (globalShortcut.register returns false)
  const occupiedShortcut = { register: () => false, isRegistered: () => false, unregister: () => {} }
  const states = []
  const ctl = createFocusHideController(occupiedShortcut, (h) => states.push(h))
  assert.equal(ctl.setEnabled(true), false)
  assert.equal(ctl.isRegistered(), false)
  // Manual tray toggle still works even when shortcut is occupied
  ctl.toggleHidden()
  ctl.toggleHidden()
  assert.deepEqual(states, [true, false])
  ctl.stop()
}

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
