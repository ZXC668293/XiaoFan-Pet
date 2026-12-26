import { createRequire } from 'node:module'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { output, files, release, appName, product } from '../../../tools/build.mjs'
import pkg from '../../../package.json' with { type: 'json' }

const modes = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const formats = modes.includes('all') || modes.length === 0 ? ['appimage', 'deb'] : modes
for (const f of formats) if (!['appimage', 'deb'].includes(f)) throw Error('Unknown Linux format: ' + f)

if (process.platform !== 'linux' || process.arch !== 'x64') throw Error('Requires Linux x64')
if (output !== (release ? '.build/release' : '.build/app')) throw Error('Requires a desktop build')
if (!existsSync('package.json')) throw Error('Run from the repository root')
const runtime = dirname(createRequire(import.meta.url)('electron'))
if (readFileSync(join(runtime, 'version'), 'utf8').trim() !== pkg.devDependencies.electron)
  throw Error('Electron version mismatch')

const binary = release ? 'xiaofan-pet' : 'xiaofan-pet-dev'
const appBinary = release ? 'xiaofan-pet' : 'xiaofan-pet-dev'
const pkgName = binary
const summary = release
  ? '小梵桌宠 · 小梵剧场：离线桌面宠物，支持互动、小梵剧场与桌面漫步'
  : '小梵桌宠 · 开发版：离线桌面宠物开发包'
const desktopName = release ? '小梵桌宠' : '小梵桌宠 · 开发版'

const runtimeFiles = [
  'chrome_100_percent.pak',
  'chrome_200_percent.pak',
  'chrome_crashpad_handler',
  'chrome-sandbox',
  'icudtl.dat',
  'libffmpeg.so',
  'libvk_swiftshader.so',
  'libvulkan.so.1',
  'resources.pak',
  'snapshot_blob.bin',
  'v8_context_snapshot.bin',
  'vk_swiftshader_icd.json',
  'LICENSE',
  'LICENSES.chromium.html',
]
const localesDir = join(runtime, 'locales')
for (const f of readdirSync(localesDir).sort()) runtimeFiles.push('locales/' + f)
for (const f of runtimeFiles) {
  if (!/^(locales\/)?[A-Za-z0-9_.-]+$/.test(f) || f.includes('..'))
    throw Error('Unexpected runtime component')
  if (!lstatSync(join(runtime, f)).isFile()) throw Error('Missing Electron runtime file: ' + f)
}

const launcher = (binPath) => `USE_X11=0
case " $* " in
  *" --fan-wayland "*|*" --ozone-platform="*|*" --ozone-platform "*) ;;
  *) if [ -n "\${DISPLAY:-}" ]; then USE_X11=1; fi ;;
esac
if [ "$USE_X11" = 1 ]; then
  exec "${binPath}" --ozone-platform=x11 "$@"
fi
exec "${binPath}" "$@"
`

const desktopEntry = (execName, iconName) => `[Desktop Entry]
Type=Application
Name=${desktopName}
Name[zh_CN]=${desktopName}
Comment=${summary}
Exec=${execName}
Icon=${iconName}
Terminal=false
Categories=Game;Amusement;
StartupNotify=false
`

const hash = (data) => createHash('sha256').update(data).digest('hex')
function copyRuntime(destDir) {
  mkdirSync(destDir, { recursive: true })
  for (const f of runtimeFiles) {
    const to = join(destDir, f)
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(join(runtime, f), to)
    if (f === 'chrome_crashpad_handler' || f === 'chrome-sandbox') chmodSync(to, 0o755)
  }
  copyFileSync(join(runtime, 'electron'), join(destDir, appBinary))
  chmodSync(join(destDir, appBinary), 0o755)
  if (release) chmodSync(join(destDir, 'chrome-sandbox'), 0o4755)
  const appDir = join(destDir, 'resources', 'app')
  mkdirSync(appDir, { recursive: true })
  for (const f of files) {
    const to = join(appDir, f)
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(join(output, f), to)
  }
}

async function writeIconAt(path, size) {
  const im = await loadImage('assets/icon.png')
  const canvas = createCanvas(size, size)
  canvas.getContext('2d').drawImage(im, 0, 0, size, size)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, canvas.toBuffer('image/png'))
}

function ensureDist() {
  mkdirSync('dist', { recursive: true })
  if (!lstatSync('dist').isDirectory()) throw Error('Invalid dist directory')
}
function ensureNew(path) {
  if (existsSync(path)) throw Error('Refusing to overwrite existing file: ' + path)
}

