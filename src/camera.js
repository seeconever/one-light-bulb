// The camera of the film: one function of seconds. It does not know the actors, act.js asks it where the lens is and keeps the view free.
import { BEATS as B, SHOTS, DURATION, FPS, SOCKET, TOWER_TOP, RING_R, clamp, lerp, loopT } from './timeline.js';
export const UP = 432 / FPS, BACK = 460 / FPS;                                      // he looks up and we are up there; then down again: that shot is already the beginning of the next loop
const [, S2, S3, S4, S5, S6] = SHOTS.map(s => s.t0), RAD = Math.PI / 180;
export const TOP = [241 / FPS, 253 / FPS];                                           // the second heave is seen from close by, up at the socket
export const CUTS = [B.fromAbove, S2, S3, S4, ...TOP, S5, S6, B.read, B.readEnd, UP, BACK];
export const IDS = ['home', 'above', 'spawn', 'tower', 'turn', 'light', 'bill', 'read', 'gulp', 'lamp', 'top'], ORDER = [0, 1, 2, 3, 4, 10, 4, 5, 6, 7, 8, 9];   // shot number of every piece between two cuts

// ---- a curve through keys [t, a, b, c ...] with continuous acceleration, at rest at both ends
function curve(keys) {
  const n = keys.length, T = keys.map(k => k[0]), dims = keys[0].length - 1, V = [];
  for (let d = 1; d <= dims; d++) {
    const y = keys.map(k => k[d]), A = [], M = [], C = [], D = [];
    for (let i = 0; i < n; i++) if (i === 0 || i === n - 1) { A.push(0); M.push(1); C.push(0); D.push(0); } else { const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i]; A.push(1 / h0); M.push(2 / h0 + 2 / h1); C.push(1 / h1); D.push(3 * ((y[i] - y[i - 1]) / h0 ** 2 + (y[i + 1] - y[i]) / h1 ** 2)); }
    for (let i = 1; i < n; i++) { const w = A[i] / M[i - 1]; M[i] -= w * C[i - 1]; D[i] -= w * D[i - 1]; }
    const v = Array(n); v[n - 1] = D[n - 1] / M[n - 1]; for (let i = n - 2; i >= 0; i--) v[i] = (D[i] - C[i] * v[i + 1]) / M[i];
    V.push(v);
  }
  return (t) => { t = clamp(t, T[0], T[n - 1]); let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u;
    return V.map((v, d) => keys[i][d + 1] * (2 * u3 - 3 * u2 + 1) + v[i] * h * (u3 - 2 * u2 + u) + keys[i + 1][d + 1] * (3 * u2 - 2 * u3) + v[i + 1] * h * (u3 - u2)); };
}
export const ease = (a, b, t) => { const k = clamp((t - a) / (b - a)); return k * k * k * (k * (6 * k - 15) + 10); };

// ---- the hero's way up as a smooth line (act.js puts the hops on it). s = how many rings are under him
export const CLIMB = { t0: B.liftOff + 0.12, step: (B.towerDone - 0.02 - B.liftOff - 0.12) / 15, az0: -30 * RAD, az1: 38 * RAD };
export const climbAz = (s) => lerp(CLIMB.az0, CLIMB.az1, clamp(s / 15));
export const ledgeR = (s) => { s = clamp(s, 0, 15); const i = Math.floor(s), j = Math.min(15, i + 1); return lerp(RING_R[i], RING_R[j], s - i) + 0.37; };

