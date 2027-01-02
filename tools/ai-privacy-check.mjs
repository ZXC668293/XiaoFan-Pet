// Offline end-to-end verification of Windows AI Chat service-switching privacy boundaries:
//   Part A: Dual local 127.0.0.1 mock servers (Server A slow/delayed + Server B) with fake keys
//           & fake extra lore, proving cross-service switch drops late Server A response and leaks
//           ZERO key, ZERO extra lore, and ZERO chat history to Server B.
//   Part B: Real chat.html + chat.js rendered in local Chromium/Edge, verifying BOTH preset click
//           and manual URL edit immediately clear unsaved #apiKey input, uncheck #sendLore, show
//           the new recipient host, and require explicit re-authorization before sharing extra lore.
// ZERO real cloud calls, ZERO real keys.
import assert from 'node:assert/strict'
import http from 'node:http'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import {
  normalizeBaseUrl,
  describeTargetHost,
  canSendExtraLore,
  resolveConfigOnSave,
  shouldAcceptChatResponse,
  readLimitedResponseText,
} from '../desktop/roam/chat-security.mjs'
import { buildSystemPrompt } from '../desktop/roam/persona-lore.mjs'

function startMockServer(name, { delayMs = 0 } = {}) {
  const seen = []
  const srv = http.createServer((req, res) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      const bodyText = Buffer.concat(chunks).toString('utf8')
      seen.push({
        url: req.url,
        auth: req.headers.authorization || '',
        body: bodyText,
      })
      const finish = () => {
        if (res.writableEnded) return
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          choices: [{ message: { content: `[ACT:smile] reply-from-${name}` } }],
        }))
      }
      if (delayMs > 0) setTimeout(finish, delayMs)
      else finish()
    })
  })
  return new Promise((res) => {
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port
      res({ server: srv, url: `http://127.0.0.1:${port}/v1`, host: `127.0.0.1:${port}`, seen })
    })
  })
}

