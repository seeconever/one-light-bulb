// The receipt that never ends. A strip of paper as one curve: out of the slot, over the edge of the counter, a pile of loops, a long way over the floor, a roll that opens at his feet.
// receiptAt(t) tells the others where it is. Pure functions of t.
import * as THREE from 'three';
import { BEATS as T, loopT, clamp, lerp, smooth, hsh, HELPERS } from './timeline.js';
import { SLOT, FRONT, toRoom, TOKENS, PRICE } from './lamps/register.js';
export const WIDTH = 1.3;
const cr = (pts, n) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'); return c.getSpacedPoints(n).map(p => [p.x, p.y, p.z]); };
// the way over the floor, from the foot of the pile to him
export const FLOOR_PATH = [[6.15, -3.20], [5.78, -2.78], [5.52, -2.1], [5.42, -.6], [5.15, 1.2], [4.35, 2.85], [3.0, 3.95], [1.85, 4.20], [.88, 3.86], [.25, 3.02], [.03, 2.0], [0, .95]];
const NF = 150, FP = cr(FLOOR_PATH.map(([x, z]) => [x, 0, z]), NF), LF = FP.reduce((a, p, i) => i ? a + Math.hypot(p[0] - FP[i - 1][0], p[2] - FP[i - 1][2]) : 0, 0);
const floorAt = (s) => { const k = clamp(s / LF) * NF, i = Math.min(NF - 1, Math.floor(k)), f = k - i, a = FP[i], b = FP[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz); return [lerp(a[0], b[0], f), lerp(a[2], b[2], f), dx / l, dz / l]; };
const END = .95, LOOPS = 9.5, H = .195;                                                       // flat end that stays curled, number of folds, height of a fold
const loops = (t) => { const k = clamp((t - T.printStart - .34) / (T.gulp + .15 - T.printStart - .34)), z = clamp((t - T.receiptBack) / .13); return LOOPS * (1 - (1 - k) ** 1.45) * (1 - z * z); };
const A = (q) => .38 + .15 * Math.sin(q * 2.3 + 1) + .07 * Math.sin(q * 5.1) + .010 * q, PC = [6.38, -3.43];
const pileAt = (q) => { const e = Math.max(.5, 1 - .03 * q), g = 1.5, a = A(q) * Math.tanh(g * Math.sin(q * Math.PI)) / Math.tanh(g) * clamp(q * 1.6) - (1 - clamp(q * 2)) * .10, d = .05 * Math.sin(q * 1.9), tw = .34 * Math.sin(q * 1.37 + .6) * clamp(q); return [PC[0] - FRONT[0] * a - d, .014 + H * e * (q - .95 * Math.sin(q * 2 * Math.PI) / (2 * Math.PI)) + .03 * a * Math.sin(q * .9) * clamp(q), PC[1] - FRONT[1] * a + d, tw]; };      // x, y, z, turn
const T1 = T.printStart + .30, frontK = (t) => { const k = clamp((t - T1) / (T.receiptAtFeet - T1)); return 1 - (1 - k) ** 1.55; }, openK = (t) => { const a = t - T.receiptAtFeet + .06; return a <= 0 ? 0 : 1 - Math.exp(-a * 15) * Math.cos(a * 21); };
const back = (t) => clamp((t - T.receiptBack) / .33) ** 1.7;
export const receiptAt = (t) => { t = loopT(t); const on = t > T.printStart && t < T.receiptBack + .34, f = frontK(t) * LF, p = floorAt(f), text = floorAt(LF - .55), e = floorAt(LF); return { on, front: [p[0], .02, p[1]], heading: [p[2], p[3]], end: [e[0], .02, e[1]], text: [text[0], .02, text[1]], up: [text[2], 0, text[3]], arrived: t >= T.read, pile: { p: [PC[0], 0, PC[1]], r: .75, h: H * loops(t) }, width: WIDTH }; };

