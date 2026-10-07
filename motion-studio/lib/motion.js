// motion.js — closed-form springs, seeded noise, easing, track/swap helpers
// Used by every film via: import { spring, rng, track, swapAlpha, ease, prog } from './lib/motion.js'

export function spring(t, { mass = 1, stiffness = 120, damping = 18, from = 0, to = 1 } = {}) {
  const d = to - from
  if (d === 0) return to
  const w0 = Math.sqrt(stiffness / mass)
  const zeta = damping / (2 * Math.sqrt(stiffness * mass))
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta)
    const A = d
    const B = (zeta * w0 * d) / wd
    const e = Math.exp(-zeta * w0 * t)
    return to - e * (A * Math.cos(wd * t) + B * Math.sin(wd * t))
  }
  if (zeta === 1) {
    const e = Math.exp(-w0 * t)
    return to - e * (d + (w0 * d + 0) * t)
  }
  const r1 = -w0 * (zeta - Math.sqrt(zeta * zeta - 1))
  const r2 = -w0 * (zeta + Math.sqrt(zeta * zeta - 1))
  const c2 = (d * r1) / (r1 - r2)
  const c1 = d - c2
  return to - (c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t))
}

export function rng(seed = 1337) {
  let s = seed >>> 0
  return () => {
    s = (1664525 * s + 1013904223) >>> 0
    return s / 0xffffffff
  }
}

export function prog(t, a, b) {
  if (t <= a) return 0
  if (t >= b) return 1
  return (t - a) / (b - a)
}

export const ease = {
  inOut: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
  out: (x) => 1 - Math.pow(1 - x, 3),
  in: (x) => x * x * x,
  linear: (x) => x,
  outBack: (x) => {
    const c1 = 1.70158, c3 = c1 + 1
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
  }
}

export function track(t, keyframes) {
  // keyframes: [{ t, v, ease? }]
  if (!keyframes.length) return 0
  if (t <= keyframes[0].t) return keyframes[0].v
  if (t >= keyframes[keyframes.length - 1].t) return keyframes[keyframes.length - 1].v
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i], b = keyframes[i + 1]
    if (t >= a.t && t <= b.t) {
      const p = (t - a.t) / (b.t - a.t)
      const e = (b.ease || ease.inOut)(p)
      return a.v + (b.v - a.v) * e
    }
  }
  return keyframes[keyframes.length - 1].v
}

export function swapAlpha(t, at, dur = 0.4) {
  // crossfade helper: 0 before, 1 after, smooth in between
  const p = prog(t, at, at + dur)
  return ease.inOut(p)
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)) }
export function lerp(a, b, t) { return a + (b - a) * t }
export function remap(v, a, b, c, d) { return c + ((v - a) / (b - a)) * (d - c) }
