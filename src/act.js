// THE WHOLE CHOREOGRAPHY as pure functions of seconds: hero, 272 helpers, bulb.
//   states(t) -> { hero, helpers: [272] }   the fields are explained at the top of src/clawd.js (angles of the body in RADIANS, order Y Z X about the feet; k = weight of `mix`)
//   bulbAt(t) -> Matrix4, origin = brass thread tip, +y toward the thread, glass toward -y.   plan() = who stands where and when
// Tower rule: level k stands on the heads of level k-1. levelY(k, t) is the only place that knows how high a level is, so feet can never leave heads.
import * as THREE from 'three';
import { BEATS as B, SHOTS, CLAWD_H as H, RINGS, RING_R, HELPERS, TOWER_TOP, SOCKET, BULB, SHOP, FPS, clamp, lerp, smooth, loopT, hsh } from './timeline.js';
import * as PLACES from './shop/spots.js';
import { receiptAt } from './receipt.js';
import { cameraAt, CLIMB, climbAz, ledgeR, UP, BACK, CUTS, TOP } from './camera.js';

// The plan of the shop helps, but the film never depends on it: whatever is missing there, 272 helpers find a way in and a place to stand.
const { CRATES = [], SHELF_SPOTS = [] } = PLACES, DOORS = PLACES.DOORS?.length >= 40 ? PLACES.DOORS : Array.from({ length: 60 }, (_, i) => ({ kind: 'floor', wall: '', at: B.flood - 0.12 + 0.5 * hsh(i, 77), p: [i % 3 === 0 ? -10.6 : i % 3 === 1 ? 7.4 : -9 + 16 * (i / 60), 0.1, i % 3 === 2 ? -7.6 : -7 + 14 * (i / 60)] })), doorP = PLACES.doorP && PLACES.DOORS?.length >= 40 ? PLACES.doorP : (i) => [...DOORS[i].p];
const PI = Math.PI, TAU = 2 * PI, RAD = PI / 180, { sin, cos, exp, hypot, atan2, min, max, abs, floor } = Math, [, S2, S3, S4, S5, S6] = SHOTS.map(s => s.t0);
const wrap = (a) => a - TAU * Math.round(a / TAU), mixA = (a, b, k) => a + wrap(b - a) * k, pol = (a, r, y = 0) => [r * sin(a), y, r * cos(a)], mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const bump = (a, b, c, d, t) => smooth(a, b, t) * (1 - smooth(c, d, t));
// weight: down before the jump, long in the air, down after it. a = seconds after landing, b = seconds before take-off
const land = (a, k = 0.11) => a <= 0 ? 0 : k * smooth(0, 0.045, a) * exp(-max(0, a - 0.045) * 13) * (1 - smooth(0.16, 0.24, a)), coil = (b, k = 0.10) => b < 0 || b > 0.13 ? 0 : k * smooth(0.13, 0.05, b);
const hopY = (t, t0, air, h) => { const u = (t - t0) / air; return u <= 0 || u >= 1 ? 0 : 4 * h * u * (1 - u); }, hopS = (t, t0, air, k = 0.11) => { const u = (t - t0) / air; return u < 0 ? coil(t0 - t, k) : u > 1 ? land(t - t0 - air, k) : -0.10 * sin(PI * u) * (0.45 + 0.55 * abs(1 - 2 * u)); }, inAir = (t, t0, air) => bump(t0, t0 + 0.05, t0 + air - 0.05, t0 + air, t);
// a glance from p (facing yaw) at a point: eyes only
const glance = (p, yaw, q, k = 1) => { const a = wrap(atan2(q[0] - p[0], q[2] - p[2]) - yaw), e = atan2(q[1] - p[1] - 0.6, hypot(q[0] - p[0], q[2] - p[2])); return [clamp(a / 0.9, -1, 1) * k, clamp(e / 0.7, -1, 1) * k]; };
// the big emotions, and who plays the part when the library does not have them
const UNDER = { hopeful_big: 'innocent', pout: 'sad', eureka: 'idea', giggle: 'happy', proud: 'smug', strain_a: 'strain', strain_b: 'gritted', strain_c: 'effort', deadpan: 'noble', doubt: 'curious', overjoyed: 'cheering', awe: 'surprised', horror1: 'shocked', horror2: 'shocked', horror3: 'panic', soul_out: 'frozen', counting: 'curious', guilty_side: 'guilty', suspicious: 'determined', whistle: 'sheepish' }, HAVE = new Set();
export const castFaces = (names) => { for (const n of names || []) HAVE.add(n); }, WANTED = Object.keys(UNDER);
const E = (n) => HAVE.has(n) ? n : UNDER[n] || n, face = (a, b = a, k = 0) => ({ face: E(a), mix: E(b), k }), pick = (L, i, k) => L[floor(hsh(i, k) * L.length)];

// ---------------------------------------------------------------- the tower
const HEAVES = [B.heave1, B.heave2, B.heave3], STEP = 50 * RAD, LAG = 0.015, PUSH = 0.22;
export const TURN = 3 * STEP;                                                     // the whole joke, in radians
// one heave: everybody leans in and strains, push, a little slip back. The third one ends hard, on the click
const heave = (a, last) => { const w = 0.02 * smooth(-0.14, -0.02, a); if (a < 0) return w; if (last) return lerp(w, STEP, clamp(a / PUSH) ** 1.6); const p = clamp(a / PUSH); return lerp(w, STEP + 0.07, 1 - (1 - p) ** 2.1 * (1 + 0.9 * p)) - 0.07 * smooth(PUSH - 0.02, PUSH + 0.10, a); };
// the bottom pushes first and the turn runs up the tower as a twist, ring after ring. l = level, 16 = the hero
const lead = (t, l) => t + LAG * (16 - l) - 0.03;
export const towerYaw = (t, l = 16) => { t = loopT(t); if (t < S4) return 0; const s = lead(t, l); let y = 0; HEAVES.forEach((h, i) => { y += heave(s - h, i === 2); }); const c = t - B.click; return y + (c > 0 ? 0.03 * exp(-c * 15) * sin(c * 70) * l / 16 : 0); };
const effortAt = (s) => max(...HEAVES.map((h) => bump(h - 0.20, h - 0.05, h + PUSH - 0.02, h + PUSH + 0.12, s)));   // 0..1, how hard they work
// how far the top sinks below its full height. Breathing while it grows, a deep crouch under the socket, then up into the thread, a bit higher with every heave
const sink = (t) => { const br = 0.022 * (1 - cos(t * TAU / 1.6)) * smooth(5.6, 6.6, t) * (1 - smooth(B.topArrive - 0.6, B.topArrive - 0.2, t)); let d = br + 0.44 * smooth(B.topArrive - 0.42, B.topArrive - 0.02, t) - 0.30 * smooth(B.thread - 0.22, B.thread, t) + 0.45 * land(t - B.topArrive); HEAVES.forEach((h, i) => { d -= [0.02, 0.10, 0.02][i] * smooth(h, h + 0.25, t); }); return max(0, d); };
export const levelY = (k, t) => k * H * (1 - sink(t) / TOWER_TOP);                // y of the feet of level k = of the heads of level k - 1
const sway = (p, t) => { const h = (p[1] / TOWER_TOP) ** 2 * (0.10 * smooth(6.0, 7.8, t) * (1 - smooth(B.topArrive, B.thread - 0.1, t)) + 0.02 * bump(B.thread, B.thread + 0.4, B.click, B.nothing, t)); return [p[0] + h * sin(t * TAU / 2.1), p[1], p[2] + 0.7 * h * sin(t * TAU / 2.7 + 1)]; };
const ringT = (k) => B.towerStart + (B.towerDone - B.towerStart) * ((k + 0.5) / 16) ** 0.92;   // the sound uses the same line
const SLOT = []; RINGS.forEach((n, k) => { for (let j = 0; j < n; j++) { const az = wrap((j + 0.5 * (k % 2)) / n * TAU + (n < 5 ? 0.35 * k + (n === 2 ? 0.4 : 0) : 0) + CLIMB.az0); SLOT.push({ k, j, az, r: RING_R[k], side: n > 7 && (j + k) % 3 === 1 }); } });
// it lands first where he is about to step, then the ring closes around the back
for (const s of SLOT) s.L = s.k === 0 ? 4.72 + 0.26 * abs(wrap(s.az - CLIMB.az0)) / PI : ringT(s.k) - 0.13 + 0.18 * abs(wrap(s.az - climbAz(s.k))) / PI;
export const slotPos = (i, t) => { const s = SLOT[i]; return sway(pol(s.az + towerYaw(t, s.k), s.r, levelY(s.k, t)), t); };

// ---------------------------------------------------------------- where the hero is on the tower
const station = (k, t) => pol(climbAz(k), ledgeR(k), levelY(k + 1, t)), arrive = (k) => CLIMB.t0 + k * CLIMB.step, FLOOR3 = pol(CLIMB.az0, 6.62), HOP3 = CLIMB.step * 0.78;
const SLIDE = { t0: B.meltStart - 0.05, t1: B.meltStart + 0.95 }, slideS = (t) => { const u = clamp((t - SLIDE.t0) / (SLIDE.t1 - SLIDE.t0)); return u * u * (1.9 - 0.9 * u); };
export const HERO_END5 = [0, 0, 6.7];
function heroTower(t) {                                                            // from the floor to the top: { p, sq, air }
  const J = HOP3, t00 = CLIMB.t0 - J; if (t < t00) return { p: FLOOR3, sq: coil(t00 - t), air: 0 };
  const s = (t - CLIMB.t0) / CLIMB.step, k = floor(s);
  if (k >= 15) { const t0 = arrive(15) + 0.08, u = clamp((t - t0) / (B.topArrive - t0)); if (u >= 1) return { p: sway([0, levelY(16, t), 0], t), sq: land(t - B.topArrive), air: 0 }; if (u <= 0) return { p: sway(station(15, t), t), sq: max(land(t - arrive(15), 0.07), coil(t0 - t)), air: 0 };
    const a = station(15, t), e = smooth(0.12, 1, u); return { p: sway([lerp(a[0], 0, e), lerp(a[1], levelY(16, t), smooth(0, 0.7, u)) + 0.10 * sin(PI * u), lerp(a[2], 0, e)], t), sq: -0.06 * sin(PI * u), air: sin(PI * u) }; }
  const a = k < 0 ? FLOOR3 : station(k, t), ta = arrive(k), t0 = arrive(k + 1) - J, u = clamp((t - t0) / J);
  if (u <= 0) return { p: sway(a, t), sq: max(land(t - ta, 0.07), coil(t0 - t, 0.05)), air: 0 };
  const b = station(k + 1, t), p = mix3(a, b, lerp(u, u * u * (3 - 2 * u), 0.6)); p[1] = lerp(a[1], b[1], 1 - (1 - u) ** 1.7) + 0.16 * sin(PI * u); return { p: sway(p, t), sq: -0.05 * sin(PI * u), air: sin(PI * u) };
}

