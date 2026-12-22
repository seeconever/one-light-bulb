// WHEN THINGS SOUND. No time is typed here: beats come from src/timeline.js, contacts that have no beat of their own from ACT_CUES() in src/act.js.
// Move the animation and render again. tools/render-audio.mjs --check compares this table with the moving picture.
//
//  cue            from                      what is heard
//  hops / lands   hop1 hop2 hop3 (+air)     one shy pluck per take-off, each higher; felt feet when he lands
//  far            fromAbove..s2             seen from the socket: the third hop, the flop and the "hm?" are small and far away in a big room
//  flop           flop                      the fourth note should be the high C: a sagging wrong low one comes instead
//  splits         idea split1..3            1, 2, 4, 8 players; wool stretches before the beat, pop on it, feet after it
//  flood          flood..towerStart         a crowd of pops, drawers, the second half of the tune in a hurry
//  rings          towerStart..towerDone     16 soft landings, one per ring of the tower, rising
//  march beats    towerStart..topArrive     8 beats = the whole tune once
//  push / heaves  ACT heaves, towerYaw()    the floor pushes first (voices), then the top is seen to give way (drum, tuba, brass thread)
//  click          click                     then silence until filament
//  bing, bloom    bing                      the glass strikes alone; the chord opens 150 ms later, voice by voice
//  gallop beats   bing..meltEnd             his "whoa" on beat 1, the tune from beat 3 to 7, last note = everybody is down
//  soul           his face, his start       what leaves his mouth, and how he gets it back
//  LAMPS          wakeAt()                  every one of the lamps is one note of a glass harp, where it hangs, when it wakes
//  lines, joints  printStart..receiptAtFeet print lines and floor tiles at the speed of the paper; behind the close-up the printer goes on, far away
//  total          read, readEnd             the camera stops on the number: one dry blow, and the printer has nothing to add
//  pofs           ACT pofs                  three single ones, a quick run, the last one late; lastPof = the helper on the lamp
//  twists         ACT twists                three squeaks
//  fall / catch   bulbFalls, catch          air, bonk; the whistle ends the tune that musing and the twists began, and second 0 starts it again
import { BEATS as B, CLAWD_H, HELPERS, RINGS, SHOTS, SOCKET, wakeAt } from '../timeline.js';
import { ACT_CUES, HANG, heroAt, plan, towerYaw } from '../act.js';
import { DOORS, LAMP_HOOKS, SELF, SHELF_SPOTS, doorOpen } from '../shop/spots.js';
const A = ACT_CUES(), every = (list, n) => Array.from({ length: n }, (_, i) => list[Math.round((i + 0.5) * list.length / n - 0.5)]);
export const MARCH = (B.topArrive - B.towerStart) / 8, GALLOP = (B.meltEnd - B.bing) / 7;
const AIR = [0.27, 0.33, 0.39], SPLIT = [-0.16, 0.14];         // seconds each hop stays off the floor; a split begins before its beat and is done after it
const FLOOR = B.printStart + 0.30, LAW = 1.55;                 // the paper reaches the floor, and how its front slows down (src/receipt.js)
const paperTime = (u, t0 = FLOOR) => t0 + (B.receiptAtFeet - t0) * (1 - Math.pow(1 - u, 1 / LAW));
const total = B.read - 0.1 + 0.9 * (B.readEnd - 0.4 - B.read);   // the close-up glides from read - 0.1 to readEnd - 0.5; at 9/10 of that the eye sees it stand still
// the brass sings when the eye sees the top of the tower start to turn: faster than one radian a second
const turns = [B.heave1, B.heave2, B.heave3].map(h => { const S = 1 / 480; let t = h - 0.12; while (t < h + 0.2 && towerYaw(t + S) - towerYaw(t) < S) t += S; return t < h + 0.2 ? t : h; });
// nobody at home: from the face to the start with which he swallows his ghost again
const soul = (() => { const S = 1 / 240, on = (t) => { const h = heroAt(t); return ['soul_out', 'frozen'].includes(h.k > 0.3 ? h.mix : h.face); }; let a = B.gulp; while (a < B.pofEnd && !on(a)) a += S; const g = (t) => { const v = heroAt(t).gulp; return v > 0 && v < 1; }; let b = a; while (b < B.pofEnd && g(b)) b += S; while (b < B.pofEnd && !g(b)) b += S; return a < B.pofEnd ? [a, b] : null; })();
export const CUES = {
  hops: [B.hop1, B.hop2, B.hop3], lands: [B.hop1 + AIR[0], B.hop2 + AIR[1], B.hop3 + AIR[2]], flop: B.flop, far: (t) => t >= B.fromAbove && t < SHOTS[1].t0,
  splits: [B.idea, B.split1, B.split2, B.split3], split: SPLIT, flood: [B.flood, B.towerStart],
  rings: RINGS.map((_, i) => B.towerStart + (B.towerDone - B.towerStart) * Math.pow((i + 0.5) / RINGS.length, 0.92)),
  heaves: turns, soul, bloom: B.bing + 0.15, push: A.heaves, heaveLen: 0.30,
  lines: Array.from({ length: 18 }, (_, i) => paperTime(i / 18, B.printStart)), farLines: Array.from({ length: 6 }, (_, i) => B.receiptAtFeet + 0.02 + (total - 0.16 - B.receiptAtFeet) * i / 6), floor: FLOOR, joints: Array.from({ length: 9 }, (_, i) => paperTime((i + 0.7) / 10)), paper: LAW, total,
  pofs: [...A.pofs.slice(0, 3), ...every(A.pofs.slice(3, -1), 15), A.pofs.at(-1)], lastPof: A.lastPof, twists: A.twists,
  // steps of the hero: the idea makes him jump, three hops to the tower, one hop per ring, the slide home; friends lean in to read
  ideaLand: A.ideaLand, walk: A.walk, climb: A.climb, slide: A.slide, lean: every(A.lean, 4),
  // the last bar: he hums the first notes of the tune to himself, the thread squeaks the middle, he whistles the end
  musing: [3, 2, 1].map(k => A.twists[0] - k * (A.twists[0] - B.lookAtLamp + 0.08) / 3), whistle: [[0.15, 88, 0.07], [0.22, 90, 0.09], [0.31, 91, 0.13], [0.44, 88, 0.12], [0.57, 89, 0.22]].map(([d, m, l]) => [B.catch + d, m, l]),
};
// ---- places: the same people, doors and lamps the picture has. p = [x, y, z] in the shop
const Q = plan().Q, H = CLAWD_H, by = (a, b) => a.t - b.t, up = (p, d) => [p[0], p[1] + d, p[2]];
export const LAMPS = [...LAMP_HOOKS, ...SHELF_SPOTS].map(l => ({ t: wakeAt(...l.lamp), p: l.lamp, r: l.r })).sort(by);
// drawers that roll home while the helpers vanish, and the one that closes by itself at the beginning (its passenger is not to be seen)
export const SHUTS = DOORS.filter(d => d.kind === 'drawer').map(d => { let t = B.pofStart + 0.05, m = doorOpen(d.id, t); const rest = doorOpen(d.id, B.catch); while (t < B.dark && doorOpen(d.id, t) > rest + 0.03 * (m - rest + 0.01)) t += 1 / 240; return { t, p: d.p }; }), ALONE = SELF && { t: SELF.t, p: DOORS[SELF.i].p };
export const OPENS = DOORS.map(d => ({ t: d.at, p: d.p, kind: d.kind, id: d.id }));
export const BORN = Q.map((q, i) => q.P && { t: q.P[0].t0, p: q.P[0].a, i }).filter(Boolean).sort(by);                                        // jumps out of a drawer, crate or shade
export const LANDS = Q.flatMap((q, i) => (q.P || []).map((s, n) => ({ t: s.t1, p: s.b, i, last: n === q.P.length - 1, k: Math.round(s.b[1] / H) }))).sort(by);
export const LEAPS = Q.map((q, i) => ({ t: q.melt.t0, p: up(q.melt.a, 0.5), i })).sort(by), DROPS = Q.map((q, i) => ({ t: q.melt.t1, p: q.melt.b, i })).sort(by);
export const POFS = Q.map((q, i) => q.pof && { t: q.pof, p: q.lean ? up(q.lean.p, 0.4) : [q.c6.x, (q.c6.y ?? q.c6.l * H) + 0.4, q.c6.z], i, friend: !!q.lean }).filter(Boolean).sort(by);
export const FRIENDS = Q.map((q, i) => q.lean && { p: up(q.lean.p, 0.6), i }).filter(Boolean);
export const RING = (k, n) => { const s = plan().SLOT.filter(s => s.k === k), a = s[Math.floor(n * s.length) % s.length]; return [a.r * Math.sin(a.az), k * H + 0.6, a.r * Math.cos(a.az)]; };   // the mouth of somebody in ring k
export const HANGER = { p: [HANG.r * Math.sin(HANG.az), HANG.y + 0.6, HANG.r * Math.cos(HANG.az)], i: HELPERS - 1 }, THREAD = [SOCKET.x, SOCKET.y, SOCKET.z];
const line = Array.from({ length: 601 }, (_, i) => heroAt(i / 30 % 20).p); export const heroP = (t) => { const k = ((t % 20 + 20) % 20) * 30, i = Math.floor(k), f = k - i, a = line[i], b = line[Math.min(600, i + 1)]; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 3 ? up(a, 0.6) : a.map((v, j) => v + (b[j] - v) * f + (j === 1 ? 0.6 : 0)); };
