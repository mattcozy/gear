// Everything you bring besides guns: equipment and Augments. One table each, read by the game, the menus and the bots.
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

/** a full loadout, as the match sees it */
export interface Kit { guns: Weapon[]; equipment: EquipId; augments: AugmentId[]; gear: GearId }
export const kitOf = (guns: Weapon[] = [AMX27, PISTOL], equipment: EquipId = 'frag', augments: AugmentId[] = [], gear: GearId = 'boots'): Kit => ({ guns, equipment, augments, gear });