// ---------------------------------------------------------------- the crowd on the floor
// the lane of the receipt (src/receipt.js) stays free, and so does the pile of paper under the counter
const LANE = Array.from({ length: 90 }, (_, i) => receiptAt(lerp(B.printStart + 0.31, B.receiptAtFeet, i / 89)).front), BOX = { x0: -7.9, x1: 7.05, z0: -7.4, z1: 8.4 }, WOOD = [...CRATES.map(c => [c.p[0], c.p[2], c.w * 0.72 + 0.35]), [-9.3, -6.6, 1.2]];
const room = (x, z) => x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1 && !WOOD.some(b => hypot(x - b[0], z - b[1]) < b[2]);
// dancing around him in circles, the back rows on each other's heads
function dance() { const S = []; for (let j = 0; j < 9; j++) { const r = 1.75 + j * 0.95, n = floor(TAU * r / 1.12); for (let i = 0; i < n; i++) { const az = wrap((i + 0.5 * (j % 2)) / n * TAU + PI), x = r * sin(az), z = r * cos(az); if (!room(x, z) || hypot(x - HERO_END5[0], z - HERO_END5[2]) < 1.25) continue; const L = abs(az) < 1.75 || j < 2 ? 1 : j < 4 ? 2 : j < 6 ? 3 : 4; for (let l = 0; l < L; l++) S.push({ az, r, l, j, x: x + (hsh(i, j) - 0.5) * 0.08, z: z + (hsh(i, j + 9) - 0.5) * 0.08, yaw: 0, tilt: 0, id: j * 100 + i }); } } return S; }
// reading over his shoulder: loose groups with gaps, some pile up higher than others, nobody stands quite straight. The front and the lane of the receipt stay open
// seats on the furniture: along the counter, the bench and the ledges of the cabinets, in twos and threes
const SEATS = (() => { const L = [], free = (x, z, y) => !SHELF_SPOTS.some(q => abs(q.p[1] - y) < 0.7 && hypot(q.p[0] - x, q.p[2] - z) < q.r + 0.62) && hypot(x - SHOP.register.x, z - SHOP.register.z) > 1.75; const line = (n, at, y, az, k) => { for (let i = 0; i < n; i++) { if (hsh(i, k) < 0.24) continue; const [x, z] = at((i + 0.5 + (hsh(i, k + 1) - 0.5) * 0.16) / n); if ((y === 10 || free(x, z, y)) && !(z < -8 && y === 4 && abs(x) < 4.2)) L.push({ x, z, y, az }); } };
  line(10, u => [8.12, lerp(-7.1, 4.7, u)], 4.0, -PI / 2, 80); line(15, u => [lerp(-9.0, 9.0, u), -8.36], 4.0, 0, 82); line(4, u => [-8.95, lerp(4.0, 8.2, u)], 3.5, PI / 2, 84); line(9, u => [-11.36, lerp(-6.6, 3.0, u)], 4.0, PI / 2, 86);
  for (const c of CRATES) L.push({ x: c.p[0], z: c.p[2], y: c.p[1] + (c.h || 1.3) - 0.55, az: atan2(-c.p[0], -c.p[2]) });   // looking out of the crates
  for (const [i, k] of [2.0, 4.0, 6.0].entries()) L.push({ x: -9.75 - 0.218 * k + 0.40, y: 0.976 * k, z: -2.45, az: PI / 2 - 0.2 * (i - 1) });   // on the ladder
  line(20, u => [lerp(-11.4, 11.4, u), -9.4], 15.0, 0, 111); for (const e of [-1, 1]) line(15, u => [e * 12.4, lerp(-7.6, 8.4, u)], 15.0, -e * PI / 2, 114 + e);
  line(24, u => [lerp(-12, 12, u), -7.75], 10.0, 0, 92); line(20, u => [lerp(-11, 11, u), -8.75], 10.0, 0, 97); line(9, u => [9.35, lerp(-7.0, 4.6, u)], 4.0, -PI / 2, 101); for (const e of [-1, 1]) { line(20, u => [e * 10.75, lerp(-6.4, 7.6, u)], 10.0, -e * PI / 2, 94 + e); line(16, u => [e * 11.8, lerp(-6.0, 7.6, u)], 10.0, -e * PI / 2, 104 + e); } return L; })();   // and behind the balustrade upstairs
// loose = 0 is the picture we want; higher numbers squeeze together until everybody has a place
function gather(loose = 0) {
  const S = [], P = [], ok = (x, z, d) => room(x, z) && abs(atan2(x, z)) > 1.0 + 0.25 / max(1, hypot(x, z)) && hypot(x, z) > 1.85 && !LANE.some(q => hypot(x - q[0], z - q[2]) < 1.28) && hypot(x - 6.38, z + 3.43) > 1.45 && !P.some(q => hypot(x - q.x, z - q.z) < d);
  const C = Array.from({ length: 17 }, (_, i) => { const a = 1.25 + (TAU - 2.5) * ((i * 0.618) % 1), r = 2.6 + 5.6 * Math.sqrt((i + 0.5) / 17); return [r * sin(a), r * cos(a), 1.1 + 0.9 * hsh(i, 71), hsh(i, 72)]; });   // the middles of the groups
  for (let i = 0; i < 11; i++) { const a = 1.3 + (TAU - 2.6) * (i + 0.6 * hsh(i, 73)) / 11, r = 2.0 + 0.95 * hsh(i, 74), x = r * sin(a), z = r * cos(a); if (ok(x, z, 1.05)) P.push({ x, z, r, az: a > PI ? a - TAU : a, n: 1 }); }   // the nearest ones stand alone
  for (let n = 0; n < 9000 && P.length < 150; n++) { const c = C[n % 17], a = TAU * hsh(n, 61), r = c[2] * Math.sqrt(hsh(n, 62)) * (n < 3000 ? 1 : n < 6000 ? 1.7 : 3.2), x = c[0] + r * sin(a), z = c[1] + r * cos(a) * 0.9; if (!ok(x, z, (n < 6000 ? 1.10 : 1.02) - 0.03 * min(loose, 5))) continue; const d = hypot(x, z), mid = 1 - hypot(x - c[0], z - c[1]) / (c[2] * 1.7); P.push({ x, z, r: d, az: atan2(x, z), n: d < 3.3 ? 1 : 1 + floor(clamp(mid * 1.2 + 0.25) * min(4.2, (d - 1.2) * 0.72) * (0.55 + 0.75 * c[3]) + 0.35 * hsh(n, 63)) }); }
  SEATS.forEach((q, i) => { S.push({ az: atan2(q.x, q.z), r: hypot(q.x, q.z), l: 0, y: q.y, j: 9, x: q.x, z: q.z, yaw: (hsh(i, 88) - 0.5) * 0.7, tilt: (hsh(i, 89) - 0.5) * 0.14, id: 900 + i, sit: 1 }); });
  // most stay low, a few piles grow tall and crooked: no rows
  const need = HELPERS - 1 - S.length; P.forEach((p, i) => { p.cap = p.r < 3.4 ? 1 : hsh(i, 90) < 0.70 ? 1 : 2; p.n = min(p.n, p.cap); }); let sum = P.reduce((s, p) => s + p.n, 0); const far = [...P].sort((a, b) => b.r - a.r || a.x - b.x);
  for (let i = 0, g = 0; sum < need && g < 9000; i++, g++) { const p = far[(i * 7) % far.length], cap = p.cap + (g > 1500 ? 1 : 0); if (p.r > 3.4 && p.n < min(2 + floor(loose / 3), cap + floor(loose / 2))) { p.n++; sum++; } }
  P.forEach((p, i) => { let ox = 0, oz = 0; for (let l = 0; l < p.n; l++) { S.push({ az: p.az, r: p.r, l, j: p.r < 3.4 ? 0 : 9, x: p.x + ox, z: p.z + oz, yaw: (hsh(i * 9 + l, 64) - 0.5) * 0.95, tilt: (hsh(i * 9 + l, 65) - 0.5) * 0.17, id: i }); ox += (hsh(i * 9 + l, 66) - 0.5) * 0.30; oz += (hsh(i * 9 + l, 67) - 0.5) * 0.18; } });
  return S;
}

