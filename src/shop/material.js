// One material for the whole shop. Every vertex carries: what it is made of, its colour, a seed and its own flat rectangle; the shader does wood, lacquer, brass, marble,
// tiles ... from a few shared maps, with worn edges, dust on top, fingerprints. Indirect light = two baked maps, direct light = live sun and bulb.
export const MATS = ['lacquer', 'wood', 'metal', 'iron', 'marble', 'glaze', 'card', 'label', 'cloth', 'straw', 'plaster', 'tin', 'floor', 'dial', 'jewel', 'sky', 'glass', 'dark'];
export const ROOM = { lo: [-13, 0, -10], hi: [13, 21, 11], eye: [0, 7, 1.5] };                                                    // box for the reflections and the place they were taken from

// ---- the light wave: 0 before it arrives, a short flash, then 1. uFront = how far it has come from the bulb
export const WAVE_GLSL = /* glsl */`
uniform float uOn, uFront; uniform vec3 uSock;
float shopWave(vec3 p) { float d = distance(p, uSock), k = smoothstep(1.4, -1.0, d - uFront); return k * uOn * (1. + .6 * exp(-max(uFront - d, 0.) * .4)); }`;
// ---- light in the air, for everything that moves: vec3 shopAir(worldPosition, worldNormal) = irradiance. Six directions on a grid, both states
export const AIR_GLSL = /* glsl */`
uniform highp sampler3D tAir; uniform vec3 uAirLo, uAirHi, uAirN; uniform vec2 uGain;
vec3 airTap(vec3 g, float st, float d) { return texture(tAir, vec3(g.xy, ((st * 6. + d) * uAirN.z + g.z) / (12. * uAirN.z))).rgb; }
vec3 airSide(vec3 g, vec3 n, float st) { vec3 q = n * n; return q.x * airTap(g, st, n.x > 0. ? 0. : 1.) + q.y * airTap(g, st, n.y > 0. ? 2. : 3.) + q.z * airTap(g, st, n.z > 0. ? 4. : 5.); }
vec3 shopAir(vec3 p, vec3 n) { vec3 g = clamp((p - uAirLo) / (uAirHi - uAirLo), 0., 1.) * (uAirN - 1.) + .5; g.xy /= uAirN.xy; float w = shopWave(p); return 3.14159 * (airSide(g, n, 0.) * uGain.x * (1. - .55 * min(w, 1.)) + airSide(g, n, 1.) * uGain.y * w); }`;

