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
import { famas } from './famas';
import { an94 } from './an94';
import { intermission } from './intermission';
import { strgr } from './strgr';
import { corkscrew } from './corkscrew';
import { landlord } from './landlord';
import { eviction } from './eviction';
import { tally } from './tally';
import { slowburn } from './slowburn';
import { opinion } from './opinion';
import { lastword } from './lastword';
import { squeaker } from './squeaker';
import { hammer50 } from './hammer50';
import { arma22 } from './arma22';

export const FORGED: Record<string, Maker> = { m4, warmonger, kar98, ruin, mp60, quad, fpsmc, famas, an94, intermission, strgr, tally, corkscrew, slowburn, landlord, opinion, eviction, lastword, hammer50, arma22, squeaker };
/** every gun points at the middle of the screen from the low right, near enough that its stock is behind your eye. Only the sights and the top of the gun show */
export const POINT: [number, number, number] = [0.05, 0.05, 0];
/** how hard it kicks, settles and twists, then the flash */
const hold = (hip: Hold['hip'], aimZ: number, rh: number[], lh: number[], muzzle: number[], ahead: number, [kick, settle, twist, flash]: number[], cues: Cue[], cuesEmpty = cues): Hold => ({ hip, tilt: POINT, aimZ, rh, lh, muzzle, ahead, reload: 'rig', kick, settle, twist, flash, cues, cuesEmpty });
const heavy = (rack: number): Cue[] => [[0.17, 'hv_out', 1], [0.595, 'hv_in', 1], ...(rack ? [[rack, 'hv_rack', 1] as Cue] : [])];
const KAR: Cue[] = [[0.06, 'kar_open', 1], [0.46, 'kar_clip', 0.9], [0.77, 'kar_close', 1]];
const INT: Cue[] = [[0.17, 'int_out', 1], [0.6, 'int_in', 1]];
const BELT: Cue[] = [[0.1, 'cover_up', 1], [0.215, 'pouch', 0.9], [0.45, 'pouch', 1], [0.54, 'belt', 0.9], [0.7, 'cover_down', 1], [0.86, 'hv_rack', 1]];
export const FORGED_HOLDS: Record<string, Hold> = {
  m4: hold([0.12, -0.15, -0.3], -0.25, [0, -0.066, 0.072], [0, 0.014, -0.232], [0, 0.02, -0.53], 0.27, [0.9, 15, 0.9, 0.95], [[0.17, 'm4_out', 0.9], [0.6, 'm4_in', 1]], [[0.07, 'm4_out', 0.9], [0.485, 'm4_in', 1], [0.68, 'm4_send', 1]]),
  warmonger: hold([0.12, -0.155, -0.3], -0.27, [0, -0.064, 0.09], [0, -0.002, -0.255], [0, 0.02, -0.54], 0.25, [1.3, 12, 1.1, 1.2], heavy(0), heavy(0.8)),
  kar98: hold([0.125, -0.175, -0.4], -0.33, [0, -0.02, 0.222], [0, 0.022, -0.26], [0, 0.042, -0.66], 0.24, [2.4, 6, 1.2, 1.7], KAR),
  ruin: hold([0.12, -0.155, -0.3], -0.27, [0, -0.066, 0.084], [0, 0.0, -0.27], [0, 0.02, -0.565], 0.25, [1.05, 14, 1, 1.15], heavy(0), heavy(0.82)),
  mp60: hold([0.125, -0.165, -0.31], -0.3, [0, -0.072, 0.092], [0, -0.006, -0.3], [0, 0.02, -0.638], 0.22, [1.35, 11, 1.1, 1.4], BELT),
  quad: hold([0.115, -0.14, -0.3], -0.24, [0, -0.056, 0.205], [0, -0.005, -0.215], [0, 0.028, -0.46], 0.28, [2.7, 8, 2.2, 2], [[0.08, 'quad_open', 1], [0.44, 'quad_load', 0.95], [0.63, 'quad_load', 1], [0.84, 'quad_shut', 1]]),
  fpsmc: hold([0.12, -0.15, -0.3], -0.29, [0, -0.066, 0.068], [0, 0.0, -0.19], [0, 0.02, -0.392], 0.32, [0.7, 16, 1.2, 0.75], [[0.17, 'm4_out', 0.9], [0.6, 'm4_in', 1]], [[0.17, 'm4_out', 0.9], [0.595, 'm4_in', 1], [0.79, 'fp_rack', 1]]),
  famas: hold([0.125, -0.195, -0.34], -0.27, [0, -0.06, 0.066], [0, 0.006, -0.25], [0, 0.02, -0.496], 0.33, [0.85, 17, 0.8, 0.9], [[0.17, 'fam_out', 0.9], [0.6, 'fam_in', 1]], [[0.17, 'fam_out', 0.9], [0.595, 'fam_in', 1], [0.79, 'fam_rack', 1]]),
  an94: hold([0.12, -0.165, -0.32], -0.34, [0, -0.064, 0.076], [0, 0.002, -0.19], [0, 0.02, -0.522], 0.26, [1.05, 13, 1.1, 1.05], [[0.17, 'an_out', 1], [0.6, 'an_in', 1]], [[0.17, 'an_out', 1], [0.595, 'an_in', 1], [0.8, 'an_rack', 1]]),
  intermission: hold([0.13, -0.2, -0.42], -0.3, [0, -0.05, 0.152], [0, 0.018, -0.27], [0, 0.042, -0.79], 0.24, [3.4, 4.5, 1.1, 2.6], INT, [...INT, [0.75, 'int_open', 1], [0.86, 'int_close', 1]]),
  strgr: hold([0.105, -0.15, -0.3], -0.38, [-0.003, -0.03, 0.048], [-0.013, 0.005, -0.075], [0, 0.053, -0.242], 0.4, [0.8, 18, 1.6, 0.8], [[0.17, 'strgr_out', 0.8], [0.6, 'strgr_in', 0.9]], [[0.17, 'strgr_out', 0.8], [0.595, 'strgr_in', 0.9], [0.79, 'strgr_rack', 0.9]]),
  corkscrew: hold([0.125, -0.165, -0.32], -0.31, [0, -0.055, 0.078], [0, -0.046, -0.222], [0, 0.024, -0.4], 0.3, [0.6, 17, 1, 0.75], [[0.1, 'ck_out', 0.8], [0.4, 'pouch', 0.6], [0.57, 'ck_in', 0.75]], [[0.09, 'ck_out', 0.8], [0.36, 'pouch', 0.6], [0.5, 'ck_in', 0.75], [0.76, 'ck_rack', 0.85]]),
  landlord: hold([0.12, -0.16, -0.32], -0.205, [0, -0.076, 0.212], [0, -0.0047, -0.258], [0, 0.036, -0.5], 0.25, [2.5, 8, 1.8, 1.9], [[0.7, 'll_shell', 0.8]], [[0.1, 'll_open', 0.75], [0.83, 'll_shell', 0.8]]),
  eviction: hold([0.135, -0.175, -0.36], -0.26, [0, -0.076, 0.072], [0, -0.0565, -0.2175], [0, 0.03, -0.4], 0.2, [2.6, 6, 1, 1.45], [[0.05, 'ev_tip', 1], [0.27, 'pouch', 0.7], [0.52, 'ev_slide', 1], [0.715, 'ev_lock', 1]]),
  tally: hold([0.12, -0.155, -0.3], -0.26, [0, -0.062, 0.082], [0, 0.002, -0.208], [0, 0.02, -0.504], 0.27, [0.95, 16, 0.8, 1], [[0.17, 'tl_out', 1], [0.6, 'tl_in', 1]], [[0.17, 'tl_out', 1], [0.595, 'tl_in', 1], [0.8, 'tl_rack', 1]]),
  slowburn: hold([0.128, -0.175, -0.31], -0.3, [0, -0.072, 0.096], [0, -0.01, -0.3], [0, 0.02, -0.602], 0.22, [1.2, 12, 1, 1.3], [[0.16, 'sb_out', 1], [0.6, 'sb_in', 1]], [[0.16, 'sb_out', 1], [0.595, 'sb_in', 1], [0.79, 'sb_rack', 1]]),
  opinion: hold([0.128, -0.192, -0.35], -0.3, [0, -0.04, 0.1], [0, 0.024, -0.255], [0, 0.042, -0.698], 0.25, [1.7, 9, 1, 1.5], [[0.17, 'op_out', 1], [0.6, 'op_in', 1]], [[0.17, 'op_out', 1], [0.595, 'op_in', 1], [0.8, 'op_rack', 1]]),
  hammer50: hold([0.118, -0.178, -0.4], -0.33, [0, -0.058, 0.196], [0, 0.018, -0.232], [0, 0.04, -0.895], 0.2, [4, 4.6, 1.2, 3], [[0.17, 'hm_out', 1], [0.6, 'hm_in', 1]], [[0.17, 'hm_out', 1], [0.595, 'hm_in', 1], [0.8, 'hm_rack', 1]]),
  squeaker: hold([0.108, -0.172, -0.37], -0.28, [0, -0.0625, 0.09], [0, -0.0015, -0.2], [0, 0.02, -0.392], 0.32, [0.5, 21, 0.7, 0.7], [[0.17, 'sq_out', 1], [0.6, 'sq_in', 1]], [[0.17, 'sq_out', 1], [0.595, 'sq_in', 1], [0.79, 'sq_rack', 1]]),
  arma22: hold([0.122, -0.192, -0.245], -0.2, [0, -0.07, 0.18], [0, -0.008, -0.226], [0, 0.03, -0.41], 0.24, [1.9, 10, 1.5, 1.7], [[0.17, 'ar_out', 1], [0.6, 'ar_in', 1]], [[0.17, 'ar_out', 1], [0.595, 'ar_in', 1], [0.79, 'ar_rack', 1]]),
  lastword: hold([0.095, -0.14, -0.4], -0.37, [0.004, -0.05, 0.044], [-0.016, -0.056, 0.036], [0, 0.043, -0.226], 0.44, [2.2, 9, 1.5, 1.5], [[0.12, 'lw_open', 1], [0.265, 'lw_eject', 1], [0.62, 'lw_load', 1], [0.78, 'lw_shut', 1]]),
};
/** Dual wield: both magazines drop, both guns go down to your belt and come back up loaded, one just behind the other */
export const PAIR_CUES: Cue[] = [[0.08, 'strgr_out', 0.8], [0.13, 'strgr_out', 0.7], [0.45, 'pouch', 0.8], [0.56, 'strgr_in', 0.9], [0.66, 'strgr_in', 1], [0.8, 'strgr_rack', 0.8], [0.86, 'strgr_rack', 0.9]];
