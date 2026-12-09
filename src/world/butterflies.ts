import * as THREE from 'three'
import { wingTexture, glowTexture } from './tex'

function wingGeometry() {
  const s = new THREE.Shape()
  s.moveTo(0, 0.02)
  s.bezierCurveTo(0.25, 0.5, 0.9, 0.75, 0.95, 0.4)
  s.bezierCurveTo(1.0, 0.15, 0.5, 0.05, 0.12, 0.0)
  s.bezierCurveTo(0.55, -0.1, 0.75, -0.35, 0.6, -0.6)
  s.bezierCurveTo(0.45, -0.78, 0.15, -0.4, 0, -0.02)
  const g = new THREE.ShapeGeometry(s, 8)
  const uv = g.attributes.uv as THREE.BufferAttribute
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), 0.5 - p.getY(i) * 0.6)
  g.rotateX(Math.PI / 2)
  return g
}

interface B {
  g: THREE.Group
  l: THREE.Mesh
  r: THREE.Mesh
  pos: THREE.Vector3
  vel: THREE.Vector3
  target: THREE.Vector3
  next: number
  phase: number
  speed: number
  orbit: number // finale orbit radius, 0 = wander
}

export class Butterflies {
  list: B[] = []
  private geo = wingGeometry()
  private tex = wingTexture()
  private glow = glowTexture()
  private scene: THREE.Scene
  gather: THREE.Vector3 | null = null

  constructor(scene: THREE.Scene) { this.scene = scene }

  spawn(at: THREE.Vector3, color: string, permanent = true) {
    if (this.list.length > 60) return
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, color, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: true })
    const g = new THREE.Group()
    const l = new THREE.Mesh(this.geo, mat)
    const r = new THREE.Mesh(this.geo, mat)
    r.scale.x = -1
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.22, 3, 6), new THREE.MeshBasicMaterial({ color: '#1a1030', fog: true }))
    body.rotation.x = Math.PI / 2
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }))
    halo.scale.setScalar(1.1)
    g.add(l, r, body, halo)
    g.scale.setScalar(0.42)
    g.position.copy(at)
    g.userData.permanent = permanent
    this.scene.add(g)
    this.list.push({ g, l, r, pos: g.position, vel: new THREE.Vector3(), target: at.clone(), next: 0, phase: Math.random() * 10, speed: 1 + Math.random() * 0.6, orbit: 0 })
  }

  removeTemporary() {
    this.list = this.list.filter(b => {
      if (b.g.userData.permanent) return true
      this.scene.remove(b.g)
      return false
    })
  }

  clear() {
    for (const b of this.list) this.scene.remove(b.g)
    this.list = []
  }

  update(t: number, dt: number) {
    const tmp = new THREE.Vector3()
    this.list.forEach((b, i) => {
      if (this.gather) {
        const a = t * 0.5 * b.speed + i * 0.9
        const rad = 1.4 + (i % 5) * 0.55
        b.target.set(this.gather.x + Math.cos(a) * rad, this.gather.y + Math.sin(t * 0.8 + i) * 0.6 + (i % 4) * 0.35, this.gather.z + Math.sin(a) * rad)
      } else if (t > b.next) {
        const ang = Math.random() * Math.PI * 2, rr = Math.random() * 6.5
        b.target.set(Math.cos(ang) * rr, 0.7 + Math.random() * 2.2, Math.sin(ang) * rr)
        b.next = t + 3 + Math.random() * 4
      }
      tmp.subVectors(b.target, b.pos)
      const d = tmp.length()
      tmp.normalize().multiplyScalar(Math.min(d, 2) * 1.6 * b.speed)
      b.vel.lerp(tmp, 1 - Math.exp(-dt * 1.8))
      b.vel.y += Math.sin(t * 3 + b.phase) * 0.02
      b.pos.addScaledVector(b.vel, dt)
      const flap = Math.sin(t * 15 * b.speed + b.phase) * 1.05
      b.l.rotation.z = flap
      b.r.rotation.z = -flap
      tmp.copy(b.pos).add(b.vel)
      if (b.vel.lengthSq() > 0.0004) b.g.lookAt(tmp)
    })
  }
}
