import { useEffect, useRef, useState } from 'react'
import { load, SECRETS, bus } from '../store'

const DEV_MESSAGE = `// dev_message.txt

hey Marissa,

if you're reading this, you went looking under the hood,
which is exactly why this file is here.

everything in this garden is drawn by code, live, in your browser:
every petal, star, firefly and butterfly. no photos, no stock art.
there's no tracking, no analytics, no accounts. your garden is
saved only on your own device. nobody else can see it.

plant whatever you want. break whatever you want.
the cat will forgive you. probably.

build:  react + typescript + three.js
bugs:   probably a few. call them easter eggs.

— Rizwan`

const README = `# secret-garden
a little universe of your own.
hidden things: ${Object.keys(SECRETS).length}. you won't find them all by accident.
try: secrets, garden, whoami, ping moon, sudo, nmap garden`

export function Terminal({ onClose, flowers }: { onClose: () => void; flowers: number }) {
  const [lines, setLines] = useState<string[]>(['garden-os 1.0 (moonlight build)', 'type "help" to look around. "exit" to leave.', ''])
  const [val, setVal] = useState('')
  const [hist, setHist] = useState<string[]>([])
  const [hi, setHi] = useState(-1)
  const inp = useRef<HTMLInputElement>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { inp.current?.focus() }, [])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [lines])

  const run = (raw: string) => {
    const cmd = raw.trim()
    const [c, ...args] = cmd.split(/\s+/)
    const a = args.join(' ')
    let out: string[] = []
    switch (c.toLowerCase()) {
      case '': break
      case 'help': out = ['commands:', '  ls              list files', '  cat <file>      read a file', '  whoami          who are you', '  secrets         hidden things found', '  garden          garden status', '  ping moon       check the moon is still there', '  nmap garden     scan the garden', '  decrypt         ???', '  meow            talk to the guardian', '  date, clear, history, exit']; break
      case 'ls': out = a.includes('-a') ? ['.hidden_flower   dev_message.txt   readme.md   secrets/'] : ['dev_message.txt   readme.md   secrets/']; break
      case 'cat':
        if (a === 'dev_message.txt') out = DEV_MESSAGE.split('\n')
        else if (a === 'readme.md') out = README.split('\n')
        else if (a === '.hidden_flower') out = ['      _', '    _( )_', '   (_ o _)', '    (_,_)  you found the hidden flower.', '      |    it was in a dotfile. very cyber elf of you.', '     \\|/']
        else if (a.startsWith('secrets')) out = ['cat: secrets/: is a directory. try "secrets".']
        else out = [`cat: ${a || '(nothing)'}: no such file. the real cat is outside.`]
        break
      case 'whoami': out = ['cyber elf', 'clearance: garden root', 'status: curious (permanently)']; break
      case 'secrets': {
        const found = load<string[]>('secrets', [])
        out = [`found ${found.length} of ${Object.keys(SECRETS).length}:`, ...Object.entries(SECRETS).map(([k, v]) => (found.includes(k) ? `  [x] ${v}` : '  [ ] ' + '?'.repeat(Math.min(14, v.length))))]
        break
      }
      case 'garden': out = [`flowers growing: ${flowers}`, 'soil: enchanted', 'weather: moonlit, 100% chance of fireflies']; break
      case 'ping': out = a === 'moon' ? ['PING moon (384,400 km): 56 data bytes', '64 bytes from moon: time=1282 ms (it’s far)', '64 bytes from moon: time=1281 ms', '--- the moon is up. as always. ---'] : [`ping: ${a || 'nothing'}: try "ping moon"`]; break
      case 'nmap': out = ['Starting garden scan…', 'PORT     STATE  SERVICE', '22/tcp   open   cat (fluffy-ssh)', '80/tcp   open   flowers', '443/tcp  open   moonlight', '1337/tcp open   you', 'Scan complete: 0 vulnerabilities, 1 very good elf.']; break
      case 'decrypt': out = ['decrypting…', 'U3RheSB0cnVlIHRvIHlvdXJzZWxmLg==', 'hint: that’s base64. you know what to do.']; break
      case 'base64': out = a.includes('U3RheSB0cnVlIHRvIHlvdXJzZWxmLg') ? ['Stay true to yourself.'] : ['usage: base64 -d <text>']; break
      case 'sudo': out = ['[sudo] password for elf:', 'sorry, nice try. this incident will be reported… to the cat.']; bus.emit('cat', 'I received a report. I have decided to ignore it.'); break
      case 'rm': out = ['rm: refusing to delete flowers. they did nothing wrong.']; break
      case 'meow': out = ['the guardian looks up.']; bus.emit('cat', 'Meow. (Translation: you’re my favourite.)'); break
      case 'hack': case 'hack.exe': out = ['you’re already in.']; break
      case 'date': out = [new Date().toString(), 'good time to be kind to yourself.']; break
      case 'history': out = hist.map((h, i) => `  ${i + 1}  ${h}`); break
      case 'echo': out = [a]; break
      case 'clear': setLines([]); return
      case 'exit': case 'quit': onClose(); return
      default: out = [`${c}: command not found. try "help".`]
    }
    setLines(ls => [...ls, `elf@garden:~$ ${cmd}`, ...out])
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal term" role="dialog" aria-modal="true" aria-label="Developer terminal" onClick={e => { e.stopPropagation(); inp.current?.focus() }}>
        <div className="term-bar"><span className="dot" /><span className="dot" /><span className="dot" /><span className="term-title">elf@garden</span><button className="term-x" onClick={onClose} aria-label="Close terminal">esc</button></div>
        <div className="term-body" aria-live="polite">
          {lines.map((l, i) => <div key={i} className="term-line">{l || '\u00a0'}</div>)}
          <form className="term-in" onSubmit={e => { e.preventDefault(); run(val); if (val.trim()) setHist(h => [...h, val]); setVal(''); setHi(-1) }}>
            <span className="prompt">elf@garden:~$</span>
            <input ref={inp} value={val} onChange={e => setVal(e.target.value)} aria-label="Terminal command" autoCapitalize="off" autoCorrect="off" spellCheck={false} autoComplete="off"
              onKeyDown={e => {
                if (e.key === 'Escape') onClose()
                if (e.key === 'ArrowUp' && hist.length) { e.preventDefault(); const n = hi < 0 ? hist.length - 1 : Math.max(0, hi - 1); setHi(n); setVal(hist[n]) }
                if (e.key === 'ArrowDown' && hi >= 0) { e.preventDefault(); const n = hi + 1; if (n >= hist.length) { setHi(-1); setVal('') } else { setHi(n); setVal(hist[n]) } }
              }} />
          </form>
          <div ref={end} />
        </div>
      </div>
    </div>
  )
}
