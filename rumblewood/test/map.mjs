// Map sanity across seeds: reachability, spawnable loot, timing.
import { loadSim } from './sim-harness.mjs';
const G = loadSim(['GameMap', 'MAP_R']);
let worst = 1e9;
for (let s = 1; s <= 12; s++) {
  const t = performance.now(), m = new G.GameMap(s * 7919), ms = performance.now() - t;
  const bad = m.crates.filter(c => !m.walkable(m.snap(c.x, c.z).x, m.snap(c.x, c.z).z)).length;
  const kinds = {}; for (const o of m.obstacles) kinds[o.kind] = (kinds[o.kind] || 0) + 1;
  const p = performance.now(); let len = 0; for (let i = 0; i < 20; i++) len += m.path(m.randomPoint(-40, -40, 20), m.randomPoint(40, 40, 20)).length; const pm = (performance.now() - p) / 20;
  worst = Math.min(worst, m.reach);
  console.log(`seed ${s}: ${ms.toFixed(0)}ms obst ${m.obstacles.length} bush ${m.bushes.length} crates ${m.crates.length} pois ${m.pois.length} bridges ${m.bridges.length} fords ${m.fords.length} reach ${m.reach} path ${pm.toFixed(1)}ms ${len / 20} bad ${bad}`);
}
if (worst < 12000) { console.error('FAIL: part of an island is cut off'); process.exit(1); }
