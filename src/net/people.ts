// Who sits where, and what one player tells another about themselves. Everything read here came from someone else's device, so nothing is taken as given.
import { AUGMENTS, EQUIPMENT, GEARS, kitOf, type AugmentId, type EquipId, type GearId, type Kit } from '../sim/kit';
import { CAMOS, PRIMARIES, SECONDARIES, withCamo, type Camo, type Weapon } from '../sim/weapons';
import { packParts, unpackParts, withParts } from '../sim/parts';
import { BOT_NAMES, LOBBY, type Setup } from '../sim/lobby';
import type { MatchFacts } from '../sim/match';

/** someone in the lobby. `seat` 0 is the host */
export interface Guest { seat: number; name: string; op: string; team: number; host: boolean; /** how they are connected */ link: 'host' | 'direct' | 'desk' | 'lost'; ready: boolean }
/** a place in the match */
export interface Seat { id: number; name: string; op: string; team: number; bot: boolean; kit: PlainKit; n: number }
export interface PlainKit { guns: [id: string, camo: string, /** see packParts */ parts?: number][]; equipment: string; augments: string[]; gear: string; streaks: string[] }
export const plain = (k: Kit): PlainKit => ({ guns: k.guns.map((w) => [w.id, w.camo, packParts(w.parts)]), equipment: k.equipment, augments: k.augments, gear: k.gear, streaks: k.streaks });
export function readKit(v: any): Kit {
  const gun = (g: any, from: Weapon[]) => { const w = from.find((x) => x.id === g?.[0]) ?? from[0]; return withParts(withCamo(w, CAMOS.some(([c]) => c === g?.[1]) ? (g[1] as Camo) : w.camo), unpackParts(g?.[2])); }, A = Array.isArray(v?.augments) ? v.augments : [];
  return kitOf([gun(v?.guns?.[0], PRIMARIES), gun(v?.guns?.[1], SECONDARIES)], (EQUIPMENT.some((e) => e.id === v?.equipment) ? v.equipment : 'frag') as EquipId, AUGMENTS.filter((a) => A.includes(a.id)).map((a) => a.id as AugmentId).slice(0, 3), (GEARS.some((g) => g.id === v?.gear) ? v.gear : 'boots') as GearId, v?.streaks);
}
export const readName = (s: unknown) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() : '') || 'Recruit';
export type Facts = [id: number, f: MatchFacts][];

/** the side a newcomer joins: the one with fewer people */
export const sideFor = (teams: number[]) => (teams.filter((t) => t === 1).length < teams.filter((t) => t === 0).length ? 1 : 0);
/** who plays: every person, then bots up to what the host asked for */
export function arrange(people: { name: string; team: number }[], s: Setup): { name: string; team: number; bot: boolean }[] {
  const out = people.map((p, i) => ({ name: p.name, team: s.mode === 'ffa' ? i : p.team, bot: false })), used = new Set(people.map((p) => p.name)), bot = (team: number) => { const name = BOT_NAMES.find((n) => !used.has(n)) ?? 'Recruit'; used.add(name); out.push({ name, team, bot: true }); };
  if (s.mode === 'ffa') { while (out.length < Math.min(LOBBY.seats, s.rivals + 1)) bot(out.length); return out; }
  // the host's own side is counted with them in it
  const mine = people[0]?.team ?? 0; for (const [team, size] of [[mine, s.mates + 1], [1 - mine, s.foes]] as const) for (let n = out.filter((p) => p.team === team).length; n < size && out.length < LOBBY.seats; n++) bot(team); return out;
}
