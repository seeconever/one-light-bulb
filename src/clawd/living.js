// What keeps a face alive: darting eyes, blinks, trembling lips, and what the rest of the body does with a feeling. Pure functions of t (seconds) and of a seed.
// Everything repeats after LOOP seconds, so the film can run in a circle.
import { DURATION as LOOP, clamp, lerp, smooth, hsh } from '../timeline.js';
const { sin, cos, PI, floor, abs, max } = Math;
const wave = (t, hz, ph = 0) => sin(2 * PI * (Math.max(1, Math.round(hz * LOOP)) / LOOP * t + ph)), saw = (t, hz, ph = 0) => { const u = Math.max(1, Math.round(hz * LOOP)) / LOOP * t + ph; return u - floor(u); };
const bump = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x)), up = (x) => max(0, x);

// small quick jumps of the eyes, then rest. Returns [x, y] in units of `look`
export function dart(t, seed) {
  const n = 15 + floor(hsh(seed, 31) * 12), u = t / LOOP * n + hsh(seed, 32), i = floor(u), at = (j, k) => { const m = ((j % n) + n) % n * 1.7 + seed * 3.1; return (hsh(m, 33 + k) - 0.5) * 2 * (hsh(m, 36) > 0.5 ? 1 : 0.2); };
  const w = smooth(0, 0.05 * n / LOOP, u - i); return [lerp(at(i - 1, 0), at(i, 0), w) * 0.17, lerp(at(i - 1, 1), at(i, 1), w) * 0.10];
}
// 0 open, 1 shut. Everybody has his own rhythm, now and then a double blink
export function blinkOf(t, seed) {
  const n = 5 + floor(hsh(seed, 41) * 4), u = t / LOOP * n + hsh(seed, 42), i = ((floor(u) % n) + n) % n, s = (u - floor(u)) * LOOP / n - 0.3 - 1.2 * hsh(seed + i * 7, 43), one = (a) => bump(0, 0.05, 0.07, 0.16, a); return max(one(s), hsh(seed + i, 44) > 0.75 ? one(s - 0.24) : 0);
}

// The body. cheeks: puffed 0..1, hair: wool stands on end, pale: colour drains, pear: + sinks into his seat, - rises and gets broad on top (the height stays), tremble, still: 1 = eyes do not dart, open: 1 = never blinks,
// squash: only used when a state asks for it with feel: 0..1, because other toys or the bulb may stand on his head
const NONE = { cheeks: 0, hair: 0, pale: 0, pear: 0, tremble: 0, still: 0, open: 0, squash: 0 }, B = (o) => ({ ...NONE, ...o });
export const BODY = {
  neutral: B({}), happy: B({ pear: -0.04 }), idea: B({ pear: -0.12, squash: -0.08 }), surprised: B({ pear: -0.16, hair: 0.15, squash: -0.10 }), shocked: B({ pear: -0.20, hair: 0.45, pale: 0.12, squash: -0.14, open: 1 }), scream: B({ pear: -0.20, hair: 0.8, pale: 0.35, tremble: 0.7, open: 1 }), panic: B({ hair: 0.4, tremble: 0.5 }),
  sad: B({ pear: 0.24, squash: 0.09 }), teary: B({ pear: 0.18, tremble: 0.15, squash: 0.06 }), guilty: B({ pear: 0.16, squash: 0.05 }), sheepish: B({ pear: 0.10 }), relief: B({ pear: 0.18, squash: 0.06 }), sleepy: B({ pear: 0.20 }), shrug: B({ pear: -0.06 }), innocent: B({ pear: -0.04 }), nervous: B({ pear: 0.06, tremble: 0.2 }), gulp: B({ pear: 0.06, hair: 0.15 }),
  effort: B({ pear: 0.10, tremble: 0.45, cheeks: 0.25 }), strain: B({ pear: 0.16, tremble: 1, cheeks: 0.45 }), gritted: B({ pear: 0.12, tremble: 0.9, cheeks: 0.3 }), determined: B({ pear: -0.06 }), angry: B({ tremble: 0.4, cheeks: 0.3 }), cheering: B({ pear: -0.10 }), starry: B({ pear: -0.10 }), noble: B({ pear: -0.14 }), stuffed: B({ cheeks: 1, pear: 0.1 }),
  hopeful_big: B({ pear: -0.08, still: 0.6, squash: -0.04 }), pout: B({ pear: 0.24, still: 0.7, tremble: 0.12, squash: 0.08 }), eureka: B({ pear: -0.24, hair: 0.25, open: 1, still: 1, squash: -0.14 }), proud: B({ pear: -0.22, cheeks: 1, squash: -0.03 }), deadpan: B({ pear: 0.10, still: 1, open: 1 }), doubt: B({ pear: 0.04, still: 0.5 }),
  overjoyed: B({ pear: -0.12, cheeks: 0.35, squash: -0.05 }), counting: B({ still: 1, open: 1, pear: -0.03 }), horror1: B({ pale: 0.35, hair: 0.35, still: 1, open: 1, pear: -0.06, squash: -0.03 }), horror2: B({ pale: 0.68, hair: 0.75, still: 1, open: 1, pear: -0.14, tremble: 0.35, squash: -0.08 }), horror3: B({ pale: 1, hair: 1.15, still: 1, open: 1, pear: -0.24, tremble: 0.9, squash: -0.16 }),
  soul_out: B({ pale: 0.85, still: 1, open: 1, pear: 0.26, squash: 0.08 }), suspicious: B({ still: 0.8, pear: 0.05 }), whistle: B({ cheeks: 0.45, pear: -0.05, still: 0.6 }),
  strain_a: B({ cheeks: 1, pear: 0.18, tremble: 1 }), strain_b: B({ cheeks: 0.35, pear: 0.10, tremble: 0.8, still: 1, open: 1 }), strain_c: B({ pear: 0.14, tremble: 0.9, cheeks: 0.2 }), giggle: B({ cheeks: 0.55, pear: 0.04 }), awe: B({ pear: -0.12, still: 0.8, squash: -0.04 }), guilty_side: B({ pear: 0.18, still: 0.5, tremble: 0.1, squash: 0.05 }),
};
export const bodyOf = (n) => BODY[n] || BODY.neutral;
export const shiver = (t, seed) => 0.6 * wave(t, 9.4, hsh(seed, 51)) + 0.4 * wave(t, 7.1, hsh(seed, 52));

