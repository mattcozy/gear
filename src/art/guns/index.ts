// The guns Matt drew, by weapon id: who makes each one, and how it is held.
import type { Hold } from '../armory';
import type { Maker } from './forge';
import { m4 } from './m4';

export const FORGED: Record<string, Maker> = { m4 };
export const FORGED_HOLDS: Record<string, Hold> = {
  m4: { hip: [0.105, -0.185, -0.33], aimZ: -0.27, rh: [0, -0.066, 0.072], lh: [0, 0.014, -0.232], muzzle: [0, 0.02, -0.53], ahead: 0.27, reload: 'rig', kick: 0.9, settle: 15, twist: 0.9, flash: 0.95,
    cues: [[0.17, 'm4_out', 0.9], [0.6, 'm4_in', 1]], cuesEmpty: [[0.07, 'm4_out', 0.9], [0.485, 'm4_in', 1], [0.68, 'm4_send', 1]] },
};
