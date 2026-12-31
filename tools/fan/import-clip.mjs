// Convert transparent or green-screen character videos into 768x768 24fps VP9
// desktop-pet clips, compute exact 64x64 hit-masks, and emit review sheets.
// Usage:
//   node tools/fan/import-clip.mjs --in <file> --out <clip.webm> [options]
// Options:
//   --mask <file.mask>     Write raw hit-mask binary (frames * 512 bytes)
//   --chroma               Enable per-frame green-screen matte (render7.cjs style)
//   --despill              Remove residual green/cyan halo on semi-transparent edges
//   --start <n>            Start frame (inclusive, default 0)
//   --end <n>              End frame (exclusive, default all)
//   --crossfade <n>        Crossfade n frames at tail into head for seamless loops
//   --foot <y>             Target foot baseline in 768px space (default 695)
//   --height <px>          Target character height in 768px space (default 636)
//   --scale <f>            Explicit scale multiplier (overrides --height)
//   --cx <x>               Explicit source center X (overrides median alpha cx)
//   --src-foot <y>         Explicit source foot Y (overrides median alpha foot)
//   --fit-margin <px>      Ensure entire bbox fits with margin inside 768x768 (default 12)
//   --review <sheet.png>   Emit side-by-side review sheet with ref image
//   --ref <front.png>      Reference front image for review sheet
//   --json                 Print machine-readable JSON summary to stdout

import cp from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import crypto from 'node:crypto'
import { createCanvas, ImageData, loadImage } from '@napi-rs/canvas'

const OUT_SIZE = 768
const FPS = 24

function parseArgs(argv) {
  const opts = {
    chroma: false,
    despill: false,
    start: 0,
    end: -1,
    crossfade: 0,
    foot: 695,
    height: 636,
    scale: 0,
    cx: -1,
    srcFoot: -1,
    fitMargin: 12,
    json: false,
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--in') opts.input = argv[++i]
    else if (a === '--out') opts.output = argv[++i]
    else if (a === '--mask') opts.mask = argv[++i]
    else if (a === '--chroma') opts.chroma = true
    else if (a === '--despill') opts.despill = true
    else if (a === '--start') opts.start = Number(argv[++i])
    else if (a === '--end') opts.end = Number(argv[++i])
    else if (a === '--crossfade') opts.crossfade = Number(argv[++i])
    else if (a === '--foot') opts.foot = Number(argv[++i])
    else if (a === '--height') opts.height = Number(argv[++i])
    else if (a === '--scale') opts.scale = Number(argv[++i])
    else if (a === '--cx') opts.cx = Number(argv[++i])
    else if (a === '--src-foot') opts.srcFoot = Number(argv[++i])
    else if (a === '--fit-margin') opts.fitMargin = Number(argv[++i])
    else if (a === '--review') opts.review = argv[++i]
    else if (a === '--ref') opts.ref = argv[++i]
    else if (a === '--json') opts.json = true
    else throw Error('Unknown arg: ' + a)
  }
  if (!opts.input || !opts.output) throw Error('Required: --in <file> --out <clip.webm>')
  return opts
}

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v)

export function probeVideo(file) {
  const out = cp.execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height,codec_name,pix_fmt,r_frame_rate',
      '-of',
      'json',
      file,
    ],
    { encoding: 'utf8' },
  )
  const s = JSON.parse(out).streams[0]
  return { w: Number(s.width), h: Number(s.height), codec: s.codec_name, pixFmt: s.pix_fmt }
}

