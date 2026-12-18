import cup from './cup-track.json' with { type: 'json' }

// Same 24 fps effect for the live pet and the local review reel.
export function shine(host, width, i, clinkAt, reduced = false) {
  const elapsed = i - clinkAt
  const [x, , rim] = cup[i]
  if (clinkAt < 0) {
    if (i < 26 || i > 114) return
  } else if (elapsed < 0 || elapsed >= 19) return
  if (reduced && clinkAt < 0) return
  const hit = clinkAt >= 0
  const t = hit ? elapsed / 19 : ((i - 26) % 32) / 32
  const s = width / 768
  host.save()
  host.scale(s, s)
  host.translate(x - 2, rim - 3)
  host.scale(0.52, 0.52)
  host.lineCap = 'round'
  host.lineJoin = 'round'
  host.globalAlpha = hit ? 1 - t * t : 0.52 + 0.44 * Math.sin(t * Math.PI)
  if (hit && !reduced) {
    host.beginPath()
    host.arc(0, 0, 20 + 77 * t, 0, Math.PI * 2)
    host.lineWidth = 6 * (1 - t)
    host.strokeStyle = '#ffefa3'
    host.stroke()
  }
  const count = hit ? 6 : 1
  for (let k = 0; k < count; ++k) {
    const a = (k * Math.PI) / 3 + 0.26
    const radius = hit ? 46 + (reduced ? 0 : 43 * t) : 0
    const dx = hit ? radius * Math.cos(a) : 53
    const dy = hit ? radius * Math.sin(a) : -9
    const d = hit ? (k % 2 === 0 ? 23 : 15) * (1 - t * t) : 11 + 8 * Math.sin(t * Math.PI)
    host.beginPath()
    for (let j = 0; j < 8; ++j) {
      const angle = (j * Math.PI) / 4
      const len = j % 2 === 0 ? d : d * 0.31
      host.lineTo(dx + len * Math.cos(angle), dy + len * Math.sin(angle) * 1.25)
    }
    host.closePath()
    host.lineWidth = 3
    host.strokeStyle = '#a86049'
    host.stroke()
    host.fillStyle = '#fff4b5'
    host.fill()
  }
  host.restore()
}
