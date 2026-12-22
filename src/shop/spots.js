// The plan of the shop: every place other modules need. Pure data, computed once with hashes (no Math.random). Units: 1 = 25 cm, y = 0 floor.
// The light bake (tools/build_shop.py) puts a coloured light at every `lamp` point, so a lamp that keeps its colour and place lights the room by itself.
import { SHOP, SOCKET, BEATS, hsh, loopT, clamp, smooth } from '../timeline.js';

// ---- the building. Walls carry cabinets: a deep base with a ledge, a shallower upper part, a gallery, a second row of cabinets, then small high openings.
export const PLAN = {
  baseTop: 4.0, baseDepth: 2.0, upperDepth: 1.1, upperTop: 9.0,           // cabinet fronts: x = -13 + depth, z = -10 + depth ...
  galY: 10.0, galThick: 0.5, galDepth: 2.8, railH: 2.7,                   // walkway top, slab, how far it stands out, balustrade height
  gUpperDepth: 1.0, gUpperTop: 15.0, winY: 17.8, winR: 1.05,              // gallery cabinets, centre and half size of the openings
  railY: 20.0, railStep: 1.3,                                            // iron lamp rails under the ceiling run along z, at x = k * 1.3
  counter: { x0: 7.7, x1: 10.0, z0: -7.4, z1: 5.0, top: 4.0 },           // the long oak counter, the register stands on it (SHOP.register)
  bench: { x0: -11.0, x1: -8.5, z0: 3.6, z1: 8.6, top: 3.5 },            // the workbench
};
export const SUN_DIR = [13, -17.8, 6.5].map(v => v / Math.hypot(13, 17.8, 6.5));   // the way the light travels. The main beam ends at x = y = z = 0
export const OPENINGS = [                                                // { wall, u = z or x of the centre, k = strength of the sun in it }
  { wall: 'left', u: -6.5, k: 1.0 }, { wall: 'left', u: -1.2, k: 0.30 }, { wall: 'left', u: 4.1, k: 0.55 }, { wall: 'left', u: 9.0, k: 0.2 },
  { wall: 'back', u: -9.6, k: 0.25 }, { wall: 'back', u: -5.6, k: 0.0 }, { wall: 'back', u: -1.6, k: 0.85 }, { wall: 'back', u: 2.4, k: 0.0 }, { wall: 'back', u: 6.4, k: 0.6 }, { wall: 'back', u: 10.4, k: 0.2 },
];

// ---- lamp colours: warm ones lead, the bright ones come in loose clusters, so pools of colour stay readable
export const LAMP_COLORS = { amber: '#ffab4a', cream: '#ffdca6', honey: '#ff8a2b', rose: '#ff5f86', coral: '#ff6a45', turquoise: '#2fd9cf', sky: '#58a8ff', violet: '#a96bff', lime: '#a8e545', emerald: '#33d58a' };
const WARM = ['amber', 'cream', 'honey', 'amber', 'cream'], BRIGHT = ['turquoise', 'rose', 'violet', 'lime', 'coral', 'sky', 'emerald', 'rose', 'turquoise'];
const colorAt = (x, y, z, i) => { const cl = Math.floor((x + 20) / 4.2) + 7 * Math.floor((z + 20) / 4.2) + 31 * Math.floor(y / 4.2); return hsh(i, 5) < 0.46 ? WARM[Math.floor(hsh(i, 6) * WARM.length)] : BRIGHT[Math.floor((hsh(i, 7) < 0.6 ? hsh(cl, 8) : hsh(i, 9)) * BRIGHT.length)]; };

