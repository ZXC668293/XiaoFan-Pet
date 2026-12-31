import sleepTrack from './sleep-track.json' with { type: 'json' }

// Original vector canvas overlays (768x768 coordinate space, scaled to canvas width):
// 1. Sleep orbiting 3 cocktail glasses (with wake scatter burst)
// 2. Dizzy orbiting 3 golden stars (reusing the same 3D perspective orbit math)
// 3. Timed drink-request bouncing mini cocktail glass prompt (with hit test)

function drawCocktailGlass(ctx, x, y, sc, alpha) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(sc, sc)
  ctx.globalAlpha = alpha
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // Soft warm glow behind glass
  ctx.beginPath()
  ctx.arc(0, -6, 17, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 165, 200, 0.22)'
  ctx.fill()

  // Pink cocktail liquid inside V-bowl
  ctx.beginPath()
  ctx.moveTo(-11, -13)
  ctx.quadraticCurveTo(0, -10.5, 11, -13)
  ctx.lineTo(1.5, -1)
  ctx.lineTo(-1.5, -1)
  ctx.closePath()
  ctx.fillStyle = '#ff6b9f'
  ctx.fill()

  // Liquid surface meniscus highlight
  ctx.beginPath()
  ctx.ellipse(0, -13, 11, 2.5, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#ffb8d4'
  ctx.fill()

  // Cute tiny bubble inside liquid
  ctx.beginPath()
  ctx.arc(3.5, -8.5, 1.8, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.fill()

  // Glass V-bowl outline
  ctx.beginPath()
  ctx.moveTo(-13.5, -17)
  ctx.lineTo(-1.5, 0)
  ctx.lineTo(1.5, 0)
  ctx.lineTo(13.5, -17)
  ctx.strokeStyle = '#52223d'
  ctx.lineWidth = 2.6
  ctx.stroke()

  // Glass rim ellipse
  ctx.beginPath()
  ctx.ellipse(0, -17, 13.5, 3, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 245, 250, 0.35)'
  ctx.fill()
  ctx.strokeStyle = '#52223d'
  ctx.lineWidth = 2.2
  ctx.stroke()

  // Stem & base
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(0, 13)
  ctx.strokeStyle = '#52223d'
  ctx.lineWidth = 2.6
  ctx.stroke()

  ctx.beginPath()
  ctx.ellipse(0, 13.5, 8.5, 2.6, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#ffe9f2'
  ctx.fill()
  ctx.strokeStyle = '#52223d'
  ctx.lineWidth = 2.2
  ctx.stroke()

  // White specular highlight streak on glass bowl
  ctx.beginPath()
  ctx.moveTo(-9, -14.5)
  ctx.lineTo(-3.5, -5.5)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.restore()
}

function drawStar(ctx, x, y, sc, alpha, spin = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(sc, sc)
  ctx.rotate(spin)
  ctx.globalAlpha = alpha
  ctx.lineJoin = 'round'
  ctx.beginPath()
  const spikes = 5
  const outer = 16
  const inner = 7.2
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner
    const a = (i * Math.PI) / spikes - Math.PI / 2
    const px = Math.cos(a) * r
    const py = Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = '#ffd966'
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = '#6b2f3d'
  ctx.stroke()

  // Inner bright glint
  ctx.beginPath()
  ctx.arc(-3, -3, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = '#fffce0'
  ctx.fill()
  ctx.restore()
}

// Compute 3 orbiting items sorted back-to-front by sin(angle)
function orbitItems(cx, cy, rx, ry, baseAngle, count, scatter = 0) {
  const items = []
  for (let k = 0; k < count; k++) {
    const a = baseAngle + (k * Math.PI * 2) / count
    const depth = Math.sin(a) // -1 = back, +1 = front
    const rMul = 1 + scatter * 1.45
    const x = cx + Math.cos(a) * rx * rMul
    const y = cy + depth * ry * rMul - scatter * 48
    const sc = (0.8 + 0.34 * ((depth + 1) * 0.5)) * (1 - scatter * 0.35)
    const alpha = (0.56 + 0.44 * ((depth + 1) * 0.5)) * (1 - scatter)
    items.push({ x, y, depth, sc, alpha, a })
  }
  items.sort((p, q) => p.depth - q.depth)
  return items
}

export function sleepHeadAnchor(frameIndex) {
  const list = sleepTrack.frames
  if (!list || !list.length) return [384, 72]
  const idx = ((Math.round(frameIndex) % list.length) + list.length) % list.length
  return list[idx]
}

export function drawOrbit(ctx, width, opts) {
  const {
    kind, // 'glasses' | 'stars'
    cx,
    cy,
    nowMs,
    periodMs = 3000,
    fade = 1,
    scatter = 0,
    reduced = false,
  } = opts
  if (fade <= 0.01 || scatter >= 0.99) return
  const s = width / 768
  const angle = reduced ? 0.55 : ((nowMs % periodMs) / periodMs) * Math.PI * 2
  const rx = kind === 'stars' ? 112 : 98
  const ry = kind === 'stars' ? 24 : 21
  const items = orbitItems(cx, cy, rx, ry, angle, 3, scatter)
  ctx.save()
  ctx.scale(s, s)
  for (const it of items) {
    const a = Math.max(0, Math.min(1, it.alpha * fade))
    if (kind === 'glasses') {
      drawCocktailGlass(ctx, it.x, it.y, it.sc * 1.15, a)
    } else {
      drawStar(ctx, it.x, it.y, it.sc * 1.15, a, reduced ? 0 : it.a * 1.5)
    }
  }
  ctx.restore()
}

// Drink request floating prompt in 768x768 space
export const DRINK_PROMPT_POS = { x: 548, y: 158, r: 58 }

export function drawDrinkPrompt(ctx, width, nowMs, progress = 0, reduced = false) {
  const s = width / 768
  const bob = reduced ? 0 : Math.sin(nowMs * 0.0075) * 10
  const pulse = reduced ? 1 : 1 + Math.sin(nowMs * 0.009) * 0.06
  const cx = DRINK_PROMPT_POS.x
  const cy = DRINK_PROMPT_POS.y + bob

  ctx.save()
  ctx.scale(s, s)

  // Soft badge circle
  ctx.beginPath()
  ctx.arc(cx, cy, 44 * pulse, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(28, 18, 34, 0.86)'
  ctx.fill()
  ctx.lineWidth = 4
  ctx.strokeStyle = '#ff8fb1'
  ctx.stroke()

  // Countdown arc (remaining time = 1 - progress)
  const rem = Math.max(0, Math.min(1, 1 - progress))
  if (rem > 0.01) {
    ctx.beginPath()
    ctx.arc(cx, cy, 49 * pulse, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rem)
    ctx.strokeStyle = '#ffd1e3'
    ctx.lineWidth = 4.5
    ctx.lineCap = 'round'
    ctx.stroke()
  }

  // Mini glass inside badge
  drawCocktailGlass(ctx, cx, cy + 4, 1.48 * pulse, 1)

  // Tiny sparkle dot
  ctx.beginPath()
  ctx.arc(cx + 22, cy - 20, 4.5, 0, Math.PI * 2)
  ctx.fillStyle = '#fff3b0'
  ctx.fill()

  ctx.restore()
}

export function hitDrinkPrompt(x, y, w) {
  const px = (x * 768) / w
  const py = (y * 768) / w
  return Math.hypot(px - DRINK_PROMPT_POS.x, py - DRINK_PROMPT_POS.y) <= DRINK_PROMPT_POS.r
}

// Sacred divine aura & celestial rays for the Fertility Goddess skin (768x768 space)
export function drawGoddessAuraBack(ctx, width, nowMs, reduced = false) {
  const s = width / 768
  const t = reduced ? 0 : nowMs * 0.001
  const pulse = reduced ? 1 : 0.92 + 0.08 * Math.sin(t * 1.6)
  const cx = 384
  const cy = 225

  ctx.save()
  ctx.scale(s, s)

  // Soft divine golden radiance behind head & shoulders
  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 235 * pulse)
  grad.addColorStop(0, 'rgba(255, 244, 200, 0.42)')
  grad.addColorStop(0.42, 'rgba(255, 218, 128, 0.22)')
  grad.addColorStop(0.76, 'rgba(244, 198, 118, 0.07)')
  grad.addColorStop(1, 'rgba(255, 224, 145, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, 235 * pulse, 0, Math.PI * 2)
  ctx.fill()

  // Slow-rotating celestial sunburst rays & concentric filigree rings
  ctx.save()
  ctx.translate(cx, cy - 18)
  ctx.rotate(t * 0.14)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12
    const rIn = i % 2 === 0 ? 96 : 108
    const rOut = i % 2 === 0 ? 182 : 148
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn)
    ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut)
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 228, 148, 0.42)' : 'rgba(255, 240, 190, 0.28)'
    ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.5
    ctx.lineCap = 'round'
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(0, 0, 134, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255, 224, 142, 0.34)'
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.beginPath()
  ctx.setLineDash([7, 9])
  ctx.arc(0, 0, 154, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255, 238, 186, 0.30)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()

  ctx.restore()
}

function drawFourPointStar(ctx, x, y, r, alpha) {
  ctx.save()
  ctx.translate(x, y)
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.quadraticCurveTo(0, 0, r, 0)
  ctx.quadraticCurveTo(0, 0, 0, r)
  ctx.quadraticCurveTo(0, 0, -r, 0)
  ctx.quadraticCurveTo(0, 0, 0, -r)
  ctx.closePath()
  ctx.fillStyle = '#fff5c8'
  ctx.fill()
  ctx.restore()
}

export function drawGoddessAuraFront(ctx, width, nowMs, reduced = false) {
  if (reduced) return
  const s = width / 768
  const t = nowMs * 0.001
  ctx.save()
  ctx.scale(s, s)
  const seeds = [
    [225, 0.1, 0.42, 9],
    [545, 0.35, 0.36, 8],
    [268, 0.62, 0.31, 7],
    [504, 0.82, 0.46, 10],
    [320, 0.24, 0.28, 6.5],
    [452, 0.54, 0.38, 7.5],
    [384, 0.72, 0.33, 8.5],
  ]
  for (const [bx, phase, speed, r] of seeds) {
    const p = (t * speed + phase) % 1
    const x = bx + Math.sin(t * 1.4 + phase * 10) * 16
    const y = 630 - p * 490
    const alpha = Math.sin(p * Math.PI) * 0.82
    if (alpha > 0.04) drawFourPointStar(ctx, x, y, r * (0.7 + 0.3 * Math.sin(p * Math.PI)), alpha)
  }
  ctx.restore()
}
