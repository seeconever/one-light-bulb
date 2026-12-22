// The body of the toy as data: a stuffed rounded block, two arms, four legs, and the loose wool fibres that grow on them.
// Limbs are not placed here. They are stored as "how far along, how far around", the vertex shader bends them along a curve, so their thickness never changes.
// aWool = (length of the fuzz here, direction it is combed to): uneven, but always the same.
// Attributes: position, normal (block: toy space, limbs: along / around / around), aPart = (part, cap): 0 block, 1 left arm, 2 right arm, 3..6 legs.
import * as THREE from 'three';
export const BODY = { h: [0.5, 0.37, 0.28], r: 0.166, y: 0.52 }, ARM = { r: 0.103, bevel: 0.055, dome: 0.010 }, LEG = { r: 0.082, bevel: 0.040, dome: 0.004 };
export const CAP = (l) => l.bevel + l.dome;
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };

const fr = (x) => x - Math.floor(x), h31 = (x, y, z) => { x = fr(x * 0.1031); y = fr(y * 0.1031); z = fr(z * 0.1031); const d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32); return fr((x + y + 2 * d) * (z + d)); };
export function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), l = (a, b, t) => a + (b - a) * t, H = (a, b, c) => h31(i + a + 50, j + b + 50, k + c + 50); return l(l(l(H(0, 0, 0), H(1, 0, 0), u), l(H(0, 1, 0), H(1, 1, 0), u), v), l(l(H(0, 0, 1), H(1, 0, 1), u), l(H(0, 1, 1), H(1, 1, 1), u), v), w); }
// made by hand: soft dents, and the way the wool lies. Changes p and n of the block, n of the limbs
function handmade(p, n, part) {
  const q = part ? [p[0] * 0.25 + part * 3, p[1], p[2]] : p, l = q.map(v => v * 3.6 + 7.3), a = noise(...l), g = [0, 1, 2].map(i => noise(...l.map((v, j) => v + (i === j ? 0.35 : 0))) - a), d = g[0] * n[0] + g[1] * n[1] + g[2] * n[2], m = n.map((v, i) => v - (g[i] - n[i] * d) * 0.38), L = Math.hypot(...m), c = [7, 19, 43].map(o => noise(...q.map(v => v * 5 + o)) - 0.5); if (!part) { c[1] -= 0.16; const e = c[0] * n[0] + c[1] * n[1] + c[2] * n[2]; c.forEach((v, i) => { c[i] = v - n[i] * e; }); }
  return { p: part ? p : p.map((v, i) => v + n[i] * (a - 0.5) * 0.010), n: m.map(v => v / L), w: [0.62 + 0.75 * noise(...q.map(v => v * 9 + 3)), ...c] };
}

function bodyPoint(x, y, z) {      // a point of the box surface -> the rounded, slightly stuffed block
  const { h, r } = BODY, p = [x, y, z], q = p.map((v, i) => Math.min(h[i] - r, Math.max(-(h[i] - r), v))), d = p.map((v, i) => v - q[i]), l = Math.hypot(...d) || 1, n = d.map(v => v / l);
  const bulge = 0.007 * (1 - (q[0] / (h[0] - r)) ** 2 * 0.8) * (1 - (q[1] / (h[1] - r)) ** 2 * 0.8) * (1 - (q[2] / (h[2] - r)) ** 2 * 0.8);
  return { p: q.map((v, i) => v + n[i] * (r + bulge) + (i === 1 ? BODY.y : 0)), n };
}
const ticks = (h, r, step, round) => { const f = h - r, n = Math.max(2, Math.round(2 * f / step)), a = []; for (let i = round; i > 0; i--) a.push(-f - r * Math.tan(i / round * Math.PI / 4)); for (let i = 0; i <= n; i++) a.push(-f + 2 * f * i / n); for (let i = 1; i <= round; i++) a.push(f + r * Math.tan(i / round * Math.PI / 4)); return a; };

export function skinGeometry({ step, round, around, shaft, cap }) {
  const P = [], N = [], X = [], O = [], I = [];
  const put = (p, n, part, c) => { const h = handmade(p, n, part); P.push(...h.p); N.push(...h.n); O.push(...h.w); X.push(part, c); return P.length / 3 - 1; };
  const grid = (nu, nv, f) => { const b = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) f(i, j); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; I.push(a, a + 1, c, a + 1, c + 1, c); } };
  const T = BODY.h.map(h => ticks(h, BODY.r, step, round));
  for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, U = T[u], V = T[v]; grid(U.length - 1, V.length - 1, (i, j) => { const q = [0, 0, 0]; q[ax] = s * BODY.h[ax]; q[u] = s * U[i]; q[v] = V[j]; const b = bodyPoint(...q); put(b.p, b.n, 0, 0); }); }
  for (let part = 1; part <= 6; part++) {
    const L = part < 3 ? ARM : LEG, prof = [];
    for (let i = 0; i <= shaft; i++) prof.push([i / shaft, 0, L.r, 0]);
    for (let i = 1; i <= cap; i++) { const a = i / cap * Math.PI / 2; prof.push([1, L.bevel * Math.sin(a), L.r - L.bevel + L.bevel * Math.cos(a), Math.sin(a)]); }
    const flat = L.r - L.bevel; for (const k of [0.6, 0]) prof.push([1, L.bevel + L.dome * (1 - k * k), flat * k, 1]);
    grid(around, prof.length - 1, (i, j) => { const a = i / around * Math.PI * 2, [w, c, r, na] = prof[j], nr = Math.sqrt(1 - na * na); put([w, Math.cos(a) * r, Math.sin(a) * r], [na, Math.cos(a) * nr, Math.sin(a) * nr], part, c); });
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(X, 2)); g.setAttribute('aWool', new THREE.Float32BufferAttribute(O, 4)); g.setIndex(I); return g;
}

