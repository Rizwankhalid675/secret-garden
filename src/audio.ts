// All sound is generated in the browser with the Web Audio API. No files, no streaming.
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
const CHORDS = [[53, 57, 60, 64], [57, 60, 64, 67], [48, 55, 59, 64], [55, 59, 62, 66]]
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

class Ambient {
  ctx: AudioContext | null = null
  master!: GainNode
  wet!: GainNode
  muted = false
  private timer = 0
  private chord = 0

  start() {
    if (this.ctx) { this.ctx.resume(); return }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 0.0001
    this.master.connect(ctx.destination)
    if (!this.muted) this.master.gain.exponentialRampToValueAtTime(0.55, ctx.currentTime + 3)
    // reverb from a generated impulse
    const len = ctx.sampleRate * 3.2
    const ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6)
    }
    const conv = ctx.createConvolver()
    conv.buffer = ir
    this.wet = ctx.createGain()
    this.wet.gain.value = 0.55
    this.wet.connect(conv)
    conv.connect(this.master)
    this.pad()
    this.timer = window.setInterval(() => this.pad(), 8000)
    this.sparkle()
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return
      if (document.hidden) this.ctx.suspend()
      else this.ctx.resume()
    })
  }

  private pad() {
    const ctx = this.ctx!
    if (document.hidden) return
    const now = ctx.currentTime
    const notes = CHORDS[this.chord++ % CHORDS.length]
    const filt = ctx.createBiquadFilter()
    filt.type = 'lowpass'
    filt.frequency.setValueAtTime(500, now)
    filt.frequency.linearRampToValueAtTime(1100, now + 4)
    filt.frequency.linearRampToValueAtTime(450, now + 9.5)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.05, now + 3)
    g.gain.linearRampToValueAtTime(0.0001, now + 10)
    filt.connect(g)
    g.connect(this.master)
    g.connect(this.wet)
    for (const n of notes) for (const det of [-6, 6]) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = hz(n - 12)
      o.detune.value = det
      o.connect(filt)
      o.start(now)
      o.stop(now + 10.2)
    }
  }

  private sparkle = () => {
    if (!this.ctx) return
    if (document.hidden) { window.setTimeout(this.sparkle, 2000); return }
    if (Math.random() < 0.55) this.pluck(72 + PENTA[Math.floor(Math.random() * 8)] - 12, 0.05)
    window.setTimeout(this.sparkle, 700 + Math.random() * 1500)
  }

  pluck(midi: number, vol = 0.08, type: OscillatorType = 'triangle') {
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain()
    o.type = type
    o.frequency.value = hz(midi)
    o2.type = 'sine'
    o2.frequency.value = hz(midi + 12)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(vol, now + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.8)
    o.connect(g)
    o2.connect(g)
    g.connect(this.master)
    g.connect(this.wet)
    o.start(now)
    o2.start(now)
    o.stop(now + 2)
    o2.stop(now + 2)
  }

  sfx(kind: 'plant' | 'rare' | 'star' | 'wish' | 'success' | 'cat' | 'tick' | 'door' | 'error') {
    const ctx = this.ctx
    if (!ctx) return
    const r = () => 72 + PENTA[Math.floor(Math.random() * PENTA.length)]
    switch (kind) {
      case 'plant': this.pluck(r(), 0.09); break
      case 'tick': this.pluck(84, 0.03, 'sine'); break
      case 'star': this.pluck(r() + 12, 0.08, 'sine'); this.pluck(r() + 5, 0.05, 'sine'); break
      case 'rare': [0, 4, 7, 12, 16].forEach((n, i) => setTimeout(() => this.pluck(76 + n, 0.07), i * 90)); break
      case 'wish': [0, 7, 12, 19, 24].forEach((n, i) => setTimeout(() => this.pluck(79 + n, 0.06, 'sine'), i * 70)); break
      case 'success': [0, 4, 7, 11, 14].forEach((n, i) => setTimeout(() => this.pluck(67 + n, 0.08), i * 110)); break
      case 'door': [0, 7, 12, 16, 19, 24].forEach((n, i) => setTimeout(() => this.pluck(60 + n, 0.07), i * 160)); break
      case 'error': this.pluck(58, 0.05, 'sine'); setTimeout(() => this.pluck(55, 0.05, 'sine'), 120); break
      case 'cat': {
        const now = ctx.currentTime
        const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter()
        o.type = 'sawtooth'
        f.type = 'bandpass'
        f.frequency.value = 1400
        f.Q.value = 3
        o.frequency.setValueAtTime(520, now)
        o.frequency.linearRampToValueAtTime(780, now + 0.12)
        o.frequency.linearRampToValueAtTime(600, now + 0.35)
        g.gain.setValueAtTime(0.0001, now)
        g.gain.exponentialRampToValueAtTime(0.09, now + 0.04)
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42)
        o.connect(f)
        f.connect(g)
        g.connect(this.master)
        o.start(now)
        o.stop(now + 0.45)
      }
    }
  }

  setMuted(m: boolean) {
    this.muted = m
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now)
    this.master.gain.exponentialRampToValueAtTime(m ? 0.0001 : 0.55, now + 0.6)
  }
}

export const audio = new Ambient()
