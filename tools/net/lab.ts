// A pretend internet and pretend people, to measure how online play feels. Run with tools/net/lab.sh
import { Match, FFA, TDM, hitPlayer, type Rules } from '../../src/sim/match';
import { MAPS, mapOf } from '../../src/sim/maps';
import { Nav } from '../../src/sim/nav';
import { Bot, NORMAL } from '../../src/sim/bot';
import { aimOf, eyeOf, forwardOf, type Command, type Player } from '../../src/sim/player';
import { AMX27, PISTOL, PRIMARIES } from '../../src/sim/weapons';
import { kitOf, type EquipId, type GearId, type Kit } from '../../src/sim/kit';
import { NetHost } from '../../src/net/host';
import { NetClient, type Person } from '../../src/net/client';

export const rng = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const navs = new Map<string, Nav>(), navFor = (id: string) => { let n = navs.get(id); if (!n) navs.set(id, (n = new Nav(new Match(mapOf(id)).space, mapOf(id).spawns.slice(0, 1)))); return n; };
const pct = (a: number[], q: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)] : 0), r2 = (v: number) => Math.round(v * 100) / 100;
export interface Net { rtt: number; jitter: number; loss: number; every?: number }
/** one direction of a connection: late, uneven, out of order, and it drops things */
class Link { private q: { at: number; a: Uint8Array }[] = []; bytes = 0; packets = 0; biggest = 0; constructor(private n: Net, private random: () => number) {}
  send(now: number, a: Uint8Array) { this.bytes += a.length; this.packets++; this.biggest = Math.max(this.biggest, a.length); if (this.random() < this.n.loss) return; this.q.push({ at: now + this.n.rtt / 2 + this.random() * this.n.jitter, a }); }
  due(now: number) { const out = this.q.filter((p) => p.at <= now); if (out.length) this.q = this.q.filter((p) => p.at > now); return out.sort((a, b) => a.at - b.at).map((p) => p.a); } }
const TICKMS = 1000 / 60;
/** who the middle of the crosshair is on */
function centre(m: Match, p: Player, seen: boolean) { const from = eyeOf(p), a = aimOf(p), d = forwardOf(a.yaw, a.pitch); let t = m.space.ray(from, d).t, id = -1; for (const q of m.players) { if (q === p || !q.alive || q.team === p.team) continue; const at = seen ? (m as unknown as { pose(a: Player, b: Player): Player | null }).pose(p, q) : q, h = at && hitPlayer(from, d, at); if (h && h.t < t) { t = h.t; id = q.id; } } return id; }
const onShot = (m: Match, f: (p: Player) => void) => { const o = m as unknown as { shoot(p: Player, a: boolean): void }, was = o.shoot; o.shoot = function (p, a) { f(p); was.call(this, p, a); }; };

