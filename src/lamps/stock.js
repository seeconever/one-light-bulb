// Which lamp hangs where, and the light wave: every lamp wakes when the pulse in the cords reaches it (timeline.wakeAt / lampOn).
import * as THREE from 'three';
import { BEATS, SOCKET, loopT, clamp, smooth, hsh, wakeAt, lampOn, bulbOn, DURATION } from '../timeline.js';
import { LAMP_HOOKS, SHELF_SPOTS } from '../shop/spots.js';
import { builder } from './kit.js';
import { HANG, ARM, STAND, FLOOR } from './designs.js';

const DIE = 0.055;      // seconds a filament needs to go dark
export const glow = (x, y, z, t) => { t = loopT(t); return t < BEATS.dark ? lampOn(x, y, z, t) : t < BEATS.dark + 0.6 ? Math.exp(-(t - BEATS.dark) / DIE) * (1 - smooth(0.3, 0.6, t - BEATS.dark)) : 0; };
// the filament keeps a red memory after the light is gone
export const filament = (t) => { t = loopT(t); if (t < BEATS.dark) return bulbOn(t); const a = t - BEATS.dark; return (Math.exp(-a * 16) * .92 + .08 * Math.exp(-a * 3.2)) * (1 - smooth(.75, 1.15, a)); };
const GOLD = new THREE.Color('#ffb04a');