// ---- hanging lamps. { id, kind, hook: [x,y,z] where the cord or arm is fixed, lamp: [x,y,z] centre of the light, r: largest radius of the shade, h: largest height, color, hex }
//  kind 'rail'    = cord straight down from an iron ceiling rail
//       'gallery' = short cord from under the gallery floor
//       'arm'     = brass arm, fixed to a post of the balustrade, reaching inward
//  Clear of everything built, of each other and of each other's cords, if the shade stays inside r and h (centred on lamp).
const beamDist = (x, y, z) => { const [a, b, c] = SUN_DIR, k = x * a + y * b + z * c; return Math.hypot(x - a * k, y - b * k, z - c * k); };   // distance to the main sunbeam
export const POST_Z = [-5.0, -1.9, 1.2, 4.3, 7.4], POST_X = [-8.0, -4.8, -1.6, 1.6, 4.8, 8.0];   // main posts of the balustrade (side galleries: z, back gallery: x)
function hooks() {
  const L = [], P = PLAN, add = (kind, hook, lamp, r, h) => { const i = L.length, color = colorAt(...lamp, i); L.push({ id: i, kind, hook, lamp, r, h, color, hex: LAMP_COLORS[color] }); };
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const z = -6.4 + i * 1.72 + (hsh(i, s + 20) - .5) * .4, x = s * (10.78 + (hsh(i, s + 30) - .5) * .25), y = 7.0 + hsh(i, s + 40) * 1.35; add('gallery', [x, P.galY - P.galThick, z], [x, y, z], 0.42 + .13 * hsh(i, s + 50), 1.1); }
  for (let i = 0; i < 11; i++) { const x = -9.2 + i * 1.84 + (hsh(i, 21) - .5) * .4, z = -7.88 + (hsh(i, 31) - .5) * .2, y = 7.1 + hsh(i, 41) * 1.3; add('gallery', [x, P.galY - P.galThick, z], [x, y, z], 0.42 + .12 * hsh(i, 51), 1.1); }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const z = POST_Z[i], y = 12.0 + (hsh(i, s + 60) - .5) * .5, x = s * (13 - P.galDepth); add('arm', [x, 11.4, z], [x - s * 1.0, y, z], 0.42, 1.0); }
  for (let i = 0; i < 6; i++) { const x = POST_X[i], z = -10 + P.galDepth; add('arm', [x, 11.4, z], [x, 12.0 + (hsh(i, 61) - .5) * .5, z + 1.0], 0.42, 1.0); }
  const xi = 13 - P.galDepth, zb = -10 + P.galDepth, zf = 11 - P.galDepth;   // inner edges of the gallery
  for (let n = 0; n < 60000 && L.length < 222; n++) {
    const q = L.length < 62 ? 0 : L.length < 100 ? 1 : 2, r = [0.62 + .33 * hsh(n, 1), 0.48 + .25 * hsh(n, 1), 0.30 + .24 * hsh(n, 1)][q], h = r * (1.5 + .5 * hsh(n, 2));
    const x = Math.round((hsh(n, 3) * 2 - 1) * 9.4) * P.railStep, z = -9.2 + 18.9 * hsh(n, 4), y = q === 0 ? 6.6 + 6.5 * hsh(n, 10) : 7 + 11.9 * hsh(n, 10) ** .85, d = Math.hypot(x, z);
    if (d < (y > 6 + h ? 5.5 : 7) + r) continue;                                              // the tower and the camera climb here
    if (z > 0 && Math.abs(x) < 3.5 + r) continue;                                             // open view from the front to the hero and the socket
    if (beamDist(x, y, z) < r + 1.25) continue;                                               // the main sunbeam stays whole
    if (y - h / 2 < P.galY + P.railH + 1.1) { if (Math.abs(x) > xi - r - .25 || z < zb + r + .25 || z > zf - r - .25) continue; }   // inside the balustrade
    else if (Math.abs(x) > 11.7 - r || z < -8.8 + r || z > 9.6 - r) continue;
    if (y + h / 2 > P.railY - .5) continue;
    if (L.some(o => { const hd = Math.hypot(o.lamp[0] - x, o.lamp[2] - z), vd = Math.abs(o.lamp[1] - y); if (hd < o.r + r + .12 && vd < (o.h + h) / 2 + .15) return true; if (o.kind !== 'rail') return o.kind === 'arm' && hd < r + .5 && y < o.lamp[1]; return hd < .1 + (o.lamp[1] > y ? o.r : r); })) continue;
    add('rail', [x, P.railY - .08, z], [x, y, z], r, h);
  }
  return L;
}

export const LAMP_HOOKS = hooks();

