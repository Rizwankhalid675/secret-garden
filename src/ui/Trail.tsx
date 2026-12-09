import { useEffect, useRef } from 'react'

const COLS = ['183,156,255', '52,211,153', '246,210,122', '240,171,252']

export function Trail({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!enabled) return
    const c = ref.current!
    const g = c.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio)
    const size = () => { c.width = innerWidth * dpr; c.height = innerHeight * dpr }
    size()
    const ps: { x: number; y: number; vx: number; vy: number; l: number; s: number; c: string }[] = []
    let lx = -1, ly = -1
    const add = (x: number, y: number, n: number) => {
      for (let i = 0; i < n; i++) ps.push({ x, y, vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.2) * 0.6, l: 1, s: 1 + Math.random() * 2.6, c: COLS[Math.floor(Math.random() * COLS.length)] })
      if (ps.length > 260) ps.splice(0, ps.length - 260)
    }
    const move = (e: PointerEvent) => {
      const d = lx < 0 ? 0 : Math.hypot(e.clientX - lx, e.clientY - ly)
      lx = e.clientX; ly = e.clientY
      add(e.clientX, e.clientY, Math.min(4, 1 + Math.floor(d / 14)))
    }
    const down = (e: PointerEvent) => add(e.clientX, e.clientY, 14)
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, innerWidth, innerHeight)
      g.globalCompositeOperation = 'lighter'
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]
        p.l -= 0.022
        if (p.l <= 0) { ps.splice(i, 1); continue }
        p.x += p.vx; p.y += p.vy; p.vy += 0.012
        const r = p.s * (0.4 + p.l)
        const grd = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4)
        grd.addColorStop(0, `rgba(${p.c},${p.l})`)
        grd.addColorStop(1, `rgba(${p.c},0)`)
        g.fillStyle = grd
        g.beginPath(); g.arc(p.x, p.y, r * 4, 0, Math.PI * 2); g.fill()
      }
    }
    loop()
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', down, { passive: true })
    window.addEventListener('resize', size)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', down); window.removeEventListener('resize', size) }
  }, [enabled])
  if (!enabled) return null
  return <canvas ref={ref} className="trail" aria-hidden="true" />
}
