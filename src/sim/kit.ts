// Everything you bring besides guns: equipment and Augments. One table each, read by the game, the menus and the bots.
import type { PartId } from './parts';
import { AMX27, PISTOL, type Weapon } from './weapons';

export type EquipId = 'frag' | 'tknife' | 'thermite' | 'flash' | 'mine' | 'glass';
export interface Equipment { id: EquipId; name: string; short: string; about: string; /** metres per second, and extra lift */ throw: number; lift: number; gravity: number }
export const EQUIPMENT: Equipment[] = [
  { id: 'frag', name: 'Frag', short: 'FRAG', about: 'Hold to cook it. Goes off 2.6 seconds after you pull the pin, in your hand if you wait.', throw: 17, lift: 3, gravity: 13 },
  { id: 'tknife', name: 'Throwing knife', short: 'KNIFE', about: 'One hit kills. Walk over it to pick it back up.', throw: 31, lift: 0.9, gravity: 6 },
  { id: 'thermite', name: 'Thermite', short: 'THERM', about: 'Sticks where it lands and burns for 4.5 seconds.', throw: 17, lift: 2.4, gravity: 13 },
  { id: 'flash', name: 'Flashbang', short: 'FLASH', about: 'Blinds anyone looking its way, you included.', throw: 18, lift: 3, gravity: 13 },
  { id: 'mine', name: 'Landmine', short: 'MINE', about: 'Arms after a second, then waits for a foot.', throw: 7, lift: 1, gravity: 13 },
  { id: 'glass', name: 'Broken glass', short: 'GLASS', about: 'A noisy patch that slows and cuts for 14 seconds.', throw: 12, lift: 2, gravity: 13 },
];
export const equipOf = (id: string) => EQUIPMENT.find((e) => e.id === id) ?? EQUIPMENT[0];

export const FX = {
  frag: { fuse: 2.6, damage: 150, radius: 5.2 }, flash: { fuse: 1.5, radius: 18 }, thermite: { time: 4.5, radius: 2.3, perSecond: 36 },
  mine: { arm: 1.2, trigger: 1.4, damage: 130, radius: 4, life: 90 }, glass: { time: 14, radius: 2, cut: 4, every: 0.5, slow: 0.55 }, tknife: { life: 20 },
} as const;

export type AugmentId = 'carbon' | 'bearings' | 'harness' | 'evasion' | 'tracking';
export interface Augment { id: AugmentId; name: string; group: 'Peripheral' | 'Field Craft'; about: string }
export const AUGMENTS: Augment[] = [
  { id: 'carbon', name: 'Carbon Fiber', group: 'Peripheral', about: 'Sprint never runs out.' },
  { id: 'bearings', name: 'Chamber Bearings', group: 'Peripheral', about: 'Reload and swap guns faster.' },
  { id: 'harness', name: 'Tactical Harness', group: 'Peripheral', about: 'Carry a second piece of equipment.' },
  { id: 'evasion', name: 'Evasion', group: 'Field Craft', about: 'Slide further and faster, and shoot while you do it.' },
  { id: 'tracking', name: 'Tracking', group: 'Field Craft', about: 'See enemy footprints for 2 seconds. Crouch-walking leaves none.' },
];
export const AUG = { reload: 0.72, swap: 0.65, slideTime: 0.8, slideSpeed: 10.4, print: 2 } as const;

