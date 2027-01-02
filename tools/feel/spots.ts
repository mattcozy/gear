// sh tools/feel/run.sh spots mayday ...
// Finds places for Insanity's pickups: open floor, well apart, in the order you would run past them. Paste what it prints into src/sim/insanity_spots.ts.
import { mapOf } from '../../src/sim/maps'; import { navOf } from '../../src/sim/nav'; import { Match } from '../../src/sim/match'; import { MOVE } from '../../src/sim/tuning';
for (const id of process.argv.slice(2)) {
  const map = mapOf(id), m = new Match(map), nav = navOf(map, m.space, map.spawns.slice(0, 1)), S = m.space;
  const roomy = nav.nodes.filter((n) => { for (const r of [0.9]) for (let k = 0; k < 8; k++) { const x = n.x + Math.cos(k * 0.785) * r, z = n.z + Math.sin(k * 0.785) * r; if (S.blocked(x, n.y, z, MOVE.height, MOVE.step, 0.3) || Math.abs(S.floor(x, n.y, z) - n.y) > 0.2) return false; } return S.roof(n.x, n.y + 1, n.z) - n.y > 2.3 && Math.abs(n.x) < map.halfX - 2 && Math.abs(n.z) < map.halfZ - 2 && !map.wet?.(n.x, n.z); });
  const mid = { x: 0, y: 0, z: 0 }, back = roomy.filter((n) => nav.path(n, map.spawns[0]).length > 1 || Math.hypot(n.x - map.spawns[0].x, n.z - map.spawns[0].z) < 1), got = [back.reduce((a, b) => (Math.hypot(b.x, b.z) > Math.hypot(a.x, a.z) ? b : a), back[0] ?? { ...mid, out: [], cost: [] })];
  while (got.length < 16) { let best = back[0], bd = -1; for (const n of back) { const d = Math.min(...got.map((g) => Math.hypot(g.x - n.x, g.z - n.z) + Math.abs(g.y - n.y) * 1.5)); if (d > bd) { bd = d; best = n; } } got.push(best); }
  got.sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));
  console.log(id, JSON.stringify(got.map((g) => [g.x, +g.y.toFixed(2), g.z])), 'rooms', back.length);
}
