// ONE LIGHT BULB. The only clock of the film: shots, beats, places. Picture and sound both read this file. Pure functions of seconds.
export const FPS = 24, DURATION = 20, FRAMES = 480;
export const SHOTS = [
  { id: 's1_alone',   t0: 0.0,  t1: 2.2 },   // small, a glass bulb balanced on his head. Two hops. For the third we look DOWN from the empty socket: tiny Clawd far below. Flop.
  { id: 's2_spawn',   t0: 2.2,  t1: 5.0 },   // an idea. He splits: 1, 2, 4, 8. Then they pour out of every drawer, crate and lampshade of the shop.
  { id: 's3_tower',   t0: 5.0,  t1: 8.8 },   // ONE TAKE: the tower builds itself, passes him and the bulb upward along a spiral, the camera climbs with him
  { id: 's4_turn',    t0: 8.8,  t1: 11.5 },  // the thread meets the socket. He does not turn the bulb. The whole tower turns. Three heaves. Click. Nothing.
  { id: 's5_light',   t0: 11.5, t1: 13.8 },  // the filament warms, BING. Light runs along the cords, hundreds of lamps wake, the tower melts down cheering
  { id: 's6_bill',    t0: 13.8, t1: 17.6 },  // DING. The register prints a receipt that never ends. It rolls to his feet. We READ it, close. Gulp. Pof, pof, pof: gone.
  { id: 's7_refund',  t0: 17.6, t1: 20.0 },  // alone with the bill. He looks up: one helper still hangs on the bulb. It unscrews, dark, the bulb lands on his head = frame 0
];
export const BEATS = {
  hop1: 0.35, hop2: 0.85, hop3: 1.40, fromAbove: 1.30, flop: 1.95, lookUp: 2.15,
  idea: 2.70, split1: 3.05, split2: 3.40, split3: 3.75, flood: 4.05,
  towerStart: 5.0, liftOff: 5.35, towerDone: 8.3, topArrive: 8.6,
  thread: 9.05, heave1: 9.65, heave2: 10.15, heave3: 10.65, click: 10.90, nothing: 10.95,
  filament: 11.55, bing: 11.75, waveStart: 11.80, waveEnd: 13.20, meltStart: 12.5, meltEnd: 13.75,
  ding: 14.00, printStart: 14.10, receiptAtFeet: 15.25, read: 15.40, readEnd: 16.45, gulp: 16.80, pofStart: 17.05, pofEnd: 17.60,
  lookAtLamp: 17.80, helperShrug: 18.10, unscrew: 18.35, dark: 18.80, bulbFalls: 18.85, receiptBack: 19.0, catch: 19.35,
};
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const loopT = (t) => ((t % DURATION) + DURATION) % DURATION;
export const shotAt = (t) => SHOTS.find(s => t >= s.t0 && t < s.t1) || SHOTS[SHOTS.length - 1];
export const hsh = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---- space. 1 unit = Clawd's body width = 25 cm in the shop. y = 0 floor, +z toward the camera, the tower stands on the axis x = z = 0.
export const CLAWD_H = 0.86;                      // feet to top of the head
export const RINGS = [32, 30, 28, 26, 24, 22, 20, 18, 16, 14, 12, 10, 8, 6, 4, 2];   // helpers per level, 0 = floor. Each ring stands on the heads below, 0.35 further in
export const HELPERS = RINGS.reduce((a, b) => a + b, 0);                            // this number is printed on the receipt
export const RING_R = RINGS.map(n => n < 2 ? 0 : 1.10 / (2 * Math.sin(Math.PI / n)));  // shoulder to shoulder on a circle
export const TOWER_TOP = RINGS.length * CLAWD_H;  // hero stands here
export const BULB = { r: 0.36, len: 1.05 };       // on his head: glass down, brass thread up
export const SOCKET = { x: 0, y: TOWER_TOP + CLAWD_H + BULB.len - 0.14, z: 0 };     // mouth of the pendant socket, opening downward
export const SHOP = { x0: -13, x1: 13, z0: -10, z1: 11, ceil: 21, register: { x: 8.6, y: 4.0, z: -3.6, ry: -0.75 } };
// how lit a lamp is: the light runs outward from the bulb along the cords. 0 = dead, 1 = on, short overshoot when it wakes
export const wakeAt = (x, y, z) => BEATS.waveStart + (BEATS.waveEnd - BEATS.waveStart) * clamp(Math.hypot(x - SOCKET.x, y - SOCKET.y, z - SOCKET.z) / 24) ** 0.85;
export const lampOn = (x, y, z, t) => { const a = loopT(t) - wakeAt(x, y, z); if (a <= 0 || loopT(t) >= BEATS.dark) return 0; return clamp(a / 0.07) * (1 + 0.9 * Math.exp(-a * 7)); };
export const bulbOn = (t) => { t = loopT(t); if (t < BEATS.filament || t >= BEATS.dark) return 0; return t < BEATS.bing ? 0.10 * smooth(BEATS.filament, BEATS.bing, t) : 1 + 1.2 * Math.exp(-(t - BEATS.bing) * 6); };
