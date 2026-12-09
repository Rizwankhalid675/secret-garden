import * as THREE from 'three'
import { FOG_PARS, RIPPLE, SWAY, Shared, PALETTE } from './common'
import { rng } from './tex'

export type Species = 0 | 1 | 2 | 3 // daisy, tulip, lotus, starbell
export interface FlowerSpec {
  x: number
  z: number
  color: string
  tip: string
  species: Species
  rare: 0 | 1 | 2 // 1 moonflower, 2 cyber rose
  seed: number
  size: number
}

const SLOTS = 26
const MAX = 720

interface Live { spec: FlowerSpec; born: number; idx: number; done: boolean }

function petalGeometry() {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(0.42, 0.14, 0.52, 0.72, 0, 1)
  s.bezierCurveTo(-0.52, 0.72, -0.42, 0.14, 0, 0)
  const g = new THREE.ShapeGeometry(s, 7)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i)
    p.setZ(i, x * x * 0.9 - y * y * 0.16)
  }
  g.computeVertexNormals()
  return g
}

const PETAL_VERT = /* glsl */ `
attribute vec3 aTip; attribute float aGlow;
varying vec2 vUv; varying vec3 vCol; varying vec3 vTip; varying float vGlow; varying vec3 vWp;
uniform float uTime;
${SWAY}
varying float vFogDepth;
void main(){
  vUv = uv; vCol = instanceColor; vTip = aTip; vGlow = aGlow;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.0);
  wp.xyz = sway(wp.xyz, wp.y);
  vWp = wp.xyz;
  vec4 mv = viewMatrix * wp; vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`
const PETAL_FRAG = /* glsl */ `
uniform float uDay; uniform float uBoost;
varying vec2 vUv; varying vec3 vCol; varying vec3 vTip; varying float vGlow; varying vec3 vWp;
${FOG_PARS}
${RIPPLE}
void main(){
  float y = clamp(vUv.y,0.0,1.0); float ax = abs(vUv.x)*2.0;
  vec3 c = mix(vCol*0.32, vCol, smoothstep(0.0,0.5,y));
  c = mix(c, vTip, smoothstep(0.5,1.0,y));
  c += vTip * smoothstep(0.07,0.0,abs(vUv.x)) * 0.22 * (1.0-y);
  c += vTip * smoothstep(0.65,1.0,ax + y*0.25) * 0.22;
  c *= mix(0.78, 1.12, uDay);
  float pulse = 0.65 + 0.35*sin(uTime*2.2 + vWp.x*2.0 + vWp.z*1.3);
  c += vCol * (1.0-uDay) * (0.22 + uBoost*0.35);
  c += vTip * vGlow * pulse * 0.75;
  c += vTip * ripple(vWp.xz) * 0.9;
  gl_FragColor = vec4(applyFog(c), 1.0);
}`

const STEM_VERT = /* glsl */ `
uniform float uTime; varying float vH; varying float vFogDepth;
${SWAY}
void main(){
  vH = position.y;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.0);
  wp.xyz = sway(wp.xyz, wp.y);
  vec4 mv = viewMatrix * wp; vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`
const STEM_FRAG = /* glsl */ `
uniform float uDay; varying float vH;
${FOG_PARS}
void main(){
  vec3 c = mix(vec3(0.04,0.12,0.1), vec3(0.13,0.42,0.3), vH);
  c *= mix(0.9, 1.5, uDay);
  gl_FragColor = vec4(applyFog(c),1.0);
}`

const CENTER_FRAG = /* glsl */ `
uniform float uTime; uniform float uDay; varying vec3 vCol;
${FOG_PARS}
void main(){ vec3 c = vCol * (1.1 + 0.25*sin(uTime*3.0)) + (1.0-uDay)*vCol*0.4; gl_FragColor = vec4(applyFog(c),1.0); }`
const CENTER_VERT = /* glsl */ `
uniform float uTime; varying vec3 vCol; varying float vFogDepth;
${SWAY}
void main(){ vCol = instanceColor; vec4 wp = modelMatrix*instanceMatrix*vec4(position,1.0); wp.xyz = sway(wp.xyz, wp.y); vec4 mv = viewMatrix*wp; vFogDepth=-mv.z; gl_Position = projectionMatrix*mv; }`