// ---------------------------------------------------------------- the plan: who comes from where and when. Computed once, no chance involved
const FRIENDS = [[-1.26, 0, 0.34, 0.66], [1.26, 0, 0.34, -0.66], [0.62, H, -1.0, -0.16], [-0.62, H, -1.0, 0.16], [-0.62, 0, -1.0, 0.1], [0.62, 0, -1.0, -0.1], [-1.95, 0, -0.72, 0.5], [1.95, 0, -0.72, -0.5]];   // leaning in: x, y, z, yaw
const RUN = [B.pofStart + 0.30, B.pofEnd - 0.05];                                  // the crowd goes between these
let PLAN = null;
const segAt = (s, t) => { const u = clamp((t - s.t0) / (s.t1 - s.t0)), p = mix3(s.a, s.b, u); p[1] += 4 * s.h * u * (1 - u); return p; };
const pathAt = (P, t) => { let p = P[0].a; for (const s of P) if (t >= s.t0) p = segAt(s, t); return p; };
const arc = (a, b, t1, T = null, h = null) => { const d = dist(a, b); T = T ?? clamp(0.19 + 0.033 * d, 0.17, 0.50); return { a, b, t0: t1 - T, t1, h: h ?? 0.22 + 0.075 * hypot(a[0] - b[0], a[2] - b[2]) + 0.03 * abs(a[1] - b[1]) }; };
const segPt = (p, a, b) => { const d = b.map((v, i) => v - a[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, k = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l); return hypot(p[0] - a[0] - d[0] * k, p[1] - a[1] - d[1] * k, p[2] - a[2] - d[2] * k); };
const topAt = (t) => { let k = 0; while (k < 15 && ringT(k) < t) k++; return k; }, coneR = (y) => { const k = clamp(y / H, 0, 15), i = floor(k); return lerp(RING_R[i], RING_R[min(15, i + 1)], k - i); };
function space() {                                                                // who is where at which frame: finds bodies that would touch in the air
  const grid = new Map(), key = (f, a, b, c) => ((f * 64 + a + 32) * 64 + b + 32) * 64 + c + 32, mine = new Map(), cell = (p) => p.map(v => floor(v / 1.2)), frames = (from, to, fn) => { for (let f = Math.ceil(from * FPS); f <= to * FPS; f++) fn(f, f / FPS); };
  return { hit(at, from, to) { let c = 0; frames(from, to, (f, t) => { const p = at(t), [a, b, d] = cell(p); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const q of grid.get(key(f, a + x, b + y, d + z)) || []) { const e = hypot(p[0] - q[0], (p[1] - q[1]) * 1.1, p[2] - q[2]); if (e < 0.85) c += 0.4 + 0.85 - e; } }); return c; },
    book(at, from, to, id) { const L = []; frames(from, to, (f, t) => { const p = at(t), k = key(f, ...cell(p)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); L.push([k, p]); }); mine.set(id, L); }, free(id) { for (const [k, p] of mine.get(id) || []) { const g = grid.get(k); g.splice(g.indexOf(p), 1); } mine.delete(id); } };
}
export function plan() {
  if (PLAN) return PLAN; const Q = SLOT.map(() => ({})), ids = SLOT.map((s, i) => i).sort((a, b) => SLOT[a].L - SLOT[b].L), air = space();
  // the seven halves of himself take the seven places in front, the rest of ring 0 comes from the doors
  const first = SLOT.map((s, i) => i).filter(i => SLOT[i].k === 0).sort((a, b) => abs(wrap(SLOT[a].az - CLIMB.az0)) - abs(wrap(SLOT[b].az - CLIMB.az0))).slice(0, 7), order = [5, 1, 3, 0, 4, 2, 6], byX = [...first].sort((a, b) => SLOT[a].az - SLOT[b].az);
  const twin = []; byX.forEach((i, n) => { Q[i].split = order[n]; twin[order[n]] = i; });
  // two rings wait on the floor behind the first one
  const waits = []; for (const [r, n] of [[7.05, 34], [8.05, 38]]) for (let i = 0; i < n; i++) { const az = wrap((i + 0.5) / n * TAU), x = r * sin(az), z = r * cos(az); if (abs(wrap(az + 0.25)) < 0.62 || !room(x, z)) continue; waits.push({ az, p: [x, 0, z], r }); }
  const busyD = DOORS.map(() => []);
  const blocks = (P, from, to) => { let c = 0; for (let t = from; t < to; t += 1 / FPS) { if (t < 4.0 || t > S4) continue; const p = pathAt(P, t), q = [p[0], p[1] + 0.43, p[2]], cam = cameraAt(t).pos, h = heroPos(t), a = segPt(q, cam, [h[0], h[1] + 0.45, h[2]]), b = segPt(q, cam, [h[0], h[1] + 1.35, h[2]]), l = dist(q, cam); if (min(a, b) < 0.85) c += 4 * (0.85 - min(a, b)) + 0.5; if (l < 5.3) c += 6; if (p[1] < levelY(topAt(t), t) && hypot(p[0], p[2]) < coneR(p[1]) + 0.12 && t < to - 0.14) c += 1.5; } return c; };
  const route = (i, strict = 0) => {
    const s = SLOT[i], q = Q[i], HIT = 20 * (1 + 5 * strict); if (q.split !== undefined) return; if (q.P) { air.free(i); busyD[q.door].splice(busyD[q.door].indexOf(q.P[0].t0), 1); } const end = pol(s.az, s.r, levelY(s.k, s.L)); let tail = [], entry = end, tE = s.L, alts = [0];
    if (s.k === 1 || s.k === 2) { const bias = (w) => abs(wrap(w.az - s.az)) + (w.r < 7.5 ? 0 : 0.25) * (s.k === 1 ? 1 : -1); waits.sort((a, b) => bias(a) - bias(b)); const w = q.w ||= waits.shift(); if (w) { if (s.k === 1) tail = [arc(w.p, end, s.L, 0.26, 0.55)]; else { const e = pol(s.az, RING_R[0] + 0.45, H); tail = [arc(w.p, e, s.L - 0.21, 0.24, 0.40), arc(e, end, s.L, 0.17, 0.24)]; } entry = w.p; tE = 4.60 + (s.k === 1 ? 0.20 : 0.36) * hsh(i, 3); } }
    if (!tail.length && s.k > 0) alts = strict ? Array.from({ length: 31 }, (_, n) => (n % 2 ? 1 : -1) * 0.13 * Math.ceil(n / 2)) : [0, 0.3, -0.3, 0.6, -0.6, 1.0, -1.0, 1.5, -1.5, 2.1, -2.1];
    let best = null;
    for (let late = 0; late < 0.5 && (!best || (best.c > 4 && late < (strict ? 0.26 : 0.10))); late += 0.06) for (const da of alts) for (const hop of strict ? [0.26, 0.55, 0.85] : [0.26]) {
      // up the outside of the tower: jumps of two levels from head to head, a short rest on each. da = how far around he starts
      let P = [...tail], e2 = entry, tE2 = tail.length ? min(tE + late, tail[0].t0 - 0.05) : tE, k = s.k; const chain = [];
      if (!tail.length && s.k > 0) { const n = Math.ceil((s.k - 0.5) / 2); for (let m = 1; m <= n; m++) { const nk = max(1, k - 2), az = s.az + da * (m / n) ** 0.8, e = pol(az, RING_R[nk - 1] + 0.42, levelY(nk, tE2)); P = [arc(e, e2, tE2, 0.15 + 0.02 * dist(e, e2) * 0.4, hop), ...P]; tE2 -= 0.21; e2 = e; k = nk; chain.push([P, e, tE2]); if (k === 1) break; } } else chain.push([P, e2, tE2]);
      const tailCost = !P.length || tail.length ? 0 : 3 * blocks(P, P[0]?.t0 ?? s.L, s.L + 0.05) + HIT * (P.length ? air.hit((t) => pathAt(P, t), P[0].t0, s.L) : 0) + 0.25 * abs(da); if (best && tailCost > best.c) continue;
      for (const [P1, e, te] of tail.length || !s.k ? chain : chain.slice(-3)) for (const [di, d] of DOORS.entries()) {   // the door: near the foot of the way
        const f = arc(doorP(di, te - 0.4), e, te); f.a = doorP(di, f.t0); if (f.t0 < d.at + 0.04 || busyD[di].some(b => abs(b - f.t0) < 0.12)) continue;
        const dd = dist(f.a, e); let c = tailCost + busyD[di].reduce((m, b) => m + 30 * max(0, 0.25 - abs(b - f.t0)), 0) + 0.16 * dd + 0.9 * max(0, dd - 6) + 0.6 * max(0, f.a[1] - e[1] - 3) + 0.6 * hsh(i * 7 + di, 5) + 0.05 * busyD[di].length; if (best && c >= best.c) continue;
        c += 3 * blocks([f], f.t0 - 0.2, te) + HIT * air.hit((t) => segAt(f, t), f.t0, te); if (!best || c < best.c) best = { c, P: [f, ...P1], di };
      }
    }
    if (!best) { const P = [...tail], e2 = entry, te = tail.length ? tail[0].t0 - 0.05 : s.L; let di = 0; DOORS.forEach((d, n) => { if (busyD[n].length < busyD[di].length || (busyD[n].length === busyD[di].length && dist(d.p, e2) < dist(DOORS[di].p, e2))) di = n; }); const f = arc(doorP(di, te - 0.4), e2, te); f.a = doorP(di, f.t0); best = { c: 99, P: [f, ...P], di }; } q.P = best.P; q.door = best.di; q.birth = best.P[0].t0 - 0.26; busyD[best.di].push(best.P[0].t0); q.cost = best.c; air.book((t) => pathAt(q.P, t), q.P[0].t0, min(S4, s.L + 2.2), i);
  }; ids.forEach((i) => route(i));
  // look at the result like the lens does: whoever goes through somebody for more than two frames close to us takes another way
  const on = (i, t) => Q[i].P && t >= Q[i].P[0].t0 ? (t < SLOT[i].L ? pathAt(Q[i].P, t) : slotPos(i, t)) : null, clash = () => { const run = new Map(), out = new Map(); for (let f = Math.ceil(S2 * FPS); f < S4 * FPS; f++) { const t = f / FPS, c = cameraAt(t).pos, A = ids.map(i => [i, on(i, t)]).filter(([, p]) => p && dist(p, c) < 11.5 && p[0] * c[0] + p[2] * c[2] > 0.15 * hypot(p[0], p[2]) * hypot(c[0], c[2])); for (let a = 0; a < A.length; a++) for (let b = a + 1; b < A.length; b++) { const p = A[a][1], q = A[b][1]; if (abs(p[1] - q[1]) < 0.62 && hypot(p[0] - q[0], p[2] - q[2]) < 0.62) { const k = A[a][0] + '|' + A[b][0], n = (run.get(k) || 0) + 1; run.set(k, n); if (n > 2) out.set(k, n); } } } return [...out.keys()].map(k => k.split('|').map(Number)); };
  for (let n = 0; n < 12; n++) { const bad = clash(); if (!bad.length) break; for (const [a, b] of bad) route((SLOT[a].L > SLOT[b].L) !== (n % 3 === 2) ? a : b, 1 + n); }
  // melting: the top jumps first and far out, rings 1..3 drop inside the hollow tower, ring 0 hardly moves. Lower layers of the crowd are there before the upper ones
  const A = dance().sort((a, b) => a.l - b.l || b.r - a.r), landed = new Map(), fall = space(), last = B.meltEnd - 0.02, LV = [], leave = (k) => { let t = SLIDE.t0; while (15.6 * (1 - slideS(t)) > k - 1.6 && t < SLIDE.t1) t += 0.01; return max(B.meltStart, t); };
  for (let k = 15; k >= 0; k--) LV[k] = k > 14 ? leave(k) : max(leave(k), LV[k + 1] + 0.045);
  for (let k = 15; k >= 0; k--) for (const i of ids.filter(i => SLOT[i].k === k)) {
    const s = SLOT[i], q = Q[i], az = s.az + TURN, a = pol(az, s.r, s.k * H), L = A.filter(c => !c.used && (c.l === 0 || landed.has(c.id + '|' + (c.l - 1)))).map(c => { const inn = c.l === 0 && c.r < 5.7; return { c, w: abs(wrap(c.az - az)) * 4 + c.l * 1.2 - 0.1 * c.r * (inn ? 0 : 1) + ((k < 4) === inn ? 0 : 30) }; }).sort((x, y) => x.w - y.w).slice(0, 12); let best = null;
    for (const { c, w } of L) for (const dt of [0, 0.025, 0.05, 0.08]) { const T = 0.24 + 0.105 * Math.sqrt(max(0.3, s.k * H - c.l * H)), t0 = LV[k] + dt; let t1 = min(last - 0.03, t0 + T); if (c.l) t1 = max(t1, min(last, landed.get(c.id + '|' + (c.l - 1)) + 0.05)); for (const up of [0.45, 0.8, 1.2]) { const m = { a, b: [c.x, c.l * H, c.z], t0, t1, h: k > 3 ? up : 0.8 * up }, cost = w + up + 8 * fall.hit((t) => fallAt(m, t), t0, t1 + 0.02); if (!best || cost < best.cost) best = { cost, m, c }; } }
    if (!best) { const c = { az, r: 9, l: 0, j: 9, x: 7 * sin(az), z: 7 * cos(az), id: 3000 + i }, t0 = LV[k]; best = { c, m: { a, b: [c.x, 0, c.z], t0, t1: min(last, t0 + 0.4), h: 0.6 } }; } best.c.used = true; landed.set(best.c.id + '|' + best.c.l, best.m.t1); q.melt = best.m; q.c5 = best.c; fall.book((t) => t < best.m.t0 ? a : fallAt(best.m, t), LV[k], last);
  }
  for (const q of Q) q.c5.top = !landed.has(q.c5.id + '|' + (q.c5.l + 1));
  // the reading: same people, seen from the front
  const need = HELPERS - 1; let C = gather(); for (let k = 1; k < 16 && C.length < need; k++) C = gather(k); for (let i = 0; C.length < need; i++) { const x = -11 + (i % 22), z = -8.8 + 0.7 * floor(i / 22) % 2; C.push({ az: atan2(x, z), r: hypot(x, z), l: 0, y: 15, j: 9, x, z, yaw: 0, tilt: 0, id: 2000 + i, sit: 1 }); } while (C.length > need) { let b = 0; C.forEach((c, i) => { if (c.l > C[b].l || (c.l === C[b].l && c.r > C[b].r)) b = i; }); C.splice(b, 1); }
  const who = SLOT.map((s, i) => i).filter(i => i !== HELPERS - 1).sort((a, b) => Q[a].c5.az - Q[b].c5.az || a - b); C.sort((a, b) => a.az - b.az || a.l - b.l).forEach((c, n) => { Q[who[n]].c6 = c; }); const ids6 = new Set(C.map(c => c.id + '|' + c.l)); for (const c of C) c.top = !ids6.has(c.id + '|' + (c.l + 1));
  const V = who.map(i => Q[i]), near = V.filter(q => q.c6.l === 0 && !q.c6.sit && q.c6.top && q.c6.r < 5.5); FRIENDS.forEach((s, n) => { let b = null, bc = 1e9; for (const q of near) if (!q.lean) { const c = hypot(q.c6.x - s[0], q.c6.z - s[2]); if (c < bc) { bc = c; b = q; } } if (!b) b = V.find(q => !q.lean && !q.c6.sit) || V.find(q => !q.lean); b.lean = { p: s.slice(0, 3), yaw: s[3], n }; });
  // pof: three single ones close to him, then the crowd from the back to the front and from the top down, one friend late
  const far = V.filter(q => !q.lean), w = (q) => q.c6.r + q.c6.l * 1.2 + hsh(q.c6.id, 5) * 0.8; far.sort((a, b) => w(b) - w(a)).forEach((q, i) => { q.pof = lerp(...RUN, (i / (far.length - 1)) ** 0.9); });
  const ONE = [B.pofStart, B.pofStart + 0.115, B.pofStart + 0.215, B.pofEnd, RUN[1] - 0.05, RUN[1] - 0.02, RUN[1] - 0.10, RUN[1] - 0.08]; for (const q of V) if (q.lean) q.pof = ONE[q.lean.n];
  return PLAN = { Q, SLOT, twin };
}
const fallAt = (m, t) => { const u = clamp((t - m.t0) / (m.t1 - m.t0)), e = 1 - (1 - u) ** 1.35; return [lerp(m.a[0], m.b[0], e), m.a[1] + (m.b[1] - m.a[1]) * u * u + 4 * m.h * u * (1 - u), lerp(m.a[2], m.b[2], e)]; };

