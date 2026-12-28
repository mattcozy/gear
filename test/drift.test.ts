import { expect, it } from 'vitest';
import { Rest } from '../src/client/look';
const wobble = (i: number) => Math.sin(i * 1.7) * 0.004;
it('a worn stick stops turning you, and still turns when you push it', () => {
  const r = new Rest(); let out: [number, number] = [0, 0]; for (let i = 0; i < 120; i++) out = r.read(-0.2 + wobble(i), 0.05, 1 / 60); expect(Math.hypot(...out)).toBeLessThan(0.02);
  expect(r.read(-1, 0, 1 / 60)[0]).toBeLessThan(-0.7); expect(r.read(1, 0, 1 / 60)[0]).toBeGreaterThan(1);
  for (let i = 0; i < 200; i++) out = r.read(0.7, 0, 1 / 60); expect(out[0]).toBeGreaterThan(0.6); // holding a real turn is never taken for rest
});
it('a good stick is left alone', () => { const r = new Rest(); for (let i = 0; i < 200; i++) r.read(0, 0, 1 / 60); expect(r.read(0.3, 0, 1 / 60)).toEqual([0.3, 0]); });