export function createStock(mat, { only = null } = {}) {
  const group = new THREE.Group(), items = []; group.name = 'lamps';
  const fam = (q) => Object.entries(HANG).filter(([, d]) => q.includes(d.size)).map(([k]) => k), bag = {};
  // deal the designs like cards: every kind is used before one comes back, never twice side by side
  const deal = (key, list, i) => { const b = bag[key] ||= []; if (!b.length) b.push(...list.map((k, j) => [hsh(j + i * 17, 90 + key.length), k]).sort((a, c) => a[0] - c[0]).map(a => a[1])); return b.pop(); };
  LAMP_HOOKS.forEach((h, i) => { const big = h.kind === 'rail' && h.r > 0.6, k = h.kind === 'arm' ? 'arm' : h.kind === 'gallery' ? 'gal' : big ? 'big' : 'small', d = deal(k, k === 'arm' ? Object.keys(ARM) : k === 'gal' ? fam(['tall']).concat('lily', 'globe', 'silkBell', 'cutGlobe', 'moravian') : k === 'big' ? fam(['big']).concat('factory', 'holophane', 'pleatDrum', 'copperBell') : fam(['any', 'tall']).concat('wisteria', 'geoCone', 'scales'), i); items.push({ d, set: k === 'arm' ? ARM : HANG, at: h, i, kind: h.kind }); });
  SHELF_SPOTS.forEach((s, i) => { const tall = s.h > 4, d = tall ? Object.keys(FLOOR)[i % 2] : deal('stand', Object.keys(STAND).filter(k => s.r > .5 || !['tiffany'].includes(k)), i); items.push({ d, set: tall ? FLOOR : STAND, at: s, i: i + 500, kind: tall ? 'floor' : 'stand' }); });

  const kinds = new Map(); let tris = 0; const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), box = new THREE.Box3(), hv = new THREE.Vector3();
  for (const it of items) { const key = it.d; if (only && !only.includes(key)) continue; if (!kinds.has(key)) { const B = builder(); it.set[key].make(B); kinds.set(key, { geo: B.done(), list: [], core: B.core }); } kinds.get(key).list.push(it); }
  for (const [key, K] of kinds) {
    box.makeEmpty(); for (const g of [K.geo.body, K.geo.glass]) if (g) { g.computeBoundingBox(); box.union(g.boundingBox); } const R = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z), H = box.max.y - box.min.y, mid = (box.max.y + box.min.y) / 2;
    K.meshes = ['body', 'glass'].filter(k => K.geo[k]).map(k => { const g = K.geo[k], n = K.list.length, o = new THREE.InstancedMesh(g, mat[k], n); o.name = key; o.frustumCulled = false; o.castShadow = k === 'body'; o.receiveShadow = k === 'body'; if (k === 'glass') o.renderOrder = 4; tris += g.index.count / 3 * n; return o; });
    const tint = new Float32Array(K.list.length * 3), st = new Float32Array(K.list.length * 4); K.st = new THREE.InstancedBufferAttribute(st, 4); K.st.setUsage(THREE.DynamicDrawUsage); for (const o of K.meshes) { o.geometry.setAttribute('iTint', new THREE.InstancedBufferAttribute(tint, 3)); o.geometry.setAttribute('iA', K.st); group.add(o); }
    K.list.forEach((it, j) => {
      const A = it.at, c = new THREE.Color(A.hex), hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h + (hsh(it.i, 11) - .5) * .035, hsl.s * (.88 + .12 * hsh(it.i, 12)), Math.min(.80, hsl.l * (.95 + .22 * hsh(it.i, 13)))); it.color = c; tint.set([c.r, c.g, c.b], j * 3); st[j * 4 + 1] = hsh(it.i, 14); st[j * 4 + 2] = .35 + .65 * hsh(it.i, 15);
      it.mesh = K; it.j = j; it.wake = wakeAt(...A.lamp); it.yaw = hsh(it.i, 16) * 6.283; it.tilt = [(hsh(it.i, 17) - .5) * .05, (hsh(it.i, 18) - .5) * .05];
      if (it.kind === 'rail' || it.kind === 'gallery') { it.s = Math.min(A.r / R, A.h / H) * (.93 + .07 * hsh(it.i, 19)); it.top = A.lamp[1] - mid * it.s; it.len = A.hook[1] - it.top; it.s0 = it.s; }
      else if (it.kind === 'arm') { it.s = 1; it.ry = Math.atan2(A.lamp[0] - A.hook[0], A.lamp[2] - A.hook[2]); it.base = [A.hook[0], A.lamp[1] - .6, A.hook[2]]; }
      else { it.s = Math.min(1.35, A.r / R * 1.05, A.h / H); it.ry = A.ry + (hsh(it.i, 20) - .5) * .5; it.base = A.p; }
      const a = hsh(it.i, 21) * 6.283; it.dir = [Math.cos(a), Math.sin(a)]; it.w = Math.sqrt(9.81 * 4 / Math.max(1.2, (it.len || 1) + .6)); it.amp = .10 / Math.sqrt(Math.max(1, it.len || 1)) * (.7 + .6 * hsh(it.i, 22)); it.nb = 1 + Math.floor(hsh(it.i, 23) * 3);
    });
  }
  // the pendulum: a breath of air all the time (whole cycles per loop) and a push when the light arrives
  // the shop feels it when somebody lands: the lamps near him nod, the ones near the top when the tower arrives
  const KICKS = [[BEATS.hop1 + .27, 0, .010], [BEATS.hop2 + .33, 0, .020], [BEATS.hop3 + .39, 0, .055], [BEATS.topArrive, 15.5, .045], [BEATS.click, 15.5, .030]], nod = (it, t) => { let k = 0; const [x, y, z] = it.at.hook; for (const [t0, h, amp] of KICKS) { const a = t - t0 - .02 * Math.hypot(x, z); if (a > 0) k += amp * Math.exp(-((x * x + z * z) / 90) - Math.abs(y - (it.len || 0) - h) * .05) * (1 - Math.exp(-a * 14)) * Math.exp(-a * 1.1) * Math.sin(a * it.w * 1.3); } return k * (1 - smooth(DURATION - 1, DURATION, t)); };
  const swing = (it, t) => { const a = t - it.wake, k = a > 0 ? it.amp * (1 - Math.exp(-a * 12)) * Math.exp(-a * .85) * Math.sin(a * it.w) * (1 - smooth(DURATION - 1, DURATION, t)) : 0, n = nod(it, t), b = .006 * Math.sin(6.2832 * (it.nb * 2 * t / DURATION + hsh(it.i, 24))); return [(k + n) * it.dir[0] + b * it.dir[1], (k + n) * it.dir[1] - b * it.dir[0]]; };
  const place = (it, t, out) => {      // world matrix of a lamp
    if (it.len !== undefined) { const s = swing(it, t); hv.set(...it.at.hook); q.setFromEuler(e.set(s[0], 0, s[1])); q2.setFromEuler(e.set(it.tilt[0], it.yaw, it.tilt[1])); v.set(0, -it.len, 0).applyQuaternion(q).add(hv); return out.compose(v, q.multiply(q2), m2s(it.s)); }
    q.setFromEuler(e.set(0, it.ry, 0)); return out.compose(v.set(...it.base), q, m2s(it.s));
  };
  const sv = new THREE.Vector3(), m2s = (s) => sv.set(s, s, s);

  // ---- a soft halo of lit dust round every lamp
  const all = items.filter(it => it.mesh), hg = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(2, 2); hg.index = p.index; hg.setAttribute('position', p.attributes.position); } hg.instanceCount = all.length;
  const hp = new THREE.InstancedBufferAttribute(new Float32Array(all.length * 4), 4), hc = new THREE.InstancedBufferAttribute(new Float32Array(all.length * 4), 4); hp.setUsage(THREE.DynamicDrawUsage); hc.setUsage(THREE.DynamicDrawUsage); hg.setAttribute('hP', hp); hg.setAttribute('hC', hc);
  const halo = new THREE.Mesh(hg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `attribute vec4 hP, hC; varying vec2 vQ; varying vec3 vC; void main() { vQ = position.xy; vC = hC.rgb * hC.a; vec4 p = viewMatrix * vec4(hP.xyz, 1.); p.xy += position.xy * hP.w; p.z += hP.w * .22; gl_Position = hC.a < .001 ? vec4(2., 2., 2., 1.) : projectionMatrix * p; }`, fragmentShader: `varying vec2 vQ; varying vec3 vC; void main() { float r = length(vQ), k = exp(-r * r * 4.5) * smoothstep(1., .55, r); gl_FragColor = vec4(vC * k, 1.); }` })); halo.frustumCulled = false; halo.renderOrder = 6; group.add(halo);

  function update(t) {
    t = loopT(t); all.forEach((it, i) => {
      const L = it.at.lamp, on = glow(...L, t), K = it.mesh, a = t - it.wake; place(it, t, m); for (const o of K.meshes) o.setMatrixAt(it.j, m); K.st.array[it.j * 4] = on; K.st.array[it.j * 4 + 3] = a > 0 ? Math.exp(-a * 4.5) : 0;
      v.set(...K.core.slice(0, 3)); if (it.kind === 'arm') v.set(0, .5, 1); if (it.kind === 'stand' || it.kind === 'floor') v.y = Math.max(v.y, .1); v.applyMatrix4(m); hp.setXYZW(i, v.x, v.y, v.z, (it.at.r || .4) * 3.1); const f = a > 0 ? Math.exp(-a * 5) : 0, c = it.color; hc.setXYZW(i, c.r + (GOLD.r - c.r) * f, c.g + (GOLD.g - c.g) * f, c.b + (GOLD.b - c.b) * f, on * .060);
    });
    for (const K of kinds.values()) { for (const o of K.meshes) o.instanceMatrix.needsUpdate = true; K.st.needsUpdate = true; } hp.needsUpdate = hc.needsUpdate = true;
  }
  return { group, update, items: all, swing, kinds, get tris() { return tris; } };
}

