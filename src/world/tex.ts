import * as THREE from 'three'

export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

export function glowTexture(size = 64) {
  const [c, g] = canvas(size, size)
  const r = size / 2
  const grd = g.createRadialGradient(r, r, 0, r, r, r)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.2, 'rgba(255,255,255,0.55)')
  grd.addColorStop(0.5, 'rgba(255,255,255,0.12)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(c)
}

export function sparkleTexture(size = 128) {
  const [c, g] = canvas(size, size)
  const r = size / 2
  const grd = g.createRadialGradient(r, r, 0, r, r, r * 0.5)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.3, 'rgba(255,255,255,0.35)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, size, size)
  g.globalCompositeOperation = 'lighter'
  for (const [len, wid] of [[r * 0.95, 3], [r * 0.55, 2]] as const) {
    for (let k = 0; k < 2; k++) {
      g.save()
      g.translate(r, r)
      g.rotate(k * Math.PI / 2 + (wid === 2 ? Math.PI / 4 : 0))
      const lg = g.createLinearGradient(-len, 0, len, 0)
      lg.addColorStop(0, 'rgba(255,255,255,0)')
      lg.addColorStop(0.5, 'rgba(255,255,255,0.95)')
      lg.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = lg
      g.beginPath()
      g.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2)
      g.fill()
      g.restore()
    }
  }
  return new THREE.CanvasTexture(c)
}

export function moonTexture(cat: boolean) {
  const S = 256
  const [c, g] = canvas(S, S)
  const cx = S / 2, cy = S / 2 + (cat ? 14 : 0), R = cat ? 88 : 100
  if (cat) {
    g.fillStyle = '#f4ecff'
    for (const s of [-1, 1]) {
      g.beginPath()
      g.moveTo(cx + s * 30, cy - R + 18)
      g.lineTo(cx + s * 70, cy - R - 34)
      g.lineTo(cx + s * 84, cy - R + 44)
      g.closePath()
      g.fill()
    }
  }
  const grd = g.createRadialGradient(cx - 22, cy - 26, 10, cx, cy, R)
  grd.addColorStop(0, '#fffaf0')
  grd.addColorStop(0.7, '#e9e0ff')
  grd.addColorStop(1, '#cbbcf5')
  g.fillStyle = grd
  g.beginPath()
  g.arc(cx, cy, R, 0, Math.PI * 2)
  g.fill()
  const r = rng(7)
  g.save()
  g.beginPath()
  g.arc(cx, cy, R, 0, Math.PI * 2)
  g.clip()
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, d = r() * R * 0.85, s = 5 + r() * 16
    g.fillStyle = `rgba(150,130,200,${0.12 + r() * 0.16})`
    g.beginPath()
    g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s, 0, Math.PI * 2)
    g.fill()
  }
  g.restore()
  if (cat) {
    g.strokeStyle = '#5a4688'
    g.lineWidth = 5
    g.lineCap = 'round'
    for (const s of [-1, 1]) {
      g.beginPath()
      g.arc(cx + s * 32, cy - 6, 13, Math.PI * 0.15, Math.PI * 0.85)
      g.stroke()
    }
    g.beginPath()
    g.arc(cx - 8, cy + 22, 8, 0, Math.PI)
    g.arc(cx + 8, cy + 22, 8, 0, Math.PI)
    g.stroke()
    g.fillStyle = 'rgba(255,140,190,0.45)'
    for (const s of [-1, 1]) {
      g.beginPath()
      g.ellipse(cx + s * 52, cy + 16, 13, 8, 0, 0, Math.PI * 2)
      g.fill()
    }
  }
  return new THREE.CanvasTexture(c)
}

export function treeTexture(seed: number, W: number, H: number) {
  const [c, g] = canvas(W, H)
  const r = rng(seed)
  g.fillStyle = '#fff'
  g.strokeStyle = '#fff'
  g.lineCap = 'round'
  g.lineJoin = 'round'
  const leafy = r() < 0.6
  const ends: [number, number][] = []
  const branch = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
    const segs = 5
    let cx = x, cy = y, a = ang
    for (let i = 0; i < segs; i++) {
      a += (r() - 0.5) * 0.42
      const nx = cx + Math.sin(a) * len / segs
      const ny = cy - Math.cos(a) * len / segs
      g.lineWidth = Math.max(1, w * (1 - (i / segs) * 0.38))
      g.beginPath()
      g.moveTo(cx, cy)
      g.lineTo(nx, ny)
      g.stroke()
      cx = nx
      cy = ny
    }
    if (depth > 0 && len > 6) {
      const n = r() < 0.35 ? 3 : 2
      for (let k = 0; k < n; k++) {
        const spread = (k - (n - 1) / 2) * (0.55 + r() * 0.4)
        branch(cx, cy, a + spread + (r() - 0.5) * 0.3, len * (0.6 + r() * 0.18), w * 0.64, depth - 1)
      }
    } else ends.push([cx, cy])
  }
  // roots
  for (let k = 0; k < 4; k++) {
    g.lineWidth = W * 0.03
    g.beginPath()
    g.moveTo(W / 2, H - 4)
    g.quadraticCurveTo(W / 2 + (r() - 0.5) * W * 0.3, H - 2, W / 2 + (r() - 0.5) * W * 0.5, H)
    g.stroke()
  }
  branch(W / 2, H, (r() - 0.5) * 0.15, H * 0.34, W * 0.075, 6)
  if (leafy) {
    for (const [x, y] of ends) {
      const n = 3 + Math.floor(r() * 4)
      for (let i = 0; i < n; i++) {
        g.beginPath()
        g.arc(x + (r() - 0.5) * W * 0.09, y + (r() - 0.5) * W * 0.07, W * (0.012 + r() * 0.03), 0, Math.PI * 2)
        g.fill()
      }
    }
  }
  // hanging moss strands
  g.lineWidth = 1.4
  for (const [x, y] of ends) {
    if (r() < 0.22) {
      const L = 10 + r() * H * 0.08
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x + (r() - 0.5) * 6, y + L / 2, x + (r() - 0.5) * 4, y + L)
      g.stroke()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 2
  return t
}

export function wingTexture() {
  const S = 128
  const [c, g] = canvas(S, S)
  // uv maps wing space x 0..1 (outward), y -0.6..0.6 → centre
  const grd = g.createRadialGradient(0, S / 2, 4, 0, S / 2, S)
  grd.addColorStop(0, 'rgba(255,255,255,0.55)')
  grd.addColorStop(0.55, 'rgba(255,255,255,0.95)')
  grd.addColorStop(1, 'rgba(255,255,255,1)')
  g.fillStyle = grd
  g.fillRect(0, 0, S, S)
  g.strokeStyle = 'rgba(30,10,60,0.55)'
  g.lineWidth = 1.5
  for (let i = 0; i < 7; i++) {
    const a = -1.1 + i * 0.36
    g.beginPath()
    g.moveTo(0, S / 2)
    g.quadraticCurveTo(S * 0.4 * Math.cos(a), S / 2 + S * 0.3 * Math.sin(a), S * Math.cos(a), S / 2 + S * 0.8 * Math.sin(a))
    g.stroke()
  }
  g.fillStyle = 'rgba(255,255,255,1)'
  for (const [x, y, s] of [[0.72, 0.22, 7], [0.82, 0.4, 5], [0.7, 0.78, 6], [0.55, 0.12, 4]] as const) {
    g.beginPath()
    g.arc(x * S, y * S, s, 0, Math.PI * 2)
    g.fill()
  }
  return new THREE.CanvasTexture(c)
}