function walk(root, base = root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((e) => {
    const p = join(root, e.name)
    if (e.isDirectory()) return walk(p, base)
    return [{ full: p, rel: p.slice(base.length + 1) }]
  })
}
function dirSizeKb(root) {
  let total = 0
  for (const { full } of walk(root)) total += statSync(full).size
  return Math.ceil(total / 1024)
}

// ---------------- AppImage ----------------

const APPIMAGE_RUNTIME_URL =
  'https://github.com/AppImage/type2-runtime/releases/download/20251108/runtime-x86_64'
const APPIMAGE_RUNTIME_SHA = '2fca8b443c92510f1483a883f60061ad09b46b978b2631c807cd873a47ec260d'

async function appImageRuntime() {
  if (process.env.XIAOFAN_APPIMAGE_RUNTIME) {
    const p = process.env.XIAOFAN_APPIMAGE_RUNTIME
    if (hash(readFileSync(p)) !== APPIMAGE_RUNTIME_SHA)
      throw Error('XIAOFAN_APPIMAGE_RUNTIME checksum mismatch')
    return p
  }
  const cacheDir = join(homedir(), '.cache', 'xiaofan-pet-linux')
  const cached = join(cacheDir, 'runtime-x86_64-' + APPIMAGE_RUNTIME_SHA.slice(0, 12))
  if (existsSync(cached) && hash(readFileSync(cached)) === APPIMAGE_RUNTIME_SHA) return cached
  mkdirSync(cacheDir, { recursive: true })
  console.log('Downloading AppImage runtime...')
  const res = await fetch(APPIMAGE_RUNTIME_URL)
  if (!res.ok) throw Error('Failed to download AppImage runtime: HTTP ' + res.status)
  const data = Buffer.from(await res.arrayBuffer())
  if (hash(data) !== APPIMAGE_RUNTIME_SHA) throw Error('AppImage runtime checksum mismatch')
  writeFileSync(cached, data)
  return cached
}