const VPARS = /* glsl */`
attribute vec4 aNor, aChart, aTint; attribute vec2 aLm; varying vec4 vChart; varying vec2 vLm; varying vec3 vW, vWN; flat varying vec4 vTint; flat varying float vMat;
#ifdef DOORS
attribute vec4 aSlide; uniform float uSlide[NDOORS];
#endif
`;
const FPARS = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray tS; uniform sampler2D tDusk, tLamps, tLabel, tDial; uniform vec2 uRange, uGain; uniform float uT, uNeedle; uniform vec3 uRoomLo, uRoomHi, uEye;
varying vec4 vChart; varying vec2 vLm; varying vec3 vW, vWN; flat varying vec4 vTint; flat varying float vMat;
${WAVE_GLSL}
float h11(float p) { p = fract(p * .1031); p *= p + 33.33; return fract(p * (p + p)); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec4 S(float layer, vec2 uv) { return texture(tS, vec3(uv, layer)); }
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 dec(sampler2D t, float r) { vec3 c = texture2D(t, vLm).rgb; return c * c * sqrt(c) * r; }
struct Surf { vec3 alb; float rough, metal; vec2 n; vec3 emit; };
// The floor: a tiled sun around the middle of the room, thirty-two faceted rays, a ring of diamonds, then cream octagons and mint squares, then a border.
// d = distance to the nearest joint (negative inside a tile), id = number of the tile
void tiles(inout Surf s, vec3 w) {
  const vec3 cream = vec3(.80, .72, .55), mint = vec3(.30, .55, .43), teal = vec3(.030, .155, .15), rust = vec3(.60, .17, .055), gold = vec3(.80, .42, .085), sea = vec3(.09, .33, .30);
  vec2 p = w.xz; float r = length(p), th = atan(p.x, p.y) / 6.2831853, fw = max(fwidth(p.x), fwidth(p.y)), d, id; vec3 c; vec2 bq = abs(p - vec2(-.35, .5)) - vec2(7.0, 7.35); float band = max(bq.x, bq.y);
  if (r < 6.55) {
    if (r < .60) { float q = th * 8., f = fract(q) - .5; float pet = .34 + .16 * cos(f * 6.2832); id = floor(q); if (r < .16) { c = rust; d = r - .16; id = 77.; } else if (r < pet) { c = cream; d = max(max(r - pet, .16 - r), (abs(f) - .5) / 8. * 6.283 * r); } else { c = gold; d = max(max(pet - r, r - .60), (abs(f) - .5) / 8. * 6.283 * r); id += 9.; } }
    else if (r < .84) { float q = th * 24.; id = floor(q) + 40.; d = max(abs(r - .72) - .12, (abs(fract(q) - .5) - .5) / 24. * 6.283 * r); c = teal; }
    else if (r < 5.42) {
      float q = th * 16. + .5, i = floor(q), f = fract(q) - .5, arc = 6.2831853 * r / 16.;                                          // long rays on the sectors, short ones between them
      float wl = .47 * (1. - (r - .84) / 4.5), q2 = th * 16., i2 = floor(q2), f2 = fract(q2) - .5, ws = .34 * clamp((3.95 - r) / 1.9, 0., 1.) * clamp((r - 2.05) / .25, 0., 1.);
      float dl = (abs(f) - wl) * arc, ds = (abs(f2) - ws) * arc, row = .46, jr = (abs(fract((r - .84) / row) - .5) - .5) * row, n = floor((r - .84) / row);
      if (dl < 0.) { d = max(max(dl, -abs(f) * arc), jr); c = f < 0. ? mix(gold, cream, .30) : rust; if (mod(i, 2.) > .5) c = f < 0. ? cream : gold; id = i * 40. + n * 2. + step(0., f) + 100.; }
      else if (ds < 0.) { d = max(max(ds, -abs(f2) * arc), jr); c = f2 < 0. ? mint : sea; id = i2 * 40. + n * 2. + step(0., f2) + 900.; }
      else { float m = floor(mix(3., 1., step(r, 2.6))), sub = fract(q * m) - .5; d = max(max(-min(dl, r > 2.05 && r < 3.95 ? ds : 1.), jr), (abs(sub) - .5) * arc / m); d = max(d, r - 5.42); c = mix(teal, sea, step(.72, h11(floor(q * m) * 3.1 + n * 17.)) * .55); id = floor(q * m) * 31. + n + 2000.; } }
    else if (r < 5.64) { float q = th * 48.; id = floor(q) + 4000.; d = max(abs(r - 5.53) - .11, (abs(fract(q) - .5) - .5) / 48. * 6.283 * r); c = cream; }
    else if (r < 6.33) { float q = th * 40., f = fract(q) - .5, a = abs(f) / 40. * 6.283 * r, b = abs(r - 5.985); float dia = (a / .40 + b / .30 - 1.) * .24; id = floor(q) + 4200.; if (dia < 0.) { d = dia; c = mod(id, 2.) < .5 ? gold : rust; } else { d = max(-dia, max(b - .345, (abs(f) - .5) / 40. * 6.283 * r)); c = teal; id += 60. + step(5.985, r) * 60.; } }
    else { float q = th * 56.; id = floor(q) + 4500.; d = max(abs(r - 6.44) - .11, (abs(fract(q) - .5) - .5) / 56. * 6.283 * r); c = mint; } }
  else if (abs(band - .5) < .5) { float u = bq.x > bq.y ? p.y : p.x, k = floor(u / .52), f = fract(u / .52) - .5; id = k + 5000.; float t = band - .5; if (abs(t) < .30) { float dia = (abs(f) * .52 / .24 + abs(t) / .27 - 1.) * .18; if (dia < 0.) { d = dia; c = mod(k, 2.) < .5 ? rust : gold; } else { d = max(-dia, max(abs(t) - .30, (abs(f) - .5) * .52)); c = cream; } } else { d = max(abs(abs(t) - .40) - .10, (abs(f) - .5) * .52); c = teal; id += 200. * sign(t); } }
  else { const float A = 1.04; vec2 g = p / A, i = floor(g), f = g - i - .5, g2 = g + .5, i2 = floor(g2), f2 = g2 - i2 - .5; float oct = max(max(abs(f.x), abs(f.y)) - .5, (abs(f.x) + abs(f.y)) * .7071 - .56), sq = (abs(f2.x) + abs(f2.y)) * .7071 - .147; if (oct < sq) { d = oct * A; id = h21(i) * 600.; c = mod(i.x + i.y, 2.) < .5 ? cream : mint; } else { d = sq * A; id = h21(i2 + 90.) * 600.; c = teal; } d = max(d, 6.55 - r); if (band < 0.) d = max(d, band); }
  float v = h11(id * 1.31 + 3.), v2 = h11(id * 1.7 + 9.); vec4 a = S(1., p * .11 + v), b = S(4., p * .16), e = S(6., p * .35);
  float path = smoothstep(2.0, .3, abs(r - 6.9) + (a.z - .5) * 1.6) * .6; path = max(path, smoothstep(1.7, .2, abs(p.x + .7 * sin(p.y * .5)) + (a.z - .5) * 1.4) * smoothstep(1., 5., p.y)); path = max(path, smoothstep(1.3, .2, abs(p.x - 6.7) + (a.z - .5)) * .9); path = max(path, smoothstep(1.4, .1, abs(p.y + 7.) + (a.z - .5)) * .7);
  float grout = smoothstep(-.026 - fw * .5, -.012 + fw * .5, d), bev = smoothstep(-.065, -.022, d) * (1. - grout), chip = smoothstep(.60, .68, e.b + .16 * smoothstep(-.09, -.02, d)) * step(.62, v2) * smoothstep(-.16, -.05, d);
  c *= .80 + .36 * v; c = mix(c, c * vec3(1.08, .97, .82), v2 * .5); c *= .88 + .24 * a.z; c = mix(c, c * .72 + vec3(.05, .035, .02), .38 * path); vec2 cd = vec2(cos(v2 * 6.3), sin(v2 * 6.3)); float cp = dot(p, cd) / .9 + h11(id), crack = step(.88, v) * smoothstep(.012 + fw, .0, abs(fract(cp) - .5 + (b.b - .5) * .2) * .9); c = mix(c, vec3(.05, .04, .03), .6 * crack);
  c = mix(c, vec3(.38, .30, .20), chip * .8); vec3 gr = mix(vec3(.20, .17, .12), vec3(.08, .065, .05), .4 + .5 * path); c = mix(c, gr, grout); float dirt = smoothstep(.45, .8, b.a) * .20 + smoothstep(.12, .0, abs(d)) * .10; c = mix(c, c * vec3(.62, .55, .44), dirt); s.alb = c;
  s.rough = mix(.15 + .10 * v + .26 * path * a.z + .25 * a.w, .85, max(grout, chip)) + .12 * smoothstep(.4, .8, a.z); s.n = (a.xy - .5) * .16 + (vec2(v, v2) - .5) * .022 * (1. - grout); vec2 dx = dFdx(p), dy = dFdy(p); float det = dx.x * dy.y - dx.y * dy.x; vec2 gd = vec2(dFdx(d) * dy.y - dFdy(d) * dx.y, dFdy(d) * dx.x - dFdx(d) * dy.x) / (abs(det) < 1e-9 ? 1e-9 : det); s.n += clamp(gd, -1., 1.) * bev * .20;
}
Surf surface() {
  Surf s; s.alb = toLin(vTint.rgb); s.rough = .5; s.metal = 0.; s.n = vec2(0.); s.emit = vec3(0.); int m = int(vMat + .5); float sd = vTint.a; vec2 size = abs(vChart.zw), p = vChart.xy; bool hasEdge = vChart.z > 0.; vec2 o = vec2(sd * 7.31, sd * 3.77);
  vec2 ed = min(p, size - p); float e = hasEdge ? min(ed.x, ed.y) : min(p.y, size.y - p.y) + .02, up = vWN.y; vec4 g = S(1., p * .33 + o), g2 = S(1., p * 1.1 + o.yx), k = S(6., p * .8 + o); vec3 dust = vec3(.36, .31, .23);
  float worn = smoothstep(.55, .95, k.b * .8 + g.b * .5 + .10 - e * 5.5 * (1. + 1.2 * h11(sd * 31.)));
  if (m == 0) { float fine = smoothstep(.09, .0, e) * .4; s.alb *= .80 + .42 * g.b; s.alb = mix(s.alb, s.alb * vec3(.55, .6, .55), smoothstep(.55, .85, g2.b) * .35); s.alb = mix(s.alb, mix(vec3(.30, .16, .065), vec3(.20, .36, .28), step(.5, g2.b)), worn * .85); s.alb += vec3(.02, .035, .03) * fine; s.rough = .22 + .16 * g.b + .24 * g2.a + .3 * worn; s.n = (g2.xy - .5) * .16 + (k.xy - .5) * .5 * worn; }
  else if (m == 1) { bool lng = size.x >= size.y; vec2 q = lng ? p : p.yx; vec4 w = S(0., q * vec2(.16, .30) + o); s.alb *= mix(vec3(.55, .47, .40), vec3(1.22, 1.18, 1.10), w.b); s.alb *= .82 + .36 * g.b; s.alb = mix(s.alb, s.alb * .35, w.a * .7); s.alb = mix(s.alb, s.alb * 1.35 + .02, worn * .5); s.alb = mix(s.alb, s.alb * vec3(.45, .42, .40), smoothstep(.62, .85, g2.b) * .4); s.rough = .36 + .10 * w.b + .15 * g.b + .18 * g2.a; s.n = (lng ? w.xy - .5 : w.yx - .5) * .8; }
  else if (m == 2) { s.metal = 1.; s.alb *= 1.05; float t = smoothstep(.42, .75, g.b + (.5 - worn) * .18); s.alb = mix(s.alb, s.alb * vec3(.42, .36, .30), t * .72); s.alb = mix(s.alb, min(s.alb * 1.4, 1.), worn * .5); s.rough = .20 + .26 * t + .22 * g2.a + .08 * g2.b; s.n = (g2.xy - .5) * .22; }
  else if (m == 3) { s.metal = .35; s.alb *= .7 + .6 * k.b; s.rough = .42 + .3 * k.b; s.n = (k.xy - .5) * .9; s.alb = mix(s.alb, vec3(.30, .26, .22), worn * .65); s.metal = mix(s.metal, .9, worn * .65); s.alb = mix(s.alb, vec3(.18, .07, .03), smoothstep(.66, .8, k.b) * .5); }
  else if (m == 4) { vec4 v = S(4., p * .21 + o), v2 = S(4., p.yx * .55 + o); s.alb *= .92 + .14 * v.a; s.alb = mix(s.alb, vec3(.20, .24, .24), clamp(v.b * .75 + v2.b * .25, 0., 1.)); s.alb = mix(s.alb, s.alb * vec3(.82, .72, .52), smoothstep(.5, .8, g.b) * .5 + worn * .3); s.rough = .13 + .12 * g.b + .2 * g2.a; s.n = (g2.xy - .5) * .05; }
  else if (m == 5) { s.alb *= .92 + .14 * g.b; s.rough = .10 + .10 * g.b + .20 * g2.a; s.n = (g2.xy - .5) * .10; float ch = smoothstep(.70, .76, k.b + .13 * smoothstep(.05, .0, e)); s.alb = mix(s.alb, vec3(.035, .03, .03), ch * .85); s.rough = mix(s.rough, .7, ch); }
  else if (m == 6) { vec4 f = S(0., p * vec2(.9, .6) + o); s.alb *= .80 + .22 * f.b + .22 * g.b; s.alb = mix(s.alb, s.alb * 1.35 + .03, worn * .7); s.alb = mix(s.alb, s.alb * .62, smoothstep(.6, .8, g2.b) * .4); s.rough = .82; s.n = (f.xy - .5) * .35; }
  else if (m == 7) { float c = floor(h11(sd * 517. + 1.) * 64.); vec2 u = clamp(p / size, .0, 1.), a = (vec2(mod(c, 8.), floor(c / 8.)) + .02 + u * .96) / 8.; s.alb = textureGrad(tLabel, a, dFdx(p) / size * .12, dFdy(p) / size * .12).rgb * (.72 + .4 * g.b); s.rough = .75; s.n = (g2.xy - .5) * .3; }
  else if (m == 8) { vec4 b = S(2., p * 1.6); vec3 c2 = fract(sd * 5.) < .45 ? vec3(.75, .68, .52) : s.alb * .45; s.alb = mix(s.alb, c2, b.b * step(.25, fract(sd * 9.))) * (1.05 - .65 * b.a); s.alb *= .85 + .3 * g.b; s.rough = .78; s.n = (b.xy - .5) * 1.1; }
  else if (m == 9) { if (size.y < .2) { s.alb *= .7 + .6 * sd; s.rough = .5; } else { vec4 b = S(3., p * .85 + o); s.alb = mix(vec3(.42, .24, .07), vec3(.86, .62, .25), b.b) * (1.1 - .95 * b.a); s.rough = .6; s.n = (b.xy - .5) * 1.3; } }
  else if (m == 10) { vec4 v = S(4., p * .10 + o), v2 = S(4., p * .37 + o); s.alb *= .84 + .22 * v.a; s.alb = mix(s.alb, s.alb * vec3(.62, .52, .36), smoothstep(.55, .85, v.a * .6 + g.b * .5) * .5); s.alb = mix(s.alb, s.alb * .55, smoothstep(.7, 1., v.b) * .35); s.rough = .88; s.n = (v2.xy - .5) * .55; }
  else if (m == 11) { vec4 t = S(5., p / 5.2); s.alb *= .70 + .42 * t.b; float ru = smoothstep(.56, .70, t.a * .7 + g.b * .4); s.alb = mix(s.alb, vec3(.20, .10, .045), ru * .75); s.alb = mix(s.alb, s.alb * vec3(.5, .42, .3), (1. - t.b) * .45); s.rough = .42 + .35 * ru; s.n = (t.xy - .5) * 1.5; }
  else if (m == 12) tiles(s, vW);
  else if (m == 13) { float c = floor(h11(sd * 311. + 2.) * 4.); vec2 u = p / size, q = u - .5; if (length(q) > .5) discard; vec2 a = (vec2(mod(c, 2.), floor(c / 2.)) + .01 + u * .98) / 2.; s.alb = textureGrad(tDial, a, dFdx(u) * .5, dFdy(u) * .5).rgb; float an = mix(-.86, .80 + .1 * sin(sd * 40.), clamp(uNeedle * (.8 + .5 * fract(sd * 7.)), 0., 1.12)) + .02 * sin(uT * 1.2566 * floor(3. + sd * 5.) + sd * 9.) * uNeedle; vec2 nq = q - vec2(0., -.08), dir = vec2(sin(an), cos(an)); float al = dot(nq, dir), ac = abs(dot(nq, vec2(dir.y, -dir.x))), aa = fwidth(u.x), nd = smoothstep(.009 + aa, .005, ac + .008 * al) * step(-.07, al) * step(al, .38); nd = max(nd, smoothstep(.040 + aa, .036, length(nq))); s.alb = mix(s.alb, vec3(.015), nd); s.alb *= .8 + .3 * g.b; s.alb *= smoothstep(.5, .43, length(q)) * .5 + .5; s.rough = .08 + .1 * g2.a; }
  else if (m == 14) { vec3 c = s.alb; s.alb = c * .25; s.rough = .08; s.emit = c * 5.5 * shopWave(vW); }
  else if (m == 15) { vec2 q = p / size - .5; float k_ = vTint.r, cl = S(1., p * .12 + o).b; vec3 sky = mix(vec3(.16, .36, .46), vec3(1.6, .70, .22), k_ * smoothstep(-.6, .4, dot(q, normalize(vec2(-.6, .8))) * 1.6 + cl - .5)); s.alb = vec3(0.); s.rough = 1.; s.emit = sky * (.9 + 2.6 * k_) * (.75 + .5 * cl); }
  else if (m == 17) { s.rough = .16 + .2 * g.b + .2 * g2.a; s.n = (g2.xy - .5) * .1; }
  if (m != 12 && m != 13 && m != 14 && m != 15 && up > .3) { float du = smoothstep(.55, .98, up) * smoothstep(.25, .75, g.b * .8 + k.b * .4) * .42; if (m == 9 || m == 6 || m == 8) du *= .4; s.alb = mix(s.alb, dust, du * (1. - .5 * s.metal)); s.rough = mix(s.rough, .85, du); s.metal *= 1. - du * .7; }
  return s;
}
`;

export function patchShop(m, U, defines = {}) {
  m.defines = { ...(m.defines || {}), ...defines };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VPARS).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(aNor.xyz);')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vChart = aChart; vLm = aLm; vTint = aTint; vMat = aNor.w; vWN = objectNormal;
        #ifdef DOORS
          transformed += aSlide.xyz * uSlide[int(aSlide.w + .5)];
        #endif
        vW = transformed;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FPARS)
      .replace('#include <map_fragment>', 'Surf sf = surface(); diffuseColor.rgb = sf.alb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(sf.rough, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sf.metal;')
      .replace('#include <normal_fragment_maps>', `{ vec2 cuv = vMat > 11.5 && vMat < 12.5 ? vW.xz : vChart.xy; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(cuv), s1 = dFdy(cuv); vec3 N = normal, q1p = cross(q1, N), q0p = cross(N, q0), TT = q1p * s0.x + q0p * s1.x, BB = q1p * s0.y + q0p * s1.y; float dt = max(dot(TT, TT), dot(BB, BB)); if (dt > 0.) { vec2 nn = sf.n * 2.; normal = normalize(N + (TT * nn.x + BB * nn.y) * inversesqrt(dt)); } }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += sf.emit;')
      .replace('#include <envmap_physical_pars_fragment>', /* glsl */`
        vec3 getIBLIrradiance(const in vec3 n) { return vec3(0.); }
        vec3 getIBLRadiance(const in vec3 viewDir, const in vec3 normal, const in float roughness) { vec3 r = normalize(mix(reflect(-viewDir, normal), normal, roughness * roughness)); r = inverseTransformDirection(r, viewMatrix); vec3 q = mix(uRoomLo, uRoomHi, step(0., r)), k = (q - vW) / (r + sign(r + 1e-9) * 1e-5); float t = max(min(min(k.x, k.y), k.z), .0); vec3 rp = mix(normalize(vW + r * t - uEye), r, roughness * .5); return textureCubeUV(envMap, rp, roughness).rgb * envMapIntensity; }`)
      .replace('#include <lights_fragment_maps>', `float wv = shopWave(vW); vec3 lmE = (dec(tDusk, uRange.x) + vec3(.020, .023, .020)) * uGain.x * (1. - .55 * min(wv, 1.)) + (dec(tLamps, uRange.y) + vec3(.045, .034, .022)) * uGain.y * wv; irradiance += lmE * 3.14159;\n#include <lights_fragment_maps>\nradiance *= smoothstep(0., 1., dot(lmE, vec3(.3, .6, .1)) / (.10 * uGain.x + .16 * uOn)) * .92 + .08;`);
  };
  m.customProgramCacheKey = () => 'shop' + JSON.stringify(defines);
  return m;
}

