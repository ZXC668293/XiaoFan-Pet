// 从 01/paint.js 提取的 Canvas 2D 子集。绘制时由宿主提供 Path2D。
export type Ctx = CanvasRenderingContext2D
export type Fill = string | CanvasGradient | null
const { min, max, floor, sin, PI } = Math
export const mix = (a: number, b: number, f: number) => a + (b - a) * f,
  lim = (v: number, a = 0, b = 1) => min(b, max(a, v)),
  u = (t: number, a: number, b: number) => lim((t - a) / (b - a))
export const smooth = (t: number) => t * t * (3 - 2 * t),
  q = (t: number, a: number, b: number) => smooth(u(t, a, b)),
  ease = (t: number) => 1 - (1 - t) ** 3,
  out = (t: number, a: number, b: number) => ease(u(t, a, b))
export const hop = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2
export function rand(n: number) {
  let x = sin(n * 37.9783 + 1.169) * 23827.76151
  return x - floor(x)
}
const cache = new Map<string, Path2D>()
export function P(s: string) {
  if (!cache.has(s)) {
    if (cache.size > 1500) cache.clear()
    cache.set(s, new Path2D(s))
  }
  return cache.get(s)!
}
export function shape(c: Ctx, p: string | Path2D, f: Fill, l?: Fill, w = 1) {
  p = typeof p == 'string' ? P(p) : p
  c.lineJoin = c.lineCap = 'round'
  if (f) {
    c.fillStyle = f
    c.fill(p)
  }
  if (l) {
    c.lineWidth = w
    c.strokeStyle = l
    c.stroke(p)
  }
}
export function path(c: Ctx, p: string, l: Fill, w = 1) {
  shape(c, p, null, l, w)
}
export function rect(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  f: Fill,
  r = 0,
  l: Fill = null,
  b = 1,
) {
  if (!r && !l) {
    if (!f) return
    c.fillStyle = f
    c.fillRect(x, y, w, h)
    return
  }
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  if (f) {
    c.fillStyle = f
    c.fill()
  }
  if (l) {
    c.lineWidth = b
    c.strokeStyle = l
    c.stroke()
  }
}
export function ell(
  c: Ctx,
  x: number,
  y: number,
  a: number,
  b: number,
  f: Fill,
  l: Fill = null,
  w = 1,
  r = 0,
) {
  c.beginPath()
  c.ellipse(x, y, a, b, r, 0, 2 * PI)
  if (f) {
    c.fillStyle = f
    c.fill()
  }
  if (l) {
    c.lineWidth = w
    c.strokeStyle = l
    c.stroke()
  }
}
export function crop(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.clip()
}
export function txt(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  z: number,
  col: string,
  fn = 'ui',
  align: CanvasTextAlign = 'center',
  border = 0,
  edge = '#14091d',
) {
  c.font = `${fn === 'bold' ? 700 : 400} ${z}px "Microsoft YaHei", sans-serif`
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  if (border) {
    c.strokeStyle = edge
    c.lineWidth = border
    c.strokeText(s, x, y)
  }
  c.fillStyle = col
  c.fillText(s, x, y)
}
export function grad(c: Ctx, x: number, y: number, X: number, Y: number, ...cc: string[]) {
  let g = c.createLinearGradient(x, y, X, Y)
  cc.forEach((v, i) => g.addColorStop(i / (cc.length - 1), v))
  return g
}
export function fog(c: Ctx, x: number, y: number, r: number, col: string, edge: string) {
  let g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(1, edge)
  return g
}
export function sh(c: Ctx, b = 0, co = '#0009', y = 0, x = 0) {
  c.shadowBlur = b
  c.shadowColor = b || y || x ? co : '#0000'
  c.shadowOffsetY = y
  c.shadowOffsetX = x
}
export function pose(c: Ctx, x: number, y: number, z = 1, theta = 0, vy = z) {
  c.save()
  c.translate(x, y)
  if (theta) c.rotate(theta)
  c.scale(z, vy)
}
export function heart(c: Ctx, x: number, y: number, z: number, col: string, l?: Fill, w = 1, angle = 0) {
  pose(c, x, y, z / 100, angle)
  shape(
    c,
    'M0 44 C-9 36 -50 10 -50 -18 C-50 -45 -16 -55 0 -30 C16 -55 50 -45 50 -18 C50 10 9 36 0 44 Z',
    col,
    l,
    (w * 100) / z,
  )
  c.restore()
}
export function tw(c: Ctx, x: number, y: number, z: number, f: string, r = 0) {
  pose(c, x, y, z, r)
  shape(c, 'M0 -1 Q0 -.06 .74 0 Q0 .04 0 1 Q0 .04 -.74 0 Q0 -.06 0 -1Z', f)
  c.restore()
}
