// What the operator skins from GEAR Cases look like: new colours for cloth, plates and lights, and a pattern on the cloth. Same model, same draw call.
// Each line: cloth, second cloth colour (the pattern), plates, lights ('' keeps the suit's own), pattern, how glossy the plates are.
// Patterns: 0 plain, 1 digital, 2 stripes, 3 blotches, 4 broken blocks, 5 hex mesh, 6 lit circuit traces, 7 light running up the suit.
import * as T from 'three';
import type { OperatorId } from './operators';

type Line = [string, string, string, string, number, number];
export const LOOKS: Record<OperatorId, Line[]> = {
  vesper: [['#4a4c4e', '#2a2c2e', '#3a3c3e', '', 3, 0], ['#e4e6e8', '#b9bec2', '#d0d4d7', '', 4, 0.2], ['#0c0d0f', '#17191c', '#050506', '#4fa6ff', 0, 1], ['#0e1418', '#1d4c5a', '#0b0f12', '#3ee8ff', 5, 0.5], ['#0a0a0c', '#262a30', '#050507', '#f5ad3e', 7, 0.8]],
  bulwark: [['#4f523a', '#33361f', '#5b5d4a', '', 0, 0], ['#5a3a26', '#3a2418', '#8a4a2a', '', 2, 0.1], ['#2a2624', '#4a3a30', '#1e1a18', '#ff6a1a', 4, 0.2], ['#141618', '#b5121b', '#22262a', '#ff2d3c', 5, 0.5], ['#0b0b0c', '#1a1a1c', '#0a0a0a', '#f5ad3e', 6, 1]],
  static: [['#3c4046', '#2a2d31', '#4b5056', '', 0, 0], ['#d7dadc', '#8f969b', '#b8bdc1', '', 1, 0.2], ['#1a1424', '#3a2a52', '#221a30', '#b685ff', 5, 0.4], ['#120c0c', '#3a0e10', '#1a1010', '#ff3b3b', 6, 0.6], ['#06090b', '#0f2a30', '#04070a', '#3ee8ff', 7, 0.7]],
  undertow: [['#3c4a4e', '#26302f', '#4a585a', '', 3, 0], ['#3f4730', '#262b1d', '#4c5539', '', 1, 0], ['#1a2228', '#3b5866', '#22303a', '#4fc3ff', 4, 0.3], ['#0b1418', '#123b3f', '#071013', '#3effd2', 6, 0.6], ['#02060a', '#0a1e2e', '#01040a', '#5fd2ff', 7, 0.9]],
  cinder: [['#2b2a28', '#161514', '#3a3836', '', 3, 0], ['#1a1a1a', '#d0661f', '#222222', '', 2, 0.3], ['#2a0e0a', '#6a1a10', '#3a1410', '#ff4a14', 4, 0.3], ['#100806', '#2a120a', '#0c0604', '#ff5a14', 5, 0.6], ['#0a0605', '#3a1206', '#060302', '#ff8a1a', 7, 0.8]],
  wren: [['#5a5a3e', '#3c3c28', '#6a6a4c', '', 3, 0], ['#8fa4b0', '#5a6e7a', '#a4b8c4', '', 4, 0.2], ['#3a3e42', '#7a6a3a', '#5a5e62', '#f5ad3e', 4, 0.5], ['#0e1216', '#22303c', '#0a0e12', '#3ee8ff', 6, 0.5], ['#0b0d10', '#3a4a5a', '#e8eef2', '#9fdcff', 7, 1]],
};
/** sixteen numbers for the shader, colours in linear light. Null for the suit as it was made */
const kept = new Map<string, Float32Array>();
export function skinData(op: OperatorId, n: number): Float32Array | null {
  const line = n >= 1 ? LOOKS[op]?.[n - 1] : undefined; if (!line) return null; const key = op + n; let d = kept.get(key); if (d) return d;
  const c = new T.Color(), [a, b, p, g, pat, gloss] = line, put = (h: string, i: number, w: number) => { c.set(h || '#000000'); d![i] = c.r; d![i + 1] = c.g; d![i + 2] = c.b; d![i + 3] = w; };
  d = new Float32Array(16); put(a, 0, pat); put(b, 4, 1); put(p, 8, gloss); put(g, 12, g ? 1 : 0); kept.set(key, d); return d;
}
/** the same colours for a flat picture in the menus */
export const skinColours = (op: OperatorId, n: number) => { const l = LOOKS[op]?.[n - 1]; return l ? { cloth: l[0], second: l[1], plate: l[2], light: l[3], pattern: l[4] } : null; };