// Faces that move by themselves. P = parts of this face (copies), s = seed, w = how present the face is. Positions are in body widths.
const twinkle = (P, t, s, r = 0.030) => { for (const [k, d] of [['glint_L', 0], ['glint_R', 0.37]]) if (P[k]) { const u = saw(t, 0.9, hsh(s, 61) + d), a = 2 * PI * (u * 0.35 + d), g = sin(PI * u) ** 2; P[k].x += r * cos(a); P[k].y += r * 0.9 * sin(a); P[k].rot = u * 0.9; P[k].sx *= g; P[k].sy *= g; } };
export const LIVE = {
  hopeful_big(P, t, s) { const q = 1 + 0.018 * wave(t, 2.1, hsh(s, 62)); for (const k of ['eye_L', 'eye_R']) { P[k].sx *= q; P[k].sy *= 2 - q; P[k].y += 0.004 * wave(t, 1.1); } for (const k of ['brow_L', 'brow_R']) P[k].y += 0.007 * wave(t, 1.1, 0.1); P.mouth_fill.sy *= 1 + 0.12 * wave(t, 1.6); twinkle(P, t, s, 0.036); },
  pout(P, t, s) { const j = wave(t, 5.6, hsh(s, 63)), h = 0.55 + 0.45 * wave(t, 0.8, hsh(s, 64)); P.mouth_line.x += 0.0035 * j * h; P.mouth_line.morph.wavy = 0.22 + 0.22 * j * h; P.lip.x += 0.0045 * j * h; P.lip.y += 0.004 * wave(t, 4.4) * h; P.lip.sx *= 1 + 0.08 * wave(t, 6.1); for (const k of ['wet_L', 'wet_R']) P[k].sy *= 1 + 0.16 * wave(t, 1.3, k === 'wet_L' ? 0 : 0.2); for (const k of ['eye_L', 'eye_R']) P[k].sx *= 1 + 0.012 * wave(t, 4.1); },
  eureka(P, t) { const u = saw(t, 1.6), g = bump(0, 0.16, 0.5, 0.9, u); for (const k of ['sparks_L', 'sparks_R']) { P[k].morph.out = u * 1.4; P[k].sx *= 0.45 + 0.55 * g; P[k].sy *= g; } for (const k of ['eye_L', 'eye_R']) { P[k].sx *= 1 + 0.03 * wave(t, 1.6, 0.1); P[k].sy *= 1 + 0.03 * wave(t, 1.6, 0.1); } P.mouth_laugh.sy *= 1 + 0.07 * wave(t, 1.6, 0.05); twinkle(P, t, 1, 0.028); },
  proud(P, t) { for (const k of ['eyeArcUp_L', 'eyeArcUp_R']) P[k].y += 0.004 * wave(t, 0.7); P.brow_L.y += 0.006 * wave(t, 0.7); P.brow_R.y += 0.006 * wave(t, 0.7, 0.08); },
  deadpan(P, t, s) { const u = saw(t, 0.35, hsh(s, 65)) * 2.86, b = bump(0.9, 1.25, 1.4, 1.8, u); for (const k of ['eye_L', 'eye_R']) { P[k].morph.lid = lerp(P[k].morph.lid, 1, b); P[k].sy *= lerp(1, 0.16, b); P[k].y -= 0.016 * b; } },
  doubt(P, t, s) { const a = wave(t, 0.45, hsh(s, 66)); P.eye_R.y += 0.004 * a; P.brow_R.y += 0.008 * a; P.eye_L.morph.lid += 0.06 * a; P.mouth_line.x += 0.006 * wave(t, 0.6); },
  overjoyed(P, t, s) { for (const [k, d] of [['eyeStar_L', 0], ['eyeStar_R', 0.5]]) { const q = 1 + 0.07 * wave(t, 2.2, d); P[k].sx *= q; P[k].sy *= q; P[k].rot = 0.13 * wave(t, 1.1, d); } const l = abs(wave(t, 2.2)); P.mouth_laugh.sy *= 0.90 + 0.16 * l; P.mouth_laugh.y += 0.004 * l; const u = saw(t, 0.7, hsh(s, 67)), e = u * u; P.tear.y -= 0.12 * e; P.tear.x += 0.028 * e; const g = bump(0, 0.18, 0.82, 1, u); P.tear.sx *= g; P.tear.sy *= g * (1 + 0.25 * e); twinkle(P, t, s, 0.034); },
  counting(P, t, s) { const u = saw(t, 1.15, hsh(s, 68)), v = u < 0.84 ? (floor(u / 0.84 * 6) + smooth(0, 0.45, (u / 0.84 * 6) % 1)) / 6 : 1 - smooth(0.84, 0.97, u); for (const k of ['eyeWhite_L', 'eyeWhite_R']) { P[k].morph.px = lerp(-0.85, 0.85, v); P[k].morph.py = -0.35 - 0.1 * wave(t, 0.5); } const a = abs(wave(t, 3.45)), b = hsh(floor(saw(t, 0.05) * 138), 69); P.mouth_fill.morph = { tall: a * (b > 0.5 ? 0.9 : 0.2), wide: b > 0.5 ? 0 : 0.5 * a }; P.mouth_fill.sy *= 0.35 + 0.65 * a; P.brow_L.y += 0.004 * wave(t, 1.15); },
  horror1(P, t) { P.mouth_scream.x += 0.0015 * wave(t, 6.3); for (const k of ['eyeWhite_L', 'eyeWhite_R']) P[k].morph.px = 0.05 * wave(t, 7.2); },
  horror2(P, t) { P.mouth_scream.morph.w1 = 0.45 * wave(t, 2.6); P.mouth_scream.morph.w2 = 0.45 * wave(t, 2.6, 0.25); P.mouth_scream.sx *= 1 + 0.04 * wave(t, 6.7); for (const k of ['eyeWhite_L', 'eyeWhite_R']) { P[k].morph.px = 0.07 * wave(t, 8.3); P[k].morph.py = 0.05 * wave(t, 6.1); } },
  horror3(P, t) { P.mouth_scream.morph.w1 = 1.05 * wave(t, 3.4); P.mouth_scream.morph.w2 = 1.05 * wave(t, 3.4, 0.25); P.mouth_scream.sy *= 1 + 0.05 * wave(t, 4.8); P.mouth_scream.sx *= 1 + 0.05 * wave(t, 7.1); for (const [k, d] of [['eyeWhite_L', 0], ['eyeWhite_R', 0.3]]) { P[k].morph.px = 0.09 * wave(t, 8.7, d); P[k].morph.py = 0.07 * wave(t, 7.3, d); P[k].sx *= 1 + 0.02 * wave(t, 6.4, d); } for (const k of ['brow_L', 'brow_R']) P[k].y += 0.003 * wave(t, 8.1); },
  soul_out(P, t) { P.mouth_scream.morph.w1 = 0.9 * wave(t, 0.9); P.mouth_scream.morph.w2 = 0.9 * wave(t, 0.9, 0.25); P.ghost.rot += 0.07 * wave(t, 0.55); P.ghost.sy *= 1 + 0.06 * wave(t, 0.55, 0.2); P.ghost.sx *= 1 + 0.04 * wave(t, 0.85); P.eyeWhite_L.y += 0.003 * wave(t, 0.55); P.eyeWhite_R.y += 0.003 * wave(t, 0.55); },
  suspicious(P, t, s) { const u = saw(t, 0.4, hsh(s, 70)), k = bump(0.12, 0.30, 0.80, 0.94, u); for (const e of ['eye_L', 'eye_R']) { P[e].y += lerp(-0.012, 0.024, k); P[e].x += lerp(-0.014, 0.012, k); P[e].morph.lid -= 0.12 * k; } P.brow_R.y += 0.022 * k; P.mouth_line.x += 0.012 * k; },
  whistle(P, t, s) { const a = wave(t, 1.5); P.mouth_o.sx *= 1 + 0.12 * a; P.mouth_o.sy *= 1 + 0.12 * a; for (const e of ['eye_L', 'eye_R']) P[e].x += 0.006 * wave(t, 0.35, hsh(s, 71)); P.sweat.y -= 0.012 * saw(t, 0.6); const u = saw(t, 0.75), g = bump(0.02, 0.2, 0.7, 0.98, u); P.note.x += 0.24 * u; P.note.y += 0.26 * u + 0.012 * sin(u * 14); P.note.rot = 0.25 * sin(u * 9); P.note.sx *= g; P.note.sy *= g; },
  strain_a(P, t, s) { const j = shiver(t, s); P.mouth_teeth.sx *= 1 + 0.03 * j; P.mouth_teeth.y += 0.002 * j; P.eyeChevron_L.morph.squeeze = 0.85 + 0.15 * j; P.eyeChevron_R.morph.squeeze = 0.85 + 0.15 * j; P.blush_L.sx *= 1 + 0.12 * wave(t, 1.4); },
  strain_b(P, t, s) { const j = shiver(t, s); P.eyeWhite_L.morph.px += 0.06 * j; P.eyeWhite_R.morph.px -= 0.06 * j; P.mouth_line.morph.wavy = 0.8 + 0.25 * j; P.sweat.y -= 0.03 * saw(t, 0.9, hsh(s, 72)); },
  strain_c(P, t, s) { const j = shiver(t, s); P.tongue.rot += 0.09 * wave(t, 1.8, hsh(s, 73)); P.tongue.sy *= 1 + 0.05 * j; P.eye_R.morph.lid += 0.05 * j; P.eyeChevron_L.morph.squeeze = 0.9 + 0.1 * j; },
  giggle(P, t, s) { const b = up(wave(t, 4.2, hsh(s, 74))) * (0.55 + 0.45 * wave(t, 0.7, hsh(s, 75))); P.mouth_laugh.sy *= 0.78 + 0.34 * b; P.mouth_laugh.y += 0.006 * b; for (const k of ['eyeArcUp_L', 'eyeArcUp_R']) P[k].y += 0.007 * b; },
  awe(P, t, s) { for (const k of ['eye_L', 'eye_R']) P[k].sy *= 1 + 0.014 * wave(t, 0.9, hsh(s, 76)); P.mouth_fill.sy *= 1 + 0.08 * wave(t, 0.6); twinkle(P, t, s, 0.034); },
  guilty_side(P, t, s) { const u = saw(t, 0.3, hsh(s, 77)), k = bump(0.55, 0.60, 0.80, 0.85, u); for (const e of ['eye_L', 'eye_R']) { P[e].x += 0.040 * k; P[e].y += 0.010 * k; } P.mouth_line.x += 0.003 * wave(t, 3.1); P.sweat.y -= 0.02 * saw(t, 0.45, hsh(s, 78)); },
};
