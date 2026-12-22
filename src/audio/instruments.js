// The tiny marching band. Every function returns one mono note, peak 1. f = Hz, dur = seconds until the note is let go.
import { TAU, SVF, body, buf, fades, filter, mixInto, modal, noise, norm, rng, sstep } from './dsp.js';

/** Plucked string (Karplus-Strong, cubic interpolation). bend(t) returns a pitch factor. */
function string(sr, f, dur, { t60, bright, damp, pick, seed, bend }) {
  const n = Math.round((dur + 0.07) * sr), o = new Float32Array(n), per = sr / f, M = Math.ceil(per * 1.6) + 8, d = new Float32Array(M), ex = noise(Math.round(per), seed), P = ex.length;
  for (let i = 0; i < P; i++) { const u = i / P; ex[i] = ex[i] * 0.4 + (u < pick ? u / pick : (1 - u) / (1 - pick)) * 2 - 1; } filter(ex, sr, 'lp', bright); let mean = 0; for (const v of ex) mean += v / P;
  let w = 0, lp = 0; const rho = Math.pow(10, -3 / (f * t60)), rel = Math.pow(10, -3 / (f * 0.05));
  for (let i = 0; i < n; i++) {
    const p = (bend ? per / bend(i / sr) : per) - damp, rd = w - p + M * 2, k = Math.floor(rd), u = rd - k, a = d[(k - 1) % M], b = d[k % M], c = d[(k + 1) % M], e = d[(k + 2) % M];
    const s = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - e + u * (3 * (b - c) + e - a))), x = ((1 - damp) * s + damp * lp) * (i < dur * sr ? rho : rel) + (i < P ? ex[i] - mean : 0); lp = s; d[w % M] = x; w = (w + 1) % M; o[i] = x;
  }
  return filter(o, sr, 'hp', Math.min(70, f * 0.6));
}
/** Pizzicato on a very small fiddle: a finger, a short string, a box of thin wood. */
export function pizz(sr, f, dur = 0.4, seed = 1, bend = null, v = 0.7) {
  const x = string(sr, f, dur, { t60: f < 200 ? 0.85 : 0.5, bright: 1500 + 4200 * v, damp: f < 200 ? 0.42 : 0.4, pick: 0.3, seed, bend }); body(x, sr, [[290, 4, 0.6], [520, 4, 0.7], [1050, 3, 0.45], [2500, 2, 0.3]], 0.55); norm(x);
  mixInto(x, norm(modal(sr, 0.05, [[310, 1, 0.04], [720, 0.5, 0.025]], seed)), 0, 0.10 + 0.14 * v); return norm(fades(x, sr, 0.0012, 0.03));
}
/** Toy piano: little steel rods, a wooden hammer. */
export function toy(sr, f, seed = 1, t60 = 0.9) { const r = rng(seed), x = modal(sr, t60 * 0.9, [[f, 1, t60], [f * 1.004, 0.4, t60 * 0.8], [f * 2.02, 0.28, t60 * 0.45], [f * 3.96, 0.16, 0.22], [f * 5.43, 0.12, 0.1], [f * 0.5, 0.1, 0.2]], seed); mixInto(x, norm(modal(sr, 0.03, [[1500 + 300 * r(), 1, 0.02], [3300, 0.5, 0.012]], seed)), 0, 0.2); return norm(fades(x, sr, 0.0008, 0.12)); }
/** Glockenspiel: steel bars, hard ball. */
export function glock(sr, f, seed = 1, t60 = 1.1) { const x = modal(sr, t60 * 0.9, [[f, 1, t60], [f * 1.0015, 0.3, t60], [f * 2.756, 0.32, t60 * 0.35], [f * 5.404, 0.12, 0.1]], seed); mixInto(x, filter(noise(Math.round(sr * 0.006), seed), sr, 'bp', 5200, 1), 0, 0.12); return norm(fades(x, sr, 0.0008, 0.15)); }

