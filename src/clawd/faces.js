// Faces. Every part of a face (eye, brow, mouth, tear) is one instanced mesh for all toys. An emotion is a small json: which parts, where, how bent.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RIG } from './rig.glsl.js';
import { extraParts } from './parts.js';
import { LIVE, bodyOf } from './living.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const INK = [0.020, 0.011, 0.008], WHITE = [0.93, 0.90, 0.84], RED = [0.80, 0.16, 0.17], MOUTH = [0.075, 0.012, 0.010], WATER = [0.42, 0.75, 0.90], HEART = [0.75, 0.05, 0.12];
const col = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// colour, roughness, glow, kind: 0 plain, 1 glass eye, 2 highlight that follows the lid, 3 thread, 4 open mouth with a painted tongue, 5 laughing mouth, 6 felt, 7 mirrored lamp, 8 pupil on a white eye, 9 its highlight
const MAT = { clawd_ink: [INK, 0.42, 0, 3], clawd_shine: [[1, 1, 1], 0.3, 0.75, 0], clawd_white: [WHITE, 0.45, 0.04, 0], clawd_tongue: [RED, 0.55, 0, 0], clawd_mouth: [MOUTH, 0.6, 0, 4], clawd_water: [WATER, 0.08, 0.10, 0], clawd_heart: [HEART, 0.3, 0, 0], clawd_tongue_line: [col(0xB8424E), 0.6, 0, 0], clawd_blush: [col(0xEE8C7C), 0.8, 0, 0] };
const EYE = { rx: 0.052, ry: 0.092, rz: 0.034 };
const baseName = (n) => /^(eyeChevron|eyeSpiral)_/.test(n) ? n : n.replace(/_[LR]$/, '');

