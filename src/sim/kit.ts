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

/** a full loadout, as the match sees it */
export interface Kit { guns: Weapon[]; equipment: EquipId; augments: AugmentId[] }
export const kitOf = (guns: Weapon[] = [AMX27, PISTOL], equipment: EquipId = 'frag', augments: AugmentId[] = []): Kit => ({ guns, equipment, augments });
