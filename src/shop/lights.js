// Two live lights with shadows: the low sun (all beams at once, a picture of the openings is projected by one far spot light) and the big bulb.
import { SOCKET, BEATS, bulbOn, loopT, smooth } from '../timeline.js';
import { SUN_DIR, OPENINGS, PLAN } from './spots.js';

const D = 62, AIM = SUN_DIR.map(v => -v * 7 / -SUN_DIR[1]), HALF = 19;   // a point on the main beam, so that this beam is exact
export const SUN_COLOR = [1.0, 0.50, 0.18];
export function createLights(THREE, renderer) {
  const group = new THREE.Group(), dir = new THREE.Vector3(...SUN_DIR), aim = new THREE.Vector3(...AIM);
  const sun = new THREE.SpotLight(new THREE.Color(...SUN_COLOR), 34, 0, Math.atan(HALF / D), 0, 0); sun.position.copy(aim).addScaledVector(dir, -D); sun.target.position.copy(aim); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.near = 44; sun.shadow.camera.far = 84; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; group.add(sun, sun.target);
  const bulb = new THREE.SpotLight(new THREE.Color(1, 0.76, 0.46), 0, 0, 1.18, 0.55, 0.4); bulb.position.set(0, SOCKET.y - 0.72, 0); bulb.target.position.set(0.001, 0, 0); bulb.castShadow = true; bulb.shadow.mapSize.set(1536, 1536); bulb.shadow.camera.near = 1.35; bulb.shadow.camera.far = 24; bulb.shadow.bias = -0.0016; bulb.shadow.normalBias = 0.03; group.add(bulb, bulb.target);

  // the picture in front of the sun: where each ray enters the room, is there an opening, how dirty is its glass, where are the iron bars
  const z = dir.clone().negate(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = new THREE.Vector3().crossVectors(z, x), rt = new THREE.WebGLRenderTarget(2048, 2048, { type: THREE.HalfFloatType, depthBuffer: false });
  const m = new THREE.ShaderMaterial({ depthTest: false, uniforms: { L: { value: sun.position.clone() }, X: { value: x }, Y: { value: y }, Z: { value: dir }, O: { value: OPENINGS.map(o => new THREE.Vector3(o.wall === 'left' ? 0 : 1, o.u, o.k)) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `precision highp float; varying vec2 vUv; uniform vec3 L, X, Y, Z, O[${OPENINGS.length}]; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() { vec3 d = Z + (X * vUv.x + Y * vUv.y) * ${(HALF / D).toFixed(6)}; float a = (-13. - L.x) / d.x, b = (-10. - L.z) / d.z; vec3 p = L + d * max(a, b); float w = a > b ? 0. : 1.; vec2 q = vec2(w < .5 ? p.z : p.x, p.y); float s = 0.;
        for (int i = 0; i < ${OPENINGS.length}; i++) { if (abs(O[i].x - w) > .5) continue; vec2 e = q - vec2(O[i].y, ${PLAN.winY.toFixed(2)}); float r = length(e), t = atan(e.y, e.x); float g = smoothstep(${PLAN.winR.toFixed(2)}, ${(PLAN.winR - .12).toFixed(2)}, r); float bar = abs(sin(t * 4.)) * r / 4.; g *= mix(.12, 1., smoothstep(.015, .06, bar)); g *= mix(.15, 1., smoothstep(.02, .06, abs(r - .42))); g *= .74 + .34 * vn(e * 3. + float(i) * 7.) + .08 * vn(e * 14.); s += g * O[i].z; } gl_FragColor = vec4(vec3(s), 1.); }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), old = renderer.getRenderTarget(); quad.frustumCulled = false; renderer.setRenderTarget(rt); renderer.render(quad, new THREE.Camera()); renderer.setRenderTarget(old); m.dispose(); sun.map = rt.texture;
  const p0 = sun.position.clone(), b0 = bulb.position.clone();
  return { group, sun, bulb,
    // jitter: a point on the disc of the light, -1..1, one per exposure: soft shadows for free
    update(t, jitter = [0, 0]) {
      t = loopT(t); const k = bulbOn(t); bulb.intensity = 5.5 * Math.min(k, 1.7); bulb.position.copy(b0); bulb.position.x += jitter[0] * 0.16; bulb.position.z += jitter[1] * 0.16; bulb.castShadow = true; bulb.shadow.autoUpdate = k > 0.02;
      sun.intensity = 34 * (1 - 0.6 * smooth(BEATS.waveStart, BEATS.waveEnd, t) * (t < BEATS.dark ? 1 : 0)); sun.position.copy(p0).addScaledVector(x, jitter[0] * 0.55).addScaledVector(y, jitter[1] * 0.55);
    } };
}