// Per-frame chroma matte ported from 0.2.9 render7.cjs with adaptive border sampling
export function applyChromaMatte(rgba, w, h) {
  let greenSum = 0
  let greenCount = 0
  const sampleCols = [8, 24, w - 24, w - 8]
  for (let row = 8; row < h - 8; row += 8) {
    for (const col of sampleCols) {
      const i = (row * w + col) * 4
      const ex = rgba[i + 1] - Math.max(rgba[i], rgba[i + 2])
      if (ex > 60) {
        greenSum += ex
        greenCount++
      }
    }
  }
  const green = greenCount > 10 ? greenSum / greenCount : 170
  if (green < 70) throw Error(`Chroma key green too weak (${green.toFixed(1)})`)
  const hi = Math.max(green * 0.84, 30)
  for (let j = 0; j < rgba.length; j += 4) {
    const r = rgba[j],
      g = rgba[j + 1],
      b = rgba[j + 2]
    const ex = g - Math.max(r, b)
    const alpha = clamp(1 - (ex - 6) / (hi - 6))
    if (alpha < 0.045) {
      rgba[j + 3] = 0
      continue
    }
    rgba[j + 3] = Math.round(255 * alpha)
    if (ex > 0) {
      rgba[j + 1] = Math.min(g, Math.max(r, b) + 2)
      if (alpha < 0.99) {
        const v = Math.min(80, Math.min(r, b) * 0.5) * (1 - alpha)
        rgba[j] = Math.min(255, Math.round(r + v))
        rgba[j + 1] = Math.min(255, Math.round(rgba[j + 1] + v))
        rgba[j + 2] = Math.min(255, Math.round(b + v))
      }
    }
  }
}

// Gentle despill for pre-keyed transparent sources with residual green/cyan halo
export function applyDespill(rgba) {
  for (let j = 0; j < rgba.length; j += 4) {
    const a = rgba[j + 3]
    if (a === 0) continue
    const r = rgba[j],
      g = rgba[j + 1],
      b = rgba[j + 2]
    // Green excess suppression
    const gLimit = Math.max(r, b)
    if (g > gLimit + 4) {
      const k = a < 245 ? 1.0 : 0.7
      rgba[j + 1] = Math.round(g - (g - gLimit) * k)
    }
    // Cyan fringe on semi-transparent edge pixels
    if (a < 235) {
      const cMin = Math.min(rgba[j + 1], b)
      if (cMin > r + 14) {
        const excess = cMin - r
        rgba[j + 1] = Math.max(0, Math.round(rgba[j + 1] - excess * 0.65))
        rgba[j + 2] = Math.max(0, Math.round(b - excess * 0.55))
        if (a < 48 && excess > 35) rgba[j + 3] = 0
      }
    }
  }
}

export function generateHitMask(webmPath, expectedFrames = -1) {
  const d = cp.execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-c:v',
      'libvpx-vp9',
      '-i',
      webmPath,
      '-vf',
      'alphaextract,scale=64:64:flags=area',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'gray',
      'pipe:1',
    ],
    { maxBuffer: 64e6 },
  )
  const frames = d.length / 4096
  if (!Number.isInteger(frames) || frames <= 0) throw Error('Invalid decoded mask length: ' + d.length)
  if (expectedFrames > 0 && frames !== expectedFrames)
    throw Error(`Frame count mismatch: decoded ${frames}, expected ${expectedFrames}`)
  const m = Buffer.alloc(frames * 512)
  for (let i = 0; i < d.length; i++) if (d[i] > 40) m[i >> 3] |= 1 << (i & 7)
  const emptyFrames = []
  const borderFrames = []
  for (let f = 0; f < frames; f++) {
    const sl = d.subarray(f * 4096, (f + 1) * 4096)
    let any = false,
      border = false
    for (let j = 0; j < 4096; j++) {
      if (sl[j] > 40) any = true
      if (sl[j] > 80 && (j < 64 || j >= 4032 || j % 64 === 0 || j % 64 === 63)) border = true
    }
    if (!any) emptyFrames.push(f)
    if (border) borderFrames.push(f)
  }
  return { mask: m, frames, emptyFrames, borderFrames }
}

