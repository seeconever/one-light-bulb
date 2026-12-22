// Unfolds assets/shop/shop.bin: parts x placements -> a few merged buffers. Each vertex knows its own flat rectangle (for texture, edge wear and light bake).
import { MATS } from './material.js';

// ---- files. Nothing here may fail quietly: a missing file, a set of files from two different builds or a picture that did not reach the GPU stops the film
const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`shop: ${r.status} ${url}`); return r.blob(); };
export async function loadFiles(url) {
  const light = JSON.parse(await (await get(url('light.json'))).text()), names = Object.keys(light.files || {}); if (names.length < 4) throw new Error('shop: light.json has no list of files, run tools/build_shop.py'); const out = { light };
  await Promise.all(names.map(async (n) => { const b = await get(url(n)); if (b.size !== light.files[n]) throw new Error(`shop: ${n} is from another build (${b.size} bytes, light.json says ${light.files[n]})`); out[n] = n.endsWith('.bin') ? await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }));
  return out;
}
// draws 64 x 64 samples of a texture into one pixel and reads it back: what the GPU really has
export function gpuMean(THREE, renderer, tex) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false }), m = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: tex } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; void main() { ivec2 n = textureSize(t, 0); vec3 s = vec3(0.); for (int y = 0; y < 64; y++) for (int x = 0; x < 64; x++) s += texelFetch(t, (ivec2(x, y) * n) / 64 + n / 128, 0).rgb; gl_FragColor = vec4(s / 4096., 1.); }' });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), old = renderer.getRenderTarget(), px = new Float32Array(4); q.frustumCulled = false; renderer.setRenderTarget(rt); renderer.render(q, new THREE.Camera()); renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px); renderer.setRenderTarget(old); rt.dispose(); m.dispose(); return [px[0], px[1], px[2]];
}

