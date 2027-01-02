// Run from the repository root with a local Chromium executable.
// Optional third argument points to assets extracted from an APK.
import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

const [, , executablePath, packaged] = process.argv
const web = resolve(packaged || '.build/web')
const shell = resolve(packaged || 'platforms/android/app/src/main/assets')
assert(executablePath && existsSync(executablePath), 'Provide an installed Chromium browser path')
assert(existsSync(join(web, 'player.js')), 'Build the web player first')
const browser = await chromium.launch({ executablePath, args: ['--mute-audio'] })
try {
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [768, 1024]]) {
    for (const overlay of [0, 1, 2]) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true })
      const errors = []
      page.setDefaultTimeout(9000)
      page.on('pageerror', (e) => errors.push(e.message))
      await page.route(/^https?:/, (r) => r.abort())
      if (!packaged) {
        // Mirror the Android package's two inputs on disk without a network service.
        await page.route('file://**/*', (r) => {
          const rel = decodeURIComponent(new URL(r.request().url()).pathname.split('/android/app/src/main/assets/').pop())
          const local = resolve(web, rel)
          if (/^(player\.js|icon\.png|(?:clips|voices|ui|skins|songs)\/[\w./-]+)$/.test(rel) && !rel.includes('..') && existsSync(local)) {
            return r.fulfill({ path: local })
          }
          return r.continue()
        })
      }
      await page.addInitScript((mode) => {
        window.prefs = { mode, isOverlay: mode !== 'inapp', boundedOverlay: mode === 'bounded', scale: 1, dialogues: true }
        window.xiaofan = {
          state: () => JSON.stringify(window.prefs),
          setPetTransparency: (n) => { window.prefs.petTransparency = n },
          setUiTouch(rects, full) { window.windowBounds = { rects: JSON.parse(rects), full } },
        }
      }, overlay === 2 ? 'bounded' : overlay ? 'overlay' : 'inapp')
      await page.goto(pathToFileURL(join(shell, 'android.html')).href + '?overlay=' + Number(!!overlay))
      await page.waitForFunction(() => window.review?.().ready)
      if (overlay === 2) {
        await page.waitForFunction(() => window.windowBounds?.rects.length && !window.windowBounds.full)
        assert.equal(await page.locator('#menuHandle').isVisible(), false)
        await page.evaluate(() => window.__xiaofanOpenTab('interact'))
        assert.equal(await page.evaluate(() => window.windowBounds.full), true)
      } else await page.tap('#menuHandle')
      await page.tap('[data-category="settings"]')
      const slider = page.locator('#petTransparency')
      const state = () => page.evaluate(() => {
        const alpha = (id) => +getComputedStyle(document.querySelector(id)).opacity
        const card = document.querySelector('.pet-fade')
        return [alpha('#fan'), alpha('#fadePreview'), alpha('#menuPanel'), alpha('#menuHandle'),
          document.querySelector('#fadeValue').textContent,
          card.scrollWidth <= card.clientWidth + 1]
      })
      const base = await state()
      assert.deepEqual(base.slice(4), ['0%', true])
      for (const n of [40, 80, 13]) {
        await slider.fill(String(n))
        await slider.dispatchEvent('input')
        assert.deepEqual(await state(), [(100 - n) / 100, (100 - n) / 100, base[2], base[3], n + '%', true])
        assert.equal(await page.evaluate(() => window.prefs.petTransparency), n)
      }
      // Re-enter a different WebView with a saved value. Invalid settings must fall back.
      for (const v of [40, 80, -2, 900, null, '60']) {
        await page.evaluate((value) => {
          window.prefs.petTransparency = value
          window.__xiaofanSync()
        }, v)
        assert.equal((await state())[1], v === 40 ? 0.6 : v === 80 ? 0.2 : 1)
      }
      await slider.fill('65')
      await page.tap('#fadeReset')
      assert.equal(await slider.inputValue(), '0')
      assert.equal(await page.evaluate(() => window.prefs.petTransparency), 0)
      if (overlay === 2) {
        await page.tap('#menuClose')
        await page.waitForFunction(() => !window.windowBounds.full && window.windowBounds.rects.length)
        const r = await page.evaluate(() => window.windowBounds.rects[0])
        assert(r.w > 0 && r.w < width && r.h > 0 && r.h < height, 'Window must contract on close')
        assert.equal((await state())[0], 1, 'Reset must leave the player fully opaque')
      }
      assert.deepEqual(errors, [])
      console.log('PASS transparency', width, height, overlay === 2 ? 'bounded' : overlay ? 'overlay' : 'app')
      await page.close()
    }
  }
} finally {
  await browser.close()
}