// glass of the bulbs and jars on the shelves: thin, tinted, mostly reflection
export function glassMaterial(THREE, U) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U,
    vertexShader: 'attribute vec4 aNor, aTint; varying vec3 vW, vN, vT; void main() { vW = position; vN = aNor.xyz / 127.; vT = aTint.rgb; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`varying vec3 vW, vN, vT; uniform samplerCube tCubeA, tCubeB; uniform float uEnvK; uniform vec3 uRoomLo, uRoomHi, uEye; ${WAVE_GLSL} ${AIR_GLSL}
      void main() { vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float nv = clamp(dot(n, v), 0., 1.), f = .04 + .96 * pow(1. - nv, 4.), rim = pow(1. - nv, 2.); vec3 r = reflect(-v, n), q = mix(uRoomLo, uRoomHi, step(0., r)), k = (q - vW) / (r + sign(r + 1e-9) * 1e-5), rp = normalize(vW + r * min(min(k.x, k.y), k.z) - uEye); vec3 a = shopAir(vW, n) * .318, e = mix(textureCube(tCubeA, rp).rgb, textureCube(tCubeB, rp).rgb, uEnvK);
        vec3 c = e * f * 1.5 + a * vT * (.05 + .22 * rim) + pow(max(dot(normalize(n + v), normalize(vec3(-.4, .8, .45))), 0.), 220.) * a * 1.2; gl_FragColor = vec4(c, .10 + .38 * rim); }` });
}
