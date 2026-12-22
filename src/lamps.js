// Everything that gives light, and the bill for it: the hero bulb and its socket, about 250 lamps, the cords the light runs through, the cash register, the receipt.
import * as THREE from 'three';
import { createPatterns } from './lamps/patterns.js';
import { lampMaterials } from './lamps/material.js';
import { createStock, lampLights as groupLights, glow, filament } from './lamps/stock.js';
export { glow, filament };

export const lampLights = (t, bulb) => groupLights(t, bulb, filament(t));

// shop.patchAir (optional) gives every material here the light of its own place in the room
export async function createLamps({ renderer, shop = null, only = null, parts = null }) {
  const group = new THREE.Group(), pat = createPatterns(renderer), mat = lampMaterials(pat), want = (k) => !parts || parts.includes(k), live = [];
  const out = { group, mat, pat, lampLights, update(t, { bulb = null } = {}) { for (const f of live) f(t, bulb); } };
  if (want('stock')) { const S = createStock(mat, { only }); group.add(S.group); live.push((t) => S.update(t)); out.stock = S; }
  for (const [k, load] of Object.entries({ cords: () => import('./lamps/cords.js'), bulb: () => import('./lamps/bulb.js'), register: () => import('./lamps/register.js'), receipt: () => import('./receipt.js') })) if (want(k)) { let M; try { M = await load(); } catch (e) { console.log('[film] lamps, no ' + k + ': ' + e.message); continue; } const o = M.create({ renderer, pat, mat, stock: out.stock }); group.add(o.group); live.push((t, b) => o.update(t, b)); out[k] = o; }
  if (shop?.patchAir) { const seen = new Set(); group.traverse(o => { const m = o.material; if (m?.isMeshStandardMaterial && !seen.has(m)) { seen.add(m); m.userData.lit = true; shop.patchAir(m); } }); }
  return out;
}