export async function loadFaces(url, shared) {
  const [gltf, index] = await Promise.all([new GLTFLoader().loadAsync(url + 'clawd.glb'), fetch(url + 'emotions/index.json').then(r => r.json())]);
  const emotions = {}; await Promise.all(index.emotions.map(async n => { emotions[n] = await fetch(`${url}emotions/${n}.json`).then(r => r.json()); }));
  const short = (o) => o.name.replace(/^Clawd_/, ''); let face = null; gltf.scene.traverse(o => { if (short(o) === 'face') face = o; });
  const types = {};
  const empty = () => ({ p: [], n: [], c: [], m: [], i: [], morph: [] });
  const add = (B, geo, off, mat, names, scale = null) => {
    const b = B.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, [c, ro, gl, kind] = mat, mo = geo.morphAttributes.position || [];
    for (let v = 0; v < P.count; v++) { B.p.push(P.getX(v) + off.x, P.getY(v) + off.y, P.getZ(v) + off.z); B.n.push(N.getX(v), N.getY(v), N.getZ(v)); B.c.push(...c); B.m.push(ro, gl, kind); names.forEach((nm, k) => { const a = geo.userData.names ? mo[geo.userData.names.indexOf(nm)] : null; (B.morph[k] ||= []).push(...(a ? [a.getX(v), a.getY(v), a.getZ(v)] : [0, 0, 0])); }); }
    const I = geo.index; for (let k = 0; k < I.count; k++) B.i.push(I.getX(k) + b);
  };
  const ball = (rx, ry, rz, a, b) => { const g = new THREE.SphereGeometry(1, a, b); const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const n = new THREE.Vector3(P.getX(i) / rx, P.getY(i) / ry, P.getZ(i) / rz).normalize(); N.setXYZ(i, n.x, n.y, n.z); P.setXYZ(i, P.getX(i) * rx, P.getY(i) * ry, P.getZ(i) * rz); } return g; };
  for (const o of face.children) {
    const name = short(o), type = baseName(name); if (types[type] || type === 'blush') continue;
    const B = empty(), subs = [], meshes = []; o.traverse(c => { if (c !== o) subs.push(c); if (c.isMesh) meshes.push(c); });
    const names = Object.keys(meshes.find(m => m.morphTargetDictionary)?.morphTargetDictionary || {}).slice(0, 6);
    if (type === 'eye') {                       // a glass safety eye: dome, a big light upper left, a small one lower right
      const g = ball(EYE.rx, EYE.ry, EYE.rz, 28, 18), P = g.attributes.position, d = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) d[i * 3 + 1] = -0.9 * Math.max(0, P.getY(i)); g.morphAttributes.position = [new THREE.BufferAttribute(d, 3)]; g.userData.names = ['lid']; names.length = 0; names.push('lid');
      add(B, g, { x: 0, y: 0, z: -0.004 }, [[0.004, 0.0028, 0.0024], 0.07, 0, 1], names); add(B, ball(0.0175, 0.0205, 0.009, 14, 9), { x: -0.0150, y: 0, z: 0.0245 }, [[1, 1, 1], 0.25, 0.85, 2], names); add(B, ball(0.0085, 0.0095, 0.006, 10, 7), { x: 0.0175, y: -0.039, z: 0.0245 }, [[1, 0.93, 0.86], 0.25, 0.55, 0], names);
    } else for (const m of meshes) {
      const n = short(m); if (type === 'mouth_fill' && n.endsWith('_tongue')) continue;
      m.geometry.userData.names = m.morphTargetDictionary ? Object.entries(m.morphTargetDictionary).sort((a, b) => a[1] - b[1]).map(e => e[0]) : null;
      let mat = MAT[m.material.name] || MAT.clawd_ink; if (type === 'eyeWhite' && n.endsWith('_dot')) mat = [[0.004, 0.003, 0.003], 0.1, 0, 8]; if (type === 'eyeStar' && !n.endsWith('_hl')) mat = [[1.0, 0.56, 0.07], 0.22, 0.95, 0]; const off = m === o ? { x: 0, y: 0, z: 0 } : m.position.clone(); if (/^mouth_|^tongue/.test(type)) off.z += 0.004; add(B, m.geometry, off, mat, names);
    }
    if (type === 'eyeWhite') { names.push('px', 'py', 'pup'); add(B, ball(0.0105, 0.0125, 0.004, 12, 8), { x: -0.0105, y: 0.0135, z: 0.030 }, [[1, 1, 1], 0.25, 0.8, 9], names); }       // the pupil can wander and grow
    types[type] = { name: type, B, names, bent: /^(brow|mouth_line|eyeArc|eyeChevron)/.test(type) };
  }
  // the tongue lies inside the open mouth and moves with its shape
  { const T = types.mouth_fill; T.tongue = true; }
  // a loose woollen thread on the top seam
  { const c = new THREE.CatmullRomCurve3([[0, -0.03, 0], [0.004, 0.02, 0.004], [0.03, 0.062, 0.014], [0.072, 0.066, 0.020], [0.086, 0.030, 0.016], [0.058, 0.012, 0.010], [0.046, 0.042, 0.022], [0.082, 0.082, 0.030]].map(p => new THREE.Vector3(p[0] * 1.5, p[1] * 1.5, p[2] * 1.5))), g = new THREE.TubeGeometry(c, 40, 0.0090, 6); const B = empty(); add(B, g, { x: 0, y: 0, z: 0 }, [[0.80, 0.30, 0.14], 0.7, 0, 3], []); types.thread = { name: 'thread', B, names: [] }; }
  const rest = {}; for (const o of face.children) rest[short(o)] = o.position.clone();
  for (const [name, X] of Object.entries(extraParts())) { const B = empty(), names = X.names || []; for (const q of X.pieces) add(B, q.g, { x: 0, y: 0, z: 0 }, [q.c, q.r, q.e, q.k], names); types[name] = { name, B, names }; const at = new THREE.Vector3(X.at[0], X.at[1], 0.002); rest[name] = at; rest[name + '_R'] = at; rest[name + '_L'] = at.clone().setX(-at.x); }
  const group = new THREE.Group(), MAX = 600;
  for (const T of Object.values(types)) {
    const g = new THREE.InstancedBufferGeometry(), F = (a, s) => new THREE.Float32BufferAttribute(a, s); g.setAttribute('position', F(T.B.p, 3)); g.setAttribute('normal', F(T.B.n, 3)); g.setAttribute('aCol', F(T.B.c, 3)); g.setAttribute('aMat', F(T.B.m, 3)); T.names.forEach((_, k) => g.setAttribute('aM' + k, F(T.B.morph[k], 3))); g.setIndex(T.B.i);
    T.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); T.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); T.c = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); for (const [k, x] of [['iA', T.a], ['iB', T.b], ['iC', T.c]]) { x.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, x); }
    T.mesh = new THREE.Mesh(g, faceMaterial(shared, T.name)); T.mesh.frustumCulled = false; T.mesh.receiveShadow = true; T.mesh.renderOrder = 1; T.n = 0; group.add(T.mesh); delete T.B;
  }
  // ---- acting: one face, or two faces with k between them. Parts they share are bent into each other; eyes and mouths of another kind change while they are shut.
  const LOOK = { eye: 0.035, brow: 0.028, mouth: 0.018, tongue: 0.018, tooth: 0.018, lip: 0.018, ghost: 0.018, glint: 0.035, mirror: 0.035, wet: 0.035, sparks: 0 }, lookOf = (n) => LOOK[n.match(/^(eye|brow|mouth|tongue|tooth|lip|ghost|glint|mirror|wet|sparks)/)?.[1]] ?? 0.012;
  const cache = {}; for (const [n, e] of Object.entries(emotions)) cache[n] = Object.entries(e.parts || {}).filter(([p]) => rest[p]).map(([p, s]) => { const sc = s.s ?? 1, [sx, sy] = Array.isArray(sc) ? sc : [sc, sc]; return { part: p, type: baseName(p), kind: p.startsWith('blush') ? 'blush' : p.startsWith('eye') ? 'eye' + p.slice(-1) : p.startsWith('mouth') ? 'mouth' : /^(tongue|tooth|lip|ghost|note)/.test(p) ? 'oral' : /^(glint|mirror|wet)/.test(p) ? 'onEye' : 'extra', look: lookOf(p), z: rest[p].z, x: s.x ?? rest[p].x, y: s.y ?? rest[p].y, rot: (s.rot ?? 0) * Math.PI / 180, sx, sy, morph: s.morph || {} }; });
  const out = { eyes: [-0.17, 0.06, 0.17, 0.06], r: [0.052, 0.092], mouth: [0, -0.075], wide: 1, glass: 0, blush: 0 };      // glass: which eyes are real eyes that sit in a hollow, 1 left + 2 right
  function begin() { for (const T of Object.values(types)) T.n = 0; }
  function put(T, toy, x, y, rot, sx, sy, z, mo) { const i = T.n++; if (i >= MAX) return; T.a.array.set([toy, x, y, rot], i * 4); T.b.array.set([sx, sy, z, 0], i * 4); const c = T.c.array, b = T.b.array; c[i * 4] = mo[0] || 0; c[i * 4 + 1] = mo[1] || 0; c[i * 4 + 2] = mo[2] || 0; c[i * 4 + 3] = mo[3] || 0; b[i * 4 + 3] = (mo[4] || 0) + 2 * Math.round((mo[5] || 0) * 100); }
  const mo = new Float32Array(6), CALM = { morph: {} };
  const alive = (name, t, seed) => { const base = cache[name], f = LIVE[name]; if (!f) return base; const P = {}, L = base.map(p => (P[p.part] = { ...p, morph: { ...p.morph } })); f(P, t, seed); return L; };
  // one mouth shuts to a small line before another kind of mouth opens
  function mouths(a, b, k, dot) { const T = types.mouth_line, c = k < 0.5 ? smooth(0.40, 0, k) : smooth(0.60, 1, k), p = k < 0.5 ? a : b, x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k); mo.fill(0);
    if (p.type === 'mouth_line' || c < 0.02) { const own = p.type === 'mouth_line' ? c : 0; T.names.forEach((n, i) => { mo[i] = own * (p.morph[n] || 0) + (n === 'flat' ? 1 - own : 0); }); dot(T, x, y, p.rot * own, lerp(0.52, p.sx, own), lerp(0.9, p.sy, own), p.z); }
    else { const M = types[p.type]; M.names.forEach((n, i) => { mo[i] = (p.morph[n] || 0) * c; }); dot(M, x, y, p.rot * c, p.sx * lerp(0.62, 1, smooth(0, 0.7, c)), p.sy * lerp(0.13, 1, c), p.z); } }
  function draw(toy, nameA, nameB, k, look, blink, fx, visible, t = 0, seed = 0) {       // fx = { x, w, y }: the face squeezed into half a toy while it splits
    const known = (n) => cache[n] ? n : 'neutral', still = !visible, get = (n) => still ? cache[known(n)] : alive(known(n), t, seed), A = get(nameA), B = nameB && k > 0 && nameB !== nameA ? get(nameB) : null; if (!B) k = 0;
    out.blush = 0; out.glass = 0; let round = false; const seen = (L, p) => L && L.find(q => q.part === p.part), other = (L, p) => L && L.find(q => q.kind === p.kind);
    const mA = B && A.find(p => p.kind === 'mouth'), mB = B && B.find(p => p.kind === 'mouth'), swap = mA && mB && mA.part !== mB.part;
    const one = (p, q, w, first) => {
      if (swap && p.kind === 'mouth') { if (first) mouths(mA, mB, k, (T, x, y, rot, sx, sy, z) => { x = (x + look[0] * p.look) * fx.w + fx.x; y += look[1] * p.look * 0.8; out.mouth[0] = x; out.mouth[1] = y + 0.52; out.wide = clamp(sy * (T.name === 'mouth_scream' ? 1.5 : 1), 1, 2.6); if (visible) put(T, toy, x, y + 0.52, rot, sx * fx.w, sy, z, mo); }); return; }                                 // w = presence of p
      let x = p.x, y = p.y, rot = p.rot, sx = p.sx, sy = p.sy, amount = 1; const T = types[p.type]; if (T) for (let i = 0; i < T.names.length; i++) mo[i] = p.morph[T.names[i]] || 0;
      if (q) { x = lerp(x, q.x, k); y = lerp(y, q.y, k); rot = lerp(rot, q.rot, k); sx = lerp(sx, q.sx, k); sy = lerp(sy, q.sy, k); if (T) for (let i = 0; i < T.names.length; i++) mo[i] = lerp(mo[i], q.morph[T.names[i]] || 0, k); }
      else if (B) {
        const o = other(first ? B : A, p); if (o) { if (first ? k >= 0.5 : k < 0.5) return; const e = Math.abs(2 * k - 1), kk = first ? k : 1 - k; x = lerp(x, o.x, kk); y = lerp(y, o.y, kk); sy *= Math.max(0.10, smooth(0, 0.30, e)); }
        else { amount = p.kind === 'oral' || p.kind === 'onEye' ? smooth(0.55, 1, w) : smooth(0.15, 0.85, w); if (amount < 0.02) return; if (p.kind !== 'blush') { sx *= amount; sy *= amount; } }
      }
      if (p.kind === 'blush') { out.blush = Math.max(out.blush, amount * sx); return; } if (p.kind === 'onEye') { sy *= 1 - blink; if (blink > 0.9) return; }
      if (p.type === 'eyeWhite') { mo[0] = clamp(mo[0] + look[0] * 0.55, -1.05, 1.05); mo[1] = clamp(mo[1] + look[1] * 0.6, -1.05, 1.05); }
      const eye = p.kind.startsWith('eye'); if (eye && !/Arc|Chevron/.test(p.type)) sy *= Math.max(0.08, 1 - blink);
      x += look[0] * p.look; y += look[1] * p.look * 0.8; x = x * fx.w + fx.x; sx *= fx.w;
      if (eye) { const i = p.kind === 'eyeL' ? 0 : 2; out.eyes[i] = x; out.eyes[i + 1] = y + 0.52; const arc = /Arc|Chevron/.test(p.type), solid = p.type === 'eye' || p.type === 'eyeWhite'; if (solid) out.glass += i ? 2 : 1; if (solid || !round) { out.r[0] = (arc ? 0.060 : p.type === 'eyeWhite' ? 0.074 : EYE.rx) * Math.max(sx, 0.4); out.r[1] = (arc ? 0.048 : p.type === 'eyeWhite' ? 0.098 : EYE.ry) * clamp(sy, 0.22, 2); } round ||= solid; }
      if (p.kind === 'mouth') { out.mouth[0] = x; out.mouth[1] = y + 0.52; out.wide = clamp(sy * (p.type === 'mouth_scream' ? 1.5 : 1), 1, 2.6); }
      if (visible) put(T, toy, x, y + 0.52, rot, sx, sy, p.z, mo);
    };
    for (const p of A) one(p, seen(B, p), 1 - k, true); if (B) for (const p of B) if (!seen(A, p)) one(p, null, k, false);
    return out;
  }
  function end() { for (const T of Object.values(types)) { T.mesh.geometry.instanceCount = Math.min(T.n, MAX); T.mesh.visible = T.n > 0; if (T.n) for (const x of [T.a, T.b, T.c]) { x.clearUpdateRanges?.(); x.addUpdateRange?.(0, T.n * 4); x.needsUpdate = true; } } }
  const thread = (toy, x, flip) => { mo.fill(0); put(types.thread, toy, x, 0.885, 0, flip, 1, -0.06, mo); };
  return { group, emotions, begin, draw, end, thread };
}

