import { useEffect, useRef, useState } from 'react'
import { bus, findSecret } from '../store'
import { audio } from '../audio'

export const CAT_LINES = [
  'I guard this garden. Mostly by napping.',
  'Hydration check. Have you had water today?',
  'You’re doing better than you think.',
  'I tried to plant a flower. I ate it. Your turn.',
  'Fun fact: I am 40% fluff and 60% opinions.',
  'Password tip: “meow123” is not secure. I checked.',
  'Take a break. Stretch like a cat. Like this.',
  'Proud of you. Don’t make it weird.',
  'Curiosity didn’t get this cat. It made her smarter.',
  'Zero-day found: dangerously high cuteness levels.',
  'Your firewall is strong. Your heart is stronger.',
  'If anyone is mean to you, tell me. I have claws.',
  'Rest is productive too. Says the expert napper.',
  'You don’t have to explain yourself to people who aren’t listening.',
]

export function CatSvg({ mood = 'idle', walking = false }: { mood?: 'idle' | 'happy' | 'sleep' | 'eat'; walking?: boolean }) {
  const closed = mood === 'sleep' || mood === 'happy'
  return (
    <svg viewBox="0 0 130 112" className={`cat-svg ${walking ? 'walking' : ''} mood-${mood}`} aria-hidden="true">
      <defs>
        <radialGradient id="catBody" cx="45%" cy="35%" r="75%">
          <stop offset="0" stopColor="#5b4a9a" />
          <stop offset="1" stopColor="#2a1f52" />
        </radialGradient>
        <radialGradient id="charm" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff6cf" />
          <stop offset="1" stopColor="#f6d27a" />
        </radialGradient>
      </defs>
      <path className="cat-tail" d="M30 80 C 8 76, 6 52, 18 40 C 22 36, 28 40, 24 46 C 16 58, 20 72, 34 74" fill="url(#catBody)" />
      <g className="cat-legs" fill="#2a1f52">
        <rect className="leg l1" x="36" y="88" width="10" height="18" rx="5" />
        <rect className="leg l2" x="50" y="90" width="10" height="16" rx="5" />
        <rect className="leg l3" x="68" y="90" width="10" height="16" rx="5" />
        <rect className="leg l4" x="80" y="88" width="10" height="18" rx="5" />
      </g>
      <ellipse cx="60" cy="80" rx="36" ry="22" fill="url(#catBody)" />
      <ellipse cx="66" cy="88" rx="18" ry="9" fill="#7c6bc0" opacity="0.55" />
      <g className="cat-head">
        <path d="M70 36 L74 12 L88 30 Z" fill="#3b2d6b" />
        <path d="M74 32 L76 19 L84 30 Z" fill="#ff9ccf" opacity="0.8" />
        <path d="M96 30 L110 12 L112 38 Z" fill="#3b2d6b" />
        <path d="M100 31 L108 20 L109 36 Z" fill="#ff9ccf" opacity="0.8" />
        <circle cx="92" cy="50" r="25" fill="url(#catBody)" />
        {closed ? (
          <g stroke="#e9ddff" strokeWidth="2.6" fill="none" strokeLinecap="round">
            <path d={mood === 'happy' ? 'M78 50 Q83 44 88 50' : 'M78 50 Q83 54 88 50'} />
            <path d={mood === 'happy' ? 'M96 50 Q101 44 106 50' : 'M96 50 Q101 54 106 50'} />
          </g>
        ) : (
          <g className="cat-eyes">
            <ellipse cx="83" cy="49" rx="6" ry="7.5" fill="#a7f3d0" />
            <ellipse cx="101" cy="49" rx="6" ry="7.5" fill="#a7f3d0" />
            <ellipse cx="84" cy="50" rx="3" ry="5.5" fill="#120b26" />
            <ellipse cx="102" cy="50" rx="3" ry="5.5" fill="#120b26" />
            <circle cx="85.5" cy="46.5" r="1.8" fill="#fff" />
            <circle cx="103.5" cy="46.5" r="1.8" fill="#fff" />
          </g>
        )}
        <path d="M90 57 L94 57 L92 59.5 Z" fill="#ff9ccf" />
        <path d={mood === 'eat' ? 'M88 61 Q92 66 96 61 Z' : 'M88 61 Q90 63.5 92 61 Q94 63.5 96 61'} stroke="#e9ddff" strokeWidth="1.6" fill={mood === 'eat' ? '#ff9ccf' : 'none'} strokeLinecap="round" />
        <ellipse cx="77" cy="58" rx="5" ry="3" fill="#ff8cc6" opacity="0.4" />
        <ellipse cx="107" cy="58" rx="5" ry="3" fill="#ff8cc6" opacity="0.4" />
        <g stroke="#cfc4f2" strokeWidth="0.9" opacity="0.6" strokeLinecap="round">
          <path d="M70 56 L58 53" /><path d="M70 59 L58 60" /><path d="M114 56 L126 53" /><path d="M114 59 L126 60" />
        </g>
      </g>
      <path d="M74 70 Q92 78 108 68" stroke="#34d399" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <circle cx="92" cy="76" r="4.2" fill="url(#charm)" className="cat-charm" />
    </svg>
  )
}

