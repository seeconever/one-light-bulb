// ONE LIGHT BULB soundtrack: 20 s, stereo, no samples, no Web Audio. render() returns the same samples everywhere.
// Four stems (music, foley, voices, room) in three worlds: before the click, between the wire and the bell, after the bell. The tail of one world never enters the next.
import { DURATION, SHOTS, BEATS as B } from '../timeline.js';
import { Stem, curve, db, filterLoop, makeRoom } from './dsp.js';
import { SEGMENTS, placeScore } from './score.js';
import { placeFoley } from './foley.js';
import { placeVoices } from './acting.js';
import { placeRoom } from './room.js';
import { loudness, master, truePeaks } from './master.js';

export const roomsOf = (sr) => ({
  near: makeRoom(sr, { rt: 0.24, tilt: [1, 1, 0.8, 0.5], colour: [0.6, 1, 0.8, 0.35], pre: 0.002, early: 9, spread: 0.014, earlyGain: 1.1, seed: 8101 }),        // the floor in front of a wooden counter
  hall: makeRoom(sr, { rt: 1.05, tilt: [0.8, 1.05, 0.9, 0.55], colour: [0.5, 1, 0.75, 0.35], pre: 0.016, early: 12, spread: 0.055, earlyGain: 0.9, seed: 8102 }), // two storeys of cabinets and tiles
  high: makeRoom(sr, { rt: 1.45, tilt: [0.5, 0.9, 1.1, 1], colour: [0.2, 0.7, 1, 0.8], pre: 0.034, early: 9, spread: 0.08, earlyGain: 0.6, seed: 8104 }),        // up under the glass roof, among two hundred lamps
  glow: makeRoom(sr, { rt: 1.45, tilt: [0.6, 0.9, 1, 1], colour: [0.35, 0.8, 1, 0.8], pre: 0.018, early: 8, spread: 0.06, earlyGain: 0.5, seed: 8103 }),         // the same room, lit
});
export const STEMS = ['music', 'foley', 'voices', 'room'];
export const MIX = { gain: { music: db(-0.5), foley: db(1), voices: db(-2), room: db(0) }, target: -14, ceiling: -2.1 };
// the arc of the whole film, dB: small, growing, a held breath, brightest when the light comes, dry, tender
const ARC = curve([[0, -2], [SHOTS[1].t0 - 0.1, -1], [SHOTS[1].t0, 0], [B.towerStart, -4.5], [B.topArrive - 0.1, -3.8], [B.thread, -1.5], [B.click, 0], [B.filament, 0], [B.bing + 0.1, 0.5], [B.bing + 0.25, -0.8], [B.waveEnd, -0.8], [B.meltEnd, 0], [B.ding, 0], [B.ding + 0.01, 0.5], [B.pofStart, -0.5], [B.pofEnd, -2.3], [B.dark, -3.2], [DURATION, -2]]);
// [t, gain] of every world, for music and for everything else. The breath of doubt is a world of its own (SEGMENTS)
const A0 = [[0, 1], [B.click - 0.01, 1], [B.click + 0.012, 0]], A1 = [[0, 1], [B.click + 0.045, 1], [B.click + 0.09, 0]], up = [[B.filament - 0.003, 0], [B.filament, 1], [B.ding - 0.004, 1]], C0 = curve([[0, 1], [B.flood, 1], [B.towerStart, 0], [B.ding - 0.002, 0], [B.ding - 0.001, 1]]);
const GATES = [[curve(A0), curve(A1)], [curve([...up, [B.ding + 0.01, 0]]), curve([...up, [B.ding + 0.05, 0]])], [C0, C0]];
export function render({ sr = 48000, log = () => {} } = {}) {
  const N = Math.round(sr * DURATION), rooms = roomsOf(sr), events = [], worlds = SEGMENTS.map(() => Object.fromEntries(STEMS.map(k => [k, new Stem(sr, N, rooms)]))), hush = new Stem(sr, N, {});
  const pick = (t) => { let k = 0; SEGMENTS.forEach(([a], i) => { if (t >= a - 0.002) k = i; }); return k; };
  const route = (name) => ({ sr, N, add(x, t, g = 1, pan, send, dry, info = {}) { if (info.tag || info.duck) events.push({ x, t, gain: g, stem: name, ...info }); (t > B.click + 0.05 && t < B.filament - 0.01 ? hush : x.length === N ? worlds[0][name] : worlds[pick(t)][name]).add(x, t, g, pan, send, dry); if (x.length === N) for (const w of worlds.slice(1)) w[name].add(x, t, g, pan, send, dry); } });
  placeScore(route('music')); log('score'); placeVoices(route('voices')); log('voices'); placeFoley(route('foley')); log('foley'); placeRoom(route('room')); log('room');
  // music makes way: every sound that must be understood may push it down by `duck` dB while it lasts
  const M = 480, D = new Float32Array(Math.ceil(N / M) + 1); for (const e of events) if (e.duck) for (let k = 0; k < D.length; k++) for (const lap of [-DURATION, 0, DURATION]) { const t = k * M / sr + lap, d = Math.min(e.x.length / sr, 0.9), q = Math.min(1, Math.max(0, (t - e.t + 0.03) / 0.03)) * Math.min(1, Math.max(0, (e.t + d + 0.10 - t) / 0.14)); if (q > 0) D[k] = Math.min(10, Math.max(D[k], e.duck * q)); }
  const duck = (i) => { const u = i / M, k = Math.floor(u); return db(-(D[k] + (D[k + 1] - D[k]) * (u - k))); };
  const bus = Object.fromEntries(STEMS.map(k => [k, [new Float32Array(N), new Float32Array(N)]]));
  worlds.forEach((w, k) => STEMS.forEach(name => { const [l, r] = w[name].render(rooms), gate = GATES[k][name === 'music' ? 0 : 1], [L, R] = bus[name]; for (let i = 0; i < N; i++) { const t = i / sr, g = gate(t); L[i] += l[i] * g; R[i] += r[i] * g; } })); { const [l, r] = hush.render({}); for (let i = 0; i < N; i++) { bus.voices[0][i] += l[i]; bus.voices[1][i] += r[i]; } } log('rooms');
  // tone of each stem, the arc, the ducking. Nothing below 36 Hz; less wool around 300, less bite around 3 k, a little air
  for (const name of STEMS) for (const x of bus[name]) { filterLoop(x, sr, 'hp', name === 'music' ? 36 : 60, 0.7); const mud = filterLoop(x.slice(), sr, 'bp', 320, 0.9), bite = filterLoop(x.slice(), sr, 'bp', 3000, 0.9), air = filterLoop(x.slice(), sr, 'hp', 6000, 0.6), m = TONE[name]; for (let i = 0; i < N; i++) x[i] = (x[i] + m[0] * mud[i] + m[1] * bite[i] + m[2] * air[i]) * MIX.gain[name] * db(ARC(i / sr)) * (name === 'music' ? duck(i) : 1); }
  const L = new Float32Array(N), R = new Float32Array(N); for (const name of STEMS) for (let i = 0; i < N; i++) { L[i] += bus[name][0][i]; R[i] += bus[name][1][i]; }
  const m = master(L, R, sr, MIX), k = db(m.gain); for (const name of STEMS) for (const x of bus[name]) for (let i = 0; i < N; i++) x[i] *= k; log('master');
  return { sr, L: m.L, R: m.R, stems: bus, events, arc: ARC, info: { rawLufs: m.raw, gainDb: m.gain, limiterDb: m.maxGR, gr: m.gr } };
}
const TONE = { music: [-0.18, 0.12, 1.9], foley: [-0.12, 0.05, 1.8], voices: [-0.22, 0.5, 2.6], room: [0, 0, 0] };
export { loudness, truePeaks };
