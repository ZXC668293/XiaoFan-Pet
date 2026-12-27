// Assemble the 0.4.9-xuyuan desktop entry from the runtime source recovered
// from the release. The upstream TypeScript project remains buildable through
// tools/build.mjs; this script builds the AI variant that was actually shipped.
import {
  copyFileSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import pkg from '../package.json' with { type: 'json' }
import { assets } from './verify.mjs'

export const output = '.build/app'
export const appName = 'xiaofan-nocturne'
export const product = '小梵桌宠 · 碰杯'
export const files = []
const source = 'desktop/xuyuan'

// Every runtime file is listed explicitly so stray notes, caches or local data
// can never leak into the assembled application.
const runtimeSourceFiles = [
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
const mediaPattern = /^assets\/(?:icon\.png|clips\/[a-zA-Z0-9_-]+\.webm|clips\/frames\/[a-zA-Z0-9_-]+\.webp|voices\/v3_[a-zA-Z0-9_]+\.wav)$/

function createDirectory(dir) {
  if (!lstatSync(dir, { throwIfNoEntry: false })) mkdirSync(dir, { recursive: true })
  if (!lstatSync(dir).isDirectory()) throw Error('Build target is not a directory: ' + dir)
}

function emit(name, from) {
  const path = join(output, name)
  createDirectory(dirname(path))
  const old = lstatSync(path, { throwIfNoEntry: false })
  if (old && (!old.isFile() || old.nlink !== 1)) throw Error('Unsafe build file: ' + path)
  copyFileSync(from, path)
  files.push(name.replaceAll('\\', '/'))
}

createDirectory('.build')
if (lstatSync(output, { throwIfNoEntry: false })) {
  const stat = lstatSync(output)
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('Unsafe build target: ' + output)
  if (readdirSync(output).length) rmSync(output, { recursive: true, force: true })
}
createDirectory(output)

for (const name of runtimeSourceFiles) {
  const from = join(source, name)
  if (!lstatSync(from, { throwIfNoEntry: false })?.isFile()) throw Error('Missing runtime source: ' + from)
  emit(name, from)
}

const media = assets
  .filter((p) => mediaPattern.test(p))
  .sort((a, b) => a.localeCompare(b))
if (!media.some((p) => p === 'assets/icon.png')) throw Error('Missing application icon')
if (!media.some((p) => p.startsWith('assets/voices/'))) {
  throw Error('The 0.4.9-xuyuan build expects the verified v3 voice pack; see assets/voices/manifest.json')
}
for (const p of media) emit(p.slice('assets/'.length), p)

const appManifest = JSON.stringify(
  {
    name: appName,
    productName: product,
    version: pkg.version,
    main: 'main.cjs',
  },
  null,
  2,
)
writeFileSync(join(output, 'package.json'), appManifest + '\n')
files.push('package.json')

files.sort()
console.log('Built', output, files.length, 'files for', pkg.xuyuan.release)
console.log('Application version:', pkg.version, '· runtime source:', source)
