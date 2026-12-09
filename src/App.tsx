import { useCallback, useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, Sun, Moon, ChevronLeft, ChevronRight, SquareTerminal, Sparkles, RotateCcw, Camera } from 'lucide-react'
import { World, Shot, Tool, GardenItem } from './world/World'
import { PALETTE, isTouch } from './world/common'
import { audio } from './audio'
import { load, save, bus, findSecret, SECRETS } from './store'
import { Door } from './ui/Door'
import { Cat, CatParade } from './ui/Cat'
import { Puzzles } from './ui/Puzzles'
import { Studio, composeSnapshot, shareImage } from './ui/Studio'
import { Terminal } from './ui/Terminal'
import { Trail } from './ui/Trail'

const CHAPTERS: { key: Shot; title: string; line: string }[] = [
  { key: 'invite', title: 'The Invitation', line: 'A door, just for you.' },
  { key: 'garden', title: 'The Infinite Garden', line: isTouch ? 'Tap the grass to plant a flower. Some are rare.' : 'Click the grass to plant a flower. Some are rare.' },
  { key: 'challenge', title: 'The Cyber Elf Challenge', line: 'Three locks. Solve them to wake something hidden.' },
  { key: 'sanctuary', title: 'The Moonlight Sanctuary', line: 'Touch the brightest stars. Catch a falling one for a wish.' },
  { key: 'guardian', title: 'The Little Guardian', line: 'Small, fluffy, extremely serious about snacks.' },
  { key: 'studio', title: 'The Garden of Possibilities', line: 'Your garden, your rules. It stays saved on this device.' },
  { key: 'finale', title: 'The Final Surprise', line: 'Sound on for this one.' },
]
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

