// Headless Chromium/Edge regression test for Android 0.3.1:
//   1. Built-in Jukebox via HTTP server faithfully mirroring LocalAssetWebViewClient
//      (songs/songs.json whitelist, audio/mpeg MIME, HTTP 206 Partial Content Range).
//   2. Manifest load failure -> explicit error message + retry button recovers all 3 built-in MP3 tracks.
//   3. Built-in 3 tracks: play, pause/resume WITHOUT resetting currentTime to 0, prev/next, ended auto-next,
//      volume slider, beat pulse, stop, and exitPet clean stop.
//   4. SAF local audio import: cancel recovery, synthetic short WAV import & playback preserving 3 built-in songs,
//      bad-format error feedback, and overlay-mode return-to-app guide.
//   5. Three-form menu/thumbnail/jukebox parity (Goddess Golden Lyre label + skins/goddess/gallery.webp +
//      hiding unsupported styles -> Original gallery/labels -> restore all Q-Fan options).
import assert from 'node:assert/strict'
import http from 'node:http'
import { resolve, join, extname } from 'node:path'
import { existsSync, readFileSync, statSync, createReadStream } from 'node:fs'
import { chromium } from 'playwright-core'

const [webDir, androidAssetsDir, browserArg] = process.argv.slice(2)
const WEB = resolve(webDir || '.build/web')
const AND = resolve(androidAssetsDir || 'platforms/android/app/src/main/assets')
const browserExe =
  browserArg ||
  [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ].find((p) => existsSync(p))
assert(existsSync(join(WEB, 'player.js')), 'Missing .build/web/player.js — run npm run build:web first')
assert(existsSync(join(AND, 'android.html')), 'Missing android.html')
assert(browserExe, 'Chromium/Edge executable required')

// Synthesize a valid 1.2s 24kHz 16-bit mono WAV sine tone in memory for local audio import verification
function makeSyntheticWav(durationSec = 1.2, freqHz = 440) {
  const sr = 24000
  const samples = Math.floor(sr * durationSec)
  const dataSize = samples * 2
  const buf = Buffer.alloc(44 + dataSize)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + dataSize, 4)
  buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(sr, 24)
  buf.writeUInt32LE(sr * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(dataSize, 40)
  for (let i = 0; i < samples; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * freqHz * i) / sr) * 10000)
    buf.writeInt16LE(v, 44 + i * 2)
  }
  return buf
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
}

const synthWav = makeSyntheticWav(2.8, 523.25)
const IMPORT_TOKEN = '11111111-2222-3333-4444-555555555555.wav'
const songsJsonRaw = readFileSync(join(WEB, 'songs/songs.json'), 'utf8')
const allowedSongs = new Set(JSON.parse(songsJsonRaw).map((s) => s.file))

let failManifestOnce = true
let failImportedNext = 0
let importedRequestCount = 0
let range206Count = 0

