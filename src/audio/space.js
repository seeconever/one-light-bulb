// Where a sound is, as the lens sees it: the camera is the listener. A place in the shop becomes left/right, near/far, dull/clear and the share of every room.
import { BEATS as B, clamp, smooth } from '../timeline.js';
import { cameraAt, CUTS } from '../camera.js';
import { SVF } from './dsp.js';
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// the camera 120 times a second, never mixing two shots
const seen = new Map(), lens = (t) => { const a = Math.max(Math.floor(t * 120) / 120, CUTS.reduce((p, c) => c <= t ? c : p, 0)); let c = seen.get(a); if (!c) seen.set(a, c = cameraAt(a)); return c; };
/** pan -1..1 (edge of the picture = 0.75) and distance in body widths. */
export function see(p, t) { const c = lens(t), f = unit(sub(c.look, c.pos)), r = unit(cross(f, [0, 1, 0])), d = sub(p, c.pos), x = dot(d, r), z = dot(d, f), n = x / (Math.max(0.35 * Math.hypot(...d), z, 0.3) * Math.tan(c.fov * Math.PI / 360) * 16 / 9); return { pan: clamp(0.8 * n / (1 + 0.12 * Math.abs(n)), -0.95, 0.95), dist: Math.hypot(...d) }; }
const cutAfter = (t) => CUTS.find(c => c > t + 0.02) ?? 20;
/** put(stem, sound, t, gain, place, opts): place = [x, y, z] or a function of the film's time. opts.near 0..1 pulls a leading voice towards us, opts.wet scales the rooms. */
export function put(stem, x, t, gain, place, { near = 0, wet = 1, glow = 0, dull = 1, tag, key, duck } = {}) {
  const at = typeof place === 'function' ? place : () => place, dur = x.length / stem.sr, stop = cutAfter(t) - 0.03, s0 = see(at(t), t), d = s0.dist * (1 - near) + Math.min(s0.dist, 4.5) * near, y = at(t)[1];
  const level = clamp(Math.pow(6 / Math.max(2.2, d), 0.62), 0.42, 1.45), send = { near: 0.26 * clamp(6 / d, 0.25, 1) * wet, hall: (0.035 + 0.26 * smooth(4, 19, d)) * wet, high: 0.24 * smooth(3, 14, y) * smooth(4, 12, d + 4) * wet, glow: glow * wet };
  const fc = dull * 19000 / (1 + Math.pow(d / 13, 2)); if (fc < 11000) { const f = new SVF(stem.sr, fc, 0.6), o = new Float32Array(x.length); for (let i = 0; i < x.length; i++) o[i] = f.run(x[i]); x = o; }
  stem.add(x, t, gain * level, dur < 0.12 ? s0.pan : (s) => { const q = Math.min(t + s, stop); return see(at(q), q).pan; }, send, 1 - 0.35 * smooth(8, 20, d), { tag, key, duck });
}
export const inSilence = (t) => t > B.click && t < B.filament;