// ---------------------------------------------------------------- the hero
const HOPS = [[B.hop1, 0.27, 0.55], [B.hop2, 0.33, 0.95], [B.hop3, 0.39, 1.55]], MARCH = [[4.22, 0.22], [4.47, 0.22], [4.72, 0.22]], MP = [[0, 0, 0], pol(CLIMB.az0 * 0.8, 2.2), pol(CLIMB.az0 * 0.95, 4.4), FLOOR3];
const SPLITS = [B.split1, B.split2, B.split3], SPL = 0.30;                          // one becomes two in SPL seconds, done a moment after the beat
const heroPos = (t) => { if (t < 4.22) return [0, 0, 0]; if (t < S3) { let p = MP[0]; MARCH.forEach(([a, d], i) => { if (t >= a) { const u = clamp((t - a) / d); p = mix3(MP[i], MP[i + 1], u); p[1] = 4 * 0.42 * u * (1 - u); } }); return p; } if (t < SLIDE.t0) return heroTower(t).p; return [0, 0, 0]; };
export const breath = (t, i = 0) => 0.010 * sin(t * TAU / 2.5 + i * 1.7);
const blinkAt = (t, ...at) => max(0, ...at.map(a => bump(a - 0.055, a, a + 0.03, a + 0.10, t))), splitK = (t, a) => clamp((t - a + 0.16) / SPL) ** 1.25;
const REG = [SHOP.register.x, SHOP.register.y + 1, SHOP.register.z], BILL = [0, 0.05, 1.5];
export const paperAt = (t) => t < B.printStart + 0.3 ? REG : receiptAt(min(t, B.receiptAtFeet)).front;   // the roll, for the eyes
function hero(t) {
  const s = { on: 1, p: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, squash: breath(t), armL: -8, armR: -8, look: [0, 0], blink: 0, air: 0, gulp: 0, split: 0, ...face('hopeful_big') }, up = (k) => { s.look = [lerp(s.look[0], 0, k), lerp(s.look[1], 1, k)]; s.pitch = lerp(s.pitch, -0.10, k); };
  if (t < B.idea) {                                                               // alone: three tries, each higher, the third one takes everything
    HOPS.forEach(([a, d, h], i) => { s.p[1] += hopY(t, a, d, h); s.air = max(s.air, inAir(t, a, d)); s.squash += hopS(t, a, d, 0.10 + 0.02 * i); const k = bump(a - 0.12, a + 0.03, a + d * 0.6, a + d + 0.05, t); s.armL += (100 + 20 * i) * k; s.armR += (100 + 20 * i) * k; });
    up(smooth(0.06, 0.20, t) * (1 - smooth(1.80, 1.93, t))); const fl = smooth(B.flop, B.flop + 0.10, t); s.squash += (0.15 + 0.07 * smooth(2.36, 2.56, t) - 0.05 * bump(2.18, 2.30, 2.34, 2.44, t)) * fl * (1 + 0.35 * exp(-(t - B.flop) * 9) * sin((t - B.flop) * 26)); s.armL -= 25 * fl; s.armR -= 25 * fl; s.look[1] -= 0.8 * bump(1.86, 1.96, 2.12, 2.2, t); up(smooth(B.lookUp - 0.03, B.lookUp + 0.13, t)); s.pitch -= 0.14 * smooth(B.lookUp, B.lookUp + 0.2, t); s.look[0] += 0.12 * smooth(2.12, 2.2, t);
    s.blink = blinkAt(t, 2.40); Object.assign(s, t < 0.29 ? face('hopeful_big', 'determined', smooth(0.20, 0.27, t)) : t < 0.80 ? face('determined', 'hopeful_big', bump(0.42, 0.48, 0.60, 0.68, t)) : t < 1.75 ? face('determined', 'strain', bump(1.25, 1.36, 1.6, 1.74, t)) : face('determined', 'pout', smooth(1.75, 1.85, t)));
  } else if (t < S3) {                                                            // the idea; then he becomes many; then he runs ahead
    const w = smooth(B.idea, B.idea + 0.07, t); s.squash += 0.22 * (1 - w) + 0.03 * bump(2.6, 2.68, 2.69, 2.74, t); s.pitch -= 0.14 * (1 - w); s.look[0] += 0.12 * (1 - w); up(1 - smooth(B.idea - 0.01, B.idea + 0.08, t)); s.armL -= 25 * (1 - w); s.armR -= 25 * (1 - w);
    s.p[1] += hopY(t, 2.76, 0.17, 0.24); s.air = inAir(t, 2.76, 0.17); s.squash += hopS(t, 2.76, 0.17, 0.07) - 0.13 * bump(2.72, 2.79, 2.86, 2.93, t); { const j = bump(2.71, 2.78, 2.90, 3.02, t); s.armL += 125 * j; s.armR += 125 * j; const g = bump(3.86, 3.92, 4.08, 4.16, t); s.squash += 0.035 * g * sin(t * TAU * 6); s.roll += 0.03 * g * sin(t * TAU * 3); } SPLITS.forEach((a, i) => { const k = splitK(t, a); if (k > 0 && k < 1) { s.split = k; s.splitDir = [[1, 0, 0], [-1, 0, 0], [-1, 0, 0]][i]; } s.squash += splitS(t, a); });
    s.look = [0.95 * bump(3.17, 3.22, 3.29, 3.36, t) - 0.95 * bump(3.51, 3.56, 3.64, 3.72, t), s.look[1]]; s.blink = blinkAt(t, 2.92, 3.72);
    s.p = t < 4.22 ? s.p : heroPos(t); MARCH.forEach(([a, d]) => { s.squash += hopS(t, a, d, 0.08); s.air = max(s.air, inAir(t, a, d)); }); const m = smooth(4.1, 4.3, t); s.armL += 105 * m; s.armR += 105 * m; s.yaw = CLIMB.az0 * 0.6 * bump(4.15, 4.3, 4.85, 4.98, t);
    Object.assign(s, t < 3.0 ? face('pout', 'eureka', smooth(B.idea - 0.01, B.idea + 0.04, t)) : t < 3.8 ? face('eureka', 'cheeky', smooth(3.0, 3.1, t)) : t < 4.1 ? face('cheeky', 'giggle', smooth(3.82, 3.9, t)) : face('giggle', 'happy', smooth(4.12, 4.22, t)));
  } else if (t < SLIDE.t0) {                                                      // handed up, nub to nub
    const w = heroTower(t); s.p = w.p; s.squash = w.sq + breath(t) * (1 - smooth(B.topArrive - 0.2, B.topArrive, t)); s.air = clamp(w.air); const k = clamp((t - CLIMB.t0) / CLIMB.step, 0, 15), hold = smooth(5.2, 5.4, t), T = B.topArrive; s.armL = s.armR = 105; s.hold = smooth(5.05, 5.3, t);
    if (t < S4) { s.yaw = lerp(lerp(CLIMB.az0 * 0.7, climbAz(k) * 0.75, hold), 15 * RAD, smooth(T - 0.4, T, t)); s.roll = 0.07 * sin(t * PI / CLIMB.step) * hold * (1 - smooth(T - 0.5, T - 0.2, t)); s.look = [0.7 * smooth(5.4, 5.8, t) * (1 - smooth(T - 0.7, T - 0.4, t)), 0.55 - 1.35 * bump(6.6, 6.75, 7.1, 7.3, t) + 0.45 * smooth(T - 0.4, T - 0.1, t)]; s.blink = blinkAt(t, 5.3, 6.35, 7.45, 8.68); s.pitch = -0.05 * smooth(T - 0.1, T + 0.1, t);
      Object.assign(s, t < 6.5 ? face('surprised', 'happy', smooth(5.6, 6.1, t)) : t < 7.4 ? face('happy', 'nervous', bump(6.6, 6.75, 7.1, 7.35, t)) : t < T - 0.08 ? face('happy', 'determined', smooth(T - 0.5, T - 0.35, t)) : face('determined', 'proud', smooth(T - 0.03, T + 0.05, t))); { const c = smooth(T + 0.02, T + 0.12, t); s.squash -= 0.06 * c; s.pitch -= 0.07 * c; } }
    else if (t < S5) {                                                            // they do the work, he does nothing at all: one face for the whole joke, one slow blink after it
      const e = effortAt(lead(t, 16)), pr = 1 - smooth(9.0, 9.1, t), db = smooth(11.28, 11.36, t); s.yaw = -100 * RAD + towerYaw(t); s.squash = -0.06 * pr + 0.03 * bump(11.26, 11.31, 11.33, 11.40, t); s.pitch = -0.07 * pr - 0.05 * db; s.roll = 0.03 * smooth(11.30, 11.42, t); s.look = [0.15 * db, max(0.45 * bump(9.0, 9.05, 9.2, 9.3, t), smooth(11.24, 11.30, t))];
      s.seed = 624;      // = the slow blink of this face comes right after the click
      Object.assign(s, t < 9.2 ? face('proud', 'deadpan', smooth(9.02, 9.1, t)) : face('deadpan', 'doubt', db)); if (!HAVE.has('deadpan') && t > 9.1 && !db) Object.assign(s, face('noble', 'determined', 0.32)); }
    else { const b = t - B.bing; s.look = [0.15 * (1 - smooth(-0.2, -0.12, b)), 1]; s.pitch = lerp(-0.12, -0.06, smooth(-0.1, 0, b)); s.roll = 0.03 * (1 - smooth(-0.1, 0.03, b)); s.squash += 0.05 * smooth(-0.14, -0.05, b) * (1 - smooth(-0.02, 0.04, b)); if (b > 0) { s.squash += -0.07 * smooth(0, 0.05, b) * exp(-b * 6); s.look = [0, lerp(1, 0.15, smooth(0.16, 0.26, b))]; s.pitch = lerp(-0.06, 0, smooth(0.18, 0.34, b)); s.hold = 1 - smooth(0.28, 0.38, b); s.armL = s.armR = 105 + 38 * smooth(0.3, 0.42, b); s.squash += 0.05 * abs(sin(b * 9)) * smooth(0.3, 0.4, b); }
      s.blink = max(bump(B.bing - 0.02, B.bing + 0.01, B.bing + 0.04, B.bing + 0.12, t) * 0.75, blinkAt(t, B.bing - 0.13)); s.squash += coil(SLIDE.t0 - t, 0.1); Object.assign(s, b < 0.10 ? face('doubt', 'overjoyed', smooth(0.0, 0.07, b)) : face('overjoyed')); }
  } else if (t < S6) {                                                            // down the outside like down a slide: one big S, always on our side
    const q = slideS(t), a = t - SLIDE.t1, T0 = SLIDE.t0; if (a < 0) { const k = 15.7 * (1 - q) - 0.7, az = 1.05 * sin(TAU * q), on = smooth(T0, T0 + 0.14, t); s.p = pol(az, lerp(0, lerp(coneR(max(0, k) * H) + 0.62, HERO_END5[2], smooth(0.9, 1, q)), on), lerp(TOWER_TOP, max(0, (k + 1) * H * smooth(-0.7, -0.2, k)), on) + 0.12 * sin(PI * clamp((t - T0) / 0.14))); s.yaw = az + 0.55 * cos(TAU * q) * bump(0.02, 0.10, 0.88, 0.99, q); s.pitch = -0.30 * bump(0.02, 0.1, 0.9, 1, q); s.roll = 0.22 * sin(TAU * q) * -1; s.squash = 0.06 * bump(0.02, 0.1, 0.9, 1, q); s.air = bump(0.02, 0.1, 0.9, 1, q); }
    else { s.p = [...HERO_END5]; const u = ((a - 0.08) % 0.32) / 0.32; s.p[1] = a > 0.08 ? 2 * u * (1 - u) : 0; s.air = a > 0.08 ? 0.6 : 0; s.squash = a < 0.08 ? land(a) : -0.04; }
    s.armL = 140 + 14 * sin(t * 22); s.armR = 140 + 14 * sin(t * 22 + 1.5); s.look = [0, 0.3]; Object.assign(s, face('overjoyed', 'cheering', smooth(12.6, 12.75, t)));
  } else if (t < BACK) {                                                          // DING
    const D = B.ding, f = smooth(D - 0.04, D + 0.04, t), pp = paperAt(t), v = (t - S6) / 0.2; if (v < 1) { s.p[1] = 1.2 * v * (1 - v); s.air = sin(PI * v); } s.armL = s.armR = lerp(145, 100, f); const dn = smooth(D + 0.3, D + 0.5, t); s.armL = s.armR = lerp(s.armL, -8, dn);
    const q = mix3(mix3(REG, pp, smooth(D + 0.22, D + 0.45, t)), BILL, smooth(B.receiptAtFeet - 0.05, B.receiptAtFeet + 0.1, t)), eye = smooth(D + 0.02, D + 0.07, t); s.yaw = clamp(atan2(q[0], q[2]), -1.3, 1.3) * 0.72 * smooth(D + 0.06, D + 0.20, t); const g = glance([0, 0, 0], s.yaw, q); s.look = [g[0] * eye, lerp(0.2, g[1], eye)]; s.pitch = 0.10 * smooth(B.receiptAtFeet, B.read, t) * (1 - smooth(B.readEnd - 0.1, B.readEnd, t));
    const gu = t - B.gulp; s.look[1] = lerp(s.look[1], 0.05, smooth(B.gulp - 0.09, B.gulp - 0.04, t)); s.gulp = clamp(gu / 0.24); s.squash += gu > -0.1 ? 0.06 * bump(-0.08, 0, 0.04, 0.12, gu) - 0.05 * bump(0.10, 0.18, 0.2, 0.3, gu) : 0;
    const P = B.pofStart, peek = (a, x, y = 0) => { const k = bump(a - 0.05, a, a + 0.075, a + 0.12, t); s.look = [lerp(s.look[0], x, k), lerp(s.look[1], y, k)]; }; peek(17.53, -0.8, 0.3); peek(B.pofEnd + 0.03, 0.8, 0.4);
    // nobody at home while the friends go; then he swallows the ghost again, with a start, and is alone
    { const so = smooth(16.86, 17.0, t) * (1 - smooth(17.36, 17.42, t)); s.roll += 0.05 * so * sin((t - 16.9) * TAU * 1.6); s.armL -= 30 * so; s.armR -= 30 * so; s.p[1] += hopY(t, 17.43, 0.16, 0.16); s.air = max(s.air, inAir(t, 17.43, 0.16)); s.squash += hopS(t, 17.43, 0.16, 0.08) - 0.08 * bump(17.40, 17.45, 17.52, 17.58, t); const st = bump(17.40, 17.45, 17.56, 17.66, t); s.armL += 70 * st; s.armR += 70 * st; if (t > 17.3) s.gulp = clamp((t - 17.44) / 0.26); } s.feel = smooth(S6 + 0.1, S6 + 0.3, t);
    // he counts the lines with his whole head; then it hits him: the body jumps back before the face knows, and shivers
    { const c = smooth(15.00, 15.08, t) * (1 - smooth(15.22, 15.28, t)); s.look = [lerp(s.look[0], 0.55 * sin((t - 15.02) * TAU * 3.4), c), s.look[1]]; s.pitch += 0.05 * c * sin((t - 15.02) * TAU * 6.8); const h = smooth(16.47, 16.56, t) * (1 - smooth(16.98, 17.08, t)); s.squash -= 0.03 * h; s.pitch -= 0.10 * h; s.roll += 0.022 * h * sin(t * TAU * 9); s.armL += 45 * h; s.armR += 45 * h; }
    const u1 = smooth(B.lookAtLamp - 0.08, B.lookAtLamp + 0.10, t), u2 = smooth(B.lookAtLamp, B.lookAtLamp + 0.2, t); s.look = [s.look[0] * (1 - u1), lerp(s.look[1], 1, u1)]; s.pitch = lerp(s.pitch, -0.42, u2); s.blink = blinkAt(t, 14.62, 18.6);
    Object.assign(s, t < D + 0.05 ? face('cheering', 'surprised', f) : t < 14.9 ? face('surprised', 'curious', smooth(D + 0.24, D + 0.36, t)) : t < 15.24 ? face('curious', 'counting', smooth(14.96, 15.04, t)) : t < 16.42 ? face('counting', 'horror1', smooth(15.24, 15.30, t)) : t < 16.86 ? face('horror2', 'horror3', smooth(16.50, 16.62, t)) : t < 17.2 ? face('horror3', 'soul_out', smooth(16.88, 17.0, t)) : t < 17.56 ? face('soul_out', 'gulp', smooth(17.38, 17.50, t)) : t < 17.755 ? face('gulp', 'nervous', smooth(17.60, 17.72, t)) : face('nervous', 'suspicious', smooth(B.lookAtLamp - 0.04, B.lookAtLamp + 0.08, t)));
    if (t > 18.82) Object.assign(s, face('suspicious', 'surprised', smooth(18.82, 18.9, t)));
  } else {                                                                        // bonk
    const a = t - B.catch, k = 1 - smooth(19.62, 19.97, t); s.look = [0, 1 - smooth(19.36, 19.44, t)]; s.pitch = lerp(-0.18, 0, smooth(19.28, 19.42, t)); if (a > 0) { s.squash += 0.17 * smooth(0, 0.04, a) * exp(-a * 9) * cos(a * 14) * k; s.roll = 0.10 * sin(a * 15) * exp(-a * 3.4) * k; const w = bump(0, 0.06, 0.2, 0.42, a); s.armL += 55 * w; s.armR += 55 * w; const v = bump(0.12, 0.20, 0.40, 0.50, a); s.look = [-0.85 * v, lerp(s.look[1], 0.55, v)]; s.yaw = -0.16 * bump(0.17, 0.27, 0.42, 0.60, a); s.squash += 0.025 * v * sin(a * TAU * 5); }
    s.blink = bump(19.34, 19.37, 19.44, 19.52, t); Object.assign(s, t < 19.44 ? face('surprised') : t < 19.72 ? face('surprised', 'whistle', smooth(19.44, 19.52, t)) : face('whistle', 'hopeful_big', smooth(19.80, 19.92, t)));
  }
  if (t < 4.1 || t > S6) s.roll += 0.020 * sin(t * TAU / 1.25) * (1 - s.air) * (1 - (t < 4.1 ? smooth(2.7, 2.9, t) : 0));
  return s;
}
const splitS = (t, a) => 0.10 * bump(a - 0.28, a - 0.18, a - 0.14, a - 0.06, t) + land(t - a - SPL + 0.16, 0.08);   // both halves breathe in together

