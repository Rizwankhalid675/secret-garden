// Everything is stored only in this browser (localStorage). Nothing leaves the device.
export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem('sg1.' + key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
export function save(key: string, value: unknown) {
  try { localStorage.setItem('sg1.' + key, JSON.stringify(value)) } catch { /* private mode: fine */ }
}

type Fn = (v: string) => void
const subs: Record<string, Set<Fn>> = {}
export const bus = {
  on(ev: string, fn: Fn) { (subs[ev] ||= new Set()).add(fn); return () => { subs[ev].delete(fn) } },
  emit(ev: string, v = '') { subs[ev]?.forEach(f => f(v)) },
}

export const SECRETS: Record<string, string> = {
  moon: 'The moon is secretly a cat',
  parade: 'The midnight cat parade',
  moonflower: 'A golden moonflower',
  keyhole: 'The key was curiosity',
  terminal: 'Root access to the garden',
  backflip: 'The guardian’s backflip',
  wish: 'A caught shooting star',
}
export function findSecret(id: string) {
  const found = load<string[]>('secrets', [])
  if (found.includes(id)) return false
  found.push(id)
  save('secrets', found)
  bus.emit('secret', id)
  return true
}
