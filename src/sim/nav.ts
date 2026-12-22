// Where bots can walk. Built once per map by flooding out from the spawns with the real collision code, so it can't disagree with it.
import { MOVE } from './tuning';
import type { Space, Vec3 } from './solid';

const CELL = 0.5, DROP = 3.3;
interface Node extends Vec3 { out: number[]; cost: number[] }

export class Nav {
  nodes: Node[] = [];
  private index = new Map<string, number>();
  constructor(readonly space: Space, seeds: Vec3[]) {
    const queue: number[] = [];
    for (const s of seeds) queue.push(this.node(Math.round(s.x / CELL) * CELL, s.y, Math.round(s.z / CELL) * CELL));
    const seen = new Set(queue);
    while (queue.length) {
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
  straight(a: Vec3, b: Vec3): boolean {
    const l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(l / 0.25); let y = a.y;
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n;
      if (this.space.blocked(x, y, z, MOVE.height, MOVE.step, 0.36)) return false;
      const f = this.space.floor(x, y, z); if (Math.abs(f - y) > 0.5) return false; y = f;
    }
    return Math.abs(y - b.y) < 0.6;
  }
  nearest(p: Vec3): number {
    let best = -1, bd = Infinity;
    for (let i = 0; i < this.nodes.length; i++) { const n = this.nodes[i], d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2 + ((n.y - p.y) * 3) ** 2; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  path(from: Vec3, to: Vec3): Vec3[] {
    const s = this.nearest(from), g = this.nearest(to); if (s < 0 || g < 0) return [];
    const G = this.nodes[g], cost = new Map([[s, 0]]), prev = new Map<number, number>(), done = new Set<number>(), heap: [number, number][] = [[0, s]];
    const up = (i: number) => { while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const down = () => { let i = 0; for (;;) { let m = i; for (const c of [i * 2 + 1, i * 2 + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } };
    while (heap.length) {
      const [, i] = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; down(); }
      if (i === g) break; if (done.has(i)) continue; done.add(i);
      const n = this.nodes[i], c = cost.get(i)!;
      for (let k = 0; k < n.out.length; k++) {
        const j = n.out[k], v = c + n.cost[k]; if (v >= (cost.get(j) ?? Infinity)) continue;
        cost.set(j, v); prev.set(j, i); const m = this.nodes[j]; heap.push([v + Math.hypot(m.x - G.x, m.z - G.z), j]); up(heap.length - 1);
      }
    }
    if (!cost.has(g)) return [];
    const out: Vec3[] = []; for (let i: number | undefined = g; i !== undefined; i = prev.get(i)) out.push(this.nodes[i]);
    return out.reverse();
  }
}