export function unfold(THREE, buf) {
  const n0 = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), o = 4 + n0;
  if (H.mats.some((m, i) => MATS[i] !== m)) throw new Error('shop.bin and material.js disagree');
  const P = H.protos.map(p => ({ ...p, V: new Uint16Array(buf, o + p.v, p.nv * 3), N: new Int8Array(buf, o + p.n, p.nv * 3), C: new Uint16Array(buf, o + p.c, p.nv * 2), K: new Uint16Array(buf, o + p.k, p.nv), F: new Uint16Array(buf, o + p.f, p.nf * 3), T: new Float32Array(buf, o + p.t, p.nc * 12) }));
  const M = new Float32Array(buf, o + H.pm, H.count * 12), I = new Uint16Array(buf, o + H.pi, H.count * 6), C = new Uint8Array(buf, o + H.pt, H.count * 4), sets = {};
  for (let i = 0; i < H.count; i++) { const p = P[I[i * 6]], g = H.groups[I[i * 6 + 3]], key = p.glass ? 'glass' : I[i * 6 + 4] && g !== 'front' ? 'doors' : g; (sets[key] ||= []).push(i); }
  const out = {}, cast = [], CASTS = /^(slab|hand|post|bal|ladder|crate|carton|drum|counter|bench$|base|plate|mix|open|hole|pil|beam|lrail|vice|rose|big|oak|spool|reels|bx|globe|shade)/;
  for (const [key, list] of Object.entries(sets)) {
    let nv = 0, nf = 0; for (const i of list) { nv += P[I[i * 6]].nv; nf += P[I[i * 6]].nf; }
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), chart = new Float32Array(nv * 4), lm = new Uint16Array(nv * 2), tint = new Uint8Array(nv * 4), slide = key === 'doors' ? new Float32Array(nv * 4) : null, idx = new Uint32Array(nf * 3), ci = []; let v = 0, f = 0;
    for (const i of list) {
      const p = P[I[i * 6]], m = M.subarray(i * 12, i * 12 + 12), ox = I[i * 6 + 1], oy = I[i * 6 + 2], own = I[i * 6 + 5], sd = C[i * 4 + 3];
      const c = [m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8], m[2] * m[9] - m[1] * m[10], m[0] * m[10] - m[2] * m[8], m[1] * m[8] - m[0] * m[9], m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4]], sg = m[0] * c[0] + m[1] * c[1] + m[2] * c[2] < 0 ? -1 : 1;   // cofactors turn normals
      for (let j = 0; j < p.nv; j++) {
        const x = p.lo[0] + p.ext[0] * p.V[j * 3] / 65535, y = p.lo[1] + p.ext[1] * p.V[j * 3 + 1] / 65535, z = p.lo[2] + p.ext[2] * p.V[j * 3 + 2] / 65535, a = v + j;
        pos[a * 3] = m[0] * x + m[1] * y + m[2] * z + m[3]; pos[a * 3 + 1] = m[4] * x + m[5] * y + m[6] * z + m[7]; pos[a * 3 + 2] = m[8] * x + m[9] * y + m[10] * z + m[11];
        const nx = p.N[j * 3], ny = p.N[j * 3 + 1], nz = p.N[j * 3 + 2]; let X = (c[0] * nx + c[1] * ny + c[2] * nz) * sg, Y = (c[3] * nx + c[4] * ny + c[5] * nz) * sg, Z = (c[6] * nx + c[7] * ny + c[8] * nz) * sg; const l = 127 / (Math.hypot(X, Y, Z) || 1);
        const k = p.K[j] * 12, T = p.T, cu = p.C[j * 2] / 65535, cv = p.C[j * 2 + 1] / 65535, fl = T[k + 10], mine = own && fl % 2 === 1;
        nor[a * 4] = X * l; nor[a * 4 + 1] = Y * l; nor[a * 4 + 2] = Z * l; nor[a * 4 + 3] = T[k + 6];
        chart[a * 4] = cu * T[k]; chart[a * 4 + 1] = cv * T[k + 1]; chart[a * 4 + 2] = fl >= 2 ? T[k] : -T[k]; chart[a * 4 + 3] = T[k + 1];
        lm[a * 2] = (ox + T[k + 2] + .5 + cu * (T[k + 4] - 1)) / H.size * 65535; lm[a * 2 + 1] = (oy + T[k + 3] + .5 + cv * (T[k + 5] - 1)) / H.size * 65535;
        tint[a * 4] = mine ? C[i * 4] : T[k + 7]; tint[a * 4 + 1] = mine ? C[i * 4 + 1] : T[k + 8]; tint[a * 4 + 2] = mine ? C[i * 4 + 2] : T[k + 9]; tint[a * 4 + 3] = (sd + T[k + 11] * 255) & 255;
        if (slide) { slide[a * 4] = m[2]; slide[a * 4 + 1] = m[6]; slide[a * 4 + 2] = m[10]; slide[a * 4 + 3] = I[i * 6 + 4] - 1; }
      }
      const F = p.F, L = p.nf * 3; if (sg > 0) for (let j = 0; j < L; j++) idx[f + j] = F[j] + v; else for (let j = 0; j < L; j += 3) { idx[f + j] = F[j] + v; idx[f + j + 1] = F[j + 2] + v; idx[f + j + 2] = F[j + 1] + v; }
      if (key !== 'front' && CASTS.test(p.name)) for (let j = 0; j < L; j += 3) { const k = p.K[F[j]] * 12, a = p.T[k], b = p.T[k + 1]; if (a * b > .02 && Math.max(a, b) > .25) ci.push(idx[f + j], idx[f + j + 1], idx[f + j + 2]); }
      v += p.nv; f += L;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aNor', new THREE.BufferAttribute(nor, 4)); g.setAttribute('aChart', new THREE.BufferAttribute(chart, 4)); g.setAttribute('aLm', new THREE.BufferAttribute(lm, 2, true)); g.setAttribute('aTint', new THREE.BufferAttribute(tint, 4, true)); if (slide) g.setAttribute('aSlide', new THREE.BufferAttribute(slide, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); out[key] = g;
    if (ci.length) { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position); if (slide) c.setAttribute('aSlide', g.attributes.aSlide); c.setIndex(ci); c.boundingSphere = g.boundingSphere; cast.push({ key, geo: c }); }
  }
  return { sets: out, cast, size: H.size, density: H.density };
}
