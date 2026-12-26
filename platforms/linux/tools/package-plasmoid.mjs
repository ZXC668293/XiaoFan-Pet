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
  writeFileSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import yazl from 'yazl'
import pkg from '../../../package.json' with { type: 'json' }

if (process.platform !== 'linux') throw Error('Requires Linux')
if (!existsSync('package.json')) throw Error('Run from the repository root')
const release = process.argv.includes('--release')
const srcPkg = 'platforms/linux/plasmoid'
const workRoot = '.build/plasmoid-pkg'
const staging = join(workRoot, 'package')

function walk(root, base = root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((e) => {
    const p = join(root, e.name)
    if (e.isDirectory()) return walk(p, base)
    return [{ full: p, rel: p.slice(base.length + 1).replaceAll('\\', '/') }]
  })
}
function copyTree(from, to) {
  for (const { full, rel } of walk(from)) {
    const dest = join(to, rel)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(full, dest)
  }
}
function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', ...opts })
  if (res.error) throw res.error
  if (res.status !== 0) throw Error(`${cmd} failed: ${res.stderr || res.stdout}`)
  return res.stdout
}

// 1. Rebuild the shared player for the plasmoid page.
run(process.execPath, ['tools/build.mjs', '--plasmoid'], { stdio: 'inherit' })
if (!existsSync('.build/plasmoid/index.html')) throw Error('Plasmoid build is missing index.html')

// 2. Copy the applet sources and web player into a clean staging directory.
rmSync(workRoot, { recursive: true, force: true })
mkdirSync(staging, { recursive: true })
copyTree(srcPkg, staging)
const voiceDir = '.build/plasmoid/voices'
const banks = existsSync(voiceDir) ? new Set(readdirSync(voiceDir).map((name) => name.split('_')[0])) : new Set()
const menuFile = join(staging, 'contents/ui/PetMenu.qml')
const menu = readFileSync(menuFile, 'utf8')
const marker = 'readonly property int voiceBankCount: 0'
if (!menu.includes(marker) || banks.size > 2) throw Error('Unexpected Plasma voice menu configuration')
writeFileSync(menuFile, menu.replace(marker, 'readonly property int voiceBankCount: ' + banks.size))
rmSync(join(staging, 'plugin'), { recursive: true, force: true })
copyTree('.build/plasmoid', join(staging, 'contents', 'pet'))

// Icon.
const iconDir = join(staging, 'contents', 'icons')
mkdirSync(iconDir, { recursive: true })
{
  const im = await loadImage('assets/icon.png')
  const canvas = createCanvas(256, 256)
  canvas.getContext('2d').drawImage(im, 0, 0, 256, 256)
  writeFileSync(join(iconDir, 'xiaofan.png'), canvas.toBuffer('image/png'))
}

// License files.
const licDir = join(staging, 'LICENSES')
mkdirSync(licDir, { recursive: true })
copyFileSync('LICENSE', join(licDir, 'GPL-3.0-only.txt'))
copyFileSync('COPYRIGHT.md', join(licDir, 'COPYRIGHT.md'))
for (const p of ['/usr/share/common-licenses/LGPL-3', '/usr/share/common-licenses/LGPL-3.0']) {
  if (existsSync(p)) {
    copyFileSync(p, join(licDir, 'LGPL-3.txt'))
    break
  }
}

