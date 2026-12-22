// The lamp shop. createShop({ THREE, renderer }) -> { group, update(t, camera, jitter), lights, env, air, patchAir }
//   group   add it to the scene: room, furniture, both live lights. The front wall is only there for reflections and the bake, the lens may stand in front of z = 11
//   lights  { sun, bulb }: SpotLights with shadows; sun.map is the picture of the openings (for beams in the air march through sun.shadow.matrix, .map, .color)
//   env     texture for scene.environment: the shop as metal and glass see it. It follows the light by itself
//   patchAir(material)  gives any MeshStandard/PhysicalMaterial the light of its own place in the room, in both states and with the wave (call before first use).
//           { gain, neutral }: more of it, and how much of its colour is taken out, so that felt stays felt in teal dusk
import { SOCKET, BEATS, lampOn, loopT, smooth, clamp } from './timeline.js';
import { DOORS, DRAWER, LAMP_HOOKS, SHELF_SPOTS, doorOpen, SUN_DIR, OPENINGS, PLAN } from './shop/spots.js';
import { loadFiles, unfold, gpuMean } from './shop/load.js';
import { surfaceMaps, printed } from './shop/textures.js';
import { patchShop, glassMaterial, ROOM, AIR_GLSL, WAVE_GLSL } from './shop/material.js';
import { createLights } from './shop/lights.js';

