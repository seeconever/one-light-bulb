// A small workshop for lamps: every part is a parametric surface with its own finish, written into vertex attributes, so one material draws them all.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const TAU = Math.PI * 2;
const C = new THREE.Color(), lin = (hex) => { C.set(hex); return [C.r, C.g, C.b]; };

// finishes: c colour, r roughness, m metalness, t translucency, tint how much the lamp's own colour takes over, d diffusion (0 clear hot point, 1 milk), tex pattern layer, n relief, g gain of the glow
export const FIN = {
  brass: { c: 0xC79A4B, r: 0.27, m: 1, n: 0.35 }, oldBrass: { c: 0x8F6B34, r: 0.42, m: 1, n: 0.7 }, copper: { c: 0xC9764E, r: 0.30, m: 1, n: 0.5 }, bronze: { c: 0x5C4630, r: 0.45, m: 0.9, n: 0.9 },
  iron: { c: 0x23262A, r: 0.52, m: 0.7, n: 0.9 }, nickel: { c: 0xB9BDC0, r: 0.22, m: 1, n: 0.3 }, porcelain: { c: 0xEDE8DC, r: 0.16, m: 0, n: 0.15 }, wood: { c: 0x8A5A30, r: 0.5, m: 0, n: 0.8 }, black: { c: 0x14110F, r: 0.35, m: 0, n: 0.2 },
  enamel: { c: 0xB4B4B0, r: 0.18, m: 0, n: 0.2, tint: 1 }, enamelIn: { c: 0xF4EEE0, r: 0.3, m: 0, n: 0.15, g: 2.8 }, bulb: { c: 0xFFF1DC, r: 0.2, m: 0, t: 1, d: 0.35, g: 4.2, n: 0 },
  opal: { c: 0xF6EFE2, r: 0.12, m: 0, t: 1, d: 1, tint: 0.9, g: 1.0, n: 0.1 }, silk: { c: 0xffffff, r: 0.72, m: 0, t: 0.95, d: 0.75, tint: 1, g: 1.05, n: 1 }, paper: { c: 0xF7EEDB, r: 0.85, m: 0, t: 1, d: 0.85, tint: 0.8, g: 1.0, n: 1 },
  stained: { c: 0xffffff, r: 0.16, m: 0, t: 1, d: 0.42, tint: 1, g: 1.5, n: 1 }, glass: { c: 0xffffff, r: 0.05, m: 0, t: 0.0, d: 0.2, tint: 1, g: 0.8, n: 0.3 }, clear: { c: 0xEAF2EE, r: 0.04, m: 0, t: 0, d: 0.15, tint: 0, g: 0.6, n: 0.2 }, crystal: { c: 0xffffff, r: 0.02, m: 0, t: 1, d: 0.1, tint: 0.35, g: 1, n: 0 },
};
export const LAYER = { none: -1, wisteria: 0, geo: 1, scales: 2, poppies: 3, dragonfly: 4, pleats: 5, paper: 6, punched: 7, cut: 8, braid: 9, streaky: 10, ornament: 11, ribs: 12 };