// ---- print. Everything is set in pins of a dot-matrix head: worn ribbon, rows that are a hair off
const PX = 2048, PH = 4096, PIN = 4, NX = PX / PIN;
function press(h, lines, seed) {      // -> Uint8Array RG: black ribbon, red ribbon
  const out = new Uint8Array(PX * h * 2), c = document.createElement('canvas'); c.width = NX; c.height = 160; const g = c.getContext('2d', { willReadFrequently: true }), rad = 3, st = []; for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) st.push([x, y, clamp(3.1 - Math.hypot(x, y) * 1.0, 0, 1)]);
  lines.forEach((L, li) => {      // L = { y, h (cap height in pins), l, m, r, red, rule, sx }
    g.fillStyle = '#000'; g.fillRect(0, 0, NX, 160); g.fillStyle = '#fff'; const hh = Math.ceil(L.rule ? 6 : L.h * 1.36 + 2); if (L.rule) { for (let x = 14; x < NX - 14; x++) if (L.rule === 2 || x % 9 < 6) { g.fillRect(x, 1, 1, 1); if (L.rule === 2) g.fillRect(x, 4, 1, 1); } } else if (L.icon) { const s = L.h, x = NX / 2; g.lineWidth = 1.7; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, s * .40, s * .36, Math.PI * .75, Math.PI * 2.25); g.lineTo(x + s * .14, s * .80); g.moveTo(x - s * .255, s * .655); g.lineTo(x - s * .14, s * .80); g.moveTo(x - s * .14, s * .86); g.lineTo(x + s * .14, s * .86); g.moveTo(x - s * .12, s * .94); g.lineTo(x + s * .12, s * .94); g.moveTo(x - s * .1, s * .78); g.lineTo(x - s * .12, s * .46); g.arc(x, s * .46, s * .12, Math.PI, 0); g.lineTo(x + s * .1, s * .78); g.stroke(); }
    else { const fs = L.h / .66; g.font = `${L.w || 700} ${fs}px Consolas, "DejaVu Sans Mono", Menlo, monospace`; g.textBaseline = 'alphabetic'; const put = (s, al, x) => { const sx = L.sx || 1; g.save(); g.translate(x, L.h + 1); g.scale(sx, 1); g.textAlign = al; g.fillText(s, 0, 0); g.restore(); }; if (L.l) put(L.l, 'left', 16); if (L.m) put(L.m, 'center', NX / 2); if (L.r) put(L.r, 'right', NX - 16); }
    const d = g.getImageData(0, 0, NX, Math.min(160, hh)).data, ch = L.red ? 1 : 0, ox = (hsh(li, seed) - .5) * 5, wear = .88 + .12 * hsh(li, seed + 1);
    for (let y = 0; y < Math.min(160, hh); y++) { const ro = ox + (hsh(y, seed + li) - .5) * 1.3, pinK = hsh(y % 24, 71) < .05 ? .55 : 1; for (let x = 0; x < NX; x++) { if (d[(y * NX + x) * 4] < 118) continue; const px = Math.round(x * PIN + 2 + ro), py = L.y + y * PIN, k = wear * pinK * (.76 + .24 * hsh(x + y * 517, seed + li)) * (.86 + .14 * Math.sin(x * .021 + li)); for (const [sx, sy, a] of st) { const X = px + sx, Y = py + sy; if (X < 0 || Y < 0 || X >= PX || Y >= h) continue; const o = (Y * PX + X) * 2 + ch, v = a * k * 255; if (v > out[o]) out[o] = v; } } } });
  return out;
}
const fmt = (n) => n.toLocaleString('en-US');
function prints() {
  const each = Math.floor(TOKENS / HELPERS), helper = (n, y) => ({ y, h: 15, l: `HELPER ${String(n).padStart(3, '0')}`, m: '1 TURN', r: fmt(each + Math.round((hsh(n, 3) - .5) * 9000)) });
  const L = [{ y: 90, h: 34, icon: 1 }, { y: 262, h: 25, m: 'ONE LIGHT BULB', sx: 1.58, w: 900 }, { y: 412, rule: 1 }, { y: 456, h: 25, l: 'BULB', r: fmt(PRICE), sx: 1.12 }, { y: 596, h: 25, l: 'HELPERS', r: `${HELPERS} x 1 TURN`, sx: 1.12 }, { y: 738, rule: 1 }, { y: 786, h: 29, l: 'TOTAL', sx: 1.4 }, { y: 940, h: 90, m: fmt(TOKENS), sx: .64, w: 900, red: 1 }, { y: 1408, h: 29, r: 'TOKENS', sx: 1.4 }, { y: 1560, rule: 2 }]; let y = 1622, n = HELPERS; while (y < PH - 60) { L.push(helper(n--, y)); y += 98; if (n % 8 === 0) { L.push({ y: y - 4, h: 15, l: 'SUBTOTAL', r: fmt(each * (HELPERS - n)) }); y += 98; } }
  const M = []; y = 24; let k = 214; while (y < PH - 60) { if (k % 11 === 0) M.push({ y, rule: 1 }); else M.push(helper(k, y)); k--; y += k % 11 === 10 ? 50 : 98; }
  return [press(PH, L, 5), press(PH, M, 6)];
}
export function create({ pat, renderer }) {
  const group = new THREE.Group(), [d0, d1] = prints(), tx = (d, rep) => { const t = new THREE.DataTexture(d, PX, PH, THREE.RGFormat); t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true; renderer.initTexture(t); return t; }, t0 = tx(d0, false), t1 = tx(d1, true);
  // rows of the strip: air, pile, floor, roll. Every row carries centre, normal and the distance from the free end
  const NA = 64, NP = 270, NR = 84, N = NA + NP + NF + NR + 4, K = 10, pos = new Float32Array(N * (K + 1) * 3), nor = new Float32Array(pos.length), uv = new Float32Array(N * (K + 1) * 2), I = []; for (let j = 0; j < N - 1; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, b = a + 1, c = a + K + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), aN = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage), aU = new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', aP); g.setAttribute('normal', aN); g.setAttribute('uv', aU); g.setIndex(I);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .82, side: THREE.DoubleSide, envMapIntensity: .9 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { t0: { value: t0 }, t1: { value: t1 }, tN: { value: pat.noise } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <project_vertex>', '#include <project_vertex>\nvP = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D t0, t1, tN; varying vec2 vP;').replace('#include <color_fragment>', /* glsl */`
      float U = vP.y, tooth = .012 * abs(fract(vP.x * 46.) - .5) * 2.; if (U < tooth) discard;                                   // torn along the cutter
      const float SP = ${(PH / PX * WIDTH).toFixed(4)}; vec2 dx = dFdx(vP) * vec2(1., 1. / SP), dy = dFdy(vP) * vec2(1., 1. / SP), q = vec2(vP.x, U / SP); vec2 ink = U < SP ? textureGrad(t0, q, dx, dy).rg : textureGrad(t1, q, dx, dy).rg; bool under = !gl_FrontFacing;
      vec2 f = vP * vec2(1.3, 1.); float n1 = texture2D(tN, f * .8).r, n2 = texture2D(tN, f * vec2(3.1, 5.3)).r, n3 = texture2D(tN, f * vec2(17., 6.)).r, n4 = texture2D(tN, f * vec2(7., 19.) + .4).r; float fib = smoothstep(.60, .80, n3) * .5 + smoothstep(.62, .80, n4) * .5;
      ink = pow(ink, vec2(.5)) * (.92 + .16 * n4); ink *= under ? .13 : 1.; vec3 paper = vec3(.56, .53, .465) * (1. + .10 * (n1 - .5) + .07 * (n2 - .5)) * (1. - .10 * fib); paper *= 1. - .10 * smoothstep(.485, .5, abs(vP.x - .5));
      diffuseColor.rgb = mix(mix(paper, vec3(.012, .009, .018), min(ink.r, .985)), vec3(.34, .010, .008), min(ink.g, .985));`)
      .replace('#include <normal_fragment_maps>', '{ vec2 w = vP * vec2(1.3, 1.); vec3 e = vec3(.004, 0., 1.); float a = texture2D(tN, w * 4.1).r; normal = normalize(normal + (viewMatrix * vec4(texture2D(tN, w * 4.1 + e.xy).r - a, 0., texture2D(tN, w * 4.1 + e.yx).r - a, 0.)).xyz * .55); }')
      .replace('#include <emissivemap_fragment>', /* glsl */`{ vec3 thin = diffuseColor.rgb * vec3(1., .80, .55) * RECIPROCAL_PI; vec3 th = vec3(0.);      // light comes through the paper
        #if NUM_POINT_LIGHTS > 0
          for (int i = 0; i < NUM_POINT_LIGHTS; i++) { vec3 l = pointLights[i].position + vViewPosition; float d = length(l); th += pointLights[i].color * max(dot(-normal, l / d), 0.) * getDistanceAttenuation(d, pointLights[i].distance, pointLights[i].decay); }
        #endif
        #ifdef USE_ENVMAP
          th += getIBLIrradiance(-normal);
        #endif
        totalEmissiveRadiance += thin * th * .42; }`); };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  const slot = toRoom(...SLOT), lip = toRoom(SLOT[0], SLOT[1] + .05, SLOT[2] + .26), W0 = [FRONT[1], -FRONT[0]];      // W0 = direction across the paper at the slot
  // row data: centre xyz, tangent xyz, across xz, width
  const C = new Float64Array(N * 10), S = new Float64Array(N); let n = 0; const row = (x, y, z, wx, wz, w, bow) => { const o = n * 10; C[o] = x; C[o + 1] = y; C[o + 2] = z; C[o + 3] = wx; C[o + 4] = wz; C[o + 5] = w; C[o + 6] = bow; n++; };
  let last = null;
  function update(t) {
    t = loopT(t); mesh.visible = t > T.printStart && t < T.receiptBack + .335; if (!mesh.visible) return; if (last === t) return; last = t; n = 0;
    const Q = loops(t), top = pileAt(Q), zip = back(t), wob = t * 9; 
    // air
    const h = Math.max(.9, slot[1] - top[1]), y = (k) => top[1] + h * k, live = t < T.gulp ? 1 : Math.exp(-(t - T.gulp) * 3), sw = .06 * live * Math.sin(wob), air = cr([slot, lip, [7.30, y(1) - .02, -3.02], [6.98 + sw * .3, y(.80), -3.02], [6.84 + sw, y(.50), -3.12], [6.74 + sw, y(.22), -3.22], [lerp(6.66, top[0] + .12, .7), y(.05) + .04, lerp(-3.3, top[2] - .12, .7)], [top[0], top[1], top[2]]], NA - 1);
    air.forEach((p, i) => { const k = i / (NA - 1), tw = top[3] * smooth(.6, 1, k), wx = W0[0] * Math.cos(tw) + W0[1] * Math.sin(tw), wz = W0[1] * Math.cos(tw) - W0[0] * Math.sin(tw); row(p[0], p[1], p[2], wx, wz, lerp(.94, WIDTH, smooth(.15, .9, k)), .07 * Math.sin(Math.min(1, k * 1.2) * Math.PI)); });
    for (let i = 0; i < NP; i++) { const q = Q * (1 - i / (NP - 1)), p = pileAt(q); const c = Math.cos(p[3]), n1 = Math.sin(p[3]); row(p[0], p[1], p[2], W0[0] * c + W0[1] * n1, W0[1] * c - W0[0] * n1, WIDTH, .012); }
    // floor up to the roll
    const full = LF - END, front = t < T1 ? 0 : frontK(t) * full, open = openK(t); for (let i = 0; i < NF; i++) { const s = front * i / (NF - 1), p = floorAt(s), lift = .012 + (.055 * Math.sin(s * 1.35 + 1) ** 4 + .022 * Math.sin(s * 3.1) ** 2) * smooth(.9, 1.9, LF - s) * smooth(0, .8, s); row(p[0], lift + (s < .4 ? (1 - s / .4) * .004 : 0), p[1], -p[3], p[2], WIDTH, .014); }
    // roll: walk along a curvature
    { const p = floorAt(front), hid = LF - front, Rr = Math.sqrt(.115 ** 2 + hid * .0065), len = Math.min(hid, 2 * Math.PI * Rr * 1.55), dl = len / (NR - 1); let a = 0, u = 0, v = C[(n - 1) * 10 + 1]; for (let i = 0; i < NR; i++) { const l = i * dl; const p2 = open > 0 ? floorAt(Math.min(LF - .001, front + l)) : p, cy = Math.cos(a), sy = Math.sin(a), roll = 1 / Rr * (1 + .05 * a), flat = 2.3 * smooth(END - .42, END, l) ; a += lerp(roll, flat, open) * dl; u += cy * dl; v += sy * dl; const px = open > 0 ? lerp(p[0] + p[2] * u, floorAt(front + Math.min(u, END))[0], clamp(open)) : p[0] + p[2] * u, pz = open > 0 ? lerp(p[1] + p[3] * u, floorAt(front + Math.min(u, END))[1], clamp(open)) : p[1] + p[3] * u; row(px, Math.max(.012, v), pz, -p2[3], p2[2], WIDTH, .014 + .03 * smooth(END - .5, END, l) * clamp(open)); } }
    // length from the slot, cut at the moment of printing or zipping
    S[0] = 0; for (let j = 1; j < n; j++) { const a = (j - 1) * 10, b = j * 10; S[j] = S[j - 1] + Math.hypot(C[b] - C[a], C[b + 1] - C[a + 1], C[b + 2] - C[a + 2]); }
    const all = S[n - 1], fall = clamp((t - T.printStart) / (T1 - T.printStart)), cut = t < T1 ? S[NA - 1] * fall ** 1.25 : all * (1 - zip), hidden = t < T1 ? LF : LF - front - (all - S[n - NR]), up = zip > 0 ? Math.sin(Math.min(1, zip * 1.6) * Math.PI) : 0;
    for (let j = 0; j < n; j++) {
      let o = j * 10, s = S[j], k = 0, r = j; if (s > cut) { while (r > 0 && S[r] > cut) r--; k = clamp((cut - S[r]) / Math.max(1e-6, S[r + 1] - S[r])); s = cut; } const a = r * 10, b = Math.min(n - 1, r + 1) * 10, x = lerp(C[a], C[b], k), z = lerp(C[a + 2], C[b + 2], k); let yy = lerp(C[a + 1], C[b + 1], k); if (up && r > NA) yy += up * (.10 + .16 * Math.abs(Math.sin(s * 1.9 - t * 40))) * smooth(0, 1.2, s - S[NA]);
      const p0 = Math.max(0, r - 1) * 10, p1 = Math.min(n - 1, r + 1) * 10; let tx = C[p1] - C[p0], ty = C[p1 + 1] - C[p0 + 1], tz = C[p1 + 2] - C[p0 + 2]; const wx = C[a + 3], wz = C[a + 4], w = C[a + 5], bow = C[a + 6]; let nx = ty * wz, ny = tz * wx - tx * wz, nz = -ty * wx; const l = -(Math.hypot(nx, ny, nz) || 1); nx /= l; ny /= l; nz /= l; const U = (t < T1 ? 0 : hidden) + (cut - s);
      for (let i = 0; i <= K; i++) { const c = i / K - .5, d = bow * 4 * c * c + .003 * (1 + Math.sin(s * 5 + i * 1.3)), v = j * (K + 1) + i; pos[v * 3] = x + wx * w * c + nx * d; pos[v * 3 + 1] = yy + ny * d; pos[v * 3 + 2] = z + wz * w * c + nz * d; const e = -bow * 8 * c / w; nor[v * 3] = nx + wx * e; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz + wz * e; uv[v * 2] = i / K; uv[v * 2 + 1] = U; }
    }
    aP.needsUpdate = aN.needsUpdate = aU.needsUpdate = true; g.setDrawRange(0, (n - 1) * K * 6);
  }
  return { group, mesh, update, receiptAt };
}
