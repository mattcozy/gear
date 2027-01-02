// Where Insanity leaves things on each map, in the order you run past them, so the best route is a lap. Found with tools/feel/spots.ts; a test walks to every one.
export type SpotKind = 'gun' | 'ammo' | 'kit' | 'gear' | 'power';
export interface PickSpot { x: number; y: number; z: number; kind: SpotKind }
const at = ([x, y, z, kind]: (number | string)[]): PickSpot => ({ x: +x, y: +y, z: +z, kind: kind as SpotKind });
export const PICKS: Record<string, PickSpot[]> = {
  mayday: [[-20.5, 0, -2, 'gun'], [-36, 0, -6, 'gun'], [-28, 0, -13, 'power'], [-34.5, 0, -26.5, 'ammo'], [-21, 0, -18, 'gun'], [-4, 0.35, -8, 'ammo'], [-5.5, 0, -21.5, 'kit'], [7, 3.2, -20.5, 'power'], [11, 0, -16.5, 'ammo'], [18.5, 0, -26.5, 'gun'], [10.5, 4.62, -10, 'ammo'], [23.5, 0, -14, 'gun'], [31.5, 2.28, -16.5, 'ammo'], [1, 4.67, -0.5, 'gun'], [14, 0, -5, 'kit'], [34.5, 0, -4, 'ammo'], [36, 0, 11.5, 'gun'], [22, 0, 10, 'gun'], [34.5, 0, 24, 'power'], [15, 3.2, 13.5, 'ammo'], [19.5, 0, 28, 'gun'], [7.5, 0, 18.5, 'kit'], [-5, 0, 28, 'gun'], [-2.5, 0, 5.5, 'gun'], [-8, 3.2, 15.5, 'gun'], [-20.5, 0, 26.5, 'ammo'], [-36, 0, 28, 'gun'], [-16, 0, 12, 'ammo'], [-34.5, 0, 13, 'power']].map(at),
};
/** the maps it is played on. Another one needs its own list above, and nothing else */
export const INSANE_MAPS = ['mayday'] as const;
