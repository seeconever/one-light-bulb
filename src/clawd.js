// CLAWD, the felt toy, and everybody he delegates to: one hero + 272 helpers, all the same toy, drawn from one table of numbers.
//   const clawds = await createClawds({ THREE, renderer });  scene.add(clawds.group);  clawds.update(states, t, camera);   // once per exposure, pure function of its arguments
//   states = { hero, helpers: [...] } or a plain array of states (up to 300). Leave clawds.group at the origin.
//
// ONE STATE. Only p is required.
//   on      0..1   1 = here, 0 = not here. In between is the 'pof': from 1 down to .62 he holds his breath, .62-.25 he collapses into a tuft of wool, the rest is wool in the air.
//                  Move it LINEARLY, 0.35-0.5 s for a pof, 0.25-0.35 s for popping into being. puff: 0..1 = how much wool flies (default 1), 0 = none, a plain quiet scale-in.
//                  Very fast vanishings (under 0.2 s): set clawds.pofs = [{ t, p, r? }] once instead. The wool then flies from p for 0.5 s after t, whatever `on` does, and `on` itself is a plain scale.
//   p       [x, y, z] the ground under his feet, world units      yaw, pitch, roll  radians, order Y Z X (pitch + = bows forward, roll + = counter-clockwise from the front)
//   squash  + flat and wide, - tall and thin, volume is kept; legs and arms keep their thickness
//   armL, armR  degrees: 0 straight out, 90 up, 90..150 longer and over the head (140 = nubs on a bulb that stands there), negative down. L = left in the picture when he faces us (x < 0). armFL, armFR degrees forward (+ = toward his face side).
//   reachL, reachR  0..1 longer arm (slides out of the body, about +.45)       handL, handR  [x, y, z, k = 1] WORLD point the tip of the arm touches; k blends from the angle pose. Up to .85 from the shoulder.
//   hero    true = the purest and lightest wool, no marks (states.hero has it by itself). Everybody else gets a shade of his own, one in eight a patch, a darker nub or a loose thread.
//   look    [x, y] -1..1    blink 0..1
//   face    emotion name    mix: a second emotion, k: 0..1 how far toward it. Also understood: mix: [name, k], or face: [a, b] with a number in mix.
//           neutral effort idea happy cheering strain gritted shocked guilty innocent nervous gulp shrug, and the rest of assets/clawd/emotions. emotionPose(name) gives matching arms and squash.
//           Eyes or mouths of another kind change while they are shut, so any pair can be mixed.
//           New, for close-ups: hopeful_big pout eureka proud deadpan doubt overjoyed counting horror1 horror2 horror3 soul_out suspicious whistle. For the crowd: strain_a strain_b strain_c giggle awe guilty_side.
//           One mouth shuts to a line before another kind opens, eyes of another kind change while they are shut: give a change at least 0.12 s. horror1 > horror2 > horror3 bend into each other.
//   ALIVE by itself, from t and seed: small darts of the eyes on top of `look`, blinks (only when `blink` is not given), trembling, moving lips and glints, highlights that lean toward the lamps. live: 0..1 (default 1) turns it down.
//           A feeling also moves the body without changing its height: he sinks into his seat when sad, gets broad on top when surprised, puffs his cheeks, trembles in effort, wool on end and pale in horror (src/clawd/living.js, BODY).
//           feel: 0..1 (default 0) adds the real squash or stretch of the feeling, only for toys that carry nobody. hair, pale, cheeks, tremble: 0..1 instead of what the feeling says.
//   gulp    0..1   a lump goes down from the mouth to the belly
//   walk    distance walked so far, units: the feet step in pairs and stay on the ground while he moves by exactly that distance along his own +z.  stride: 0..1 (default 1), 0 = standing.
//   air     0..1   the feet dangle (hops, falling, hanging from the bulb)
//   split   0..1   one toy squeezes into two. Both twins get the same split, yaw and squash, and p = middle -/+ dir * SPLIT_GAP * split, so at 0 they are one toy and at 1 two free ones standing side by side.
//   splitDir       where the twin is: +1 / -1 = my own +x / -x side, or a world direction [x, y, z]. splitPair(state, s) returns both states ready made. 0 and 1 look like an ordinary toy, the field can come and go there.
//                  woolOf: for the new twin, whose wool he comes from (-1 = hero, n = helpers[n]): his shade starts as that one and becomes his own, so no seam of colour shows in the first frames.
//                  Turn the second twin on (on: 1, puff: 0) in the first moment s > 0. The neck snaps at s = .86. Best over 0.3 s, a little faster at the end.
//   seed    number that fixes his wool and shade (default: index)
// EXPOSURES. Set clawds.exposure = 0, 1, 2... (index inside the frame) before update(): the wool clouds and the soft borders between levels of detail then average without grain.
// LIGHT. All lights, shadows and the environment of the scene work. For hundreds of small lamps: clawds.lamps = [{ p: [x, y, z], color: [r, g, b], power, k?: (t) => 0..1 }], strength follows lampOn() by itself;
//   every toy gets their sum with its direction, for free. clawds.uniforms.uShine = brightness of the eye highlights, uFuzz = length of the wool.
//   uWool = (how much of the colour of the light the wool takes, light that is always there, where bright light starts to be held back, how strongly it still grows above that): the wool stays terracotta under every lamp, the colours live in the fuzz and the rims.
import * as T3 from 'three';
import { CLAWD_H, clamp, lerp, smooth, hsh, lampOn } from './timeline.js';
import { ARM, CAP, skinGeometry, fibreGeometry, fluffGeometry } from './clawd/geometry.js';
import { makeFelt } from './clawd/felt.js';
import { TX } from './clawd/rig.glsl.js';
import { woolMaterial, casterMaterials, fluffMaterial } from './clawd/wool.js';
import { loadFaces } from './clawd/faces.js';
import { bodyOf, blinkOf, dart, shiver } from './clawd/living.js';

