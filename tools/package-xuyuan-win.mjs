// Package the 0.4.9-xuyuan Windows build produced by tools/build-xuyuan.mjs.
// Requires the Electron binary (node node_modules/electron/install.js) and a
// Windows x64 host. The generated ZIP stays in dist/ and is never committed.
import { createRequire } from 'node:module'
import { createWriteStream, readFileSync, mkdirSync, lstatSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { createHash } from 'node:crypto'
import { pipeline } from 'node:stream/promises'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { Resource, Data } from 'resedit'
import { NtExecutable, NtExecutableResource } from 'pe-library'
import yazl from 'yazl'
import { output, files } from './build-xuyuan.mjs'
import runtimeFiles from './windows-runtime.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }

const label = '小梵桌宠'
const artifact = 'XiaoFan-' + pkg.xuyuan.release + '-Win64.zip'
if (process.platform !== 'win32' || process.arch !== 'x64') {
  throw Error('Requires Windows x64')
}
if (output !== '.build/app') throw Error('Requires the 0.4.9-xuyuan desktop build')
const runtime = dirname(createRequire(import.meta.url)('electron'))
const runtimeVersionFile = join(runtime, 'version')
if (!lstatSync(runtimeVersionFile, { throwIfNoEntry: false })?.isFile()) {
  throw Error('Electron runtime missing. Run: node node_modules/electron/install.js')
}
if (readFileSync(runtimeVersionFile, 'utf8').trim() !== pkg.devDependencies.electron) {
  throw Error('Electron version mismatch')
}

const exe = NtExecutable.from(readFileSync(join(runtime, 'electron.exe')), {
  ignoreCert: true,
})
const res = NtExecutableResource.from(exe)
const group = Resource.IconGroupEntry.fromEntries(res.entries)[0]
const im = await loadImage('assets/icon.png')
const sizes = [16, 24, 32, 48, 64, 128, 256]
const icons = sizes.map((n) => {
  const c = createCanvas(n, n)
  c.getContext('2d').drawImage(im, 0, 0, n, n)
  return new Data.RawIconItem(c.toBuffer('image/png'), n, n, 32)
})
Resource.IconGroupEntry.replaceIconsForResource(res.entries, group.id, group.lang, icons)
const vi = Resource.VersionInfo.fromEntries(res.entries)[0]
const [major, minor, patch] = pkg.version.split('.').map(Number)
vi.setFileVersion(major, minor, patch, 0, 1033)
vi.setProductVersion(major, minor, patch, 0, 1033)
vi.setStringValues(
  { lang: 1033, codepage: 1200 },
  {
    ProductName: '小梵桌宠 · 碰杯 0.4.9-xuyuan',
    FileDescription: '小梵桌宠 · 碰杯',
    InternalName: 'xiaofan-nocturne',
    OriginalFilename: label + '.exe',
    CompanyName: '非官方同人项目',
  },
)
vi.outputToResourceEntries(res.entries)
res.outputResource(exe)

if (!lstatSync('dist', { throwIfNoEntry: false })) mkdirSync('dist')
if (!lstatSync('dist').isDirectory()) throw Error('Invalid dist directory')
const dest = 'dist/' + artifact
if (lstatSync(dest, { throwIfNoEntry: false })) throw Error('Output exists, remove it first: ' + dest)

const zip = new yazl.ZipFile()
const pathFor = (f) => label + '/' + f
for (const f of runtimeFiles) {
  if (!/^(locales\/)?[A-Za-z0-9_.-]+$/.test(f) || f.includes('..') || !lstatSync(join(runtime, f)).isFile()) {
    throw Error('Unexpected runtime component: ' + f)
  }
  zip.addFile(join(runtime, f), pathFor(f))
}
zip.addBuffer(Buffer.from(exe.generate()), pathFor(label + '.exe'))
// Keep Electron's MIT notice and Chromium notices separate from GPLv3.
zip.addFile('LICENSE', pathFor('COPYING'))
zip.addFile('COPYRIGHT.md', pathFor('COPYRIGHT.md'))
zip.addFile('docs/使用说明.txt', pathFor('使用说明.txt'))
zip.addFile('docs/API接口说明.txt', pathFor('API接口说明.txt'))
zip.addFile('docs/合并说明.txt', pathFor('合并说明.txt'))
zip.addFile('config/api-config.example.json', pathFor('api-config.example.json'))
for (const f of files) zip.addFile(join(output, f), pathFor('resources/app/' + f))
const done = pipeline(zip.outputStream, createWriteStream(dest, { flags: 'wx' }), { end: true })
zip.end()
await done

const digest = createHash('sha256').update(readFileSync(dest)).digest('hex')
writeFileSync(dest + '.sha256', digest + '  ' + artifact + '\n', { flag: 'wx' })
console.log('Packaged:', dest)
console.log('SHA-256:', digest)