async function buildAppImage() {
  const mksquashfs = spawnSync('mksquashfs', ['-version'], { encoding: 'utf8' })
  if (mksquashfs.error) throw Error('mksquashfs is required (install squashfs-tools)')
  const out = release
    ? `dist/XiaoFan-${pkg.version}-x86_64.AppImage`
    : `dist/XiaoFan-Dev-${pkg.version}-x86_64-${Date.now()}.AppImage`
  ensureDist()
  ensureNew(out)
  const work = mkdtempSync(join(tmpdir(), 'xiaofan-appimage-'))
  try {
    const appdir = join(work, 'XiaoFan.AppDir')
    const libdir = join(appdir, 'usr', 'lib', pkgName)
    copyRuntime(libdir)
    writeFileSync(
      join(appdir, 'AppRun'),
      '#!/bin/sh\nset -eu\nHERE="$(dirname "$(readlink -f "$0")")"\n' +
        launcher(`$HERE/usr/lib/${pkgName}/${appBinary}`),
    )
    chmodSync(join(appdir, 'AppRun'), 0o755)
    writeFileSync(join(appdir, binary + '.desktop'), desktopEntry(binary, binary))
    await writeIconAt(join(appdir, binary + '.png'), 256)
    await writeIconAt(join(appdir, 'usr', 'share', 'icons', 'hicolor', '256x256', 'apps', binary + '.png'), 256)
    await writeIconAt(join(appdir, 'usr', 'share', 'icons', 'hicolor', '512x512', 'apps', binary + '.png'), 512)
    const appDesktop = join(appdir, 'usr', 'share', 'applications', binary + '.desktop')
    mkdirSync(dirname(appDesktop), { recursive: true })
    copyFileSync(join(appdir, binary + '.desktop'), appDesktop)
    const docs = join(appdir, 'usr', 'share', 'doc', pkgName)
    mkdirSync(docs, { recursive: true })
    copyFileSync('LICENSE', join(docs, 'LICENSE'))
    copyFileSync('COPYRIGHT.md', join(docs, 'COPYRIGHT.md'))
    const squash = join(work, 'filesystem.squashfs')
    const mk = spawnSync(
      'mksquashfs',
      [appdir, squash, '-noappend', '-all-root', '-no-xattrs', '-quiet', '-comp', 'gzip'],
      { encoding: 'utf8' },
    )
    if (mk.status !== 0) throw Error('mksquashfs failed: ' + (mk.stderr || mk.stdout))
    const runtimePath = await appImageRuntime()
    const image = Buffer.concat([readFileSync(runtimePath), readFileSync(squash)])
    writeFileSync(out, image)
    chmodSync(out, 0o755)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
  writeFileSync(out + '.sha256', hash(readFileSync(out)) + '  ' + out.slice(5) + '\n', { flag: 'wx' })
  console.log('AppImage:', out)
}

// ---------------- Debian package ----------------

const debDepends = [
  'libgtk-3-0t64 | libgtk-3-0',
  'libnotify4',
  'libnss3',
  'libxss1',
  'libxtst6',
  'xdg-utils',
  'libatspi2.0-0t64 | libatspi2.0-0',
  'libuuid1',
  'libsecret-1-0',
  'libasound2t64 | libasound2',
  'libgbm1',
  'libx11-xcb1',
].join(', ')

async function buildDeb() {
  const out = release
    ? `dist/XiaoFan-${pkg.version}-amd64.deb`
    : `dist/XiaoFan-Dev-${pkg.version}-amd64-${Date.now()}.deb`
  ensureDist()
  ensureNew(out)
  const work = join('.build', 'linux-deb-' + appBinary)
  rmSync(work, { recursive: true, force: true })
  const root = join(work, 'root')
  const libdir = join(root, 'usr', 'lib', pkgName)
  copyRuntime(libdir)
  mkdirSync(join(root, 'usr', 'bin'), { recursive: true })
  const wrapper = join(root, 'usr', 'bin', binary)
  writeFileSync(wrapper, '#!/bin/sh\nset -eu\n' + launcher(`/usr/lib/${pkgName}/${appBinary}`))
  chmodSync(wrapper, 0o755)
  const appDesktop = join(root, 'usr', 'share', 'applications', binary + '.desktop')
  mkdirSync(dirname(appDesktop), { recursive: true })
  writeFileSync(appDesktop, desktopEntry(binary, binary))
  for (const n of [16, 24, 32, 48, 64, 128, 256, 512])
    await writeIconAt(join(root, 'usr', 'share', 'icons', 'hicolor', `${n}x${n}`, 'apps', binary + '.png'), n)
  const docs = join(root, 'usr', 'share', 'doc', pkgName)
  mkdirSync(docs, { recursive: true })
  copyFileSync('LICENSE', join(docs, 'LICENSE'))
  copyFileSync('COPYRIGHT.md', join(docs, 'copyright'))
  copyFileSync('CHANGELOG.md', join(docs, 'changelog'))

  const debian = join(root, 'DEBIAN')
  mkdirSync(debian, { recursive: true })
  const control = `Package: ${pkgName}
Version: ${pkg.version}
Architecture: amd64
Maintainer: iamlinxuhan <2276677131@qq.com>
Installed-Size: ${dirSizeKb(root)}
Depends: ${debDepends}
Section: games
Priority: optional
Homepage: https://github.com/ZXC668293/XiaoFan-Pet
Description: ${summary}
 小梵桌宠是《酒鬼女神的酒诡》的非官方同人桌宠，默认离线运行：
 透明桌面窗口、八方向行走、碰杯与摸头互动、中文气泡，以及
 剧场与互动动作共 29 项。可选版本检查，无遥测。
 .
 本包为 ${release ? '正式' : '开发测试'}版（${pkg.version}），使用独立的用户配置目录。
`
  writeFileSync(join(debian, 'control'), control)
  const postinst = `#!/bin/sh
set -e
if [ -e /usr/lib/${pkgName}/chrome-sandbox ]; then
  chmod 4755 /usr/lib/${pkgName}/chrome-sandbox || true
fi
exit 0
`
  writeFileSync(join(debian, 'postinst'), postinst)
  chmodSync(join(debian, 'postinst'), 0o755)
  const md5s = []
  for (const { full, rel } of walk(root)) {
    if (rel.startsWith('DEBIAN/')) continue
    md5s.push(
      createHash('md5').update(readFileSync(full)).digest('hex') + '  ' + rel.replaceAll('\\', '/') + '\n',
    )
  }
  writeFileSync(join(debian, 'md5sums'), md5s.sort().join(''))
  const deb = spawnSync('dpkg-deb', ['--root-owner-group', '--build', root, out], { encoding: 'utf8' })
  if (deb.status !== 0) throw Error('dpkg-deb failed: ' + (deb.stderr || deb.stdout))
  writeFileSync(out + '.sha256', hash(readFileSync(out)) + '  ' + out.slice(5) + '\n', { flag: 'wx' })
  console.log('Debian package:', out)
}

for (const format of formats) {
  if (format === 'appimage') await buildAppImage()
  if (format === 'deb') await buildDeb()
}
