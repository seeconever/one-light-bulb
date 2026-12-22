// The shop when nobody makes a sound: a slow clock on the back wall, old boards, hanging glass that touches, and air so quiet that you only notice it when it stops.
import { BEATS as B, DURATION, hsh } from '../timeline.js';
import { filterLoop, noise, norm } from './dsp.js';
import { inSilence, put } from './space.js';
import { CUES as C } from './cues.js';
import * as M from './materials.js';
const CLOCK = [-7.5, 6.2, -9.4];
export function placeRoom(s) {
  const { sr, N } = s, clear = (t) => !inSilence(t % DURATION) && Math.abs(t - B.click) > 0.2;
  for (let k = 0; k < DURATION; k++) { const t = k + (B.readEnd - 0.24) % 1; if (clear(t)) put(s, M.clock(sr, k % 2, 3000 + k), t, 0.15, CLOCK, { near: 0.45, wet: 1.3, tag: k === Math.floor(B.readEnd - 0.24) ? 'clock' : undefined }); }              // one tick falls into the pause after the total
  [[0.18, 9, 7], [B.fromAbove + 0.45, 14, 10], [B.readEnd - 0.12, 10, 7], [B.pofEnd + 0.09, 9, 12], [B.helperShrug - 0.05, 12, 8], [B.catch + 0.3, 8, 11]].forEach(([t, a, b], i) => put(s, M.creak(sr, 0.35 + 0.2 * hsh(i, 1), a, b, 3100 + i), t, 0.075, [-10 + 20 * hsh(i, 2), 8 + 5 * hsh(i, 3), -8 + 6 * hsh(i, 4)], { near: 0.4, wet: 1.6 }));
  const G = [C.lands[0] + 0.12, C.lands[1] + 0.09, C.lands[2] + 0.2, B.flop + 0.35, B.click - 0.42, B.ding - 0.9, B.pofEnd + 0.13, B.lookAtLamp + 0.16, B.dark + 0.09, B.catch + 0.14, B.catch + 0.42]; G.forEach((t, i) => [0, 0.07, 0.17].forEach((d, j) => put(s, M.glass(sr, 1500 + 1500 * hsh(i, 5) + 130 * j, 0.25, 3200 + i * 3 + j, 0.7), t + d, 0.06 * Math.pow(0.6, j), [-9 + 18 * hsh(i, 6), 8 + 7 * hsh(i, 7), -6 + 8 * hsh(i, 8)], { near: 0.5, wet: 1.6 })));
  [[3301, -0.8], [3302, 0.8]].forEach(([seed, pan]) => { const a = noise(N, seed); filterLoop(a, sr, 'lp', 330, 0.5); filterLoop(a, sr, 'lp', 900, 0.5); filterLoop(a, sr, 'hp', 110, 0.6); s.add(norm(a), 0, 0.0045, pan); });
}