/* GEAR: one machine you wear, switched on once per life. Every number is here; what each one does is in gear.ts. */
export type GearId = 'boots' | 'stim' | 'stick' | 'knees' | 'magnet' | 'kickback' | 'snapback';
export interface Gear { id: GearId; name: string; short: string; about: string; /** seconds to put it on, gun down */ rig: number; time: number }
export const GEARS: Gear[] = [
  { id: 'boots', name: 'Jump Boots', short: 'BOOTS', about: 'Jump three times as high for 15 seconds.', rig: 0.95, time: 15 },
  { id: 'stim', name: 'Stim Slide', short: 'STIM', about: 'Jet thrusters on your ankles. Slides are faster, longer and steerable for 10 seconds, with a breath between them.', rig: 0.95, time: 10 },
  { id: 'stick', name: 'Sentry Stick', short: 'STICK', about: 'Leap like a frog for 20 seconds. Stick to any wall or ceiling, look where you want to go, and jump to launch off.', rig: 0.95, time: 20 },
  { id: 'knees', name: 'Teflon Knees', short: 'KNEES', about: 'For 15 seconds your suit scans for the nearest cover and marks it. Slide to be rolled straight there.', rig: 0.8, time: 15 },
  { id: 'magnet', name: 'Magnetic Repulsion', short: 'MAGNET', about: 'Raise a charged fist, then fire to throw one enemy across the map for 75 damage, and more if they hit a wall hard. One try.', rig: 0.75, time: 15 },
  { id: 'kickback', name: 'Kickback Gloves', short: 'KICK', about: 'Every shot shoves you the other way for 12 seconds. Keep firing at the floor to fly: those shots cost no ammo.', rig: 0.85, time: 12 },
  { id: 'snapback', name: 'Snapback Belt', short: 'SNAP', about: 'Drops an anchor. Press again and the cable reels you back to it, as often as you like for 20 seconds.', rig: 0.65, time: 20 },
];
export const gearOf = (id: string) => GEARS.find((g) => g.id === id) ?? GEARS[0];
export const GX = {
  /** height goes up with the square of the speed, so three times as high is 1.73 times as fast */
  boots: { height: 3 },
  stim: { time: 1.15, speed: 14.5, end: 9, steer: 3.4, /** seconds after one ends before the next */ wait: 0.8 },
  stick: { again: 0.22, /** launch speed off a wall, the least of it that goes up, and how fast and high a leap from the ground is */ leap: 17, up: 4.5, run: 11.5, rise: 7.4, /** how near a wall your hands reach */ grab: 0.3, glide: 0.8, /** seconds of walking away from the wall that also let go */ pull: 0.35 },
  knees: { speed: 13, reach: 9, plain: 4.6, wait: 0.3, /** with nobody in sight it hides you from this far ahead */ ahead: 16 },
  magnet: { range: 45, cone: 0.075, speed: 27, time: 2.2, lift: 1.1, damage: 75, /** for hitting something solid after flying at least this far */ wall: 15, far: 3 },
  kickback: { force: 52, most: 15, ground: 0.6, up: 7.5, side: 16, /** above this it only holds you up, so nobody fights from the clouds */ ceiling: 4, /** aim lower than this in the air and it is flight, not fighting */ down: -0.6 },
  snapback: { speed: 30, longest: 1.1, gap: 0.35 },
} as const;

/* Attachments whose work isn't one of the gun's own numbers. The rest are in parts.ts. */
export const PX = {
  /** zoom on top of the gun's normal aim, seconds to get there and back, and the damage in one blow that shakes it loose. A sniper's scope starts wider than usual by the root of `times` and ends tighter by the same */
  lens: { times: 2.2, time: 0.7, back: 0.18, hard: 40 },
  /** seconds without firing or reloading before the first round, and between rounds after that */
  feed: { wait: 1.5, every: 0.45 },
  /** seconds crouched and slower than `still` before the legs lock, and what is left of the kick */
  bipod: { time: 0.35, still: 0.4, kick: 0.45 },
  /** metres before it can go off, and the fuse when there is nothing to measure */
  airburst: { safe: 4, fuse: 1.5 },
} as const;

/** attachments bots know what to do with, and how often they bring one: a first, then a second */
export const BOT_PARTS: Record<'easy' | 'normal', { knows: PartId[]; chance: number[] }> = { easy: { knows: ['dot', 'mag', 'gyro'], chance: [0.2] }, normal: { knows: ['dot', 'silencer', 'barrel', 'choke', 'mag', 'gyro', 'feed', 'laser'], chance: [0.4, 0.4] } };

