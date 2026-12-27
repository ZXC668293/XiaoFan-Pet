// Regression checks for the 0.4.9-xuyuan runtime source. These tests avoid
// launching Electron and cover module contracts, the local HTTP API, UI wiring
// and credential hygiene.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const source = 'desktop/xuyuan'
const runtimeFiles = [
  'api-server.cjs',
  'chat.cjs',
  'chat.html',
  'chat.js',
  'choose.cjs',
  'choose.html',
  'dialogue-profile.cjs',
  'edit.cjs',
  'edit.html',
  'edit.js',
  'invite.cjs',
  'invite.html',
  'invite.js',
  'llm-client.cjs',
  'main.cjs',
  'menu.cjs',
  'menu.html',
  'menu.js',
  'pet.html',
  'player.js',
  'preload.cjs',
  'preview.html',
  'proactive.cjs',
  'settings.cjs',
]
for (const name of runtimeFiles) {
  assert(existsSync(join(source, name)), 'Missing runtime source: ' + name)
  if (/\.(?:cjs|js)$/.test(name)) {
    execFileSync(process.execPath, ['--check', join(source, name)], { stdio: 'pipe' })
  }
}
for (const name of readdirSync(source).filter((n) => n.endsWith('.html'))) {
  const html = readFileSync(join(source, name), 'utf8')
  for (const match of html.matchAll(/<script\s+src="([^"]+)"/g)) {
    assert(existsSync(join(source, match[1])), `${name} references missing script ${match[1]}`)
  }
  assert(!/<script[^>]+src="https?:/i.test(html), `${name} loads a remote script`)
}

// The release source is expected to keep its API key and identity in local
// state, never in defaults or the source example.
const settings = require('../desktop/xuyuan/settings.cjs')
assert.equal(settings.DEFAULT_SETTINGS.apiKey, '')
assert.equal(settings.DEFAULT_SETTINGS.baseUrl, '')
const normalized = settings.normalizeSettings({
  apiKey: '  local-placeholder  ',
  baseUrl: ' https://api.example.test/v1 ',
  temperature: 9,
  maxTokens: 1,
  proactiveMinutes: 99,
})
assert.equal(normalized.apiKey, 'local-placeholder')
assert.equal(normalized.baseUrl, 'https://api.example.test/v1')
assert.equal(normalized.temperature, 2)
assert.equal(normalized.maxTokens, 30)
assert.equal(normalized.proactiveMinutes, 30)
const temp = mkdtempSync(join(tmpdir(), 'xiaofan-xuyuan-'))
try {
  const store = settings.createStore(temp)
  store.saveSettings({ baseUrl: 'https://api.example.test/v1', apiKey: 'test-key', model: 'test-model' })
  store.appendHistory([{ role: 'user', content: '你好' }, { role: 'assistant', content: '晚上好。' }])
  assert.equal(store.getHistory().length, 2)
  assert.equal(JSON.parse(readFileSync(join(temp, 'llm.json'), 'utf8')).apiKey, 'test-key')
  store.clearHistory()
  assert.deepEqual(store.getHistory(), [])
} finally {
  rmSync(temp, { recursive: true, force: true })
}

const llm = require('../desktop/xuyuan/llm-client.cjs')
assert.equal(llm.cleanBaseUrl('api.example.test/v1/'), 'https://api.example.test/v1')
assert.equal(llm.chatCompletionsUrl('https://api.example.test/v1'), 'https://api.example.test/v1/chat/completions')
assert.equal(llm.modelsUrl('https://api.example.test/v1'), 'https://api.example.test/v1/models')
assert.equal(llm.chatCompletionsUrl('https://api.example.test/v1/chat/completions'), 'https://api.example.test/v1/chat/completions')
assert.equal(llm.authHeaders('token', { authorization: 'Custom x' }).authorization, 'Custom x')
assert.equal(llm.authHeaders('token').Authorization, 'Bearer token')
assert.equal(llm.validateBaseUrl('not a url').ok, false)

const profile = require('../desktop/xuyuan/dialogue-profile.cjs')
const baseProfile = profile.normalizeProfile({ name: '小梵' })
assert(baseProfile.name)
const prompt = profile.buildSystemPrompt(baseProfile)
assert(typeof prompt === 'string' && prompt.includes('小梵'))
assert(Array.isArray(profile.buildChatMessages(baseProfile, [], '你好')))
assert(Array.isArray(profile.buildProactiveMessages(baseProfile, [], { timeText: '00:48', greeting: '深夜', app: 'Counter-Strike 2' })))

const apiModule = require('../desktop/xuyuan/api-server.cjs')
const loaded = apiModule.loadConfig({
  env: {
    XIAOFAN_API_ENABLED: '1',
    XIAOFAN_API_HOST: '127.0.0.1',
    XIAOFAN_API_PORT: '17827',
    XIAOFAN_API_TOKEN: 'test-token',
  },
})
assert.equal(loaded.config.enabled, true)
assert.equal(loaded.config.port, 17827)
assert.equal(loaded.config.token, 'test-token')
assert.equal(loaded.warnings.length, 0)

