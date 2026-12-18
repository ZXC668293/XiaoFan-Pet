import { build } from 'esbuild'
import { mkdirSync, copyFileSync, writeFileSync, lstatSync } from 'node:fs'
import { dirname } from 'node:path'
import { assets } from './verify.mjs'
import masks from '../assets/hit-masks.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }

const web = process.argv.includes('--web')
export const output = web ? '.build/web' : '.build/app'
const src = 'desktop/roam/'
function createDirectory(dir) {
  if (dir.includes('/')) createDirectory(dirname(dir).replaceAll('\\', '/'))
  if (!lstatSync(dir, { throwIfNoEntry: false })) mkdirSync(dir)
  if (!lstatSync(dir).isDirectory()) throw Error('Build target is not a directory: ' + dir)
}
createDirectory(output + '/clips/frames')
export const files = []
function emit(name, bytes, from) {
  const path = output + '/' + name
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
    define: { __VOICED__: 'false', ...(!node ? { __MASKS__: JSON.stringify(masks) } : {}) },
  })
  emit(dest, result.outputFiles[0].contents)
}
await bundle('player.mjs', 'player.js')
if (web) {
  emit('index.html', null, src + 'preview.html')
} else {
  await bundle('main.mjs', 'main.cjs', true)
  await bundle('invite-window.mjs', 'invite.js')
  for (const f of ['choose.cjs', 'choose.html', 'invite.cjs', 'invite.html', 'preload.cjs', 'pet.html'])
    emit(f, null, src + f)
  emit(
    'package.json',
    JSON.stringify({
      name: pkg.name,
      productName: '小梵桌宠 · 开发版',
      version: pkg.version,
      main: 'main.cjs',
    }),
  )
}
for (const p of assets) if (!p.endsWith('.json')) emit(p.slice('assets/'.length), null, p)
console.log('Built', output, files.length, 'files')