// ---- standing lamps. { id, p: [x,y,z] middle of the foot, r, h: free space, lamp: [x,y,z] where the bake has the light, ry: which way is front, color, hex }
const stand = [
  [8.9, 4.0, -6.5, .62, 2.6, -1.57], [9.0, 4.0, -.6, .55, 2.2, -1.57], [8.9, 4.0, 1.6, .75, 2.9, -1.57], [9.0, 4.0, 4.1, .6, 2.3, -1.2],                          // counter
  [-10.2, 3.5, 4.4, .55, 2.4, 1.57], [-10.1, 3.5, 7.9, .6, 2.6, 1.9],                                                                                        // workbench
  [-11.42, 4.0, -7.2, .36, 1.9, 1.57], [-11.42, 4.0, -3.4, .36, 2.2, 1.57], [-11.42, 4.0, .2, .36, 1.8, 1.57], [-11.42, 4.0, 2.4, .36, 2.2, 1.57],             // ledge of the left cabinets
  [-9.6, 4.0, -8.42, .36, 2.1, 0], [-6.2, 4.0, -8.42, .36, 1.8, 0], [-4.3, 4.0, -8.42, .36, 2.3, 0], [4.4, 4.0, -8.42, .36, 2.2, 0], [6.7, 4.0, -8.42, .36, 1.8, 0], [9.4, 4.0, -8.42, .36, 2.3, 0],
  [-12.4, 15.0, -9.0, .45, 1.7, 1.2], [-12.45, 15.0, -4.0, .45, 1.6, 1.57], [-12.45, 15.0, 1.5, .45, 1.7, 1.57], [-12.45, 15.0, 6.6, .45, 1.6, 1.57],         // on top of the gallery cabinets
  [12.45, 15.0, -7.2, .45, 1.8, -1.57], [12.45, 15.0, -3.2, .45, 2.4, -1.57], [12.45, 15.0, .6, .45, 1.9, -1.57], [12.45, 15.0, 4.4, .45, 2.5, -1.57], [12.45, 15.0, 8.0, .45, 1.9, -1.57],
  [-6.9, 15.0, -9.45, .45, 1.8, 0], [1.4, 15.0, -9.45, .45, 1.8, 0], [6.9, 15.0, -9.45, .45, 1.8, 0],
  [-9.3, 0, -6.6, .8, 5.6, .8], [11.0, 0, 7.6, .75, 5.8, -.9], [-9.4, 0, 9.7, .7, 5.2, 2.2],                                                                    // floor lamps
];
export const SHELF_SPOTS = stand.map(([x, y, z, r, h, ry], i) => { const color = colorAt(x, y, z, i + 400); return { id: i, p: [x, y, z], r, h, ry, lamp: [x, y + h * .72, z], color, hex: LAMP_COLORS[color] }; });