// ---- shots: position, look, fov
const home = (t) => { const k = ease(0.2, 1.7, t); return [lerp(-0.7, -0.5, k), lerp(1.05, 0.85, k), lerp(6.5, 6.9, k), 0, lerp(1.42, 1.86, k), 0, 36]; };
const down = (t, a, b) => { const k = clamp((t - a) / (b - a)); const y = lerp(17.84, 17.74, k); return [0.10, y, 1.9, 0.12, y - 6.9, -2.17, 54]; };   // from just above the socket: it fills the upper half, he is 17 units below
const spawn = curve([[2.12, 0.60, 1.26, 3.75, 0, 0.90, 0, 36], [2.70, 0.55, 1.20, 3.35, 0, 0.88, 0, 36], [2.83, 0.60, 1.38, 4.30, 0.03, 1.00, 0, 36], [3.12, 0.63, 1.58, 5.2, 0.12, 0.98, 0, 36], [3.95, 0.4, 3.0, 9.6, 0.35, 0.95, -0.2, 38], [4.6, 0.1, 4.2, 13.2, -0.6, 1.5, 1.4, 40], [5.25, 0, 4.7, 15.0, -1.1, 1.7, 2.4, 40]]);
const s3 = (x) => S3 + (x - 5) * (S4 - S3) / 4.2;                                    // azimuth in degrees, distance from the axis, height, then look: azimuth, distance, height
const climb = curve([[s3(5.0), -13, 12.9, 1.75, -26, 4.6, 1.9, 42], [s3(5.6), -12, 12.6, 2.3, -24, 4.4, 2.35, 42], [s3(6.6), -5, 11.3, 5.6, -13, 3.8, 5.9, 42], [s3(7.6), 5, 9.6, 9.8, 5, 2.4, 10.0, 42], [s3(8.5), 13, 7.9, 13.8, 14, 0.8, 13.9, 42], [s3(9.2), 15, 7.2, 15.0, 15, 0.05, 15.0, 41]]);
const tower = (t) => { const [a, r, y, b, q, h, f] = climb(t); return [r * Math.sin(a * RAD), y, r * Math.cos(a * RAD), q * Math.sin(b * RAD), h, q * Math.cos(b * RAD), f]; };
const turn = (t) => { const k = ease(S4 - 0.6, S5 + 0.6, t), z = lerp(12.1, 11.7, k); return [1.5, 1.25, z, 0.35, 1.25 + z * Math.tan(26.3 * RAD), 0, 56]; };   // a wide lens at the feet of the tower
const faceY = TOWER_TOP + 0.72, back = curve([[S5, Math.log(3.6), 14.5, faceY, 38], [S5 + 0.40, Math.log(3.2), 14.5, faceY, 38], [S5 + 1.15, Math.log(9.0), 11.6, 11.0, 45], [S5 + 1.85, Math.log(16.0), 6.9, 5.0, 52], [S6 + 0.15, Math.log(17.4), 5.0, 3.5, 52]]);
const light = (t) => { let [d, y, l, f] = back(t); d = Math.exp(d); const up = y + d * Math.tan(Math.atan((SOCKET.y + 0.45 - y) / d) - 0.44 * f * RAD); l = lerp(l, up, ease(S5 + 0.35, S5 + 0.95, t) * (1 - ease(S5 + 1.15, S5 + 1.9, t))); return [0, y, d, 0, l, 0, f]; };   // while it pulls back, the bulb stays near the upper edge
const bill = curve([[S6, -2.3, 3.1, 9.4, 1.8, 2.05, 0, 38], [14.35, -2.2, 3.1, 9.2, 1.75, 2.0, 0, 38], [15.1, -0.9, 2.9, 7.0, 0.35, 0.95, 0.4, 37], [15.7, -0.4, 2.8, 6.2, 0, 0.75, 0.5, 37]]);
// close on the paper: from the head of the bill down to the number
const read = (t) => { const k = ease(B.read - 0.1, B.readEnd - 0.5, t), z = lerp(1.24, 1.70, k); return [0.02, lerp(1.28, 1.34, k), z + 0.80, 0.02, 0, z, 34]; };
const gulp = curve([[B.readEnd - 0.05, -0.25, 1.2, 3.45, 0, 0.62, 0, 37], [16.82, -0.25, 1.2, 2.95, 0, 0.60, 0, 37], [17.32, -0.25, 1.32, 3.5, 0, 0.62, 0, 37], [17.68, -0.2, 2.3, 5.9, 0, 0.62, 0.2, 37], [UP + 0.1, -0.2, 2.4, 6.3, 0, 0.7, 0.2, 37]]);
// close on top: the lens goes round with him, but slower. His face crosses the picture, the room slides past, the socket stays where it is
const top = (t) => { const d = lerp(5.35, 4.95, ease(TOP[0] - 0.1, TOP[1] + 0.1, t)), a = lerp(-32, -12, ease(B.heave2 - 0.06, B.heave2 + 0.36, t)) * RAD; return [d * Math.sin(a), 14.75, d * Math.cos(a), 0, 14.76, 0, 35]; };
const SHOT = [home, (t) => down(t, B.fromAbove, S2), spawn, tower, turn, light, bill, read, gulp, (t) => down(t, UP, BACK), top];

export function cameraAt(t) {
  t = loopT(t); let id = 0; if (t < BACK) { let n = 0; while (n < CUTS.length - 1 && t >= CUTS[n]) n++; id = ORDER[n]; } const c = SHOT[id](id === 0 && t > 10 ? t - DURATION : t);
  return { pos: c.slice(0, 3), look: c.slice(3, 6), fov: c[6], roll: 0, id, ap: [0.035, 0.006, 0.03, 0.035, 0.012, 0.022, 0.03, 0.012, 0.028, 0.006, 0.030][id] };
}
// how long the shutter may stay open here, 0..1: on the two frames around a hard cut it hardly opens, so two scenes never mix
// the turning and the melting tower move fast: a short shutter keeps the faces readable
export function shutterAt(t) { const g = Math.round(loopT(t) * FPS); for (const c of CUTS) { const f = Math.ceil(c * FPS - 1e-6); if (g === f || g === f - 1) return 0.04; } return t > S4 && t < S5 ? 0.5 : 1 - 0.65 * ease(B.meltStart - 0.3, B.meltStart + 0.1, t) * (1 - ease(B.meltEnd - 0.2, B.meltEnd, t)); }
