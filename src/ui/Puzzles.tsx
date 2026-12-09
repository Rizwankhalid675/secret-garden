import { useEffect, useRef, useState } from 'react'
import { audio } from '../audio'
import { bus } from '../store'

const PLAIN = 'STAY CURIOUS, LITTLE ELF'
const SHIFT = 7
const shift = (s: string, k: number) => s.replace(/[A-Z]/g, c => String.fromCharCode(((c.charCodeAt(0) - 65 + k + 26) % 26) + 65))
const CIPHER = shift(PLAIN, SHIFT)
const ORBS = ['#34d399', '#b79cff', '#f6d27a', '#ff7eb6']
const NOTES = [72, 76, 79, 84]

function Hint({ text }: { text: string }) {
  const [on, setOn] = useState(false)
  return (
    <div className="hint">
      <button className="btn btn-ghost btn-sm" onClick={() => setOn(v => !v)} aria-expanded={on}>{on ? 'Hide hint' : 'Need a hint?'}</button>
      {on && <p className="hint-text">{text}</p>}
    </div>
  )
}

function BitGate({ onSolve }: { onSolve: () => void }) {
  const [bits, setBits] = useState([0, 0, 0, 0, 0, 0, 0, 0])
  const val = bits.reduce((a, b, i) => a + b * (128 >> i), 0)
  const solved = val === 42
  useEffect(() => { if (solved) { audio.sfx('success'); const t = setTimeout(onSolve, 1100); return () => clearTimeout(t) } }, [solved])
  return (
    <div>
      <h3>The Bit Gate</h3>
      <p className="muted">Eight fireflies guard this gate. Wake the right ones so the gate reads <b className="num">42</b>, the answer to everything.</p>
      <div className="bits" role="group" aria-label="Eight bits">
        {bits.map((b, i) => (
          <button key={i} className={`bit ${b ? 'on' : ''}`} aria-pressed={!!b} aria-label={`Bit worth ${128 >> i}`}
            onClick={() => { if (solved) return; audio.sfx('tick'); setBits(bs => bs.map((x, j) => (j === i ? 1 - x : x))) }}>
            <span className="bit-dot" />
            <span className="bit-val">{128 >> i}</span>
          </button>
        ))}
      </div>
      <p className={`readout ${solved ? 'ok' : ''}`}><span className="mono">{bits.join('')}</span> = <b className="num">{val}</b>{solved && ' · gate open'}</p>
      <Hint text="42 = 32 + 8 + 2. Wake those three fireflies and leave the rest asleep." />
    </div>
  )
}

function Cipher({ onSolve }: { onSolve: () => void }) {
  const [k, setK] = useState(0)
  const out = shift(CIPHER, -k)
  const solved = out === PLAIN
  useEffect(() => { if (solved) { audio.sfx('success'); const t = setTimeout(onSolve, 1500); return () => clearTimeout(t) } }, [solved])
  const step = (d: number) => { if (solved) return; audio.sfx('tick'); setK(v => (v + d + 26) % 26) }
  return (
    <div>
      <h3>The Elf Cipher</h3>
      <p className="muted">An old elf left a note carved in shifted runes. Turn the dial until it makes sense.</p>
      <p className="cipher mono" aria-label="Encrypted text">{CIPHER}</p>
      <div className="dial">
        <button className="btn btn-round" onClick={() => step(-1)} aria-label="Shift back one">−</button>
        <div className="dial-k"><span className="muted small">shift</span><b className="num">{k}</b></div>
        <button className="btn btn-round" onClick={() => step(1)} aria-label="Shift forward one">+</button>
      </div>
      <input className="range" type="range" min={0} max={25} value={k} aria-label="Cipher shift" onChange={e => { if (!solved) { setK(+e.target.value); audio.sfx('tick') } }} />
      <p className={`cipher-out mono ${solved ? 'ok' : ''}`} aria-live="polite">{out}</p>
      <Hint text="It’s a Caesar cipher. Try a shift of 7: the number of chapters in this garden." />
    </div>
  )
}