export const SPLIT_GAP = 0.55, MAX = 300; const WIDE = 600, POF = 0.5;          // rows of the table: toys, then free puffs of wool
const SHADE = [[1.00, 1.00, 1.00], [0.70, 0.62, 0.52], [0.94, 1.12, 1.22], [0.72, 0.60, 0.59], [0.86, 0.80, 0.68], [0.88, 0.78, 0.78], [0.90, 0.99, 0.90]], r01 = (s) => hsh(s, 18);      // factors on D97757: rust, peach, brick, copper, rose, sand
const DEG = Math.PI / 180, SNAP = 0.86, PX = [400, 210, 105, 48];                  // body width in pixels of a 1080p frame where the next level begins
const LEVELS = [
  { skin: { step: 0.026, round: 8, around: 26, shaft: 12, cap: 5 }, shells: 22, fibres: 34000, seg: 6, wide: 0.0009, long: 2.5 },
  { skin: { step: 0.050, round: 5, around: 16, shaft: 7, cap: 3 }, shells: 11, fibres: 18000, seg: 4, wide: 0.0011, long: 2.2 },
  { skin: { step: 0.095, round: 4, around: 12, shaft: 5, cap: 2 }, shells: 7, fibres: 5000, seg: 3, wide: 0.0016, long: 1.6 },
  { skin: { step: 0.17, round: 3, around: 8, shaft: 4, cap: 1 }, shells: 5, fibres: 2200, seg: 2, wide: 0.0024, long: 1.4 },
  { skin: { step: 0.23, round: 2, around: 7, shaft: 3, cap: 1 }, shells: 3, fibres: 0 },
];
export function splitPair(st, s, dir = 1) { const c = Math.cos(st.yaw || 0), n = -Math.sin(st.yaw || 0), o = SPLIT_GAP * clamp(s) * dir; return [-1, 1].map(k => ({ ...st, p: [st.p[0] + c * o * k, st.p[1], st.p[2] + n * o * k], split: s, splitDir: -k * dir })); }