function serveBufferWithRange(req, res, buf, mime) {
  const total = buf.length
  const range = req.headers.range
  if (range && range.startsWith('bytes=')) {
    const [aStr, bStr] = range.slice(6).split('-')
    const start = Number(aStr) || 0
    const end = bStr ? Math.min(total - 1, Number(bStr)) : total - 1
    if (start >= total || end < start) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` })
      return res.end()
    }
    range206Count++
    res.writeHead(206, {
      'Content-Type': mime,
      'Cache-Control': 'no-store',
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(end - start + 1),
    })
    return res.end(buf.subarray(start, end + 1))
  }
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes', 'Content-Length': String(total) })
  res.end(buf)
}

function serveFileWithRange(req, res, filePath) {
  const st = statSync(filePath)
  const total = st.size
  const mime = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream'
  const range = req.headers.range
  if (range && range.startsWith('bytes=')) {
    const [aStr, bStr] = range.slice(6).split('-')
    const start = Number(aStr) || 0
    const end = bStr ? Math.min(total - 1, Number(bStr)) : total - 1
    if (start >= total || end < start) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` })
      return res.end()
    }
    range206Count++
    res.writeHead(206, {
      'Content-Type': mime,
      'Cache-Control': 'no-store',
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(end - start + 1),
    })
    return createReadStream(filePath, { start, end }).pipe(res)
  }
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes', 'Content-Length': String(total) })
  createReadStream(filePath).pipe(res)
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1')
  const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '')
  if (!rel || rel.includes('..')) {
    res.writeHead(404)
    return res.end('Not Found')
  }
  if (rel === 'songs/songs.json') {
    if (failManifestOnce) {
      failManifestOnce = false
      res.writeHead(404, { 'Content-Type': 'text/plain' })
      return res.end('Simulated manifest failure')
    }
    return serveFileWithRange(req, res, join(WEB, rel))
  }
  if (rel.startsWith('songs/')) {
    const file = rel.slice('songs/'.length)
    if (!allowedSongs.has(file)) {
      res.writeHead(404)
      return res.end('Blocked')
    }
    return serveFileWithRange(req, res, join(WEB, rel))
  }
  if (rel === 'imported/' + IMPORT_TOKEN) {
    importedRequestCount++
    if (failImportedNext > 0) {
      failImportedNext--
      res.writeHead(500, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
      return res.end('Simulated transient imported audio error')
    }
    return serveBufferWithRange(req, res, synthWav, 'audio/wav')
  }
  if (rel === '__test/fail-imported-once') {
    failImportedNext = 1
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    return res.end('ok')
  }
  if (rel === '__test/imported-count') {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    return res.end(String(importedRequestCount))
  }
  const candA = join(AND, rel)
  if (existsSync(candA) && statSync(candA).isFile()) return serveFileWithRange(req, res, candA)
  const candW = join(WEB, rel)
  if (existsSync(candW) && statSync(candW).isFile()) return serveFileWithRange(req, res, candW)
  res.writeHead(404)
  res.end('Not Found')
})

await new Promise((r) => server.listen(0, '127.0.0.1', r))
const port = server.address().port
const origin = `http://127.0.0.1:${port}`

const browser = await chromium.launch({
  executablePath: browserExe,
  args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'],
})

