// The guns Matt drew, by weapon id: who makes each one, and how it is held.
import type { Cue, Hold } from '../armory';
import type { Maker } from './forge';
import { m4 } from './m4';
import { warmonger } from './warmonger';
import { kar98 } from './kar98';
import { ruin } from './ruin';
import { mp60 } from './mp60';
import { quad } from './quad';
import { fpsmc } from './fpsmc';
import { strgr } from './strgr';

export const FORGED: Record<string, Maker> = { m4, warmonger, kar98, ruin, mp60, quad, fpsmc, strgr };
/** how hard it kicks, settles and twists, then the flash */
const hold = (hip: Hold['hip'], aimZ: number, rh: number[], lh: number[], muzzle: number[], ahead: number, [kick, settle, twist, flash]: number[], cues: Cue[], cuesEmpty = cues): Hold => ({ hip, aimZ, rh, lh, muzzle, ahead, reload: 'rig', kick, settle, twist, flash, cues, cuesEmpty });
const heavy = (rack: number): Cue[] => [[0.17, 'hv_out', 1], [0.595, 'hv_in', 1], ...(rack ? [[rack, 'hv_rack', 1] as Cue] : [])];
const KAR: Cue[] = [[0.06, 'kar_open', 1], [0.46, 'kar_clip', 0.9], [0.77, 'kar_close', 1]];
const BELT: Cue[] = [[0.1, 'cover_up', 1], [0.215, 'pouch', 0.9], [0.45, 'pouch', 1], [0.54, 'belt', 0.9], [0.7, 'cover_down', 1], [0.86, 'hv_rack', 1]];
export const FORGED_HOLDS: Record<string, Hold> = {
  m4: hold([0.112, -0.178, -0.315], -0.25, [0, -0.066, 0.072], [0, 0.014, -0.232], [0, 0.02, -0.53], 0.27, [0.9, 15, 0.9, 0.95], [[0.17, 'm4_out', 0.9], [0.6, 'm4_in', 1]], [[0.07, 'm4_out', 0.9], [0.485, 'm4_in', 1], [0.68, 'm4_send', 1]]),
  warmonger: hold([0.132, -0.168, -0.37], -0.27, [0, -0.064, 0.09], [0, -0.002, -0.255], [0, 0.02, -0.54], 0.25, [1.3, 12, 1.1, 1.2], heavy(0), heavy(0.8)),
  kar98: hold([0.115, -0.2, -0.45], -0.33, [0, -0.02, 0.222], [0, 0.022, -0.26], [0, 0.042, -0.66], 0.24, [2.4, 6, 1.2, 1.7], KAR),
  ruin: hold([0.118, -0.2, -0.37], -0.27, [0, -0.066, 0.084], [0, 0.0, -0.27], [0, 0.02, -0.565], 0.25, [1.05, 14, 1, 1.15], heavy(0), heavy(0.82)),
  mp60: hold([0.128, -0.19, -0.37], -0.3, [0, -0.072, 0.092], [0, -0.006, -0.3], [0, 0.02, -0.638], 0.22, [1.35, 11, 1.1, 1.4], BELT),
  quad: hold([0.115, -0.175, -0.42], -0.38, [0, -0.056, 0.205], [0, -0.005, -0.215], [0, 0.028, -0.46], 0.28, [2.7, 8, 2.2, 2], [[0.08, 'quad_open', 1], [0.44, 'quad_load', 0.95], [0.63, 'quad_load', 1], [0.84, 'quad_shut', 1]]),
  fpsmc: hold([0.098, -0.165, -0.36], -0.29, [0, -0.066, 0.068], [0, 0.0, -0.19], [0, 0.02, -0.392], 0.32, [0.7, 16, 1.2, 0.75], [[0.17, 'm4_out', 0.9], [0.6, 'm4_in', 1]], [[0.17, 'm4_out', 0.9], [0.595, 'm4_in', 1], [0.79, 'fp_rack', 1]]),
  strgr: hold([0.1014, -0.1305, -0.4306], -0.24, [-0.003, -0.03, 0.048], [-0.013, 0.005, -0.075], [0, 0.053, -0.242], 0.4, [0.8, 18, 1.6, 0.8], [[0.17, 'strgr_out', 0.8], [0.6, 'strgr_in', 0.9]], [[0.17, 'strgr_out', 0.8], [0.595, 'strgr_in', 0.9], [0.79, 'strgr_rack', 0.9]]),
};
/** Dual wield: both magazines drop, both guns go down to your belt and come back up loaded, one just behind the other */
export const PAIR_CUES: Cue[] = [[0.08, 'strgr_out', 0.8], [0.13, 'strgr_out', 0.7], [0.45, 'pouch', 0.8], [0.56, 'strgr_in', 0.9], [0.66, 'strgr_in', 1], [0.8, 'strgr_rack', 0.8], [0.86, 'strgr_rack', 0.9]];
FORGED_HOLDS.strgr.tilt = [0.142, 0.230, 0.054];
