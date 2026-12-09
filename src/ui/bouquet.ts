import { rng } from '../world/tex'

export interface BouquetOpts { palette: string[]; count: number; wrap: [string, string]; ribbon: string; seed: number }

function lighten(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  const f = (c: number) => Math.round(c + (255 - c) * amt)
  return `rgb(${f(r)},${f(g)},${f(b)})`
}

function flower(g: CanvasRenderingContext2D, x: number, y: number, R: number, color: string, kind: number, r: () => number) {
  g.save()
  g.translate(x, y)
  g.rotate((r() - 0.5) * 0.8)
  g.shadowColor = color
  g.shadowBlur = R * 0.6
  const petal = (len: number, wid: number, ang: number, c1: string, c2: string) => {
    g.save()
    g.rotate(ang)
    const grd = g.createLinearGradient(0, 0, 0, -len)
    grd.addColorStop(0, c1)
    grd.addColorStop(1, c2)
    g.fillStyle = grd
    g.beginPath()
    g.moveTo(0, 0)
    g.bezierCurveTo(wid, -len * 0.25, wid * 1.1, -len * 0.8, 0, -len)
    g.bezierCurveTo(-wid * 1.1, -len * 0.8, -wid, -len * 0.25, 0, 0)
    g.fill()
    g.restore()
  }
  const tip = lighten(color, 0.45)
  if (kind === 0) {
    const n = 14
    for (let i = 0; i < n; i++) petal(R, R * 0.16, (i / n) * Math.PI * 2, color, tip)
    g.shadowBlur = 0
    g.fillStyle = '#f6d27a'
    g.beginPath(); g.arc(0, 0, R * 0.26, 0, Math.PI * 2); g.fill()
  } else if (kind === 1) {
    for (let L = 0; L < 3; L++) {
      const n = 6 - L
      for (let i = 0; i < n; i++) petal(R * (1 - L * 0.25), R * (0.5 - L * 0.08), (i / n) * Math.PI * 2 + L * 0.5, lighten(color, L * 0.1), tip)
    }
    g.strokeStyle = tip
    g.lineWidth = 1.5
    g.beginPath()
    for (let a = 0; a < 12; a += 0.2) g.lineTo(Math.cos(a) * a * R * 0.025, Math.sin(a) * a * R * 0.025)
    g.stroke()
  } else if (kind === 2) {
    petal(R * 1.05, R * 0.5, -0.45, color, tip)
    petal(R * 1.05, R * 0.5, 0.45, color, tip)
    petal(R * 1.15, R * 0.55, 0, lighten(color, 0.15), tip)
  } else {
    for (let i = 0; i < 5; i++) petal(R, R * 0.34, (i / 5) * Math.PI * 2, color, tip)
    g.shadowBlur = 0
    g.fillStyle = '#fff6cf'
    g.beginPath(); g.arc(0, 0, R * 0.14, 0, Math.PI * 2); g.fill()
  }
  g.restore()
}

