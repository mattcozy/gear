import { expect, it } from 'vitest';
import { Log, owner } from '../src/server/log';
it('keeps who was on: only changes, across midnight, and nobody without the key', async () => {
  const kept = new Map<string, unknown>(); let writes = 0; const store = { get: async (k: string) => kept.get(k) as never, put: async (k: string, v: unknown) => { writes++; kept.set(k, structuredClone(v)); } }, l = new Log(store), day = Math.floor(Date.now() / 864e5) * 864e5;
  await l.note(1, 0, day - 60000); await l.note(1, 0, day - 30000); await l.note(3, 2, day - 20000); await l.note(3, 2, day + 5000); await l.note(4, 2, day + 6000); await l.note(0, 0, day + 90000); expect(writes).toBe(5);
  const want = [[day / 1000 - 60, 1, 0], [day / 1000 - 20, 3, 2], [day / 1000, 4, 2], [day / 1000 + 90, 0, 0]]; expect(await l.read(2, day + 1e5)).toEqual(want); expect(await new Log(store).read(2, day + 1e5)).toEqual(want); expect(await owner('')).toBe(false); expect(await owner('guess')).toBe(false);
});