// ---------------------------------------------------------------- the helpers
const FACE = ['happy', 'cheeky', 'determined', 'curious', 'happy', 'idea', 'noble', 'smug'], CHEER = ['cheering', 'happy', 'starry', 'cheering', 'cheeky', 'love', 'relief'], READ = ['shocked', 'surprised', 'nervous', 'scream', 'panic', 'shocked', 'eye_twitch'], OUT = ['guilty_side', 'guilty', 'guilty_side', 'whistle', 'sheepish', 'nervous'], WORK = ['strain_a', 'strain_b', 'strain_c', 'strain_a', 'strain_b', 'strain_c', 'angry'];
// [round, parent (-1 = hero), side]. Every split goes sideways, so all the pairs show two faces; in the third round the outer pairs hop outward to make room
const TWIN = [[0, -1, 1], [1, -1, -1], [1, 0, 1], [2, -1, -1], [2, 0, 1], [2, 1, -1], [2, 2, 1]], GAP = 1.1, ROOM = [0, -GAP, GAP];
const twinX = (n, t) => n < 0 ? 0 : twinX(TWIN[n][1], t) + TWIN[n][2] * GAP * splitK(t, SPLITS[TWIN[n][0]]) + (ROOM[n] || 0) * splitK(t, SPLITS[2]), twinHop = (n, t) => { const k = splitK(t, SPLITS[2]); return n === 1 || n === 2 || n > 4 ? 4 * 0.20 * k * (1 - k) : 0; };
export const HANG = { az: 104 * RAD, r: 0.80, y: SOCKET.y - 1.22, grip: 0.50 };       // the one who hangs on the bulb: he hugs the glass and goes round with it
const TW = [0, 0.15, 0.30], twist = (t) => TW.reduce((a, d) => a + smooth(B.unscrew + d - 0.01, B.unscrew + d + 0.15, t) / 3, 0);
function helper(i, t) {
  const s = { on: 0, p: [0, -5, 0], yaw: 0, pitch: 0, roll: 0, squash: 0, armL: -5, armR: -5, look: [0, 0], blink: 0, air: 0, puff: 0, ...face(pick(FACE, i, 11)) }, q = plan().Q[i], S = SLOT[i], ph = hsh(i, 1);
  if (t < B.split1 - 0.2 || (t > 18.05 && i !== HELPERS - 1)) return s;
  s.blink = blinkAt((t + ph * 3) % 2.7, 1.3); s.squash = breath(t, i);
  const cheer = (c, k) => { const w = 0.34 + 0.08 * hsh(i, 21), u = ((t + ph) % w) / w; if (c.top) { s.p[1] += k * 4 * (0.22 + 0.32 * hsh(i, 22)) * u * (1 - u); s.air = k * sin(PI * u); s.squash += k * (0.09 * (exp(-u * 9) + exp(-(1 - u) * 9)) - 0.04); } s.armL = lerp(s.armL, 128 + 30 * sin(t * 19 + i), k); s.armR = lerp(s.armR, 128 + 30 * sin(t * 19 + i * 2.1), k); s.roll += k * 0.07 * sin(t * 12 + i) * (c.top ? 1 : 0); };
  if (t < S.L) {                                                                  // on the way
    if (q.split !== undefined) { const n = q.split, [r, pr, dx] = TWIN[n], a = SPLITS[r], home = [twinX(n, 9), 0, 0], k0 = splitK(t, a); if (k0 <= 0) return s; s.on = 1; s.puff = 0; s.p = [twinX(n, t), twinHop(n, t), 0]; s.air = twinHop(n, t) > 0 ? 0.7 : 0; if (k0 < 1) { s.split = k0; s.splitDir = [-dx, 0, 0]; s.woolOf = pr < 0 ? -1 : plan().twin[pr]; } SPLITS.forEach((b, j) => { if (j < r) return; s.squash += splitS(t, b); const k = splitK(t, b), kid = TWIN.find(q => q[0] === j && q[1] === n); if (j > r && kid && k > 0 && k < 1) { s.split = k; s.splitDir = [kid[2], 0, 0]; } });
      s.look = [-0.8 * dx * bump(0.18, 0.24, 0.42, 0.5, t - a), 0.6 * bump(3.95, 4.02, 4.15, 4.25, t)]; const gg = smooth(0.18, 0.28, t - a); Object.assign(s, face('surprised', 'giggle', gg)); s.squash += 0.035 * gg * sin(t * TAU * 6 + n * 2) * (1 - smooth(4.15, 4.25, t)); s.roll += 0.035 * gg * sin(t * TAU * 3 + n * 1.3) * (1 - smooth(4.15, 4.25, t));
      const end = pol(S.az, S.r), W = [home, mix3(home, end, 0.36), mix3(home, end, 0.7), end], T0 = 4.27 + 0.03 * n, D = (S.L - T0) / 3; for (let j = 0; j < 3; j++) { const b = T0 + j * D, v = clamp((t - b) / (D * 0.86)); if (t >= b) { s.p = mix3(W[j], W[j + 1], v); s.p[1] = 4 * 0.42 * v * (1 - v); } s.squash += hopS(t, b, D * 0.86, 0.06); s.air = max(s.air, inAir(t, b, D * 0.86)); } s.yaw = mixA(0, S.az, smooth(4.3, S.L, t)); const g = smooth(4.2, 4.35, t); s.armL += 100 * g; s.armR += 100 * g; return s; }
    if (t < q.birth) return s; const P = q.P, t0 = P[0].t0; s.on = clamp((t - q.birth) / 0.16); const v = [P[0].b[0] - P[0].a[0], 0, P[0].b[2] - P[0].a[2]]; s.yaw = atan2(v[0], v[2]);
    if (t < t0) { s.p = [...doorP(q.door, t)]; s.p[1] -= (DOORS[q.door].kind === 'rail' ? 0.30 : 0.40) * (1 - smooth(q.birth, t0 - 0.05, t)) ** 1.5; s.squash += coil(t0 - t); s.armL = s.armR = 60; return s; }
    s.p = pathAt(P, t); let n = 0; while (n < P.length - 1 && t >= P[n + 1].t0) n++; const seg = P[n], T = seg.t1 - seg.t0, u = (t - seg.t0) / T, nx = P[n + 1], hd = (c) => atan2(c.b[0] - c.a[0], c.b[2] - c.a[2]); s.yaw = n ? mixA(hd(P[n - 1]), hd(seg), smooth(seg.t0 - 0.02, seg.t0 + 0.12, t)) : hd(seg);
    if (u <= 1) { s.squash = hopS(t, seg.t0, T, 0.13); s.air = sin(PI * clamp(u)); s.pitch = 0.30 * (0.45 - u) * sin(PI * clamp(u)); s.armL = s.armR = 40 + 85 * sin(PI * clamp(u)); if (!nx) s.yaw = mixA(s.yaw, S.az, smooth(0.25, 1, u)); }
    else { const w = t - seg.t1, left = nx.t0 - t; s.squash += max(land(w, 0.13), coil(left, 0.12)); s.armL = s.armR = 30; if (nx.t0 - seg.t1 > 0.4) { const c = 0.30 + 0.06 * ph, m = floor((nx.t0 - seg.t1 - 0.22) / c), x = (w - 0.12) / c; if (x > 0 && x < m) { s.p[1] += 0.8 * (x % 1) * (1 - x % 1); s.squash -= 0.02; } s.yaw = mixA(s.yaw, atan2(-s.p[0], -s.p[2]), smooth(0.1, 0.3, w)); s.armL = s.armR = 60 + 40 * sin(t * 14 + i); } }
    return s;
  }
  if (t < q.melt.t0) {                                                            // part of the tower
    s.on = 1; s.p = slotPos(i, t); s.yaw = S.az + towerYaw(t, S.k); s.squash = land(t - S.L, 0.13); const up = smooth(S.L + 0.1, S.L + 0.25, t); s.armL = s.armR = lerp(60, 98, up);
    if (t < S4) { const h = heroPos(t), k = (t - CLIMB.t0) / CLIMB.step, d = dist([h[0], 0, h[2]], [s.p[0], 0, s.p[2]]), n = smooth(2.4, 0.9, d) * smooth(2.2, 0.8, abs(S.k - k)); s.armL = lerp(s.armL, 150, n); s.armR = lerp(s.armR, 150, n); const g = glance(s.p, s.yaw, h), w = smooth(5, 2, dist(h, s.p)); s.look = [g[0] * w, g[1] * w + 0.35 * (1 - w)]; Object.assign(s, face(s.face, 'effort', 0.6 * smooth(7.2, 8.6, t) * (S.k < 6 ? 1 : 0.4))); }
    else { const T = lead(t, S.k), e = effortAt(T), a = B.nothing + 0.02 + 0.10 * ph, n = smooth(a, a + 0.10, t) * (1 - smooth(B.bing + 0.15, B.bing + 0.25, t)), side = S.side ? 1 - smooth(B.meltStart - 0.2, B.meltStart, t) : 0;
      s.yaw += side * 1.5 * (1 - 0.35 * n); s.look = [(0.7 * (1 - side) * (0.4 + 0.6 * e) + 0.4 * (hsh(i, 8) - 0.5)) * (1 - n), max(n, 0.15 * (1 - e))]; s.pitch = -0.07 * n + side * 0.17 * e; s.roll = (1 - side) * -0.15 * e + 0.04 * e * sin(t * 40 + S.j * PI) * (S.k === 0 ? 1 : 0.3); s.squash += 0.035 * e; { let tr = 0; HEAVES.forEach((h) => { tr = max(tr, bump(h - 0.30, h - 0.14, h - 0.02, h + 0.05, T)); }); s.roll += 0.026 * tr * sin(t * TAU * 8.5 + i * 2.4); s.squash += 0.05 * tr + 0.012 * tr * sin(t * TAU * 7 + i); } s.blink *= 1 - max(n, e); if (side) { s.armFL = s.armFR = 82 * side; s.armL = s.armR = lerp(98, 6, side); s.reachL = s.reachR = 0.16 + 0.20 * e; } if (S.k === 0) { s.walk = towerYaw(t, 0) * S.r; s.stride = side; }
      const st = pick(WORK, i, 9); Object.assign(s, t < B.nothing ? face('determined', st, max(0.35, e)) : t < B.bing + 0.1 ? face(st, 'curious', smooth(a, a + 0.1, t)) : t < B.bing + 0.42 + 0.3 * ph ? face('curious', 'awe', smooth(B.bing + 0.10 + 0.08 * ph, B.bing + 0.18 + 0.08 * ph, t)) : face('awe', pick(CHEER, i, 12), smooth(B.bing + 0.42 + 0.3 * ph, B.bing + 0.52 + 0.3 * ph, t))); }
    return s;
  }
  if (t < S6) {                                                                   // down and dance
    const m = q.melt, u = clamp((t - m.t0) / (m.t1 - m.t0)), c = q.c5; s.on = 1; s.p = fallAt(m, t); s.squash = hopS(t, m.t0, m.t1 - m.t0); s.air = u < 1 ? sin(PI * u) ** 0.5 : 0; s.yaw = mixA(S.az + TURN, atan2(-c.x * 0.2, 3), smooth(0.3, 1, u)); s.armL = s.armR = 130 + 20 * sin(t * 20 + i); s.pitch = -0.10 * sin(PI * u); Object.assign(s, face(pick(CHEER, i, 12))); if (t > m.t1 + 0.12) cheer(c, smooth(m.t1 + 0.12, m.t1 + 0.2, t)); return s;
  }
  if (i === HELPERS - 1) {                                                        // he stayed upstairs
    if (t < UP - 0.05 || t > 19.4) return s; const w = twist(t), sh = bump(B.helperShrug - 0.02, B.helperShrug + 0.05, B.helperShrug + 0.15, B.helperShrug + 0.22, t), free = smooth(B.dark - 0.03, B.dark + 0.03, t), fell = smooth(B.dark + 0.08, B.dark + 0.18, t), a = t - B.dark;
    const az = HANG.az - w * (TAU + YAW5), into = az + PI, spin = smooth(B.unscrew, B.unscrew + 0.12, t) * (1 - smooth(B.dark - 0.06, B.dark + 0.06, t));
    // he faces us all the way: idle and slow, then he slides round the glass with his legs flying outward, and a big slow swing on one arm when the bulb is gone
    const out = 0.13 + 0.10 * sin((t - UP) * 9.5) * (1 - spin) * (1 - free) + 0.30 * spin + free * (0.42 * exp(-a * 1.6) * cos(a * 10) - 0.05), side = 0.09 * sin((t - UP) * 6.7 + 1) * (1 - spin), front = max(0, cos(az)) * spin, top = HANG.y + HANG.grip + 0.04 * sh - 0.10 * free - 0.22 * front;
    s.on = 1 - clamp((t - 18.98) / 0.36); s.puff = 1; s.air = 1; s.yaw = -0.03 - 0.45 * smooth(B.dark - 0.03, B.dark + 0.16, t); { const b = az - s.yaw; s.pitch = -out * cos(b) - 0.55; s.roll = side + out * sin(b); }
    { const r = 0.90 - 0.12 * abs(cos(az)) * spin - 0.06 * free, u = [-sin(s.roll) * cos(s.pitch), cos(s.roll) * cos(s.pitch), sin(s.pitch)], c = cos(s.yaw), n = sin(s.yaw), g = pol(az, r, top); s.p = [g[0] - HANG.grip * (c * u[0] + n * u[2]), g[1] - HANG.grip * u[1], g[2] - HANG.grip * (c * u[2] - n * u[0])]; }
    // his nubs change sides of the glass behind the lamp and again on the far left, so that the arms never cross his face
    const wv = smooth(-60 * RAD, -120 * RAD, az), wb = smooth(-190 * RAD, -240 * RAD, az), flip = 1 - 2 * wv + 2 * wb, gy = SEAT + GLASS + 0.03 - 0.17 * w, on = (d) => pol(az - d * 84 * RAD, 0.37, gy), rim = pol(az, 0.27, SOCKET.y + 0.03); s.handL = [...mix3(on(flip), rim, free), 1]; s.handR = [...on(-flip), smooth(18.29, 18.40, t) * (1 - free)];      // one arm is enough for a shrug, both for the turning
     s.armR = lerp(-25, 70, sh);
    s.squash = -0.05 + 0.05 * sh; const d = smooth(18.0, 18.08, t); s.look = [lerp(lerp(-0.2, 0, d), -0.6, fell), lerp(lerp(0.2, 0.9, d) * (1 - spin), -1, fell)]; s.blink = blinkAt(t, 18.30, 18.97); Object.assign(s, t < 18.32 ? face('curious', 'shrug', smooth(18.02, 18.1, t)) : t < 18.55 ? face('shrug', 'strain_a', smooth(18.32, 18.38, t)) : t < B.dark ? face('strain_a', 'dizzy', smooth(18.58, 18.68, t)) : face('dizzy', 'guilty_side', smooth(18.86, 18.94, t))); return s;
  }
  // cheer, freeze, look, read, gone
  const c = q.c6, D = B.ding, up = (c.y || 0) + c.l * H * 0.985; s.on = 1; s.p = [c.x, up, c.z]; s.roll = c.tilt; const y00 = atan2(-c.x * 0.35, 4 - c.z * 0.2) + c.yaw; if (t < D + 0.06) cheer(c, 1 - smooth(D - 0.04, D + 0.04, t)); const f = smooth(D - 0.04, D + 0.04, t), dn = smooth(D + 0.04, D + 0.3 + 0.2 * ph, t); s.armL = lerp(lerp(s.armL, 100, f), -5, dn); s.armR = lerp(lerp(s.armR, 100, f), -5, dn);
  const d0 = 0.05 * hsh(i, 31), eye = smooth(D + 0.02 + d0, D + 0.07 + d0, t), tg = mix3(mix3(REG, paperAt(t), smooth(D + 0.22, D + 0.45, t)), BILL, smooth(B.receiptAtFeet - 0.1, B.receiptAtFeet + 0.1, t)), LT = B.receiptAtFeet + 0.02; let y0 = y00;
  if (q.lean) { const l = q.lean, a = LT + 0.04 * (l.n % 4) + (l.p[1] ? 0.25 : 0), v = clamp((t - a) / 0.26), at = mix3([c.x, 0, c.z], l.p, v); at[1] = l.p[1] * v + 4 * (l.p[1] ? 0.42 : 0.22) * v * (1 - v); s.p = at; s.squash += hopS(t, a, 0.26, 0.06); s.air = inAir(t, a, 0.26); y0 = lerp(y0, l.yaw, v); s.pitch = 0.16 * smooth(a + 0.2, a + 0.42, t); s.roll = lerp(c.tilt, -0.10 * Math.sign(l.p[0]) * (l.n < 2 ? -1 : 0.6), v); }
  s.yaw = y0 + clamp(wrap(atan2(tg[0] - s.p[0], tg[2] - s.p[2]) - y0), -1.4, 1.4) * 0.66 * smooth(D + 0.06 + d0, D + 0.20 + d0, t); const g = glance(s.p, s.yaw, tg); s.look = [g[0] * eye, lerp(0.1, g[1], eye)]; s.pitch += 0.09 * smooth(B.receiptAtFeet, B.receiptAtFeet + 0.3, t);
  const RD = q.lean ? ['horror1', 'shocked', 'horror1', 'surprised'][q.lean.n % 4] : pick(READ, i, 34), OT = q.lean ? ['guilty_side', 'whistle', 'guilty_side', 'guilty_side'][q.lean.n % 4] : pick(OUT, i, 35);
  const gp = q.lean && q.lean.n < 3 ? q.pof - 0.09 : B.gulp + 0.05 + 0.10 * hsh(i, 32), aw = smooth(gp + 0.08, gp + 0.14, t); s.gulp = clamp((t - gp) / 0.24); s.look = [lerp(s.look[0], pick([-0.9, 0.9], i, 33), aw), lerp(s.look[1], 0.35, aw)];
  Object.assign(s, t < D + 0.05 ? face(pick(CHEER, i, 12), 'surprised', f) : t < 15.35 ? face('surprised', 'curious', smooth(D + 0.3, D + 0.6, t)) : t < gp ? face('curious', RD, smooth(15.5, 15.6, t)) : face(RD, OT, smooth(gp, gp + 0.06, t)));   // short: a half-changed mouth is no mouth
  if (q.lean && q.lean.n === 6) { const k = smooth(16.82, 16.90, t), w = 0.36 * smooth(16.88, 17.06, t) + 0.42 * smooth(17.19, 17.44, t), go = bump(16.86, 16.92, 17.02, 17.08, t) + bump(17.18, 17.24, 17.40, 17.46, t); s.yaw = mixA(s.yaw, -PI / 2 + 0.25, smooth(16.80, 16.90, t)); s.p = [s.p[0] - w * 0.97, s.p[1] + 0.045 * go * abs(sin(w * 15)), s.p[2] + w * 0.25]; s.walk = w; s.stride = 1; s.squash -= 0.13 * k; s.pitch = 0.10 * go; s.armL = s.armR = lerp(s.armL, 35, k); s.look = [lerp(0.2, 0.95, bump(17.05, 17.09, 17.17, 17.22, t)), 0]; Object.assign(s, face(RD, 'guilty_side', k)); }
  else if (q.lean) { const n = q.lean.n, a = q.pof - 0.16; if (n < 4) { const k = smooth(a - 0.05, a, t), h = glance(s.p, s.yaw, [0, 0.5, 0.3]); s.look = [lerp(s.look[0], h[0], k), lerp(s.look[1], h[1], k)]; } if (n === 3) { const sh = bump(q.pof - 0.24, q.pof - 0.18, q.pof - 0.13, q.pof - 0.08, t); s.armL += 75 * sh; s.armR += 75 * sh; } }
  if (q.lean && (q.lean.n < 2 || q.lean.n > 5)) s.feel = smooth(15.6, 15.9, t);
  const z = t - q.pof - (q.lean && q.lean.n < 3 ? 0.08 : 0); if (z > -0.14) { s.p[1] += 0.22 * bump(-0.12, -0.02, 0.1, 0.3, z); s.squash += 0.09 * bump(-0.14, -0.10, -0.09, -0.05, z) - 0.06 * smooth(-0.06, 0, z); s.on = 1 - clamp((z + 0.10) / 0.36); s.puff = q.lean ? 0.8 : 0.35; }
  return s;
}
export function states(t) { t = loopT(t); const h = heroAt(t), helpers = []; for (let i = 0; i < HELPERS; i++) helpers.push(helper(i, t)); if (t > 2.6 && t < 4.2) twins(t, h, helpers); return { hero: h, helpers }; }
// two halves of one body: until the neck snaps the new one is exactly as high, as flat and as straight as the one he comes from, and has his face
function twins(t, h, L) {
  const T = plan().twin, of = (n) => n < 0 ? h : L[T[n]]; TWIN.forEach(([r, pr], n) => { const k = splitK(t, SPLITS[r]); if (k <= 0 || k >= 1) return; const a = of(pr), b = of(n), own = smooth(0.86, 1, k); a.roll *= smooth(0.9, 1, k); a.pitch *= smooth(0.9, 1, k);
    for (const c of ['squash', 'roll', 'pitch', 'yaw', 'armL', 'armR', 'air']) b[c] = lerp(a[c], b[c], own); b.p[1] = lerp(a.p[1], b.p[1], own); if (k < 0.14) { b.face = a.face; b.mix = a.mix; b.k = a.k; b.look = [...a.look]; b.blink = a.blink; } });
}

