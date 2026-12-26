import { describe, expect, it } from 'vitest';
import { NetClient } from '../src/net/client';
import { Engine } from '../src/net/engine';
import { readKit } from '../src/net/people';
import { MAPS } from '../src/sim/maps';
import { TDM } from '../src/sim/match';
import { idle } from '../src/sim/player';

/** two players on two devices. `before` runs one of them for that many seconds before the match does; `gap` cuts the guest's line for a while in the middle */
function play(o: { guest?: number; host?: number; gap?: number }) {
  const map = MAPS[0], rules = { ...TDM, warmup: 1 }, E = new Engine(map.id, rules, [0, 1].map((i) => ({ name: 'p' + i, team: i, bot: false, op: '', kit: null })), 'normal'); let clock = 0, cut = false; const ran = [0, 0]; const seats = () => E.seats().map((s) => ({ ...s, kit: readKit(s.kit) }));
  const make = (i: number) => new NetClient(map, rules, seats(), i, (a) => { if (!(cut && i === 1)) E.receive(i, a.slice()); }, { now: () => clock }), C = [make(0), make(1)]; for (const i of [0, 1]) E.plug(i, (a) => { if (!(cut && i === 1)) C[i].receive(a.slice()); });
  const press = (i: number, k: number) => { C[i].frame(0); C[i].press({ ...idle(k / 90 + i, 0), forward: 1, fire: k % 20 < 5 }); };
  for (let k = 0; k < (o.guest ?? 0) * 60; k++) { clock++; press(1, k); } for (let k = 0; k < (o.host ?? 0) * 60; k++) { clock++; press(0, k); }
  for (let k = 0; k < 60 * 9; k++) { clock++; cut = k > 200 && k < 200 + (o.gap ?? 0) * 60; if (k === 440) [0, 1].forEach((i) => { ran[i] = E.host.stats(E.match.players[i])!.ran; }); E.tick(); press(0, k); press(1, k); }
  return [0, 1].map((i) => { const h = E.match.players[i], c = C[i].match.players.find((p) => p.id === i)!; return { apart: Math.hypot(h.x - c.x, h.z - c.z), heard: E.host.stats(h)!.ran - ran[i], ignored: C[i].ignored }; });
}
describe('everyone in a match is heard by it', () => {
  for (const [name, o] of [['all together', {}], ['the guest is in 3 s before the match runs', { guest: 3 }], ['the guest is in 12 s before', { guest: 12 }], ['the host waits 12 s for a slow friend', { host: 12 }], ['the guest\'s line is cut for 3 s', { gap: 3 }]] as [string, Parameters<typeof play>[0]][])
    it(name, () => { for (const p of play(o)) { expect(p.apart).toBeLessThan(1); /* of the last hundred */ expect(p.heard).toBeGreaterThan(90); expect(p.ignored).toBeLessThan(1); } });
});
