// The one place weapon numbers live. Client, bots and (later) the server all read this table.
export type Category = 'Assault rifle' | 'SMG' | 'Shotgun' | 'Sniper' | 'Launcher' | 'Pistol';

export interface Weapon {
  id: string;
  name: string;
  category: Category;
  auto: boolean;
  silenced: boolean;
  damage: number;
  headMultiplier: number;
  /** full damage out to this many metres */
  range: number;
  /** share of damage lost per metre past `range` */
  falloff: number;
  minDamage: number;
  magazine: number;
  /** seconds between shots */
  interval: number;
  reload: number;
  aimTime: number;
  aimFov: number;
  moveScale: number;
  /** cone half-angles in radians */
  hipSpread: number;
  hipSpreadMoving: number;
  hipSpreadMax: number;
  aimSpread: number;
  /** [up, right] kick per shot in radians. The same every time, so it can be learned. The last entries repeat. */
  recoil: [number, number][];
  recoilLoop: number;
}

export const AMX27: Weapon = {
  id: 'amx27',
  name: 'AMX 27',
  category: 'Assault rifle',
  auto: true,
  silenced: false,
  damage: 32,
  headMultiplier: 1.4,
  range: 24,
  falloff: 0.025,
  minDamage: 0.6,
  magazine: 30,
  interval: 0.095,
  reload: 2.2,
  aimTime: 0.2,
  aimFov: 52,
  moveScale: 1,
  hipSpread: 0.022,
  hipSpreadMoving: 0.014,
  hipSpreadMax: 0.055,
  aimSpread: 0.0012,
  recoil: [
    [0.0095, 0.0], [0.0085, 0.0012], [0.008, 0.002], [0.0075, 0.0022], [0.007, 0.0016],
    [0.0062, -0.0008], [0.0058, -0.0024], [0.0055, -0.003], [0.0052, -0.0026], [0.005, -0.001],
    [0.0048, 0.0014], [0.0046, 0.0028], [0.0046, 0.003], [0.0046, 0.0018], [0.0046, -0.0006],
    [0.0046, -0.0024], [0.0046, -0.003], [0.0046, -0.002],
  ],
  recoilLoop: 8,
};

export const PISTOL: Weapon = {
  id: 'pistol',
  name: 'Pistol',
  category: 'Pistol',
  auto: false,
  silenced: false,
  damage: 34,
  headMultiplier: 1.5,
  range: 14,
  falloff: 0.035,
  minDamage: 0.5,
  magazine: 12,
  interval: 0.14,
  reload: 1.3,
  aimTime: 0.15,
  aimFov: 60,
  moveScale: 1.08,
  hipSpread: 0.018,
  hipSpreadMoving: 0.01,
  hipSpreadMax: 0.05,
  aimSpread: 0.002,
  recoil: [[0.016, 0.001], [0.016, -0.0015], [0.016, 0.002]],
  recoilLoop: 2,
};

export const WEAPONS: Record<string, Weapon> = { [AMX27.id]: AMX27, [PISTOL.id]: PISTOL };
export const PRIMARIES = [AMX27];
export const SECONDARIES = [PISTOL];
/** seconds to put one gun away and bring the other up */
export const SWAP_TIME = 0.42;

export function damageAt(w: Weapon, distance: number, head: boolean): number {
  const scale = Math.max(w.minDamage, 1 - Math.max(0, distance - w.range) * w.falloff);
  return w.damage * scale * (head ? w.headMultiplier : 1);
}

export function recoilAt(w: Weapon, shot: number): [number, number] {
  const n = w.recoil.length;
  return w.recoil[shot < n ? shot : n - w.recoilLoop + ((shot - n) % w.recoilLoop)];
}