const programs = {};
function faceMaterial(U, name) {
  const type = name === 'eye' || name === 'eyeWhite' || name === 'mouth_scream' ? name : 'other'; if (programs[type]) return programs[type];
  const m = new THREE.MeshStandardMaterial({ roughness: 0.4 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 iA, iB, iC; attribute vec3 aCol, aMat; ${[0, 1, 2, 3, 4, 5].map(k => `attribute vec3 aM${k};`).join(' ')} varying vec3 vCol, vM, vLamp, vSpec, vO; varying float vCut;\n` + RIG)
      .replace('#include <beginnormal_vertex>', /* glsl */`gToy = int(iA.x + .5); vec4 S9 = tx(9), S13 = tx(13), S14 = tx(14); vec3 q = position; float w5 = floor(iB.w * .5) * .01, w4 = iB.w - floor(iB.w * .5) * 2.; vec2 hl = vec2(0.);
        ${[0, 1, 2, 3, 4, 5].map(k => `q += aM${k} * ${['iC.x', 'iC.y', 'iC.z', 'iC.w', 'w4', 'w5'][k]};`).join(' ')}
        vO = position; if (aMat.z > 1.5 && aMat.z < 2.5) { float lid = ${type === 'eye' ? 'iC.x' : '0.'}; q.y = position.y * min(1., iB.x / max(iB.y, .05)) + min(.0414, .092 * (1. - .9 * lid) - .0202); }
        { vec3 dl = vec3(tx(15).w + tx(16).x + tx(16).y, tx(16).z + tx(16).w + tx(17).x, tx(17).y + tx(17).z + tx(17).w); float a0 = dot(tx(15).rgb, vec3(1.)); hl = vec2(dot(dl, vec3(tx(0).x, tx(1).x, tx(2).x)), dot(dl, vec3(tx(0).y, tx(1).y, tx(2).y))) / (length(dl) + a0 * .4 + .25); }       // the highlights lean toward the lamps
        ${type === 'eye' ? 'if (aMat.z > 1.5 && aMat.z < 2.5) q.xy += hl * vec2(.0085, .0065); else if (aMat.y > .5) q.xy -= hl * vec2(.0050, .0045);' : ''}
        ${type === 'eyeWhite' ? `if (aMat.z > 7.5) { float g = aMat.z > 8.5 ? smoothstep(.12, .55, iC.z) * 1.05 : max(0., 1. + 1.6 * iC.z); q.xy = q.xy * g + iC.xy * vec2(.026, .034) + (aMat.z > 8.5 ? hl * .004 : vec2(0.)); float dome = 1. - dot(q.xy / vec2(.067, .091), q.xy / vec2(.067, .091)); q.z = .033 * sqrt(max(dome, 0.)) + (aMat.z > 8.5 ? .0060 : .0012) + (position.z - .030) * (g > .02 ? .30 : 0.); if (dome < 0.) q.z = -.01; }` : ''}
        if (aMat.z > 3.5 && aMat.z < 4.5) vO = q; float ca = cos(iA.w), sa = sin(iA.w); q.xy *= iB.xy; q.xy = mat2(ca, sa, -sa, ca) * q.xy; vec3 nn = normalize(normal / vec3(iB.xy, 1.)); nn.xy = mat2(ca, sa, -sa, ca) * nn.xy;
        vec2 bx = max(abs(iA.yz + q.xy - vec2(0., .52)) - vec2(.334, .204), 0.); float fz = .114 + sqrt(max(.166 * .166 - dot(bx, bx), 0.)) + .004;       // stays on the rounded front
        vec3 P = vec3(iA.yz + q.xy, fz + iB.z + q.z + tx(12).w * .02 ${type === 'eye' || type === 'eyeWhite' ? '- .008' : '+ .003'}); P = mood(P) * vec3(S9.x, S9.y, S9.x); vCut = 1.; if (S14.w > .5) vCut = S13.x - dot(P.xz, S13.zw); if (S14.w > .5 || S13.y > .001 || S14.x < .9999) splitWarp(P, S13, S14);
        vec3 wp = toWorld(P), objectNormal = dirWorld(nn); vCol = aCol; vM = aMat; if (aMat.z > 6.5 && aMat.z < 7.5) vM.y *= .25 + .75 * smoothstep(.02, .30, dot(tx(15).rgb, vec3(.33))); vLamp = lamps(objectNormal) * crowd(objectNormal); { vec3 rr = reflect(normalize(wp - cameraPosition), objectNormal), dl = vec3(tx(15).w + tx(16).x + tx(16).y, tx(16).z + tx(16).w + tx(17).x, tx(17).y + tx(17).z + tx(17).w); vSpec = tx(15).rgb * .45 * pow(max(dot(rr, normalize(dl + 1e-5)), 0.), 40.) + lamps(rr) * .004; }`)
      .replace('#include <begin_vertex>', 'vec3 transformed = wp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol, vM, vLamp, vSpec, vO; varying float vCut; uniform float uShine;')
      .replace('#include <clipping_planes_fragment>', 'if (vCut < 0.) discard; vec3 fc = vCol; float thread = step(2.5, vM.z) * step(vM.z, 3.5);')
      .replace('#include <color_fragment>', `if (vM.z > .5 && vM.z < 1.5) fc = mix(fc, vec3(.045, .015, .007), smoothstep(.01, -.085, vO.y) * smoothstep(.0, .03, vO.z) * .8); if (vM.z > 3.5 && vM.z < 4.5) { vec2 g = (vO.xy - vec2(.002, -.040)) / vec2(${name === 'mouth_scream' ? '.030, .024' : '.046, .030'}); float k = smoothstep(1.05, .9, length(g)); fc = mix(fc, mix(vec3(.62, .10, .11), vec3(.86, .24, .22), smoothstep(-.6, .7, g.y)) * (1. - .35 * smoothstep(.10, .0, abs(g.x)) * step(-.5, g.y)), k); fc *= mix(1., .35, smoothstep(-.02, .035, vO.y)); } if (vM.z > 4.5 && vM.z < 5.5) { float top = .012 + 1.55 * vO.x * vO.x; vec2 g = (vO.xy - vec2(.004, -.072)) / vec2(.056, .040); float w = fwidth(vO.y) + .0004, k = smoothstep(1. + w * 20., 1. - w * 20., length(g)), tee = smoothstep(top - .021 - w, top - .021 + w, vO.y + .012); fc *= mix(1.25, .45, smoothstep(-.05, .02, vO.y)); fc = mix(fc, mix(vec3(.62, .10, .11), vec3(.90, .27, .24), smoothstep(-.4, .8, g.y)) * (1. - .30 * smoothstep(.10, .0, abs(g.x)) * step(-.3, g.y)), k); fc = mix(fc, vec3(.95, .91, .84) * mix(.72, 1., smoothstep(top - .02, top + .004, vO.y + .010)), tee); } if (vM.z > 5.5 && vM.z < 6.5) { float a = sin(vO.x * 610. + sin(vO.y * 370.) * 2.) * sin(vO.y * 540. + sin(vO.x * 290.) * 2.), b = sin((vO.x + vO.y) * 1400. + a * 3.); fc *= .93 + .09 * a + .05 * b; } fc *= 1. + thread * .5 * sin((vO.x + vO.y * .6) * 900.); diffuseColor.rgb = fc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vM.x, .7, thread);')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance += vLamp;')
      .replace('#include <emissivemap_fragment>', 'if (vM.z > 5.5 && vM.z < 6.5) { float e = 1. - saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += fc * .35 * e * e * vLamp; } totalEmissiveRadiance += fc * vM.y * uShine + vSpec * (1. - smoothstep(.08, .5, roughnessFactor));');
  };
  m.customProgramCacheKey = () => 'face' + type; return programs[type] = m;
}
