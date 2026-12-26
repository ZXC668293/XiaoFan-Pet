import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { EventEmitter } from 'node:events'
import { selectRelease, latest, download, unpack, updateMenu } from '../desktop/roam/update.mjs'
import yazl from 'yazl'
const digest = (b) => 'sha256:' + createHash('sha256').update(b).digest('hex')
const body = Buffer.from('fixture'),
  v = '0.2.10',
  name = 'XiaoFan-' + v + '-Win64.zip'
const a = {
  name,
  state: 'uploaded',
  size: body.length,
  digest: digest(body),
  browser_download_url: 'https://github.com/ZXC668293/XiaoFan-Pet/releases/download/v' + v + '/' + name,
}
const r = { tag_name: 'v' + v, assets: [a], prerelease: false, draft: false }
const pick = (release = r, current = '0.2.9') => selectRelease([release], current, 'Win64.zip')
assert.equal(pick().v, 'v0.2.10')
assert.equal(pick(r, v), null)
assert.equal(pick(r, '1.0.0'), null)
for (const edit of [{ draft: true }, { prerelease: true }, { tag_name: 'v0.3.0-beta' }, { assets: [] }])
  assert.equal(pick({ ...r, ...edit }), null)
for (const edit of [
  { size: 0 },
  { size: 1e10 },
  { browser_download_url: 'https://example.org' },
  { digest: null },
])
  assert.throws(() => pick({ ...r, assets: [{ ...a, ...edit }] }))
assert.deepEqual(await latest('0.2.9', 'Win64.zip', async () => new Response(JSON.stringify([r]))), pick())
const temp = await mkdtemp(join(tmpdir(), 'xf-update-'))
try {
  const get = (b, item = pick()) => download(item, temp, async () => new Response(b))
  for (const b of ['f', 'fixturE', 'fixture+']) await assert.rejects(get(b))
  await assert.rejects(download(pick(), temp, async () => Response.redirect('https://example.org/')))
  const files = await get(body)
  assert.deepEqual(await readFile(files.path), body)
  if (process.platform === 'win32') {
    for (const bad of [false, true]) {
      const zip = new yazl.ZipFile()
      const add = (path, data) => zip.addBuffer(Buffer.from(data), '小梵桌宠/' + path)
      add(
        'resources/app/package.json',
        JSON.stringify({ name: 'xiaofan-nocturne', version: v, main: 'main.cjs' }),
      )
      add('小梵桌宠.exe', 'fixture-only')
      add('resources/app/main.cjs', 'fixture')
      if (bad) add('aux.txt', 'reject')
      zip.end()
      const b = Buffer.from(await new Response(zip.outputStream).arrayBuffer())
      const item = { ...pick(), digest: digest(b), size: b.length }
      const f = await get(b, item)
      if (bad) await assert.rejects(unpack(f, item))
      else {
        assert.equal(await readFile(await unpack(f, item), 'utf8'), 'fixture-only')
        await checkMenu(temp, b)
      }
    }
  }
  await checkLinux(temp, 'x86_64.AppImage')
  await checkLinux(temp, 'amd64.deb')
  console.log('PASS stable versions, digest, length, host, redirect, download and platform staging')
} finally {
  await rm(temp, { recursive: true, force: true })
}

