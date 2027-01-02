// Built-in skin catalog and safe external skins/ directory scanner.
// Default skin "fan" keeps the original ./clips/ path untouched for all platforms.
import { existsSync, readdirSync, readFileSync, lstatSync } from 'node:fs'
import { join, resolve } from 'node:path'

export const BUILTIN_SKINS = [
  {
    id: 'fan',
    name: 'Q版·小梵（默认）',
    status: 'ready',
    builtin: true,
    baseUrl: './clips/',
    hasStride: true,
    clips: null, // null = full default clip catalog
  },
  {
    id: 'original',
    name: '原版·原作服装',
    status: 'pending',
    builtin: true,
    baseUrl: './skins/original/clips/',
    hasStride: false,
    clips: {},
  },
  {
    id: 'goddess',
    name: '丰饶女神',
    status: 'pending',
    builtin: true,
    baseUrl: './skins/goddess/clips/',
    hasStride: false,
    clips: {},
  },
]

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/
const STEM_RE = /^[A-Za-z0-9_-]+\.webm$/

function loadSkinJson(dir, id, baseUrl, builtin) {
  const metaPath = join(dir, 'skin.json')
  if (!existsSync(metaPath) || !lstatSync(metaPath).isFile()) return null
  const meta = JSON.parse(readFileSync(metaPath, 'utf8'))
  if (!meta || typeof meta !== 'object') return null
  const name = typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim().slice(0, 32) : id
  const status = meta.status === 'ready' ? 'ready' : 'pending'
  const clips = {}
  if (meta.clips && typeof meta.clips === 'object') {
    for (const [k, file] of Object.entries(meta.clips)) {
      if (/^[a-zA-Z0-9_-]{1,32}$/.test(k) && typeof file === 'string' && STEM_RE.test(file)) {
        const full = join(dir, 'clips', file)
        if (existsSync(full) && lstatSync(full).isFile()) clips[k] = file
      }
    }
  }
  let masks = null
  const maskPath = join(dir, 'hit-masks.json')
  if (existsSync(maskPath) && lstatSync(maskPath).isFile()) {
    try {
      const parsed = JSON.parse(readFileSync(maskPath, 'utf8'))
      if (parsed && typeof parsed === 'object') masks = parsed
    } catch {}
  }
  const hasIdle = typeof clips.idle === 'string'
  return {
    id,
    name,
    status: status === 'ready' && hasIdle ? 'ready' : 'pending',
    builtin,
    baseUrl,
    dir: resolve(dir),
    hasStride: false,
    hasWalk: typeof clips.walkLeft === 'string' && typeof clips.walkRight === 'string',
    clips,
    masks,
    theme: meta.theme === 'goddess' ? 'goddess' : 'default',
  }
}

export function discoverSkins(appBaseDir, extraDirs = []) {
  const map = new Map()
  for (const s of BUILTIN_SKINS) map.set(s.id, { ...s })

  // Load built-in skins under appBaseDir/skins/<id>
  const builtinRoot = join(appBaseDir, 'skins')
  if (existsSync(builtinRoot) && lstatSync(builtinRoot).isDirectory()) {
    for (const e of readdirSync(builtinRoot, { withFileTypes: true })) {
      if (!e.isDirectory() || !ID_RE.test(e.name) || e.name === 'fan') continue
      const loaded = loadSkinJson(join(builtinRoot, e.name), e.name, `./skins/${e.name}/clips/`, true)
      if (loaded) map.set(loaded.id, loaded)
    }
  }

  // Hot-load community / external skins from user-adjacent skins/ directories
  for (const root of extraDirs) {
    if (!root || !existsSync(root) || !lstatSync(root).isDirectory()) continue
    for (const e of readdirSync(root, { withFileTypes: true })) {
      if (!e.isDirectory() || !ID_RE.test(e.name) || e.name === 'fan') continue
      const dir = join(root, e.name)
      const urlBase = 'file:///' + resolve(dir, 'clips').replaceAll('\\', '/') + '/'
      const loaded = loadSkinJson(dir, e.name, urlBase, false)
      if (loaded && loaded.status === 'ready') map.set(loaded.id, loaded)
    }
  }

  return [...map.values()]
}
