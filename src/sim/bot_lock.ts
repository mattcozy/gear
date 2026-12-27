// What a bot wants in Lockout: where to go, whether to stay there, and when to put its hands on a server. Bot does the walking and the fighting.
import { LOCK, TICK } from './tuning';
import { MOVE } from './tuning';
import type { Vec3 } from './solid';
import { eyeOf, type Player } from './player';
import type { Match } from './match';
import type { Nav } from './nav';
import { front } from './sites';
import { SPENT } from './lockout';

export interface Task { go: Vec3; /** close enough */ near: number; /** once there: stand and watch, instead of moving on */ watch: boolean; /** hold the button when you can */ use: boolean; /** nothing you hear is worth leaving for */ firm: boolean }

const kept = new WeakMap<Nav, Vec3[][]>();
/** Places that see the front of each server from 4 to 14 m, with something solid at their back or side */
const posts = (m: Match, nav: Nav): Vec3[][] => {
  let all = kept.get(nav); if (!all) kept.set(nav, (all = m.lock!.sites.map((s) => {
    const f = front(s, 0.7), at = { x: f.x, y: f.y + 1.2, z: f.z }, out: Vec3[] = []; for (const n of nav.nodes) { const d = Math.hypot(n.x - f.x, n.z - f.z); if (d < 4 || d > 14 || Math.abs(n.y - s.y) > 2.2 || !m.space.blocked(n.x, n.y, n.z, 1.2, MOVE.step, 0.8) || !m.space.clear({ x: n.x, y: n.y + MOVE.eye, z: n.z }, at)) continue; if (out.every((q) => Math.hypot(q.x - n.x, q.z - n.z) > 1.4)) out.push({ x: n.x, y: n.y, z: n.z }); }
    return out.length ? out : [f];
  }))); return all;
};

export class LockPlan {
  private post: Vec3 | null = null; private stay = 0; private was = ''; private lone = false; private wait = 0; private helping = false;
  constructor(private me: Player, private match: Match, private nav: Nav, private random: () => number) {}
  private any(l: Vec3[]) { return l[Math.floor(this.random() * l.length)]; }
  /** where I am among my side's living bots, always in the same order */
  private rank() { return this.match.players.filter((p) => p.team === this.me.team).indexOf(this.me); }
  private closest(to: Vec3, able: (p: Player) => boolean) { let best: Player | null = null, d = Infinity; for (const p of this.match.players) if (p.alive && p.team === this.me.team && able(p)) { const l = Math.hypot(p.x - to.x, p.z - to.z) + Math.abs(p.y - to.y) * 2; if (l < d) { d = l; best = p; } } return best; }
  /** hold somewhere near a server for a while, then somewhere else near it */
  private hold(site: number, time: [number, number], firm: boolean): Task {
    const p = this.me; if (this.post && Math.hypot(p.x - this.post.x, p.z - this.post.z) < 1) this.stay -= TICK; if (!this.post || this.stay <= 0) { this.post = this.any(posts(this.match, this.nav)[site]); this.stay = time[0] + this.random() * (time[1] - time[0]); }
    return { go: this.post, near: 0.6, watch: true, use: false, firm };
  }
  /** null outside Lockout, or when wandering about like in any other mode is fine */
  next(foe: boolean): Task | null {
    const L = this.match.lock, p = this.me; if (!L || L.calm) { this.was = ''; return null; } const key = `${L.round}${L.stage}`; if (this.was !== key) { this.was = key; this.post = null; this.lone = this.random() < 0.2; this.wait = this.random() * 2.5; } this.wait -= TICK;
    const attack = p.team === L.attack, K = L.key;
    if (L.stage === 'play' && attack) {
      if (K.who === p.id) { const f = front(L.sites[L.aim]), mates = this.match.players.some((q) => q !== p && q.alive && q.team === p.team); /* let somebody else go through the door first */ if (this.wait > 0 && mates) return { go: p, near: 9, watch: false, use: false, firm: true }; return { go: f, near: 0.35, watch: false, use: !foe || L.clock < LOCK.encrypt + 1.5 || p.using > LOCK.encrypt * 0.7, firm: true }; }
      if (K.who < 0 && K.who !== SPENT) { const near = this.closest(K, (q) => q.bot); if (near === p) return { go: K, near: 0.3, watch: false, use: false, firm: true }; return null; }
      // a person has it: go where they are heading
      const by = this.match.get(K.who); if (by && !by.bot) { const d = L.sites.map((s) => Math.hypot(s.x - by.x, s.z - by.z)); if (Math.min(...d) < 22) L.aim = d[0] < d[1] ? 0 : 1; }
      return this.lone && L.clock > LOCK.round * 0.55 ? null : this.hold(L.aim, [3, 7], false);
    }
    if (L.stage === 'play') {
      const at = (this.rank() + L.round) % 2, now = this.match.time; if (foe) L.sites.forEach((s, i) => { if (Math.hypot(s.x - p.x, s.z - p.z) < 16) L.met[i] = now; });
      // hands on a server make a noise you can hear across the building
      for (const q of this.match.players) if (q.using > 0 && Math.hypot(q.x - p.x, q.z - p.z) < 26) L.met[q.useAt] = now;
      const help = now - L.met[1 - at] < 5 && now - L.met[at] > 5, site = help ? 1 - at : at; if (help !== this.helping) { this.helping = help; this.post = null; } return this.hold(site, help ? [2, 5] : [5, 12], help);
    }
    if (attack) return this.hold(L.site, [5, 10], L.clock < 20);
    // somebody has to open it again, and the rest keep the way clear
    const s = L.sites[L.site], f = front(s), near = this.closest(f, (q) => q.bot || q.using > 0), hands = this.match.players.find((q) => q.alive && q.team === p.team && q.using > 0);
    if (hands ? hands === p : near === p) return { go: f, near: 0.35, watch: false, use: !foe || p.using > LOCK.decrypt * 0.75 || L.clock < LOCK.decrypt + 2, firm: true };
    return this.hold(L.site, [3, 7], true);
  }
}
/** the ways worth watching from here: the long, open ones */
export function views(m: Match, p: Player): number[] { const e = eyeOf(p), all = Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8; return [a, m.space.ray(e, { x: -Math.sin(a), y: 0, z: -Math.cos(a) }, 25).t] as const; }).sort((a, b) => b[1] - a[1]); return all.slice(0, 5).map(([a]) => a); }