/* Killstreaks: pick three. What each one does is in streaks.ts. */
export type StreakId = 'signal' | 'stray' | 'care' | 'rats' | 'turncoat' | 'hotwire' | 'gridlock' | 'hellfall' | 'nest' | 'overclock' | 'overwatch' | 'gunner' | 'hound' | 'blackout' | 'takeover' | 'reaper' | 'singularity';
export interface Streak { id: StreakId; name: string; kills: number; about: string; /** you choose the spot first */ place?: boolean; /** you fly, drive or aim it yourself */ pilot?: boolean }
/** cheapest first */
export const STREAKS: Streak[] = [
  { id: 'signal', name: 'Dead Signal', kills: 3, about: 'A hijacked satellite shows every enemy on your side\'s radar for 20 seconds.' },
  { id: 'stray', name: 'Stray', kills: 4, about: 'A stray drone follows you for 30 seconds and shoots whoever it sees. They can shoot it down.' },
  { id: 'care', name: 'Care Drop', kills: 4, place: true, about: 'Marks a spot for a crate with a random killstreak inside. Stand by it to open it. Enemies can steal it.' },
  { id: 'rats', name: 'Rat Pack', kills: 4, about: 'Three wheeled robots hunt down the nearest enemies and blow up.' },
  { id: 'turncoat', name: 'Turncoat', kills: 5, place: true, about: 'An enemy turret that changed sides. Put it down and it guards the spot for 45 seconds.' },
  { id: 'hotwire', name: 'Hotwire', kills: 5, pilot: true, about: 'Drive a stolen delivery robot with a cannon on top for 25 seconds. It blows up at the end.' },
  { id: 'gridlock', name: 'Gridlock', kills: 5, place: true, about: 'A pylon electrifies the ground around it for 16 seconds. Enemies inside are slowed and shocked.' },
  { id: 'hellfall', name: 'Hellfall', kills: 5, pilot: true, about: 'Steer a missile down from the sky. Fire to split it into a cluster.' },
  { id: 'nest', name: 'Crow\'s Nest', kills: 6, pilot: true, about: 'Look through a sniper rifle hung high over the map for 20 seconds. One hit kills.' },
  { id: 'overclock', name: 'Overclock', kills: 6, place: true, about: 'Drops a giant reactor barrel that slowly cooks every enemy near it, even through walls, for 25 seconds.' },
  { id: 'overwatch', name: 'Overwatch', kills: 7, about: 'A pilotless gunship circles the map and fires on enemies. They can shoot it down.' },
  { id: 'gunner', name: 'Door Gunner', kills: 8, pilot: true, about: 'Take over the cannon of a circling gunship for 22 seconds. Its rounds explode.' },
  { id: 'hound', name: 'Hound', kills: 8, about: 'A four-legged robot runs enemies down for 28 seconds. It takes a lot of bullets to stop.' },
  { id: 'blackout', name: 'Blackout', kills: 9, about: 'Kills the enemy\'s displays, radar and machines, and leaves them in the dark for 15 seconds.' },
  { id: 'takeover', name: 'Takeover', kills: 10, about: 'Nano-tech swallows the map for 20 seconds. Spikes burst out of any wall an enemy gets close to.' },
  { id: 'reaper', name: 'Reaper Grid', kills: 12, about: 'Six lasers from orbit chase enemies across the map for 14 seconds. Only a solid floor above stops them.' },
  { id: 'singularity', name: 'Singularity', kills: 20, about: 'The machine opens a black hole over the map. Your side wins.' },
];
export const streakOf = (id: string) => STREAKS.find((s) => s.id === id) ?? STREAKS[0];
export const USUAL: StreakId[] = ['signal', 'hellfall', 'overwatch'];
/** three different ones, cheapest first, whatever came in */
export const threeOf = (v: unknown): StreakId[] => { const got = (Array.isArray(v) ? v : []).filter((x, i, a) => STREAKS.some((s) => s.id === x) && a.indexOf(x) === i).slice(0, 3) as StreakId[]; for (const s of [...USUAL, ...STREAKS.map((q) => q.id)]) if (got.length < 3 && !got.includes(s)) got.push(s); return got.sort((a, b) => STREAKS.findIndex((s) => s.id === a) - STREAKS.findIndex((s) => s.id === b)); };

/** a full loadout, as the match sees it */
export interface Kit { guns: Weapon[]; equipment: EquipId; augments: AugmentId[]; gear: GearId; streaks: StreakId[] }
export const kitOf = (guns: Weapon[] = [AMX27, PISTOL], equipment: EquipId = 'frag', augments: AugmentId[] = [], gear: GearId = 'boots', streaks: readonly unknown[] = USUAL): Kit => ({ guns, equipment, augments, gear, streaks: threeOf(streaks) });