// loose fibres: thin ribbons rooted in the skin. aRib = (0..1 along, side), aRnd = 4 fixed random numbers of the fibre
// two geometries: what can be seen from the front, and the rest. A crowd that faces us needs only the first one
export const FRONT = -0.25;
export function fibreGeometry(count, seg, seed) {
  const R = rng(seed), nv = count * (seg + 1) * 2, P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), X = new Float32Array(nv * 2), B = new Float32Array(nv * 2), F = new Float32Array(nv * 4), O = new Float32Array(nv * 4), I = [[], []];
  const [hx, hy, hz] = BODY.h, area = [hy * hz * 8, hx * hz * 8, hx * hy * 8, 2 * Math.PI * ARM.r * 0.3 * 2, 2 * Math.PI * LEG.r * 0.17 * 4], sum = area.reduce((a, b) => a + b); let v = 0;
  for (let f = 0; f < count; f++) {
    let a = R() * sum, kind = 0, p, n, part = 0, c = 0; while (kind < 4 && a > area[kind]) a -= area[kind++];
    if (kind < 3) { const q = [0, 0, 0], s = R() < 0.5 ? -1 : 1; for (let i = 0; i < 3; i++) q[i] = i === kind ? s * BODY.h[i] : (R() * 2 - 1) * BODY.h[i]; const b = bodyPoint(...q); p = b.p; n = b.n; }
    else { const L = kind === 3 ? ARM : LEG; part = kind === 3 ? 1 + Math.floor(R() * 2) : 3 + Math.floor(R() * 4); const t = R() * Math.PI * 2, w = R(); let r = L.r, na = 0, x = Math.pow(R(), 0.6); if (w < 0.36) { const e = R(); x = 1; if (e < 0.6) { const b = e / 0.6 * Math.PI / 2; c = L.bevel * Math.sin(b); r = L.r - L.bevel + L.bevel * Math.cos(b); na = Math.sin(b); } else { r = (L.r - L.bevel) * Math.sqrt(R()); c = L.bevel; na = 1; } } const nr = Math.sqrt(1 - na * na); p = [x, Math.cos(t) * r, Math.sin(t) * r]; n = [na, Math.cos(t) * nr, Math.sin(t) * nr]; }
    const hm = handmade(p, n, part), nz = part === 0 ? n[2] : part < 3 ? (part === 1 ? -n[2] : n[2]) : n[2], idx = I[nz > FRONT ? 0 : 1]; p = hm.p; n = hm.n; const rnd = [R(), R(), R(), (f + R()) / count];
    for (let i = 0; i <= seg; i++) for (const s of [-1, 1]) { P.set(p, v * 3); N.set(n, v * 3); X.set([part, c], v * 2); B.set([i / seg, s], v * 2); F.set(rnd, v * 4); O.set(hm.w, v * 4); if (i < seg && s < 0) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v++; }
  }
  const at = [['position', P, 3], ['normal', N, 3], ['aPart', X, 2], ['aRib', B, 2], ['aRnd', F, 4], ['aWool', O, 4]].map(([name, a, s]) => [name, new THREE.BufferAttribute(a, s)]);
  return I.map(idx => { const g = new THREE.InstancedBufferGeometry(); for (const [name, a] of at) g.setAttribute(name, a); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); return g; });
}

// the 'pof': curls of wool that fly off (kind 0) and soft little clouds (kind 1). aFl = (direction xyz, kind), aRib, aRnd
export function fluffGeometry(curls = 130, clouds = 10, seg = 11) {
  const R = rng(77), P = [], D = [], B = [], F = [], I = []; let v = 0;
  for (let f = 0; f < curls + clouds; f++) {
    const cl = f >= curls, z = 1 - 2 * ((f % curls) + 0.5) / (cl ? clouds : curls), a = f * 2.39996 + R(), r = Math.sqrt(Math.max(0, 1 - z * z)), d = [Math.cos(a) * r, z, Math.sin(a) * r], rnd = [R(), R(), R(), R()], n = cl ? 1 : seg;
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { P.push(0, 0, 0); D.push(...d, cl ? 1 : 0); B.push(i / n, s); F.push(...rnd); if (i < n && s < 0) I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); v++; }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aFl', new THREE.Float32BufferAttribute(D, 4)); g.setAttribute('aRib', new THREE.Float32BufferAttribute(B, 2)); g.setAttribute('aRnd', new THREE.Float32BufferAttribute(F, 4)); g.setIndex(I); return g;
}
