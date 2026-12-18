// Screen coordinates. Names are retained for the earlier rig and sector order is shared by both players.
export const legs = [
  ['07-Walk-Right', 1, 0, 'R'],
  ['08-Walk-Left', -1, 0, 'L'],
  ['09-Walk-Down', 0, 1, 'F'],
  ['10-Walk-Up', 0, -1, 'B'],
  ['11-Walk-DownRight', 1, 1, 'R'],
  ['12-Walk-DownLeft', -1, 1, 'L'],
  ['13-Walk-UpRight', 1, -1, 'R'],
  ['14-Walk-UpLeft', -1, -1, 'L'],
].map(([name, h, v, view]) => ({ name, h, v, view, stride: v ? (h ? 226 : 172) : 328 }))
export const ground = 1315,
  size = 1440
export function direction(dx, dy) {
  if (dx === 0 && dy === 0) return null
  const h = Math.abs(dx) < Math.abs(dy) * 0.41421356 ? 0 : Math.sign(dx)
  const v = Math.abs(dy) < Math.abs(dx) * 0.41421356 ? 0 : Math.sign(dy)
  return legs.find((q) => q.h === h && q.v === v)
}
export function bound(x, y, box, w) {
  const clamp = (a, lo, hi) => Math.round(Math.max(lo, Math.min(hi, a)))
  return {
    x: clamp(x, box.x + 0.49 * w, box.x + box.width - 0.49 * w),
    y: clamp(y, box.y + 0.89 * w, box.y + box.height),
  }
}
export function endpoint(a, delta, box, w) {
  return bound(a.x + delta.x, a.y + delta.y, box, w)
}