const easeOutBack = (t: number) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2) }
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

export function makeTip(hex: string) {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  c.setHSL((hsl.h + 0.06) % 1, Math.min(1, hsl.s * 0.9 + 0.1), Math.min(0.92, hsl.l + 0.28))
  return '#' + c.getHexString()
}

export function randomSpec(x: number, z: number, opts: { rareRoll: number; cyber: boolean; seed: number }): FlowerSpec {
  const r = rng(opts.seed)
  if (opts.rareRoll < 1 / 22) return { x, z, color: '#f6d27a', tip: '#fffbe8', species: 2, rare: 1, seed: opts.seed, size: 1.55 }
  if (opts.cyber && opts.rareRoll < 1 / 22 + 1 / 12) return { x, z, color: '#14b886', tip: '#c4a8ff', species: 2, rare: 2, seed: opts.seed, size: 1.5 }
  const base = new THREE.Color(PALETTE[Math.floor(r() * PALETTE.length)])
  const hsl = { h: 0, s: 0, l: 0 }
  base.getHSL(hsl)
  base.setHSL((hsl.h + (r() - 0.5) * 0.08 + 1) % 1, Math.min(1, hsl.s * (0.8 + r() * 0.3)), Math.min(0.8, Math.max(0.35, hsl.l + (r() - 0.5) * 0.15)))
  const color = '#' + base.getHexString()
  return { x, z, color, tip: makeTip(color), species: Math.floor(r() * 4) as Species, rare: 0, seed: opts.seed, size: 1.15 + r() * 0.45 }
}

export class FlowerField {
  petals: THREE.InstancedMesh
  leaves: THREE.InstancedMesh
  stems: THREE.InstancedMesh
  centers: THREE.InstancedMesh
  live: Live[] = []
  free: number[] = []
  used = 0
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private e = new THREE.Euler()
  private s = new THREE.Vector3()
  private p = new THREE.Vector3()
  private zero = new THREE.Matrix4().makeScale(0, 0, 0)
  private col = new THREE.Color()
  private tipAttr: THREE.InstancedBufferAttribute
  private glowAttr: THREE.InstancedBufferAttribute
  private leafTip: THREE.InstancedBufferAttribute
  private leafGlow: THREE.InstancedBufferAttribute

