// The score: one cheeky two-bar tune in F for a very small marching band of people who are not machines: nobody is exactly on time, a phrase leans forward and lets go.
//   s1 one pluck climbs do-fa-la and misses the top | s2 one, two, four, eight players find it | s3 the whole tune, one more instrument every bar half
//   s4 the tuba leans a semitone further with every push | s5 glass alone, a chord that opens, then the tune at a gallop, sung | s6 the bell cuts it off; three low steps to the total
//   s7 he hums the beginning, the thread squeaks the middle, he whistles the end, and second 0 starts again
import { TAU, buf, fades, mtof, norm } from './dsp.js';
import { BEATS as B, SHOTS, hsh } from '../timeline.js';
import { CUES as C, MARCH, GALLOP } from './cues.js';
import * as I from './instruments.js';
import * as Vo from './voices.js';

// [beat, midi, length in beats, force]. The hops of the first shot are its first three notes.
export const TUNE = [[0, 72, 0.7, 0.72], [1, 77, 0.7, 0.8], [2, 81, 0.7, 0.96], [3, 84, 0.46, 1.05], [3.5, 81, 0.38, 0.86], [4, 82, 0.46, 0.95], [4.5, 79, 0.36, 0.74], [5, 76, 0.42, 0.85], [5.5, 78, 0.4, 0.9], [6, 79, 0.46, 0.92], [6.5, 76, 0.36, 0.78], [7, 77, 0.8, 1]];
const THIRD = { 72: 69, 77: 72, 81: 77, 84: 81, 82: 79, 79: 76, 76: 72, 78: 75 };                                     // the second clarinet, below
const LIFT = { 81: 1.35, 78: 1.25 };                                                                                     // two notes the room swallows
const BASS = [41, 36, 41, 45, 43, 36, 36, 41], PAH = [[57, 60], [57, 60], [57, 65], [60, 65], [58, 62], [58, 64], [58, 64], [57, 60]];
// who drags and who rushes, in seconds; and how far one hand can be from the other
const FEEL = { pz: [0, 0.006], ty: [0.004, 0.006], gl: [-0.003, 0.004], cl: [0.007, 0.007], cl2: [0.012, 0.008], tu: [-0.004, 0.005], co: [0.003, 0.006], wh: [0.010, 0.009], sn: [0.001, 0.004], dr: [-0.002, 0.003], vo: [0.010, 0.012] };
/** The lowest warmth of the big chord: F1 with enough of its octaves to be felt on a small speaker. */
function floor(sr, dur, seed) { const o = buf(sr, dur); let p = 0; for (let i = 0; i < o.length; i++) { const t = i / sr; p += TAU * 43.65 * (1 + 0.25 * Math.exp(-t / 0.02)) / sr; o[i] = Math.tanh(1.5 * (Math.sin(p) + 0.7 * Math.sin(2 * p + 0.3) + 0.4 * Math.sin(4 * p + 1) * Math.exp(-t / 0.5) + 0.2 * Math.sin(6 * p) * Math.exp(-t / 0.25))) * Math.min(1, t / 0.006) * Math.exp(-t / (dur * 0.38)); } return norm(fades(o, sr, 0.002, 0.15)); }

