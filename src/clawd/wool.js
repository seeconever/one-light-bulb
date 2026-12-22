// The skin of the toy: a felt core, shells of fuzz over it, loose fibres on top, and the puff of wool it leaves behind.
// One lighting model for all of them, on top of the lights of the scene: soft wrapped diffuse, a pale rim where light comes through the fuzz, velvet at grazing angles.
import * as THREE from 'three';
import { RIG } from './rig.glsl.js';

const VARY = /* glsl */`
varying vec3 vQ, vQN, vAx, vAy, vLamp, vRim, vBody; varying vec4 vK; varying float vEdge; flat varying vec4 vEyes, vMR, vFx, vOwn;   // vK = (height in the fuzz, hollow, side of the cut, random)
`;
const WRAP = /* glsl */`
vec3 gTip; float gThru;
void RE_Direct_Wool(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cN, const in PhysicalMaterial m, inout ReflectedLight r) {
  float nl = dot(N, L.direction), w = saturate((nl + .28) / 1.28), g = saturate(vEdge); w = mix(w * w, w, .55);
  vec3 bleed = mix(vec3(1.10, .74, .60), vec3(1.), smoothstep(0., .42, w)); r.directDiffuse += L.color * w * bleed * m.diffuseColor * RECIPROCAL_PI;
  float back = pow(saturate(-dot(V, L.direction) * .5 + .5), 5.), edge = g * g * sqrt(g);
  r.directSpecular += L.color * gTip * RECIPROCAL_PI * (edge * back * 3.8 * gThru + BRDF_Sheen(L.direction, V, N, vec3(.55), .62) * saturate(nl) * 1.4);
}
void RE_IndirectDiffuse_Wool(const in vec3 E, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cN, const in PhysicalMaterial m, inout ReflectedLight r) { r.indirectDiffuse += E * m.diffuseColor * RECIPROCAL_PI; }
void RE_IndirectSpecular_Wool(const in vec3 rad, const in vec3 E, const in vec3 c, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 cN, const in PhysicalMaterial m, inout ReflectedLight r) { float g = saturate(vEdge); r.indirectDiffuse += E * m.diffuseColor * RECIPROCAL_PI; r.indirectSpecular += (E * RECIPROCAL_PI * .30 + rad * .16) * gTip * g * g * g; }
#undef RE_Direct
#undef RE_IndirectDiffuse
#undef RE_IndirectSpecular
#define RE_Direct RE_Direct_Wool
#define RE_IndirectDiffuse RE_IndirectDiffuse_Wool
#define RE_IndirectSpecular RE_IndirectSpecular_Wool
`;
const VERT = {
  head: `attribute vec2 aPart; attribute vec4 aWool;
#ifdef FIBRE
 attribute vec2 aRib; attribute vec4 aRnd; uniform vec2 uPx; uniform vec3 uHair;
#endif
` + RIG + VARY + `uniform float uFuzz;\n`,
  main: /* glsl */`
  #ifdef SHELL
   pick(gl_InstanceID / uShells); float kH = float(uShells - gl_InstanceID % uShells) / float(uShells);
  #else
   pick(gl_InstanceID); float kH = 0.;
  #endif
  Rig R = rig(position, normal, aPart); vec4 K9 = tx(9), K11 = tx(11), K12 = tx(12); vEyes = tx(10); vMR = K11; vec4 K20 = tx(20); vFx = vec4(K12.x, K12.y, K9.z, K20.z); vOwn = tx(19); if (vOwn.w > 7.5 && aPart.x > .5 && abs(aPart.x + 7. - vOwn.w) < .1) vOwn.rgb *= vec3(.50, .42, .42);      // one darker nub or foot
  // fuzz: uneven, short on the face, very short around the eyes and the mouth
  float len = R.len * aWool.x; vBody = aPart.x < .5 ? position : vec3(0., 9., -1.);
  if (aPart.x < .5 && normal.z > .1) { vec2 a = (position.xy - vEyes.xy) / vMR.xy, b = (position.xy - vEyes.zw) / vMR.xy, c = (position.xy - vMR.zw) / (vec2(.085, .045) * vec2(.4 + .6 * K9.w, K9.w)); float near = min(min(length(a), length(b)), length(c)); len *= mix(1., mix(.10, .62, smoothstep(1.0, 2.1, near)), smoothstep(.1, .7, normal.z)); }
  float up = min(K20.y, 1.); vec3 comb = aWool.yzw * (1. - .85 * up); len *= 1. + .45 * K20.y; if (aPart.x > .5) { comb = R.ax * comb.x + R.ay * comb.y + cross(R.ax, R.ay) * comb.z; comb -= R.n * dot(comb, R.n); }
  vec3 wn = dirWorld(R.n), wp; float scale = length(tx(0).xyz); vK = vec4(kH, R.ao, R.cut, 0.);
  #ifdef FIBRE
   float keep = uHair.x, F = uFuzz * len * (1. + .55 * K20.y) * mix(.70, uHair.z, pow(aRnd.x, 5.)); vec3 t1 = normalize(cross(R.n, abs(R.n.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), t2 = cross(R.n, t1); float an = aRnd.y * 6.283, cu = (aRnd.z - .5) * 11.; vec3 lean = normalize(t1 * cos(an) + t2 * sin(an) + comb * 1.6);
   #define CURVE(s) (R.p + R.n * F * (s) * (1. - .42 * (s) * (.4 + aRnd.z)) + lean * F * (1. - .72 * up) * (.25 * (s) + .75 * (s) * (s)) + (t1 * cos(an + cu * (s)) + t2 * sin(an + cu * (s))) * F * .42 * (1. - .6 * up) * (s))
   float s = aRib.x; vec3 c0 = CURVE(s), c1 = CURVE(s + .08); wp = toWorld(c0); vec3 dir = dirWorld(c1 - c0), eye = cameraPosition - wp; float dist = length(eye), px = uPx.x * dist; vec3 side = normalize(cross(dir, eye));
   float wd = uHair.y * (1.15 - .75 * s) * scale, wc = max(wd, px * .55); keep *= clamp(wd / wc, 0., 1.); if (aRnd.w > keep) wc = 0.; wp += side * wc * aRib.y * (aRnd.w > keep ? 0. : 1.); if (aRnd.w > keep) wp = toWorld(R.p);
   wn = normalize(wn + side * aRib.y * .55 + normalize(eye) * .12); vK = vec4(.35 + .65 * s, R.ao, R.cut, aRnd.x);
  #else
   R.p += (R.n * kH + comb * kH * kH * .9) * uFuzz * len; wp = toWorld(R.p);
  #endif
  vQ = R.q + K9.z * vec3(3.1, 5.7, 2.3); vQN = R.qn; vAx = normalize((viewMatrix * vec4(dirWorld(R.ax), 0.)).xyz); vAy = normalize((viewMatrix * vec4(dirWorld(R.ay), 0.)).xyz);
  vEdge = 1. - max(0., dot(dirWorld(R.n), normalize(cameraPosition - wp)));
  float cr = crowd(wn); vK.y *= mix(1., cr, .75); vLamp = lamps(wn); vRim = lamps(-normalize(cameraPosition - wp)) * cr;
  vec3 objectNormal = wn;
`,
};
const FRAG_HEAD = VARY + /* glsl */`uniform sampler2D tFeltA, tFeltB; uniform vec3 uCol, uDark, uPale; uniform vec4 uWool; uniform float uSeed; vec3 gAlb, gSlope; float gAO; float hh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
const FRAG_MAIN = /* glsl */`
  if (vK.z < 0.) discard;
  { vec3 qn = normalize(vQN), an = abs(qn) + vec3(.0, .013, .007); vec2 uv; vec3 U, W; if (an.z >= an.x && an.z >= an.y) { uv = vQ.xy; U = vec3(1, 0, 0); W = vec3(0, 1, 0); } else if (an.x >= an.y) { uv = vQ.zy + .37; U = vec3(0, 0, 1); W = vec3(0, 1, 0); } else { uv = vQ.xz + .71; U = vec3(1, 0, 0); W = vec3(0, 0, 1); }
    uv *= 1.18; float h = vK.x, pale = 0., tint; vec4 A, B;
    #ifdef FIBRE
     A = vec4(1., vK.w, texture2D(tFeltA, uv * .31).b, vK.w); B = vec4(.5, .5, .8, .5); tint = fract(vK.w * 7.31);
    #else
     A = texture2D(tFeltA, uv, -.7);
     #ifdef SHELL
      if (A.r < h) discard;
     #endif
     B = texture2D(tFeltB, uv, -.5); tint = A.g; A.b = texture2D(tFeltA, uv * .31).b;
    #endif
    float seam = 0., stitch = 0.; { float sz = abs(vBody.z) - .168 - .006 * (A.b - .5); seam = vBody.y < 5. ? exp(-sz * sz / .000035) : 0.; float al = abs(qn.x) > .7 ? vBody.y : vBody.x; float st = abs(fract(al * 15.) - .5); stitch = vBody.y < 5. ? smoothstep(.0135, .0100, abs(sz)) * smoothstep(.13, .09, st) : 0.; if (h > .55 && seam > .4) discard; }
    vec3 c = mix(uDark, uCol, smoothstep(.0, .75, tint * .75 + .28)); c = mix(c, uPale, smoothstep(.90, 1., tint) * .55); c *= mix(.86, 1.12, A.b) * (1. + (B.a - .5) * .16) * vOwn.rgb; c = mix(c, vec3(.86, .69, .55) * (.40 + 1.15 * dot(c, vec3(.4, .5, .1))), vFx.w * .52);
    c = mix(c * mix(.56, 1.10, B.b), mix(c, uPale, .05 + .20 * h), smoothstep(.1, 1., h)); gAO = vK.y * mix(.72, 1., smoothstep(.0, .5, h + B.b * .55)) * (1. - .42 * seam) * mix(.80, 1.10, B.b); c = mix(c, uDark * .62, stitch * .75);
    if (vOwn.w > .5 && vOwn.w < 4.5 && vBody.z > .1 && vBody.y < 5.) {      // a small sewn patch
      int k = int(vOwn.w + .5); vec2 o = k == 1 ? vec2(-.335, .785) : k == 2 ? vec2(.330, .775) : k == 3 ? vec2(-.320, .285) : vec2(.335, .300); float an2 = (fract(vFx.z * 3.7) - .5) * .7, ca = cos(an2), sa = sin(an2); vec2 p = mat2(ca, sa, -sa, ca) * (vBody.xy - o), e = abs(p) - vec2(.066, .056); float d = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .016; 
      if (d < .008 && h > .42) discard; float inn = smoothstep(.002, -.002, d), al = abs(e.x) > abs(e.y) ? p.y : p.x; vec3 cloth = fract(vFx.z * 9.1) < .5 ? vec3(.68, .44, .24) : vec3(.36, .085, .05); cloth *= .86 + .22 * sin(p.x * 620.) * sin(p.y * 620.) + .2 * (B.b - .5);
      c = mix(c, cloth, inn); gAO *= mix(1., .55, smoothstep(.016, .0, d) * (1. - inn)); float sw = smoothstep(.0145, .011, abs(d + .002)) * smoothstep(.16, .11, abs(fract(al * 30.) - .5)); c = mix(c, vec3(.80, .62, .42), sw * .9); }
    gSlope = (U * (B.x - .5) + W * (B.y - .5)) * -2.2 * (1. - .6 * h);
    if (vBody.z > .1 && vBody.y < 5.) { vec2 p = vBody.xy; float e = min(length((p - vEyes.xy) / vMR.xy) + 9. * step(mod(vFx.y, 2.), .5), length((p - vEyes.zw) / vMR.xy) + 9. * step(vFx.y, 1.5)); gAO *= mix(.42, 1., smoothstep(.85, 1.5, e)); vec2 b = (vec2(abs(p.x - (vEyes.x + vEyes.z) * .5), p.y) - vec2((vEyes.z - vEyes.x) * .5 + .135, (vEyes.y + vEyes.w) * .5 - .115)) / (vec2(.070, .044) * (1. + .35 * max(0., vFx.x - 1.))); float k = vFx.x * exp(-dot(b, b) * 1.1); c = mix(c, vec3(.95, .16, .11) * (.8 + .4 * tint), min(k, .92)); }
    gAlb = c; gTip = mix(c, uPale, .45) * mix(.35, 1., h) * gAO; gThru = mix(.25, 1., h);
  }
