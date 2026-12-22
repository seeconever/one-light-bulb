// Everything a toy knows about itself sits in one row of a float texture, TX texels wide:
//  0-2 matrix to the world (rigid, uniform scale)   3 left arm bend, 4 left arm end, 5-6 right arm   7 feet front (dy dz | dy dz), 8 feet back
//  9 body scale xz, y, seed, height of the mouth   10 eyes L.xy R.xy   11 eye radius x y, mouth xy   12 blush, glass eyes (1 left + 2 right), gulp y, gulp size
//  13 split: distance to the cut, pinch, direction xz   14 split: stretch, puff (fraction = how far, whole part / 40 = how much), 1 = limbs on the twin's side are hidden, 1 = has a cut
//  15-17 light of the many lamps (first order harmonics)   18 where the neighbours are (xyz), how many   19 colour of his wool (rgb factor), mark: 1-4 patch, 8-13 a darker limb
//  20 the feeling: puffed cheeks, wool on end, pale, sinking (+) or rising (-)
export const TX = 21;
export const RIG = /* glsl */`
uniform highp sampler2D tToy, tList; uniform int uLod, uShells;
int gToy; vec4 tx(int c) { return texelFetch(tToy, ivec2(c, gToy), 0); }
void pick(int inst) { gToy = int(texelFetch(tList, ivec2(inst, uLod), 0).r + .5); }
float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 swing(vec3 v, vec3 a, vec3 b) { vec3 k = cross(a, b); float c = dot(a, b); return v * c + cross(k, v) + k * dot(k, v) / (1.0001 + c); }
float sdBlock(vec3 p) { vec3 q = abs(p - vec3(0., .52, 0.)) - vec3(.334, .204, .114); return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - .166; }
vec3 mood(vec3 p) { float f = 1. + tx(20).w * (.5 - p.y) * .55; p.x *= f; p.z *= f; return p; }                 // the height stays, the weight moves down or up
struct Rig { vec3 p, n, q, qn, ax, ay; float ao, len, cut; };     // toy space point, normal; rest point, rest normal; images of the rest axes; hollow, fuzz length, side of the cut
void splitWarp(inout vec3 p, vec4 s, vec4 r) { float d = dot(p.xz, s.zw); if (r.w < .5 && d > 0.) { p.xz += s.zw * d * (r.x - 1.); d *= r.x; } float e = s.x - d, m = 1. - s.y * exp(-e * e / .030); float c = .47; p.y = c + (p.y - c) * m; vec2 along = s.zw * dot(p.xz, s.zw); p.xz = along + (p.xz - along) * m; }
Rig rig(vec3 pos, vec3 nor, vec2 part) {
  Rig R; vec4 T9 = tx(9), T13 = tx(13), T14 = tx(14); vec3 S = vec3(T9.x, T9.y, T9.x); R.ao = 1.; R.len = 1.; R.cut = 1.;
  if (part.x < .5) {
    vec3 p = pos; R.q = pos; R.qn = nor; R.ax = vec3(1, 0, 0); R.ay = vec3(0, 1, 0);
    if (nor.z > .2) { vec4 E = tx(10), M = tx(11); vec2 r = M.xy * 1.30, a = (p.xy - E.xy) / r, b = (p.xy - E.zw) / r; vec4 G = tx(12); float k = exp(-pow(dot(a, a), 1.6)) * step(.5, mod(G.y, 2.)) + exp(-pow(dot(b, b), 1.6)) * step(1.5, G.y); p.z -= .017 * k; vec2 g = (p.xy - vec2(0., G.z)) / vec2(.13, .075); p.z += G.w * .045 * exp(-dot(g, g)); }
    { vec2 c = vec2((abs(pos.x) - .37) / .115, (pos.y - .405) / .105); p += nor * tx(20).x * .052 * exp(-dot(c, c)) * smoothstep(-.10, .12, pos.z); }
    R.p = mood(p) * S; R.n = normalize(nor / S);
    float sh = length(vec2((pos.y - .5), pos.z)); if (abs(pos.x) > .4) R.ao *= mix(.50, 1., smoothstep(.095, .165, sh));
    if (pos.y < .3) { vec2 l = abs(pos.xz) - vec2(.29, .13); R.ao *= mix(.45, 1., smoothstep(.07, .16, length(l))) ; } R.ao *= mix(.62, 1., smoothstep(-1., -.1, nor.y));
  } else {
    int id = int(part.x + .5); vec3 p0, p1, p2, A, Y; float x0;
    if (id < 3) { float s = id == 1 ? -1. : 1.; A = vec3(s, 0, 0); Y = vec3(0, 1, 0); p0 = vec3(s * .43, .5, 0.) * S; p1 = tx(1 + id * 2).xyz; p2 = tx(2 + id * 2).xyz; }
    else { vec4 f = tx(id < 5 ? 7 : 8); vec2 d = (id == 3 || id == 5) ? f.xy : f.zw; A = vec3(0, -1, 0); Y = vec3(1, 0, 0); vec3 h = vec3((id == 3 || id == 5) ? -.29 : .29, 0., id < 5 ? .13 : -.13) * S; p0 = h + vec3(0., .24 * S.y, 0.); p2 = h + vec3(0., .044 + d.x, d.y); p1 = vec3(p0.x, mix(p0.y, p2.y, .5), mix(p0.z, p2.z, .35)); }
    float w = pos.x, u = 1. - w; vec3 C = p0 * u * u + p1 * 2. * u * w + p2 * w * w, D = normalize((p1 - p0) * u + (p2 - p1) * w + A * 1e-4), Z = cross(A, Y);
    vec3 y = swing(Y, A, D), z = swing(Z, A, D); R.p = C + D * part.y + y * pos.y + z * pos.z; R.n = D * nor.x + y * nor.y + z * nor.z;
    float L = .5 * (distance(p0, p1) + distance(p1, p2) + distance(p0, p2)); R.q = vec3(-u * L + part.y + 3. * part.x, pos.yz); R.qn = nor; R.ax = D; R.ay = y;
    R.ao = mix(.42, 1., smoothstep(-.02, .07, sdBlock(R.p / S))); R.len = mix(.55, .85, w); if (T14.z > .5 && dot(vec2(id == 1 || id == 3 || id == 5 ? -.29 : .29, id > 4 ? -.13 : .13) * (id < 3 ? vec2(1., 0.) : vec2(1.)), T13.zw) > .05) { R.p = vec3(-T13.z * .2, .5, -T13.w * .1); R.len = 0.; }
  }
  if (T14.w > .5 || T13.y > .001 || T14.x < .9999) { if (T14.w > .5) R.cut = T13.x - dot(R.p.xz, T13.zw); splitWarp(R.p, T13, T14); }
  return R;
}
vec3 toWorld(vec3 p) { vec4 v = vec4(p, 1.); return vec3(dot(tx(0), v), dot(tx(1), v), dot(tx(2), v)); }
vec3 dirWorld(vec3 n) { return normalize(vec3(dot(tx(0).xyz, n), dot(tx(1).xyz, n), dot(tx(2).xyz, n))); }
vec3 lamps(vec3 n) { vec4 a = tx(15), b = tx(16), c = tx(17); vec3 o = tx(18).xyz; return max(a.rgb + vec3(a.w, b.xy) * n.x + vec3(b.zw, c.x) * n.y + c.yzw * n.z, 0.); }
float crowd(vec3 n) { vec4 o = tx(18); return 1. - clamp(dot(n, o.xyz) * .55 + .28 * o.w, 0., .78); }
`;
