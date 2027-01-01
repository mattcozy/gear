// Who sits where, and what one player tells another about themselves. Everything read here came from someone else's device, so nothing is taken as given.
import { EQUIPMENT, GEARS, kitOf, type AugmentId, type EquipId, type GearId, type Kit } from '../sim/kit';
import { BLADE, PRIMARIES, SECONDARIES, isCamo, withCamo, type Weapon } from '../sim/weapons';
import { packParts, unpackParts, withParts } from '../sim/parts';
import { BOT_NAMES, LOBBY, type Mode, type Setup } from '../sim/lobby';
import { solo, type MatchFacts } from '../sim/match';
import { LADDER, LOCK } from '../sim/tuning';
import { MEDALS, type MatchSheet } from '../sim/medals';

/** someone in the lobby. `seat` 0 is the host */
export interface Guest { seat: number; name: string; op: string; team: number; host: boolean; /** how they are connected */ link: 'host' | 'direct' | 'desk' | 'lost'; ready: boolean }
/** a place in the match */
export interface Seat { id: number; name: string; op: string; team: number; bot: boolean; kit: PlainKit; n: number }
export interface PlainKit { guns: [id: string, camo: string, /** see packParts */ parts?: number][]; equipment: string; augments: string[]; gear: string; streaks: string[] }
export const plain = (k: Kit): PlainKit => ({ guns: k.guns.map((w) => [w.id, w.camo, packParts(w.parts)]), equipment: k.equipment, augments: k.augments, gear: k.gear, streaks: k.streaks });
/** `held`: a loadout the host says someone is wearing in the match, where Upgrade can hand out a single gun or the knife. What a player says they bring is always two guns */
export function readKit(v: any, held = false): Kit {
  const gun = (g: any, from: Weapon[]) => { const w = from.find((x) => x.id === g?.[0]) ?? from[0]; return withParts(withCamo(w, isCamo(g?.[1]) ? g[1] : w.camo), unpackParts(g?.[2])); }, A = Array.isArray(v?.augments) ? v.augments : [];
  const one = held && Array.isArray(v?.guns) && v.guns.length === 1, guns = one ? [v.guns[0]?.[0] === BLADE.id ? BLADE : gun(v.guns[0], [...PRIMARIES, ...SECONDARIES])] : [gun(v?.guns?.[0], PRIMARIES), gun(v?.guns?.[1], SECONDARIES)];
  return kitOf(guns, (EQUIPMENT.some((e) => e.id === v?.equipment) ? v.equipment : 'frag') as EquipId, A as AugmentId[], (GEARS.some((g) => g.id === v?.gear) ? v.gear : 'boots') as GearId, v?.streaks);
}
export const readName = (s: unknown) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() : '') || 'Recruit';
/** A stranger's device adds up public matches, so nothing it says is worth more than the best real match could be */
export function sane(s: MatchSheet | null | undefined, seconds: number, limit: number, mode: Mode = 'tdm'): MatchSheet | null {
  if (!s || typeof s !== 'object') return null; const n = (v: unknown, most: number) => Math.max(0, Math.min(most, Math.floor(Number(v)) || 0)), secs = Math.min(Math.max(0, Number(s.seconds) || 0), seconds + 5), lock = mode === 'lockout', /** the most rounds there can be */ rounds = lock ? limit * 2 - 1 : 0, kills = n(s.kills, Math.min(lock ? rounds * 4 : mode === 'ladder' ? Infinity : limit, 5 + secs / 2)), medals: MatchSheet['medals'] = {}; for (const m of MEDALS) { const v = n(s.medals?.[m.id], ['encrypt', 'decrypt', 'last'].includes(m.id) ? rounds : m.id === 'ladder' ? +(mode === 'ladder') : kills); if (v) medals[m.id] = v; }
  return { seconds: secs, kills, points: n(s.points, Math.min(kills * 400 * (lock ? LOCK.pay : mode === 'ladder' ? LADDER.pay : 1) + 500 + rounds * (LOCK.win + 200 * LOCK.pay), 500 + (secs / 60) * 5000)), medals, minutes: (Array.isArray(s.minutes) ? s.minutes : []).slice(0, Math.ceil(secs / 60)).map(Boolean), won: s.won === true, draw: s.draw === true };
}
export type Facts = [id: number, f: MatchFacts][];

/** the side a newcomer joins: the one with fewer people */
export const sideFor = (teams: number[]) => (teams.filter((t) => t === 1).length < teams.filter((t) => t === 0).length ? 1 : 0);
/** who plays: every person, then bots up to what the host asked for */
export function arrange(people: { name: string; team: number }[], s: Setup): { name: string; team: number; bot: boolean }[] {
  const out = people.map((p, i) => ({ name: p.name, team: solo(s.mode) ? i : p.team, bot: false })), used = new Set(people.map((p) => p.name)), bot = (team: number) => { const name = BOT_NAMES.find((n) => !used.has(n)) ?? 'Recruit'; used.add(name); out.push({ name, team, bot: true }); };
  if (solo(s.mode)) { while (out.length < Math.min(LOBBY.seats, s.rivals + 1)) bot(out.length); return out; }
  // the host's own side is counted with them in it
  const mine = people[0]?.team ?? 0; for (const [team, size] of [[mine, s.mates + 1], [1 - mine, s.foes]] as const) for (let n = out.filter((p) => p.team === team).length; n < size && out.length < LOBBY.seats; n++) bot(team); return out;
}
