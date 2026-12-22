// Looks at the moving picture (src/act.js, src/camera.js) and says when things really touch, so that cues.js can be compared with it.
import { BEATS as B, DURATION, SHOTS } from '../timeline.js';
import { heroAt, states, towerYaw } from '../act.js';
import { cameraAt } from '../camera.js';
import { CUES as C } from './cues.js';
export function compareWithAct() {
  const S = 1 / 240, out = [], n = Math.round(B.towerStart / S), y = Array.from({ length: n + 2 }, (_, i) => heroAt(i * S).p[1]), near = (list, t) => list.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a, 1e9), row = (name, t, list) => { const v = near(list, t); out.push(`${name.padEnd(8)} sound ${t.toFixed(3)}  picture ${v > 1e8 ? '-' : v.toFixed(3)}  ${v > 1e8 ? '' : Math.round((t - v) * 1000) + ' ms'}`); };
  const up = [], land = []; for (let i = 1; i < n; i++) { if (y[i] - y[i - 1] < 0.002 && y[i + 1] - y[i] > 0.002) up.push(i * S); if (y[i - 1] - y[i] > 0.0021 && y[i] - y[i + 1] < 0.0021) land.push(i * S); }
  C.hops.forEach((t, i) => row('hop' + (i + 1), t, up)); C.lands.forEach((t, i) => row('land' + (i + 1), t, land)); C.walk.forEach((t, i) => row('walk' + (i + 1), t, land)); row('ideaLand', C.ideaLand, land);
  const turn = []; for (let t = SHOTS[3].t0; t < B.filament; t += S) { const d = (a) => towerYaw(a + S) - towerYaw(a); if (d(t) > 0.004 && d(t - S) <= 0.004) turn.push(t); } C.heaves.forEach((t, i) => row('heave' + (i + 1), t, turn));                         // the top of the tower starts to turn
  { const z = (t) => cameraAt(t).pos[2], t0 = B.read + 0.005, a = z(t0), b = z(B.readEnd - 0.01); let t = t0; while (t < B.readEnd && Math.abs(z(t) - a) < 0.985 * Math.abs(b - a)) t += S; row('total', C.total, [t]); }                                          // the close-up has made 98.5% of its way to the number
  const gone = []; let last = null; for (let t = B.pofStart - 0.1; t < B.pofStart + 0.3; t += 1 / 96) { const c = states(t).helpers.filter(h => h.on > 0.95).length; if (last !== null && c < last) gone.push(t); last = c; } C.pofs.slice(0, 3).forEach((t, i) => row('pof' + (i + 1), t, gone));                                          // a helper begins to shrink
  return out;
}