const url = (f) => new URL('../assets/shop/' + f, import.meta.url).href;
const GAIN = [1.45, .82];                                                       // dusk, lamps: exposure of the two baked maps
export async function createShop({ THREE, renderer }) {
  const group = new THREE.Group(); group.name = 'shop'; const V = (value) => ({ value }), v3 = (a) => V(new THREE.Vector3(...a));
  const F = await loadFiles(url), { light } = F, gl = renderer.getContext(), auto = renderer.autoClear; renderer.autoClear = true; while (gl.getError() && !gl.isContextLost());
  const tex = (n) => { const t = new THREE.Texture(F[n + '.webp']); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; renderer.initTexture(t); const got = gpuMean(THREE, renderer, t), want = light.check[n]; if (got.some((v, i) => !(Math.abs(v - want[i]) < .03))) throw new Error(`shop: ${n}.webp did not reach the GPU: ${got.map(v => v.toFixed(3))}, should be ${want.map(v => v.toFixed(3))}`); return t; };
  const parts = unfold(THREE, F['shop.bin']), dusk = tex('dusk'), lamps = tex('lamps'), airBuf = F['probe.bin'];
  const [gx, gy, gz] = light.grid; if (airBuf.byteLength !== gx * gy * gz * 96) throw new Error('shop: probe.bin has the wrong size'); const air = new THREE.Data3DTexture(new Uint16Array(airBuf), gx, gy, gz * 12); air.type = THREE.HalfFloatType; air.format = THREE.RGBAFormat; air.minFilter = air.magFilter = THREE.LinearFilter; air.needsUpdate = true; renderer.initTexture(air);
  const print = printed(THREE), wave = { uOn: V(0), uFront: V(0), uSock: v3([SOCKET.x, SOCKET.y, SOCKET.z]) }, gain = V(new THREE.Vector2(...GAIN)), room = { uRoomLo: v3(ROOM.lo), uRoomHi: v3(ROOM.hi), uEye: v3(ROOM.eye) };
  const airU = { ...wave, uGain: gain, tAir: V(air), uAirLo: v3(light.lo), uAirHi: v3(light.hi), uAirN: v3(light.grid) };
  const U = { ...wave, ...room, uGain: gain, tS: V(surfaceMaps(THREE, renderer)), tDusk: V(dusk), tLamps: V(lamps), tLabel: V(print.labels), tDial: V(print.dials), uRange: V(new THREE.Vector2(light.dusk, light.on)), uT: V(0), uNeedle: V(0), uSlide: V(new Float32Array(DOORS.length)) };
  const lights = createLights(THREE, renderer); group.add(lights.group);

  // ---- meshes. A second, thin set of triangles draws only shadows
  const envRT = new THREE.WebGLRenderTarget(768, 1024, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false }); envRT.texture.mapping = THREE.CubeUVReflectionMapping;
  const mat = patchShop(new THREE.MeshStandardMaterial({ envMap: envRT.texture, envMapIntensity: 1.5 }), U), matD = patchShop(new THREE.MeshStandardMaterial({ envMap: envRT.texture, envMapIntensity: 1.5 }), U, { DOORS: 1, NDOORS: DOORS.length }), meshes = {};
  const cubes = { tCubeA: V(null), tCubeB: V(null), uEnvK: V(0) }, glass = glassMaterial(THREE, { ...airU, ...room, ...cubes });
  for (const [k, g] of Object.entries(parts.sets)) { const m = meshes[k] = new THREE.Mesh(g, k === 'glass' ? glass : k === 'doors' ? matD : mat); m.name = 'shop.' + k; m.receiveShadow = k !== 'glass'; if (k === 'doors') m.frustumCulled = false; if (k === 'glass') m.renderOrder = 5; m.matrixAutoUpdate = false; group.add(m); }
  const none = new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(2., 2., 2., 1.); }', fragmentShader: 'void main() { discard; }', colorWrite: false, depthWrite: false });
  const slideDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); slideDepth.onBeforeCompile = (sh) => { sh.uniforms.uSlide = U.uSlide; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aSlide; uniform float uSlide[${DOORS.length}];`).replace('#include <begin_vertex>', 'vec3 transformed = position + aSlide.xyz * uSlide[int(aSlide.w + .5)];'); };
  for (const c of parts.cast) { const m = new THREE.Mesh(c.geo, none); m.castShadow = true; m.frustumCulled = false; if (c.key === 'doors') m.customDepthMaterial = slideDepth; m.matrixAutoUpdate = false; m.name = 'shop.shadow'; group.add(m); }
  group.add(motes(THREE, lights.sun));

  // ---- what brass and glass see: the room itself, taken once in each state, with a glowing ball at every lamp
  const see = new THREE.Scene(), balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial(), LAMP_HOOKS.length + SHELF_SPOTS.length), M4 = new THREE.Matrix4(), col = new THREE.Color(), all = [...LAMP_HOOKS, ...SHELF_SPOTS]; see.add(group, balls); balls.frustumCulled = false;
  const pm = new THREE.PMREMGenerator(renderer);
  const flash = (t) => { apply(t); all.forEach((h, i) => { const r = h.r * .55; balls.setMatrixAt(i, M4.makeScale(r, r, r).setPosition(...h.lamp)); col.set(h.hex); balls.setColorAt(i, t > BEATS.waveStart && t < BEATS.dark ? col.multiplyScalar(5) : col.multiplyScalar(.05).addScalar(.035)); }); balls.instanceMatrix.needsUpdate = true; balls.instanceColor.needsUpdate = true;
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cam = new THREE.CubeCamera(.1, 60, rt); cam.position.set(...ROOM.eye); const glassOn = meshes.glass.visible; meshes.glass.visible = false; cam.update(renderer, see); meshes.glass.visible = glassOn; return { cube: rt.texture, pm: pm.fromCubemap(rt.texture).texture }; };
  const mix = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { a: V(null), b: V(null), k: V(0) }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 vUv; uniform sampler2D a, b; uniform float k; void main() { gl_FragColor = vec4(mix(texture2D(a, vUv).rgb, texture2D(b, vUv).rgb, k), 1.); }' })), flat = new THREE.Camera(); mix.frustumCulled = false; let lastK = -1;
  const blend = (k) => { if (Math.abs(k - lastK) < 1e-4) return; lastK = k; cubes.uEnvK.value = clamp(k); const o = renderer.getRenderTarget(), ac = renderer.autoClear; mix.material.uniforms.k.value = k; renderer.setRenderTarget(envRT); renderer.autoClear = true; renderer.render(mix, flat); renderer.setRenderTarget(o); renderer.autoClear = ac; };

  // lamps wake one after another: the share of them that is on, for everything that cannot know its place
  const meanOn = (t) => { let s = 0; for (let i = 0; i < all.length; i += 3) s += lampOn(...all[i].lamp, t); return s / Math.ceil(all.length / 3); };
  function apply(t, jitter) {
    t = loopT(t); const run = (t - BEATS.waveStart) / (BEATS.waveEnd - BEATS.waveStart), on = run > 0 && t < BEATS.dark; wave.uOn.value = on ? 1 : 0; wave.uFront.value = on ? 24 * run ** (1 / .85) : 0; U.uT.value = t; const a = t - BEATS.waveStart - .25;
    U.uNeedle.value = on ? clamp(a <= 0 ? 0 : 1 - Math.exp(-a * 5) * Math.cos(a * 11), 0, 1.2) : t >= BEATS.dark ? Math.exp(-(t - BEATS.dark) * 9) * (1 - smooth(19.4, 19.6, t)) : 0; for (let i = 0; i < DOORS.length; i++) U.uSlide.value[i] = doorOpen(i, t) * DRAWER.open; lights.update(t, jitter);
  }
  apply(0);
  for (let pass = 0; pass < 2; pass++) { const A = flash(0), B = flash(BEATS.waveEnd + 1.2); mix.material.uniforms.a.value = A.pm; mix.material.uniforms.b.value = B.pm; cubes.tCubeA.value = A.cube; cubes.tCubeB.value = B.cube; lastK = -1; blend(pass ? 0 : .5); }
  if (meshes.front) meshes.front.visible = false; see.remove(group); pm.dispose(); renderer.autoClear = auto;
  const seen = Math.max(...gpuMean(THREE, renderer, envRT.texture)), err = gl.getError(); if (!(seen > .004) || err || gl.isContextLost()) throw new Error(`shop: the room stayed dark at the start (reflections ${seen}, GL error ${err}, context lost ${gl.isContextLost()})`);
  // the live lights must always count the same, so no shader is built twice
  const patchAir = (m, { gain = 1, neutral = 0 } = {}) => { const old = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { old?.call(m, sh, r); Object.assign(sh.uniforms, airU); sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vAirP;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvAirP = (inverse(viewMatrix) * mvPosition).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec3 vAirP;\n${WAVE_GLSL}\n${AIR_GLSL}\nvoid main() {`).replace('#include <lights_fragment_maps>', `vec3 airE = shopAir(vAirP, inverseTransformDirection(normal, viewMatrix)); irradiance += mix(airE, vec3(dot(airE, vec3(.3, .5, .2))), ${neutral.toFixed(3)}) * ${gain.toFixed(3)};\n#include <lights_fragment_maps>\niblIrradiance = vec3(0.);`); }; const key = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => (key ? key() : '') + '|air' + gain + '|' + neutral; return m; };
  return { group, meshes, lights: { sun: lights.sun, bulb: lights.bulb }, env: envRT.texture, air: airU, patchAir, spots: { SUN_DIR, OPENINGS, PLAN },
    update(t, camera, jitter) { apply(t, jitter); blend(clamp(meanOn(t), 0, 1.4)); } };
}

