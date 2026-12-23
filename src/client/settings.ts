// Saved per device. Every value is checked on the way in, so a bad save can never reach the camera or the sound.
export interface Settings { fov: number; sens: number; invert: boolean; volume: number; music: number; graphics: 'auto' | 'lite' | '0' | '1' | '2' | '3'; autoFire: boolean; bots: number; skill: 'easy' | 'normal'; targets: boolean }
const DEFAULTS: Settings = { fov: 80, sens: 1, invert: false, volume: 0.8, music: 0.6, graphics: 'auto', autoFire: true, bots: 7, skill: 'normal', targets: true };
const KEY = 'gear.settings.v2';
const num = (v: unknown, a: number, b: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const one = <V extends string>(v: unknown, all: readonly V[], d: V) => (all.includes(v as V) ? (v as V) : d);
function load(): Settings {
  let s: Record<string, unknown> = {}; try { s = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* unreadable save: start fresh */ }
  const D = DEFAULTS; return { fov: num(s.fov, 60, 100, D.fov), sens: num(s.sens, 0.2, 3, D.sens), invert: bool(s.invert, D.invert), volume: num(s.volume, 0, 1, D.volume), music: num(s.music, 0, 1, D.music), graphics: one(s.graphics, ['auto', 'lite', '0', '1', '2', '3'] as const, D.graphics), autoFire: bool(s.autoFire, D.autoFire), bots: Math.round(num(s.bots, 0, 7, D.bots)), skill: one(s.skill, ['easy', 'normal'] as const, D.skill), targets: bool(s.targets, D.targets) };
}
export const settings: Settings = load();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ } }
