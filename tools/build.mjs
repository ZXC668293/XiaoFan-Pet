import { build } from 'esbuild'
import { mkdirSync, copyFileSync, writeFileSync, lstatSync, readdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { assets, voiced, voiceSet, voiceDurations } from './verify.mjs'
import masks from '../assets/hit-masks.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }

const web = process.argv.includes('--web')
const plasmoid = process.argv.includes('--plasmoid')
export const release = process.argv.includes('--release')
if (release && (web || plasmoid)) throw Error('Release packaging requires the desktop build')
export const product = release ? '小梵桌宠' : '小梵桌宠 · 开发版'
export const appName = release ? 'xiaofan-nocturne' : pkg.name
export const output = release
  ? '.build/release'
  : web
    ? '.build/web'
    : plasmoid
      ? '.build/plasmoid'
      : '.build/app'
const src = 'desktop/roam/'
function createDirectory(dir) {
  if (dir.includes('/')) createDirectory(dirname(dir).replaceAll('\\', '/'))
  if (!lstatSync(dir, { throwIfNoEntry: false })) mkdirSync(dir)
  if (!lstatSync(dir).isDirectory()) throw Error('Build target is not a directory: ' + dir)
}
createDirectory(output + '/clips/frames')
if (voiced) {
  createDirectory(output + '/voices')
  const wanted = new Set(assets.filter((p) => p.startsWith('assets/voices/')))
  for (const name of readdirSync(output + '/voices')) {
    if (!wanted.has('assets/voices/' + name))
      throw Error('输出目录残留其他音色或文件，请在干净目录重新构建。')
  }
} else if (lstatSync(output + '/voices', { throwIfNoEntry: false }))
  throw Error('检测到旧语音目录，请在干净的构建目录生成静音版。')
export const files = []
function emit(name, bytes, from) {
  const path = output + '/' + name
  createDirectory(dirname(path).replaceAll('\\', '/'))
  const old = lstatSync(path, { throwIfNoEntry: false })
  if (old && (!old.isFile() || old.nlink !== 1)) throw Error('Unsafe build file: ' + path)
  if (from) copyFileSync(from, path)
  else writeFileSync(path, bytes)
  files.push(name)
}
async function bundle(entry, dest, node = false) {
  const result = await build({
    entryPoints: [src + entry],
    bundle: true,
    write: false,
    platform: node ? 'node' : 'browser',
    target: 'es2022',
    format: node ? 'cjs' : 'iife',
    minify: !node,
    external: node ? ['electron'] : [],
    define: {
      __VOICED__: String(voiced),
      __VOICE_SET__: JSON.stringify(voiceSet),
      __VOICE_DURATIONS__: JSON.stringify(voiceDurations),
      __APP_NAME__: JSON.stringify(appName),
      __PRODUCT__: JSON.stringify(product),
      ...(!node ? { __MASKS__: JSON.stringify(masks) } : {}),
    },
  })
  emit(dest, result.outputFiles[0].contents)
}
await bundle('player.mjs', 'player.js')
if (web) {
  emit('index.html', null, src + 'preview.html')
} else if (plasmoid) {
  await bundle('plasmoid-bridge.mjs', 'plasmoid-bridge.js')
  emit('index.html', null, src + 'plasma.html')
} else {
  await bundle('main.mjs', 'main.cjs', true)
  await bundle('invite-window.mjs', 'invite.js')
  await bundle('jukebox.mjs', 'jukebox.js')
  await bundle('chat.mjs', 'chat.js')
  await bundle('menu.mjs', 'menu.js')
  for (const f of [
    'choose.cjs',
    'choose.html',
    'invite.cjs',
    'invite.html',
    'jukebox.html',
    'jukebox-preload.cjs',
    'chat.html',
    'chat-preload.cjs',
    'menu.html',
    'menu-preload.cjs',
    'preload.cjs',
    'pet.html',
    'preview.html',
  ])
    emit(f, null, src + f)
  emit(
    'package.json',
    JSON.stringify({
      name: appName,
      productName: product,
      version: pkg.version,
      main: 'main.cjs',
    }),
  )
}
for (const p of assets) {
  // Include skin metadata JSONs inside assets/skins/, skip top-level hit-masks.json (bundled into player.js)
  if (p === 'assets/hit-masks.json') continue
  emit(p.slice('assets/'.length), null, p)
}
console.log('Built', output, files.length, 'files')
