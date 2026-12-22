// Needle felt as two tiling pictures, drawn once at start: thousands of short crooked wool fibres laid over each other.
//   A: height of the fuzz (what a shell of the fur sees), tint of the top fibre, slow blotches, second random
//   B: slope of the matted surface (xy), hollows between the fibres, coarse clumps
import * as THREE from 'three';
import { rng } from './geometry.js';
export function makeFelt(size = 2048) {
  const n = size, m = n - 1, H = new Float32Array(n * n), T = new Uint8Array(n * n), R = rng(4242);
  const lattice = (cells, seed) => { const r = rng(seed), g = Float32Array.from({ length: cells * cells }, r), s = (t) => t * t * (3 - 2 * t); return (x, y) => { const u = x / n * cells, v = y / n * cells, i = Math.floor(u), j = Math.floor(v), a = s(u - i), b = s(v - j), G = (p, q) => g[((q % cells + cells) % cells) * cells + ((p % cells + cells) % cells)]; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; }; };
  const flow = lattice(9, 5), flow2 = lattice(23, 6), clump = lattice(40, 7), clump2 = lattice(110, 8), blot = lattice(6, 9), blot2 = lattice(17, 10);
  function fibre(x, y, a, len, wid, h0, h1, curl, tint) {           // h0 at the ends, h1 in the middle: a loop that leaves the felt and comes back
    const steps = Math.ceil(len / 0.8), w = Math.ceil(wid + 0.5); let k = curl * 0.6;
    for (let i = 0; i <= steps; i++) {
      const s = i / steps, h = h0 + (h1 - h0) * Math.sin(Math.PI * Math.min(1, s * 1.15)); k += (R() - 0.5) * 0.030; k *= 0.985; a += k * 0.10 + curl * 0.02; x += Math.cos(a) * 0.8; y += Math.sin(a) * 0.8;
      const cx = Math.round(x), cy = Math.round(y);
      for (let q = -w; q <= w; q++) for (let p = -w; p <= w; p++) { const d = Math.hypot(cx + p - x, cy + q - y) / wid; if (d >= 1) continue; const v = h * Math.sqrt(1 - d * d * 0.85), o = ((cy + q) & m) * n + ((cx + p) & m); if (v > H[o]) { H[o] = v; T[o] = tint; } }
    }
  }
  const K = n * n / (2048 * 2048);
  for (let i = 0; i < 52000 * K; i++) { const x = R() * n, y = R() * n, a = (flow(x, y) + 0.5 * flow2(x, y)) * 9 + (R() - 0.5) * 2.6; fibre(x, y, a, 26 + R() * 60, 1.5 + R() * 0.9, 0.05 + R() * 0.12, 0.16 + R() * 0.30, (R() - 0.5) * 2, R() * 255); }      // matted
  for (let i = 0; i < 15000 * K; i++) { const x = R() * n, y = R() * n; fibre(x, y, R() * 6.283, 16 + R() * 46, 1.4 + R() * 0.7, 0.18, 0.42 + 0.58 * Math.pow(R(), 1.6), (R() - 0.5) * 4.5, R() * 255); }   // loose
  const A = new Uint8Array(n * n * 4), B = new Uint8Array(n * n * 4), S = new Float32Array(n * n), tmp = new Float32Array(n * n), box = (src, dst, r, dx) => { const st = dx ? 1 : n, k = 1 / (2 * r + 1); for (let l = 0; l < n; l++) { const b = dx ? l * n : l; let s = 0; for (let i = -r; i <= r; i++) s += src[b + (i & m) * st]; for (let i = 0; i < n; i++) { dst[b + i * st] = s * k; s += src[b + ((i + r + 1) & m) * st] - src[b + ((i - r) & m) * st]; } } };
  box(H, tmp, 9, true); box(tmp, S, 9, false);
  const lo = new Float32Array(n * n); for (let o = 0; o < n * n; o++) lo[o] = Math.min(H[o], 0.5); box(lo, tmp, 1, true); box(tmp, lo, 1, false);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = y * n + x, q = o * 4, dx = lo[y * n + ((x + 1) & m)] - lo[y * n + ((x - 1) & m)], dy = lo[((y + 1) & m) * n + x] - lo[((y - 1) & m) * n + x], c = clump(x, y) * 0.6 + clump2(x, y) * 0.4;
    A[q] = Math.min(255, H[o] * 255); A[q + 1] = T[o]; A[q + 2] = 255 * (blot(x, y) * 0.65 + blot2(x, y) * 0.35); A[q + 3] = (T[o] * 97) & 255;
    B[q] = Math.min(255, Math.max(0, 128 - dx * 330)); B[q + 1] = Math.min(255, Math.max(0, 128 - dy * 330)); B[q + 2] = Math.min(255, Math.max(0, 150 + (H[o] - S[o]) * 260)); B[q + 3] = 255 * c; }
  return [A, B].map(d => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; });
}