export function drawBouquet(c: HTMLCanvasElement, o: BouquetOpts) {
  const g = c.getContext('2d')!
  const W = c.width, H = c.height
  const r = rng(o.seed)
  const bg = g.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#0a0820')
  bg.addColorStop(1, '#1c1240')
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < 120; i++) {
    g.fillStyle = `rgba(230,220,255,${0.2 + r() * 0.6})`
    g.beginPath(); g.arc(r() * W, r() * H, r() * 1.6, 0, Math.PI * 2); g.fill()
  }
  const halo = g.createRadialGradient(W / 2, H * 0.38, 10, W / 2, H * 0.38, W * 0.55)
  halo.addColorStop(0, 'rgba(183,156,255,0.32)')
  halo.addColorStop(1, 'rgba(183,156,255,0)')
  g.fillStyle = halo
  g.fillRect(0, 0, W, H)
  const tie = { x: W / 2, y: H * 0.7 }
  // back wrap
  const wg = g.createLinearGradient(0, H * 0.3, 0, H * 0.9)
  wg.addColorStop(0, o.wrap[0])
  wg.addColorStop(1, o.wrap[1])
  g.fillStyle = wg
  g.beginPath()
  g.moveTo(W * 0.12, H * 0.34)
  g.quadraticCurveTo(W / 2, H * 0.22, W * 0.88, H * 0.34)
  g.lineTo(W / 2 + 18, H * 0.9)
  g.lineTo(W / 2 - 18, H * 0.9)
  g.closePath()
  g.fill()
  // flower positions
  const pts: { x: number; y: number; R: number; col: string; kind: number }[] = []
  for (let i = 0; i < o.count; i++) {
    const t = (i + 0.5) / o.count
    const a = i * 2.39996
    const rad = Math.sqrt(t) * W * 0.27
    pts.push({ x: W / 2 + Math.cos(a) * rad, y: H * 0.36 + Math.sin(a) * rad * 0.72, R: W * (0.06 + r() * 0.035), col: o.palette[Math.floor(r() * o.palette.length)], kind: Math.floor(r() * 4) })
  }
  pts.sort((a, b) => a.y - b.y)
  // stems
  g.lineCap = 'round'
  for (const p of pts) {
    g.strokeStyle = '#1f6f57'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(p.x, p.y)
    g.quadraticCurveTo((p.x + tie.x) / 2 + (r() - 0.5) * 20, (p.y + tie.y) / 2, tie.x + (r() - 0.5) * 14, tie.y + 60)
    g.stroke()
  }
  for (let i = 0; i < 9; i++) {
    g.save()
    g.translate(W / 2 + (r() - 0.5) * W * 0.5, H * 0.48 + r() * H * 0.08)
    g.rotate((r() - 0.5) * 2.4)
    g.fillStyle = r() < 0.5 ? '#1f6f57' : '#2f9a73'
    g.beginPath(); g.ellipse(0, 0, 9, 30, 0, 0, Math.PI * 2); g.fill()
    g.restore()
  }
  for (const p of pts) flower(g, p.x, p.y, p.R, p.col, p.kind, r)
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(255,255,255,0.85)'
    g.beginPath(); g.arc(W / 2 + (r() - 0.5) * W * 0.62, H * 0.36 + (r() - 0.5) * H * 0.32, 1.5 + r() * 2.5, 0, Math.PI * 2); g.fill()
  }
  // front wrap
  const fg = g.createLinearGradient(W * 0.2, 0, W * 0.8, 0)
  fg.addColorStop(0, o.wrap[1])
  fg.addColorStop(0.5, o.wrap[0])
  fg.addColorStop(1, o.wrap[1])
  g.fillStyle = fg
  g.beginPath()
  g.moveTo(W * 0.2, H * 0.5)
  g.quadraticCurveTo(W / 2, H * 0.58, W * 0.8, H * 0.5)
  g.lineTo(W / 2 + 14, H * 0.92)
  g.lineTo(W / 2 - 14, H * 0.92)
  g.closePath()
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,0.12)'
  g.lineWidth = 1.5
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W / 2 + s * W * 0.16, H * 0.53); g.lineTo(W / 2 + s * 4, H * 0.9); g.stroke() }
  // ribbon
  g.fillStyle = o.ribbon
  g.shadowColor = o.ribbon
  g.shadowBlur = 12
  for (const s of [-1, 1]) {
    g.save(); g.translate(tie.x, tie.y); g.rotate(s * 0.5)
    g.beginPath(); g.ellipse(s * 26, -6, 28, 13, 0, 0, Math.PI * 2); g.fill(); g.restore()
    g.beginPath(); g.moveTo(tie.x, tie.y); g.quadraticCurveTo(tie.x + s * 20, tie.y + 50, tie.x + s * 34, tie.y + 90); g.lineTo(tie.x + s * 22, tie.y + 88); g.quadraticCurveTo(tie.x + s * 10, tie.y + 50, tie.x, tie.y + 6); g.fill()
  }
  g.beginPath(); g.arc(tie.x, tie.y, 10, 0, Math.PI * 2); g.fill()
  g.shadowBlur = 0
  g.fillStyle = '#efe7ff'
  g.textAlign = 'center'
  g.font = `italic 600 ${Math.round(W * 0.075)}px "Cormorant Garamond", serif`
  g.fillText('for Marissa', W / 2, H * 0.965)
}
