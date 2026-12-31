// What the operator skins from GEAR Cases look like: new colours for cloth, plates and lights, and a pattern on the cloth. Same model, same draw call.
// Each line: cloth, second cloth colour (the pattern), plates, lights ('' keeps the suit's own), pattern, how glossy the plates are.
// Patterns: 0 plain, 1 digital, 2 stripes, 3 blotches, 4 broken blocks, 5 hex mesh, 6 lit circuit traces, 7 light running up the suit.
// Skins six to eight add a living effect and a second light colour (FX below). How much of it a device draws follows its graphics setting: see fxLevel.
import * as T from 'three';
import { Q } from './materials.js';
import type { OperatorId } from './operators';

type Line = [string, string, string, string, number, number] | [string, string, string, string, number, number, number, string];
/** the living effects of the machine-mind skins, by number: what the shader in operators.ts draws over the suit */
export const FX = ['', 'Synapse', 'Projection', 'Quicksilver', 'Fracture', 'Bloom', 'Void', 'Thin film', 'Self-writing code', 'Aurora', 'Rewiring'] as const;
/** how much of a skin's effect this device draws: 0 still and dim (Ultra-Light and Low), 1 moving and lit (Medium), 2 everything: finer detail, reflections and drifting motes (High and Ultra) */
export const fxLevel = (): 0 | 1 | 2 => (Q.lite || Q.level < 1 ? 0 : Q.level < 2 ? 1 : 2);
export const LOOKS: Record<OperatorId, Line[]> = {
  vesper: [['#4a4c4e', '#2a2c2e', '#3a3c3e', '', 3, 0], ['#e4e6e8', '#b9bec2', '#d0d4d7', '', 4, 0.2], ['#0c0d0f', '#17191c', '#050506', '#4fa6ff', 0, 1], ['#0e1418', '#1d4c5a', '#0b0f12', '#3ee8ff', 5, 0.5], ['#0a0a0c', '#262a30', '#050507', '#f5ad3e', 7, 0.8], ['#050507', '#0a0b12', '#101118', '#c9d6ff', 0, 0.6, 6, '#6a4cff'], ['#0b1016', '#16222c', '#1a2a36', '#7ff0ff', 4, 0.9, 2, '#d9fbff'], ['#08080a', '#1c1420', '#121014', '#ff5ad7', 3, 0.7, 1, '#7a5cff']],
  bulwark: [['#4f523a', '#33361f', '#5b5d4a', '', 0, 0], ['#5a3a26', '#3a2418', '#8a4a2a', '', 2, 0.1], ['#2a2624', '#4a3a30', '#1e1a18', '#ff6a1a', 4, 0.2], ['#141618', '#b5121b', '#22262a', '#ff2d3c', 5, 0.5], ['#0b0b0c', '#1a1a1c', '#0a0a0a', '#f5ad3e', 6, 1], ['#16120f', '#2a1c14', '#24201c', '#ffb347', 3, 0.4, 4, '#ff4a1a'], ['#1a1d20', '#2b3036', '#b9c2c9', '#9fe8ff', 0, 1, 3, '#ffffff'], ['#0a0c0e', '#121820', '#181c22', '#ff3b30', 1, 0.8, 10, '#ffc24a']],
  static: [['#3c4046', '#2a2d31', '#4b5056', '', 0, 0], ['#d7dadc', '#8f969b', '#b8bdc1', '', 1, 0.2], ['#1a1424', '#3a2a52', '#221a30', '#b685ff', 5, 0.4], ['#120c0c', '#3a0e10', '#1a1010', '#ff3b3b', 6, 0.6], ['#06090b', '#0f2a30', '#04070a', '#3ee8ff', 7, 0.7], ['#07090a', '#0c1410', '#0e1311', '#5dff9e', 0, 0.5, 8, '#c6ffd9'], ['#111216', '#1e1b2a', '#2c2a36', '#e7c8ff', 2, 1, 7, '#7ff7ff'], ['#040406', '#0a0812', '#0e0c16', '#ffffff', 0, 0.8, 6, '#ff8a3e']],
  undertow: [['#3c4a4e', '#26302f', '#4a585a', '', 3, 0], ['#3f4730', '#262b1d', '#4c5539', '', 1, 0], ['#1a2228', '#3b5866', '#22303a', '#4fc3ff', 4, 0.3], ['#0b1418', '#123b3f', '#071013', '#3effd2', 6, 0.6], ['#02060a', '#0a1e2e', '#01040a', '#5fd2ff', 7, 0.9], ['#05101a', '#0a2030', '#0c1820', '#3effd2', 3, 0.5, 5, '#3e8bff'], ['#0e1418', '#1a262e', '#9aaab4', '#5fd2ff', 0, 1, 3, '#d8f6ff'], ['#03070c', '#081420', '#0a121a', '#4dffc3', 2, 0.7, 9, '#7a6bff']],
  cinder: [['#2b2a28', '#161514', '#3a3836', '', 3, 0], ['#1a1a1a', '#d0661f', '#222222', '', 2, 0.3], ['#2a0e0a', '#6a1a10', '#3a1410', '#ff4a14', 4, 0.3], ['#100806', '#2a120a', '#0c0604', '#ff5a14', 5, 0.6], ['#0a0605', '#3a1206', '#060302', '#ff8a1a', 7, 0.8], ['#0c0806', '#1e100a', '#1a120e', '#ffd166', 4, 0.4, 4, '#ff3d00'], ['#0a0606', '#1c0c0a', '#140c0a', '#ff7a1a', 2, 0.6, 9, '#ff2d55'], ['#070505', '#180a0a', '#120a0a', '#ffb000', 3, 0.8, 1, '#ff3b1f']],
  wren: [['#5a5a3e', '#3c3c28', '#6a6a4c', '', 3, 0], ['#8fa4b0', '#5a6e7a', '#a4b8c4', '', 4, 0.2], ['#3a3e42', '#7a6a3a', '#5a5e62', '#f5ad3e', 4, 0.5], ['#0e1216', '#22303c', '#0a0e12', '#3ee8ff', 6, 0.5], ['#0b0d10', '#3a4a5a', '#e8eef2', '#9fdcff', 7, 1], ['#0a1014', '#14222c', '#1c2a34', '#a6f0ff', 0, 0.8, 2, '#5aa8ff'], ['#0b0d0c', '#141a16', '#1a201c', '#ffe066', 1, 0.6, 8, '#9dff7a'], ['#101216', '#1c2030', '#c8ccd8', '#ffd6f5', 4, 1, 7, '#8fd8ff']],
};
/** twenty numbers for the shader, colours in linear light: cloth, second cloth and pattern, plates and gloss, lights, then the effect's second light and which effect. Null for the suit as it was made */
const kept = new Map<string, Float32Array>();
export function skinData(op: OperatorId, n: number): Float32Array | null {
  const line = n >= 1 ? LOOKS[op]?.[n - 1] : undefined; if (!line) return null; const key = op + n; let d = kept.get(key); if (d) return d;
  const c = new T.Color(), [a, b, p, g, pat, gloss, fx = 0, g2 = ''] = line, put = (h: string, i: number, w: number) => { c.set(h || '#000000'); d![i] = c.r; d![i + 1] = c.g; d![i + 2] = c.b; d![i + 3] = w; };
  d = new Float32Array(20); put(a, 0, pat); put(b, 4, 1); put(p, 8, gloss); put(g, 12, g ? 1 : 0); put(g2, 16, fx); kept.set(key, d); return d;
}
/** the same colours for a flat picture in the menus */
export const skinColours = (op: OperatorId, n: number) => { const l = LOOKS[op]?.[n - 1]; return l ? { cloth: l[0], second: l[1], plate: l[2], light: l[3], pattern: l[4], fx: l[6] ?? 0, light2: l[7] ?? '' } : null; };
/** motes around each wearer of a machine-mind skin: none below High, more on Ultra */
export const moteCount = () => (fxLevel() < 2 ? 0 : Q.level >= 3 ? 24 : 14);
/** the effect a skin carries, 0 for none: drifting motes follow wearers of these on High and Ultra */
export const skinFx = (op: OperatorId, n: number) => (n >= 1 ? LOOKS[op]?.[n - 1]?.[6] ?? 0 : 0);