const spoken = []
const quiet = { log() {}, warn() {}, error() {} }
const server = apiModule.createApiServer({
  enabled: true,
  host: '127.0.0.1',
  port: 0,
  token: 'test-token',
  version: '0.4.9',
  logger: quiet,
  speak: async (speech) => {
    spoken.push(speech)
    return { ok: true }
  },
  status: () => ({ ready: true, dialogues: true, overlayOpen: false, petState: 'idle' }),
})
const info = await server.start()
try {
  assert.equal(info.listening, true, info.error || 'API did not start')
  const health = await fetch(info.url + '/health')
  assert.equal(health.status, 200)
  assert.equal((await health.json()).service, 'xiaofan-api')
  assert.equal((await fetch(info.url + '/api/v1/status')).status, 401)
  const status = await fetch(info.url + '/api/v1/status', {
    headers: { Authorization: 'Bearer test-token' },
  })
  assert.equal(status.status, 200)
  assert.equal((await status.json()).data.ready, true)
  const said = await fetch(info.url + '/api/v1/say', {
    method: 'POST',
    headers: { Authorization: 'Bearer test-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: '  你好，小梵。  ', mood: 'dream', duration_ms: 3000 }),
  })
  assert.equal(said.status, 200)
  assert.equal((await said.json()).text, '你好，小梵。')
  assert.equal(spoken.length, 1)
  assert.equal(spoken[0].mood, 'dream')
  assert.equal(spoken[0].durationMs, 3000)
} finally {
  await server.stop()
}

const unsafe = apiModule.createApiServer({
  enabled: true,
  host: '0.0.0.0',
  port: 0,
  token: '',
  logger: quiet,
  speak: async () => ({ ok: true }),
})
const unsafeInfo = await unsafe.start()
assert.equal(unsafeInfo.listening, false)
assert.match(unsafeInfo.error, /token/)
await unsafe.stop()

const { createProactiveScheduler } = require('../desktop/xuyuan/proactive.cjs')
let proactiveArgs = null
const scheduler = createProactiveScheduler({
  getProfile: baseProfile,
  generateLine: async (args) => {
    proactiveArgs = args
    return '都这个点了，你还在忙呀。'
  },
  speak: async () => ({ ok: true }),
  persistLines() {},
  logger: quiet,
  now: () => new Date('2026-12-27T00:48:00+08:00'),
})
scheduler.setIntervalMinutes(1)
const result = await scheduler.triggerNow()
assert.equal(result.ok, true)
assert.equal(result.text, '都这个点了，你还在忙呀。')
assert.equal(proactiveArgs.trigger.timeText, '00:48')
assert.equal(proactiveArgs.trigger.greeting, '深夜')
assert.equal(scheduler.status().enabled, true)
scheduler.stop()
assert.equal(scheduler.status().enabled, false)

const sourceFiles = [
  '.env.example',
  'config/api-config.example.json',
  'desktop/xuyuan/' + 'main.cjs',
  'package.json',
  'tools/build-xuyuan.mjs',
  'README.md',
  'COPYRIGHT.md',
  'LICENSE',
]
for (const file of sourceFiles) assert(existsSync(file), 'Missing source file: ' + file)
const textFiles = [...runtimeFiles.map((n) => join(source, n)), ...sourceFiles].filter((p) =>
  /\.(?:cjs|js|mjs|html|json|md|example)$/.test(p) || p === '.env.example',
)
for (const file of textFiles) {
  if (!existsSync(file)) continue
  const text = readFileSync(file, 'utf8')
  assert(!/sk-[A-Za-z0-9_-]{20,}/.test(text), 'Possible API key in ' + file)
  assert(!/gh[pousr]_[A-Za-z0-9]{30,}/.test(text), 'Possible GitHub token in ' + file)
  assert(!/AIza[0-9A-Za-z_-]{30,}/.test(text), 'Possible Google API key in ' + file)
  assert(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text), 'Private key in ' + file)
  assert(!/C:\\Users\\[^\\\s]+/.test(text), 'Local Windows user path in ' + file)
  assert(!/D:\\小梵/.test(text), 'Local workspace path in ' + file)
}
const example = JSON.parse(readFileSync('config/api-config.example.json', 'utf8'))
assert.equal(example.token, '')
assert.equal(example.host, '127.0.0.1')
assert(readFileSync('.env.example', 'utf8').includes('replace-with-a-random-token'))

console.log(
  'xuyuan runtime PASS:',
  runtimeFiles.length,
  'runtime files,',
  'local API, proactive, settings, profile, credential hygiene',
)
