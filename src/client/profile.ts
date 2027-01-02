// Your name, loadouts and record. Kept on this device only, and checked on the way in.
import { EQUIPMENT, GEARS, USUAL, cleanAugs, kitOf, threeOf, type AugmentId, type EquipId, type GearId, type Kit, type StreakId } from '../sim/kit';
import { operatorOf, type OperatorId } from '../art/operators';
import { cleanParts, withParts, type PartId } from '../sim/parts';
import { ownsPart } from '../sim/levels';
import { progress } from './progress';
import { MELEE, SCENES, dress, nameOf, skinCount } from '../sim/cases';
import { PRIMARIES, SECONDARIES, WEAPONS, isCamo, withCamo, type Camo, type Weapon } from '../sim/weapons';

/** no camo saved means the gun's own look */
export interface Loadout { name: string; primary: string; secondary: string; camo1?: Camo; camo2?: Camo; /** attachments, at most three each. Only ones that fit the gun are kept */ parts1: PartId[]; parts2: PartId[]; equipment: EquipId; augments: (AugmentId | null)[]; gear: GearId }
export interface Record_ { matches: number; wins: number; losses: number; draws: number; kills: number; deaths: number; headshots: number; shots: number; hits: number; /** seconds spent in matches of any kind, and how many matches had already gone by when counting began */ played: number; before: number }
export interface Profile { name: string; named: boolean; loadouts: Loadout[]; active: number; operator: OperatorId; record: Record_; /** GEAR Cases: the skin each operator wears, 1 to 8, and your name colour */ skins: Partial<Record<OperatorId, number>>; tint: string; /** a melee weapon's look in place of the knife, and the menu background, or '' */ melee: string; scene: string; /** killstreaks go with every loadout: three, at three different kill counts */ streaks: StreakId[] }
export const CUSTOM = 5;
/** ready-made loadouts */
export const READY: Loadout[] = [
  { name: 'Rifleman', primary: 'amx27', secondary: 'pistol', parts1: ['dot', 'barrel', 'gyro'], parts2: ['mag'], equipment: 'frag', augments: ['carbon', 'bearings', 'tracking'], gear: 'boots' }, { name: 'Runner', primary: 'ripper', secondary: 'pistol', parts1: ['dot', 'mag', 'laser'], parts2: ['silencer', 'laser'], equipment: 'flash', augments: ['evasion', 'draw', 'echo'], gear: 'stim' },
  { name: 'Breacher', primary: '769', secondary: 'pistol', parts1: ['choke', 'laser'], parts2: ['dot', 'mag'], equipment: 'thermite', augments: ['mesh', 'harness', 'nape'], gear: 'knees' }, { name: 'Marksman', primary: 'snpr67', secondary: 'pistol', parts1: ['lens', 'silencer', 'feed'], parts2: ['mag', 'laser'], equipment: 'mine', augments: ['hibernate', 'bearings', 'trace'], gear: 'stick' },
];
const KEY = 'gear.profile.v1', blank = (): Record_ => ({ matches: 0, wins: 0, losses: 0, draws: 0, kills: 0, deaths: 0, headshots: 0, shots: 0, hits: 0, played: 0, before: 0 });
/** letters, numbers and a few marks, 14 at most */
export const cleanName = (s: unknown, fallback = '', max = 14) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '') || fallback;
/** anything that was ever saved, made safe */
export function readProfile(s: any): Profile {
  const r = blank(); for (const k of Object.keys(r) as (keyof Record_)[]) { const v = s.record?.[k]; if (Number.isFinite(v) && v >= 0) r[k] = Math.floor(v); } if (s.record && s.record.played === undefined) r.before = r.matches;
  const ok = (id: unknown, from: Weapon[]) => (from.some((w) => w.id === id) ? (id as string) : from[0].id), tint = (c: unknown) => (isCamo(c) ? c : undefined);
  // three slots, no repeats, nothing unknown
  const augs = cleanAugs;
  const skins: Partial<Record<OperatorId, number>> = {}; for (const [k, v] of Object.entries(s.skins ?? {})) if (operatorOf(k).id === k && Number.isInteger(v) && (v as number) >= 1 && (v as number) <= skinCount(k)) skins[k as OperatorId] = v as number;
  return { name: cleanName(s.name, 'Recruit'), named: s.named === true, operator: operatorOf(s.operator).id, record: r, skins, tint: typeof s.tint === 'string' && nameOf(s.tint) ? s.tint : '', melee: MELEE.some(([k]) => k === s.melee) ? s.melee : '', scene: SCENES.some(([k]) => k === s.scene) ? s.scene : '', active: Number.isInteger(s.active) && s.active >= 0 && s.active < CUSTOM + READY.length ? s.active : 0, loadouts: Array.from({ length: CUSTOM }, (_, i) => { const l = s.loadouts?.[i] ?? {}, primary = ok(l.primary, PRIMARIES), secondary = ok(l.secondary, SECONDARIES); return { name: cleanName(l.name, `Loadout ${i + 1}`, 16), primary, secondary, camo1: tint(l.camo1), camo2: tint(l.camo2), parts1: cleanParts(WEAPONS[primary], l.parts1), parts2: cleanParts(WEAPONS[secondary], l.parts2), equipment: (EQUIPMENT.some((e) => e.id === l.equipment) ? l.equipment : 'frag') as EquipId, augments: augs(l.augments), gear: (GEARS.some((g) => g.id === l.gear) ? l.gear : /* Ground Ear was taken out: this is the other one that finds people */ l.gear === 'ear' ? 'specs' : 'boots') as GearId }; }), streaks: threeOf(Array.isArray(s.streaks) ? s.streaks : USUAL) };
}
function load(): Profile { let s: any = {}; try { s = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* start fresh */ } return readProfile(s); }
export const profile: Profile = load();
/** a different gun lets go of whatever doesn't fit it */
export function saveProfile() { for (const l of profile.loadouts) { l.parts1 = cleanParts(WEAPONS[l.primary], l.parts1); l.parts2 = cleanParts(WEAPONS[l.secondary], l.parts2); } try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* private mode */ } }
export const active = (): Loadout => (profile.active < CUSTOM ? profile.loadouts[profile.active] : READY[profile.active - CUSTOM]);
/** what is really on the gun: only attachments it has earned. Ready-made loadouts come with theirs, so you can try before you earn */
export const worn = (l: Loadout, k: 'primary' | 'secondary'): PartId[] => { const ids = k === 'primary' ? l.parts1 : l.parts2; return READY.includes(l) ? ids : ids.filter((id) => ownsPart(progress(), l[k], id)); };
export const fittedNow = () => profile.loadouts.flatMap((l) => [...l.parts1.map((p) => `${l.primary}:${p}`), ...l.parts2.map((p) => `${l.secondary}:${p}`)]);
export const gunOf = (l: Loadout, k: 'primary' | 'secondary'): Weapon => { const w = WEAPONS[l[k]], one = k === 'primary'; return withParts(withCamo(w, (one ? l.camo1 : l.camo2) ?? w.camo), worn(l, k)); };
export const kit = (l = active()): Kit => kitOf([gunOf(l, 'primary'), gunOf(l, 'secondary')], l.equipment, l.augments.filter((a): a is AugmentId => !!a), l.gear, profile.streaks);
/** what you wear from GEAR Cases. Only what the save says you own, so a restored or wiped save never shows something you don't have */
export const skinOn = (op: OperatorId = profile.operator) => { const n = profile.skins[op] ?? 0; return n && progress().got.includes(`skin:${op}-${n}`) ? n : 0; };
export const meleeOn = () => (profile.melee && progress().got.includes('melee:' + profile.melee) ? profile.melee : '');
export const sceneOn = () => (profile.scene && progress().got.includes('scene:' + profile.scene) ? profile.scene : '');
export const tintOn = () => (profile.tint && progress().got.includes('name:' + profile.tint) ? profile.tint : '');
/** your operator as everyone else is told it: 'vesper.3.amber' */
export const wearing = () => dress(profile.operator, skinOn(), tintOn());
export function clearRecord() { const { played, before } = profile.record; profile.record = { ...blank(), played, before }; saveProfile(); }
/** time in a match, as it goes by, so leaving early or closing the page loses next to nothing */
export function addTime(seconds: number) { profile.record.played += seconds; saveProfile(); }
export function addMatch(m: { won: boolean; draw: boolean; kills: number; deaths: number; headshots: number; shots: number; hits: number }) { const r = profile.record; r.matches++; if (m.draw) r.draws++; else if (m.won) r.wins++; else r.losses++; r.kills += m.kills; r.deaths += m.deaths; r.headshots += m.headshots; r.shots += m.shots; r.hits += m.hits; saveProfile(); }
