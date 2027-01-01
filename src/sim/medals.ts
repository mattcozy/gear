// Points and medals: what a kill is worth, and what each player did in this match.
import { KNIFE } from './weapons';

export type MedalId = 'high' | 'far' | 'close' | 'deliver' | 'even' | 'ingear' | 'unplug' | 'thread' | 'two' | 'room' | /** Lockout */ 'encrypt' | 'decrypt' | 'last' | /** Gun Ladder */ 'ladder' | /** one bullet */ 'through' | 'collateral';
export interface Medal { id: MedalId; name: string; about: string; points: number }
export const KILL_POINTS = 100;
/** rarest last */
export const MEDALS: Medal[] = [
  { id: 'high', name: 'High Mark', about: 'Kill with a headshot', points: 25 },
  { id: 'far', name: 'Far Reach', about: 'Kill from 30 metres or more', points: 25 },
  { id: 'close', name: 'Close Work', about: 'Kill with a knife, held or thrown', points: 25 },
  { id: 'deliver', name: 'Delivered', about: 'Kill with an explosive or a trap', points: 25 },
  { id: 'even', name: 'Evened Up', about: 'Kill the one who last killed you', points: 25 },
  { id: 'ingear', name: 'In Gear', about: 'Kill while your GEAR is running', points: 50 },
  { id: 'unplug', name: 'Unplugged', about: 'Kill someone using their GEAR', points: 50 },
  { id: 'thread', name: 'Last Thread', about: 'Kill with under 20 health left', points: 50 },
  { id: 'two', name: 'Two Down', about: 'Two kills within 4 seconds', points: 50 },
  { id: 'room', name: 'Clear the Room', about: 'Three kills within 6 seconds', points: 100 },
  { id: 'encrypt', name: 'Key Turned', about: 'Encrypt a server in Lockout', points: 100 },
  { id: 'decrypt', name: 'Cracked It', about: 'Decrypt a server in Lockout', points: 100 },
  { id: 'last', name: 'Last One Out', about: 'Win a round of Lockout as the last one alive', points: 100 },
  { id: 'ladder', name: 'Knife’s Edge', about: 'Win a match of Gun Ladder', points: 100 },
  // these two are newer than the rest. Saves and packets count from the start of this list, so new ones go last
  { id: 'through', name: 'Through the Wall', about: 'Kill with a bullet that came through something solid', points: 50 },
  { id: 'collateral', name: 'Collateral', about: 'Kill two or more with one bullet', points: 100 },
];
export const medalOf = (id: MedalId) => MEDALS.find((m) => m.id === id)!;
export const MX = { far: 30, thread: 20, two: 4, room: 6 } as const;

const KNIVES = ['Knife', 'Throwing knife'], TRAPS = ['Frag', 'Digi-Charge', 'Thermite', 'Landmine', 'Broken glass', 'Virtual Bucker', 'RSW PILA', 'Hellfall', 'Overwatch'];

/** one player's match so far */
export interface Tally { points: number; medals: Partial<Record<MedalId, number>>; /** who killed them last, until they get even. -1 for nobody */ killedBy: number; /** recent kills, and whether each has already counted towards Two Down */ recent: { t: number; paired: boolean }[]; /** which minutes of the match they hurt an enemy in, counting from 0 */ minutes: Set<number> }
export const newTally = (): Tally => ({ points: 0, medals: {}, killedBy: -1, recent: [], minutes: new Set() });

/** everything about a kill that a medal can ask about, read before death clears it */
export interface KillFacts { victim: number; time: number; head: boolean; weapon: string; /** between the two players */ distance: number; /** the killer: health left (0 if already dead) and whether their GEAR is running */ health: number; geared: boolean; victimGeared: boolean; /** the bullet came through something solid */ through?: boolean; /** the second kill with the same bullet */ two?: boolean }

/** the medals this kill earns, rarest first. Also adds the points and remembers what the next kill needs. */
export function award(t: Tally, k: KillFacts, /** what this mode multiplies it by */ times = 1): { points: number; medals: MedalId[] } {
  const got = new Set<MedalId>(), trap = TRAPS.includes(k.weapon);
  if (k.head) got.add('high'); if (k.distance >= MX.far && !trap) got.add('far'); if (KNIVES.includes(k.weapon)) got.add('close'); if (trap) got.add('deliver');
  if (t.killedBy === k.victim) { got.add('even'); t.killedBy = -1; }
  if (k.geared) got.add('ingear'); if (k.victimGeared) got.add('unplug'); if (k.health > 0 && k.health < MX.thread) got.add('thread'); if (k.through) got.add('through'); if (k.two) got.add('collateral');
  // a kill counts towards one pair only, and three in a row pay as three, not as another pair
  t.recent = t.recent.filter((r) => k.time - r.t <= MX.room + 1e-6); const last = t.recent[t.recent.length - 1], now = { t: k.time, paired: false }; t.recent.push(now);
  if (t.recent.length >= 3) { got.add('room'); t.recent = []; } else if (last && !last.paired && k.time - last.t <= MX.two + 1e-6) { got.add('two'); last.paired = now.paired = true; }
  const medals = MEDALS.filter((m) => got.has(m.id)).reverse(), points = medals.reduce((s, m) => s + m.points, KILL_POINTS) * times; t.points += points; for (const m of medals) t.medals[m.id] = (t.medals[m.id] ?? 0) + 1;
  return { points, medals: medals.map((m) => m.id) };
}

/** a medal for something other than a kill. Returns what it paid */
export function honour(t: Tally, id: MedalId, times = 1): number { const m = medalOf(id); t.points += m.points * times; t.medals[id] = (t.medals[id] ?? 0) + 1; return m.points * times; }

/** what levels need to know about one player's finished match */
export interface MatchSheet { /** how long the match ran */ seconds: number; points: number; kills: number; medals: Partial<Record<MedalId, number>>; /** one entry a minute, true where they hurt an enemy */ minutes: boolean[]; won: boolean; draw: boolean }
/** how close an enemy must be for a phone to offer the knife: a little more than its lunge, so the thumb has time */
export const KNIFE_OFFER = KNIFE.lunge + 0.5;