`;
function patch(mat, U, defs) {
  mat.defines = { ...mat.defines, ...defs };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT.head).replace('#include <beginnormal_vertex>', VERT.main).replace('#include <begin_vertex>', 'vec3 transformed = wp;');
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + FRAG_HEAD + WRAP).replace('#include <clipping_planes_fragment>', FRAG_MAIN)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = gAlb;').replace('#include <normal_fragment_maps>', 'normal *= faceDirection; normal = normalize(normal + vAx * gSlope.x + vAy * gSlope.y + cross(vAx, vAy) * gSlope.z);')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance += vLamp;')
      .replace('#include <opaque_fragment>', /* glsl */`{ // the wool keeps its own colour: coloured light is taken by the fuzz (specular part), the felt below answers mostly with brightness
        vec3 E = totalDiffuse / max(diffuseColor.rgb, vec3(.004)); float e = dot(E, vec3(.34, .50, .16)); E = mix(vec3(e), E, uWool.x) + uWool.y * (.35 + .65 * gAO); e = dot(E, vec3(.34, .50, .16)); float roof = (e <= uWool.z ? e : uWool.z * pow(e / uWool.z, uWool.w)) * (1. + .24 * inverseTransformDirection(normal, viewMatrix).y) * (.92 + .26 * dot(normal, vec3(-.70, .30, .35)));      // always a little modelled, also in the flattest light
        E *= roof / max(e, 1e-4);
        vec3 alb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), .04 + .12 * smoothstep(.45, .0, roof)); alb *= mix(vec3(.98, 1.09, 1.12), vec3(1.), smoothstep(.05, .50, roof)) * mix(vec3(1.), vec3(1.02, .82, .78), smoothstep(1.1, 2.6, roof)); outgoingLight = alb * E + min(totalSpecular, vec3(1.2)) + totalEmissiveRadiance; }
        #include <opaque_fragment>`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.directDiffuse *= mix(1., gAO, .6); { float g = saturate(vEdge); reflectedLight.indirectSpecular += vRim * gTip * RECIPROCAL_PI * g * g * 2.2 * gThru; }');
  };
  mat.customProgramCacheKey = () => 'wool' + JSON.stringify(defs); return mat;
}
export function woolMaterial(U, defs = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, side: defs.FIBRE ? THREE.DoubleSide : THREE.FrontSide, forceSinglePass: true });
  m.sheen = 0.001; m.sheenRoughness = 0.6; return patch(m, U, defs);          // sheen on = BRDF_Sheen is compiled in
}

