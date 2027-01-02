import sleepTrack from './sleep-track.json' with { type: 'json' }

// Original vector canvas overlays (768x768 coordinate space, scaled to canvas width):
// 1. Sleep orbiting 3 cocktail glasses (with wake scatter burst)
// 2. Dizzy orbiting 3 golden stars (reusing the same 3D perspective orbit math)
// 3. Timed drink-request bouncing mini cocktail glass prompt (with hit test)

// Iconic luminous pink crystal shot/tumbler glass matching 正面.png & game lore
function drawCocktailGlass(ctx, x, y, sc, alpha, tilt = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(tilt)
  ctx.scale(sc, sc)
  ctx.globalAlpha = alpha
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  // Soft rosy luminous halo behind the glass
  const halo = ctx.createRadialGradient(0, -2, 3, 0, -2, 22)
  halo.addColorStop(0, 'rgba(255, 86, 152, 0.38)')
  halo.addColorStop(0.55, 'rgba(255, 145, 192, 0.16)')
  halo.addColorStop(1, 'rgba(255, 145, 192, 0)')
  ctx.beginPath()
  ctx.arc(0, -2, 22, 0, Math.PI * 2)
  ctx.fillStyle = halo
  ctx.fill()

  // Outer crystal glass body (slightly flared thick-bottom shot tumbler like 正面.png)
  ctx.beginPath()
  ctx.moveTo(-12.5, -16)
  ctx.lineTo(-9.2, 13.5)
  ctx.quadraticCurveTo(0, 16.8, 9.2, 13.5)
  ctx.lineTo(12.5, -16)
  ctx.closePath()
  ctx.fillStyle = 'rgba(255, 240, 247, 0.34)'
  ctx.fill()

  // Heavy clear glass base block at bottom
  ctx.beginPath()
  ctx.moveTo(-9.4, 8.8)
  ctx.quadraticCurveTo(0, 11.4, 9.4, 8.8)
  ctx.lineTo(9.0, 13.5)
  ctx.quadraticCurveTo(0, 16.6, -9.0, 13.5)
  ctx.closePath()
  ctx.fillStyle = 'rgba(255, 228, 240, 0.72)'
  ctx.fill()

  // Luminous ruby-pink cocktail liquid inside
  const liq = ctx.createLinearGradient(0, -10.5, 0, 10)
  liq.addColorStop(0, '#ff6aa8')
  liq.addColorStop(0.45, '#ff2d78')
  liq.addColorStop(1, '#d8155d')
  ctx.beginPath()
  ctx.moveTo(-10.6, -9.6)
  ctx.quadraticCurveTo(0, -7.2, 10.6, -9.6)
  ctx.lineTo(8.3, 8.6)
  ctx.quadraticCurveTo(0, 11.0, -8.3, 8.6)
  ctx.closePath()
  ctx.fillStyle = liq
  ctx.fill()

  // Bright pink liquid meniscus surface
  ctx.beginPath()
  ctx.ellipse(0, -9.6, 10.5, 2.5, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#ffc0dc'
  ctx.fill()

  // Tiny fizz sparkles inside liquid
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.beginPath()
  ctx.arc(3.6, -3.5, 1.7, 0, Math.PI * 2)
  ctx.arc(-2.5, 2.2, 1.2, 0, Math.PI * 2)
  ctx.fill()

  // Crisp anime glass body outline
  ctx.beginPath()
  ctx.moveTo(-12.5, -16)
  ctx.lineTo(-9.2, 13.5)
  ctx.quadraticCurveTo(0, 16.8, 9.2, 13.5)
  ctx.lineTo(12.5, -16)
  ctx.strokeStyle = '#471a33'
  ctx.lineWidth = 2.4
  ctx.stroke()

  // Top crystal glass rim ellipse
  ctx.beginPath()
  ctx.ellipse(0, -16, 12.5, 3.0, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 248, 252, 0.45)'
  ctx.fill()
  ctx.strokeStyle = '#471a33'
  ctx.lineWidth = 2.1
  ctx.stroke()

  // Crisp vertical white specular reflection along left crystal wall
  ctx.beginPath()
  ctx.moveTo(-8.4, -12.5)
  ctx.lineTo(-6.3, 7.5)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)'
  ctx.lineWidth = 2.1
  ctx.stroke()

  // Subtle top-right rim glint star
  ctx.beginPath()
  ctx.arc(7.6, -15.5, 1.6, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()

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

export function sleepHeadAnchor(frameIndex, skinId = 'fan') {
  if (skinId === 'original') return [384, 152]
  if (skinId === 'goddess') return [384, 134]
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
  const rx = kind === 'stars' ? 112 : 106
  const ry = kind === 'stars' ? 24 : 23
  const items = orbitItems(cx, cy, rx, ry, angle, 3, scatter)
  ctx.save()
  ctx.scale(s, s)
  for (const it of items) {
    const a = Math.max(0, Math.min(1, it.alpha * fade))
    if (kind === 'glasses') {
      const tilt = reduced ? 0.08 : Math.sin(it.a * 2) * 0.14
      drawCocktailGlass(ctx, it.x, it.y, it.sc * 1.38, a, tilt)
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

  // Mini pink crystal glass inside badge
  drawCocktailGlass(ctx, cx, cy + 2, 1.55 * pulse, 1, -0.06)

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

function drawMiniHeart(ctx, x, y, sc, alpha, color = '#ff4d8f') {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(sc, sc)
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.moveTo(0, 6)
  ctx.bezierCurveTo(-12, -4, -10, -14, 0, -6)
  ctx.bezierCurveTo(10, -14, 12, -4, 0, 6)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.lineWidth = 1.6
  ctx.strokeStyle = '#fff0f6'
  ctx.stroke()
  ctx.restore()
}

// Bespoke lightweight canvas particle accents to differentiate shared poses on original & goddess skins
export function drawSkinActionAccent(ctx, width, kind, nowMs, reduced = false) {
  if (reduced || !kind) return
  const s = width / 768
  const t = nowMs * 0.001
  ctx.save()
  ctx.scale(s, s)
  if (kind === 'originalHeart') {
    const seeds = [
      [518, 220, 0.0, 0.65, 1.05, '#ff4588'],
      [482, 240, 0.28, 0.58, 0.85, '#ff85b3'],
      [545, 250, 0.56, 0.72, 0.92, '#ff2d75'],
      [300, 210, 0.16, 0.55, 0.8, '#ff6ea3'],
      [455, 195, 0.75, 0.62, 0.78, '#ffb0d0'],
    ]
    for (const [bx, by, ph, sp, sc, col] of seeds) {
      const p = (t * sp + ph) % 1
      const x = bx + Math.sin(t * 2.8 + ph * 12) * 18
      const y = by - p * 120
      const a = Math.sin(p * Math.PI) * 0.92
      if (a > 0.05) drawMiniHeart(ctx, x, y, sc * (0.75 + 0.35 * Math.sin(p * Math.PI)), a, col)
    }
  } else if (kind === 'originalCheers') {
    const cx = 215
    const cy = 162
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.95 + i * 0.17) % 1
      const ang = -Math.PI * 0.85 + (i / 5) * Math.PI * 1.15
      const r = 18 + p * 68
      const a = Math.sin(p * Math.PI) * 0.95
      if (a > 0.05) drawFourPointStar(ctx, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 8.5 * (1 - p * 0.45), a)
    }
  } else if (kind === 'goddessBless') {
    const seeds = [
      [250, 340, 0.0, 0.55, 12],
      [518, 340, 0.18, 0.52, 12],
      [310, 290, 0.36, 0.6, 10],
      [458, 290, 0.54, 0.58, 10],
      [384, 260, 0.72, 0.65, 13],
      [210, 300, 0.88, 0.48, 9],
      [558, 300, 0.42, 0.48, 9],
    ]
    for (const [bx, by, ph, sp, r] of seeds) {
      const p = (t * sp + ph) % 1
      const x = bx + Math.sin(t * 2.0 + ph * 9) * 24
      const y = by - p * 165
      const a = Math.sin(p * Math.PI) * 0.95
      if (a > 0.05) drawFourPointStar(ctx, x, y, r * (0.65 + 0.4 * Math.sin(p * Math.PI)), a)
    }
  }
  ctx.restore()
}