function decodeFrames(file, w, h, start, end, isWebm) {
  const inArgs = isWebm ? ['-c:v', 'libvpx-vp9'] : []
  const filters = ['fps=24']
  if (start > 0 || end > 0) {
    const t =
      end > 0
        ? `trim=start_frame=${start}:end_frame=${end},setpts=PTS-STARTPTS`
        : `trim=start_frame=${start},setpts=PTS-STARTPTS`
    filters.push(t)
  }
  const args = [
    '-v',
    'error',
    ...inArgs,
    '-i',
    file,
    '-vf',
    filters.join(','),
    '-an',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    'pipe:1',
  ]
  const raw = cp.execFileSync('ffmpeg', args, { maxBuffer: 1024 * 1024 * 1024 })
  const stride = w * h * 4
  const n = Math.floor(raw.length / stride)
  const frames = []
  for (let i = 0; i < n; i++) {
    frames.push(new Uint8ClampedArray(raw.buffer, raw.byteOffset + i * stride, stride))
  }
  return frames
}

function measureMetrics(frames, w, h) {
  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0
  const tops = [],
    foots = [],
    cxs = []
  for (const buf of frames) {
    let fx0 = w,
      fy0 = h,
      fx1 = 0,
      fy1 = 0,
      found = false
    for (let y = 0; y < h; y += 2) {
      const row = y * w * 4
      for (let x = 0; x < w; x += 2) {
        if (buf[row + x * 4 + 3] > 24) {
          found = true
          if (x < fx0) fx0 = x
          if (x > fx1) fx1 = x
          if (y < fy0) fy0 = y
          if (y > fy1) fy1 = y
        }
      }
    }
    if (found) {
      if (fx0 < minX) minX = fx0
      if (fy0 < minY) minY = fy0
      if (fx1 > maxX) maxX = fx1
      if (fy1 > maxY) maxY = fy1
      tops.push(fy0)
      foots.push(fy1)
      cxs.push((fx0 + fx1) * 0.5)
    }
  }
  const med = (arr) => {
    if (!arr.length) return 0
    const s = [...arr].sort((a, b) => a - b)
    return s[Math.floor(s.length / 2)]
  }
  return {
    bbox: [minX, minY, maxX, maxY],
    medTop: med(tops),
    medFoot: med(foots),
    medCx: med(cxs),
    medH: med(foots) - med(tops),
  }
}

function crossfadeFrames(frames, k) {
  if (k <= 0 || frames.length <= k * 2 + 4) return frames
  // Blend the last k frames smoothly into the first k frames and drop the tail k frames
  // so frame[outLen - 1] transitions directly into frame[0].
  const outLen = frames.length - k
  for (let i = 0; i < k; i++) {
    const t = (i + 1) / (k + 1) // weight of head frame[i], (1-t) weight of tail frame[outLen + i]
    const head = frames[i]
    const tail = frames[outLen + i]
    const blended = new Uint8ClampedArray(head.length)
    for (let j = 0; j < head.length; j += 4) {
      const ah = head[j + 3] / 255
      const at = tail[j + 3] / 255
      const a = ah * t + at * (1 - t)
      blended[j + 3] = Math.round(a * 255)
      if (a > 0.004) {
        blended[j] = Math.min(255, Math.round((head[j] * ah * t + tail[j] * at * (1 - t)) / a))
        blended[j + 1] = Math.min(255, Math.round((head[j + 1] * ah * t + tail[j + 1] * at * (1 - t)) / a))
        blended[j + 2] = Math.min(255, Math.round((head[j + 2] * ah * t + tail[j + 2] * at * (1 - t)) / a))
      }
    }
    frames[i] = blended
  }
  return frames.slice(0, outLen)
}