async function runDualLoopbackCheck() {
  const srvA = await startMockServer('A', { delayMs: 0 })
  const srvASlow = await startMockServer('A-slow', { delayMs: 450 })
  const srvB = await startMockServer('B', { delayMs: 0 })

  const FAKE_KEY_A = 'FAKE_KEY_ALPHA_0001'
  const FAKE_KEY_B = 'FAKE_KEY_BETA_0002'
  const FAKE_LORE = 'SECRET_FAKE_LORE_MARKER_7749'

  // Simulate main.mjs state machine using exact exported helpers from chat-security.mjs
  let cfg = { baseUrl: '', model: '', apiKey: '', sendExtraLore: false, loreAuthorizedUrl: '' }
  let history = []
  let gen = 0
  let activeAbort = null

  function resetSession() {
    gen++
    if (activeAbort) {
      try { activeAbort.abort() } catch {}
      activeAbort = null
    }
    history = []
  }

  function saveConfig(next) {
    const norm = normalizeBaseUrl(next.baseUrl || '')
    assert.equal(norm.ok, true)
    const loreNorm = normalizeBaseUrl(next.loreAuthorizedForUrl || '')
    const resolved = resolveConfigOnSave({
      prevUrl: cfg.baseUrl,
      nextUrl: norm.url,
      prevKey: cfg.apiKey,
      inputKey: next.apiKey,
      keepKey: !!next.keepKey,
      clearKey: !!next.clearKey,
      prevSendExtraLore: cfg.sendExtraLore,
      prevLoreAuthorizedUrl: cfg.loreAuthorizedUrl,
      nextSendExtraLore: next.sendExtraLore === true,
      loreAuthorizedForUrl: loreNorm.ok ? loreNorm.url : '',
    })
    if (resolved.urlChanged || next.clearKey) resetSession()
    cfg = {
      baseUrl: norm.url,
      model: next.model || '',
      apiKey: resolved.apiKey,
      sendExtraLore: resolved.sendExtraLore,
      loreAuthorizedUrl: resolved.loreAuthorizedUrl,
    }
    return resolved
  }

  async function sendChat(text) {
    const norm = normalizeBaseUrl(cfg.baseUrl)
    const allowLore = canSendExtraLore(cfg)
    const sys = buildSystemPrompt({
      skinId: 'fan',
      drinkCount: 0,
      jukeboxPlaying: false,
      availableActions: ['smile'],
      extraLore: allowLore ? FAKE_LORE : '',
    })
    const reqMessages = [
      { role: 'system', content: sys },
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: text },
    ]
    const myGen = gen
    const myUrl = norm.url
    const ac = new AbortController()
    activeAbort = ac
    try {
      const headers = { 'Content-Type': 'application/json' }
      if (cfg.apiKey) headers.Authorization = 'Bearer ' + cfg.apiKey
      const res = await fetch(norm.url + '/chat/completions', {
        method: 'POST',
        headers,
        redirect: 'error',
        body: JSON.stringify({ model: cfg.model, messages: reqMessages }),
        signal: ac.signal,
      })
      const raw = await readLimitedResponseText(res, 131072)
      if (!shouldAcceptChatResponse({ reqGen: myGen, currentGen: gen, reqUrl: myUrl, currentUrl: cfg.baseUrl })) {
        return { ok: false, stale: true }
      }
      const reply = JSON.parse(raw).choices[0].message.content
      history.push({ role: 'user', content: text }, { role: 'assistant', content: reply })
      return { ok: true, reply }
    } catch {
      return { ok: false, aborted: true }
    } finally {
      if (activeAbort === ac) activeAbort = null
    }
  }

  try {
    // 1. Configure Server A with fake key + explicitly authorized fake lore
    saveConfig({
      baseUrl: srvA.url,
      model: 'mock-a',
      apiKey: FAKE_KEY_A,
      keepKey: false,
      sendExtraLore: true,
      loreAuthorizedForUrl: srvA.url,
    })
    const rA = await sendChat('private-message-for-A')
    assert.equal(rA.ok, true)
    assert.equal(srvA.seen.length, 1)
    assert.equal(srvA.seen[0].auth, 'Bearer ' + FAKE_KEY_A)
    assert(srvA.seen[0].body.includes(FAKE_LORE), 'Server A should receive authorized fake lore')

    // 2. Same-URL model edit preserves key & authorized lore
    const rSame = saveConfig({
      baseUrl: srvA.url,
      model: 'mock-a-v2',
      apiKey: '',
      keepKey: true,
      sendExtraLore: true,
      loreAuthorizedForUrl: srvA.url,
    })
    assert.equal(rSame.urlChanged, false)
    assert.equal(cfg.apiKey, FAKE_KEY_A)
    assert.equal(cfg.sendExtraLore, true)

    // 3. Fire slow request to A-slow, then switch to Server B mid-flight -> late response must be dropped!
    saveConfig({
      baseUrl: srvASlow.url,
      model: 'mock-a-slow',
      apiKey: FAKE_KEY_A,
      keepKey: false,
      sendExtraLore: true,
      loreAuthorizedForUrl: srvASlow.url,
    })
    const slowPromise = sendChat('slow-request-before-switch')
    await new Promise((r) => setTimeout(r, 80))

    // Switch to Server B even if a stale payload tries to pass nextSendExtraLore=true with old URL auth!
    const rSwitch = saveConfig({
      baseUrl: srvB.url,
      model: 'mock-b',
      apiKey: '',
      keepKey: true,
      sendExtraLore: true,
      loreAuthorizedForUrl: srvASlow.url,
    })
    assert.equal(rSwitch.urlChanged, true)
    assert.equal(cfg.apiKey, '')
    assert.equal(cfg.sendExtraLore, false)
    assert.equal(cfg.loreAuthorizedUrl, '')
    assert.equal(history.length, 0)

    const slowRes = await slowPromise
    assert.equal(slowRes.ok, false, 'In-flight response from Server A must be aborted/dropped')
    assert.equal(history.length, 0, 'Late response from Server A must NOT pollute Server B history')

    // 4. Send message to Server B -> ZERO key A, ZERO lore, ZERO history A!
    const rB1 = await sendChat('fresh-message-for-B')
    assert.equal(rB1.ok, true)
    assert.equal(srvB.seen.length, 1)
    assert.equal(srvB.seen[0].auth, '', 'Server B must NOT receive Server A API key')
    assert(!srvB.seen[0].body.includes(FAKE_LORE), 'Server B must NOT receive unauthorized extra lore')
    assert(!srvB.seen[0].body.includes('private-message-for-A'), 'Server B must NOT receive Server A history')
    assert(!srvB.seen[0].body.includes('slow-request-before-switch'), 'Server B must NOT receive aborted Server A turn')

    // 5. Explicitly re-enter fake key B & re-authorize lore for Server B -> works cleanly!
    saveConfig({
      baseUrl: srvB.url,
      model: 'mock-b',
      apiKey: FAKE_KEY_B,
      keepKey: false,
      sendExtraLore: true,
      loreAuthorizedForUrl: srvB.url,
    })
    const rB2 = await sendChat('authorized-message-for-B')
    assert.equal(rB2.ok, true)
    assert.equal(srvB.seen[1].auth, 'Bearer ' + FAKE_KEY_B)
    assert(srvB.seen[1].body.includes(FAKE_LORE), 'Server B should receive lore after explicit re-auth')

    console.log('AI PRIVACY DUAL-LOOPBACK PASS (A -> A-slow abort -> B zero-leak -> B re-auth)')
    return { urlA: srvA.url, hostA: srvA.host, urlB: srvB.url, hostB: srvB.host }
  } finally {
    srvA.server.close()
    srvASlow.server.close()
    srvB.server.close()
  }
}