  constructor(scene: THREE.Scene, U: Shared) {
    const pg = petalGeometry()
    const uniforms = { uTime: U.uTime, uDay: U.uDay, uFogColor: U.uFogColor, uFogDensity: U.uFogDensity, uRipple: U.uRipple, uBoost: U.uBoost }
    const pm = new THREE.ShaderMaterial({ uniforms, vertexShader: PETAL_VERT, fragmentShader: PETAL_FRAG, side: THREE.DoubleSide })
    this.petals = new THREE.InstancedMesh(pg.clone(), pm, MAX * SLOTS)
    this.tipAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX * SLOTS * 3), 3)
    this.glowAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX * SLOTS), 1)
    this.petals.geometry.setAttribute('aTip', this.tipAttr)
    this.petals.geometry.setAttribute('aGlow', this.glowAttr)
    this.leaves = new THREE.InstancedMesh(pg, pm, MAX * 2)
    this.leafTip = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2 * 3), 3)
    this.leafGlow = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 1)
    this.leaves.geometry.setAttribute('aTip', this.leafTip)
    this.leaves.geometry.setAttribute('aGlow', this.leafGlow)
    const sg = new THREE.CylinderGeometry(0.016, 0.026, 1, 5, 4)
    sg.translate(0, 0.5, 0)
    this.stems = new THREE.InstancedMesh(sg, new THREE.ShaderMaterial({ uniforms, vertexShader: STEM_VERT, fragmentShader: STEM_FRAG }), MAX)
    this.centers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.ShaderMaterial({ uniforms, vertexShader: CENTER_VERT, fragmentShader: CENTER_FRAG }), MAX)
    for (const mesh of [this.petals, this.leaves, this.stems, this.centers]) {
      mesh.frustumCulled = false
      mesh.count = 0
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      scene.add(mesh)
    }
    // ensure instanceColor exists
    this.petals.setColorAt(0, this.col.set('#000'))
    this.leaves.setColorAt(0, this.col)
    this.centers.setColorAt(0, this.col)
  }

  get count() { return this.live.length }

  add(spec: FlowerSpec, now: number, instant = false): number {
    if (this.live.length >= MAX) return -1
    const idx = this.free.length ? this.free.pop()! : this.used++
    const l: Live = { spec, born: instant ? now - 10 : now, idx, done: false }
    this.live.push(l)
    // colours
    const r = rng(spec.seed + 3)
    for (let i = 0; i < SLOTS; i++) {
      const k = idx * SLOTS + i
      this.col.set(spec.color)
      if (spec.rare === 2) this.col.offsetHSL((i % 3) * 0.04, 0, -0.04 * (i % 2))
      else this.col.offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.05)
      this.petals.setColorAt(k, this.col)
      this.col.set(spec.tip)
      this.tipAttr.setXYZ(k, this.col.r, this.col.g, this.col.b)
      this.glowAttr.setX(k, spec.rare ? 1 : 0.18)
    }
    for (let i = 0; i < 2; i++) {
      const k = idx * 2 + i
      this.leaves.setColorAt(k, this.col.set('#0f4a3a'))
      this.col.set('#3fbf8a')
      this.leafTip.setXYZ(k, this.col.r, this.col.g, this.col.b)
      this.leafGlow.setX(k, 0)
    }
    this.centers.setColorAt(idx, this.col.set(spec.rare === 1 ? '#fff6cf' : spec.rare === 2 ? '#e6fff4' : '#f6d27a'))
    this.petals.count = this.used * SLOTS
    this.leaves.count = this.used * 2
    this.stems.count = this.used
    this.centers.count = this.used
    for (const a of [this.petals.instanceColor!, this.leaves.instanceColor!, this.centers.instanceColor!, this.tipAttr, this.glowAttr, this.leafTip, this.leafGlow]) a.needsUpdate = true
    this.write(l, now)
    for (const mesh of [this.petals, this.leaves, this.stems, this.centers]) mesh.instanceMatrix.needsUpdate = true
    return idx
  }

  clear() {
    this.live = []
    this.free = []
    this.used = 0
    for (const mesh of [this.petals, this.leaves, this.stems, this.centers]) mesh.count = 0
  }

  removeWhere(fn: (s: FlowerSpec) => boolean) {
    const keep = this.live.filter(l => !fn(l.spec))
    const now = performance.now() / 1000
    this.clear()
    for (const l of keep) this.add(l.spec, now, true)
  }

  update(now: number) {
    let any = false
    for (const l of this.live) {
      if (l.done) continue
      this.write(l, now)
      any = true
    }
    if (any) {
      this.petals.instanceMatrix.needsUpdate = true
      this.leaves.instanceMatrix.needsUpdate = true
      this.stems.instanceMatrix.needsUpdate = true
      this.centers.instanceMatrix.needsUpdate = true
    }
  }

  private write(l: Live, now: number) {
    const { spec, idx } = l
    const t = now - l.born
    const dur = 2.4
    if (t > dur) l.done = true
    const r = rng(spec.seed)
    const sz = spec.size
    const stemH = (0.45 + r() * 0.5) * sz * (spec.rare ? 1.25 : 1)
    const grow = easeOut(clamp01(t / 0.9))
    const bloom = clamp01((t - 0.55) / 1.6)
    const tilt = (r() - 0.5) * 0.25
    const tiltDir = r() * Math.PI * 2
    // stem
    const top = this.p.set(spec.x + Math.cos(tiltDir) * Math.sin(tilt) * stemH * grow, stemH * grow, spec.z + Math.sin(tiltDir) * Math.sin(tilt) * stemH * grow)
    this.e.set(Math.sin(tiltDir) * tilt, 0, -Math.cos(tiltDir) * tilt)
    this.q.setFromEuler(this.e)
    this.m.compose(this.s.set(spec.x, 0, spec.z), this.q, new THREE.Vector3(sz, stemH * grow + 0.0001, sz))
    this.stems.setMatrixAt(idx, this.m)
    // leaves
    for (let i = 0; i < 2; i++) {
      const th = r() * Math.PI * 2 + i * Math.PI
      this.e.set(1.05 + r() * 0.3, th, 0, 'YXZ')
      this.q.setFromEuler(this.e)
      const ls = 0.32 * sz * easeOut(clamp01((t - 0.3) / 0.8))
      this.m.compose(this.s.set(spec.x, stemH * grow * (0.22 + i * 0.14), spec.z), this.q, new THREE.Vector3(ls * 0.45, ls, ls))
      this.leaves.setMatrixAt(idx * 2 + i, this.m)
    }
    // petals
    const layers = spec.species === 2 ? 3 : spec.species === 1 ? 2 : 1
    let slot = 0
    const pos = top.clone()
    for (let L = 0; L < layers; L++) {
      let n: number, open: number, len: number, wid: number
      switch (spec.species) {
        case 0: n = 12 + Math.floor(r() * 5); open = 1.38; len = 0.32; wid = 0.34; break
        case 1: n = 5 + L; open = L === 0 ? 0.62 : 0.32; len = 0.34 - L * 0.06; wid = 0.95; break
        case 2: n = L === 0 ? 8 : L === 1 ? 7 : 5; open = [1.25, 0.82, 0.42][L]; len = [0.36, 0.3, 0.22][L]; wid = [0.62, 0.66, 0.7][L]; break
        default: n = 6; open = 1.05; len = 0.36; wid = 0.5
      }
      if (spec.rare === 2) { open *= 0.85; wid *= 1.1 }
      const lb = clamp01((bloom - L * 0.12) / (1 - L * 0.12 + 0.0001))
      const o = 0.08 + (open - 0.08) * easeOutBack(lb)
      const sc = (0.25 + 0.75 * easeOut(lb)) * grow * sz * (spec.rare ? 1.15 : 1)
      const phase = r() * Math.PI * 2 + L * (Math.PI / n)
      for (let i = 0; i < n && slot < SLOTS; i++, slot++) {
        const th = phase + (i / n) * Math.PI * 2 + (spec.rare === 2 ? L * 0.5 : 0)
        this.e.set(o + (r() - 0.5) * 0.08, th, (r() - 0.5) * 0.1, 'YXZ')
        this.q.setFromEuler(this.e)
        this.m.compose(pos, this.q, new THREE.Vector3(len * wid * sc, len * sc, len * sc))
        this.petals.setMatrixAt(idx * SLOTS + slot, this.m)
      }
    }
    for (; slot < SLOTS; slot++) this.petals.setMatrixAt(idx * SLOTS + slot, this.zero)
    const cs = 0.045 * sz * easeOut(clamp01((t - 0.9) / 0.8)) * (spec.species === 0 ? 1.5 : 1)
    this.m.compose(pos, this.q.identity(), new THREE.Vector3(cs, cs * 0.7, cs))
    this.centers.setMatrixAt(idx, this.m)
  }

  topOf(spec: FlowerSpec) {
    const r = rng(spec.seed)
    return new THREE.Vector3(spec.x, (0.45 + r() * 0.5) * spec.size * (spec.rare ? 1.25 : 1), spec.z)
  }
}