// ---- about ten grouped lights that stand for all lamps: cheap light for the room and for the toys
const groups = (() => { const G = new Map(), c = new THREE.Color(); for (const o of [...LAMP_HOOKS, ...SHELF_SPOTS]) { const [x, y, z] = o.lamp, k = (y < 10 ? 0 : 1) * 10 + (Math.abs(x) < 4.4 ? 0 : x < 0 ? 1 : 2) + (z < -1.5 ? 0 : 3) , g = G.get(k) || { n: 0, p: [0, 0, 0], c: [0, 0, 0], L: [] }; const w = o.r * o.r + .1; c.set(o.hex); g.n += w; [x, y, z].forEach((q, i) => { g.p[i] += q * w; }); [c.r, c.g, c.b].forEach((q, i) => { g.c[i] += q * w; }); g.L.push([x, y, z, w]); G.set(k, g); }
  return [...G.values()].map(g => { const col = g.c.map(q => q / g.n), mean = (col[0] + col[1] + col[2]) / 3, sat = col.map(q => Math.max(.02, mean + (q - mean) * 1.9)), mx = Math.max(...sat); return { position: new THREE.Vector3(...g.p.map(q => q / g.n)), color: new THREE.Color(...sat.map(q => q / mx)), strength: 0, w: Math.sqrt(g.n), L: g.L, n: g.n }; }); })();
const heroLight = { position: new THREE.Vector3(SOCKET.x, SOCKET.y - .45, SOCKET.z), color: new THREE.Color(1, .72, .38), strength: 0 };
// lampLights(t) -> [{ position, color, strength }], strength 0..~2: 1 = this group is fully lit. The first one is the hero bulb.
// The arrays and objects are reused. As THREE.PointLight: intensity = strength * 60, distance 0, decay 2 is a good start.
export function lampLights(t, bulb = null, bulbLevel = 0) { for (const g of groups) { let s = 0; for (const l of g.L) s += glow(l[0], l[1], l[2], t) * l[3]; g.strength = s / g.n * Math.min(1.5, g.w * .42); } heroLight.strength = bulbLevel; if (bulb) heroLight.position.set(0, -.62, 0).applyMatrix4(bulb); else heroLight.position.set(SOCKET.x, SOCKET.y - .45, SOCKET.z); return LIGHTS; }
const LIGHTS = [heroLight, ...groups];