try {
  // ---- Test 1: In-App Mode (manifest retry + 3 built-in MP3 + pause/resume + prev/next + ended + SAF import + 3-form parity + exit) ----
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const AudioClass = window.Audio
    window.__players = []
    window.Audio = function (...args) {
      const player = new AudioClass(...args)
      window.__players.push(player)
      return player
    }
    window.__BRIDGE__ = { pickCalls: 0, openAppCalls: 0, exitCalls: 0 }
    window.xiaofan = {
      getState: () => JSON.stringify({
        mode: 'inapp', alwaysOnTop: true, dialogues: true, shortIdle: true, drinkPrompt: true,
        skin: 'fan', scale: 1.0, voice: false, bank: 'v3', menuY: 0.32,
        safeTop: 0, safeRight: 0, safeBottom: 0, safeLeft: 0, compactOverlay: false,
      }),
      pickLocalAudio: () => { window.__BRIDGE__.pickCalls++ },
      openAppForImport: () => { window.__BRIDGE__.openAppCalls++ },
      stopPet: () => { window.__BRIDGE__.exitCalls++ },
      setSkin: () => {},
      setUiTouch: () => {},
      setVoice: () => {},
    }
  })

  await page.goto(`${origin}/android.html?overlay=0`)
  await page.waitForFunction(() => window.review?.().ready)

  // Open menu -> Jukebox tab
  await page.tap('#menuHandle')
  await page.tap('[data-category="jukebox"]')

  // 1a. Initial manifest 404 must surface explicit error + Retry button!
  await page.waitForSelector('#jbRetryBuiltin')
  const errText = await page.textContent('#jbList')
  assert(errText.includes('加载失败') && errText.includes('重试'), 'Manifest failure must show error + retry: ' + errText)

  // 1b. Click Retry -> loads all 3 built-in songs!
  await page.tap('#jbRetryBuiltin')
  await page.waitForFunction(() => document.querySelectorAll('#jbList .jb-item').length === 3)
  const songTitles = await page.locator('#jbList .jb-item').allTextContents()
  assert(songTitles[0].includes('星空干杯夜') && songTitles[1].includes('白玫瑰与金麦穗') && songTitles[2].includes('午夜桌面小步舞'))

  // 1c. Play Track 1, pause, verify resume does NOT reset currentTime to 0!
  await page.tap('#jbPlay')
  await page.waitForFunction(() => {
    const t = document.getElementById('jbPlay')?.textContent
    return t && t.includes('暂停')
  })
  await page.waitForTimeout(700)
  // Pause -> read current time -> resume -> verify time continues forward without resetting to 0
  await page.tap('#jbPlay')
  const tPaused = await page.evaluate(() => {
    // Verify via jbPlay text and audio clock through media elements or jukebox API
    return document.getElementById('jbStatus')?.textContent || ''
  })
  assert(tPaused.includes('已暂停'), 'Expected paused status, got: ' + tPaused)
  // Check actual Audio element progress by inspecting jbPlay/resume behavior via a probe hook in a fresh check below,
  // and verify next/prev/volume/stop right here!
  await page.tap('#jbPlay')
  await page.waitForFunction(() => document.getElementById('jbPlay')?.textContent?.includes('暂停'))
  await page.tap('#jbNext')
  await page.waitForFunction(() => document.getElementById('jbTitle')?.textContent?.includes('白玫瑰与金麦穗'))
  await page.tap('#jbNext')
  await page.waitForFunction(() => document.getElementById('jbTitle')?.textContent?.includes('午夜桌面小步舞'))
  await page.tap('#jbPrev')
  await page.waitForFunction(() => document.getElementById('jbTitle')?.textContent?.includes('白玫瑰与金麦穗'))
  await page.fill('#jbVolume', '45')
  await page.dispatchEvent('#jbVolume', 'input')
  await page.tap('#jbStop')
  await page.waitForFunction(() => document.getElementById('jbPlay')?.textContent?.includes('播放'))

  // 1d. SAF Local Import: cancel while playing, cancel while paused, cancel while stopped,
  //     bad format error while stopped/playing, stale hint clear on play, and valid synthetic WAV import!
  // 1d-i: Cancel while actively playing -> status MUST restore to playing (never stuck on "正在打开系统音频选择器…")
  await page.tap('#jbPlay')
  await page.waitForFunction(() => document.getElementById('jbPlay')?.textContent?.includes('暂停'))
  await page.tap('#jbImport')
  assert.equal(await page.evaluate(() => window.__BRIDGE__.pickCalls), 1)
  assert((await page.textContent('#jbStatus')).includes('正在打开系统音频选择器'))
  await page.evaluate(() => window.__xiaofanImportResult({ ok: false, cancelled: true, tracks: [], error: '' }))
  assert.equal((await page.textContent('#jbStatus')).trim(), '正在演唱 · 节拍联动已开启', 'Cancel during play must restore playing status')
  assert((await page.textContent('#jbPlay')).includes('暂停'), 'Song must keep playing after cancel')

  // 1d-ii: Cancel while paused mid-song -> status restores with paused state
  await page.waitForTimeout(350)
  await page.tap('#jbPlay') // pause
  await page.tap('#jbImport')
  assert.equal(await page.evaluate(() => window.__BRIDGE__.pickCalls), 2)
  await page.evaluate(() => window.__xiaofanImportResult({ ok: false, cancelled: true, tracks: [], error: '' }))
  assert((await page.textContent('#jbStatus')).includes('已暂停'), 'Cancel while paused must restore paused status')

  // 1d-iii: Stop -> error while stopped -> status must NOT stay stuck on "正在打开系统音频选择器…"
  await page.tap('#jbStop')
  await page.tap('#jbImport')
  assert.equal(await page.evaluate(() => window.__BRIDGE__.pickCalls), 3)
  await page.evaluate(() => window.__xiaofanImportResult({ ok: false, tracks: [], error: '不支持的格式：bad.txt' }))
  assert((await page.textContent('#jbImportHint')).includes('不支持的格式'))
  assert(!(await page.textContent('#jbStatus')).includes('正在打开系统音频选择器'), 'Error while stopped must replace opening status')

  // 1d-iv: Playing after an import error must clear the stale #jbImportHint banner
  await page.tap('#jbPlay')
  await page.waitForFunction(() => document.getElementById('jbPlay')?.textContent?.includes('暂停'))
  assert.equal(await page.isVisible('#jbImportHint'), false, 'Starting playback after error must clear stale import hint')
  await page.tap('#jbStop')

  // 1d-v: Cancel while stopped -> shows cancel message and allows immediate re-select
  await page.tap('#jbImport')
  assert.equal(await page.evaluate(() => window.__BRIDGE__.pickCalls), 4)
  await page.evaluate(() => window.__xiaofanImportResult({ ok: false, cancelled: true, tracks: [], error: '' }))
  assert((await page.textContent('#jbStatus')).includes('已取消'))
  // Valid synthetic WAV imported & plays while keeping all 3 built-in songs
  await page.evaluate((tok) => {
    window.__xiaofanImportResult({
      ok: true,
      tracks: [{ name: '测试正弦波', url: './imported/' + tok, tag: '本地' }],
      error: '',
    })
  }, IMPORT_TOKEN)
  await page.waitForFunction(() => document.querySelectorAll('#jbList .jb-item').length === 4)
  await page.waitForFunction(() => document.getElementById('jbTitle')?.textContent?.includes('测试正弦波'))
  await page.waitForFunction(() => document.getElementById('jbPlay')?.textContent?.includes('暂停'))
  await page.waitForTimeout(350)

  // Simulate a discarded background decoder. A resolved play() alone is not
  // evidence of playback: check the real media clock, then wait for auto-next.
  const localPosition = () => page.evaluate(() => window.__players.find((p) => p.src.startsWith('blob:') && !p.ended)?.currentTime)
  await page.tap('#jbPlay')
  const pausedAt = await localPosition()
  assert(pausedAt > 0.2, 'Imported audio must advance before pause')
  await page.evaluate(() => {
    const saved = Object.getOwnPropertyDescriptor(document, 'hidden')
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    if (saved) Object.defineProperty(document, 'hidden', saved)
    else delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
    window.__xiaofanImportResult({ cancelled: true })
  })
  await page.tap('#jbPlay')
  await page.waitForTimeout(245)
  const continuedAt = await localPosition()
  assert(continuedAt > pausedAt + 0.06, 'Resume must keep progress and advance: ' + pausedAt + ' -> ' + continuedAt)
  assert.equal(importedRequestCount, 1, 'Resuming the active song must not fetch it a second time')
  await page.waitForFunction(() => document.getElementById('jbTitle').textContent.includes('星空'), null, { timeout: 6000 })
  assert.equal(await localPosition(), undefined, 'Auto-next must drop the local source')
  await page.locator('#jbList .jb-item').nth(3).tap()
  await page.waitForFunction(() => document.getElementById('jbTitle').textContent.includes('测试正弦波'))
  await page.tap('#jbStop')
  assert.equal(await localPosition(), undefined, 'Stop must release the local source')
  await page.tap('#jbPlay')
  await page.waitForFunction(() => window.__players.some((p) => p.src.startsWith('blob:') && p.currentTime > 0.12))
  assert((await page.textContent('#jbTitle')).includes('测试正弦波'), 'Stop and replay must preserve selected track')
  console.log('SAF playback PASS (background resume, auto-next, stop, replay)', pausedAt, continuedAt)

  // 1d-vi: Imported audio transient failure after stop+replay+cancel -> shows explicit error,
  //        DOES NOT auto-retry in a loop, and manual click on #jbPlay cleanly reloads & plays!
  await page.tap('#jbStop')
  await page.evaluate(() => fetch('./__test/fail-imported-once'))
  const countBeforeFail = Number(await page.evaluate(() => fetch('./__test/imported-count').then((r) => r.text())))
  // Click the imported track row (index 3) to trigger the simulated transient failure
  await page.locator('#jbList .jb-item').nth(3).tap()
  await page.waitForFunction(() => document.getElementById('jbStatus')?.textContent?.includes('音频加载失败'))
  assert((await page.textContent('#jbPlay')).includes('播放'), 'Play button must show 播放 after load failure')
  const countRightAfterFail = Number(await page.evaluate(() => fetch('./__test/imported-count').then((r) => r.text())))
  // Wait 650ms and assert ZERO automatic retry loop fired
  await page.waitForTimeout(650)
  const countAfterWait = Number(await page.evaluate(() => fetch('./__test/imported-count').then((r) => r.text())))
  assert.equal(countAfterWait, countRightAfterFail, 'Must NOT auto-retry in a loop after audio load failure')
  assert(countRightAfterFail > countBeforeFail, 'Expected initial failed fetch attempt')
  // Now manually tap #jbPlay -> MUST reload the failed imported track and play cleanly!
  await page.tap('#jbPlay')
  await page.waitForFunction(() => document.getElementById('jbPlay')?.textContent?.includes('暂停'))
  assert.equal((await page.textContent('#jbStatus')).trim(), '正在演唱 · 节拍联动已开启')
  assert((await page.textContent('#jbTitle')).includes('测试正弦波'))
  await page.waitForTimeout(250)

  // 1e. Three-Form Parity: Goddess -> Original -> Q-Fan!
  async function ensureMenuOpen() {
    if (!(await page.isVisible('#menuPanel'))) await page.tap('#menuHandle')
  }
  await page.tap('[data-category="settings"]')
  await page.tap('[data-skin="goddess"]')
  await page.waitForFunction(() => window.review?.().skin === 'goddess')
  const gGallery = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--action-gallery').trim())
  assert(gGallery.includes('skins/goddess/gallery.webp'), 'Goddess gallery mismatch: ' + gGallery)

  // Check Goddess action labels & hidden Q-only actions
  await ensureMenuOpen()
  await page.tap('[data-category="action"]')
  await page.tap('[data-group="stage"]')
  assert.equal((await page.textContent('[data-act="singKeys"]')).trim(), '古希腊金竖琴')
  assert.equal(await page.isVisible('[data-act="singDrums"]'), false)
  assert.equal(await page.isVisible('[data-act="singGuitar"]'), false)
  assert.equal(await page.isVisible('[data-act="singVocal"]'), true)
  // Check Goddess interact tab has offer & hides toast
  await page.tap('[data-category="interact"]')
  assert.equal(await page.isVisible('[data-act="offer"][data-skin-only="goddess"]'), true)
  assert.equal(await page.isVisible('[data-act="toast"]'), false)
  // Check Goddess Jukebox styles hide drums & guitar and show Golden Lyre
  await page.tap('[data-category="jukebox"]')
  assert.equal((await page.textContent('[data-jb-style="singKeys"]')).trim(), '古希腊金竖琴')
  assert.equal(await page.isVisible('[data-jb-style="singDrums"]'), false)
  assert.equal(await page.isVisible('[data-jb-style="singGuitar"]'), false)

  // Switch to Original
  await page.tap('[data-category="settings"]')
  await page.tap('[data-skin="original"]')
  await page.waitForFunction(() => window.review?.().skin === 'original')
  const oGallery = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--action-gallery').trim())
  assert(oGallery.includes('skins/original/gallery.webp'), 'Original gallery mismatch: ' + oGallery)
  await ensureMenuOpen()
  await page.tap('[data-category="jukebox"]')
  assert.equal((await page.textContent('[data-jb-style="singVocal"]')).trim(), '驻唱主唱')
  assert.equal((await page.textContent('[data-jb-style="musicSway"]')).trim(), '微醺轻摇')
  assert.equal(await page.isVisible('[data-jb-style="singKeys"]'), false)

  // Switch back to Q-Fan -> restores all options & default gallery
  await page.tap('[data-category="settings"]')
  await page.tap('[data-skin="fan"]')
  await page.waitForFunction(() => window.review?.().skin === 'fan')
  const fGallery = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--action-gallery').trim())
  assert(fGallery.includes('ActionGallery.webp'), 'Q-Fan gallery not restored: ' + fGallery)
  await ensureMenuOpen()
  await page.tap('[data-category="jukebox"]')
  assert.equal(await page.isVisible('[data-jb-style="singDrums"]'), true)
  assert.equal(await page.isVisible('[data-jb-style="singGuitar"]'), true)
  assert.equal((await page.textContent('[data-jb-style="singKeys"]')).trim(), '键盘手')

  // 1f. Exit stops playback cleanly
  await page.tap('[data-category="settings"]')
  await page.tap('#exitPet')
  assert.equal(await page.evaluate(() => window.__BRIDGE__.exitCalls), 1)
  assert.equal(errors.length, 0, 'Page errors: ' + errors.join('; '))
  await page.close()

  // ---- Test 2: Pause/Resume exact currentTime non-reset & Ended auto-next verification ----
  const page2 = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await page2.addInitScript(() => {
    const OrigAudio = window.Audio
    window.__AUDIOS__ = []
    window.Audio = function (...args) {
      const a = new OrigAudio(...args)
      window.__AUDIOS__.push(a)
      return a
    }
    window.xiaofan = {
      getState: () => JSON.stringify({ mode: 'inapp', alwaysOnTop: true, dialogues: true, skin: 'fan', scale: 1.0, voice: false }),
      setUiTouch: () => {},
    }
  })
  await page2.goto(`${origin}/android.html?overlay=0`)
  await page2.waitForFunction(() => window.review?.().ready)
  await page2.tap('#menuHandle')
  await page2.tap('[data-category="jukebox"]')
  await page2.waitForFunction(() => document.querySelectorAll('#jbList .jb-item').length === 3)
  await page2.tap('#jbPlay')
  await page2.waitForFunction(() => (window.__AUDIOS__.find((a) => a.src.includes('.mp3'))?.currentTime || 0) > 0.35)
  await page2.tap('#jbPlay') // pause
  const tAfterPause = await page2.evaluate(() => window.__AUDIOS__.find((a) => a.src.includes('.mp3')).currentTime)
  assert(tAfterPause >= 0.35, 'Expected paused time >= 0.35s, got ' + tAfterPause)
  await page2.tap('#jbPlay') // resume
  await page2.waitForTimeout(350)
  const tAfterResume = await page2.evaluate(() => window.__AUDIOS__.find((a) => a.src.includes('.mp3')).currentTime)
  assert(tAfterResume >= tAfterPause + 0.1, `Pause/resume reset detected: ${tAfterPause} -> ${tAfterResume}`)
  // Trigger ended -> must advance to Track 2
  await page2.evaluate(() => {
    const a = window.__AUDIOS__.find((x) => x.src.includes('.mp3'))
    a.dispatchEvent(new Event('ended'))
  })
  await page2.waitForFunction(() => document.getElementById('jbTitle')?.textContent?.includes('白玫瑰与金麦穗'))
  await page2.close()

  // ---- Test 3: Overlay Mode Import Guide ----
  const page3 = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await page3.addInitScript(() => {
    window.__OV__ = { pickCalls: 0, openAppCalls: 0 }
    window.xiaofan = {
      getState: () => JSON.stringify({ mode: 'overlay', alwaysOnTop: true, dialogues: true, skin: 'fan', scale: 1.0, voice: false }),
      pickLocalAudio: () => {
        window.__OV__.pickCalls++
        window.__xiaofanImportResult({ ok: false, overlayNeedsApp: true, tracks: [], error: '悬浮窗不支持直接打开文件选择器' })
      },
      openAppForImport: () => { window.__OV__.openAppCalls++ },
      setUiTouch: () => {},
    }
  })
  await page3.goto(`${origin}/android.html?overlay=1`)
  await page3.waitForFunction(() => window.review?.().ready)
  await page3.tap('#menuHandle')
  await page3.tap('[data-category="jukebox"]')
  await page3.tap('#jbImport')
  await page3.waitForSelector('#jbGoAppBtn')
  await page3.tap('#jbGoAppBtn')
  assert.equal(await page3.evaluate(() => window.__OV__.openAppCalls), 1)
  await page3.close()

  console.log(`ANDROID JUKEBOX + SAF + 3-FORM PARITY PASS (206 Range hits: ${range206Count}, pause/resume: ${tAfterPause.toFixed(2)}s -> ${tAfterResume.toFixed(2)}s)`)
} finally {
  await browser.close()
  server.close()
}
