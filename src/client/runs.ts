// Insanity's own record, kept on this device: the best of each thing on each map. Nothing here touches wins, K/D or daily challenges.
import type { RunResult } from '../sim/insanity';
export interface Best { score: number; combo: number; kills: number; seconds: number; /** every kill, and how many runs */ all: number; runs: number }
const KEY = 'gear.insanity.v1', none = (): Best => ({ score: 0, combo: 0, kills: 0, seconds: 0, all: 0, runs: 0 });
/** anything that was ever saved, made safe */
export function cleanRun(v: unknown): Best { const r = none(), o = (typeof v === 'object' && v ? v : {}) as Record<string, unknown>; for (const k of Object.keys(r) as (keyof Best)[]) { const n = o[k]; if (typeof n === 'number' && Number.isFinite(n) && n > 0) r[k] = Math.min(1e12, Math.floor(n)); } return r; }
const read = (): Record<string, unknown> => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return typeof v === 'object' && v && !Array.isArray(v) ? v : {}; } catch { return {}; } };
let all = read();
export const runs = (map: string): Best => cleanRun(all[map]);
/** add a finished run. True for whatever it beat */
export function addRun(r: RunResult): { score: boolean; combo: boolean; kills: boolean; seconds: boolean } {
  all = read(); const b = runs(r.map), beat = { score: r.score > b.score, combo: r.combo > b.combo, kills: r.kills > b.kills, seconds: r.seconds > b.seconds };
  all = { ...all, [r.map]: { score: Math.max(b.score, r.score), combo: Math.max(b.combo, r.combo), kills: Math.max(b.kills, r.kills), seconds: Math.max(b.seconds, r.seconds), all: b.all + r.kills, runs: b.runs + 1 } }; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode */ } return beat;
}