/** One note of wind: harmonics h with weight amp(h, F, push), where push 0..1 is how hard the player blows right now. */
function wind(sr, f, dur, { seed, att, rel, H, amp, scoop = 0, vib = 0, vibHz = 5.4, breath = 0.02, breathHz = 1500, swell = null, glide = null, push: force = 1 }) {
  const o = buf(sr, dur + rel), n = Math.max(1, Math.min(H, Math.floor(9000 / f))), r = rng(seed), ph = new Float64Array(n).map(() => r() * 0.8), am = new Float64Array(n), nz = noise(o.length, seed + 3), bf = new SVF(sr, breathHz, 0.8), det = 1 + (r() - 0.5) * 0.005, vo = r() * TAU; let p = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr, env = Math.min(1, t / att) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) : 1), semi = -scoop * Math.exp(-t / 0.022) + vib * sstep(0.12, 0.35, t) * Math.sin(TAU * vibHz * t + vo) + (glide ? glide(t) : 0), ff = f * det * Math.pow(2, semi / 12); p += TAU * ff / sr;
    if (i % 48 === 0) { const push = force * env * (0.72 + 0.28 * Math.exp(-t / 0.05)) * (swell ? swell(t) : 1); for (let h = 0; h < n; h++) am[h] = amp(h + 1, ff * (h + 1), push); }
    let v = 0; for (let h = 0; h < n; h++) v += am[h] * Math.sin(p * (h + 1) + ph[h]); bf.run(nz[i]); o[i] = (v + bf.bp * breath * (1 + 5 * Math.exp(-t / 0.012))) * env * (swell ? swell(t) : 1);
  }
  return norm(o);
}
/** Clarinet: hollow, mostly odd harmonics. */
export const clarinet = (sr, f, dur, o = {}) => wind(sr, f, dur, { seed: 1, att: 0.016, rel: 0.045, H: 24, scoop: 0.5, vib: 0.1, breath: 0.03, amp: (h, F, k) => (h % 2 ? 1 : 0.16 + 0.1 * k) / Math.pow(h, 0.95) / (1 + Math.pow(F / (1500 + 2300 * k), 3)), ...o });
/** Tuba the size of a teacup: round, with a lip that opens. */
export const tuba = (sr, f, dur, o = {}) => wind(sr, f, dur, { seed: 1, att: 0.02, rel: 0.06, H: 22, scoop: 0.9, vib: 0.06, breath: 0.03, breathHz: 500, amp: (h, F, k) => Math.pow(h, -0.35) / (1 + Math.pow(F / (300 + 640 * k * k), 2.6)), ...o });
/** Cornet: bright only when it is blown hard. */
export const cornet = (sr, f, dur, o = {}) => wind(sr, f, dur, { seed: 1, att: 0.018, rel: 0.05, H: 26, scoop: 0.7, vib: 0.16, vibHz: 5.9, breath: 0.015, amp: (h, F, k) => Math.pow(h, -0.25) / (1 + Math.pow(F / (650 + 2200 * k * k), 2.4)), ...o });
/** Somebody whistles: nearly a sine, with breath around it. */
export const whistler = (sr, f, dur, o = {}) => wind(sr, f, dur, { seed: 1, att: 0.03, rel: 0.06, H: 2, scoop: 1.2, vib: 0.22, vibHz: 6, breath: 0.09, breathHz: f, amp: (h) => h === 1 ? 1 : 0.05, ...o });

/** Snare with brushes: 'tap' (wire and a little drum), 'swish' (a round stroke) or 'hit' (both hands). */
export function snare(sr, kind = 'tap', seed = 1) {
  const d = { tap: 0.13, swish: 0.22, hit: 0.24 }[kind], x = filter(filter(noise(Math.round(sr * d), seed), sr, 'hp', 1500), sr, 'lp', 8200); for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] *= kind === 'swish' ? Math.pow(Math.sin(Math.PI * t / d), 1.6) : Math.min(1, t / 0.0015) * (Math.exp(-t / (kind === 'hit' ? 0.05 : 0.024)) + 0.12 * Math.exp(-t / 0.07)); }
  if (kind !== 'swish') mixInto(x, norm(modal(sr, 0.1, [[212, 1, 0.09], [348, 0.6, 0.06], [530, 0.3, 0.04]], seed)), 0, kind === 'hit' ? 0.5 : 0.22); return norm(fades(x, sr, 0.0005, 0.02));
}
/** Bass drum of a toy band: felt beater, thump you can hear on a phone. */
export function drum(sr, seed = 1, f0 = 74, v = 0.8) { const o = buf(sr, 0.4), nz = filter(noise(o.length, seed), sr, 'lp', 900); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; p += TAU * f0 * (1 + 0.9 * Math.exp(-t / 0.02)) / sr; o[i] = Math.sin(p) * Math.exp(-t / 0.085) + 0.55 * Math.sin(2.3 * p) * Math.exp(-t / 0.055) + 0.3 * Math.sin(3.6 * p) * Math.exp(-t / 0.035) + nz[i] * (0.5 + 0.9 * v) * Math.exp(-t / 0.012); } return norm(fades(o, sr, 0.001, 0.08)); }
/** Two small cymbals. */
export function cymbal(sr, dur = 0.5, seed = 1) { const r = rng(seed), o = modal(sr, dur, Array.from({ length: 34 }, () => { const f = 2400 * Math.pow(4.6, r()); return [f, 0.4 + 0.6 * r(), dur * (1.5 - f / 14000)]; }), seed), nz = filter(noise(o.length, seed), sr, 'hp', 4500); for (let i = 0; i < o.length; i++) o[i] = o[i] * 0.12 + nz[i] * 0.5 * Math.exp(-i / (sr * dur * 0.16)); return norm(fades(o, sr, 0.001, dur * 0.4)); }
