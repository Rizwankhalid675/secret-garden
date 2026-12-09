import { useState } from 'react'
import { audio } from '../audio'
import { findSecret, bus } from '../store'

function Leaf({ side }: { side: 'l' | 'r' }) {
  const d = side === 'l' ? 'M0 300 V122 C0 52 46 12 100 0 V300 Z' : 'M100 300 V122 C100 52 54 12 0 0 V300 Z'
  const vine = side === 'l'
    ? 'M70 290 C40 250 80 220 50 180 C25 150 70 120 60 80 C55 55 75 40 88 20'
    : 'M30 290 C60 250 20 220 50 180 C75 150 30 120 40 80 C45 55 25 40 12 20'
  return (
    <svg viewBox="0 0 100 300" preserveAspectRatio="none" className="leaf-svg" aria-hidden="true">
      <defs>
        <linearGradient id={`wood${side}`} x1="0" x2="1">
          <stop offset="0" stopColor={side === 'l' ? '#160c2c' : '#24164a'} />
          <stop offset="1" stopColor={side === 'l' ? '#24164a' : '#160c2c'} />
        </linearGradient>
        <filter id={`gl${side}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <path d={d} fill={`url(#wood${side})`} stroke="#3d2b70" strokeWidth="2" />
      {[20, 40, 60, 80].map(x => <path key={x} d={`M${x} 300 V${x < 50 === (side === 'l') ? 40 : 18}`} stroke="#0e0720" strokeWidth="1.2" opacity="0.7" />)}
      <path d={vine} stroke="#34d399" strokeWidth="1.6" fill="none" filter={`url(#gl${side})`} className="vine" />
      {[[0.3, 230], [0.5, 170], [0.7, 110]].map(([o, y], i) => (
        <circle key={i} cx={side === 'l' ? 55 + i * 8 : 45 - i * 8} cy={y} r="3" fill="#c4b5fd" filter={`url(#gl${side})`} className="bud" style={{ animationDelay: `${o}s` }} />
      ))}
      <circle cx={side === 'l' ? 84 : 16} cy="168" r="7" fill="none" stroke="#b9a4e8" strokeWidth="2.2" />
    </svg>
  )
}

export function Door({ onEnter, returning }: { onEnter: () => void; returning: boolean }) {
  const [open, setOpen] = useState(false)
  const go = () => {
    if (open) return
    setOpen(true)
    audio.start()
    audio.sfx('door')
    setTimeout(onEnter, 2300)
  }
  const keyhole = () => {
    audio.start()
    audio.sfx('star')
    if (findSecret('keyhole')) bus.emit('toast', 'Secret found: the key was curiosity. It always is.')
    else bus.emit('toast', 'Still curious. Good.')
  }
  return (
    <div className={`door-scene ${open ? 'is-open' : ''}`}>
      <div className="invite-copy">
        <p className="inv-name">Marissa,</p>
        <p className="inv-line">I heard you liked the flowers.</p>
        <p className="inv-line inv-strong">So this time, I made you an entire garden.</p>
      </div>
      <div className="door-frame">
        <div className="door-light" />
        <div className="door-leaves">
          <div className="leaf leaf-l"><Leaf side="l" /></div>
          <div className="leaf leaf-r"><Leaf side="r" />
            <button className="keyhole" aria-label="A tiny keyhole" onClick={e => { e.stopPropagation(); keyhole() }} />
          </div>
        </div>
        <svg className="arch" viewBox="0 0 240 340" aria-hidden="true">
          <path d="M14 338 V140 C14 60 80 14 120 6 C160 14 226 60 226 140 V338" fill="none" stroke="#8b78c9" strokeWidth="7" strokeOpacity="0.5" />
          <path d="M26 338 V142 C26 70 84 26 120 18 C156 26 214 70 214 142 V338" fill="none" stroke="#c4b5fd" strokeWidth="1.4" strokeOpacity="0.55" />
        </svg>
      </div>
      <button className="btn btn-primary door-btn" onClick={go} disabled={open}>
        {returning ? 'Step back inside' : 'Open the door'}
      </button>
      <p className="door-note">Best with sound on. Every petal is drawn live, just for you.</p>
    </div>
  )
}
