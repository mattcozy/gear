import { describe, expect, it } from 'vitest';
import { MAPS } from '../src/sim/maps';
import { MENU_SPOT, menuSpot } from '../src/sim/menuspot';

describe('standing in a map on the menu', () => {
  for (const M of MAPS) it(`${M.name}: room for the camera in front, and map to see behind`, () => { const s = menuSpot(M); expect(s.front).toBeGreaterThanOrEqual(MENU_SPOT.room); expect(s.back).toBeGreaterThan(8); });
});
