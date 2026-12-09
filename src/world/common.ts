import * as THREE from 'three'

export interface Shared {
  uTime: { value: number }
  uDay: { value: number }
  uFogColor: { value: THREE.Color }
  uFogDensity: { value: number }
  uRipple: { value: THREE.Vector4 }
  uPointer: { value: THREE.Vector4 }
  uBoost: { value: number }
}

export function makeShared(): Shared {
  return {
    uTime: { value: 0 },
    uDay: { value: 0 },
    uFogColor: { value: new THREE.Color('#160f30') },
    uFogDensity: { value: 0.03 },
    uRipple: { value: new THREE.Vector4(0, 0, -100, 0) },
    uPointer: { value: new THREE.Vector4(0, 0, 0, 0) },
    uBoost: { value: 0 },
  }
}

export const FOG_PARS = /* glsl */ `
uniform vec3 uFogColor; uniform float uFogDensity; varying float vFogDepth;
vec3 applyFog(vec3 c){ float f = 1.0 - exp(-uFogDensity*uFogDensity*vFogDepth*vFogDepth); return mix(c, uFogColor, clamp(f,0.0,1.0)); }
`
export const RIPPLE = /* glsl */ `
uniform vec4 uRipple; uniform float uTime;
float ripple(vec2 p){ float age = uTime - uRipple.z; if(age<0.0||age>3.0) return 0.0; float d = length(p - uRipple.xy); float r = age*4.5; return exp(-pow((d-r)*1.6,2.0)) * exp(-age*1.1) * uRipple.w; }
`
export const SWAY = /* glsl */ `
vec3 sway(vec3 wp, float h){ float w = sin(uTime*1.3 + wp.x*0.6 + wp.z*0.4) + 0.5*sin(uTime*2.1 + wp.x*1.7); wp.x += w*0.035*h; wp.z += cos(uTime*1.1 + wp.z*0.8)*0.025*h; return wp; }
`

export const PALETTE = ['#b79cff', '#7b5cff', '#f6d27a', '#34d399', '#ff7eb6', '#8fe3ff', '#5b4bd8', '#f3eefe']
export const PALETTE_NAMES = ['Lavender', 'Violet', 'Moon gold', 'Emerald', 'Rose', 'Ice', 'Midnight', 'Starlight']

export const isTouch = typeof window !== 'undefined' && matchMedia('(pointer: coarse)').matches
