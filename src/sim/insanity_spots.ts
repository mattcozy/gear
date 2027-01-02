// Where Insanity leaves things on each map, in the order you run past them, so the best route is a lap. Found with tools/feel/spots.ts; a test walks to every one.
export type SpotKind = 'gun' | 'ammo' | 'kit' | 'gear' | 'power';
export interface PickSpot { x: number; y: number; z: number; kind: SpotKind }
const ROUND: SpotKind[] = ['gun', 'ammo', 'gun', 'kit', 'power', 'gun', 'ammo', 'gun', 'gear', 'ammo', 'gun', 'power', 'kit', 'gun', 'ammo', 'power'];
const lap = (all: number[][]): PickSpot[] => all.map(([x, y, z], i) => ({ x, y, z, kind: ROUND[i] }));
export const PICKS: Record<string, PickSpot[]> = {
  mayday: lap([[-20.5, 0, -2], [-34.5, 0, -26.5], [-21, 0, -18], [-5.5, 0, -21.5], [7, 3.2, -20.5], [18.5, 0, -26.5], [31.5, 2.28, -16.5], [1, 4.67, -0.5], [14, 0, -5], [34.5, 0, -4], [22, 0, 10], [34.5, 0, 24], [7.5, 0, 18.5], [-8, 3.2, 15.5], [-20.5, 0, 26.5], [-34.5, 0, 13]]),
};
/** the maps it is played on. Another one needs its own list above, and nothing else */
export const INSANE_MAPS = ['mayday'] as const;
