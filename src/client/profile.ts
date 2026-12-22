// Your name, loadouts and record. Kept on this device only, and checked on the way in.
import { PRIMARIES, SECONDARIES, WEAPONS, type Weapon } from '../sim/weapons';

export interface Loadout { name: string; primary: string; secondary: string }
export interface Record_ { matches: number; wins: number; losses: number; draws: number; kills: number; deaths: number; headshots: number; shots: number; hits: number }
export interface Profile { name: string; named: boolean; loadouts: Loadout[]; active: number; record: Record_ }
export const CUSTOM = 5;
/** ready-made loadouts. One without `primary` is waiting for its gun. */
export const READY: { name: string; primary?: string; secondary: string; soon?: string }[] = [
  { name: 'Rifleman', primary: 'amx27', secondary: 'pistol' }, { name: 'Runner', secondary: 'pistol', soon: 'Sonic Ripper' }, { name: 'Breacher', secondary: 'pistol', soon: '769' }, { name: 'Marksman', secondary: 'pistol', soon: 'SN-PR67' },
];
const KEY = 'gear.profile.v1', blank = (): Record_ => ({ matches: 0, wins: 0, losses: 0, draws: 0, kills: 0, deaths: 0, headshots: 0, shots: 0, hits: 0 });
/** letters, numbers and a few marks, 14 at most */
export const cleanName = (s: unknown, fallback = '', max = 14) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '') || fallback;
function load(): Profile {
  let s: any = {}; try { s = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* start fresh */ }
  const r = blank(); for (const k of Object.keys(r) as (keyof Record_)[]) { const v = s.record?.[k]; if (Number.isFinite(v) && v >= 0) r[k] = Math.floor(v); }
  const ok = (id: unknown, from: Weapon[]) => (from.some((w) => w.id === id) ? (id as string) : from[0].id);
  return { name: cleanName(s.name, 'Recruit'), named: s.named === true, record: r, active: Number.isInteger(s.active) && s.active >= 0 && s.active < CUSTOM + READY.length && (s.active < CUSTOM || READY[s.active - CUSTOM].primary) ? s.active : 0, loadouts: Array.from({ length: CUSTOM }, (_, i) => { const l = s.loadouts?.[i] ?? {}; return { name: cleanName(l.name, `Loadout ${i + 1}`, 16), primary: ok(l.primary, PRIMARIES), secondary: ok(l.secondary, SECONDARIES) }; }) };
}
export const profile: Profile = load();
export function saveProfile() { try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* private mode */ } }
export const active = (): Loadout => (profile.active < CUSTOM ? profile.loadouts[profile.active] : (READY[profile.active - CUSTOM] as Loadout));
export const carry = (l = active()): Weapon[] => [WEAPONS[l.primary], WEAPONS[l.secondary]];
export function clearRecord() { profile.record = blank(); saveProfile(); }
export function addMatch(m: { won: boolean; draw: boolean; kills: number; deaths: number; headshots: number; shots: number; hits: number }) { const r = profile.record; r.matches++; if (m.draw) r.draws++; else if (m.won) r.wins++; else r.losses++; r.kills += m.kills; r.deaths += m.deaths; r.headshots += m.headshots; r.shots += m.shots; r.hits += m.hits; saveProfile(); }
