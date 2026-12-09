import * as THREE from 'three'
import { makeShared, Shared, FOG_PARS, RIPPLE, isTouch, PALETTE } from './common'
import { FlowerField, FlowerSpec, randomSpec, makeTip, Species } from './flowers'
import { Butterflies } from './butterflies'
import { glowTexture, sparkleTexture, moonTexture, treeTexture, rng } from './tex'

export type Shot = 'invite' | 'garden' | 'challenge' | 'grotto' | 'sanctuary' | 'guardian' | 'studio' | 'finale'
export type DecoKind = 'star' | 'lantern' | 'mushroom' | 'crystal'
export type ToolKind = 'flower' | 'butterfly' | DecoKind
export interface Tool { kind: ToolKind; species: Species; color: string; rare: 0 | 2 }
export type GardenItem =
  | { k: 'f'; s: FlowerSpec }
  | { k: 'b'; x: number; y: number; z: number; c: string }
  | { k: 'd'; d: DecoKind; x: number; z: number; c: string; y?: number }
export type WorldEvent =
  | { type: 'plant'; rare: 0 | 1 | 2; count: number }
  | { type: 'star'; index: number }
  | { type: 'wish' }
  | { type: 'moon'; count: number }
  | { type: 'fairyRing' }
  | { type: 'garden' }
  | { type: 'finaleMessage' }
  | { type: 'butterfly' }

const SHOTS: Record<Shot, { pos: [number, number, number]; look: [number, number, number] }> = {
  invite: { pos: [0, 1.7, 19], look: [0, 2.2, 0] },
  garden: { pos: [0, 3.1, 10.5], look: [0, 0.7, 0] },
  challenge: { pos: [-2.6, 2.0, 8.4], look: [-5.5, 1.6, -3] },
  grotto: { pos: [-9.5, 2.2, -1.5], look: [-15, 1.6, -8] },
  sanctuary: { pos: [0, 1.3, 7], look: [0, 24, -34] },
  guardian: { pos: [2.2, 1.7, 8], look: [0, 0.9, 0] },
  studio: { pos: [0, 7.8, 9.2], look: [0, 0, 0.6] },
  finale: { pos: [0, 4, 13], look: [0, 1.8, 0] },
}
const GROTTO = new THREE.Vector3(-15, 0, -8)
const CLEAR_R = 8