// Catmull-Rom through [r, y] points; a point with a third value 1 is a sharp corner
export function spline(pts, n = 32) {
  const out = []; let run = [pts[0]]; const runs = [];
  for (let i = 1; i < pts.length; i++) { run.push(pts[i]); if (pts[i][2] && i < pts.length - 1) { runs.push(run); run = [pts[i]]; } } runs.push(run);
  const len = (r) => r.reduce((a, p, i) => i ? a + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0, 0), L = runs.reduce((a, r) => a + len(r), 0);
  for (const r of runs) { const m = Math.max(1, Math.round(n * len(r) / L)), c = new THREE.CatmullRomCurve3(r.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal'); for (let i = 0; i <= m; i++) { const p = c.getPoint(i / m); out.push([Math.max(0, p.x), p.y, i === 0 || i === m ? 1 : 0]); } }
  return out;
}
// surface f(u, v) -> [x, y, z] on a grid, closed around u; normals from the neighbours, never a seam
export function surf(nu, nv, f, { closed = true, flip = false, ru = 1, rv = 1, v0 = 0 } = {}) {
  const W = nu + 1, P = new Float32Array(W * (nv + 1) * 3), N = new Float32Array(P.length), UV = new Float32Array(W * (nv + 1) * 2), I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * W + i, p = f(i / nu, j / nv); P[k * 3] = p[0]; P[k * 3 + 1] = p[1]; P[k * 3 + 2] = p[2]; UV[k * 2] = i / nu * ru; UV[k * 2 + 1] = v0 + (p[3] ?? j / nv) * rv; }
  const g = (i, j) => { i = closed ? ((i % nu) + nu) % nu : Math.min(nu, Math.max(0, i)); j = Math.min(nv, Math.max(0, j)); const k = (j * W + i) * 3; return [P[k], P[k + 1], P[k + 2]]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = g(i + 1, j), b = g(i - 1, j); let jj = j, c = g(i, jj + 1), d = g(i, jj - 1), ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2];
    if (Math.hypot(ax, ay, az) < 1e-6) { const q = j < nv / 2 ? j + 1 : j - 1, a2 = g(i + 1, q), b2 = g(i - 1, q); ax = a2[0] - b2[0]; ay = a2[1] - b2[1]; az = a2[2] - b2[2]; }
    const bx = c[0] - d[0], by = c[1] - d[1], bz = c[2] - d[2]; let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax; const l = (Math.hypot(x, y, z) || 1) * (flip ? -1 : 1), k = (j * W + i) * 3; N[k] = x / l; N[k + 1] = y / l; N[k + 2] = z / l;
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if (flip) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); G.setIndex(I); return G;
}
// solid of revolution, profile from top to bottom, outside faces out. wave(a, v) -> [radius factor, dy]
export function lathe(profile, seg = 48, { n = 28, wave = null, flip = false, ru = 1, rv = 1, raw = false } = {}) {
  const p = raw ? profile : spline(profile, n), L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return surf(seg, p.length - 1, (u, v) => { const i = Math.round(v * (p.length - 1)), a = u * TAU, q = L[i] / L[L.length - 1], w = wave ? wave(a, q) : [1, 0]; return [Math.sin(a) * p[i][0] * w[0], p[i][1] + w[1], Math.cos(a) * p[i][0] * w[0], q]; }, { flip, ru, rv });
}
// push a profile inward along its normal: the inside of a shade
export function inset(profile, th, n = 28) { const p = spline(profile, n); return p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [Math.max(0, q[0] + dy / l * th), q[1] - dx / l * th]; }); }
export const tube = (pts, r, n = 24, k = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'centripetal'), n, r, k, closed);
export const ring = (R, r, y = 0, n = 48, k = 8) => new THREE.TorusGeometry(R, r, k, n).rotateX(Math.PI / 2).translate(0, y, 0);
export const ball = (r, x = 0, y = 0, z = 0, n = 16) => new THREE.SphereGeometry(r, n, Math.max(6, n * 0.7 | 0)).translate(x, y, z);
export const box = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, r);
// a cut drop of crystal: flat facets
export function drop(r, len, sides = 6) {
  const rows = [[0.0, 0], [0.55, -0.10], [1, -0.55], [0.72, -0.82], [0, -1]], P = [], U = []; const v = (j, i) => { const a = (i + (j % 2) * 0.5) / sides * TAU; return [Math.sin(a) * rows[j][0] * r, rows[j][1] * len, Math.cos(a) * rows[j][0] * r * 0.7]; };
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < sides; i++) { const o = j % 2, a = v(j, i), b = v(j, i + 1), c = v(j + 1, i), d = v(j + 1, i + 1); (o ? [[a, c, d], [a, d, b]] : [[a, c, b], [b, c, d]]).forEach(t => t.forEach(q => { P.push(...q); U.push(0, 0); })); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.computeVertexNormals();
  const p = G.attributes.position, nn = G.attributes.normal; for (let i = 0; i < p.count; i += 3) { const s = nn.getX(i) * p.getX(i) + nn.getZ(i) * p.getZ(i) + nn.getY(i) * (p.getY(i) + len * 0.5); if (s < 0) { const x = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...x); } } G.computeVertexNormals(); return G;
}
export const at = (g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)));
export const around = (n, r, f, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; f(Math.sin(a) * r, Math.cos(a) * r, a, i); } };

