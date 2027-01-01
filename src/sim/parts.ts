// Attachments. One table, read by the game, the menus, the bots and the gun models. A gun has four places to put one and room for three.
import type { Camo, Category, Weapon } from './weapons';

export type PartId = 'dot' | 'lens' | 'silencer' | 'barrel' | 'choke' | 'mag' | 'gyro' | 'feed' | 'laser' | 'bipod' | 'airburst' | 'dual' | 'holo' | 'brake' | 'quick' | 'grip';
export type Slot = 'sight' | 'muzzle' | 'magazine' | 'tech';
export const SLOTS: [Slot, string][] = [['sight', 'Sight'], ['muzzle', 'Barrel'], ['magazine', 'Magazine'], ['tech', 'Tech']];
export const MOST = 3;
export interface Part { id: PartId; name: string; slot: Slot; /** what it does for you */ about: string; /** what it costs you */ cost: string; /** changes to the gun's own numbers. What can't be a number is done where it happens: look for `has(` */ fit(w: Weapon): Partial<Weapon> }

const kick = (w: Weapon, k: number): Weapon['recoil'] => w.recoil.map(([u, r]) => [u * k, r * k]);
/** Dual wield: how much faster two guns taking turns fire than one of them */
export const PAIR = 1.75;
export const PARTS: Part[] = [
  { id: 'dot', name: 'Red dot', slot: 'sight', about: 'A clear window with one dot. Nothing in the way of your target.', cost: '', fit: (w) => (w.scope ? { scope: false, aimFov: 44, aimTime: w.aimTime * 0.72, aimSpread: 0.001 } : { aimTime: w.aimTime * 0.95 }) },
  { id: 'lens', name: 'Liquid Lens', slot: 'sight', about: 'A soft lens that bends to zoom in the longer you hold your aim.', cost: 'Slower to raise.', fit: (w) => ({ aimTime: w.aimTime * 1.08 }) },
  { id: 'silencer', name: 'Silencer', slot: 'muzzle', about: 'Quiet, hides the flash, and keeps you off the enemy radar when you fire.', cost: 'Loses power sooner.', fit: (w) => ({ silenced: true, range: w.range * 0.82 }) },
  { id: 'barrel', name: 'Extended barrel', slot: 'muzzle', about: 'Hits hard from further away.', cost: 'Slower to raise.', fit: (w) => ({ range: w.range * 1.35, falloff: w.falloff * 0.8, aimTime: w.aimTime * 1.1 }) },
  { id: 'choke', name: 'Choke', slot: 'muzzle', about: 'Pulls the shot into a tighter circle.', cost: 'Easier to miss up close.', fit: (w) => ({ hipSpread: w.hipSpread * 0.72, hipSpreadMax: w.hipSpreadMax * 0.75, aimSpread: w.aimSpread * 0.68, range: w.range * 1.2 }) },
  { id: 'mag', name: 'Extended mag', slot: 'magazine', about: 'About half as many rounds again.', cost: 'Slower to reload.', /* never fewer spares than it takes to fill the gun once */ fit: (w) => ({ magazine: Math.ceil(w.magazine * 1.45), reserve: Math.max(w.reserve, Math.ceil(w.magazine * 1.45)), reload: w.reload * 1.12, reloadEmpty: w.reloadEmpty && w.reloadEmpty * 1.12 }) },
  { id: 'gyro', name: 'Gyro Grip', slot: 'tech', about: 'A spinning weight in the grip fights the kick for you.', cost: 'You walk a little slower.', fit: (w) => ({ recoil: kick(w, 0.7), moveScale: w.moveScale * 0.97 }) },
  { id: 'feed', name: 'Magnetic Feed', slot: 'tech', about: 'Pulls spare rounds back into the gun while you aren’t firing.', cost: 'Slower to reload by hand.', fit: (w) => ({ reload: w.reload * 1.1, reloadEmpty: w.reloadEmpty && w.reloadEmpty * 1.1 }) },
  { id: 'laser', name: 'Laser', slot: 'tech', about: 'Shots from the hip land much closer together.', cost: 'Others can see the beam.', fit: (w) => ({ hipSpread: w.hipSpread * 0.62, hipSpreadMoving: w.hipSpreadMoving * 0.7, hipSpreadMax: w.hipSpreadMax * 0.7 }) },
  { id: 'bipod', name: 'Servo Bipod', slot: 'tech', about: 'Crouch and stay still: the legs lock and the gun barely moves.', cost: 'Does nothing standing up.', fit: () => ({}) },
  { id: 'airburst', name: 'Airburst Fuse', slot: 'tech', about: 'Reads the distance to what you aim at and goes off right there, in the air.', cost: 'No more bouncing.', fit: () => ({}) },
  { id: 'dual', name: 'Dual wield', slot: 'tech', about: 'One in each hand, firing in turns. Twice the rounds, and almost twice as fast.', cost: 'No aiming down sights: aiming only pulls the shots in a little. No sight fits. Each hit is softer and the reload is slower.', fit: (w) => ({ damage: w.damage * 0.78, interval: w.interval / PAIR, magazine: w.magazine * 2, reserve: Math.max(w.reserve, w.magazine * 2), reload: w.reload * 1.6, reloadEmpty: w.reloadEmpty && w.reloadEmpty * 1.6, hipSpread: w.hipSpread * 1.65, hipSpreadMoving: w.hipSpreadMoving * 1.4, hipSpreadMax: w.hipSpreadMax * 1.5, moveScale: w.moveScale * 0.97 }) },
  // newer ones go at the end: attachments are earned in this order, and nobody may lose one they already have
  { id: 'holo', name: 'Holographic sight', slot: 'sight', about: 'A wide window with a ring floating in it, and a touch of zoom.', cost: 'A little slower to raise.', fit: (w) => ({ aimFov: w.aimFov * 0.86, aimTime: w.aimTime * 1.07 }) },
  { id: 'brake', name: 'Muzzle brake', slot: 'muzzle', about: 'Throws the blast out sideways, so the gun climbs less.', cost: 'A bigger flash, and enemies see your shots on the radar from further away.', fit: (w) => ({ recoil: kick(w, 0.76) }) },
  { id: 'quick', name: 'Quick mag', slot: 'magazine', about: 'A short mag with a loop to pull it by. Reloads about a quarter faster.', cost: 'Fewer rounds.', fit: (w) => ({ magazine: Math.max(1, Math.round(w.magazine * 0.76)), reload: w.reload * 0.76, reloadEmpty: w.reloadEmpty && w.reloadEmpty * 0.76 }) },
  { id: 'grip', name: 'Angled grip', slot: 'tech', about: 'Quicker to raise, and quicker to be ready after a sprint.', cost: 'Shots from the hip spread wider.', fit: (w) => ({ aimTime: w.aimTime * 0.84, hipSpread: w.hipSpread * 1.3, hipSpreadMoving: w.hipSpreadMoving * 1.3, hipSpreadMax: w.hipSpreadMax * 1.25 }) },
];
export const partOf = (id: string) => PARTS.find((p) => p.id === id);

