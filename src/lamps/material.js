// One material for every lamp. The finish of each part comes from vertex attributes (see kit.js), the state of each lamp from instance attributes.
// A lit shade is not a flat emissive: the light starts at a point inside, falls off to the wall of the shade, is filtered by its colour, and the hot core shines through.
import * as THREE from 'three';
const VERT_HEAD = /* glsl */`
attribute vec3 aCol; attribute vec4 aM, aK, aCore; varying vec3 vCol, vLP, vWN, vTint, vCoreV; varying vec4 vM, vK, vA; varying vec2 vP; varying float vR;
#ifdef USE_INSTANCING
attribute vec3 iTint; attribute vec4 iA;
#endif
`;
const VERT = /* glsl */`
vCol = aCol; vM = aM; vK = aK; vP = uv; vLP = position; vec4 cv = vec4(aCore.xyz, 1.); float scl = 1.; mat3 wm = mat3(modelMatrix);
#ifdef USE_INSTANCING
cv = instanceMatrix * cv; scl = length(instanceMatrix[0].xyz); vTint = iTint; vA = iA; wm = wm * mat3(instanceMatrix);
#else
vTint = vec3(1.); vA = vec4(0., .5, .5, 0.);
#endif
vCoreV = (modelViewMatrix * cv).xyz; vR = aCore.w * scl; vWN = normalize(wm * normal);
`;
const FRAG_HEAD = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray tPA, tPB; uniform sampler2D tN; uniform float uDusk;
varying vec3 vCol, vLP, vWN, vTint, vCoreV; varying vec4 vM, vK, vA; varying vec2 vP; varying float vR;
vec3 sq(vec3 c) { return c * c; }
`;
// what the part is made of here: colour, lead lines, dust, wear
const SURFACE = /* glsl */`
vec4 pa = vec4(1., 1., 1., 0.), pb = vec4(.5, .5, .5, 1.); float layer = floor(vM.w + .5); if (vM.w > -.5) { pa = texture(tPA, vec3(vP, layer)); pb = texture(tPB, vec3(vP, layer)); }
vec2 q0 = vP * vec2(1., .55) + vA.y * 7.; float n0 = texture2D(tN, q0).r, n1 = texture2D(tN, q0 * 4.3 + .31).r;
float lead = pa.a, solid = 1. - vM.z; vec3 alb = vCol * sq(pa.rgb) * mix(vec3(1.), vTint, vK.x); float rough = vM.x, metal = vM.y;
if (layer < 5. && vM.w > -.5) { float hu = fract(vA.y * 13.7) - .5; alb = mix(alb, alb * vec3(1. + hu * .5, 1., 1. - hu * .6), .6); }
if (layer == 11.) alb *= mix(vec3(.16, .13, .12), vec3(1.), pb.a); float worn = metal * min(1., vK.z * 1.6) * smoothstep(.50, 1.0, n0 * .65 + n1 * .45) ; alb = mix(alb, alb * vec3(.42, .36, .30), worn * .65); rough = mix(rough, rough + .28, worn) + (n1 - .5) * .22 * vK.z;
alb = mix(alb, layer == 7. ? vCol * vec3(.80, .74, .66) : vec3(.050, .048, .046), lead); metal = mix(metal, .92, lead); rough = mix(rough + (pb.b - .5) * .35 * step(-.5, vM.w), .46, lead);
float trans = vM.z * (1. - lead); alb = mix(alb, vec3(dot(alb, vec3(.35, .5, .15))) * vec3(1., 1.02, .98), .42 * trans * (1. - min(vA.x, 1.))); vec3 filt = alb;
float dust = vA.z * smoothstep(.05, .95, vWN.y + .25) * smoothstep(.28, .70, n0 * .7 + n1 * .5) ; dust += vA.z * .10 * n1; vec3 dustC = vec3(.30, .29, .26);
diffuseColor.rgb = mix(alb * mix(1., mix(.34, .55, min(vA.x, 1.)), trans) * (layer == 5. ? mix(.60, 1., min(vA.x, 1.)) : 1.), dustC, clamp(dust * .62, 0., .8));
`;
const NORMAL = /* glsl */`
if (vM.w > -.5) { vec3 q0_ = dFdx(vViewPosition), q1_ = dFdy(vViewPosition); vec2 s0 = dFdx(vP), s1 = dFdy(vP); vec3 N_ = normal, q1p = cross(q1_, N_), q0p = cross(N_, q0_); vec3 T_ = q1p * s0.x + q0p * s1.x, B_ = q1p * s0.y + q0p * s1.y; float dt = max(dot(T_, T_), dot(B_, B_)); float sc = dt == 0. ? 0. : inversesqrt(dt); vec2 bn = (pb.rg * 2. - 1.) * vK.z * (1. + lead * .3); normal = normalize(-T_ * sc * bn.x - B_ * sc * bn.y + N_ * sqrt(max(.05, 1. - dot(bn, bn)))); }
{ vec2 e = vec2(n1 - texture2D(tN, q0 * 4.3 + vec2(.32, .31)).r, n1 - texture2D(tN, q0 * 4.3 + vec2(.31, .32)).r); normal = normalize(normal + vec3(e, 0.) * .55 * vK.z * (1. - trans)); }
`;
const GLOW = /* glsl */`
vec3 P = -vViewPosition, toC = vCoreV - P; float dC = length(toC); vec3 lC = toC / max(dC, 1e-4); float on = vA.x, R2 = vR * vR, E = min(R2 / (dC * dC + .10 * R2), 5.), cosI = dot(normal, lC);
vec3 ray = normalize(P); float tca = dot(vCoreV, ray), d2 = max(dot(vCoreV, vCoreV) - tca * tca, 0.), sig = vR * mix(.22, .75, vK.y), blob = exp(-d2 / (sig * sig)), gleam = exp(-d2 / (sig * sig * 7.));
float nvw = clamp(dot(normal, -ray), 0., 1.); vec3 lampC = mix(vec3(1., .74, .40), vTint * .55 + vec3(.45, .38, .26), .45), F1 = pow(max(filt, 0.), vec3(1.62 + .7 * (1. - nvw))); F1 = mix(F1, vec3(1., .62, .18) * dot(filt, vec3(.4, .5, .2)), vA.w * .75);
vec3 through = F1 * E * (.30 + .70 * abs(cosI)) * mix(1.05, .62, vK.y) + F1 * gleam * .55 + mix(F1, vec3(1., .84, .56), .34) * blob * mix(2.8, 1.5, vK.y); through *= pb.a * 1.45;
totalEmissiveRadiance += on * vK.w * trans * through * (1. - dust * .5);
totalEmissiveRadiance += on * lampC * diffuseColor.rgb * max(cosI, 0.) * E * (1. - trans) * mix(.95, .30, metal) * mix(max(vK.w, .6), vK.w, metal);
if (vM.w < -1.5) totalEmissiveRadiance += (1. - min(on, 1.)) * diffuseColor.rgb * vec3(1., .74, .42) * (.06 + .75 * pow(max(dot(normal, normalize(vec3(-.70, .45, .55))), 0.), 5.) + .35 * pow(max(dot(normal, normalize(vec3(.92, .1, .35))), 0.), 8.));   // the hero bulb: warm light on its thread, so the brass stays gold in the teal room
#ifdef USE_ENVMAP
totalEmissiveRadiance += uDusk * trans * filt * getIBLIrradiance(-normal) * .13 * pb.a * (layer == 5. ? .6 : 1.);
#endif
`;
export function lampMaterials(pat) {
  const U = { tPA: { value: pat.A }, tPB: { value: pat.B }, tN: { value: pat.noise }, uDusk: { value: 1 } };
  const patch = (m, glass) => { m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT);
    // the helpers for environment light are declared after <common>, so the light goes in right before <lights_physical_fragment>
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD).replace('#include <color_fragment>', SURFACE).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(rough, .92, dust * .8), .03, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal * (1. - dust * .8);').replace('#include <normal_fragment_maps>', NORMAL).replace('#include <emissivemap_fragment>', GLOW);
    if (glass) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
      { float nv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.), fr = pow(1. - nv, 3.); vec3 spec = reflectedLight.directSpecular + reflectedLight.indirectSpecular; float body = clamp(.05 + vK.x * .20 + .42 * fr + dust * .35, 0., .92); vec3 inside = filt * .5;
        #ifdef USE_ENVMAP
          vec3 rd = inverseTransformDirection(refract(-normalize(vViewPosition), normal, .66), viewMatrix); vec3 e1 = textureCubeUV(envMap, rd, .22).rgb * envMapIntensity; inside = filt * e1 * mix(.65, 1.5, trans);
          if (vM.z > .5) { vec3 e2 = textureCubeUV(envMap, reflect(rd, vWN), .05).rgb * envMapIntensity; inside = e2 * filt * .9 + e1 * .3; body = .62; }
        #endif
        vec3 glint = vec3(0.); if (vM.z > .5) { float k = fract(dot(normal, vec3(3.1, 5.3, 2.7)) * 1.7 + vA.y); vec3 rb = .5 + .5 * cos(6.2832 * (k + vec3(0., .33, .67))); glint = on * (mix(vec3(1., .82, .52), rb * 1.5, .42) * filt) * (pow(k, 6.) * 5. + .22) * min(E, 1.6); } else glint = on * vK.w * filt * (E * (.10 + .55 * fr) + gleam * .22 + blob * .5) * mix(vec3(1., .85, .6), vec3(1.), vK.x);
        outgoingLight = spec + (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * (dust * .5 + fr * .15) + inside * body + glint; diffuseColor.a = body; }
      #include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'lamp-' + glass; return m; };
  const body = patch(new THREE.MeshStandardMaterial({ envMapIntensity: 1.25 }), false), glass = patch(new THREE.MeshStandardMaterial({ envMapIntensity: 1.25, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation }), true);
  return { body, glass, U };
}