export function play(o: { nets: Net[]; seats: number; minutes: number; map?: string; full?: boolean; rewind?: boolean; most?: number; seed?: number; ffa?: boolean }) {
  const map = mapOf(o.map ?? 'dockyard'), nav = navFor(map.id), R = rng(o.seed ?? 11), any = <T,>(a: T[]) => a[Math.floor(R() * a.length)], base = o.ffa ? FFA : TDM, rules: Rules = { ...base, limit: Infinity, seconds: Infinity, warmup: 0 }, m = new Match(map, R, rules), host = new NetHost(m, { rewind: o.rewind, most: o.most }), bots: Bot[] = [];
  const kit = (): Kit => o.full ? kitOf([any(PRIMARIES.slice(0, 4)), PISTOL], any(['frag', 'frag', 'flash', 'thermite'] as EquipId[]), [], any(['stim', 'knees', 'magnet'] as GearId[])) : kitOf([AMX27, PISTOL], 'mine', [], 'boots');
  const people: Person[] = Array.from({ length: o.seats }, (_, id) => ({ id, name: 'p' + id, team: o.ffa ? id : id % 2, bot: id >= o.nets.length, kit: kit() })); for (const q of people) m.add(q.name, q.team, q.bot, q.kit);
  let now = 0; const S = { shots: 0, agree: 0, saw: 0, sawHit: 0, dead: 0, off: [] as number[], fixes: [] as number[], lives: 0, starved: 0, frames: 0, hurts: 0, cover: 0, coverMs: [] as number[], shoves: 0 }, shotAt = new Map<string, { on: number; at: Map<number, { x: number; z: number }> }>(), cur = { seq: 0 };
  const guests = o.nets.map((n, id) => {
    const p = m.get(id)!, up = new Link(n, R), down = new Link(n, R), c: NetClient = new NetClient(map, rules, people, id, (a) => up.send(now, a), { every: () => n.every ?? 2 }), brain = new Bot(c.me, c.match, nav, NORMAL, R), trail: { me: { x: number; y: number; z: number }; at: Map<number, { x: number; y: number; z: number }> }[] = [];
    host.join(p, (a) => down.send(now, a), () => n.every ?? 2); let seq = 0; onShot(c.match, () => { const on = centre(c.match, c.me, false); shotAt.set(id + ':' + seq, { on, at: new Map(c.match.players.filter((q) => q.alive).map((q) => [q.id, { x: q.x, z: q.z }])) }); });
    c.onFix = (jump, life) => { if (life) S.lives++; else { S.fixes.push(jump); if (c.me.shove > 0 || p.shove > 0) S.shoves++; } };
    return { p, up, down, c, brain, trail, run() {
      for (const a of down.due(now)) for (const e of c.receive(a)) if (e.type === 'hurt' && e.who === id && e.by !== id) {
        S.hurts++; const see = (t: (typeof trail)[0]) => { const f = t.at.get(e.by); return !!f && [0.4, 1.2, 1.63].some((h) => m.space.clear({ x: f.x, y: f.y + 1.6, z: f.z }, { x: t.me.x, y: t.me.y + h, z: t.me.z })); }; let back = 0; while (back < trail.length && !see(trail[trail.length - 1 - back])) back++; if (back > 0) { S.cover++; S.coverMs.push(back * TICKMS); }
      }
      c.frame(); const cmd = brain.command(); seq++; const keep = c.match.events; c.press(cmd); c.match.events = keep.length ? [] : keep; S.frames++; if (c.starved) S.starved++; trail.push({ me: { x: c.me.x, y: c.me.y, z: c.me.z }, at: new Map(c.match.players.filter((q) => q.alive && q !== c.me).map((q) => [q.id, { x: q.x, y: q.y, z: q.z }])) }); if (trail.length > 45) trail.shift();
    } };
  });
  const drive = m.drive.bind(m); m.drive = (p, c) => { cur.seq = c.seq ?? 0; drive(p, c); };
  onShot(m, (p) => { if (p.id >= o.nets.length) return; const saw = shotAt.get(p.id + ':' + cur.seq); if (!saw) return; S.shots++; const on = centre(m, p, true); if (on === saw.on) S.agree++; if (saw.on >= 0) { S.saw++; if (on === saw.on) S.sawHit++; else if (!m.get(saw.on)!.alive) S.dead++; const at = (m as unknown as { pose(a: Player, b: Player): Player | null }).pose(p, m.get(saw.on)!), was = saw.at.get(saw.on)!; if (at) S.off.push(Math.hypot(at.x - was.x, at.z - was.z)); } });
  for (const q of m.players.slice(o.nets.length)) bots.push(new Bot(q, m, nav, NORMAL, R));
  const ticks = Math.round(o.minutes * 3600); for (let t = 0; t < ticks; t++) { now = t * TICKMS; for (const g of guests) for (const a of g.up.due(now)) host.receive(g.p, a); const local = new Map<number, Command>(); for (const b of bots) local.set(b.me.id, b.command()); host.step(local); for (const g of guests) g.run(); if (shotAt.size > 5000) shotAt.clear(); }
  const pm = o.minutes * o.nets.length, sec = o.minutes * 60;
  return { ms: S, host, m, guests, line: { rtt: o.nets[0].rtt, jitter: o.nets[0].jitter, loss: o.nets[0].loss, shots: S.shots, 'crosshair on enemy, counted %': r2((100 * S.sawHit) / Math.max(1, S.saw)), 'of the living %': r2((100 * S.sawHit) / Math.max(1, S.saw - S.dead)), 'verdict same %': r2((100 * S.agree) / Math.max(1, S.shots)), 'drawn vs judged cm p50/p95': [r2(pct(S.off, 0.5) * 100), r2(pct(S.off, 0.95) * 100)], 'fixes/min': r2(S.fixes.length / pm), 'seen >5cm/min': r2(S.fixes.filter((j) => j > 0.05).length / pm), '>5cm not thrown/min': r2(Math.max(0, S.fixes.filter((j) => j > 0.05).length - S.shoves) / pm), 'jump cm p50/p95': [r2(pct(S.fixes.filter((j) => j > 0.05), 0.5) * 100), r2(pct(S.fixes.filter((j) => j > 0.05), 0.95) * 100)], 'starved %': r2((100 * S.starved) / S.frames), 'hits after cover %': r2((100 * S.cover) / Math.max(1, S.hurts)), 'cover ms p50/p95': [Math.round(pct(S.coverMs, 0.5)), Math.round(pct(S.coverMs, 0.95))], hurts: S.hurts, kd: guests.map((g) => g.p.kills + '/' + g.p.deaths).join(' '), 'view age ms': Math.round((host.tick - guests[0].c.view) * TICKMS), 'down B': Math.round(guests[0].down.bytes / guests[0].down.packets), 'down max': guests[0].down.biggest, 'down kbps': r2((guests[0].down.bytes * 8) / sec / 1000), 'up B': Math.round(guests[0].up.bytes / guests[0].up.packets), 'up kbps': r2((guests[0].up.bytes * 8) / sec / 1000) } };
}
export { MAPS };