// shadows: one light body for every toy, a little thinner than the real one so that the fuzz never shades itself
export function casterMaterials(U) {
  const body = '#include <common>\nattribute vec2 aPart;\n' + RIG, main = 'pick(gl_InstanceID); Rig R = rig(position, normal, aPart); if (R.cut < -.01) R.p.y = .47; vec3 transformed = toWorld(R.p - R.n * .010);';
  const fix = (m, key) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', body).replace('#include <begin_vertex>', main); }; m.customProgramCacheKey = () => key; return m; };
  return { hidden: new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(2., 2., 2., 1.); }', fragmentShader: 'void main() { discard; }', colorWrite: false, depthWrite: false }),
    depth: fix(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'toyDepth'), distance: fix(new THREE.MeshDistanceMaterial(), 'toyDistance') };
}

export function fluffMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFl, aRnd; attribute vec2 aRib; varying vec4 vF; varying vec3 vLamp;\n' + RIG)
      .replace('#include <beginnormal_vertex>', /* glsl */`pick(gl_InstanceID); float pf = tx(14).y, much = floor(pf * .5) * .05; pf = mod(pf, 2.); float life = clamp(pf * 1.25 - aRnd.x * .25, 0., 1.), cl = aFl.w, go = 1. - pow(1. - life, 2.6);
        vec3 d = normalize(aFl.xyz + (aRnd.xyz - .5) * .7), o = vec3(tx(0).w, tx(1).w, tx(2).w) + vec3(0., .46, 0.) + d * vec3(.42, .34, .30) * .8 + d * go * mix(.75, .36, cl) * (.45 + aRnd.y) + vec3(0., .16 * life * life - .10 * life * (1. - cl), 0.);
        vec3 eye = cameraPosition - o, ez = normalize(eye), ex = normalize(cross(vec3(0, 1, 0), ez)), ey = cross(ez, ex), wp, objectNormal; float fade = smoothstep(0., .06, life) * smoothstep(1., .55, life);
        if (cl > .5) { vec2 c = vec2(aRib.y, aRib.x * 2. - 1.); float r = sqrt(much) * (.055 + .075 * aRnd.z) * (.55 + .8 * go); wp = o + (ex * c.x + ey * c.y) * r; objectNormal = normalize(ez * .7 + ex * c.x + ey * c.y); vF = vec4(c, fade, 1. + aRnd.w); }
        else { vec3 a = normalize(cross(d, aRnd.zwx - .5)), b = cross(d, a); float L = .035 + .10 * aRnd.w * aRnd.w, q = 2. + 6. * aRnd.z, sp = life * (aRnd.y - .5) * 9.; 
          #define CRV(t) (o + (a * cos((t) * q + sp) + b * sin((t) * q + sp)) * L * .22 + d * ((t) - .5) * L)
          float t = aRib.x; vec3 p = CRV(t), e = normalize(CRV(t + .05) - p), side = normalize(cross(e, eye)); float w = max(.0021 * (1. - pow(abs(t * 2. - 1.), 3.)), uPx.x * length(eye) * .5) * step(.001, fade) * sqrt(fade); wp = p + side * aRib.y * w; objectNormal = normalize(d + ez * .5 + side * aRib.y * .6); vF = vec4(0., 0., -1., aRnd.x); }
        if (pf <= 0. || pf >= 1. || fract(aRnd.x * 13.7) > much) wp = o; vLamp = lamps(objectNormal);`).replace('#include <begin_vertex>', 'vec3 transformed = wp;').replace('uniform highp sampler2D tToy', 'uniform vec2 uPx; uniform highp sampler2D tToy');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vF; varying vec3 vLamp; uniform sampler2D tFeltA; uniform vec3 uCol, uPale, uDark; uniform float uSeed; float hh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }')
      .replace('#include <clipping_planes_fragment>', 'vec3 fc = mix(uCol, uPale, .35 + .3 * vF.w); if (vF.z >= 0.) { vec4 A = texture2D(tFeltA, vF.xy * .10 + vF.w * 7.); float r = length(vF.xy), a = smoothstep(1., .15, r + (A.b - .5) * .7 + (A.r - .3) * .5) * vF.z * .62; if (a < fract(hh(gl_FragCoord.xy) + uSeed)) discard; fc = mix(uDark, uCol, .7 + .5 * A.r); }')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = fc;').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance += vLamp;');
  };
  m.customProgramCacheKey = () => 'fluff'; return m;
}