export async function createClawds({ THREE = T3, renderer, url = new URL('../assets/clawd/', import.meta.url).href } = {}) {
  const group = new THREE.Group(); group.name = 'clawds';
  const data = new Float32Array(WIDE * TX * 4), tToy = new THREE.DataTexture(data, TX, WIDE, THREE.RGBAFormat, THREE.FloatType), ROWS = LEVELS.length * 3 + 2, ALL = LEVELS.length, PUFF = ALL + 1, HAIR = ALL + 2, list = new Float32Array(WIDE * ROWS), tList = new THREE.DataTexture(list, WIDE, ROWS, THREE.RedFormat, THREE.FloatType);
  const [tFeltA, tFeltB] = makeFelt(2048), C = (h, k = 1) => ({ value: new THREE.Color(h).multiplyScalar(k) }), lin = THREE.ColorManagement.enabled;
  const U = { tToy: { value: tToy }, tList: { value: tList }, tFeltA: { value: tFeltA }, tFeltB: { value: tFeltB }, uCol: C(0xE58A6B), uDark: C(0xC4674B), uPale: C(0xF8C0A5), uWool: { value: new THREE.Vector4(0.28, 0.062, 1.90, 0.40) }, uFuzz: { value: 0.021 }, uShine: { value: 1 }, uSeed: { value: 0 }, uPx: { value: new THREE.Vector2(0.001, 0) } };
  if (!lin) for (const k of ['uCol', 'uDark', 'uPale']) U[k].value.convertSRGBToLinear();
  const mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.receiveShadow = true; group.add(o); return o; };
  const levels = LEVELS.map((L, i) => {
    const g = skinGeometry(L.skin), gs = g.clone(), u = { ...U, uLod: { value: i }, uShells: { value: L.shells }, uHair: { value: new THREE.Vector3(1, L.wide || 0, L.long || 1) } };
    return { L, u, core: mesh(g, woolMaterial(u), -3), shell: mesh(gs, woolMaterial(u, { SHELL: 1 }), -1), hair: L.fibres ? fibreGeometry(L.fibres, L.seg, 11 + i).map((g, side) => mesh(g, woolMaterial({ ...u, uLod: { value: HAIR + i * 2 + side } }, { FIBRE: 1 }), 0)) : [], n: 0 };
  });
  const cu = { ...U, uLod: { value: ALL }, uShells: { value: 1 } }, cm = casterMaterials(cu), caster = mesh(skinGeometry(LEVELS[2].skin), cm.hidden, -4); caster.castShadow = true; caster.receiveShadow = false; caster.customDepthMaterial = cm.depth; caster.customDistanceMaterial = cm.distance;
  const fluff = mesh(fluffGeometry(), fluffMaterial({ ...U, uLod: { value: PUFF }, uShells: { value: 1 } }), 2);
  const faces = await loadFaces(url, { ...U, uLod: { value: 0 }, uShells: { value: 1 } }); group.add(faces.group);

  // ---- one state -> one row of the table
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3(), S = new THREE.Vector3(), info = Array.from({ length: WIDE }, () => ({ x: 0, y: 0, z: 0, k: 0, puff: 0 }));
  const arm = (o, side, st, sx, sy, inv, tuck) => {                      // tip of the arm and the bend that leads there; o = texel offset
    const L = side < 0, up = (L ? st.armL : st.armR) ?? 0, fw = ((L ? st.armFL : st.armFR) ?? 0) * DEG, reach = clamp((L ? st.reachL : st.reachR) ?? 0, 0, 1.4), a = up * DEG, rise = Math.max(0, Math.sin(a)), px = side * 0.46 * sx, py = 0.5 * sy;
    let len = 0.195 + 0.13 * rise * rise + 0.45 * reach; const cx = Math.cos(a) * Math.cos(fw);
    let x = px + side * (cx * len + 0.10 * rise * rise), y = py + Math.sin(a) * len, z = Math.cos(a) * Math.sin(fw) * len + (fw ? 0.10 * Math.sin(fw) : 0);
    if (up > 90) { const w = Math.min(1.25, (up - 90) / 60), e = w * (2 - w) * 0.35 + w * 0.65; x = side * lerp(0.56, 0.335, w) * sx; y = lerp(0.825, 1.17, e) * sy; z = 0.02 * w; }
    const h = L ? st.handL : st.handR; if (h) { const k = h[3] ?? 1; V.set(h[0], h[1], h[2]).applyMatrix4(inv); let dx = V.x - px, dy = V.y - py, dz = V.z; const d = Math.hypot(dx, dy, dz), m = Math.min(1, 0.85 / (d || 1)); x = lerp(x, px + dx * m, k); y = lerp(y, py + dy * m, k); z = lerp(z, dz * m, k); }
    x = lerp(x, side * 0.36 * sx, tuck); y = lerp(y, py, tuck); z *= 1 - tuck;
    const p0x = side * 0.43 * sx, mx = (p0x + x) / 2, my = (py + y) / 2, mz = z / 2, L0 = Math.hypot(x - p0x, y - py, z), far = smooth(0.26, 0.46, L0) * (1 - tuck);       // a long arm goes around the body, not through it
    const inside = smooth(-0.02, 0.10, 0.5 * sx + 0.10 - Math.abs(mx) - Math.max(0, Math.abs(mz) - 0.2)), bx = mx + side * far * inside * 2 * Math.max(0, 0.5 * sx + 0.07 - Math.abs(mx)), by = my + far * inside * 0.04;
    let ex = x - bx, ey = y - by, ez = z - mz; const el = Math.hypot(ex, ey, ez) || 1, cap = Math.min(CAP(ARM), el * 0.9); data[o] = bx; data[o + 1] = by; data[o + 2] = mz; data[o + 4] = x - ex / el * cap; data[o + 5] = y - ey / el * cap; data[o + 6] = z - ez / el * cap;
  };
  // his own wool: a shade, and for one in eight a mark
  function shade(seed, hero) { if (hero) return { c: [1.12, 1.13, 1.14], mark: 0, thread: false }; const c = SHADE[1 + Math.floor(hsh(seed, 13) * (SHADE.length - 1))], q = 0.35 + 0.65 * hsh(seed, 14), l = 0.84 + 0.12 * hsh(seed, 2), m = hsh(seed, 15) * 8, r = hsh(seed, 16);
    return { c: c.map(v => lerp(1, v, q) * l), mark: m >= 1 ? 0 : r < 0.45 ? 1 + Math.floor(r / 0.45 * 3.999) : r < 0.72 ? 8 + Math.floor((r - 0.45) / 0.27 * 3.999) : 0, thread: m < 1 && r >= 0.72 }; }
  function row(i, st, hero, t) {
    let a = st.face || 'neutral', b = st.mix, q = st.k ?? st.mixK; if (Array.isArray(a)) { q = typeof b === 'number' ? b : q ?? 0; [a, b] = a; } else if (Array.isArray(b)) [b, q] = b; else if (typeof b === 'number') { q = b; b = st.face2; } if (typeof b === 'string' && q === undefined) q = 1; q = typeof b === 'string' ? clamp(q || 0) : 0;
    const FA = bodyOf(a), FB = q > 0 ? bodyOf(b) : FA, feel = (n) => lerp(FA[n], FB[n], q), lively = st.live ?? 1;
    const puffy = st.puff ?? (api.pofs ? 0 : 1); const o = i * TX * 4, I = info[i], on = clamp(st.on ?? 1), vis = on > 0.001, seed = st.seed ?? i, sq = clamp((st.squash ?? 0) + (st.feel || 0) * feel('squash'), -0.45, 0.9); let sy = 1 - sq, sx = 1 / Math.sqrt(sy);
    let k = 1; if (on < 1) { const a = clamp((on - 0.22) / 0.40), hold = clamp((1 - on) / 0.38); k = on > 0.62 ? 1 + 0.07 * Math.sin(Math.PI * hold) : a * a * (2.2 - 1.2 * a); const b = on > 0.62 ? 0.10 * Math.sin(Math.PI * hold) : -0.16 * Math.sin(Math.PI * a); sy *= 1 + b; sx /= Math.sqrt(1 + b); if (puffy < 0.02) k = on < 0.8 ? 1.06 * smooth(0, 0.8, on) : 1 + 0.06 * (1 - smooth(0.8, 1, on)); }
    I.hero = hero; I.k = vis ? k : 0; I.puff = vis && on < 0.70 ? clamp((0.70 - on) / 0.70) * (puffy > 0.02 ? 1 : 0) : 0; I.wool = clamp(puffy); I.x = st.p[0]; I.y = st.p[1]; I.z = st.p[2];
    const kk = Math.max(k, 1e-4); const shake = feel('tremble') * lively * (st.tremble ?? 1); E.set(st.pitch || 0, (st.yaw || 0) + 0.010 * shake * shiver(t + 0.31, seed), (st.roll || 0) + 0.007 * shake * shiver(t, seed), 'YZX'); Q.setFromEuler(E); M.compose(W.set(st.p[0], st.p[1] + (on < 0.62 ? 0.30 * (1 - Math.min(1, k)) : 0), st.p[2]), Q, S.setScalar(kk)); const m = M.elements;
    data[o] = m[0]; data[o + 1] = m[4]; data[o + 2] = m[8]; data[o + 3] = m[12]; data[o + 4] = m[1]; data[o + 5] = m[5]; data[o + 6] = m[9]; data[o + 7] = m[13]; data[o + 8] = m[2]; data[o + 9] = m[6]; data[o + 10] = m[10]; data[o + 11] = m[14];
    // the split
    const s = st.split ?? 0, act = s > 0 && s < 1 && vis; let dx = 0, dz = 0, D = 9, pin = 0, stretch = 1, cut = 0, fx = { x: 0, w: 1 }, blink = Math.max(clamp(st.blink ?? 0), (st.blink === undefined && lively && feel('open') < 0.5) ? blinkOf(t, seed) : 0, on < 1 && puffy > 0.02 ? smooth(0.86, 0.68, on) : 0), tL = 0, tR = 0, hide = 0, lift = 0;
    if (act) {
      const d = st.splitDir ?? 1; if (Array.isArray(d)) { V.set(d[0], 0, d[2]).applyQuaternion(Q.clone().invert()); const l = Math.hypot(V.x, V.z) || 1; dx = V.x / l; dz = V.z / l; } else dx = d < 0 ? -1 : 1;
      D = SPLIT_GAP * s; const half = Math.abs(dx) * 0.5 * sx + Math.abs(dz) * 0.28 * sx; if (s < SNAP && D < half + 0.02) { cut = 1; pin = smooth(0.12, SNAP, s) ** 1.5; } else { const r = clamp((s - SNAP) / (1 - SNAP)); pin = Math.max(0, (1 - r) ** 2 * Math.cos(r * 5)); stretch = lerp(Math.min(1, (D - 0.004) / half), 1, r); }
      const swap = 0.14, w = clamp((0.5 + D) * 0.98, 0.5, 1); if (s > swap && Math.abs(dx) > 0.5) { fx = { x: Math.sign(dx) * (D - 0.5) / 2 * (1 - smooth(0.80, 1, s)), w: lerp(w, 1, smooth(0.80, 1, s)) }; } blink = Math.max(blink, 1 - smooth(0.03, 0.10, Math.abs(s - swap)) , 0.55 * smooth(0.6, 0.84, s) * (1 - smooth(0.86, 0.93, s)));
      const t = 1 - smooth(SNAP, 0.99, s); if (dx > 0.5) tR = t; if (dx < -0.5) tL = t; hide = s < SNAP ? 1 : 0; lift = t;       // the limbs on his twin's side grow after the neck has snapped
    }
    const inv = M.clone().invert(); arm(o + 12, -1, st, sx, sy, inv, tL); arm(o + 20, 1, st, sx, sy, inv, tR);
    // feet: diagonal pairs, half a cycle on the ground moving back exactly as fast as he moves forward
    const air = clamp(st.air ?? 0), str = st.walk === undefined ? 0 : clamp(st.stride ?? 1), CY = 0.42; for (let f = 0; f < 4; f++) { const ph = ((((st.walk || 0) / CY + (f === 0 || f === 3 ? 0 : 0.5)) % 1) + 1) % 1; let fz = ph < 0.5 ? CY / 4 - ph * CY : -CY / 4 + smooth(0.5, 1, ph) * CY / 2, fy = ph < 0.5 ? 0 : 0.085 * Math.sin((ph - 0.5) * 2 * Math.PI); fz *= str; fy *= str; const c = hsh(seed, f + 3) - 0.5; fy += air * (-0.030 + 0.022 * c); fz += air * (0.03 * c + (f < 2 ? 0.012 : -0.02)); if (lift && (f % 2 ? 1 : -1) * dx + (f < 2 ? 1 : -1) * dz * 0.5 > 0.2) fy += 0.20 * lift; data[o + 28 + f * 2] = fy; data[o + 29 + f * 2] = fz; }
    data[o + 36] = sx; data[o + 37] = sy; data[o + 38] = hsh(seed, 1) * 7; const own = shade(seed, hero); if (act && st.woolOf !== undefined) { const from = st.woolOf < 0 ? shade(0, true) : shade(st.woolOf + 1, false), q = smooth(0.4, 1, s); for (let j = 0; j < 3; j++) own.c[j] = lerp(from.c[j], own.c[j], q); }
    for (let j = 0; j < 3; j++) data[o + 76 + j] = own.c[j]; data[o + 79] = act ? 0 : own.mark; I.thread = own.thread;
    const L = st.look || [0, 0], dd = dart(t, seed), dk = lively * (1 - feel('still')), F = faces.draw(i, a, b, q, [L[0] + dd[0] * dk, L[1] + dd[1] * dk], blink, fx, vis && k > 0.02 && I.seen, t, seed), g = st.gulp ? clamp(st.gulp) : 0;
    if (I.thread && I.seen && k > 0.3 && !act) faces.thread(i, (hsh(seed, 17) - 0.5) * 0.5, r01(seed) < 0.5 ? -1 : 1);
    data[o + 40] = F.eyes[0]; data[o + 41] = F.eyes[1]; data[o + 42] = F.eyes[2]; data[o + 43] = F.eyes[3]; data[o + 44] = F.r[0]; data[o + 45] = F.r[1]; data[o + 46] = F.mouth[0]; data[o + 47] = F.mouth[1];
    data[o + 48] = Math.max(F.blush, st.blush || 0); data[o + 49] = F.glass; data[o + 39] = F.wide; data[o + 50] = lerp(0.42, 0.20, g); data[o + 51] = Math.sin(Math.PI * g); data[o + 52] = D; data[o + 53] = pin; data[o + 54] = dx; data[o + 55] = dz; data[o + 56] = stretch; data[o + 57] = I.puff > 0 ? Math.min(I.puff, 0.999) + 2 * Math.round(20 * I.wool) : 0; data[o + 58] = hide; data[o + 59] = cut; data[o + 80] = Math.max(feel('cheeks') * (1 + 0.08 * shake * shiver(t, seed + 5)), st.cheeks || 0) * (act ? 0 : 1); data[o + 81] = st.hair ?? feel('hair'); data[o + 82] = st.pale ?? feel('pale'); data[o + 83] = act ? 0 : feel('pear');
  }
  // ---- light of the lamps and closeness of the neighbours
  function light(i, lamps) {
    const o = i * TX * 4 + 60, I = info[i], y = I.y + 0.5; let ox = 0, oy = 0, oz = 0, on = 0;
    for (let j = 0; j < count; j++) { if (j === i) continue; const J = info[j]; if (J.k < 0.3) continue; const dx = J.x - I.x, dy = J.y - I.y, dz = J.z - I.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 5.3 || d2 < 1e-4) continue; const d = Math.sqrt(d2), w = 1 - d / 2.3; ox += dx / d * w; oy += dy / d * w; oz += dz / d * w; on += w; }
    const nn = 1 / (1.6 + on * 0.55); ox *= nn; oy *= nn; oz *= nn; data[o + 12] = ox; data[o + 13] = oy; data[o + 14] = oz; data[o + 15] = Math.min(1, on / 4);
    for (let c = 0; c < 12; c++) data[o + c] = 0; for (let l = 0; l < lamps.length; l += 6) { const dx = lamps[l] - I.x, dy = lamps[l + 1] - y, dz = lamps[l + 2] - I.z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), X = dx / d, Y = dy / d, Z = dz / d, e = (1 - clamp((X * ox + Y * oy + Z * oz) * 1.1, 0, 0.8)) / (d2 + 0.35); for (let c = 0; c < 3; c++) { const v = lamps[l + 3 + c] * e; data[o + c] += v * 0.25; data[o + 3 + c] += v * 0.5 * X; data[o + 6 + c] += v * 0.5 * Y; data[o + 9 + c] += v * 0.5 * Z; } }
  }
  // who stands completely behind the others? Near toys cover the cells of a coarse screen, the answer is the part of a toy that is still free.
  // 0 = not drawn at all (it still throws its shadow), a small part = less wool
  const GX = 128, GY = 72, grid = new Uint8Array(GX * GY);
  function free(i, st, cx, cy, u, ax) {                                 // cx, cy = centre on the screen in cells, u = cells per unit
    const x0 = Math.max(0, Math.floor(cx - u * 0.92)), x1 = Math.min(GX - 1, Math.floor(cx + u * 0.92)), y0 = Math.max(0, Math.floor(cy - u * 0.72)), y1 = Math.min(GY - 1, Math.floor(cy + u * 0.92)); let n = 0, m = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { m++; if (!grid[y * GX + x]) n++; }
    const part = m ? n / m : 1; if (!part || info[i].k < 0.98 || (st.split > 0 && st.split < 1) || Math.abs(st.roll || 0) > 0.3 || Math.abs(st.pitch || 0) > 0.4) return part;
    const c = Math.min(1, Math.abs(info[i].fz)), hw = Math.max(0.24, 0.5 * c + 0.28 * Math.sqrt(1 - c * c) - 0.06) * u, hh = (0.37 * data[i * TX * 4 + 37] - 0.05) * u;
    for (let y = Math.max(0, Math.ceil(cy - hh)); y < Math.min(GY, Math.floor(cy + hh)); y++) for (let x = Math.max(0, Math.ceil(cx - hw)); x < Math.min(GX, Math.floor(cx + hw)); x++) grid[y * GX + x] = 1; return part;
  }
  let count = 0; const fr = new THREE.Frustum(), PM = new THREE.Matrix4(), sph = new THREE.Sphere(), api = {
    group, uniforms: U, lamps: [], emotions: Object.keys(faces.emotions), emotionPose: (n) => ({ ...(faces.emotions[n]?.pose || {}) }), levels, stats: [], forceLevel: null, pofs: null, exposure: null,
    update(states, t = 0, camera = null) {
      const S = Array.isArray(states) ? states : [states.hero, ...(states.helpers || [])].filter(Boolean); count = Math.min(S.length, MAX); const dice = api.exposure == null ? hsh(Math.round(t * 1e5) % 9973, 7) : (api.exposure * 0.6180339) % 1; U.uSeed.value = dice;
      let f = 2; if (camera) { camera.updateMatrixWorld(); PM.multiplyMatrices(camera.projectionMatrix, V && M.copy(camera.matrixWorld).invert()); fr.setFromProjectionMatrix(PM); f = camera.projectionMatrix.elements[5]; U.uPx.value.set(2 / (f * 1080), 0); }
      const eye = camera ? W.setFromMatrixPosition(camera.matrixWorld).clone() : W.set(0, 1, 9).clone(), rows = levels.map(() => []), puffs = [], seen = []; grid.fill(0); let all = 0; faces.begin();
      for (let i = 0; i < count; i++) {
        const st = S[i], I = info[i]; if ((st.on ?? 1) <= 0.001) { I.k = 0; I.puff = 0; continue; }
        sph.center.set(st.p[0], st.p[1] + 0.45, st.p[2]); sph.radius = 1.25; I.seen = !camera || fr.intersectsSphere(sph); row(i, st, st.hero ?? (i === 0 && !Array.isArray(states)), t); { const o = i * TX * 4, a = eye.x - st.p[0], b = eye.y - st.p[1] - 0.45, c = eye.z - st.p[2]; I.fz = (data[o + 2] * a + data[o + 6] * b + data[o + 10] * c) / (Math.hypot(a, b, c) * Math.max(I.k, 1e-3)); }      // which side he shows us
        I.d = Math.hypot(st.p[0] - eye.x, st.p[1] + 0.45 - eye.y, st.p[2] - eye.z); if (I.k > 0.02) list[ALL * WIDE + all++] = i; if (I.puff > 0 && I.seen) puffs.push(i);
        if (I.seen && I.k > 0.02) seen.push(i);
      }
      seen.sort((a, b) => info[a].d - info[b].d);
      for (const i of seen) {
        const I = info[i], st = S[i]; let part = 1; if (camera) { V.set(I.x, I.y + 0.52 * I.k, I.z).applyMatrix4(PM); part = free(i, st, (V.x * 0.5 + 0.5) * GX, (V.y * 0.5 + 0.5) * GY, camera.projectionMatrix.elements[0] / Math.max(0.2, I.d) * GX / 2); if (!part) continue; }
        const px = (I.hero ? 1.6 : lerp(0.45, 1, smooth(0.25, 0.65, part))) * f * 540 / Math.max(0.3, I.d - 0.3) * (1 + ((hsh(i, 21) + dice) % 1 - 0.5) * 0.30); let l = 0; while (l < PX.length && px < PX[l]) l++; rows[api.forceLevel ?? l].push(i);      // the border between levels is soft: exposures of one frame choose differently
      }
      const L = []; for (const l of api.lamps) { const k = l.k ? l.k(t) : lampOn(l.p[0], l.p[1], l.p[2], t); if (k > 0) L.push(l.p[0], l.p[1], l.p[2], ...l.color.map(c => c * k * (l.power ?? 1))); }
      for (let i = 0; i < count; i++) if (info[i].k > 0 || info[i].puff > 0) light(i, L);
      levels.forEach((V, l) => { const r = rows[l]; r.forEach((i, n) => { list[l * WIDE + n] = i; }); V.n = r.length; V.core.geometry.instanceCount = r.length; V.shell.geometry.instanceCount = r.length * V.L.shells; V.core.visible = V.shell.visible = r.length > 0; V.hair.forEach((h, side) => { let n = 0; for (const i of r) if (side ? info[i].fz < 0.36 : info[i].fz > -0.36) list[(HAIR + l * 2 + side) * WIDE + n++] = i; h.geometry.instanceCount = n; h.visible = n > 0; }); });
      if (api.pofs) api.pofs.forEach((e, n) => { const a = (t - e.t) / POF, j = MAX + n; if (a <= 0 || a >= 1 || j >= WIDE) return; const o = j * TX * 4, I = info[j], r = e.r ?? 1; data.fill(0, o, o + TX * 4); data[o] = data[o + 5] = data[o + 10] = r; data[o + 3] = I.x = e.p[0]; data[o + 7] = I.y = e.p[1] - 0.46; data[o + 11] = I.z = e.p[2]; data[o + 57] = 40 + Math.min(0.999, 0.06 + 0.94 * (1 - (1 - a) ** 1.6)); light(j, L); puffs.push(j); });
      puffs.forEach((i, n) => { list[PUFF * WIDE + n] = i; }); fluff.geometry.instanceCount = puffs.length; fluff.visible = puffs.length > 0; caster.geometry.instanceCount = all; caster.visible = all > 0; faces.end(); tToy.needsUpdate = true; tList.needsUpdate = true; api.stats = levels.map(v => v.n);
    },
  };
  return api;
}