async function runChatUiDomCheck(browserExe) {
  const htmlPath = resolve('.build/app/chat.html')
  assert(existsSync(htmlPath), 'Missing .build/app/chat.html — run npm run build first')
  const browser = await chromium.launch({ executablePath: browserExe, args: ['--mute-audio'] })
  try {
    const page = await browser.newPage({ viewport: { width: 540, height: 620 } })
    const savedCalls = []
    await page.addInitScript(() => {
      window.__SAVED_CALLS__ = []
      window.chatApi = {
        getConfig: async () => ({
          baseUrl: 'http://127.0.0.1:18081/v1',
          model: 'mock-a',
          hasKey: true,
          sendExtraLore: true,
          loreAuthorizedUrl: 'http://127.0.0.1:18081/v1',
          targetHost: '127.0.0.1:18081',
          loreCount: 2,
          history: [{ role: 'user', content: 'old-turn-a' }],
        }),
        saveConfig: async (cfg) => {
          window.__SAVED_CALLS__.push(cfg)
          const urlChanged = cfg.baseUrl !== 'http://127.0.0.1:18081/v1'
          const allowLore = cfg.sendExtraLore && cfg.loreAuthorizedForUrl === cfg.baseUrl
          return {
            ok: true,
            baseUrl: cfg.baseUrl,
            model: cfg.model,
            hasKey: !!(cfg.apiKey || (!urlChanged && cfg.keepKey)),
            sendExtraLore: allowLore,
            loreAuthorizedUrl: allowLore ? cfg.baseUrl : '',
            urlChanged,
            targetHost: new URL(cfg.baseUrl).host,
            loreCount: 2,
          }
        },
        sendMessage: async () => ({ ok: true, reply: 'ok' }),
        clearHistory: async () => true,
        openLoreDir: async () => true,
        hide: () => {},
        onUpdate: () => {},
      }
    })
    await page.goto(pathToFileURL(htmlPath).href)
    await page.click('#cfgBtn')
    await page.waitForSelector('#cfgBox:not([hidden])')

    // Verify initial state on Server A
    assert.equal(await page.isChecked('#sendLore'), true)
    assert((await page.textContent('#recipientNote')).includes('127.0.0.1:18081'))

    // Type an unsaved API key in #apiKey, then click DeepSeek preset chip
    await page.fill('#apiKey', 'UNSAVED_KEY_A')
    await page.click('[data-preset="deepseek"]')
    assert.equal(await page.inputValue('#apiKey'), '', 'Preset switch must immediately clear unsaved #apiKey')
    assert.equal(await page.isChecked('#sendLore'), false, 'Preset switch must immediately uncheck #sendLore')
    assert((await page.textContent('#recipientNote')).includes('api.deepseek.com'), 'Recipient note must show new preset host')

    // Re-check lore & type unsaved key, then manually edit #baseUrl to Server B
    await page.check('#sendLore')
    await page.fill('#apiKey', 'UNSAVED_KEY_DS')
    await page.fill('#baseUrl', 'http://127.0.0.1:18082/v1')
    assert.equal(await page.inputValue('#apiKey'), '', 'Manual URL edit must immediately clear unsaved #apiKey')
    assert.equal(await page.isChecked('#sendLore'), false, 'Manual URL edit must immediately uncheck #sendLore')
    assert((await page.textContent('#recipientNote')).includes('127.0.0.1:18082'), 'Recipient note must show manual new host')

    // Save Server B without re-checking #sendLore -> must send sendExtraLore=false, apiKey=''
    await page.click('#saveCfg')
    const calls1 = await page.evaluate(() => window.__SAVED_CALLS__)
    assert.equal(calls1.length, 1)
    assert.equal(calls1[0].apiKey, '')
    assert.equal(calls1[0].sendExtraLore, false)
    assert.equal(calls1[0].loreAuthorizedForUrl, '')

    // Re-open settings, type new key & explicitly re-check #sendLore for Server B -> save succeeds with auth!
    await page.click('#cfgBtn')
    await page.fill('#apiKey', 'FAKE_KEY_B_NEW')
    await page.check('#sendLore')
    await page.click('#saveCfg')
    const calls2 = await page.evaluate(() => window.__SAVED_CALLS__)
    assert.equal(calls2.length, 2)
    assert.equal(calls2[1].apiKey, 'FAKE_KEY_B_NEW')
    assert.equal(calls2[1].sendExtraLore, true)
    assert.equal(calls2[1].loreAuthorizedForUrl, 'http://127.0.0.1:18082/v1')
    console.log('AI PRIVACY CHAT UI DOM PASS (preset switch + manual URL edit + explicit re-auth)')
  } finally {
    await browser.close()
  }
}

await runDualLoopbackCheck()
const browserExe =
  process.argv[2] ||
  [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ].find((p) => existsSync(p))
assert(browserExe, 'Chromium/Edge executable required for chat UI DOM test')
await runChatUiDomCheck(browserExe)