// ---- places helpers jump out of. { id, kind, p: feet inside at rest, dir: unit vector of the first jump, at: when it opens (s), w: free width }
//  kind 'drawer' (slides out by itself, p moves with it: use doorP), 'crate' and 'box' (open top), 'rail' (over the balustrade), 'shade' (from behind or under)
const D = [], door = (kind, p, dir, w, o = {}) => { const l = Math.hypot(...dir); D.push({ id: D.length, kind, p, dir: dir.map(v => v / l), w, ...o }); };
export const DRAWER = { w: 1.5, h: [1.22, 1.06, 0.98], y: [0.42, 1.68, 2.78], open: 1.15 };       // the big drawers of the base cabinets: three rows. open = how far they slide
const dr = (wall, col, row, k = .9) => { const y = DRAWER.y[row] + .12, u = drawerU(wall, col), f = PLAN.baseDepth; if (wall === 'left') door('drawer', [-13 + f - .55, y, u], [1, k, .15], 1.1, { wall, col, row }); if (wall === 'back') door('drawer', [u, y, -10 + f - .55], [.1, k, 1], 1.1, { wall, col, row }); if (wall === 'counter') door('drawer', [PLAN.counter.x0 + .55, y, u], [-1, k, .2], 1.1, { wall, col, row }); if (wall === 'front') door('drawer', [u, y, 11 - f + .55], [0, k, -1], 1.1, { wall, col, row }); };
// centre of a drawer column along its wall. left: 0..6 (z -7.2 -> 2), back: 0..4 left of the switchboard, 5..9 right of it, counter: 0..7, front: 0..5
export function drawerU(wall, c) { return wall === 'left' ? -7.1 + c * 1.55 : wall === 'back' ? (c < 5 ? -10.2 + c * 1.55 : 4.0 + (c - 5) * 1.55) : wall === 'counter' ? -6.55 + c * 1.53 : (c < 3 ? -7.6 + c * 1.55 : 4.5 + (c - 3) * 1.55); }
for (const [c, r] of [[0, 2], [0, 0], [1, 1], [2, 0], [2, 2], [4, 1], [5, 0], [5, 2], [6, 0], [6, 2]]) dr('left', c, r);
for (const [c, r] of [[1, 1], [1, 2], [2, 0], [3, 2], [4, 1], [4, 0], [5, 2], [5, 0], [6, 1], [7, 2], [7, 0]]) dr('back', c, r);
for (const [c, r] of [[0, 1], [1, 2], [1, 0], [3, 1], [4, 2], [4, 0], [5, 1], [6, 2], [7, 0], [7, 1]]) dr('counter', c, r);
for (const [c, r] of [[0, 1], [1, 2], [2, 0], [3, 2], [4, 1], [5, 0]]) dr('front', c, r);
// open crates and boxes: p = inside, on the bottom. The builder puts the wood around them
export const CRATES = [
  { p: [-8.7, 0, 1.6], w: 1.9, h: 1.35, ry: .22 }, { p: [-7.7, 0, -6.4], w: 1.7, h: 1.5, ry: -.3 }, { p: [6.4, 0, -6.6], w: 1.8, h: 1.3, ry: .35 }, { p: [8.9, 0, 6.6], w: 2.0, h: 1.4, ry: -.2 }, { p: [8.6, 0, 8.9], w: 1.7, h: 1.3, ry: .4 }, { p: [-7.4, 0, 9.6], w: 1.7, h: 1.4, ry: -.5 }, { p: [-6.0, 0, -7.2], w: 1.4, h: 1.1, ry: .1 },
  { p: [8.9, 1.52, 6.5], w: 1.5, h: 1.05, ry: .25, box: 1 },
];
CRATES.forEach(c => door(c.box ? 'box' : 'crate', [c.p[0], c.p[1] + .1, c.p[2]], [-c.p[0] * .06, 1, -c.p[2] * .06], c.w - .3, { ry: c.ry }));
for (const [x, z] of [[-10.2, -6.5], [-10.2, -3.4], [-10.2, -.3], [-10.2, 2.8], [-10.2, 5.9], [10.2, -6.5], [10.2, -3.4], [10.2, -.3], [10.2, 2.8], [10.2, 5.9]]) door('rail', [x + Math.sign(x) * .75, PLAN.galY, z], [-Math.sign(x), .9, .1], 1.2);
for (const x of [-6.4, -3.2, 0, 3.2, 6.4]) door('rail', [x, PLAN.galY, -7.95], [.05, .9, 1], 1.2);
door('shade', [11.0, 0, 2.2], [-1, 1.4, .1], 1); door('shade', [-9.7, 0, 6.2], [1, .6, -.1], 1.2);     // from behind the counter, from under the workbench
export const DOORS = D.map(d => ({ ...d, at: BEATS.flood - .12 + .62 * hsh(d.id, 77) }));
// how far a drawer is open, 0..1. A few always stand ajar. They shoot out one after another at the flood and roll shut while the helpers vanish
export const SELF = { i: 18, t: .66 };        // this one closes by itself while he hops, nobody touched it
export const doorOpen = (i, t) => { t = loopT(t); const d = DOORS[i], rest = hsh(i, 78) < .22 ? .10 + .16 * hsh(i, 79) : 0; if (d.kind !== 'drawer') return 0; if (i === SELF.i && t > SELF.t && t < d.at) { const u = clamp((t - SELF.t) / .16); return rest * (u < 1 ? 1 - u * u : .10 * Math.exp(-(t - SELF.t - .16) * 14) * Math.abs(Math.sin((t - SELF.t - .16) * 24))); } const a = t - d.at, out = a <= 0 ? 0 : 1 - Math.exp(-a * 15) * Math.cos(a * 17), c0 = BEATS.pofStart + .75 * hsh(i, 80), back = smooth(c0, c0 + .45, t); return rest + (1 - rest) * clamp(out, 0, 1.12) * (1 - back); };
// feet position for that moment: drawers carry their passenger with them
export const doorP = (i, t) => { const d = DOORS[i], k = d.kind === 'drawer' ? doorOpen(i, t) * DRAWER.open : 0, n = d.wall === 'left' ? [1, 0, 0] : d.wall === 'counter' ? [-1, 0, 0] : d.wall === 'front' ? [0, 0, -1] : [0, 0, 1]; return d.p.map((v, j) => v + n[j] * k); };
