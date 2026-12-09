import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Flower2, Star, Gem, Camera, Trash2, X, Shuffle, Download } from 'lucide-react'
import type { Tool, ToolKind } from '../world/World'
import type { Species } from '../world/flowers'
import { PALETTE, PALETTE_NAMES } from '../world/common'
import { drawBouquet } from './bouquet'
import { bus } from '../store'

const I = (p: { d: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p.d} /></svg>
)
const Butterfly = () => <I d="M12 7v13M12 8c-1.5-3-6-5-8-3s0 7 4 7c-3 1-3 5-1 6s4-2 5-5M12 8c1.5-3 6-5 8-3s0 7-4 7c3 1 3 5 1 6s-4-2-5-5" />
const Mushroom = () => <I d="M3 12a9 7 0 0 1 18 0zM10 12v6a2 2 0 0 0 4 0v-6" />
const Lantern = () => <I d="M12 2v3M9 5h6l1 3v8l-1 3H9l-1-3V8zM12 10v4" />
const BouquetIcon = () => <I d="M12 12l-4 10h8zM8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M10 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0" />

const TOOLS: { k: ToolKind | 'rose'; label: string; icon: JSX.Element }[] = [
  { k: 'flower', label: 'Flower', icon: <Flower2 size={20} aria-hidden="true" /> },
  { k: 'butterfly', label: 'Butterfly', icon: <Butterfly /> },
  { k: 'star', label: 'Star', icon: <Star size={20} aria-hidden="true" /> },
  { k: 'lantern', label: 'Lantern', icon: <Lantern /> },
  { k: 'mushroom', label: 'Mushroom', icon: <Mushroom /> },
  { k: 'crystal', label: 'Crystal', icon: <Gem size={20} aria-hidden="true" /> },
]
const SPECIES = ['Daisy', 'Tulip', 'Lotus', 'Starbell']

export async function shareImage(dataUrl: string, name: string) {
  try {
    const blob = await (await fetch(dataUrl)).blob()
    const file = new File([blob], name, { type: blob.type })
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean }
    if (nav.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return 'shared' }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'cancelled'
  }
  const ua = navigator.userAgent
  if (/Instagram|FBAN|FBAV|Line\/|Snapchat|iPhone|iPad/i.test(ua)) { bus.emit('saveImage', dataUrl); return 'overlay' }
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  return 'downloaded'
}

export function composeSnapshot(shot: string, flowers: number): Promise<string> {
  return new Promise(res => {
    const img = new Image()
    img.onload = () => {
      const W = 1080, H = 1350
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      const g = c.getContext('2d')!
      const s = Math.max(W / img.width, H / img.height)
      g.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s)
      const grd = g.createLinearGradient(0, H * 0.7, 0, H)
      grd.addColorStop(0, 'rgba(8,6,24,0)')
      grd.addColorStop(1, 'rgba(8,6,24,0.85)')
      g.fillStyle = grd
      g.fillRect(0, 0, W, H)
      g.fillStyle = '#f3eefe'
      g.textAlign = 'center'
      g.font = 'italic 600 78px "Cormorant Garamond", serif'
      g.fillText('Marissa’s Secret Garden', W / 2, H - 120)
      g.fillStyle = '#cfc4f2'
      g.font = '500 30px "Manrope Variable", sans-serif'
      g.fillText(`a little universe of her own · ${flowers} ${flowers === 1 ? 'flower' : 'flowers'}`, W / 2, H - 66)
      res(c.toDataURL('image/jpeg', 0.92))
    }
    img.src = shot
  })
}

