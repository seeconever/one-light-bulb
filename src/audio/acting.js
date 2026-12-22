// The voices. The hero is one small person all the way through; everybody else is somebody else. A little act in sounds:
//   hope, three jumps, "ohh" | "aha!", giggles, the shop fills with chatter | counting hops, a proud hum | one push after another, together
//   a breath of doubt in the silence | joy | cheers that run down the tower | silence of a bill, a whisper, a horrified breath, gulp | his soul leaves for a moment | goodbyes | suspicion, an excuse, an innocent whistle
import { BEATS as B, RINGS, SHOTS, hsh } from '../timeline.js';
import { put } from './space.js';
import { BORN, CUES as C, FRIENDS, GALLOP, HANGER, LANDS, LEAPS, POFS, RING, heroP } from './cues.js';
import * as V from './voices.js';
const Z = V.HERO, st = (m) => m - 64;                                             // semitones from the hero's resting pitch (E4) to a midi note
export function placeVoices(s) {
  const { sr } = s, me = (x, t, g, o = {}) => put(s, x, t, g, heroP, { near: 0.35, duck: 4, ...o }), they = (x, t, g, p, o = {}) => put(s, x, t, g, p, o), T = V.throat;
  // 1. hope. Each jump one step of the tune higher and a little braver; the third one we hear from the ceiling
  me(V.hopeful(sr, Z, 0.26, 1), 0.04, 0.34, { tag: 'hero hope' }); C.hops.forEach((t, i) => me(V.hup(sr, Z, st([60, 65, 69][i]), 0.55 + 0.2 * i, 10 + i, 0.15 + 0.02 * i), t - 0.045, [0.48, 0.68, 0.88][i], { tag: 'hup' + (i + 1), duck: 10, near: i === 2 ? 0.45 : 0.35 }));
  C.lands.slice(0, 2).forEach((t, i) => me(V.breath(sr, Z, 0.15, 14 + i), t + 0.02, 0.15)); { const cut = SHOTS[1].t0; me(V.ohh(sr, Z, cut - B.flop - 0.01, 1), B.flop + 0.03, 0.62, { tag: 'ohh', near: 0.45 }); me(V.pout(sr, Z, 0.24, 3), cut + 0.055, 0.40, { tag: 'pout', near: 0.7, wet: 0.7 }); me(V.sniff(sr, Z, 0.08, 4), B.idea - 0.185, 0.20, { near: 0.7, tag: 'sniff' }); }
  // 2. the idea
  me(V.inhale(sr, Z, 0.10, 2), B.idea - 0.085, 0.2); me(V.aha(sr, Z, 1), B.idea + 0.02, 0.62, { tag: 'aha', duck: 5 });
  C.splits.slice(1).forEach((t, k) => { const n = 1 << k; for (let i = 0; i < n + 1; i++) { const x = (i - n / 2) * 0.9 + 0.4; they(V.giggle(sr, i === 0 && k === 0 ? { ...Z, f: 380 } : T(40 + k * 9 + i), 2 + (i + k) % 3, k * 10 + i), t + 0.10 + 0.05 * i + 0.03 * hsh(i, k + 80), 0.30 / Math.sqrt(1 + 0.5 * i), [x, 0.6, 0], { tag: k === 0 && i === 0 ? 'giggle' : undefined, duck: i ? 0 : 2 }); } });
  // the flood: whoever jumps out of a drawer is already talking
  BORN.filter((b, n) => b.t < B.towerStart + 0.6 && n % 2 === 0).forEach((b, n) => they(n % 5 === 4 ? V.giggle(sr, T(b.i), 3, n) : n % 5 === 2 ? V.hup(sr, T(b.i), 3 + 4 * hsh(n, 81), 0.7, n) : V.chatter(sr, T(b.i), 2 + n % 4, n), b.t + 0.02, 0.14 + 0.10 * hsh(n, 82), [b.p[0], b.p[1] + 0.6, b.p[2]], { wet: 1.2 }));
  // 3. upward: he counts his hops, they answer from the side where they land
  [0, 3, 6, 9, 12].forEach((k, n) => me(V.hup(sr, Z, st([60, 62, 64, 65, 67][n]), 0.6 + 0.06 * n, 30 + n, 0.13), C.climb[k] - 0.10, 0.36, { duck: 1.5 }));
  LANDS.filter(l => l.last && l.k > 1).filter((l, n) => n % 9 === 4).forEach((l, n) => they(V.hup(sr, T(l.i + 300), 2 + 5 * hsh(n, 83), 0.6, 40 + n, 0.12), l.t - 0.05, 0.17, [l.p[0], l.p[1] + 0.6, l.p[2]]));
  me(V.hup(sr, Z, st(72), 0.95, 38, 0.18), B.topArrive - 0.2, 0.5, { near: 0.5 }); me(V.hmm(sr, Z, 0.32, st(67), st(72), 39, 0.6), B.topArrive + 0.16, 0.46, { near: 0.7, tag: 'proud', duck: 5 });
  // 4. they push: ten throats, sixteen, twenty-six; every ring a little later than the one below. He holds on
  C.push.forEach((t, i) => { const n = [10, 16, 26][i], end = (i === 2 ? B.click - 0.035 : C.heaves[i] + 0.24) - 0.10; for (let j = 0; j < n; j++) { const k = Math.floor(16 * Math.pow(j / n, 1.5)), late = 0.012 * k + 0.02 * hsh(j, i + 84), d = end - t - late; if (j % 4 === 0) they(V.inhale(sr, T(100 + j), i ? 0.10 : 0.17, i * 40 + j), t - (i ? 0.115 : 0.2) + 0.02 * hsh(j, 85), 0.13, RING(k, hsh(j, 86)), { near: 0.4 });
      they(V.heave(sr, T(100 + j + (i === 2 ? j % 3 * 40 : 0)), d, 0.62 + 0.24 * i + 0.1 * hsh(j, 87), i * 40 + j), t + late, (0.185 + 0.012 * i) * (1 - 0.35 * hsh(j, 88)), RING(k, hsh(j, 86)), { near: 0.35, tag: 'heave' + (i + 1), duck: j ? 0 : 5 }); }
    me(V.heave(sr, Z, end - t - 0.06, 0.6 + 0.2 * i, 90 + i), t + 0.06, [0.18, 0.40, 0.26][i], { near: i === 1 ? 0.4 : 0.55, duck: 0 }); });
  // the silence holds one thing: a small breath of doubt
  me(V.breath(sr, Z, 0.17, 95), B.click + (B.filament - B.click) * 0.46, 0.20, { near: 0.8, wet: 0, tag: 'doubt', duck: 0 });
  // 5. BING: he cannot believe it, then he can; the cheer starts at the top and runs down with the light
  me(V.inhale(sr, Z, 0.11, 96), C.bloom + 0.01, 0.22, { duck: 0 }); me(V.wow(sr, Z, 0.46, 1), B.bing + GALLOP, 0.47, { tag: 'joy', near: 0.6, duck: 4.5 });
  for (let i = 0; i < 20; i++) { const u = i / 19, k = Math.round(15 * (1 - u)); they(V.cheer(sr, T(200 + i * 3), 0.30 + 0.22 * hsh(i, 89), i, 0.8 + 0.3 * hsh(i, 90)), B.bing + 2.05 * GALLOP + 0.95 * Math.pow(u, 1.3) + 0.04 * hsh(i, 91), 0.27 - 0.18 * Math.min(1, u * 1.25), RING(k, hsh(i, 92)), { near: 0.4, wet: 0.9, tag: u < 0.4 ? 'cheer' : undefined, duck: u < 0.4 ? 3 : 0 }); }
  LEAPS.filter((l, n) => n % 17 === 3).forEach((l, n) => they(V.whee(sr, T(l.i + 500), 0.34 + 0.1 * hsh(n, 93), n), l.t, 0.11, l.p, { near: 0.3 })); me(V.whee(sr, Z, C.slide[1] - C.slide[0], 2), C.slide[0] + 0.02, 0.31, { tag: 'whee', near: 0.6, duck: 4 });
  // 6. the bell. Everybody stops in the middle of a word
  me(V.uh(sr, Z, 6, 0.13, 3, 0.5), B.ding + 0.17, 0.36, { duck: 0, tag: 'oh?' }); [0, 1, 2].forEach(i => they(V.hmm(sr, T(260 + i), 0.2, 1, 5, i, 0.4), B.ding + 0.30 + 0.09 * i, 0.12, FRIENDS[i].p));
  they(V.whisper(sr, T(271), 0.42, 1), B.read + 0.10, 0.34, FRIENDS[1].p, { near: 0.8, tag: 'whisper' }); they(V.whisper(sr, T(275), 0.36, 2), B.read + 0.17, 0.2, FRIENDS[2].p, { near: 0.7 });
  [0.30, 0.50].forEach((d, i) => me(V.uh(sr, Z, [2, 5][i], 0.10, 5 + i, 0.4 + 0.15 * i), C.total - 0.62 + d, [0.20, 0.26][i], { duck: 2 }));                                  // line after line it gets worse
  const gasp = Math.max(C.total + 0.17, B.readEnd + 0.02); me(V.inhale(sr, Z, B.gulp - 0.07 - gasp, 7, 1), gasp, 0.36, { tag: 'horror', near: 0.8 }); me(V.gulp(sr, Z, 1), B.gulp, 0.36, { tag: 'gulp' }); if (C.soul) { const [a, b] = C.soul; me(V.soul(sr, Z, b - a - 0.09, 5), a, 0.15, { tag: 'soul', near: 0.5, wet: 1.6 }); me(V.suck(sr, Z, 0.14, 6), b - 0.13, 0.28, { tag: 'suck', near: 0.6 }); me(V.gulp(sr, Z, 9), b + 0.02, 0.24, { near: 0.5, tag: 'gulp2' }); } FRIENDS.slice(0, 4).forEach((f, i) => they(V.gulp(sr, T(280 + i), 2 + i), B.gulp + 0.11 + 0.035 * i, 0.12, f.p));
  POFS.slice(0, 3).forEach((p, i) => they(V.uh(sr, T(290 + i * 5), [7, 2, 10][i], 0.085, i, 0.7), p.t - 0.055, 0.3, p.p, { near: 0.3 })); they(V.uh(sr, T(312), 5, 0.1, 9, 0.7), POFS.at(-1).t - 0.075, 0.28, POFS.at(-1).p, { near: 0.3 });
  // 7. suspicion, an excuse with no words in it, small work, a bump, and nobody has done anything
  me(V.hmm(sr, Z, 0.30, -3, 4, 11, 0.55), B.lookAtLamp - 0.06, 0.48, { tag: 'suspicion' }); const him = { near: 0.2 }; they(V.nervous(sr, T(HANGER.i), 1), B.helperShrug, 0.42, HANGER.p, { ...him, tag: 'excuse' });
  C.twists.forEach((t, i) => they(V.uh(sr, T(HANGER.i), 1 + 2 * i, 0.09, 20 + i, 0.55), t + 0.02, 0.13, HANGER.p, him)); me(V.uh(sr, Z, 4, 0.12, 12, 0.45), B.dark + 0.10, 0.32, { near: 0.5 }); they(V.hup(sr, T(HANGER.i), 6, 0.6, 24, 0.1), C.lastPof - 0.09, 0.22, HANGER.p, him);
  me(V.oof(sr, Z, 1), B.catch + 0.012, 0.46, { tag: 'oof' }); { const w = C.whistle, t0 = w[0][0]; me(V.whistle(sr, w.map(([t, m, d]) => [t - t0, m, d]), w.at(-1)[0] + w.at(-1)[2] - t0, 1), t0, 0.30, { tag: 'whistle' }); }
}
