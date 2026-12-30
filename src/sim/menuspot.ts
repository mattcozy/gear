// Where your operator stands in a map on the menu, when a GEAR Cases background is on: on a spawn, facing the way with room for the camera in front and the most of the map behind.
import type { GameMap } from './maps';
import { Space } from './solid';

export const MENU_SPOT = { /** metres the camera needs in front of you */ room: 6.5, behind: 40 } as const;
export function menuSpot(M: GameMap) {
  const S = new Space(M.solids, M.ground), far = (e: { x: number; y: number; z: number }, a: number, most: number) => Math.min(S.ray(e, { x: Math.sin(a), y: 0, z: Math.cos(a) }, most).t, most);
  let best = { x: 0, y: 0, z: 0, yaw: 0, front: 0, back: 0 }, top = -Infinity;
  for (const s of M.spawns) for (let k = 0; k < 24; k++) {
    const yaw = (k / 24) * Math.PI * 2, y = S.floor(s.x, s.y + 0.5, s.z), e = { x: s.x, y: y + 1.2, z: s.z }, front = far(e, yaw, 12), back = far(e, yaw + Math.PI, MENU_SPOT.behind), wide = Math.min(far(e, yaw + Math.PI - 0.45, 30), far(e, yaw + Math.PI + 0.45, 30));
    const v = (front >= MENU_SPOT.room ? 100 : front * 10) + back + wide * 0.6; if (v > top) { top = v; best = { x: s.x, y, z: s.z, yaw, front, back }; }
  }
  return best;
}
