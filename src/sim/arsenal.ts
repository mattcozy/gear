// Matt's second set of guns. Same table as weapons.ts, kept apart so both stay readable.
import type { Weapon } from './weapons';

/** The all-rounder: quick, tame, a little less bite than the AMX 27. */
export const M4: Weapon = {
  id: 'm4', name: 'M4', category: 'Assault rifle', auto: true, silenced: false, damage: 28, headMultiplier: 1.6, range: 30, falloff: 0.021, minDamage: 0.72,
  magazine: 30, reserve: 90, interval: 0.072, reload: 2.05, reloadEmpty: 2.45, aimTime: 0.175, aimFov: 52, moveScale: 1.01, hipSpread: 0.022, hipSpreadMoving: 0.012, hipSpreadMax: 0.055, aimSpread: 0.0011,
  recoil: [[0.0078, 0.0004], [0.0072, -0.001], [0.0068, -0.0016], [0.0062, -0.001], [0.0056, 0.0008], [0.0052, 0.002], [0.0048, 0.0024], [0.0044, 0.0014], [0.0042, -0.0008], [0.0042, -0.0022], [0.0042, -0.0024], [0.0042, -0.001], [0.0042, 0.001], [0.0042, 0.0022]], recoilLoop: 8, camo: 'issue',
};
/** Slow, hard hits that climb straight up. The screen on its side counts for you. */
export const WARMONGER: Weapon = {
  id: 'warmonger', name: 'Warmonger', category: 'Assault rifle', auto: true, silenced: false, damage: 37, headMultiplier: 1.4, range: 31, falloff: 0.02, minDamage: 0.68,
  magazine: 30, reserve: 90, interval: 0.114, reload: 2.35, reloadEmpty: 2.8, aimTime: 0.21, aimFov: 50, moveScale: 0.97, hipSpread: 0.025, hipSpreadMoving: 0.015, hipSpreadMax: 0.06, aimSpread: 0.0011,
  recoil: [[0.0125, 0.0008], [0.0115, 0.0014], [0.011, 0.0006], [0.0102, -0.0012], [0.0095, -0.0022], [0.009, -0.0014], [0.0085, 0.0008], [0.0082, 0.0024], [0.008, 0.002], [0.008, -0.0004], [0.008, -0.0022], [0.008, -0.0014]], recoilLoop: 6, camo: 'issue',
};
/** One round at a time, bolt worked by hand. Lighter and quicker to the eye than the SN-PR67, with less zoom. */
export const KAR98: Weapon = {
  id: 'kar98', name: 'Kar98', category: 'Sniper', auto: false, silenced: false, damage: 100, headMultiplier: 1.5, range: 60, falloff: 0.009, minDamage: 0.7, scope: true,
  magazine: 5, reserve: 20, interval: 1.3, reload: 2.9, reloadEmpty: 3.2, aimTime: 0.28, aimFov: 23, moveScale: 0.98, hipSpread: 0.085, hipSpreadMoving: 0.03, hipSpreadMax: 0.13, aimSpread: 0,
  recoil: [[0.068, -0.005]], recoilLoop: 1, camo: 'issue',
};
/** Sixty rounds and a reflex sight. The light machine gun you can still run with. */
export const RUIN: Weapon = {
  id: 'ruin', name: 'Ruin', category: 'LMG', auto: true, silenced: false, damage: 32, headMultiplier: 1.35, range: 32, falloff: 0.018, minDamage: 0.79,
  magazine: 60, reserve: 120, interval: 0.088, reload: 3.3, reloadEmpty: 4, aimTime: 0.32, aimFov: 50, moveScale: 0.91, hipSpread: 0.034, hipSpreadMoving: 0.018, hipSpreadMax: 0.07, aimSpread: 0.0014,
  recoil: [[0.0105, -0.001], [0.0095, 0.0012], [0.0085, 0.0018], [0.0075, 0.0008], [0.0066, -0.0014], [0.006, -0.0026], [0.0055, -0.002], [0.005, 0.0004], [0.0048, 0.0024], [0.0046, 0.0028], [0.0046, 0.001], [0.0046, -0.0016], [0.0046, -0.0028], [0.0046, -0.0012]], recoilLoop: 8, camo: 'issue',
};
/** A hundred linked rounds. Slow to lift, slow to feed, and nobody wants to be in front of it. */
export const MP60: Weapon = {
  id: 'mp60', name: 'MP60', category: 'LMG', auto: true, silenced: false, damage: 38, headMultiplier: 1.35, range: 36, falloff: 0.016, minDamage: 0.7,
  magazine: 100, reserve: 100, interval: 0.105, reload: 5.2, reloadEmpty: 5.8, aimTime: 0.42, aimFov: 52, moveScale: 0.85, hipSpread: 0.042, hipSpreadMoving: 0.022, hipSpreadMax: 0.08, aimSpread: 0.0016,
  recoil: [[0.014, 0.0012], [0.0125, -0.0014], [0.011, -0.0022], [0.0095, -0.0008], [0.0082, 0.0018], [0.0072, 0.003], [0.0066, 0.002], [0.0062, -0.001], [0.006, -0.0032], [0.006, -0.0028], [0.006, 0.0006], [0.006, 0.0032], [0.006, 0.0026], [0.006, -0.0006]], recoilLoop: 8, camo: 'issue',
};
/** Four barrels, four shells, one very short conversation. */
export const QUAD: Weapon = {
  id: 'quad', name: 'Quad Ranger', category: 'Shotgun', auto: false, silenced: false, damage: 14.5, headMultiplier: 1.2, range: 5.6, falloff: 0.09, minDamage: 0.12, pellets: 10,
  magazine: 4, reserve: 16, interval: 0.27, reload: 2.7, aimTime: 0.2, aimFov: 60, moveScale: 1.04, hipSpread: 0.07, hipSpreadMoving: 0.004, hipSpreadMax: 0.085, aimSpread: 0.05,
  recoil: [[0.046, -0.005], [0.05, 0.007], [0.054, -0.008], [0.058, 0.006]], recoilLoop: 4, camo: 'issue',
};
/** Short, fast and light. Racks from the front. */
export const FPSMC: Weapon = {
  id: 'fpsmc', name: 'FPSMC', category: 'SMG', auto: true, silenced: false, damage: 28, headMultiplier: 1.6, range: 15, falloff: 0.036, minDamage: 0.62,
  magazine: 30, reserve: 120, interval: 0.07, reload: 1.85, reloadEmpty: 2.3, aimTime: 0.16, aimFov: 57, moveScale: 1.08, hipSpread: 0.021, hipSpreadMoving: 0.008, hipSpreadMax: 0.052, aimSpread: 0.003,
  recoil: [[0.0072, -0.0008], [0.0066, 0.0016], [0.006, 0.0028], [0.0055, 0.0022], [0.005, -0.0006], [0.0046, -0.003], [0.0044, -0.0036], [0.0042, -0.0016], [0.0042, 0.0016], [0.0042, 0.0036], [0.0042, 0.003], [0.0042, -0.0004], [0.0042, -0.003]], recoilLoop: 8, camo: 'issue',
};
/** Half rifle, half SMG: the rate and the legs of one, most of the reach of the other. */
export const FAMAS: Weapon = {
  id: 'famas', name: 'Famas', category: 'Assault rifle', auto: true, silenced: false, damage: 28, headMultiplier: 1.6, range: 20, falloff: 0.028, minDamage: 0.72,
  magazine: 30, reserve: 120, interval: 0.062, reload: 2.05, reloadEmpty: 2.5, aimTime: 0.155, aimFov: 54, moveScale: 1.06, hipSpread: 0.0195, hipSpreadMoving: 0.009, hipSpreadMax: 0.05, aimSpread: 0.0018,
  recoil: [[0.0078, 0.0006], [0.0074, -0.0012], [0.007, -0.0024], [0.0064, -0.0022], [0.0058, 0.0004], [0.0054, 0.0028], [0.005, 0.0036], [0.0048, 0.002], [0.0046, -0.001], [0.0046, -0.0032], [0.0046, -0.0034], [0.0046, -0.001], [0.0046, 0.0018], [0.0046, 0.0034]], recoilLoop: 8, camo: 'issue',
};
/** The first two rounds of every pull leave as one, before the kick arrives. After that it is a steady, ordinary rifle. */
export const AN94: Weapon = {
  id: 'an94', name: 'AN-94', category: 'Assault rifle', auto: true, silenced: false, damage: 33, headMultiplier: 1.4, range: 31, falloff: 0.02, minDamage: 0.76,
  magazine: 30, reserve: 90, interval: 0.1, opener: { rounds: 2, interval: 0.035, rest: 0.13 }, reload: 2.4, reloadEmpty: 2.9, aimTime: 0.2, aimFov: 51, moveScale: 0.98, hipSpread: 0.023, hipSpreadMoving: 0.014, hipSpreadMax: 0.057, aimSpread: 0.001,
  recoil: [[0.0055, -0.0006], [0.0065, 0.0012], [0.0085, 0.0018], [0.008, 0.0006], [0.0074, -0.0014], [0.0068, -0.0024], [0.0064, -0.0014], [0.0062, 0.001], [0.0062, 0.0024], [0.0062, 0.0016], [0.0062, -0.0008], [0.0062, -0.0022]], recoilLoop: 6, camo: 'issue',
};
/** Up fast, bolt fast, and one hit ends it, near or far. It kicks like nothing else, takes an age to reload, and everyone knows where you are. */
export const INTERMISSION: Weapon = {
  id: 'intermission', name: 'Intermission', category: 'Sniper', auto: false, silenced: false, damage: 140, headMultiplier: 1.5, range: 200, falloff: 0, minDamage: 1, scope: true,
  magazine: 5, reserve: 15, interval: 0.95, reload: 4, reloadEmpty: 4.4, aimTime: 0.24, aimFov: 22, moveScale: 0.97, hipSpread: 0.14, hipSpreadMoving: 0.04, hipSpreadMax: 0.19, aimSpread: 0,
  recoil: [[0.115, 0.012]], recoilLoop: 1, camo: 'issue',
};
/** An SMG in a square little box, empty before you have finished asking. The only gun light enough to carry two of. */
export const STRGR: Weapon = {
  id: 'strgr', name: 'Sub-STG', category: 'SMG', auto: true, silenced: false, damage: 25.5, headMultiplier: 1.5, range: 12, falloff: 0.05, minDamage: 0.67,
  magazine: 30, reserve: 120, interval: 0.068, reload: 1.5, reloadEmpty: 1.8, aimTime: 0.15, aimFov: 60, moveScale: 1.08, hipSpread: 0.026, hipSpreadMoving: 0.01, hipSpreadMax: 0.06, aimSpread: 0.006,
  recoil: [[0.0085, 0.001], [0.0078, -0.0018], [0.007, -0.003], [0.0064, -0.0014], [0.0058, 0.0022], [0.0054, 0.004], [0.005, 0.0032], [0.0048, -0.0008], [0.0048, -0.004], [0.0048, -0.0044], [0.0048, -0.0014], [0.0048, 0.0026], [0.0048, 0.0044]], recoilLoop: 8, camo: 'issue',
};

