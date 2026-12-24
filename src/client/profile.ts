// Your name, loadouts and record. Kept on this device only, and checked on the way in.
import { AUGMENTS, EQUIPMENT, GEARS, USUAL, kitOf, threeOf, type AugmentId, type EquipId, type GearId, type Kit, type StreakId } from '../sim/kit';
import { operatorOf, type OperatorId } from '../art/operators';
import { PRIMARIES, SECONDARIES, WEAPONS, isCamo, withCamo, type Camo, type Weapon } from '../sim/weapons';

/** no camo saved means the gun's own look */
export interface Loadout { name: string; primary: string; secondary: string; camo1?: Camo; camo2?: Camo; equipment: EquipId; augments: (AugmentId | null)[]; gear: GearId; /** always three */ streaks: StreakId[] }
export interface Record_ { matches: number; wins: number; losses: number; draws: number; kills: number; deaths: number; headshots: number; shots: number; hits: number }
export interface Profile { name: string; named: boolean; loadouts: Loadout[]; active: number; operator: OperatorId; record: Record_ }
export const CUSTOM = 5;
/** ready-made loadouts */
export const READY: Loadout[] = [
  { name: 'Rifleman', primary: 'amx27', secondary: 'pistol', equipment: 'frag', augments: ['carbon', 'bearings', 'tracking'], gear: 'boots', streaks: ['signal', 'hellfall', 'overwatch'] }, { name: 'Runner', primary: 'ripper', secondary: 'pistol', equipment: 'flash', augments: ['carbon', 'evasion', 'bearings'], gear: 'stim', streaks: ['rats', 'hotwire', 'hound'] },
  { name: 'Breacher', primary: '769', secondary: 'pistol', equipment: 'thermite', augments: ['harness', 'evasion', 'carbon'], gear: 'knees', streaks: ['stray', 'gridlock', 'overclock'] }, { name: 'Marksman', primary: 'snpr67', secondary: 'pistol', equipment: 'mine', augments: ['harness', 'bearings', 'tracking'], gear: 'stick', streaks: ['care', 'turncoat', 'nest'] },
];
const KEY = 'gear.profile.v1', blank = (): Record_ => ({ matches: 0, wins: 0, losses: 0, draws: 0, kills: 0, deaths: 0, headshots: 0, shots: 0, hits: 0 });
/** letters, numbers and a few marks, 14 at most */
export const cleanName = (s: unknown, fallback = '', max = 14) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '') || fallback;
function load(): Profile {
  let s: any = {}; try { s = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* start fresh */ }
  const r = blank(); for (const k of Object.keys(r) as (keyof Record_)[]) { const v = s.record?.[k]; if (Number.isFinite(v) && v >= 0) r[k] = Math.floor(v); }
  const ok = (id: unknown, from: Weapon[]) => (from.some((w) => w.id === id) ? (id as string) : from[0].id), tint = (c: unknown) => (isCamo(c) ? c : undefined);
  // three slots, no repeats, nothing unknown
  const augs = (a: unknown): (AugmentId | null)[] => { const seen = new Set<string>(); return [0, 1, 2].map((i) => { const v = Array.isArray(a) ? a[i] : null; if (!AUGMENTS.some((x) => x.id === v) || seen.has(v)) return null; seen.add(v); return v as AugmentId; }); };
  return { name: cleanName(s.name, 'Recruit'), named: s.named === true, operator: operatorOf(s.operator).id, record: r, active: Number.isInteger(s.active) && s.active >= 0 && s.active < CUSTOM + READY.length ? s.active : 0, loadouts: Array.from({ length: CUSTOM }, (_, i) => { const l = s.loadouts?.[i] ?? {}; return { name: cleanName(l.name, `Loadout ${i + 1}`, 16), primary: ok(l.primary, PRIMARIES), secondary: ok(l.secondary, SECONDARIES), camo1: tint(l.camo1), camo2: tint(l.camo2), equipment: (EQUIPMENT.some((e) => e.id === l.equipment) ? l.equipment : 'frag') as EquipId, augments: augs(l.augments), gear: (GEARS.some((g) => g.id === l.gear) ? l.gear : 'boots') as GearId, streaks: threeOf(Array.isArray(l.streaks) ? l.streaks : USUAL) }; }) };
}
export const profile: Profile = load();
export function saveProfile() { try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* private mode */ } }
export const active = (): Loadout => (profile.active < CUSTOM ? profile.loadouts[profile.active] : READY[profile.active - CUSTOM]);
export const gunOf = (l: Loadout, k: 'primary' | 'secondary'): Weapon => { const w = WEAPONS[l[k]]; return withCamo(w, (k === 'primary' ? l.camo1 : l.camo2) ?? w.camo); };
export const kit = (l = active()): Kit => kitOf([gunOf(l, 'primary'), gunOf(l, 'secondary')], l.equipment, l.augments.filter((a): a is AugmentId => !!a), l.gear, l.streaks);
export function clearRecord() { profile.record = blank(); saveProfile(); }
export function addMatch(m: { won: boolean; draw: boolean; kills: number; deaths: number; headshots: number; shots: number; hits: number }) { const r = profile.record; r.matches++; if (m.draw) r.draws++; else if (m.won) r.wins++; else r.losses++; r.kills += m.kills; r.deaths += m.deaths; r.headshots += m.headshots; r.shots += m.shots; r.hits += m.hits; saveProfile(); }