async function renderReviewSheet(outFrames, reviewPath, refPath, title) {
  const n = outFrames.length
  const firstIdx = 0
  const lastIdx = n - 1
  // Find peak displacement frame from firstIdx
  let peakIdx = Math.floor(n / 2),
    bestD = -1
  const f0 = outFrames[0]
  for (let i = 1; i < n; i++) {
    const fi = outFrames[i]
    let s = 0
    for (let j = 3; j < fi.length; j += 64) s += Math.abs(fi[j] - f0[j]) + Math.abs(fi[j - 1] - f0[j - 1])
    if (s > bestD) {
      bestD = s
      peakIdx = i
    }
  }
  const cell = 384
  const canvas = createCanvas(cell * 5, cell + 34)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#1d1622'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const drawBg = (ox, dark) => {
    if (dark) {
      ctx.fillStyle = '#16111b'
      ctx.fillRect(ox, 34, cell, cell)
    } else {
      for (let y = 0; y < cell; y += 16) {
        for (let x = 0; x < cell; x += 16) {
          ctx.fillStyle = (((x >> 4) + (y >> 4)) & 1) === 0 ? '#ede9f0' : '#dad4df'
          ctx.fillRect(ox + x, 34 + y, 16, 16)
        }
      }
    }
    // Foot baseline guide (695 / 768 * cell)
    const fy = 34 + Math.round((695 / OUT_SIZE) * cell)
    ctx.strokeStyle = 'rgba(255, 80, 140, 0.55)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(ox, fy)
    ctx.lineTo(ox + cell, fy)
    ctx.stroke()
  }

  const tmp = createCanvas(OUT_SIZE, OUT_SIZE)
  const tctx = tmp.getContext('2d')

  // Panel 0: Ref front image
  drawBg(0, false)
  if (refPath && fs.existsSync(refPath)) {
    const ref = await loadImage(refPath)
    const sc = Math.min((cell - 20) / ref.width, (cell - 36) / ref.height)
    const rw = ref.width * sc,
      rh = ref.height * sc
    ctx.drawImage(ref, (cell - rw) / 2, 34 + Math.round((695 / OUT_SIZE) * cell) - rh + 6, rw, rh)
  }
  ctx.fillStyle = '#ffdce8'
  ctx.font = 'bold 14px sans-serif'
  ctx.fillText('REF Front', 10, 22)

  const panels = [
    ['First F0', firstIdx, false],
    ['Peak F' + peakIdx, peakIdx, false],
    ['Last F' + lastIdx, lastIdx, false],
    ['Peak Dark', peakIdx, true],
  ]
  for (let p = 0; p < panels.length; p++) {
    const [label, idx, dark] = panels[p]
    const ox = (p + 1) * cell
    drawBg(ox, dark)
    tctx.putImageData(new ImageData(outFrames[idx], OUT_SIZE, OUT_SIZE), 0, 0)
    ctx.drawImage(tmp, ox, 34, cell, cell)
    ctx.fillStyle = '#ffdce8'
    ctx.fillText(label, ox + 10, 22)
  }
  ctx.fillStyle = '#ffffff'
  ctx.fillText(title, 10, cell + 28)
  fs.mkdirSync(path.dirname(reviewPath), { recursive: true })
  fs.writeFileSync(reviewPath, canvas.toBuffer('image/png'))
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const info = probeVideo(opts.input)
  const isWebm = opts.input.toLowerCase().endsWith('.webm')
  const rawFrames = decodeFrames(opts.input, info.w, info.h, opts.start, opts.end, isWebm)
  if (!rawFrames.length) throw Error('No frames decoded from ' + opts.input)

  for (const buf of rawFrames) {
    if (opts.chroma) applyChromaMatte(buf, info.w, info.h)
    else if (opts.despill) applyDespill(buf)
  }

  const metrics = measureMetrics(rawFrames, info.w, info.h)
  const [bx0, by0, bx1, by1] = metrics.bbox
  const srcCx = opts.cx >= 0 ? opts.cx : metrics.medCx
  const srcFoot = opts.srcFoot >= 0 ? opts.srcFoot : metrics.medFoot
  let scale = opts.scale > 0 ? opts.scale : opts.height / Math.max(1, metrics.medH)

  // Fit-margin guard: make sure the entire global alpha bbox fits inside 768x768
  const m = opts.fitMargin
  const maxLeft = Math.max(1, srcCx - bx0)
  const maxRight = Math.max(1, bx1 - srcCx)
  const maxAbove = Math.max(1, srcFoot - by0)
  const maxBelow = Math.max(1, by1 - srcFoot)
  const capX = (OUT_SIZE / 2 - m) / Math.max(maxLeft, maxRight)
  const capUp = (opts.foot - m) / maxAbove
  const capDown = by1 > srcFoot ? (OUT_SIZE - m - opts.foot) / maxBelow : Infinity
  const fitCap = Math.min(capX, capUp, capDown)
  if (opts.scale <= 0 && scale > fitCap) scale = fitCap

  const dx = Math.round(OUT_SIZE / 2 - srcCx * scale)
  const dy = Math.round(opts.foot - srcFoot * scale)

  const srcCanvas = createCanvas(info.w, info.h)
  const sctx = srcCanvas.getContext('2d')
  const outCanvas = createCanvas(OUT_SIZE, OUT_SIZE)
  const octx = outCanvas.getContext('2d')
  octx.imageSmoothingEnabled = true
  octx.imageSmoothingQuality = 'high'

  let outFrames = rawFrames.map((buf) => {
    sctx.putImageData(new ImageData(buf, info.w, info.h), 0, 0)
    octx.clearRect(0, 0, OUT_SIZE, OUT_SIZE)
    octx.drawImage(srcCanvas, dx, dy, info.w * scale, info.h * scale)
    return new Uint8ClampedArray(octx.getImageData(0, 0, OUT_SIZE, OUT_SIZE).data)
  })

  if (opts.crossfade > 0) outFrames = crossfadeFrames(outFrames, opts.crossfade)

  fs.mkdirSync(path.dirname(opts.output), { recursive: true })
  const enc = cp.spawn(
    'ffmpeg',
    [
      '-y',
      '-nostdin',
      '-v',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      `${OUT_SIZE}x${OUT_SIZE}`,
      '-framerate',
      String(FPS),
      '-i',
      '-',
      '-map_metadata',
      '-1',
      '-an',
      '-c:v',
      'libvpx-vp9',
      '-pix_fmt',
      'yuva420p',
      '-auto-alt-ref',
      '0',
      '-crf',
      '22',
      '-b:v',
      '0',
      '-row-mt',
      '1',
      '-threads',
      '6',
      '-speed',
      '4',
      '-g',
      '48',
      opts.output,
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const done = new Promise((resolve, reject) =>
    enc.once('exit', (code) => (code === 0 ? resolve() : reject(Error('ffmpeg exited ' + code)))),
  )
  for (const fr of outFrames) {
    if (!enc.stdin.write(Buffer.from(fr.buffer, fr.byteOffset, fr.byteLength))) {
      await new Promise((r) => enc.stdin.once('drain', r))
    }
  }
  enc.stdin.end()
  await done

  const maskRes = generateHitMask(opts.output, outFrames.length)
  if (maskRes.emptyFrames.length)
    throw Error(`Empty hit-mask frames in ${opts.output}: ${maskRes.emptyFrames.slice(0, 10).join(',')}`)
  if (opts.mask) {
    fs.mkdirSync(path.dirname(opts.mask), { recursive: true })
    fs.writeFileSync(opts.mask, maskRes.mask)
  }
  if (opts.review) {
    await renderReviewSheet(
      outFrames,
      opts.review,
      opts.ref,
      `${path.basename(opts.output)} | ${outFrames.length}f | scale=${scale.toFixed(3)} border=${maskRes.borderFrames.length}`,
    )
  }

  const bytes = fs.readFileSync(opts.output)
  const summary = {
    output: opts.output,
    frames: outFrames.length,
    bytes: bytes.length,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    scale: Number(scale.toFixed(4)),
    dx,
    dy,
    borderFrames: maskRes.borderFrames.length,
    maskBase64Bytes: maskRes.mask.length,
  }
  if (opts.json) console.log(JSON.stringify(summary))
  else
    console.log(
      `IMPORTED ${path.basename(opts.output)}: ${summary.frames}f, ${(summary.bytes / 1024).toFixed(0)}KB, scale=${summary.scale}, border=${summary.borderFrames}`,
    )
}

if (import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
