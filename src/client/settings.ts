import { LIMITS, SETUP, WERE, type Setup } from '../sim/lobby';
import { MAPS } from '../sim/maps';
// Saved per device. Every value is checked on the way in, so a bad save can never reach the camera or the sound.
export interface Settings { fov: number; sens: number; invert: boolean; volume: number; music: number; graphics: 'auto' | 'lite' | '0' | '1' | '2' | '3'; autoFire: boolean; /** phones: every action on its own button, or one button that changes with the moment */ thumbs: 'all' | 'one'; setup: Setup }
const DEFAULTS: Settings = { fov: 80, sens: 1, invert: false, volume: 0.8, music: 0.6, graphics: 'auto', autoFire: true, thumbs: 'all', setup: SETUP };
const KEY = 'gear.settings.v2';
const num = (v: unknown, a: number, b: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const one = <V extends string>(v: unknown, all: readonly V[], d: V) => (all.includes(v as V) ? (v as V) : d);
/** `longer`: saved after Free-for-all went from 30 to 45. Before that, a 30 was only the old default, so it moves up */
function setup(v: unknown, raised: boolean, longer: boolean): Setup {
  const s = (typeof v === 'object' && v ? v : {}) as Record<string, unknown>, L = (s.limit ?? {}) as Record<string, unknown>, D = SETUP, pick = (x: unknown, all: number[], d: number) => (all.includes(x as number) ? (x as number) : d), goal = (m: keyof typeof LIMITS) => pick(raised ? L[m] : LIMITS[m][WERE[m].indexOf(L[m] as number)], LIMITS[m], D.limit[m]);
  return { map: one(s.map, MAPS.map((m) => m.id), D.map), mode: one(s.mode, ['tdm', 'ffa', 'lockout', 'ladder', 'upgrade'] as const, D.mode), mates: pick(s.mates, [0, 1, 2, 3], D.mates), foes: pick(s.foes, [0, 1, 2, 3, 4], D.foes), rivals: pick(s.rivals, [0, 1, 3, 5, 7], D.rivals), skill: one(s.skill, ['easy', 'normal'] as const, D.skill), limit: { tdm: goal('tdm'), ffa: !longer && goal('ffa') === 30 ? 45 : goal('ffa'), lockout: goal('lockout'), ladder: D.limit.ladder, upgrade: D.limit.upgrade }, minutes: pick(s.minutes, [0, 5, 10], D.minutes) };
}
function load(): Settings {
  let s: Record<string, unknown> = {}; try { s = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* unreadable save: start fresh */ }
  const D = DEFAULTS; return { fov: num(s.fov, 60, 100, D.fov), sens: num(s.sens, 0.2, 3, D.sens), invert: bool(s.invert, D.invert), volume: num(s.volume, 0, 1, D.volume), music: num(s.music, 0, 1, D.music), graphics: one(s.graphics, ['auto', 'lite', '0', '1', '2', '3'] as const, D.graphics), autoFire: bool(s.autoFire, D.autoFire), thumbs: one(s.thumbs, ['all', 'one'] as const, D.thumbs), setup: setup(s.setup, s.raised === true, s.longer === true) };
}
export const settings: Settings = load();
export function save() { try { localStorage.setItem(KEY, JSON.stringify({ ...settings, raised: true, longer: true })); } catch { /* private mode */ } }
