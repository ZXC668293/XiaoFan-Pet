import { type Ctx, grad, fog, ell, rand, tw, rect } from '../character/paint'
// Static layer, excluded from the transparent PNG.
export function night(c: Ctx, w: number, h: number) {
  const k = h / 640
  const width = w / k
  c.save()
  c.scale(k, k)
  rect(c, 0, 0, width, 640, grad(c, 0, 0, 0, 570, '#242348', '#413772', '#665491', '#b574ac', '#f698ad'))
  rect(c, 0, 0, width, 640, fog(c, width * 0.64, 545, 470, '#ffba9a9e', '#ffb48c00'))
  for (let i = 0; i < 132; i++) {
    const r = rand(14 * i)
    c.globalAlpha = 0.24 + rand(i + 1) * 0.63
    const x = rand(i + 334) * width,
      y = rand(i + 221) * 423
    if (i % 11 === 0) tw(c, x, y, 2 + r * 5, '#ffdfbd')
    else ell(c, x, y, 0.4 + r, 0.4 + r, '#fff1ef')
  }
  c.globalAlpha = 1
  const mx = width * 0.815,
    my = 138
  rect(c, 0, 0, width, 640, fog(c, mx, my, 108, '#ffddaa32', '#ffddaa00'))
  c.save()
  c.translate(mx, my)
  c.rotate(-0.39)
  c.beginPath()
  c.arc(0, 0, 31, 0.23, 4.25)
  c.bezierCurveTo(-24, 5, 6, 22, 31 * Math.cos(0.23), 31 * Math.sin(0.23))
  c.fillStyle = '#ffebcd'
  c.fill()
  c.restore()
  tw(c, mx + 15, my - 19, 7, '#fff5d7')
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(width * [0.2, 0.94, 0.09, 0.74][i], [185, 300, 378, 226][i])
    c.rotate(-0.39)
    rect(c, 0, 0, 120, 1, grad(c, 0, 0, 120, 0, '#ffefd5ad', '#ffeeee00'))
    tw(c, 0, 0, 3.2, '#fff7da')
    c.restore()
  }
  for (let i = 0; i < 40; i++) {
    const x = rand(i + 68) * width,
      y = 340 + rand(i + 91) * 144
    ell(c, x, y, 30 + rand(i) * 134, rand(i * 15) * 1.76, '#ffd7ce24')
  }
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    c.moveTo(0, 640)
    for (let x = 0; x <= width + 6; x += 6) {
      const y =
        505 +
        i * 27 +
        22 * Math.sin(0.011 * x + i) +
        9 * Math.sin(0.019 * x - 2 * i) +
        6 * Math.sin(0.026 * x) -
        rand(4 * x + i) * 2
      c.lineTo(x, y)
    }
    c.lineTo(width, 640)
    c.fillStyle = ['#835989', '#5a497c', '#46386b'][i]
    c.fill()
  }
  for (let layer = 0; layer < 2; layer++) {
    let x = -13
    for (let i = 1; x < width; i++) {
      const u = i + layer * 130,
        b = 11 + rand(u) * 38
      const y = 495 + layer * 40 + rand(7 * u) * 63 - 24 * Math.cos((x / width) * Math.PI * 2)
      const color = layer ? '#2d2853' : '#504072'
      rect(c, x, y, b, 190, color)
      if (i % 7 == 0) {
        rect(c, x + 3, y - 6, b * 0.53, 7, color)
        rect(c, x + 5, y - 20, 2, 18, color)
        ell(c, x + 6, y - 20, 1, 1, '#f69aa6')
      }
      for (let dx = 4; dx < b - 4; dx += 6)
        for (let dy = y + 6; dy < 575; dy += 9) {
          const r = rand(dx * 53 + dy + u)
          if (r > 0.65) rect(c, x + dx, dy, 3, 4, r > 0.88 ? '#ffcb9fce' : '#ffadc463')
        }
      x += b - 0.2
    }
  }
  rect(c, 0, 569.6, width, 71, grad(c, 0, 569, 0, 640, '#39305a', '#25213f'))
  rect(c, 0, 569.6, width, 2, '#ffd9f78c')
  rect(c, 0, 573, width, 1, '#100e2b66')
  rect(c, 0, 575, width, 65, fog(c, width / 2, 591, 291, '#ad8fff26', '#b68afd00'))
  c.restore()
}
