// Attachments. One table, read by the game, the menus, the bots and the gun models. A gun has four places to put one and room for three.
import type { Camo, Category, Weapon } from './weapons';

export type PartId = 'dot' | 'lens' | 'silencer' | 'barrel' | 'choke' | 'mag' | 'gyro' | 'feed' | 'laser' | 'bipod' | 'airburst';
export type Slot = 'sight' | 'muzzle' | 'magazine' | 'tech';
export const SLOTS: [Slot, string][] = [['sight', 'Sight'], ['muzzle', 'Barrel'], ['magazine', 'Magazine'], ['tech', 'Tech']];
export const MOST = 3;
export interface Part { id: PartId; name: string; slot: Slot; /** what it does for you */ about: string; /** what it costs you */ cost: string; /** changes to the gun's own numbers. What can't be a number is done where it happens: look for `has(` */ fit(w: Weapon): Partial<Weapon> }

const kick = (w: Weapon, k: number): Weapon['recoil'] => w.recoil.map(([u, r]) => [u * k, r * k]);
export const PARTS: Part[] = [
  { id: 'dot', name: 'Red dot', slot: 'sight', about: 'A clear window with one dot. Nothing in the way of your target.', cost: '', fit: (w) => (w.scope ? { scope: false, aimFov: 44, aimTime: w.aimTime * 0.72, aimSpread: 0.001 } : { aimTime: w.aimTime * 0.95 }) },
  { id: 'lens', name: 'Liquid Lens', slot: 'sight', about: 'A soft lens that bends to zoom in the longer you hold your aim.', cost: 'Slower to raise.', fit: (w) => ({ aimTime: w.aimTime * 1.08 }) },
  { id: 'silencer', name: 'Silencer', slot: 'muzzle', about: 'Quiet, hides the flash, and keeps you off the enemy radar when you fire.', cost: 'Loses power sooner.', fit: (w) => ({ silenced: true, range: w.range * 0.82 }) },
  { id: 'barrel', name: 'Extended barrel', slot: 'muzzle', about: 'Hits hard from further away.', cost: 'Slower to raise.', fit: (w) => ({ range: w.range * 1.35, falloff: w.falloff * 0.8, aimTime: w.aimTime * 1.1 }) },
  { id: 'choke', name: 'Choke', slot: 'muzzle', about: 'Pulls the shot into a tighter circle.', cost: 'Easier to miss up close.', fit: (w) => ({ hipSpread: w.hipSpread * 0.72, hipSpreadMax: w.hipSpreadMax * 0.75, aimSpread: w.aimSpread * 0.68, range: w.range * 1.2 }) },
  { id: 'mag', name: 'Extended mag', slot: 'magazine', about: 'About half as many rounds again.', cost: 'Slower to reload.', fit: (w) => ({ magazine: Math.ceil(w.magazine * 1.45), reload: w.reload * 1.12, reloadEmpty: w.reloadEmpty && w.reloadEmpty * 1.12 }) },
  { id: 'gyro', name: 'Gyro Grip', slot: 'tech', about: 'A spinning weight in the grip fights the kick for you.', cost: 'You walk a little slower.', fit: (w) => ({ recoil: kick(w, 0.7), moveScale: w.moveScale * 0.97 }) },
  { id: 'feed', name: 'Magnetic Feed', slot: 'tech', about: 'Pulls spare rounds back into the gun while you aren’t firing.', cost: 'Slower to reload by hand.', fit: (w) => ({ reload: w.reload * 1.1, reloadEmpty: w.reloadEmpty && w.reloadEmpty * 1.1 }) },
  { id: 'laser', name: 'Laser', slot: 'tech', about: 'Shots from the hip land much closer together.', cost: 'Others can see the beam.', fit: (w) => ({ hipSpread: w.hipSpread * 0.62, hipSpreadMoving: w.hipSpreadMoving * 0.7, hipSpreadMax: w.hipSpreadMax * 0.7 }) },
  { id: 'bipod', name: 'Servo Bipod', slot: 'tech', about: 'Crouch and stay still: the legs lock and the gun barely moves.', cost: 'Does nothing standing up.', fit: () => ({}) },
  { id: 'airburst', name: 'Airburst Fuse', slot: 'tech', about: 'Reads the distance to what you aim at and goes off right there, in the air.', cost: 'No more bouncing.', fit: () => ({}) },
];
export const partOf = (id: string) => PARTS.find((p) => p.id === id);

/** what each kind of gun takes */
const SETS: Record<Category, PartId[]> = {
  'Assault rifle': ['dot', 'lens', 'silencer', 'barrel', 'mag', 'gyro', 'feed'],
  SMG: ['dot', 'silencer', 'barrel', 'mag', 'gyro', 'feed', 'laser'],
  LMG: ['dot', 'lens', 'barrel', 'mag', 'gyro', 'bipod'],
  Shotgun: ['dot', 'silencer', 'choke', 'mag', 'feed', 'laser'],
  Sniper: ['dot', 'lens', 'silencer', 'barrel', 'mag', 'feed'],
  Launcher: ['dot', 'mag', 'airburst'],
  Pistol: ['dot', 'silencer', 'barrel', 'mag', 'laser'],
};
/** and what single guns can't: two barrels have no magazine to extend, and one gun is quiet already */
const NOT: Record<string, PartId[]> = { '769': ['mag', 'silencer', 'feed'], ripper: ['silencer'] };
export const partsFor = (w: Weapon): Part[] => PARTS.filter((p) => SETS[w.category].includes(p.id) && !NOT[w.id]?.includes(p.id));
/** only what fits this gun, one to a place, three at most, always in the same order */
export function cleanParts(w: Weapon, ids: unknown): PartId[] {
  if (!Array.isArray(ids)) return []; const used = new Set<Slot>(), ok: PartId[] = [];
  for (const p of partsFor(w)) if (ids.includes(p.id) && !used.has(p.slot) && ok.length < MOST) { used.add(p.slot); ok.push(p.id); }
  return ok;
}
export const has = (w: Weapon, id: PartId) => !!w.parts?.includes(id);

const built = new Map<string, Weapon>();
/** the same gun, same camo, with these attached. `w` must be bare. The same object comes back every time, so guns can be compared with === */
export function withParts(w: Weapon, ids: readonly PartId[]): Weapon {
  const parts = cleanParts(w, ids); if (!parts.length) return w; const k = `${w.id}|${w.camo satisfies Camo}|${parts.join('+')}`; let g = built.get(k);
  if (!g) { g = { ...w }; for (const id of parts) g = { ...g, ...partOf(id)!.fit(g) }; g.parts = parts; built.set(k, g); } return g;
}