const STAR_MESSAGES = [
  'Never lose your curiosity.',
  'Stay true to your values.',
  'You deserve to feel heard and understood.',
  'Be proud of how far you’ve come.',
  'Keep becoming the person you want to be.',
  'Remember to be kind to yourself, too.',
]
const WISHES = [
  'a week where everything compiles on the first try.',
  'good sleep, good food and good people.',
  'an exam you walk out of smiling.',
  'a CTF flag found at exactly the right moment.',
  'more days that feel like this garden.',
  'courage for the thing you’ve been thinking about.',
  'a cat that sits on your lap and not your keyboard.',
  'zero vulnerabilities and infinite curiosity.',
  'a playlist that understands your mood perfectly.',
]
const FINAL = [
  'Marissa,',
  'You liked the flowers, so I thought you deserved something a little more creative this time.',
  'Never stop being curious, never lose your individuality, and never forget how much potential you have. Keep learning, growing and becoming the best version of yourself.',
  'Whenever you need a little escape from the world, this garden will be here.',
  'I hope this makes you smile.',
  '— Rizwan',
]
const TREATS = ['Nom. A moon-fish. My favourite.', 'Crunchy stardust treats? You know me so well.', 'Mmm. Tastes like debugging success.']
const ADVICE = ['You don’t have to have it all figured out. You just have to keep going.', 'Your values are a compass, not a cage. Keep them close.', 'Being on your own side is not selfish. It’s smart.', 'Keep the people who make you feel understood close. They’re rare.', 'Learn things because they light you up. That’s the best reason.']
const JOKES = ['Why did the hacker break up with the internet? Too many bad connections.', 'I tried to learn cybersecurity. I kept clicking on the yarn.', 'Why don’t cats play poker in the jungle? Too many cheetahs.', 'My password is “fish” with a capital F. Very secure.']

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const worldRef = useRef<World | null>(null)
  const [ready, setReady] = useState(false)
  const [loaderGone, setLoaderGone] = useState(false)
  const [ch, setCh] = useState(0)
  const [entered, setEntered] = useState(false)
  const [grove, setGrove] = useState(false)
  const [muted, setMuted] = useState(() => load('muted', false))
  const [day, setDay] = useState(false)
  const [veil, setVeil] = useState(false)
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([])
  const [count, setCount] = useState(0)
  const [rareFound, setRareFound] = useState(0)
  const [solved, setSolved] = useState(() => load('solved', false))
  const [starMsg, setStarMsg] = useState<{ i: number; n: number } | null>(null)
  const [catName, setCatName] = useState(() => load('catName', 'Pixel'))
  const [tool, setTool] = useState<Tool>({ kind: 'flower', species: 0, color: PALETTE[0], rare: 0 })
  const [finale, setFinale] = useState<'idle' | 'playing' | 'message'>('idle')
  const [term, setTerm] = useState(false)
  const [parade, setParade] = useState(false)
  const [items, setItems] = useState(0)
  const [wish, setWish] = useState('')
  const [saveImg, setSaveImg] = useState<string | null>(null)
  const [noGl, setNoGl] = useState(false)
  const og = useRef(location.search.includes('og')).current
  const reduced = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const saveTimer = useRef(0)

  const toast = useCallback((text: string) => {
    const id = Math.random()
    setToasts(t => [...t.slice(-2), { id, text }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4600)
  }, [])

  // world
  useEffect(() => {
    let w: World
    try { w = new World(canvasRef.current!) } catch { setNoGl(true); setReady(true); setLoaderGone(true); return }
    worldRef.current = w
    if (location.search.includes('debug')) (window as unknown as { __sg: World }).__sg = w
    w.setGarden(load<GardenItem[]>('garden', []))
    setCount(w.flowers.count)
    setItems(w.garden.length)
    if (load('solved', false)) w.unlockGrotto()
    w.setShot('invite')
    w.snapCamera()
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts?.ready ?? Promise.resolve()
    Promise.all([fonts, new Promise(r => setTimeout(r, 1400))]).then(() => {
      setReady(true)
      setTimeout(() => setLoaderGone(true), 1100)
      if (og) { setEntered(true); setCh(6); setTimeout(() => { setFinale('playing'); w.playFinale(true); w.setShot('finale'); w.snapCamera() }, 300) }
    })
    return () => w.dispose()
  }, [])

  // world events
  useEffect(() => {
    const w = worldRef.current
    if (!w) return
    w.onEvent = e => {
      switch (e.type) {
        case 'plant':
          setCount(e.count)
          if (e.rare === 1) {
            audio.sfx('rare')
            setRareFound(n => n + 1)
            toast('A golden moonflower! Roughly one in twenty-two seeds turn out like this.')
            findSecret('moonflower')
            bus.emit('cat', 'RARE! Quick, nobody breathe on it.')
          } else if (e.rare === 2) {
            audio.sfx('rare')
            toast('A Cyber Rose bloomed. Only elves who solve the challenge can grow these.')
          } else audio.sfx('plant')
          if (e.count === 1) bus.emit('cat', 'Ooh, your first flower. I’ll guard it with my life.')
          else if (e.count === 10) bus.emit('cat', 'Ten flowers. This is officially a garden now.')
          else if (e.count === 50) bus.emit('cat', 'Fifty?! You’re a natural. Or a gardening bot.')
          break
        case 'butterfly': toast('A butterfly followed the scent of your flowers.'); break
        case 'fairyRing': toast('Twenty-one flowers… a fairy ring of mushrooms just appeared.'); bus.emit('cat', 'A fairy ring! Make a wish. Not out loud.'); break
        case 'garden':
          setItems(w.garden.length)
          clearTimeout(saveTimer.current)
          saveTimer.current = window.setTimeout(() => save('garden', w.garden), 400)
          break
        case 'star':
          audio.sfx('star')
          setStarMsg({ i: e.index, n: w.revealedStars().length })
          break
        case 'wish':
          audio.sfx('wish')
          toast('Wish granted: ' + WISHES[Math.floor(Math.random() * WISHES.length)])
          if (findSecret('wish')) bus.emit('cat', 'You caught a shooting star?! With your bare hands?!')
          break
        case 'moon':
          audio.sfx('star')
          if (e.count === 5) { findSecret('moon'); toast('Secret found: the moon was a cat the whole time.'); bus.emit('cat', 'The moon is a cat now. Obviously. It always was.') }
          else if (e.count < 5) toast(['The moon noticed you.', 'The moon is blushing.', 'The moon is getting suspicious…', 'Once more and the moon will confess something.'][e.count - 1])
          break
        case 'finaleMessage': setFinale('message'); break
      }
    }
  })

  // secrets + keyboard
  useEffect(() => {
    const off = bus.on('secret', id => { const n = load<string[]>('secrets', []).length; if (id !== 'moon' && id !== 'keyhole' && id !== 'moonflower') toast(`Secret found (${n}/${Object.keys(SECRETS).length}): ${SECRETS[id]}`) })
    const off2 = bus.on('toast', t => toast(t))
    const off3 = bus.on('saveImage', u => setSaveImg(u))
    let keys: string[] = []
    let typed = ''
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === '`' || e.key === '~') { e.preventDefault(); setTerm(t => !t); return }
      keys = [...keys, e.key].slice(-10)
      typed = (typed + e.key).slice(-4).toLowerCase()
      if (keys.join() === KONAMI.join() || typed === 'meow') { setParade(true); findSecret('parade'); audio.sfx('cat'); keys = []; typed = '' }
    }
    window.addEventListener('keydown', key)
    return () => { off(); off2(); off3(); window.removeEventListener('keydown', key) }
  }, [toast])

  useEffect(() => { if (term) findSecret('terminal') }, [term])

  // chapter → world
  useEffect(() => {
    const w = worldRef.current
    if (!w) return
    const key = CHAPTERS[ch].key
    w.setShot(key === 'challenge' && grove ? 'grotto' : key)
    w.mode = key === 'garden' || key === 'guardian' ? 'plant' : key === 'studio' ? 'studio' : 'none'
    if (key !== 'finale' && finale !== 'idle') { w.endFinale(); setFinale('idle'); w.setDay(day) }
    if (key === 'sanctuary') setStarMsg(null)
    if (key === 'guardian') setTimeout(() => bus.emit('cat', `Hi! I’m ${catName}. I follow you around. It’s my job.`), 900)
  }, [ch, grove])

  useEffect(() => { if (worldRef.current) worldRef.current.tool = tool }, [tool])
  // keep the cat above whichever bottom panel is open
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('.panel, .sheet')
    const root = document.documentElement
    if (!el) { root.style.setProperty('--panel-h', '0px'); return }
    const upd = () => root.style.setProperty('--panel-h', innerWidth < 720 || el.classList.contains('sheet') ? el.offsetHeight + 8 + 'px' : '0px')
    upd()
    const ro = new ResizeObserver(upd)
    ro.observe(el)
    window.addEventListener('resize', upd)
    return () => { ro.disconnect(); window.removeEventListener('resize', upd) }
  })
  useEffect(() => { audio.setMuted(muted); save('muted', muted) }, [muted])

  const go = (n: number) => {
    if (n < 0 || n >= CHAPTERS.length || n === ch) return
    setVeil(true)
    setTimeout(() => setVeil(false), 700)
    setGrove(false)
    setCh(n)
    audio.sfx('tick')
  }

  // arrow keys navigate chapters (when not typing)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (term || (e.target as HTMLElement).tagName === 'INPUT' || !entered) return
      if (e.key === 'ArrowRight' && e.shiftKey) go(ch + 1)
      if (e.key === 'ArrowLeft' && e.shiftKey) go(ch - 1)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const toggleDay = () => {
    const d = !day
    setDay(d)
    worldRef.current?.setDay(d)
    audio.sfx('star')
    bus.emit('cat', d ? 'Daytime! Perfect napping light.' : 'Night again. My favourite. Everything glows.')
  }

  const snapshot = async () => {
    const w = worldRef.current
    if (!w) return
    const url = await composeSnapshot(w.capture(), w.flowers.count)
    const r = await shareImage(url, 'marissas-secret-garden.jpg')
    if (r === 'downloaded') toast('Snapshot saved. Show it off.')
  }

  const startFinale = () => {
    const w = worldRef.current
    if (!w) return
    audio.start()
    setFinale('playing')
    setDay(false)
    w.playFinale()
    audio.sfx('door')
  }

  const sendWish = (e: React.FormEvent) => {
    e.preventDefault()
    if (!wish.trim()) return
    setWish('')
    audio.sfx('wish')
    toast('Sent to the stars. They don’t keep records, so it isn’t stored anywhere.')
  }

  const [settled, setSettled] = useState(false)
  useEffect(() => {
    setSettled(false)
    const t = setTimeout(() => setSettled(true), finale === 'message' ? 9500 : 4200)
    return () => clearTimeout(t)
  }, [ch, finale, grove, ready, starMsg])
  const key = CHAPTERS[ch].key
  const catActive = (key !== 'finale' || finale === 'idle') && !(key === 'challenge' && !grove && innerWidth < 720)

  return (
    <div className={`app ch-${key} ${day ? 'is-day' : ''} ${finale === 'message' ? 'final-on' : ''} ${settled ? 'settled' : ''} ${og ? 'og' : ''}`}>
      <canvas ref={canvasRef} className="world" aria-label="An enchanted moonlit garden" />
      <div className={`veil ${veil ? 'on' : ''}`} aria-hidden="true" />
      <Trail enabled={!reduced.current && entered} />

      {!loaderGone && (
        <div className={`loader ${ready ? 'out' : ''}`} role="status" aria-label="Loading">
          <svg viewBox="0 0 80 100" className="sprout" aria-hidden="true">
            <path className="sprout-stem" d="M40 96 C40 70 38 56 40 36" />
            <path className="sprout-leaf l" d="M40 64 C28 62 20 52 22 44 C32 46 40 54 40 64" />
            <path className="sprout-leaf r" d="M40 52 C52 50 60 40 58 32 C48 34 40 42 40 52" />
            <circle className="sprout-bud" cx="40" cy="30" r="6" />
          </svg>
          <p className="loader-text">Growing a little universe…</p>
        </div>
      )}

      {ready && key === 'invite' && <Door returning={entered} onEnter={() => { setEntered(true); go(1) }} />}

      {entered && key !== 'invite' && (
        <>
          <header className="topbar">
            <div className="brand"><span className="brand-name">Marissa’s Secret Garden</span></div>
            <div className="row tight">
              <button className="icon-btn" onClick={() => { audio.start(); setMuted(m => !m) }} aria-label={muted ? 'Turn sound on' : 'Mute sound'} aria-pressed={!muted}>{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
              <button className="icon-btn" onClick={toggleDay} aria-label={day ? 'Switch to night' : 'Switch to day'}>{day ? <Moon size={19} /> : <Sun size={19} />}</button>
              <button className="icon-btn subtle" onClick={() => setTerm(true)} aria-label="Open the developer terminal"><SquareTerminal size={19} /></button>
            </div>
          </header>

          <section className="chapter-head" key={ch + (grove ? 'g' : '')} aria-live="polite">
            <h1 className="ch-title"><span className="ch-num">{ROMAN[ch]}</span>{grove ? 'The Hidden Grove' : CHAPTERS[ch].title}</h1>
            <p className="ch-line">{grove ? 'Only people who solve things find this place.' : CHAPTERS[ch].line}</p>
          </section>

          {key === 'garden' && (
            <div className="panel mini garden-panel">
              <p><b className="num">{count}</b> {count === 1 ? 'flower' : 'flowers'} growing{rareFound > 0 && <> · <span className="gold">{rareFound} rare</span></>}</p>
              <button className="btn btn-ghost btn-sm" onClick={() => worldRef.current?.plantRandom()}><Sparkles size={16} aria-hidden="true" /> Plant one for me</button>
            </div>
          )}

          {key === 'challenge' && !grove && <Puzzles solved={solved} onAllSolved={() => { setSolved(true); save('solved', true); worldRef.current?.unlockGrotto() }} onEnterGrove={() => { setGrove(true); audio.sfx('rare') }} />}
          {key === 'challenge' && grove && (
            <div className="panel grove-panel">
              <p>The crystals here grow from curiosity, so honestly, this place was always yours.</p>
              <p className="muted">You unlocked the <b className="emerald">Cyber Rose</b>: an emerald bloom with violet edges. It can now appear in your garden, and you can plant it on purpose in the Garden of Possibilities.</p>
              <div className="row">
                <button className="btn btn-primary" onClick={() => go(1)}>Back to the garden</button>
                <button className="btn btn-ghost" onClick={() => setGrove(false)}>See the puzzles</button>
              </div>
            </div>
          )}

          {key === 'sanctuary' && (
            <div className="panel sanct-panel">
              {starMsg ? (
                <div className="star-msg" key={starMsg.i}>
                  <p className="star-text">{STAR_MESSAGES[starMsg.i]}</p>
                  <p className="muted small">{starMsg.n < 6 ? `${starMsg.n} of 6 stars awake` : 'Six stars, one constellation. It’s yours. It’s called Marissa.'}</p>
                </div>
              ) : <p className="muted">Six stars are waiting for you. Each one is holding a message.</p>}
              <form className="wish-form" onSubmit={sendWish}>
                <input value={wish} onChange={e => setWish(e.target.value)} placeholder="Whisper a wish to the sky…" aria-label="Your wish (not stored)" maxLength={120} />
                <button className="btn btn-ghost btn-sm" type="submit">Send</button>
              </form>
            </div>
          )}

          {key === 'guardian' && (
            <div className="panel guardian-panel">
              <p>Every secret garden has a guardian. This one follows you everywhere and has strong opinions about snacks.</p>
              <label className="name-row"><span className="small muted">Your guardian’s name</span>
                <input value={catName} maxLength={16} onChange={e => { setCatName(e.target.value); save('catName', e.target.value || 'Pixel') }} aria-label="Guardian name" />
              </label>
              <div className="row wrap">
                <button className="btn btn-ghost btn-sm" onClick={() => { audio.sfx('cat'); bus.emit('cat', 'Purrrrrr. Okay, you may continue.') }}>Pet</button>
                <button className="btn btn-ghost btn-sm" onClick={() => bus.emit('catEat', TREATS[Math.floor(Math.random() * TREATS.length)])}>Give a treat</button>
                <button className="btn btn-ghost btn-sm" onClick={() => bus.emit('cat', ADVICE[Math.floor(Math.random() * ADVICE.length)])}>Ask for advice</button>
                <button className="btn btn-ghost btn-sm" onClick={() => bus.emit('cat', JOKES[Math.floor(Math.random() * JOKES.length)])}>Tell me a joke</button>
              </div>
            </div>
          )}

          {key === 'studio' && <Studio tool={tool} setTool={setTool} cyber={solved} onSnapshot={snapshot} onClear={() => { worldRef.current?.clearGarden(); setCount(0); toast('Fresh soil. Start again whenever you like.') }} count={items} />}

          {key === 'finale' && finale === 'idle' && (
            <div className="panel finale-start">
              <p>Everything you’ve seen so far was just the beginning.</p>
              <button className="btn btn-primary btn-lg" onClick={startFinale}><Sparkles size={18} aria-hidden="true" /> Begin the final surprise</button>
            </div>
          )}
          {key === 'finale' && finale === 'message' && (
            <div className="final-wrap">
              <article className="final-card" aria-live="polite">
                {FINAL.map((l, i) => <p key={i} className={i === 0 ? 'f-name' : i === FINAL.length - 1 ? 'f-sign' : 'f-line'} style={{ animationDelay: `${0.3 + i * (reduced.current ? 0 : 1.1)}s` }}>{l}</p>)}
                <div className="row final-actions" style={{ animationDelay: `${reduced.current ? 0.3 : 7.4}s` }}>
                  <button className="btn btn-primary" onClick={startFinale}><RotateCcw size={17} aria-hidden="true" /> Replay</button>
                  <button className="btn btn-ghost" onClick={snapshot}><Camera size={17} aria-hidden="true" /> Snapshot</button>
                  <button className="btn btn-ghost" onClick={() => go(5)}>Back to my garden</button>
                </div>
              </article>
            </div>
          )}

          <nav className="nav" aria-label="Chapters">
            <button className="icon-btn" onClick={() => go(ch - 1)} disabled={ch === 0} aria-label="Previous chapter"><ChevronLeft size={20} /></button>
            <div className="dots">
              {CHAPTERS.map((c, i) => (
                <button key={c.key} className={`dot ${i === ch ? 'on' : ''}`} onClick={() => go(i)} aria-label={`Chapter ${i + 1}: ${c.title}`} aria-current={i === ch ? 'step' : undefined}><span /></button>
              ))}
            </div>
            <button className="icon-btn" onClick={() => go(ch + 1)} disabled={ch === CHAPTERS.length - 1} aria-label="Next chapter"><ChevronRight size={20} /></button>
          </nav>

          <Cat name={catName || 'Pixel'} active={catActive} />
        </>
      )}

      <div className="toasts" role="status" aria-live="polite">
        {toasts.map(t => <div key={t.id} className="toast">{t.text}</div>)}
      </div>
      {saveImg && (
        <div className="modal-back" onClick={() => setSaveImg(null)}>
          <div className="modal save-modal" role="dialog" aria-modal="true" aria-label="Save image" onClick={e => e.stopPropagation()}>
            <img src={saveImg} alt="Your image from the secret garden" />
            <p className="muted small">Press and hold the image to save or share it.</p>
            <button className="btn btn-ghost" onClick={() => setSaveImg(null)}>Done</button>
          </div>
        </div>
      )}
      {noGl && (
        <div className="nogl">
          <p className="inv-name">Marissa,</p>
          <p className="muted">This garden is drawn live with 3D graphics, and this browser can’t show them right now. Try opening the link in Safari or Chrome.</p>
        </div>
      )}
      {og && <div className="og-title" aria-hidden="true"><p className="og-name">Marissa’s Secret Garden</p><p className="og-sub">a little universe of your own</p></div>}
      {parade && <CatParade onDone={() => setParade(false)} />}
      {term && <Terminal onClose={() => setTerm(false)} flowers={count} />}
    </div>
  )
}