// ---------------------------------------------------------------- the bulb: on his head, in the thread, in the socket, falling
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _o = new THREE.Vector3(), SEAT = SOCKET.y + 0.14, YAW5 = -100 * RAD + TURN, GLASS = -0.69;
export const headTop = (s) => _o.set(0, H * (1 - s.squash), 0).applyEuler(_e.set(s.pitch, s.yaw, s.roll, 'YZX')).add(_v.set(...s.p)).toArray();
const bulbOf = (t, s) => {
  const m = new THREE.Matrix4();
  if (t > SLIDE.t0 - 0.10 && t < B.catch) { const w = twist(t), f = clamp((t - B.bulbFalls) / (B.catch - B.bulbFalls)); let y = SEAT - 0.17 * w; if (f > 0) y = lerp(SEAT - 0.17, H + BULB.len, f * f * 0.92 + f * 0.08); return m.makeRotationFromEuler(_e.set(0.05 * sin(f * PI), YAW5 - w * (TAU + YAW5), 0.09 * sin(f * TAU), 'XYZ')).setPosition(0, y, 0); }
  const h = headTop(s); let tx = 0, tz = 0, lift = 0;                             // tx, tz = how far it leans
  if (t >= B.catch) { const a = t - B.catch, k = 1 - smooth(19.62, 19.97, t); tz = 0.20 * sin(a * 17) * exp(-a * 3.2) * k; tx = 0.09 * sin(a * 13) * exp(-a * 3) * k; lift = 0.10 * max(0, sin(clamp((a - 0.05) / 0.16) * PI)); }
  else if (t < B.idea) HOPS.forEach(([a, d], i) => { const u = (t - a) / d, b = t - a - d; if (u > 0.5 && u < 1) lift += 0.07 * sin((u - 0.5) * TAU) * (i + 1) / 2; if (b > 0) { tz += (0.05 + 0.03 * i) * sin(b * 16) * exp(-b * 5); tx += 0.03 * sin(b * 19) * exp(-b * 5); } });
  else if (t < S3) { const k = smooth(4.2, 4.4, t); tx = -0.05 * k; tz = 0.07 * k * sin(t * TAU / 0.5); [B.idea + 0.2, ...SPLITS].forEach(a => { const b = t - a; if (b > 0) tz += 0.05 * sin(b * 18) * exp(-b * 6); }); }
  else if (t < S4) { const k = smooth(5.2, 5.6, t) * (1 - smooth(B.topArrive - 0.3, B.topArrive + 0.1, t)); tz = -0.075 * k * sin(t * PI / CLIMB.step - 0.7); tx = 0.04 * k * sin(t * 9.1); }
  tz += 0.13 * bump(2.06, 2.24, B.idea, B.idea + 0.13, t);                       // sulking: it sits a little crooked
  if (t >= S4 && t < SLIDE.t0) return m.makeRotationY(s.yaw).setPosition(0, min(s.p[1] + H * (1 - s.squash) + BULB.len, SEAT), 0);
  const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler(s.pitch * 0.25 + tx, s.yaw, s.roll * 0.4 + tz, 'YXZ')); _o.set(0, BULB.len, 0).applyQuaternion(sq); return m.makeRotationFromQuaternion(sq).setPosition(h[0] + _o.x, h[1] + _o.y + lift - 0.01, h[2] + _o.z);
};
export const bulbAt = (t) => { t = loopT(t); return bulbOf(t, hero(t)); };
// the hero with his nubs on the glass
export const heroAt = (t) => { t = loopT(t); const s = hero(t); if (s.hold > 0.001) { const m = bulbOf(t, s); [['handL', -1], ['handR', 1]].forEach(([k, d]) => { _o.set(d * cos(s.yaw), 0, -d * sin(s.yaw)); const c = _v.set(0, GLASS - 0.10, 0).applyMatrix4(m); s[k] = [c.x + _o.x * 0.37, c.y, c.z + _o.z * 0.37, s.hold]; }); } delete s.hold; return s; };

// ---------------------------------------------------------------- for the sound: when things happen that have no beat of their own
export const ACT_CUES = () => { const Q = plan().Q; return { ideaLand: 2.93, walk: MARCH.map(([a, d]) => a + d), climb: Array.from({ length: 16 }, (_, k) => arrive(k)), slide: [SLIDE.t0, SLIDE.t1], lean: Q.filter(q => q.lean).map(q => B.receiptAtFeet + 0.02 + 0.04 * (q.lean.n % 4) + (q.lean.p[1] ? 0.25 : 0) + 0.26).sort((a, b) => a - b), pofs: Q.map(q => q.pof).filter(Boolean).sort((a, b) => a - b), lastPof: 19.06, heaves: HEAVES.map(h => h + 0.03 - LAG * 16), twists: TW.map(d => B.unscrew + d) }; };