/** what each kind of gun takes */
const SETS: Record<Category, PartId[]> = {
  'Assault rifle': ['dot', 'lens', 'silencer', 'barrel', 'mag', 'gyro', 'feed', 'holo', 'brake', 'quick', 'grip'],
  SMG: ['dot', 'silencer', 'barrel', 'mag', 'gyro', 'feed', 'laser', 'dual', 'holo', 'brake', 'quick', 'grip'],
  LMG: ['dot', 'lens', 'barrel', 'mag', 'gyro', 'bipod', 'holo', 'brake', 'quick', 'grip'],
  Shotgun: ['dot', 'silencer', 'choke', 'mag', 'feed', 'laser', 'holo'],
  Sniper: ['dot', 'lens', 'silencer', 'barrel', 'mag', 'feed', 'quick'],
  Launcher: ['dot', 'mag', 'airburst', 'holo'],
  Pistol: ['dot', 'silencer', 'barrel', 'mag', 'laser', 'brake', 'quick'],
};
/** and what single guns can't: guns loaded barrel by barrel have no magazine, and one gun is quiet already */
const NOT: Record<string, PartId[]> = { '769': ['mag', 'silencer', 'feed'], quad: ['mag', 'feed'], ripper: ['silencer', /* nothing it fires shows on the radar */ 'brake'], /* loaded by clip, or by belt */ kar98: ['quick'], mp60: ['quick'], /* it already kills at any distance, so these would cost it nothing or give it nothing */ intermission: ['silencer', 'barrel'], hammer50: ['silencer', 'barrel'], /* so small that a dozen things won't fit, in the order it has always earned the rest */ strgr: ['gyro', 'feed', 'holo'],
  /* the tube is the magazine, and it is where a grip would go */ corkscrew: ['mag', 'quick', 'feed', 'grip'], slowburn: ['quick'], /* fed by hand */ landlord: ['mag', 'feed'], eviction: ['mag', 'airburst'], /* a cylinder leaks at both ends */ lastword: ['silencer', 'mag', 'quick'] };
