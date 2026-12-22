// Small extra parts of a face that the model file does not have: laughing mouth, pursed lips, lower lip, tooth, wet rim, glints, mirrored lamps, spark lines, a note, a felt ghost.
// Every part is a list of pieces { g: geometry, c: colour, r: roughness, e: glow, k: kind }. Kinds are explained in faces.js. Unit = body width, +z looks out of the face.
import * as THREE from 'three';
const { sin, cos, PI, sqrt, abs, max } = Math, INK = [0.020, 0.011, 0.008], V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const made = (p, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); return g; };
const ball = (x, y, z, rx, ry = rx, rz = rx, n = 14) => { const g = new THREE.SphereGeometry(1, n, Math.ceil(n * 0.7)); g.scale(rx, ry, rz); g.translate(x, y, z); return g; };
const shift = (g, x, y, z = 0) => { g.translate(x, y, z); return g; };
// a flat filled shape from its outline (a function of an angle), in rings so that it can follow the round front of the toy
function disc(line, c = [0, 0], seg = 64, rings = 7) { const p = [c[0], c[1], 0], i = []; for (let r = 1; r <= rings; r++) for (let s = 0; s < seg; s++) { const [x, y] = line(s / seg * 2 * PI); p.push(c[0] + (x - c[0]) * r / rings, c[1] + (y - c[1]) * r / rings, 0); if (r === 1) i.push(0, 1 + s, 1 + (s + 1) % seg); else { const a = 1 + (r - 2) * seg, b = a + seg, n = (s + 1) % seg; i.push(a + s, b + s, b + n, a + s, b + n, a + n); } } return made(p, i); }
const cord = (line, r, seg = 72) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: seg }, (_, s) => V(...line(s / seg * 2 * PI))), true), seg, r, 8, true);
// a tube whose thickness changes along the way, with a closed round end
function snake(points, thick, seg = 44, around = 16, flat = 0.8) { const c = new THREE.CatmullRomCurve3(points.map(p => V(...p))), F = c.computeFrenetFrames(seg, false), p = [], i = []; for (let s = 0; s <= seg; s++) { const u = s / seg, o = c.getPointAt(u), r = thick(u); let a = V(0, 0, 1).cross(F.tangents[s]).normalize(), b = F.tangents[s].clone().cross(a).normalize(); for (let j = 0; j < around; j++) { const q = j / around * 2 * PI, x = cos(q) * r, y = sin(q) * r * flat; p.push(o.x + a.x * x + b.x * y, o.y + a.y * x + b.y * y, o.z + a.z * x + b.z * y); if (s < seg) { const m = s * around + j, n = s * around + (j + 1) % around; i.push(m, n, m + around, n, n + around, m + around); } } } return made(p, i); }

const LAUGH = (a) => { const x = 0.088 * cos(a), s = sin(a); return [x, s > 0 ? 0.024 - 0.012 * s : 0.024 - 0.098 * abs(s) ** 0.92]; };
const STAR = (a) => { const r = 0.040 * (0.24 + 0.76 * abs(cos(2 * a)) ** 4); return [r * cos(a), r * sin(a)]; };
const SCREAM = (a) => [0.046 * cos(a), 0.056 * sin(a) * (1 + 0.10 * sin(a))];
const TOOTH = (a) => { const k = 1 / (abs(cos(a)) ** 5 + abs(sin(a)) ** 5) ** 0.2; return [0.0165 * k * cos(a), 0.0175 * k * sin(a)]; };
const LAMP = [[-0.026, 0.020, 0.0085, [1, 0.62, 0.20]], [-0.010, -0.018, 0.0065, [0.25, 0.95, 0.85]], [0.006, 0.006, 0.0055, [1, 0.35, 0.50]], [0.022, 0.024, 0.0070, [0.75, 0.50, 1]], [0.026, -0.012, 0.0060, [1, 0.80, 0.30]], [-0.028, -0.040, 0.0055, [0.55, 0.95, 0.35]], [0.008, -0.050, 0.0075, [1, 0.55, 0.25]]];