// The update UI uses a stub for GitHub and Electron. No real process is launched.
async function checkMenu(root, fixture) {
  const saved = globalThis.fetch
  const prefsFile = join(root, 'preferences.json')
  await writeFile(prefsFile, '{"voiceVolume":35}')
  const settings = { auto: false, last: 0 }
  const requests = []
  const answers = []
  const messages = []
  const events = []
  let done
  const app = new EventEmitter()
  app.getVersion = () => '0.2.9'
  app.getPath = () => root
  app.relaunch = ({ execPath }) => events.push(execPath)
  app.quit = () => events.push('quit')
  const expected = { ...a, size: fixture.length, digest: digest(fixture) }
  const menu = updateMenu({
    app,
    settings,
    prefsFile,
    shell: { showItemInFolder: (file) => events.push('folder:' + file) },
    dialog: {
      async showMessageBox(options) {
        messages.push(options.message)
        return { response: answers.shift() }
      },
    },
    remember() {},
    refresh: () => done(),
  })
  globalThis.fetch = async (url) => {
    requests.push(url)
    if (url.startsWith('https://api.github.com/'))
      return new Response(JSON.stringify([{ ...r, assets: [expected] }]))
    assert.equal(url, expected.browser_download_url)
    return new Response(fixture)
  }
  const check = async (auto, ...choices) => {
    answers.push(...choices)
    const finished = new Promise((resolve) => (done = resolve))
    if (auto) menu()[1].click({ checked: true })
    else menu()[0].click()
    // No parallel checks while a request is in progress.
    assert.equal(menu()[0].enabled, false)
    menu()[0].click()
    await finished
    assert.equal(menu()[0].enabled, true)
    assert.equal(answers.length, 0)
  }
  try {
    assert.equal(menu()[1].checked, false)
    assert.equal(requests.length, 0)
    await check(true, 1)
    assert(settings.auto && settings.last > 0)
    assert.equal(requests.length, 1)
    menu()[1].click({ checked: false })
    menu()[1].click({ checked: true })
    assert.equal(menu()[0].enabled, true)
    assert.equal(requests.length, 1)
    await check(false, 0, 2)
    assert.equal(requests.length, 3)
    assert.deepEqual(events, [])
    await check(false, 0, 1)
    assert.equal(requests.length, 5)
    assert.equal(events.length, 1)
    assert(events[0].startsWith('folder:'))
    await check(false, 0, 0)
    assert.equal(requests.length, 7)
    assert.equal(events.length, 3)
    assert.equal(events[2], 'quit')
    assert.equal(await readFile(events[1], 'utf8'), 'fixture-only')
    const config = await readFile(join(dirname(dirname(events[1])), 'preferences.backup.json'), 'utf8')
    assert.equal(config, await readFile(prefsFile, 'utf8'))
    assert.equal(messages.length, 7)
    assert(!messages.includes('本次未更新'))
    console.log('PASS opt-in, daily interval, cancel, backup, staged Windows switching (mock relaunch)')
  } finally {
    app.emit('before-quit')
    globalThis.fetch = saved
  }
}

// Exercise both Linux package types on any build host. Neither may install or launch files.
async function checkLinux(temp, suffix) {
  const filename = 'XiaoFan-' + v + '-' + suffix
  const url = a.browser_download_url.replace(name, filename)
  const linuxAsset = { ...a, name: filename, browser_download_url: url }
  const release = { ...r, assets: [a, linuxAsset] }
  assert.equal(selectRelease([r], '0.2.9', suffix), null)
  assert.equal(selectRelease([release], v, suffix), null)
  assert.equal(selectRelease([{ ...release, prerelease: true }], '0.2.9', suffix), null)
  const previousFetch = globalThis.fetch
  const app = new EventEmitter()
  app.getVersion = () => '0.2.9'
  app.getPath = () => temp
  const requests = [],
    shown = [],
    prompts = []
  const { promise, resolve } = Promise.withResolvers()
  const menu = updateMenu(
    {
      app,
      shell: { showItemInFolder: (path) => shown.push(path) },
      dialog: {
        async showMessageBox({ detail }) {
          prompts.push(detail)
          return { response: 0 }
        },
      },
      settings: { auto: false, last: 0 },
      remember() {},
      refresh: resolve,
    },
    { platform: 'linux', appImage: suffix.endsWith('.AppImage') ? '/test/pet.AppImage' : '' },
  )
  try {
    globalThis.fetch = async (where) => {
      requests.push(where)
      return new Response(requests.length === 1 ? JSON.stringify([release]) : body)
    }
    assert.equal(menu()[1].checked, false)
    assert.equal(requests.length, 0)
    menu()[0].click()
    await promise
    assert.equal(prompts.length, 1)
    assert(prompts[0].includes(filename))
    assert.equal(requests.length, 2)
    assert.equal(requests[1], url)
    assert.equal(shown.length, 1)
    assert.equal(shown[0], join(dirname(shown[0]), filename))
    assert.deepEqual(await readFile(shown[0]), body)
    console.log('PASS Linux update selection and manual install', suffix)
  } finally {
    app.emit('before-quit')
    globalThis.fetch = previousFetch
  }
}
