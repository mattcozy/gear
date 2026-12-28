// Where bots can walk. Built once per map by flooding out from the spawns with the real collision code, so it can't disagree with it.
import { MOVE } from './tuning';
import type { Space, Vec3 } from './solid';

const CELL = 0.5, DROP = 3.3, DETOUR = 12;
interface Node extends Vec3 { out: number[]; cost: number[] }

const kept = new WeakMap<object, Nav>();
/** the one for this map, built the first time anyone asks */
export const navOf = (map: object, space: Space, seeds: Vec3[]): Nav => { let n = kept.get(map); if (!n) kept.set(map, (n = space.bare(() => new Nav(space, seeds)))); return n; };

export class Nav {
  nodes: Node[] = [];
  private index = new Map<string, number>();
  private cost = new Float64Array(0); private prev = new Int32Array(0); private mark = new Int32Array(0); private done = new Int32Array(0); private keys: number[] = []; private vals: number[] = []; private run = 0;
  constructor(readonly space: Space, seeds: Vec3[]) {
    const queue: number[] = [];
    for (const s of seeds) queue.push(this.node(Math.round(s.x / CELL) * CELL, s.y, Math.round(s.z / CELL) * CELL));
    const seen = new Set(queue), flood = () => { while (queue.length) {
      const i = queue.shift()!, a = this.nodes[i];
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const y = this.walk(a, dx * CELL, dz * CELL); if (y === null) continue;
        const j = this.node(a.x + dx * CELL, y, a.z + dz * CELL);
        // hugging walls costs a little more, so paths keep off corners
        const tight = space.blocked(a.x + dx * CELL, y, a.z + dz * CELL, 1.5, MOVE.step, 0.55) ? 0.5 : 0;
        a.out.push(j); a.cost.push(Math.hypot(dx, dz) * CELL + tight + Math.abs(y - a.y) * 0.5);
        if (!seen.has(j)) { seen.add(j); queue.push(j); }
      }
    } }; flood();
    // ladders join the ground in front of them to whatever is behind their top. Dear enough that nobody goes up without a reason
    for (const L of space.ladders) {
      const foot = this.nearest({ x: L.x + L.sin * 0.5, y: space.floor(L.x + L.sin * 0.5, 0.5, L.z + L.cos * 0.5), z: L.z + L.cos * 0.5 }), near = this.nodes[foot]; if (!near || Math.hypot(near.x - L.x, near.z - L.z) > 1.4) continue;
      const top = this.node(Math.round((L.x - L.sin * 0.6) / CELL) * CELL, L.h, Math.round((L.z - L.cos * 0.6) / CELL) * CELL), cost = (L.h - near.y) * 3; near.out.push(top); near.cost.push(cost); this.nodes[top].out.push(foot); this.nodes[top].cost.push(cost); if (!seen.has(top)) { seen.add(top); queue.push(top); flood(); }
    }
  }
  private key(x: number, y: number, z: number) { return `${Math.round(x / CELL)},${Math.round(y / 0.6)},${Math.round(z / CELL)}`; }
  private node(x: number, y: number, z: number) {
    const k = this.key(x, y, z), had = this.index.get(k); if (had !== undefined) return had;
    this.nodes.push({ x, y, z, out: [], cost: [] }); this.index.set(k, this.nodes.length - 1); return this.nodes.length - 1;
  }
  /** take one small step. Returns the new height, or null if something is in the way. */
  private walk(a: Vec3, dx: number, dz: number): number | null {
    let y = a.y;
    for (const t of [0.5, 1]) {
      const x = a.x + dx * t, z = a.z + dz * t;
      if (this.space.blocked(x, y, z, MOVE.height)) return null;
      const f = this.space.floor(x, y, z); if (y - f > DROP) return null;
      y = f;
    }
    return this.space.blocked(a.x + dx, y, a.z + dz, MOVE.height) ? null : y;
  }
  /** is the straight line between two points walkable? */
  straight(a: Vec3, b: Vec3, /** the match's own, with whatever has been put up in it */ space = this.space): boolean {
    const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / 0.25); let y = a.y;
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      if (space.blocked(x, y, z, MOVE.height, MOVE.step, 0.36)) return false;
      const f = space.floor(x, y, z); if (Math.abs(f - y) > 0.5) return false; y = f;
    }
    return Math.abs(y - b.y) < 0.6;
  }
  nearest(p: Vec3): number {
    let best = -1, bd = Infinity;
    for (let i = 0; i < this.nodes.length; i++) { const n = this.nodes[i], dx = n.x - p.x, dz = n.z - p.z, dy = (n.y - p.y) * 3, d = dx * dx + dz * dz + dy * dy; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  /** walls put up since the match began cost `DETOUR` to go through, so the way round wins unless it is long, and someone shut in still gets a path */
  path(from: Vec3, to: Vec3, space = this.space): Vec3[] {
    const s = this.nearest(from), g = this.nearest(to); if (s < 0 || g < 0) return [];
    // scratch space is kept between searches. `mark` says which numbers belong to this one.
    const N = this.nodes.length; if (this.cost.length !== N) { this.cost = new Float64Array(N); this.prev = new Int32Array(N); this.mark = new Int32Array(N); this.done = new Int32Array(N); }
    const { cost, prev, mark, done, keys, vals } = this, run = ++this.run, G = this.nodes[g]; let size = 1; keys[0] = 0; vals[0] = s; cost[s] = 0; prev[s] = -1; mark[s] = run;
    while (size) {
      const i = vals[0]; size--;
      if (size) { const k = keys[size], v = vals[size]; let p = 0; for (;;) { let c = p * 2 + 1; if (c >= size) break; if (c + 1 < size && keys[c + 1] < keys[c]) c++; if (keys[c] >= k) break; keys[p] = keys[c]; vals[p] = vals[c]; p = c; } keys[p] = k; vals[p] = v; }
      if (i === g) break; if (done[i] === run) continue; done[i] = run;
      const n = this.nodes[i], c = cost[i];
      for (let k = 0; k < n.out.length; k++) {
        const j = n.out[k], m = this.nodes[j], v = c + n.cost[k] + (space.extra.length && space.inExtra(m.x, m.y + MOVE.step, m.z, 1) ? DETOUR : 0); if (mark[j] === run && v >= cost[j]) continue;
        cost[j] = v; prev[j] = i; mark[j] = run; const key = v + Math.hypot(m.x - G.x, m.z - G.z); let q = size++; while (q) { const p = (q - 1) >> 1; if (keys[p] <= key) break; keys[q] = keys[p]; vals[q] = vals[p]; q = p; } keys[q] = key; vals[q] = j;
      }
    }
    if (mark[g] !== run) return [];
    const out: Vec3[] = []; for (let i = g; i >= 0; i = prev[i]) out.push(this.nodes[i]);
    return out.reverse();
  }
}