// ---- dust that only shows inside the sunbeams. Every speck drifts on a closed path of twenty seconds
function motes(THREE, sun, n = 2200) {
  const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const h = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, beams = OPENINGS.filter(o => o.k > .25 && o.k < 2);
  for (let i = 0; i < n; i++) { const o = beams[Math.floor(h(i, 1) ** 1.5 * beams.length)], s = h(i, 2), r = Math.sqrt(h(i, 3)) * 1.05, q = h(i, 4) * 6.283, L = (o.wall === 'left' ? [-13, PLAN.winY + r * Math.sin(q), o.u + r * Math.cos(q)] : [o.u + r * Math.cos(q), PLAN.winY + r * Math.sin(q), -10]).map((v, j) => v + SUN_DIR[j] * s * 23); a.set([...L, h(i, 5)], i * 4); }
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, tC: { value: null }, uM: { value: null }, uK: { value: 1 } },
    vertexShader: `attribute vec4 aP; uniform float uT, uK; uniform sampler2D tC; uniform mat4 uM; varying vec3 vC; varying vec2 vQ; void main() { float s = aP.w, w = 6.28318 / 20.; vec3 p = aP.xyz + vec3(sin(uT * w * floor(1. + s * 3.) + s * 40.), .8 * sin(uT * w * floor(1. + s * 5.) + s * 90.) , cos(uT * w * floor(1. + fract(s * 7.) * 3.) + s * 70.)) * (.25 + .35 * fract(s * 13.)); vec4 q = uM * vec4(p, 1.); vec2 u = q.xy / q.w; float l = u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1. ? textureLod(tC, u, 0.).r : 0.; vec4 v = viewMatrix * vec4(p, 1.); float r = .006 + .010 * fract(s * 29.) * fract(s * 53.), k = max(1., -v.z * .0011 / r); v.xy += position.xy * r * k; vQ = position.xy; vC = vec3(1., .62, .30) * l * uK * (.5 + 1.2 * fract(s * 17.)) / k / k * smoothstep(3., 6.5, -v.z) * 2.2; gl_Position = l < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }`,
    fragmentShader: 'varying vec3 vC; varying vec2 vQ; void main() { float r = dot(vQ, vQ); if (r > 1.) discard; gl_FragColor = vec4(vC * (1. - r), 1.); }' })); m.frustumCulled = false; m.renderOrder = 8; m.name = 'shop.motes';
  m.onBeforeRender = () => { const u = m.material.uniforms; u.tC.value = sun.map; u.uM.value = sun.shadow.matrix; u.uK.value = sun.intensity / 34; m.material.uniformsNeedUpdate = true; }; return m;
}