export function builder() {
  const lists = { body: [], glass: [] }, B = { core: [0, -0.5, 0, 0.5] };
  B.add = (g, fin, over = {}, to = 'body') => {
    const m = { r: 0.5, m: 0, t: 0, d: 0.5, tint: 0, tex: -1, n: 0, g: 1, ...fin, ...over }, core = over.core || B.core, n = g.attributes.position.count, col = lin(m.c), F = (k, v) => { const a = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) a[i * k + j] = v[j]; return new THREE.BufferAttribute(a, k); };
    if (!g.index) g.setIndex([...Array(n).keys()]); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.setAttribute('aCol', F(3, col)); g.setAttribute('aM', F(4, [m.r, m.m, m.t, m.tex])); g.setAttribute('aK', F(4, [m.tint, m.d, m.n, m.g])); g.setAttribute('aCore', F(4, core)); lists[to].push(g); return g;
  };
  B.glass = (g, fin = FIN.clear, over = {}) => B.add(g, fin, over, 'glass');
  // a blown bulb with its brass cap, hanging from y
  B.bulb = (y, s = 1, x = 0, z = 0, over = {}) => { const core = [x, y - 0.27 * s, z, 0.34 * s]; B.add(at(lathe([[0.075, 0, 1], [0.082, -0.05], [0.13, -0.15], [0.165, -0.26], [0.12, -0.37], [0, -0.42]], 28, { n: 22 }), x, y, z, 0, 0, 0, s), FIN.bulb, { core, ...over }); B.add(at(lathe([[0, 0.13, 1], [0.07, 0.13, 1], [0.078, 0.10], [0.07, 0.07], [0.078, 0.04], [0.078, -0.01]], 16, { n: 9 }), x, y, z, 0, 0, 0, s), FIN.brass, { core }); };
  // brass cap with a cord grip on top, at the origin
  B.cap = (r = 0.16, h = 0.26, fin = FIN.brass) => { B.add(lathe([[0, 0.06, 1], [0.045, 0.06, 1], [0.05, 0.0], [0.075, -0.03], [r * 0.7, -h * 0.35], [r, -h * 0.55], [r * 1.02, -h, 1], [r * 0.8, -h, 1], [0, -h]], 28, { n: 24 }), fin); B.add(ring(r * 1.03, 0.014, -h * 0.62, 28, 6), fin); };
  // a shade with real thickness: outside, inside, rolled rim
  B.shade = (prof, { out, inn, rim = null, th = 0.02, seg = 64, n = 28, ru = 2, rv = 1, wave = null, rimR = 0.018, glass = false, o = {}, i = {} }) => {
    const to = glass ? 'glass' : 'body'; B.add(lathe(prof, seg, { n, ru, rv, wave }), out, o, to); B.add(lathe(inset(prof, th, n), seg, { raw: true, ru, rv, wave, flip: true }), inn || out, i, to);
    if (rim) { const e = prof[prof.length - 1], K = Math.max(seg, 48), w = wave || (() => [1, 0]); B.add(surf(K, 8, (u, v) => { const a = u * TAU, q = w(a, 1), b = v * TAU, R = e[0] * q[0] - th * 0.5 + Math.cos(b) * rimR; return [Math.sin(a) * R, e[1] + q[1] - Math.sin(b) * rimR, Math.cos(a) * R]; }), rim); }
  };
  B.done = () => ({ body: lists.body.length ? mergeGeometries(lists.body) : null, glass: lists.glass.length ? mergeGeometries(lists.glass) : null });
  return B;
}
