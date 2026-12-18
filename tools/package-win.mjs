import { createRequire } from 'node:module'
import { createWriteStream, readFileSync, mkdirSync, lstatSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { Resource, Data } from 'resedit'
import { NtExecutable, NtExecutableResource } from 'pe-library'
import yazl from 'yazl'
import { output, files } from './build.mjs'
import { hash } from './verify.mjs'
import runtimeFiles from './windows-runtime.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }
import { writeFileSync } from 'node:fs'

if (process.platform !== 'win32' || process.arch !== 'x64' || output !== '.build/app')
  throw Error('Requires Windows x64 desktop build')
const runtime = dirname(createRequire(import.meta.url)('electron'))
if (readFileSync(join(runtime, 'version'), 'utf8').trim() !== pkg.devDependencies.electron)
  throw Error('Electron version mismatch')
const label = '小梵桌宠-Dev'
const exe = NtExecutable.from(readFileSync(join(runtime, 'electron.exe')), { ignoreCert: true })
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
    ProductName: label,
    FileDescription: '小梵桌宠 · 开发测试版',
    InternalName: pkg.name,
    OriginalFilename: label + '.exe',
    CompanyName: '非官方同人项目',
  },
)
vi.outputToResourceEntries(res.entries)
res.outputResource(exe)
if (!lstatSync('dist', { throwIfNoEntry: false })) mkdirSync('dist')
if (!lstatSync('dist').isDirectory()) throw Error('Invalid dist directory')
const dest = 'dist/XiaoFan-Dev-' + pkg.version + '-Win64-' + Date.now() + '.zip'
const zip = new yazl.ZipFile()
const pathFor = (f) => label + '/' + f
for (const f of runtimeFiles) {
  if (!/^(locales\/)?[A-Za-z0-9_.-]+$/.test(f) || f.includes('..') || !lstatSync(join(runtime, f)).isFile())
    throw Error('Unexpected runtime component')
  zip.addFile(join(runtime, f), pathFor(f))
}
zip.addBuffer(Buffer.from(exe.generate()), pathFor(label + '.exe'))
// Keep Electron's LICENSE and Chromium's notices alongside the project license.
zip.addFile('LICENSE', pathFor('COPYING'))
zip.addFile('COPYRIGHT.md', pathFor('COPYRIGHT.md'))
zip.addBuffer(
  Buffer.from(
    '开发测试版，无签名。请全部解压后启动 ' +
      label +
      '.exe，右键托盘退出。与正式版使用独立设置。程序源码与许可见 COPYRIGHT.md 和 COPYING。\r\n《酒鬼女神的酒诡》非官方同人作品。部分动画由 Gemini 和可灵 AI 生成。\r\n',
  ),
  pathFor('使用说明.txt'),
)
for (const f of files) zip.addFile(join(output, f), pathFor('resources/app/' + f))
const done = pipeline(zip.outputStream, createWriteStream(dest, { flags: 'wx' }))
zip.end()
await done
writeFileSync(dest + '.sha256', hash(readFileSync(dest)) + '  ' + dest.slice(5) + '\n', { flag: 'wx' })
console.log('Development package:', dest)