export function placeScore(s) {
  const { sr } = s; let id = 100; const sd = () => ++id, late = (who, amount = 1) => { const [m, w] = FEEL[who], i = ++id; return amount * (m + w * (hsh(i, 1) + hsh(i, 2) - 1)); }, hand = (v) => v * (0.93 + 0.14 * hsh(++id, 3));
  const CLOSE = { near: 0.3, hall: 0.04 }, FAR = { hall: 0.30, near: 0.05 }, SHOP = { near: 0.05, hall: 0.085 }, GLOW = { near: 0.04, glow: 0.14 }; let room = SHOP, feel = 1;
  const put = (who, x, t, g, pan) => s.add(x, Math.max(0, t) + late(who, feel), g, pan, room);
  // g = level, v = force: force changes the colour, not only the level
  const pz = (t, m, g, pan = 0, d = 0.3, v = 0.75, bend = null) => put('pz', I.pizz(sr, mtof(m), d, sd(), bend, hand(v)), t, g * (0.6 + 0.4 * v), pan), ty = (t, m, g, pan = 0, d = 0.9) => put('ty', I.toy(sr, mtof(m), sd(), d), t, g, pan), gl = (t, m, g, pan = 0.3, d = 1.1) => put('gl', I.glock(sr, mtof(m), sd(), d), t, g, pan);
  const wind = (who, f, pan0) => (t, m, d, g, v = 0.8, pan = pan0, o = {}) => put(who, f(sr, mtof(m), d, { seed: sd(), push: 0.55 + 0.5 * hand(v), ...o }), t, g * (0.5 + 0.5 * v), pan);
  const cl = wind('cl', I.clarinet, -0.25), cl2 = wind('cl2', I.clarinet, -0.5), tu = wind('tu', I.tuba, 0.06), co = wind('co', I.cornet, 0.25), wh = wind('wh', I.whistler, 0.45), sn = (t, k, g, pan = -0.12) => put('sn', I.snare(sr, k, sd()), t, g * (0.85 + 0.3 * hsh(id, 4)), pan), dr = (t, g, v = 0.8, f = 74) => put('dr', I.drum(sr, sd(), f, v), t, g, 0);
  const roll = (a, b, g0, g1) => { const n = Math.round((b - a) / 0.041); for (let i = 0; i < n; i++) sn(a + (b - a) * i / n, 'tap', (g0 + (g1 - g0) * Math.pow(i / n, 1.4)) * (i % 2 ? 0.72 : 1)); };
  const choir = (t, m, d, g, n, v = 'ah', force = 0.7) => { for (let i = 0; i < n; i++) put('vo', Vo.sing(sr, Vo.throat(600 + id % 90 + i * 7), mtof(m), d, v, ++id, hand(force)), t, g / Math.sqrt(n) * (0.8 + 0.4 * hsh(id, 5)), -0.75 + 1.5 * ((i * 0.618 + m * 0.37) % 1)); };

  // s1: one shy player. Up, up, up, and the note that should be the top is a sagging wrong one at the bottom
  feel = 0.35; C.hops.forEach((t, i) => { const m = TUNE[i][1]; room = C.far(t) ? FAR : CLOSE; pz(t, m, [0.34, 0.40, 0.32][i], -0.08, 0.42, 0.55 + 0.15 * i); ty(t, m, 0.13 + 0.03 * i, 0.08); });
  room = FAR; pz(C.flop, 54, 0.38, 0, 0.5, 0.8, (t) => Math.pow(2, (-2.6 * Math.min(1, t / 0.4)) / 12) * (1 + 0.012 * Math.sin(38 * t))); ty(C.flop, 66, 0.10, 0.05, 0.5);

  // s2: one, two, four, eight. Eight reach the high C together (never perfectly together)
  room = SHOP; feel = 0.6; C.splits.forEach((t, k) => { const n = 1 << k, m = TUNE[k][1], ch = [m, THIRD[m], m - 12, m + 12, m, THIRD[m], m - 12, m]; for (let i = 0; i < n; i++) { const pan = n === 1 ? 0 : -0.6 + 1.2 * ((i * 3) % n) / (n - 1), t1 = t + (i ? 0.022 * hsh(i, k) : 0); i % 3 === 2 ? ty(t1, ch[i], 0.18, pan) : pz(t1, ch[i], i ? 0.25 : 0.5, pan, 0.3, 0.6 + 0.12 * k); } gl(t, m + 12, 0.07 + 0.03 * k); if (k) { pz(t, BASS[k] + 12, 0.24 + 0.08 * k, -0.1, 0.3, 0.8); dr(t, 0.10 * k, 0.5, 96); } });
  const F0 = C.flood[0], FL = C.flood[1] - F0; feel = 1; TUNE.slice(5, 11).forEach(([, m], i) => { const t = F0 + FL * i / 6, v = 0.6 + 0.07 * i; [0, -12, 12, THIRD[m] - m].forEach((d, j) => pz(t + 0.016 * hsh(i, j), m + d, 0.34 - 0.05 * j, -0.6 + 0.4 * j, 0.14, v)); cl(t, m - 12, FL / 9, 0.13 + 0.02 * i, v); if (i % 2 === 0) { pz(t, [43, 48, 48][i / 2], 0.48, 0, 0.2, 0.9); dr(t, 0.2, 0.6); } });
  roll(F0 + 0.25, F0 + FL - 0.02, 0.03, 0.2);

  // s3: the march. One more instrument every two beats; the bass walks; the last chord is a question, held on the dominant
  const at = (b) => B.towerStart + b * MARCH, grow = (b) => 0.72 + 0.28 * Math.min(1, b / 7);
  for (const [b, m, d, v] of TUNE) { const t = at(b), L = d * MARCH, g = grow(b) * (LIFT[m] ?? 1); pz(t, m, 0.38 * g, -0.15, 0.3, v); cl(t, m, L, 0.42 * g, v, -0.2); if (b >= 2) gl(t, m + 12, 0.11 * g * v); if (b >= 4) { cl2(t, THIRD[m], L, 0.14, v); wh(t, m + 12, L, 0.12, v); } if (b >= 5) co(t, m, L, 0.34 * g, v); }
  BASS.forEach((m, b) => { const g = grow(b); tu(at(b), m, 0.32 * MARCH / 0.5, 0.62 * g, 0.85 + 0.15 * (b % 2 === 0)); pz(at(b), m, 0.3, -0.05, 0.25, 0.9); pz(at(b + 0.5), m + 12, 0.16, 0.05, 0.15, 0.6); PAH[b].forEach((x, j) => { pz(at(b + 0.5), x, 0.19, 0.35 - 0.6 * j, 0.14, 0.6); if (b >= 3) cl2(at(b + 0.5), x, 0.11, 0.09, 0.6, -0.55 + 1.1 * j); }); if (b >= 2) dr(at(b), (b % 2 ? 0.28 : 0.38) * g, 0.7); });
  for (let q = 0; q < 28; q++) { const b = q / 4, on = q % 4, g = grow(b); if ((b < 2 && on % 2) || (b < 5 && on === 1)) continue; if (on === 2) { sn(at(b) - 0.05, 'swish', 0.09 * g); sn(at(b), 'tap', 0.21 * g); } else sn(at(b), 'tap', (on ? 0.07 : 0.13) * g); }
  roll(at(7), at(8) - 0.02, 0.06, 0.24); [79, 81, 82].forEach((m, i) => { const t = at(7.25 + i / 4), v = 0.75 + 0.12 * i; gl(t, m + 12, 0.10); pz(t, m, 0.28, 0.1, 0.12, v); co(t, m, 0.09, 0.22, v); cl(t, m - 12, 0.09, 0.16, v); });
  const hold = B.thread - B.topArrive - 0.05, swell = (t) => 1 - 0.45 * Math.min(1, t / hold), O = { swell }; feel = 0.7; dr(at(8), 0.5, 1); sn(at(8), 'hit', 0.28); tu(at(8), 36, hold, 0.56, 1, 0.06, O); pz(at(8), 48, 0.4, 0, 0.4, 1);
  [[60, 0.15], [64, 0.17], [70, 0.17], [76, 0.14]].forEach(([m, g], i) => cl(at(8), m, hold, g, 0.9, -0.7 + 0.35 * i, O)); [[72, 0.18], [79, 0.16], [84, 0.17]].forEach(([m, g], i) => co(at(8), m, hold, g, 1, 0.05 + 0.3 * i, O)); wh(at(8), 96, hold, 0.11, 0.9, 0.5, O); gl(at(8), 96, 0.15); gl(at(8) + 0.02, 88, 0.11, -0.3); roll(at(8) + 0.05, at(8) + hold, 0.12, 0.02);

  // s4: everybody pushes. Plucks on tiptoe, then the tuba leans a semitone further each time; the thread sings the tune here (foley.js), so the band stays below it
  feel = 0.5; [[-0.42, 48], [-0.21, 49]].forEach(([d, m]) => { pz(B.heave1 + d, m, 0.44, 0, 0.12, 0.7); pz(B.heave1 + d, m + 12, 0.2, 0.2, 0.12, 0.6); });
  C.heaves.forEach((t, i) => { const m = 36 + i, d = i === 2 ? B.click - t - 0.035 : C.heaveLen, up = (u) => 0.9 * Math.pow(Math.min(1, u / d), 2), p = C.push[i]; tu(t, m, d, 0.62 + 0.05 * i, 0.9 + 0.1 * i, 0.06, { glide: up }); dr(t, 0.66 + 0.1 * i, 0.8 + 0.15 * i); dr(p, 0.22, 0.5, 88); [m + 12, m + 18, m + 22].forEach((n, j) => cl2(t, n, d, 0.10 + 0.02 * i, 0.8, -0.6 + 0.6 * j, { glide: up })); sn(t, 'hit', 0.16 + 0.04 * i); roll(p + 0.02, t, 0.02, 0.09 + 0.02 * i); });

  // s5: light. The glass strikes alone. Then the room fills from below, one after another: floor, brass, voices (C, F, A: the first three notes of the tune), glitter.
  // He says his "whoa" into the open chord; the band takes the tune up at its highest note and gallops. The last note lands with the last helper
  const g = (b) => B.bing + b * GALLOP, end = B.ding - g(7), OPEN = C.bloom, away = (d) => ({ swell: (t) => 1 - 0.6 * Math.min(1, t / d) }); room = GLOW; feel = 0.7;
  s.add(floor(sr, 1.3, 1), OPEN, 0.44, 0, { near: 0.05 });
  [[53, 0.18, 0.03], [60, 0.16, 0.06], [65, 0.16, 0.09]].forEach(([m, x, d], i) => co(OPEN + d, m, g(2.9) - OPEN - d, x, 0.7, -0.5 + 0.5 * i, { att: 0.09, ...away(0.6) }));
  [[60, 'oh', 0.05], [65, 'oh', 0.12], [69, 'ah', 0.19], [72, 'ah', 0.26]].forEach(([m, v, d], i) => { for (let j = 0; j < 3; j++) s.add(Vo.sing(sr, Vo.throat(620 + i * 9 + j * 4), mtof(m), g(3.1) - OPEN - d, v, 40 + i * 3 + j, 0.7, 0.16), OPEN + d + 0.02 * j, 0.14, -0.7 + 0.5 * i + 0.2 * j - 0.25, room); }); gl(OPEN + 0.12, 84, 0.06, -0.3); gl(OPEN + 0.19, 89, 0.06, 0.1); gl(OPEN + 0.26, 93, 0.06, 0.4);
  [[53, 'oh', 2], [57, 'ah', 2], [60, 'ah', 2]].forEach(([m, v, n]) => choir(g(7), m, end - 0.03, 0.13, n, v, 0.9)); [[58, 'oh', 2], [64, 'ah', 2]].forEach(([m, v, n]) => choir(g(4), m, 2.9 * GALLOP, 0.10, n, v, 0.8));
  for (const [b, m, d, v] of TUNE) { if (b < 3) continue; const t = g(b), L = b === 7 ? end : d * GALLOP * 1.12, k = LIFT[m] ?? 1; cl(t, m, L, 0.26 * k, v, -0.35); co(t, m, L, 0.42 * k, v, 0.18); co(t, THIRD[m], L, 0.09, v, -0.1); wh(t, m + 12, L, 0.13, v); gl(t, m + 12, 0.12 * v, 0.35, 0.7); pz(t, m, 0.24, -0.2, 0.14, v); choir(t, m, L, 0.24, 3, b % 1 ? 'eh' : 'ah', 0.7 + 0.2 * v); }
  BASS.forEach((m, b) => { if (b < 2) return; const t = g(b), L = b === 7 ? end : 0.14, k = b === 2 ? 0.55 : 1; tu(t, m, L, 0.46 * k, 0.95); pz(t, m + 12, 0.24 * k, 0.05, 0.12, 0.9); dr(t + 0.004, (b % 2 ? 0.30 : 0.22) * k, 0.85); if (b === 7) return; PAH[b].forEach((x, j) => { pz(g(b + 0.5), x, 0.18 * k, 0.5 - 1.0 * j, 0.1, 0.7); if (b > 2) co(g(b + 0.5), x, 0.07, 0.07, 0.7, 0.45 - 0.9 * j); }); if (b > 2) sn(t, 'tap', 0.12); sn(g(b + 0.5), 'hit', 0.15 * k); sn(g(b + 0.75), 'tap', 0.10); });
  s.add(I.cymbal(sr, 0.7, 6), g(7), 0.15, -0.1, room); sn(g(7), 'hit', 0.2); pz(g(7.5), 72, 0.3, -0.1, 0.1); cl(g(7.5), 72, 0.1, 0.22, 0.8, -0.3);                                              // and once more from the top... no

  // s6: he reads. Three low steps down, and the number (the stamp itself is in foley.js; the band only gives it a stomach)
  room = { near: 0.14 }; feel = 0.3; [41, 40, 39].forEach((m, i) => { const t = C.total - 0.45 + 0.15 * i; pz(t, m, 0.44 + 0.06 * i, 0, 0.13, 0.7 + 0.1 * i); pz(t, m + 12, 0.24 + 0.03 * i, 0, 0.12, 0.6 + 0.1 * i); });
  room = { near: 0.08 }; feel = 0; dr(C.total, 0.6, 1.2, 66); tu(C.total, 38, 0.10, 0.42, 1, 0, { att: 0.005, rel: 0.035, scoop: 0.3 }); pz(C.total, 38, 0.32, 0, 0.1, 1);

  // s7: alone with the bill. The beginning of the tune, thought rather than played; under the whistle the bass comes home
  room = CLOSE; feel = 0.5; C.musing.forEach((t, i) => { ty(t, TUNE[i][1], 0.22, 0.06, 0.8); pz(t, TUNE[i][1] - 12, 0.22, -0.06, 0.25, 0.4); });
  const w = C.whistle; pz(w[2][0], 48, 0.26, -0.05, 0.12, 0.6); pz(w[3][0], 48, 0.2, -0.05, 0.1, 0.5); pz(w[4][0], 53, 0.32, -0.05, 0.3, 0.7); ty(w[4][0], 77, 0.12, 0.05, 0.6);
}
export const SEGMENTS = [[SHOTS[0].t0, B.nothing], [B.filament, B.ding], [B.ding, SHOTS[6].t1]];                              // sound never leaks from one into the next