/** guns light enough to carry two of */
const PAIRS = ['strgr'];
/** what an attachment leaves no room for: with a gun in each hand there is no eye behind a sight */
export const SHUTS: Partial<Record<PartId, Slot>> = { dual: 'sight' };
export const partsFor = (w: Weapon): Part[] => PARTS.filter((p) => SETS[w.category].includes(p.id) && (p.id !== 'dual' || PAIRS.includes(w.id)) && !NOT[w.id]?.includes(p.id));
/** only what fits this gun, one to a place, three at most, always in the same order */
export function cleanParts(w: Weapon, ids: unknown): PartId[] {
  if (!Array.isArray(ids)) return []; const used = new Set<Slot>(), ok: PartId[] = []; for (const p of partsFor(w)) if (ids.includes(p.id) && SHUTS[p.id]) used.add(SHUTS[p.id]!);
  for (const p of partsFor(w)) if (ids.includes(p.id) && !used.has(p.slot) && ok.length < MOST) { used.add(p.slot); ok.push(p.id); }
  return ok;
}
export const has = (w: Weapon, id: PartId) => !!w.parts?.includes(id);

/** a gun's attachments as one number, for online play: one digit for each place on the gun. It takes two bytes (`PACKED` says how many there can be) */
const PLACES = SLOTS.map(([s]) => PARTS.filter((p) => p.slot === s).map((p) => p.id));
export const packParts = (ids: readonly PartId[] = []) => PLACES.reduce((n, all) => n * (all.length + 1) + 1 + all.findIndex((id) => ids.includes(id)), 0);
export const PACKED = PLACES.reduce((n, all) => n * (all.length + 1), 1);
/** nothing here checks that they fit the gun: that is `cleanParts` */
export function unpackParts(v: unknown): PartId[] { const out: PartId[] = []; if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= PACKED) return out; let n = v; for (const all of [...PLACES].reverse()) { const k = n % (all.length + 1); n = Math.floor(n / (all.length + 1)); if (k) out.unshift(all[k - 1]); } return out; }

const built = new Map<string, Weapon>();
/** the same gun, same camo, with these attached. `w` must be bare. The same object comes back every time, so guns can be compared with === */
export function withParts(w: Weapon, ids: readonly PartId[]): Weapon {
  const parts = cleanParts(w, ids); if (!parts.length) return w; const k = `${w.id}|${w.camo satisfies Camo}|${parts.join('+')}`; let g = built.get(k);
  if (!g) { g = { ...w }; for (const id of parts) g = { ...g, ...partOf(id)!.fit(g) }; g.parts = parts; built.set(k, g); } return g;
}