function Handshake({ onSolve }: { onSolve: () => void }) {
  const seq = useRef<number[]>(Array.from({ length: 5 }, () => Math.floor(Math.random() * 4)))
  const [lit, setLit] = useState(-1)
  const [pos, setPos] = useState(0)
  const [phase, setPhase] = useState<'ready' | 'show' | 'input' | 'done'>('ready')
  const [note, setNote] = useState('Watch the fireflies, then repeat their pattern.')
  const play = (slow = false) => {
    setPhase('show')
    setPos(0)
    const gap = slow ? 900 : 600
    seq.current.forEach((o, i) => {
      setTimeout(() => { setLit(o); audio.pluck(NOTES[o], 0.08) }, 400 + i * gap)
      setTimeout(() => setLit(-1), 400 + i * gap + gap * 0.6)
    })
    setTimeout(() => { setPhase('input'); setNote('Your turn. Repeat the handshake.') }, 400 + seq.current.length * gap)
  }
  const press = (o: number) => {
    if (phase !== 'input') return
    audio.pluck(NOTES[o], 0.08)
    setLit(o)
    setTimeout(() => setLit(-1), 220)
    if (seq.current[pos] !== o) {
      audio.sfx('error')
      setNote('Packet dropped. Retrying the handshake…')
      setTimeout(() => play(), 900)
      return
    }
    if (pos + 1 === seq.current.length) {
      setPhase('done')
      setNote('Handshake accepted.')
      audio.sfx('success')
      setTimeout(onSolve, 1300)
    } else setPos(pos + 1)
  }
  return (
    <div>
      <h3>The Firefly Handshake</h3>
      <p className="muted">{note}</p>
      <div className="orbs">
        {ORBS.map((c, i) => (
          <button key={i} className={`orb ${lit === i ? 'lit' : ''}`} style={{ ['--c' as string]: c }} onClick={() => press(i)} aria-label={`Firefly ${i + 1}`} disabled={phase === 'show'} />
        ))}
      </div>
      <p className="readout"><span className="mono">{'●'.repeat(phase === 'done' ? 5 : pos)}{'○'.repeat(phase === 'done' ? 0 : 5 - pos)}</span></p>
      <div className="row">
        {phase === 'ready' && <button className="btn btn-primary" onClick={() => play()}>Show me the pattern</button>}
        {phase === 'input' && <button className="btn btn-ghost btn-sm" onClick={() => play(true)}>Replay slowly</button>}
      </div>
      <Hint text="Say the colours out loud as they glow, then tap them back in the same order. You can replay slowly as often as you like." />
    </div>
  )
}

export function Puzzles({ solved, onAllSolved, onEnterGrove }: { solved: boolean; onAllSolved: () => void; onEnterGrove: () => void }) {
  const [step, setStep] = useState(solved ? 3 : 0)
  const next = () => {
    setStep(s => {
      const n = s + 1
      if (n === 3) { onAllSolved(); bus.emit('cat', 'ACCESS GRANTED. I always knew you were a hacker elf.') }
      else bus.emit('cat', ['Gate open. Smooth.', 'Decrypted! Show-off.'][s] ?? 'Nice.')
      return n
    })
  }
  return (
    <div className="panel puzzles">
      <div className="steps" aria-label={`Puzzle ${Math.min(step + 1, 3)} of 3`}>
        {[0, 1, 2].map(i => <span key={i} className={`step ${i < step ? 'done' : i === step ? 'now' : ''}`} />)}
      </div>
      {step === 0 && <BitGate onSolve={next} />}
      {step === 1 && <Cipher onSolve={next} />}
      {step === 2 && <Handshake onSolve={next} />}
      {step === 3 && (
        <div className="granted">
          <p className="mono granted-code">ACCESS GRANTED</p>
          <h3>Welcome, Cyber Elf.</h3>
          <p className="muted">Three locks, three solves. Something hidden in the forest just woke up.</p>
          <button className="btn btn-primary" onClick={onEnterGrove}>Enter the hidden grove</button>
        </div>
      )}
    </div>
  )
}