export function Cat({ name, active }: { name: string; active: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [mood, setMood] = useState<'idle' | 'happy' | 'sleep' | 'eat'>('idle')
  const [walking, setWalking] = useState(false)
  const [flip, setFlip] = useState(false)
  const [trick, setTrick] = useState('')
  const st = useRef({ x: window.innerWidth * 0.18, target: window.innerWidth * 0.18, last: performance.now(), idle: performance.now(), taps: [] as number[] })
  const msgTimer = useRef(0)

  const say = (text: string, m: typeof mood = 'happy', ms = 4800) => {
    setMsg(text)
    setMood(m)
    st.current.idle = performance.now()
    clearTimeout(msgTimer.current)
    msgTimer.current = window.setTimeout(() => { setMsg(null); setMood('idle') }, ms)
  }

  useEffect(() => {
    const off1 = bus.on('cat', t => say(t))
    const off2 = bus.on('catEat', t => { say(t, 'eat'); audio.sfx('cat') })
    const move = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest?.('.sheet, .panel, .nav, .topbar, .modal')) return
      st.current.target = e.clientX
      st.current.idle = performance.now()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', move)
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const s = st.current, now = performance.now()
      const dt = Math.min(0.05, (now - s.last) / 1000)
      s.last = now
      const W = window.innerWidth
      const tgt = Math.min(W - 70, Math.max(60, s.target))
      const dx = tgt - s.x
      const moving = Math.abs(dx) > 30
      if (moving) s.x += Math.sign(dx) * Math.min(Math.abs(dx), 230 * dt)
      if (ref.current) ref.current.style.transform = `translate3d(${s.x - 55}px,0,0)`
      setWalking(w => (w !== moving ? moving : w))
      if (moving) setFlip(f => (f !== dx < 0 ? dx < 0 : f))
      if (now - s.idle > 22000) setMood(m => (m === 'idle' ? 'sleep' : m))
    }
    loop()
    const chat = window.setInterval(() => {
      if (document.hidden) return
      if (performance.now() - st.current.idle > 22000) return
      say(CAT_LINES[Math.floor(Math.random() * CAT_LINES.length)], 'idle', 5200)
    }, 38000)
    return () => { off1(); off2(); cancelAnimationFrame(raf); clearInterval(chat); window.removeEventListener('pointermove', move); window.removeEventListener('pointerdown', move) }
  }, [])

  const onTap = () => {
    const s = st.current, now = performance.now()
    s.taps = [...s.taps.filter(t => now - t < 900), now]
    audio.sfx('cat')
    if (s.taps.length >= 3) {
      s.taps = []
      setTrick('flip')
      setTimeout(() => setTrick(''), 900)
      if (findSecret('backflip')) say('Did you see that?! Ten out of ten. I accept treats.')
      else say('Encore? Fine. One more backflip.')
      return
    }
    setTrick('hop')
    setTimeout(() => setTrick(''), 500)
    say(CAT_LINES[Math.floor(Math.random() * CAT_LINES.length)])
  }

  if (!active) return null
  return (
    <div className="cat-wrap" ref={ref} >
      {msg && <div className="bubble" role="status" aria-live="polite"><b>{name}</b>{msg}</div>}
      {mood === 'sleep' && !msg && <div className="zzz" aria-hidden="true">z<span>z</span><span>z</span></div>}
      <button className={`cat-btn ${trick}`} onClick={onTap} aria-label={`${name}, your garden guardian. Tap to say hi.`} style={{ transform: flip ? 'scaleX(-1)' : undefined }}>
        <CatSvg mood={mood} walking={walking} />
      </button>
    </div>
  )
}

export function CatParade({ onDone }: { onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 7000); return () => clearTimeout(t) }, [onDone])
  return (
    <div className="parade" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} className="parade-cat" style={{ animationDelay: `${i * 0.32}s`, bottom: `${18 + (i % 3) * 9}%`, ['--s' as string]: `${0.5 + (i % 4) * 0.12}` }}>
          <CatSvg walking mood={i % 3 === 0 ? 'happy' : 'idle'} />
        </div>
      ))}
    </div>
  )
}
