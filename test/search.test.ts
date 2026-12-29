import { afterEach, expect, it } from 'vitest';
import { shut, world } from './rooms_help';
afterEach(shut);
it('a search takes the time it is given, takes no place until then, and can be called off', async () => {
  const w = await world({ public: true, seed: 5 }), a = w.person('Matt'), b = w.person('Danny');
  w.as(a, () => a.room.find('any', w.me('Matt'), 9000)); await w.run(7000); expect([a.room.finding, a.room.status, a.room.code]).toEqual([true, 'joining', '']); await w.run(7000); expect(a.room.finding).toBe(false); expect(a.room.code).not.toBe('');
  w.as(b, () => b.room.find('any', w.me('Danny'), 9000)); await w.run(4000); w.as(b, () => b.room.leave()); await w.run(12000); expect([b.room.status, b.room.finding, b.room.code]).toEqual(['off', false, '']);
  // the slowest search there is still finds a match at the end
  const c = w.person('Priya'); w.as(c, () => c.room.find('tdm', w.me('Priya'), 35000)); await w.run(30000); expect([c.room.finding, c.room.status]).toEqual([true, 'joining']); await w.run(12000); expect(c.room.finding).toBe(false); expect(c.room.code).not.toBe(''); expect(c.room.status).not.toBe('off');
}, 30000);