const SKY_V = /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`
const SKY_F = /* glsl */ `
uniform float uDay; uniform float uTime; uniform float uAurora; varying vec3 vDir;
void main(){
  float h = vDir.y;
  float hh = clamp(h,0.0,1.0);
  vec3 top = mix(vec3(0.02,0.02,0.085), vec3(0.34,0.42,0.84), uDay);
  vec3 hor = mix(vec3(0.19,0.11,0.35), vec3(0.97,0.79,0.9), uDay);
  vec3 c = mix(hor, top, pow(hh, 0.5));
  if(h<0.0) c = hor*0.6;
  float n = sin(vDir.x*5.0+uTime*0.02)*sin(vDir.z*4.0+vDir.y*6.0)+0.5*sin(vDir.x*11.0-vDir.z*9.0+uTime*0.01);
  c += (1.0-uDay)*vec3(0.28,0.1,0.42)*smoothstep(0.3,1.3,n)*0.3*smoothstep(0.05,0.5,hh);
  float band = sin(vDir.x*3.0 + uTime*0.15 + sin(vDir.z*5.0 + uTime*0.25)*1.2);
  float a = smoothstep(0.08,0.3,hh)*smoothstep(0.85,0.4,hh)*(0.5+0.5*band);
  float curtain = 0.55+0.45*sin(vDir.x*38.0+uTime*0.7+band*3.0);
  c += uAurora*a*curtain*mix(vec3(0.1,0.95,0.6), vec3(0.65,0.3,1.0), smoothstep(0.15,0.6,hh))*0.6;
  gl_FragColor = vec4(c,1.0);
}`

const POINT_F = /* glsl */ `varying vec3 vCol; varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d); a*=a; gl_FragColor = vec4(vCol, a*vA); }`

export class World {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera: THREE.PerspectiveCamera
  U: Shared = makeShared()
  onEvent: (e: WorldEvent) => void = () => {}
  high: boolean
  reduced = false
  shot: Shot = 'invite'
  mode: 'none' | 'plant' | 'studio' = 'none'
  tool: Tool = { kind: 'flower', species: 0, color: PALETTE[0], rare: 0 }
  garden: GardenItem[] = []
  cyberUnlocked = false
  flowers: FlowerField
  butterflies: Butterflies
  private clock = new THREE.Clock()
  private t = 0
  private dayTarget = 0
  private aurora = { value: 0 }
  private auroraTarget = 0
  private boostTarget = 0
  private camPos = new THREE.Vector3(...SHOTS.invite.pos)
  private camLook = new THREE.Vector3(...SHOTS.invite.look)
  private pointerNdc = new THREE.Vector2(0, 0)
  private pointerActive = 0
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private treeMats: { m: THREE.MeshBasicMaterial; night: THREE.Color; day: THREE.Color }[] = []
  private moon!: THREE.Sprite
  private moonGlow!: THREE.Sprite
  private moonClicks = 0
  private stars!: THREE.Points
  private fire!: THREE.Points
  private grass!: THREE.Mesh
  private grassCount = 0
  private parts!: { pts: THREE.Points; pos: Float32Array; vel: Float32Array; col: Float32Array; life: Float32Array; max: Float32Array; size: Float32Array; n: number; next: number }
  private shooting: { pos: THREE.Vector3; vel: THREE.Vector3; t: number; life: number; trail: THREE.Vector3[] }[] = []
  private shootPts!: THREE.Points
  private nextShoot = 6
  private sanct!: THREE.Group
  private sanctStars: { s: THREE.Sprite; halo: THREE.Sprite; revealed: boolean }[] = []
  private sanctOrder: number[] = []
  private sanctLine!: THREE.Line
  private grotto!: THREE.Group
  private grottoReveal = -1
  private decoGroup = new THREE.Group()
  private glowTex = glowTexture()
  private sparkTex = sparkleTexture()
  private crystalMat!: THREE.ShaderMaterial
  private finale: { t0: number; queue: { spec: FlowerSpec; at: number }[]; temp: Set<FlowerSpec>; msg: boolean } | null = null
  private plantCount = 0
  private fps = { frames: 0, acc: 0, checked: false }
  private disposed = false
  private raf = 0

  constructor(canvas: HTMLCanvasElement) {
    THREE.ColorManagement.enabled = false
    this.high = !isTouch && (navigator.hardwareConcurrency || 4) >= 4
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.high, powerPreference: 'high-performance', alpha: false })
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.high ? 2 : 1.6))
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600)
    this.scene.fog = new THREE.FogExp2(this.U.uFogColor.value, 0.03)
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.buildSky()
    this.buildGround()
    this.buildTrees()
    this.buildMushrooms()
    this.buildFireflies()
    this.buildParticles()
    this.buildShooting()
    this.buildSanctuary()
    this.buildGrotto()
    this.scene.add(this.decoGroup)
    this.flowers = new FlowerField(this.scene, this.U)
    this.butterflies = new Butterflies(this.scene)
    this.resize()
    window.addEventListener('resize', this.resize)
    this.bindInput(canvas)
    this.loop()
  }

  // ---------- building ----------
  private buildSky() {
    const m = new THREE.ShaderMaterial({ uniforms: { uDay: this.U.uDay, uTime: this.U.uTime, uAurora: this.aurora }, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false, fog: false })
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), m)
    sky.renderOrder = -10
    this.scene.add(sky)
    const N = this.high ? 1800 : 1100
    const pos = new Float32Array(N * 3), size = new Float32Array(N), ph = new Float32Array(N)
    const r = rng(11)
    for (let i = 0; i < N; i++) {
      const u = r() * 2 - 1, th = r() * Math.PI * 2
      const y = Math.abs(u) * 0.98 + 0.02
      const rr = Math.sqrt(1 - y * y)
      pos.set([Math.cos(th) * rr * 320, y * 320, Math.sin(th) * rr * 320], i * 3)
      size[i] = r() < 0.04 ? 3.2 + r() * 2 : 1 + r() * 1.6
      ph[i] = r() * 100
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1))
    const dpr = this.renderer.getPixelRatio()
    this.stars = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: this.U.uTime, uDay: this.U.uDay, uBoost: this.U.uBoost, uDpr: { value: dpr } },
      vertexShader: `attribute float aSize; attribute float aPh; uniform float uTime; uniform float uDay; uniform float uBoost; uniform float uDpr; varying vec3 vCol; varying float vA;
        void main(){ float tw = 0.55+0.45*sin(uTime*(0.8+fract(aPh)*2.0)+aPh); vA = tw*(1.0-uDay*0.96)*(0.75+uBoost*0.5); vCol = mix(vec3(0.85,0.82,1.0), vec3(1.0,0.92,0.75), step(0.7,fract(aPh*3.1)));
        gl_PointSize = aSize*uDpr*(1.0+uBoost*0.8)*(0.8+tw*0.4); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: POINT_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }))
    this.stars.renderOrder = -9
    this.scene.add(this.stars)
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTexture(false), transparent: true, depthWrite: false, fog: false }))
    this.moon.position.set(18, 15, -82)
    this.moon.scale.setScalar(11)
    this.moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#b9a4ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    this.moonGlow.position.copy(this.moon.position)
    this.moonGlow.scale.setScalar(48)
    this.moon.renderOrder = this.moonGlow.renderOrder = -8
    this.scene.add(this.moonGlow, this.moon)
  }

  private buildGround() {
    const g = new THREE.CircleGeometry(90, 72)
    g.rotateX(-Math.PI / 2)
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: this.U.uTime, uDay: this.U.uDay, uFogColor: this.U.uFogColor, uFogDensity: this.U.uFogDensity, uRipple: this.U.uRipple, uPointer: this.U.uPointer },
      vertexShader: `varying vec3 vWp; varying float vFogDepth; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vWp = wp.xyz; vec4 mv = viewMatrix*wp; vFogDepth=-mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uDay; uniform vec4 uPointer; varying vec3 vWp; ${FOG_PARS} ${RIPPLE}
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
        void main(){
          float n = noise(vWp.xz*0.35)*0.6 + noise(vWp.xz*1.3)*0.3 + noise(vWp.xz*4.0)*0.1;
          vec3 night = mix(vec3(0.025,0.04,0.06), vec3(0.06,0.12,0.11), n);
          vec3 day = mix(vec3(0.17,0.27,0.2), vec3(0.3,0.44,0.3), n);
          vec3 c = mix(night, day, uDay);
          float clearing = smoothstep(10.0,0.0,length(vWp.xz));
          c += clearing*mix(vec3(0.1,0.07,0.18), vec3(0.1,0.08,0.06), uDay);
          c += ripple(vWp.xz)*vec3(0.35,0.95,0.75);
          float pd = length(vWp.xz-uPointer.xy); c += vec3(0.45,0.35,0.9)*exp(-pd*pd*1.2)*uPointer.z*0.22;
          gl_FragColor = vec4(applyFog(c),1.0);
        }`,
    })
    this.scene.add(new THREE.Mesh(g, m))
    // grass
    const N = this.high ? 9000 : 4200
    this.grassCount = N
    const base = new THREE.PlaneGeometry(1, 1, 1, 4)
    base.translate(0, 0.5, 0)
    const ig = new THREE.InstancedBufferGeometry()
    ig.index = base.index
    ig.setAttribute('position', base.attributes.position)
    ig.setAttribute('uv', base.attributes.uv)
    const off = new Float32Array(N * 3), scl = new Float32Array(N * 2), rot = new Float32Array(N)
    const r = rng(5)
    for (let i = 0; i < N; i++) {
      const rr = Math.sqrt(r()) * 15, a = r() * Math.PI * 2
      off.set([Math.cos(a) * rr, 0, Math.sin(a) * rr], i * 3)
      scl.set([0.05 + r() * 0.05, rr < 8 ? 0.14 + r() * 0.3 : 0.25 + r() * 0.55], i * 2)
      rot[i] = r() * Math.PI
    }
    ig.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3))
    ig.setAttribute('aScl', new THREE.InstancedBufferAttribute(scl, 2))
    ig.setAttribute('aRot', new THREE.InstancedBufferAttribute(rot, 1))
    ig.instanceCount = N
    const gm = new THREE.ShaderMaterial({
      uniforms: { uTime: this.U.uTime, uDay: this.U.uDay, uFogColor: this.U.uFogColor, uFogDensity: this.U.uFogDensity, uRipple: this.U.uRipple, uPointer: this.U.uPointer },
      vertexShader: `attribute vec3 aOff; attribute vec2 aScl; attribute float aRot; uniform float uTime; uniform vec4 uPointer; varying float vH; varying float vFogDepth; varying vec3 vWp;
        void main(){ vec3 p = position; float h = p.y; vH = h; p.x *= (1.0-h*0.9)*aScl.x; p.y *= aScl.y;
          float c = cos(aRot), s = sin(aRot); p.xz = vec2(c*p.x - s*p.z, s*p.x + c*p.z);
          vec3 wp = p + aOff;
          float w = sin(uTime*1.6 + aOff.x*0.5 + aOff.z*0.3)*0.5 + sin(uTime*2.7+aOff.x*1.3)*0.25;
          wp.x += w*0.14*h*h*aScl.y; wp.z += w*0.07*h*h*aScl.y;
          vec2 d = aOff.xz - uPointer.xy; float dl = length(d);
          float push = smoothstep(1.6,0.0,dl)*uPointer.z;
          wp.xz += normalize(d+0.0001)*push*0.4*h*h*aScl.y*2.0; wp.y -= push*0.15*h*aScl.y;
          vWp = wp; vec4 mv = viewMatrix*vec4(wp,1.0); vFogDepth = -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uDay; varying float vH; varying vec3 vWp; ${FOG_PARS} ${RIPPLE}
        void main(){ vec3 night = mix(vec3(0.02,0.08,0.07), mix(vec3(0.08,0.32,0.24), vec3(0.45,0.36,0.78), smoothstep(0.55,1.0,vH)), vH);
          vec3 day = mix(vec3(0.1,0.25,0.14), mix(vec3(0.3,0.55,0.3), vec3(0.75,0.85,0.55), smoothstep(0.6,1.0,vH)), vH);
          vec3 c = mix(night, day, uDay); c += ripple(vWp.xz)*vec3(0.3,1.0,0.75)*vH*1.4;
          gl_FragColor = vec4(applyFog(c),1.0); }`,
      side: THREE.DoubleSide,
    })
    this.grass = new THREE.Mesh(ig, gm)
    this.grass.frustumCulled = false
    this.scene.add(this.grass)
  }

  private buildTrees() {
    const W = this.high ? 512 : 256
    const texes = Array.from({ length: 6 }, (_, i) => treeTexture(101 + i * 17, W, W * 2))
    const layers = [
      { r: 11.8, n: 16, h: [10, 14], night: '#090614', day: '#1d2b2b' },
      { r: 17.5, n: 22, h: [13, 18], night: '#170f2e', day: '#3c4a5c' },
      { r: 27, n: 28, h: [17, 24], night: '#281c50', day: '#7a7cb0' },
    ]
    const r = rng(31)
    const grottoAng = Math.atan2(GROTTO.x, GROTTO.z)
    layers.forEach((L, li) => {
      const mats = texes.map(t => {
        const m = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, color: L.night, side: THREE.DoubleSide, fog: true })
        this.treeMats.push({ m, night: new THREE.Color(L.night), day: new THREE.Color(L.day) })
        return m
      })
      for (let i = 0; i < L.n; i++) {
        const a = (i / L.n) * Math.PI * 2 + (r() - 0.5) * 0.25 + li * 0.3
        const da = Math.atan2(Math.sin(a - grottoAng), Math.cos(a - grottoAng))
        if (li < 2 && Math.abs(da) < 0.5) continue
        if (li === 0 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.75) continue
        const h = L.h[0] + r() * (L.h[1] - L.h[0])
        const geo = new THREE.PlaneGeometry(h * 0.55, h)
        geo.translate(0, h / 2 - 0.4, 0)
        const rr = L.r + (r() - 0.5) * 3
        const mesh = new THREE.Mesh(geo, mats[Math.floor(r() * mats.length)])
        mesh.position.set(Math.sin(a) * rr, 0, Math.cos(a) * rr)
        mesh.lookAt(0, 0, 0)
        mesh.rotateY((r() - 0.5) * 0.5)
        if (r() < 0.5) mesh.scale.x = -1
        this.scene.add(mesh)
      }
    })
  }

  private buildMushrooms() {
    const r = rng(77)
    const spots: { x: number; z: number; s: number; c: string }[] = []
    const cols = ['#6ee7f9', '#a78bfa', '#34d399', '#f0abfc', '#c4b5fd']
    for (let k = 0; k < 15; k++) {
      const a = r() * Math.PI * 2, rr = 7.8 + r() * 3.2
      const cx = Math.sin(a) * rr, cz = Math.cos(a) * rr
      const n = 2 + Math.floor(r() * 3)
      const c = cols[Math.floor(r() * cols.length)]
      for (let i = 0; i < n; i++) spots.push({ x: cx + (r() - 0.5) * 1.1, z: cz + (r() - 0.5) * 1.1, s: 0.14 + r() * 0.26, c })
    }
    // a little cluster near the challenge stones
    for (let i = 0; i < 4; i++) spots.push({ x: -5.5 + (r() - 0.5) * 1.6, z: -3 + (r() - 0.5) * 1.6, s: 0.16 + r() * 0.2, c: '#34d399' })
    const capG = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    const stemG = new THREE.CylinderGeometry(0.1, 0.16, 1, 8)
    stemG.translate(0, 0.5, 0)
    const uniforms = { uTime: this.U.uTime, uDay: this.U.uDay, uFogColor: this.U.uFogColor, uFogDensity: this.U.uFogDensity, uRipple: this.U.uRipple, uBoost: this.U.uBoost }
    const capM = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `uniform float uTime; varying vec3 vCol; varying vec3 vP; varying vec3 vWp; varying float vPh; varying float vFogDepth;
        void main(){ vCol = instanceColor; vP = position; vPh = instanceMatrix[3].x*1.7 + instanceMatrix[3].z; vec4 wp = modelMatrix*instanceMatrix*vec4(position,1.0); vWp = wp.xyz; vec4 mv = viewMatrix*wp; vFogDepth=-mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uDay; uniform float uBoost; varying vec3 vCol; varying vec3 vP; varying vec3 vWp; varying float vPh; ${FOG_PARS} ${RIPPLE}
        void main(){ float pulse = 0.7+0.3*sin(uTime*1.4+vPh);
          float spots = smoothstep(0.82,0.9, sin(vP.x*13.0)*sin(vP.z*13.0)*0.5+0.5)*step(0.3,vP.y);
          vec3 c = vCol*(0.35+0.75*vP.y)*mix(pulse*1.15, 0.85, uDay) + spots*vec3(1.0)*0.35;
          c += vCol*(ripple(vWp.xz)*1.4 + uBoost*0.4);
          gl_FragColor = vec4(applyFog(c),1.0); }`,
    })
    const stemM = new THREE.ShaderMaterial({ uniforms, vertexShader: `varying float vY; varying float vFogDepth; void main(){ vY = position.y; vec4 mv = viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.0); vFogDepth=-mv.z; gl_Position = projectionMatrix*mv; }`, fragmentShader: `uniform float uDay; varying float vY; ${FOG_PARS} void main(){ vec3 c = mix(vec3(0.5,0.45,0.65), vec3(0.85,0.82,0.95), vY)*mix(0.55,0.9,uDay); gl_FragColor = vec4(applyFog(c),1.0); }` })
    const caps = new THREE.InstancedMesh(capG, capM, spots.length)
    const stems = new THREE.InstancedMesh(stemG, stemM, spots.length)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color()
    const gp = new Float32Array(spots.length * 3), gc = new Float32Array(spots.length * 3), gs = new Float32Array(spots.length)
    spots.forEach((s, i) => {
      const h = s.s * (2.2 + r() * 1.5)
      e.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3)
      q.setFromEuler(e)
      m.compose(new THREE.Vector3(s.x, 0, s.z), q, new THREE.Vector3(s.s, h, s.s))
      stems.setMatrixAt(i, m)
      m.compose(new THREE.Vector3(s.x, h * 0.96, s.z), q, new THREE.Vector3(s.s * 2.6, s.s * 1.6, s.s * 2.6))
      caps.setMatrixAt(i, m)
      caps.setColorAt(i, c.set(s.c))
      gp.set([s.x, h + s.s * 0.6, s.z], i * 3)
      gc.set([c.r, c.g, c.b], i * 3)
      gs[i] = s.s
    })
    this.scene.add(caps, stems)
    // glows
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(gp, 3))
    g.setAttribute('aCol', new THREE.BufferAttribute(gc, 3))
    g.setAttribute('aS', new THREE.BufferAttribute(gs, 1))
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: this.U.uTime, uDay: this.U.uDay, uDpr: { value: this.renderer.getPixelRatio() }, uBoost: this.U.uBoost },
      vertexShader: `attribute vec3 aCol; attribute float aS; uniform float uTime; uniform float uDay; uniform float uDpr; uniform float uBoost; varying vec3 vCol; varying float vA;
        void main(){ vCol = aCol; vA = (0.32+0.12*sin(uTime*1.4+position.x*1.7+position.z))*(1.0-uDay*0.8)*(1.0+uBoost); vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = aS*2600.0*uDpr/(-mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: POINT_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    this.scene.add(pts)
  }

  private buildFireflies() {
    const N = this.high ? 360 : 180
    const base = new Float32Array(N * 3), seed = new Float32Array(N)
    const r = rng(9)
    for (let i = 0; i < N; i++) {
      const rr = Math.sqrt(r()) * 13, a = r() * Math.PI * 2
      base.set([Math.cos(a) * rr, 0.3 + r() * 3.6, Math.sin(a) * rr], i * 3)
      seed[i] = r()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(base, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    this.fire = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uTime: this.U.uTime, uDay: this.U.uDay, uPointer: this.U.uPointer, uBoost: this.U.uBoost, uDpr: { value: this.renderer.getPixelRatio() } },
      vertexShader: `attribute float aSeed; uniform float uTime; uniform float uDay; uniform vec4 uPointer; uniform float uBoost; uniform float uDpr; varying vec3 vCol; varying float vA;
        void main(){ float sp = 0.6+aSeed;
          vec3 p = position + vec3(sin(uTime*0.3*sp+aSeed*6.0)*1.3, sin(uTime*0.5*sp+aSeed*3.0)*0.5, cos(uTime*0.27*sp+aSeed*4.0)*1.3);
          vec3 toP = vec3(uPointer.x, 1.2, uPointer.y) - p; float d = length(toP);
          p += toP*uPointer.z*0.4*smoothstep(5.0,0.0,d);
          float b = 0.5+0.5*sin(uTime*(1.2+aSeed*2.0)+aSeed*40.0); b = b*b*b;
          vCol = aSeed<0.6 ? vec3(1.0,0.86,0.45) : (aSeed<0.8 ? vec3(0.45,1.0,0.75) : vec3(0.8,0.66,1.0));
          vA = (0.25+0.75*b)*(1.0-uDay*0.7)*(1.0+uBoost*0.6);
          vec4 mv = modelViewMatrix*vec4(p,1.0); gl_PointSize = (14.0+uBoost*8.0)*uDpr*(0.5+b)*6.0/(-mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: POINT_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    this.fire.frustumCulled = false
    this.scene.add(this.fire)
  }

  private buildParticles() {
    const N = 900
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), life = new Float32Array(N), size = new Float32Array(N)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aLife', new THREE.BufferAttribute(life, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uDpr: { value: this.renderer.getPixelRatio() } },
      vertexShader: `attribute vec3 aCol; attribute float aLife; attribute float aSize; uniform float uDpr; varying vec3 vCol; varying float vA;
        void main(){ vCol = aCol; vA = aLife; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = aSize*uDpr*aLife*60.0/(-mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: POINT_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    pts.frustumCulled = false
    this.scene.add(pts)
    this.parts = { pts, pos, vel: new Float32Array(N * 3), col, life, max: new Float32Array(N), size, n: N, next: 0 }
  }

  burst(at: THREE.Vector3, color: string, n = 40, speed = 2.5, sizeMul = 1) {
    const P = this.parts, c = new THREE.Color(color)
    if (this.reduced) n = Math.ceil(n / 3)
    for (let k = 0; k < n; k++) {
      const i = P.next
      P.next = (P.next + 1) % P.n
      P.pos.set([at.x, at.y, at.z], i * 3)
      const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 2 - 1)
      const s = speed * (0.3 + Math.random() * 0.7)
      P.vel.set([Math.sin(ph) * Math.cos(th) * s, Math.abs(Math.cos(ph)) * s * 0.9 + 0.4, Math.sin(ph) * Math.sin(th) * s], i * 3)
      const cc = c.clone().offsetHSL((Math.random() - 0.5) * 0.08, 0, Math.random() * 0.2)
      P.col.set([cc.r, cc.g, cc.b], i * 3)
      P.max[i] = 1 + Math.random() * 1.2
      P.life[i] = 1
      P.size[i] = (1.5 + Math.random() * 2.5) * sizeMul
    }
  }

  private buildShooting() {
    const N = 6 * 22
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(N * 3).fill(1), 3))
    g.setAttribute('aLife', new THREE.BufferAttribute(new Float32Array(N), 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(N), 1))
    this.shootPts = new THREE.Points(g, this.parts.pts.material as THREE.ShaderMaterial)
    this.shootPts.frustumCulled = false
    this.scene.add(this.shootPts)
  }

  private spawnShooting() {
    if (this.shooting.length >= 6) return
    const fwd = new THREE.Vector3()
    this.camera.getWorldDirection(fwd)
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize()
    const dir = Math.random() < 0.5 ? 1 : -1
    const start = this.camera.position.clone().addScaledVector(fwd, 70).addScaledVector(right, -dir * (15 + Math.random() * 20)).add(new THREE.Vector3(0, 14 + Math.random() * 16, 0))
    if (start.y < 18) start.y = 18 + Math.random() * 10
    const vel = right.clone().multiplyScalar(dir * 26).add(new THREE.Vector3(0, -9, 0))
    this.shooting.push({ pos: start, vel, t: 0, life: 2.6, trail: [] })
  }

  private buildSanctuary() {
    this.sanct = new THREE.Group()
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTex, color: '#d9ccff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }))
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#9d7bff', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }))
      s.renderOrder = halo.renderOrder = 20
      this.sanct.add(halo, s)
      this.sanctStars.push({ s, halo, revealed: false })
    }
    const lg = new THREE.BufferGeometry()
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3))
    this.sanctLine = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: '#cbb8ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthTest: false, fog: false }))
    lg.setDrawRange(0, 0)
    this.sanct.add(this.sanctLine)
    this.sanct.visible = false
    this.scene.add(this.sanct)
  }

  private layoutSanctuary() {
    const aspect = this.camera.aspect
    const sx = Math.min(1, Math.max(0.42, aspect / 1.5))
    const sy = Math.min(1.7, 1 / sx)
    const pts = [[-12, 22.5], [-7, 29], [-2.2, 24.4], [2.6, 30.2], [7.6, 24], [12.4, 28.6]]
    pts.forEach(([x, y], i) => {
      const p = new THREE.Vector3(x * sx, 26 + (aspect < 0.8 ? 4 : 0) + (y - 26.3) * sy, -36)
      this.sanctStars[i].s.position.copy(p)
      this.sanctStars[i].halo.position.copy(p)
    })
    this.updateLine()
  }

  private updateLine() {
    const a = this.sanctLine.geometry.attributes.position as THREE.BufferAttribute
    this.sanctOrder.forEach((idx, k) => a.setXYZ(k, ...(this.sanctStars[idx].s.position.toArray() as [number, number, number])))
    a.needsUpdate = true
    this.sanctLine.geometry.setDrawRange(0, this.sanctOrder.length)
  }

  resetSanctuary() {
    this.sanctOrder = []
    this.sanctStars.forEach(s => (s.revealed = false))
    this.updateLine()
  }

  private buildGrotto() {
    this.grotto = new THREE.Group()
    this.grotto.position.copy(GROTTO)
    this.crystalMat = new THREE.ShaderMaterial({
      uniforms: { uTime: this.U.uTime, uFogColor: this.U.uFogColor, uFogDensity: this.U.uFogDensity },
      vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY; varying float vFogDepth; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); vY = position.y; vec4 mv = viewMatrix*wp; vFogDepth=-mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; varying float vY; ${FOG_PARS}
        void main(){ float f = pow(1.0-abs(dot(normalize(vN), vV)), 2.0); vec3 c = mix(vec3(0.05,0.75,0.5), vec3(0.6,0.35,1.0), smoothstep(-0.6,0.9,vY+0.2*sin(uTime)));
          c = c*0.65 + f*vec3(0.9,0.95,1.0)*0.9 + 0.12*sin(uTime*2.0+vY*4.0); gl_FragColor = vec4(applyFog(c),1.0); }`,
    })
    const cg = new THREE.OctahedronGeometry(1, 0)
    const r = rng(3)
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + r() * 0.4, rr = 1.2 + r() * 1.6
      const m = new THREE.Mesh(cg, this.crystalMat)
      const h = 0.8 + r() * 1.6
      m.scale.set(0.22 + r() * 0.15, h, 0.22 + r() * 0.15)
      m.position.set(Math.cos(a) * rr, h * 0.55, Math.sin(a) * rr)
      m.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5)
      this.grotto.add(m)
    }
    const heart = new THREE.Mesh(cg, this.crystalMat)
    heart.scale.set(0.45, 0.9, 0.45)
    heart.position.y = 2
    heart.name = 'heart'
    this.grotto.add(heart)
    const hg = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#6ef0c0', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }))
    hg.scale.setScalar(5)
    hg.position.y = 2
    this.grotto.add(hg)
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.22, 96), new THREE.MeshBasicMaterial({ color: '#7cf5c9', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }))
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.03
    ring.name = 'ring'
    this.grotto.add(ring)
    const ring2 = ring.clone()
    ring2.scale.setScalar(0.72)
    ring2.name = 'ring2'
    this.grotto.add(ring2)
    this.grotto.visible = false
    this.grotto.scale.setScalar(0.001)
    this.scene.add(this.grotto)
  }

  // ---------- public API ----------
  setShot(s: Shot) {
    this.shot = s
    this.sanct.visible = s === 'sanctuary'
    if (s === 'grotto' && this.grottoReveal < 0) this.unlockGrotto()
    if (s === 'sanctuary') this.nextShoot = this.t + 2
    if (this.reduced) this.snapCamera()
  }

  setDay(day: boolean) { this.dayTarget = day ? 1 : 0 }
  get isDay() { return this.dayTarget > 0.5 }

  unlockGrotto() {
    this.cyberUnlocked = true
    if (this.grottoReveal >= 0) return
    this.grotto.visible = true
    this.grottoReveal = this.t
  }

  revealedStars() { return this.sanctOrder.slice() }

  setGarden(items: GardenItem[]) {
    this.flowers.clear()
    this.butterflies.clear()
    this.decoGroup.clear()
    this.garden = []
    const now = this.t
    for (const it of items) this.addItem(it, now, true)
  }

  clearGarden() {
    this.setGarden([])
    this.onEvent({ type: 'garden' })
  }

  private addItem(it: GardenItem, now: number, instant = false) {
    if (it.k === 'f') this.flowers.add(it.s, now, instant)
    else if (it.k === 'b') this.butterflies.spawn(new THREE.Vector3(it.x, it.y, it.z), it.c)
    else this.addDeco(it.d, it.x, it.z, it.c, it.y)
    this.garden.push(it)
  }

  private addDeco(kind: DecoKind, x: number, z: number, color: string, y?: number) {
    const g = new THREE.Group()
    g.position.set(x, 0, z)
    const glow = (s: number, yy: number, op = 0.7) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }))
      sp.scale.setScalar(s)
      sp.position.y = yy
      g.add(sp)
    }
    if (kind === 'star') {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
      const yy = y ?? 1.8 + Math.random() * 1.4
      sp.scale.setScalar(1.1)
      sp.position.y = yy
      sp.name = 'twinkle'
      g.add(sp)
      glow(1.8, yy, 0.45)
      g.userData.y = yy
    } else if (kind === 'lantern') {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.3, 6), new THREE.MeshBasicMaterial({ color: '#1b1530' }))
      post.position.y = 0.65
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.5) }))
      orb.position.y = 1.38
      orb.name = 'bob'
      g.add(post, orb)
      glow(1.6, 1.38)
    } else if (kind === 'mushroom') {
      const s = 0.3 + Math.random() * 0.15
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, s * 1.5, 8), new THREE.MeshBasicMaterial({ color: '#d9d2f0' }))
      stem.position.y = s * 0.75
      const cap = new THREE.Mesh(new THREE.SphereGeometry(s * 0.7, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color }))
      cap.position.y = s * 1.45
      cap.scale.y = 0.75
      g.add(stem, cap)
      glow(1.3, s * 1.5, 0.55)
    } else {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), this.crystalMat)
      c.scale.set(0.18, 0.55, 0.18)
      c.position.y = 0.45
      c.rotation.z = (Math.random() - 0.5) * 0.4
      g.add(c)
      glow(1.4, 0.5, 0.45)
    }
    g.scale.setScalar(0.01)
    g.userData.born = this.t
    this.decoGroup.add(g)
  }

  plantRandom(x?: number, z?: number) {
    if (x === undefined || z === undefined) {
      const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 5
      x = Math.cos(a) * r
      z = Math.sin(a) * r
    }
    this.plantAt(x, z)
  }

  private plantAt(x: number, z: number) {
    const now = this.t
    this.U.uRipple.value.set(x, z, now, 1)
    if (this.mode === 'studio') {
      const tl = this.tool
      let it: GardenItem
      if (tl.kind === 'flower') {
        const seed = Math.floor(Math.random() * 1e9)
        const spec: FlowerSpec = tl.rare === 2
          ? { x, z, color: '#14b886', tip: '#c4a8ff', species: 2, rare: 2, seed, size: 1.45 }
          : { x, z, color: tl.color, tip: makeTip(tl.color), species: tl.species, rare: 0, seed, size: 1.15 + Math.random() * 0.4 }
        it = { k: 'f', s: spec }
      } else if (tl.kind === 'butterfly') it = { k: 'b', x, y: 1.4, z, c: tl.color }
      else it = { k: 'd', d: tl.kind, x, z, c: tl.color, y: tl.kind === 'star' ? 1.8 + Math.random() * 1.4 : undefined }
      this.addItem(it, now)
      this.burst(new THREE.Vector3(x, 0.6, z), tl.color, 26, 2)
      this.onEvent({ type: 'plant', rare: it.k === 'f' ? it.s.rare : 0, count: this.flowers.count })
      this.onEvent({ type: 'garden' })
      return
    }
    const spec = randomSpec(x, z, { rareRoll: Math.random(), cyber: this.cyberUnlocked, seed: Math.floor(Math.random() * 1e9) })
    this.addItem({ k: 'f', s: spec }, now)
    this.plantCount++
    this.burst(new THREE.Vector3(x, 0.5, z), spec.rare === 1 ? '#ffe9a8' : spec.color, spec.rare ? 70 : 28, spec.rare ? 3.2 : 2)
    if (this.plantCount % 5 === 0) {
      const c = PALETTE[Math.floor(Math.random() * PALETTE.length)]
      this.addItem({ k: 'b', x, y: 1.2, z, c }, now)
      this.onEvent({ type: 'butterfly' })
    }
    if (this.plantCount === 21) {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2
        this.addItem({ k: 'd', d: 'mushroom', x: x + Math.cos(a) * 1.3, z: z + Math.sin(a) * 1.3, c: '#a78bfa' }, now)
      }
      this.onEvent({ type: 'fairyRing' })
    }
    this.onEvent({ type: 'plant', rare: spec.rare, count: this.flowers.count })
    this.onEvent({ type: 'garden' })
  }

  playFinale(instant = false) {
    this.endFinale()
    const N = this.high ? 300 : 190
    const queue: { spec: FlowerSpec; at: number }[] = []
    const temp = new Set<FlowerSpec>()
    const cols = ['#b79cff', '#7b5cff', '#f6d27a', '#34d399', '#ff7eb6', '#8fe3ff', '#c4b5fd', '#f0abfc']
    for (let i = 0; i < N; i++) {
      const r = 0.6 + Math.sqrt(i / N) * 7.6, a = i * 2.39996
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      const color = cols[i % cols.length]
      const rare = (i % 23 === 0 ? 1 : i % 17 === 0 ? 2 : 0) as 0 | 1 | 2
      const spec: FlowerSpec = rare === 1 ? { x, z, color: '#f6d27a', tip: '#fffbe8', species: 2, rare: 1, seed: i * 7919, size: 1.2 }
        : rare === 2 ? { x, z, color: '#14b886', tip: '#c4a8ff', species: 2, rare: 2, seed: i * 7919, size: 1.1 }
        : { x, z, color, tip: makeTip(color), species: (i % 4) as Species, rare: 0, seed: i * 7919 + 1, size: 1.0 + ((i * 37) % 10) / 20 }
      temp.add(spec)
      queue.push({ spec, at: this.t + 0.8 + (i / N) * 6.5 })
    }
    this.finale = { t0: this.t, queue, temp, msg: false }
    if (instant) {
      for (const q of queue) this.flowers.add(q.spec, this.t, true)
      queue.length = 0
      this.finale.t0 = this.t - 9
      this.finale.msg = true
      this.aurora.value = 1
      this.U.uBoost.value = 1
      this.U.uDay.value = 0
    }
    this.dayTarget = 0
    this.auroraTarget = 1
    this.boostTarget = 1
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2
      setTimeout(() => {
        if (!this.finale) return
        this.butterflies.spawn(new THREE.Vector3(Math.cos(a) * 12, 1 + Math.random() * 3, Math.sin(a) * 12), cols[i % cols.length], false)
      }, 1500 + i * 120)
    }
    this.butterflies.gather = new THREE.Vector3(0, 2.4, 0)
  }

  endFinale() {
    if (!this.finale) return
    const temp = this.finale.temp
    this.finale = null
    this.flowers.removeWhere(s => temp.has(s))
    this.butterflies.removeTemporary()
    this.butterflies.gather = null
    this.auroraTarget = 0
    this.boostTarget = 0
  }

  capture(): string {
    this.renderer.render(this.scene, this.camera)
    return this.renderer.domElement.toDataURL('image/jpeg', 0.92)
  }

  pointerToScreen(v: THREE.Vector3) {
    const p = v.clone().project(this.camera)
    const el = this.renderer.domElement
    return { x: (p.x * 0.5 + 0.5) * el.clientWidth, y: (-p.y * 0.5 + 0.5) * el.clientHeight, behind: p.z > 1 }
  }

  // ---------- input ----------
  private bindInput(canvas: HTMLCanvasElement) {
    let down: { x: number; y: number; t: number } | null = null
    const setNdc = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      this.pointerNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    }
    canvas.addEventListener('pointermove', e => { setNdc(e); this.pointerActive = 1 })
    canvas.addEventListener('pointerleave', () => { this.pointerActive = 0 })
    canvas.addEventListener('pointerdown', e => { setNdc(e); this.pointerActive = 1; down = { x: e.clientX, y: e.clientY, t: performance.now() } })
    canvas.addEventListener('pointerup', e => {
      if (!down) return
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y)
      if (moved < 14 && performance.now() - down.t < 800) this.tap(e.clientX, e.clientY, e.pointerType === 'touch')
      down = null
      if (e.pointerType === 'touch') setTimeout(() => (this.pointerActive = 0), 600)
    })
  }

  private tap(cx: number, cy: number, touch: boolean) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const x = cx - rect.left, y = cy - rect.top
    const R = touch ? 56 : 40
    if (this.shot === 'sanctuary') {
      let best = -1, bd = R * 1.3
      this.sanctStars.forEach((s, i) => {
        const p = this.pointerToScreen(s.s.position)
        const d = Math.hypot(p.x - x, p.y - y)
        if (d < bd) { bd = d; best = i }
      })
      if (best >= 0) {
        const st = this.sanctStars[best]
        if (!st.revealed) { st.revealed = true; this.sanctOrder.push(best); this.updateLine() }
        this.burst(st.s.position, '#e9dcff', 50, 4, 6)
        this.onEvent({ type: 'star', index: best })
        return
      }
    }
    for (let i = 0; i < this.shooting.length; i++) {
      const s = this.shooting[i]
      const p = this.pointerToScreen(s.pos)
      if (!p.behind && Math.hypot(p.x - x, p.y - y) < R * 1.6) {
        this.burst(s.pos, '#fff3c4', 70, 6, 8)
        this.shooting.splice(i, 1)
        this.onEvent({ type: 'wish' })
        return
      }
    }
    const mp = this.pointerToScreen(this.moon.position)
    const mr = Math.max(28, Math.abs(this.pointerToScreen(this.moon.position.clone().add(new THREE.Vector3(5.5, 0, 0))).x - mp.x))
    if (!mp.behind && Math.hypot(mp.x - x, mp.y - y) < mr) {
      this.moonClicks++
      this.burst(this.moon.position, '#efe6ff', 30, 6, 10)
      if (this.moonClicks === 5) (this.moon.material as THREE.SpriteMaterial).map = moonTexture(true)
      this.onEvent({ type: 'moon', count: this.moonClicks })
      return
    }
    if (this.mode === 'none') return
    const ndc = new THREE.Vector2((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1)
    this.ray.setFromCamera(ndc, this.camera)
    const hit = new THREE.Vector3()
    if (!this.ray.ray.intersectPlane(this.plane, hit)) return
    const d = Math.hypot(hit.x, hit.z)
    if (d > CLEAR_R + 3) return
    if (d > CLEAR_R) hit.multiplyScalar(CLEAR_R / d)
    this.plantAt(hit.x, hit.z)
  }

  // ---------- loop ----------
  private resize = () => {
    const w = window.innerWidth, h = window.innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.fov = w / h < 0.8 ? 62 : 50
    this.camera.updateProjectionMatrix()
    this.layoutSanctuary()
  }

  private targetFor(s: Shot) {
    const sh = SHOTS[s]
    const look = new THREE.Vector3(...sh.look)
    const pos = new THREE.Vector3(...sh.pos)
    if (this.camera.aspect < 0.8 && s !== 'sanctuary' && s !== 'invite') pos.sub(look).multiplyScalar(s === 'grotto' ? 1.1 : 1.28).add(look)
    if (s === 'finale' && this.finale) {
      const ft = this.t - this.finale.t0
      const a = ft * 0.09 + 0.0
      const rad = (this.camera.aspect < 0.8 ? 15 : 12.5) - Math.min(ft, 10) * 0.15
      pos.set(Math.sin(a) * rad, 3 + Math.min(ft, 12) * 0.32, Math.cos(a) * rad)
      look.set(0, 1.4 + Math.min(ft, 10) * 0.08, 0)
    }
    return { pos, look }
  }

  snapCamera() {
    const { pos, look } = this.targetFor(this.shot)
    this.camPos.copy(pos)
    this.camLook.copy(look)
  }

  private loop = () => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.t += dt
    const t = this.t
    this.U.uTime.value = t
    // adaptive quality
    if (!this.fps.checked && t > 1.5) {
      this.fps.frames++
      this.fps.acc += dt
      if (this.fps.acc > 2.5) {
        const fps = this.fps.frames / this.fps.acc
        this.fps.checked = true
        if (fps < 42) {
          this.renderer.setPixelRatio(Math.min(1, window.devicePixelRatio))
          ;(this.grass.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.floor(this.grassCount * 0.55)
          this.resize()
        }
      }
    }
    // environment
    const k = 1 - Math.exp(-dt * 0.9)
    this.U.uDay.value += (this.dayTarget - this.U.uDay.value) * k
    this.aurora.value += (this.auroraTarget - this.aurora.value) * k
    this.U.uBoost.value += (this.boostTarget - this.U.uBoost.value) * k
    const day = this.U.uDay.value
    this.U.uFogColor.value.setRGB(0.086 + (0.66 - 0.086) * day, 0.059 + (0.6 - 0.059) * day, 0.19 + (0.84 - 0.19) * day)
    this.U.uFogDensity.value = 0.03 - day * 0.008
    ;(this.scene.fog as THREE.FogExp2).density = this.U.uFogDensity.value * 0.9
    for (const tm of this.treeMats) tm.m.color.copy(tm.night).lerp(tm.day, day)
    ;(this.moon.material as THREE.SpriteMaterial).opacity = 1 - day * 0.55
    ;(this.moonGlow.material as THREE.SpriteMaterial).opacity = 0.55 * (1 - day * 0.8)
    // pointer → ground
    this.ray.setFromCamera(this.pointerNdc, this.camera)
    const hit = new THREE.Vector3()
    const pv = this.U.uPointer.value
    if (this.ray.ray.intersectPlane(this.plane, hit)) { pv.x = hit.x; pv.y = hit.z }
    pv.z += ((this.reduced ? 0 : this.pointerActive) - pv.z) * (1 - Math.exp(-dt * 4))
    // camera
    const { pos, look } = this.targetFor(this.shot)
    if (!this.reduced) {
      pos.x += this.pointerNdc.x * 0.35 * this.pointerActive
      pos.y += this.pointerNdc.y * 0.18 * this.pointerActive
    }
    const ck = this.reduced ? 1 : 1 - Math.exp(-dt * (this.shot === 'finale' ? 0.9 : 1.25))
    this.camPos.lerp(pos, ck)
    this.camLook.lerp(look, ck)
    this.camera.position.copy(this.camPos)
    this.camera.lookAt(this.camLook)
    // flowers / finale
    if (this.finale) {
      const f = this.finale
      let added = 0
      while (f.queue.length && f.queue[0].at <= t && added < 12) {
        const q = f.queue.shift()!
        this.flowers.add(q.spec, t)
        if (added === 0 && Math.random() < 0.4) this.burst(new THREE.Vector3(q.spec.x, 0.6, q.spec.z), q.spec.color, 10, 1.6)
        added++
      }
      if (!f.msg && t - f.t0 > 8.2) { f.msg = true; this.onEvent({ type: 'finaleMessage' }) }
      if (Math.random() < dt * 3) this.burst(new THREE.Vector3((Math.random() - 0.5) * 12, 0.3, (Math.random() - 0.5) * 12), ['#f6d27a', '#b79cff', '#34d399'][Math.floor(Math.random() * 3)], 6, 1.2)
    }
    this.flowers.update(t)
    this.butterflies.update(t, dt)
    // decorations
    for (const g of this.decoGroup.children) {
      const age = t - g.userData.born
      const s = age < 1 ? 1 - Math.pow(1 - age, 3) : 1
      g.scale.setScalar(Math.max(0.01, s))
      const tw = g.getObjectByName('twinkle')
      if (tw) { tw.position.y = g.userData.y + Math.sin(t * 1.2 + g.position.x) * 0.12; tw.scale.setScalar(1 + Math.sin(t * 3 + g.position.z) * 0.15) }
      const bob = g.getObjectByName('bob')
      if (bob) bob.position.y = 1.38 + Math.sin(t * 2 + g.position.x) * 0.04
    }
    // grotto
    if (this.grottoReveal >= 0) {
      const a = Math.min(1, (t - this.grottoReveal) / 2.2)
      this.grotto.scale.setScalar(Math.max(0.001, 1 - Math.pow(1 - a, 3)))
      const heart = this.grotto.getObjectByName('heart')!
      heart.rotation.y = t * 0.6
      heart.position.y = 2 + Math.sin(t * 1.3) * 0.15
      this.grotto.getObjectByName('ring')!.rotation.z = t * 0.15
      this.grotto.getObjectByName('ring2')!.rotation.z = -t * 0.22
      if (this.shot === 'grotto' && Math.random() < dt * 4) this.burst(GROTTO.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0.2, (Math.random() - 0.5) * 4)), Math.random() < 0.5 ? '#6ef0c0' : '#b79cff', 4, 1.2)
    }
    // sanctuary stars
    if (this.sanct.visible) {
      this.sanctStars.forEach((s, i) => {
        const pulse = 1 + Math.sin(t * 2.2 + i * 1.3) * 0.18
        const big = s.revealed ? 4.4 : 3.2
        s.s.scale.setScalar(big * pulse)
        s.halo.scale.setScalar((s.revealed ? 12 : 8) * pulse)
        ;(s.s.material as THREE.SpriteMaterial).color.set(s.revealed ? '#fff4d6' : '#d9ccff')
        ;(s.halo.material as THREE.SpriteMaterial).color.set(s.revealed ? '#f6d27a' : '#9d7bff')
      })
    }
    // shooting stars
    if (this.shot !== 'invite' && t > this.nextShoot) {
      this.spawnShooting()
      this.nextShoot = t + (this.shot === 'sanctuary' || this.shot === 'finale' ? 2.2 + Math.random() * 3 : 9 + Math.random() * 9)
    }
    const sp = this.shootPts.geometry
    const spos = sp.attributes.position as THREE.BufferAttribute, slife = sp.attributes.aLife as THREE.BufferAttribute, ssize = sp.attributes.aSize as THREE.BufferAttribute
    slife.array.fill(0)
    this.shooting = this.shooting.filter(s => (s.t += dt) < s.life)
    this.shooting.forEach((s, si) => {
      s.pos.addScaledVector(s.vel, dt)
      s.trail.unshift(s.pos.clone())
      if (s.trail.length > 22) s.trail.pop()
      const fade = Math.min(1, s.t * 3, (s.life - s.t) * 2)
      s.trail.forEach((p, j) => {
        const k2 = si * 22 + j
        spos.setXYZ(k2, p.x, p.y, p.z)
        slife.setX(k2, fade * (1 - j / 22))
        ssize.setX(k2, j === 0 ? 130 : 70 * (1 - j / 22))
      })
    })
    spos.needsUpdate = slife.needsUpdate = ssize.needsUpdate = true
    // particles
    const P = this.parts
    for (let i = 0; i < P.n; i++) {
      if (P.life[i] <= 0) continue
      P.life[i] -= dt / P.max[i]
      P.vel[i * 3 + 1] -= dt * 1.2
      P.vel[i * 3] *= 0.985
      P.vel[i * 3 + 2] *= 0.985
      P.pos[i * 3] += P.vel[i * 3] * dt
      P.pos[i * 3 + 1] += P.vel[i * 3 + 1] * dt
      P.pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt
      if (P.life[i] < 0) P.life[i] = 0
    }
    const pg = P.pts.geometry
    pg.attributes.position.needsUpdate = pg.attributes.aLife.needsUpdate = pg.attributes.aCol.needsUpdate = pg.attributes.aSize.needsUpdate = true
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this.resize)
    this.renderer.dispose()
  }
}