/* ---------- one more of each kind ---------- */
/** Three rounds to a pull. All three on the chest is a kill. */
export const TALLY: Weapon = {
  id: 'tally', name: 'Swat 22', category: 'Assault rifle', auto: false, silenced: false, damage: 34, headMultiplier: 1.4, range: 26, falloff: 0.022, minDamage: 0.74,
  magazine: 30, reserve: 90, interval: 0.42, opener: { rounds: 3, interval: 0.06, rest: 0.42 }, reload: 2.15, reloadEmpty: 2.55, aimTime: 0.19, aimFov: 48, moveScale: 0.99, hipSpread: 0.026, hipSpreadMoving: 0.014, hipSpreadMax: 0.06, aimSpread: 0.0009,
  recoil: [[0.0118, 0.001], [0.0112, -0.0016], [0.0106, 0.0018]], recoilLoop: 3, camo: 'issue',
};
/** Sixty-four rounds in a spiral tube under the barrel. Steady, and it still hits well past a room's length. */
export const CORKSCREW: Weapon = {
  id: 'corkscrew', name: 'Pollo 9', category: 'SMG', auto: true, silenced: false, damage: 26, headMultiplier: 1.5, range: 15, falloff: 0.024, minDamage: 0.77,
  magazine: 64, reserve: 128, interval: 0.08, reload: 2.7, reloadEmpty: 3.1, aimTime: 0.19, aimFov: 55, moveScale: 1.02, hipSpread: 0.022, hipSpreadMoving: 0.01, hipSpreadMax: 0.05, aimSpread: 0.0024,
  recoil: [[0.0066, 0.0006], [0.006, -0.0008], [0.0056, -0.0014], [0.0052, -0.0004], [0.0048, 0.0012], [0.0044, 0.0018], [0.0042, 0.0006], [0.0042, -0.0012], [0.0042, -0.0018], [0.0042, -0.0004], [0.0042, 0.0014]], recoilLoop: 6, camo: 'issue',
};
/** Starts slow and speeds up while you hold the trigger. */
export const SLOWBURN: Weapon = {
  id: 'slowburn', name: 'BRN', category: 'LMG', auto: true, silenced: false, damage: 34, headMultiplier: 1.35, range: 34, falloff: 0.017, minDamage: 0.75,
  magazine: 80, reserve: 160, interval: 0.068, ramp: { from: 0.15, rounds: 14 }, reload: 3.7, reloadEmpty: 4.3, aimTime: 0.34, aimFov: 50, moveScale: 0.89, hipSpread: 0.034, hipSpreadMoving: 0.018, hipSpreadMax: 0.07, aimSpread: 0.0014,
  recoil: [[0.0105, 0.001], [0.0095, -0.0012], [0.0085, -0.0016], [0.0075, 0.0006], [0.0066, 0.0018], [0.006, 0.0022], [0.0055, 0.0006], [0.005, -0.0018], [0.0046, -0.0028], [0.0044, -0.001], [0.0044, 0.0018], [0.0044, 0.003], [0.0044, 0.0012], [0.0044, -0.0018]], recoilLoop: 8, camo: 'issue',
};
/** Pump-action, with more reach than the other shotguns. Loaded one shell at a time, and firing stops the reload. */
export const LANDLORD: Weapon = {
  id: 'landlord', name: 'Harrow 12', category: 'Shotgun', auto: false, silenced: false, damage: 17, headMultiplier: 1.2, range: 9, falloff: 0.06, minDamage: 0.2, pellets: 8,
  magazine: 6, reserve: 24, shells: true, interval: 0.82, reload: 0.52, reloadEmpty: 0.95, aimTime: 0.22, aimFov: 58, moveScale: 0.99, hipSpread: 0.052, hipSpreadMoving: 0.01, hipSpreadMax: 0.075, aimSpread: 0.032,
  recoil: [[0.052, 0.005], [0.052, -0.006]], recoilLoop: 2, camo: 'issue',
};
/** Semi-automatic marksman's rifle. Two hits, one to the head. */
export const SECOND_OPINION: Weapon = {
  id: 'opinion', name: 'Series Burner', category: 'Sniper', auto: false, silenced: false, damage: 62, headMultiplier: 1.7, range: 60, falloff: 0.008, minDamage: 0.82, scope: true,
  magazine: 10, reserve: 40, interval: 0.27, reload: 2.4, reloadEmpty: 2.8, aimTime: 0.25, aimFov: 27, moveScale: 0.97, hipSpread: 0.075, hipSpreadMoving: 0.03, hipSpreadMax: 0.12, aimSpread: 0,
  recoil: [[0.026, 0.004], [0.027, -0.005], [0.028, 0.002]], recoilLoop: 2, camo: 'issue',
};
/** One rocket at a time, dead straight. */
export const EVICTION: Weapon = {
  id: 'eviction', name: 'RSW PILA', category: 'Launcher', auto: false, silenced: false, damage: 0, headMultiplier: 1, range: 0, falloff: 0, minDamage: 1, blast: { damage: 210, radius: 4.3, speed: 44, fuse: 4, self: 0.7, rocket: true },
  magazine: 1, reserve: 3, interval: 0.8, reload: 3, aimTime: 0.36, aimFov: 50, moveScale: 0.9, hipSpread: 0.03, hipSpreadMoving: 0.012, hipSpreadMax: 0.05, aimSpread: 0.0008,
  recoil: [[0.05, 0.006]], recoilLoop: 1, camo: 'issue',
};
/** A heavy revolver, carried in place of the Sidearm. Five rounds, two hits. */
export const LAST_WORD: Weapon = {
  id: 'lastword', name: 'Ricola', category: 'Pistol', auto: false, silenced: false, damage: 58, headMultiplier: 1.75, range: 20, falloff: 0.03, minDamage: 0.6,
  magazine: 5, reserve: 20, interval: 0.36, reload: 2.5, aimTime: 0.17, aimFov: 56, moveScale: 1.03, hipSpread: 0.026, hipSpreadMoving: 0.012, hipSpreadMax: 0.06, aimSpread: 0.0016,
  recoil: [[0.046, 0.005], [0.046, -0.006]], recoilLoop: 2, camo: 'issue',
};
/* ---------- a cannon, a chatterbox and a battering ram ---------- */
/** A .50 that loads itself. One round puts anyone down at any distance, and throws your aim far enough off that the next has to be earned. */
export const HAMMER50: Weapon = {
  id: 'hammer50', name: 'Hammer 50', category: 'Sniper', auto: false, silenced: false, damage: 130, headMultiplier: 1.5, range: 200, falloff: 0, minDamage: 1, scope: true,
  magazine: 10, reserve: 20, interval: 0.45, reload: 3.4, reloadEmpty: 4, aimTime: 0.42, aimFov: 20, moveScale: 0.86, hipSpread: 0.16, hipSpreadMoving: 0.05, hipSpreadMax: 0.22, aimSpread: 0,
  recoil: [[0.085, 0.01], [0.088, -0.014], [0.084, 0.016], [0.09, -0.008]], recoilLoop: 4, camo: 'issue',
};
/** Small hits, very fast, and nearly all of them where you point it. */
export const SQUEAKER: Weapon = {
  id: 'squeaker', name: 'Squeaker', category: 'SMG', auto: true, silenced: false, damage: 25.1, headMultiplier: 1.5, range: 16, falloff: 0.03, minDamage: 0.7,
  magazine: 45, reserve: 135, interval: 0.057, reload: 2.05, reloadEmpty: 2.5, aimTime: 0.175, aimFov: 54, moveScale: 1.05, hipSpread: 0.0165, hipSpreadMoving: 0.006, hipSpreadMax: 0.038, aimSpread: 0.0013,
  recoil: [[0.0042, 0.0003], [0.004, -0.0005], [0.0037, -0.0008], [0.0034, -0.0002], [0.0032, 0.0007], [0.003, 0.001], [0.0029, 0.0003], [0.0029, -0.0007], [0.0029, -0.0011], [0.0029, -0.0003], [0.0029, 0.0008]], recoilLoop: 6, camo: 'issue',
};
/** Two shells, a breath, two more, for as long as you hold it. */
export const ARMA22: Weapon = {
  id: 'arma22', name: '22 Arma', category: 'Shotgun', auto: true, silenced: false, damage: 11, headMultiplier: 1.2, range: 6, falloff: 0.085, minDamage: 0.14, pellets: 8,
  magazine: 16, reserve: 48, interval: 0.18, repeat: { rounds: 2, interval: 0.085 }, reload: 3, reloadEmpty: 3.5, aimTime: 0.25, aimFov: 58, moveScale: 0.95, hipSpread: 0.064, hipSpreadMoving: 0.005, hipSpreadMax: 0.082, aimSpread: 0.045,
  recoil: [[0.03, 0.004], [0.036, 0.005], [0.03, -0.006], [0.036, -0.007], [0.028, 0.003], [0.034, 0.006]], recoilLoop: 4, camo: 'issue',
};
export const ARSENAL = [M4, WARMONGER, KAR98, RUIN, MP60, QUAD, FPSMC, FAMAS, AN94, INTERMISSION, STRGR, TALLY, CORKSCREW, SLOWBURN, LANDLORD, SECOND_OPINION, EVICTION, HAMMER50, SQUEAKER, ARMA22];