// two waves around a shape, a quarter apart: together they make a wave that can travel
const waves = (g, c = [0, 0]) => { const P = g.attributes.position, n = P.count, d = [new Float32Array(n * 3), new Float32Array(n * 3)]; for (let v = 0; v < n; v++) { const x = P.getX(v) - c[0], y = P.getY(v) - c[1], a = Math.atan2(y / 0.056, x / 0.046), r = Math.min(1, Math.hypot(x / 0.046, y / 0.056)) ** 2 * 0.0048; [sin(7 * a), cos(7 * a)].forEach((q, k) => { d[k][v * 3] = r * q * cos(a); d[k][v * 3 + 1] = r * q * sin(a); }); } g.morphAttributes.position = d.map(x => new THREE.BufferAttribute(x, 3)); g.userData.names = ['w1', 'w2']; return g; };

export function extraParts() {
  const onEye = (x, y, k = 1.02) => 0.034 * k * sqrt(max(0, 1 - (x / 0.052) ** 2 - (y / 0.092) ** 2)) - 0.004;
  const P = {
    mouth_laugh: { at: [0, -0.09], pieces: [{ g: shift(disc(LAUGH, [0, -0.015]), 0, 0, 0.004), c: [0.075, 0.012, 0.010], r: 0.6, e: 0, k: 5 }, { g: cord(LAUGH, 0.0082), c: INK, r: 0.42, e: 0, k: 3 }] },
    mouth_o: { at: [0, -0.09], pieces: [{ g: shift(disc((a) => [0.018 * cos(a), 0.021 * sin(a)]), 0, 0, 0.004), c: [0.05, 0.008, 0.007], r: 0.6, e: 0, k: 0 }, { g: cord((a) => [0.0215 * cos(a), 0.0245 * sin(a)], 0.0098, 40), c: INK, r: 0.42, e: 0, k: 3 }] },
    mouth_scream: { at: [0, -0.1], names: ['w1', 'w2'], pieces: [{ g: waves(shift(disc(SCREAM), 0, 0, 0.007)), c: [0.075, 0.012, 0.010], r: 0.6, e: 0, k: 4 }, { g: waves(shift(cord(SCREAM, 0.0068), 0, 0, 0.004)), c: INK, r: 0.42, e: 0, k: 3 }] },
    lip: { at: [0, -0.14], pieces: [{ g: ball(0, 0, 0.002, 0.036, 0.0135, 0.012, 20), c: [0.60, 0.155, 0.105], r: 0.7, e: 0, k: 6 }] },
    tooth: { at: [0, -0.11], pieces: [{ g: shift(disc((a) => TOOTH(a).map(v => v * 1.28), [0, 0], 40, 4), 0, 0, 0.001), c: INK, r: 0.5, e: 0, k: 0 }, { g: shift(disc(TOOTH, [0, 0], 40, 4), 0, 0, 0.0035), c: [0.95, 0.91, 0.84], r: 0.3, e: 0.05, k: 0 }] },
    glint: { at: [0.17, 0.09], pieces: [{ g: shift(disc(STAR, [0, 0], 64, 3), 0, 0, 0.040), c: [1, 0.97, 0.88], r: 0.3, e: 1.0, k: 0 }] },
    sparks: { at: [0.45, 0.4], names: ['out'], pieces: [-0.52, 0, 0.52].map((a, j) => { const g = new THREE.CapsuleGeometry(0.0085, j === 1 ? 0.060 : 0.042, 5, 10); g.translate(0, 0.075, 0); g.rotateZ(-a); const n = g.attributes.position.count, d = new Float32Array(n * 3); for (let v = 0; v < n; v++) { d[v * 3] = 0.045 * sin(a); d[v * 3 + 1] = 0.045 * cos(a); } g.morphAttributes.position = [new THREE.BufferAttribute(d, 3)]; g.userData.names = ['out']; return { g, c: [1, 0.66, 0.22], r: 0.4, e: 0.55, k: 0 }; }) },
    note: { at: [0.08, -0.04], pieces: [{ g: ball(0, 0, 0.05, 0.019, 0.0145, 0.010).rotateZ(0.35), c: INK, r: 0.4, e: 0, k: 3 }, { g: new THREE.CapsuleGeometry(0.0045, 0.060, 4, 8).translate(0.0155, 0.034, 0.05), c: INK, r: 0.4, e: 0, k: 3 }, { g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.0155, 0.065, 0.05), V(0.030, 0.054, 0.05), V(0.039, 0.040, 0.05), V(0.034, 0.026, 0.05)]), 14, 0.0058, 7), c: INK, r: 0.4, e: 0, k: 3 }] },
    mirror: { at: [0.17, 0.06], pieces: LAMP.map(([x, y, r, c]) => ({ g: ball(x, y, onEye(x, y), r, r, 0.0035, 10), c, r: 0.3, e: 1.15, k: 7 })) },
  };
  { // water that stands on the lower lid
    const p = [], idx = [], n = 26, m = 5; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = PI * (1.10 + 0.80 * i / n), w = 0.17 * max(0, sin(PI * i / n)) ** 0.8, r = 0.985 - w * j / m, x = 0.052 * r * cos(a), y = 0.092 * r * sin(a); p.push(x, y, onEye(x, y, 1.06) + 0.0016 * sin(PI * j / m)); if (i < n && j < m) { const q = i * (m + 1) + j; idx.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2); } }
    P.wet = { at: [0.17, 0.06], pieces: [{ g: made(p, idx), c: [0.36, 0.60, 0.74], r: 0.06, e: 0.16, k: 0 }, { g: ball(-0.020, -0.064, onEye(-0.020, -0.064, 1.10), 0.0085, 0.0050, 0.003, 10), c: [1, 1, 1], r: 0.3, e: 0.8, k: 0 }] };
  }
  { // the ghost: a thin tail from the mouth, around the cheek, up beside the eye
    const path = [[0, 0, 0.004], [0.075, -0.052, 0.050], [0.175, -0.058, 0.085], [0.275, -0.010, 0.110], [0.322, 0.075, 0.125], [0.330, 0.165, 0.130], [0.330, 0.262, 0.130]], thick = (u) => u < 0.55 ? 0.0065 + 0.030 * (u / 0.55) ** 1.7 : u < 0.80 ? 0.0365 + 0.0385 * sin((u - 0.55) / 0.25 * PI / 2) : 0.075 * sqrt(max(0, 1 - ((u - 0.80) / 0.20) ** 2)) + 0.0002;
    const wool = [0.90, 0.78, 0.68], f = 0.186; P.ghost = { at: [0, -0.1], pieces: [{ g: snake(path, thick, 60, 20), c: wool, r: 0.95, e: 0.10, k: 6 }, { g: ball(0.262, 0.120, 0.150, 0.026, 0.017, 0.017).rotateZ(0.0), c: wool, r: 0.95, e: 0.10, k: 6 }, { g: ball(0.398, 0.128, 0.150, 0.026, 0.017, 0.017), c: wool, r: 0.95, e: 0.10, k: 6 },
      { g: ball(0.306, 0.196, f, 0.0092, 0.0140, 0.006), c: INK, r: 0.15, e: 0, k: 0 }, { g: ball(0.354, 0.196, f, 0.0092, 0.0140, 0.006), c: INK, r: 0.15, e: 0, k: 0 }, { g: ball(0.303, 0.201, f + 0.006, 0.0032, 0.0038, 0.002, 8), c: [1, 1, 1], r: 0.3, e: 0.7, k: 0 }, { g: ball(0.351, 0.201, f + 0.006, 0.0032, 0.0038, 0.002, 8), c: [1, 1, 1], r: 0.3, e: 0.7, k: 0 }, { g: ball(0.330, 0.166, f, 0.0080, 0.0100, 0.005), c: [0.10, 0.02, 0.018], r: 0.5, e: 0, k: 0 }] };
  }
  return P;
}
