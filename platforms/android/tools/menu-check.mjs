// Use the extracted APK assets directory and an installed Chromium-compatible browser.
// Tests run entirely from local files. They do not grant permissions or access GitHub.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'

const [assets, executablePath] = process.argv.slice(2)
assert(assets && executablePath, 'node menu-check.mjs <extracted-assets> <browser-executable>')
const html = resolve(assets, 'android.html')
assert(existsSync(html))
const browser = await chromium.launch({ executablePath, args: ['--mute-audio'] })
try {
  const sizes = [[360, 640], [390, 844], [844, 390], [320, 568]]
  for (const [width, height] of sizes) {
    for (const overlay of [0, 1]) {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 1.5,
      })
      page.setDefaultTimeout(8000)
      const issues = []
      page.on('pageerror', (error) => issues.push(error.message))
      await page.route(/^https?:/, (route) => {
        issues.push('Unexpected remote request')
        return route.abort()
      })
      await page.addInitScript(() => {
        window.requests = { updates: 0, moves: 0, acts: 0 }
        window.xiaofan = {
          versionOptions: () => window.requests.updates++,
          setMenuY: () => window.requests.moves++,
        }
        window.addEventListener('click', (e) => {
          if (e.target.closest('[data-act]')) window.requests.acts++
        }, true)
      })
      await page.goto(pathToFileURL(html).href + '?overlay=' + overlay)
      await page.waitForFunction(() => window.review?.().ready)
      const panel = page.locator('#menuPanel')
      const handle = page.locator('#menuHandle')
      for (let times = 0; times < 3; times++) {
        await handle.tap()
        assert(await panel.isVisible(), 'Opening the menu must not tap the row beneath it')
        assert.equal(await page.evaluate(() => window.requests.acts), 0)
        if (times === 0) await page.tap('#menuClose')
        if (times === 1) await page.touchscreen.tap(4, 8)
      }
      await page.tap('[data-category="settings"]')
      assert.equal(await page.locator('#versions').count(), 1 - overlay)
      if (!overlay) await page.tap('#versions')
      assert.equal(await page.evaluate(() => window.requests.updates), 1 - overlay)
      const voices = await page.evaluate(() => window.__FAN_APP__.banks)
      assert(!await page.evaluate(() => review().voice.enabled))
      assert.equal(await page.isVisible('#voiceStyle'), voices.length > 1)
      if (voices.length) await page.tap('#voiceToggle')
      assert.equal(await page.evaluate(() => review().voice.enabled), voices.length > 0)
      await page.tap('[data-category="action"]')
      const actions = await page.locator('[data-page="action"] [data-act]').evaluateAll(
        (items) => items.slice(0, 4).map((b) => b.dataset.act),
      )
      assert.deepEqual(actions, ['peek', 'pointerHug', 'stretch', 'powerHug'])
      await page.tap('[data-act="pointerHug"]')
      await page.waitForFunction(() => review().active === 'pointerHug')
      assert(!await panel.isVisible())
      assert.equal(await page.evaluate(() => window.requests.acts), 1)
      const box = await handle.boundingBox()
      const x = box.x + 14, y = box.y + 34
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y + 68, { steps: 5 })
      await page.mouse.up()
      assert(!await panel.isVisible(), 'A drag must not toggle the menu')
      assert.equal(await page.evaluate(() => window.requests.moves), 1)
      await handle.tap()
      assert(await panel.isVisible(), 'Tap after a drag must open the menu')
      await page.tap('#menuClose')
      await handle.press('Enter')
      assert(await panel.isVisible(), 'Keyboard activation must work')
      assert.equal(await page.evaluate(() => window.requests.acts), 1)
      assert.deepEqual(issues, [])
      await page.close()
      console.log('Menu PASS', width, height, overlay ? 'overlay' : 'in app')
    }
  }
} finally {
  await browser.close()
}