export function Studio({ tool, setTool, cyber, onSnapshot, onClear, count }: {
  tool: Tool; setTool: (t: Tool) => void; cyber: boolean; onSnapshot: () => void; onClear: () => void; count: number
}) {
  const [confirm, setConfirm] = useState(false)
  const [bouquet, setBouquet] = useState(false)
  const pick = (k: ToolKind | 'rose') => setTool(k === 'rose' ? { ...tool, kind: 'flower', rare: 2 } : { ...tool, kind: k, rare: 0 })
  const active = (k: string) => (k === 'rose' ? tool.kind === 'flower' && tool.rare === 2 : tool.kind === k && tool.rare === 0)
  return (
    <div className="sheet studio" role="region" aria-label="Garden tools">
      <div className="tools" role="toolbar" aria-label="What to place">
        {TOOLS.map(t => (
          <button key={t.k} className={`tool ${active(t.k) ? 'on' : ''}`} aria-pressed={active(t.k)} onClick={() => pick(t.k)}>{t.icon}<span>{t.label}</span></button>
        ))}
        {cyber && <button className={`tool tool-rare ${active('rose') ? 'on' : ''}`} aria-pressed={active('rose')} onClick={() => pick('rose')}><Flower2 size={20} aria-hidden="true" /><span>Cyber Rose</span></button>}
      </div>
      {tool.kind === 'flower' && tool.rare === 0 && (
        <div className="chips" role="radiogroup" aria-label="Flower shape">
          {SPECIES.map((s, i) => (
            <button key={s} role="radio" aria-checked={tool.species === i} className={`chip ${tool.species === i ? 'on' : ''}`} onClick={() => setTool({ ...tool, species: i as Species })}>{s}</button>
          ))}
        </div>
      )}
      {!(tool.kind === 'flower' && tool.rare === 2) && (
        <div className="swatches" role="radiogroup" aria-label="Colour">
          {PALETTE.map((c, i) => (
            <button key={c} role="radio" aria-checked={tool.color === c} aria-label={PALETTE_NAMES[i]} className={`swatch ${tool.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setTool({ ...tool, color: c })} />
          ))}
        </div>
      )}
      <div className="actions">
        <span className="muted small saved" aria-live="polite">{count} {count === 1 ? 'thing' : 'things'} growing · saved on this device</span>
        <div className="row">
          <button className="btn btn-ghost btn-sm" onClick={() => setBouquet(true)}><BouquetIcon /> Bouquet</button>
          <button className="btn btn-ghost btn-sm" onClick={onSnapshot}><Camera size={18} aria-hidden="true" /> Snapshot</button>
          <button className={`btn btn-ghost btn-sm ${confirm ? 'danger' : ''}`} onClick={() => { if (confirm) { onClear(); setConfirm(false) } else { setConfirm(true); setTimeout(() => setConfirm(false), 3000) } }}>
            <Trash2 size={18} aria-hidden="true" /> {confirm ? 'Tap again to clear' : 'Clear'}
          </button>
        </div>
      </div>
      {bouquet && createPortal(<BouquetMaker onClose={() => setBouquet(false)} />, document.body)}
    </div>
  )
}

const PALETTES: { name: string; cols: string[] }[] = [
  { name: 'Midnight', cols: ['#7b5cff', '#b79cff', '#5b4bd8', '#f3eefe'] },
  { name: 'Lavender dream', cols: ['#c4b5fd', '#f0abfc', '#b79cff', '#ffffff'] },
  { name: 'Emerald elf', cols: ['#34d399', '#6ee7b7', '#b79cff', '#f6d27a'] },
  { name: 'Moonlit rose', cols: ['#ff7eb6', '#f6d27a', '#f3eefe', '#c4b5fd'] },
  { name: 'Everything', cols: PALETTE },
]
const WRAPS: { name: string; c: [string, string]; ribbon: string }[] = [
  { name: 'Velvet', c: ['#2a1f52', '#140d2e'], ribbon: '#f6d27a' },
  { name: 'Lavender paper', c: ['#cbbcf5', '#8d79d6'], ribbon: '#7b5cff' },
  { name: 'Emerald silk', c: ['#1f6f57', '#0d3a2e'], ribbon: '#c4b5fd' },
]

function BouquetMaker({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [pal, setPal] = useState(0)
  const [wrap, setWrap] = useState(0)
  const [count, setCount] = useState(11)
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  useEffect(() => {
    if (ref.current) drawBouquet(ref.current, { palette: PALETTES[pal].cols, count, wrap: WRAPS[wrap].c, ribbon: WRAPS[wrap].ribbon, seed })
  }, [pal, wrap, count, seed])
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal bouquet" role="dialog" aria-modal="true" aria-label="Bouquet maker" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Make a bouquet</h3>
          <button className="btn btn-round" onClick={onClose} aria-label="Close bouquet maker"><X size={18} /></button>
        </div>
        <canvas ref={ref} width={720} height={900} className="bouquet-canvas" aria-label="Your bouquet" />
        <div className="chips" role="radiogroup" aria-label="Palette">
          {PALETTES.map((p, i) => <button key={p.name} role="radio" aria-checked={pal === i} className={`chip ${pal === i ? 'on' : ''}`} onClick={() => setPal(i)}>{p.name}</button>)}
        </div>
        <div className="chips" role="radiogroup" aria-label="Wrapping">
          {WRAPS.map((w, i) => <button key={w.name} role="radio" aria-checked={wrap === i} className={`chip ${wrap === i ? 'on' : ''}`} onClick={() => setWrap(i)}>{w.name}</button>)}
        </div>
        <label className="range-row"><span className="small muted">Flowers</span><input className="range" type="range" min={5} max={19} value={count} onChange={e => setCount(+e.target.value)} /><b className="num">{count}</b></label>
        <div className="row">
          <button className="btn btn-ghost" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}><Shuffle size={18} aria-hidden="true" /> Rearrange</button>
          <button className="btn btn-primary" onClick={() => ref.current && shareImage(ref.current.toDataURL('image/png'), 'bouquet-for-marissa.png')}><Download size={18} aria-hidden="true" /> Save bouquet</button>
        </div>
      </div>
    </div>
  )
}