// 3. Build the input-mask QML plugin from source.
function compilePetmask() {
  const flagsRes = spawnSync('pkg-config', ['--cflags', '--libs', 'Qt6Core', 'Qt6Gui', 'Qt6Qml'], {
    encoding: 'utf8',
  })
  if (flagsRes.status !== 0)
    throw Error('Qt6 development files are required to build the petmask plugin (pkg-config Qt6Core Qt6Gui Qt6Qml)')
  let moc = ['/usr/lib/qt6/libexec/moc', '/usr/lib/x86_64-linux-gnu/qt6/libexec/moc'].find((p) => existsSync(p))
  if (!moc) {
    const qmake = spawnSync('qmake6', ['-query', 'QT_INSTALL_LIBEXECS'], { encoding: 'utf8' })
    if (qmake.status === 0) {
      const candidate = join(qmake.stdout.trim(), 'moc')
      if (existsSync(candidate)) moc = candidate
    }
  }
  if (!moc) {
    const which = spawnSync('which', ['moc'], { encoding: 'utf8' })
    if (which.status === 0 && which.stdout.trim()) moc = which.stdout.trim()
  }
  if (!moc) throw Error('moc not found; install qt6-base-dev-tools')
  const tmp = mkdtempSync(join(tmpdir(), 'xiaofan-petmask-'))
  try {
    const pluginSrc = join(srcPkg, 'plugin')
    const mocOut = join(tmp, 'moc_petmask.cpp')
    run(moc, ['-I' + pluginSrc, join(pluginSrc, 'petmask.h'), '-o', mocOut])
    const dest = join(staging, 'contents', 'ui', 'petmask')
    mkdirSync(dest, { recursive: true })
    copyFileSync(join(pluginSrc, 'qmldir'), join(dest, 'qmldir'))
    const flagArgs = flagsRes.stdout.trim().split(/\s+/).filter(Boolean)
    run('g++', [
      '-fPIC',
      '-shared',
      '-O2',
      '-std=c++17',
      '-I',
      pluginSrc,
      join(pluginSrc, 'petmask.cpp'),
      mocOut,
      '-o',
      join(dest, 'libpetmask.so'),
      ...flagArgs,
    ])
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  console.log('Built petmask QML plugin')
}
compilePetmask()

// 4. Bundle layer-shell QML plugin from the system or a cached Debian package.
function findLayerShellDir() {
  const known = [
    '/usr/lib/x86_64-linux-gnu/qt6/qml/org/kde/layershell',
    '/usr/lib/qt6/qml/org/kde/layershell',
    '/usr/lib64/qt6/qml/org/kde/layershell',
  ]
  for (const dir of known) if (existsSync(join(dir, 'qmldir'))) return { dir, copyright: null }
  const cacheDir = join(homedir(), '.cache', 'xiaofan-pet-linux')
  mkdirSync(cacheDir, { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'xiaofan-layershell-'))
  try {
    const dl = spawnSync('apt-get', ['download', 'qml6-module-org-kde-layershell'], {
      cwd: tmp,
      encoding: 'utf8',
    })
    if (dl.status !== 0) return null
    const deb = readdirSync(tmp).find((f) => f.endsWith('.deb'))
    if (!deb) return null
    run('dpkg-deb', ['-x', join(tmp, deb), join(tmp, 'extract')])
    const dir = join(tmp, 'extract', 'usr', 'lib', 'x86_64-linux-gnu', 'qt6', 'qml', 'org', 'kde', 'layershell')
    if (!existsSync(join(dir, 'qmldir'))) return null
    const cachedDir = join(cacheDir, 'layershell')
    rmSync(cachedDir, { recursive: true, force: true })
    mkdirSync(cachedDir, { recursive: true })
    for (const f of readdirSync(dir)) copyFileSync(join(dir, f), join(cachedDir, f))
    const copyright = join(tmp, 'extract', 'usr', 'share', 'doc', 'qml6-module-org-kde-layershell', 'copyright')
    if (existsSync(copyright)) copyFileSync(copyright, join(cachedDir, 'copyright.txt'))
    return { dir: cachedDir, copyright: existsSync(join(cachedDir, 'copyright.txt')) ? join(cachedDir, 'copyright.txt') : null }
  } catch (err) {
    console.warn('Could not obtain layer-shell QML plugin:', err.message)
    return null
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}
const layerShell = findLayerShellDir()
if (layerShell) {
  const dest = join(staging, 'contents', 'ui', 'layershell')
  mkdirSync(dest, { recursive: true })
  for (const f of ['qmldir', 'libLayerShellQtQml.so', 'LayerShellQtQml.qmltypes', 'kde-qmlmodule.version']) {
    if (existsSync(join(layerShell.dir, f))) copyFileSync(join(layerShell.dir, f), join(dest, f))
  }
  if (layerShell.copyright)
    copyFileSync(layerShell.copyright, join(licDir, 'layer-shell-qt-copyright.txt'))
  console.log('Bundled layer-shell QML plugin')
} else {
  console.warn('layer-shell QML plugin not bundled; the applet will fall back to desktop widget mode on Wayland')
}

// 5. Pack the .plasmoid zip.
mkdirSync('dist', { recursive: true })
if (!lstatSync('dist').isDirectory()) throw Error('Invalid dist directory')
const out = release
  ? `dist/XiaoFan-${pkg.version}.plasmoid`
  : `dist/XiaoFan-Dev-${pkg.version}-${Date.now()}.plasmoid`
if (existsSync(out)) throw Error('Refusing to overwrite existing file: ' + out)
const zip = new yazl.ZipFile()
for (const { full, rel } of walk(staging, staging)) zip.addFile(full, rel)
zip.end()
const pieces = []
await new Promise((resolve, reject) => {
  zip.outputStream.on('data', (d) => pieces.push(d))
  zip.outputStream.on('end', resolve)
  zip.outputStream.on('error', reject)
})
const data = Buffer.concat(pieces)
writeFileSync(out, data)
const digest = createHash('sha256').update(data).digest('hex')
writeFileSync(out + '.sha256', digest + '  ' + out.slice(5) + '\n', { flag: 'wx' })
console.log('Plasmoid:', out)
