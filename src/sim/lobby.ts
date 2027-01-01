// The room before and between matches: who is in it and which side they are on. The host picks everything else. No screens in here.
import { FFA, GUN_LADDER, LOCKOUT, TDM, UPGRADE_RULES, solo, type Rules } from './match';

export interface Member { id: number; name: string; bot: boolean; team: number; score: number; kills: number; deaths: number }
export type Mode = 'tdm' | 'ffa' | 'lockout' | 'ladder' | 'upgrade';
/** what the host has chosen. `mates` and `foes` count bots in Team Deathmatch and Lockout, `rivals` in Free-for-all, Gun Ladder and Upgrade. */
export interface Setup { map: string; mode: Mode; mates: number; foes: number; rivals: number; skill: 'easy' | 'normal'; limit: Record<Mode, number>; minutes: number }

export const LOBBY = { seats: 8 } as const;
/** kills to win, or rounds in Lockout: what the lobby offers */
export const LIMITS: Record<Mode, number[]> = { tdm: [50, 75, 100, 150], ffa: [30, 45, 60, 75], lockout: [4, 6, 8], ladder: [GUN_LADDER.limit], upgrade: [UPGRADE_RULES.limit] };
/** what each offer was before they all went up, so a saved lobby moves up with them */
export const WERE: Record<Mode, number[]> = { tdm: [25, 50, 75, 100], ffa: [10, 15, 25, 40], lockout: [4, 6, 8], ladder: [GUN_LADDER.limit], upgrade: [UPGRADE_RULES.limit] };
export const SETUP: Setup = { map: 'dockyard', mode: 'tdm', mates: 3, foes: 4, rivals: 7, skill: 'normal', limit: { tdm: 75, ffa: 45, lockout: 6, ladder: GUN_LADDER.limit, upgrade: UPGRADE_RULES.limit }, minutes: 10 };
export const MODE_NAMES: Record<Mode, string> = { tdm: 'Team Deathmatch', ffa: 'Free-for-all', lockout: 'Lockout', ladder: 'Gun Ladder', upgrade: 'Upgrade' };
/** the match these choices ask for. Lockout and Gun Ladder keep their own clocks. Upgrade needs a seed for its loadouts: whoever starts the match picks it */
export const rulesFor = (s: Setup, seed = 1): Rules => (s.mode === 'ladder' ? { ...GUN_LADDER } : { ...(s.mode === 'ffa' ? FFA : s.mode === 'lockout' ? LOCKOUT : s.mode === 'upgrade' ? { ...UPGRADE_RULES, seed: seed >>> 0 } : TDM), limit: s.mode === 'upgrade' ? UPGRADE_RULES.limit : s.limit[s.mode], seconds: s.minutes && s.mode !== 'lockout' ? s.minutes * 60 : Infinity });
export const BOT_NAMES = ['Marlowe', 'Okafor', 'Reyes', 'Lindqvist', 'Tanaka', 'Brandt', 'Achebe', 'Kowalski', 'Moreau', 'Haddad', 'Varga'];

export class Lobby {
  members: Member[] = [];
  constructor(host: string) { this.members.push({ id: 0, name: host, bot: false, team: 0, score: 0, kills: 0, deaths: 0 }); }
  /** your own seat. Not 0 when you joined someone else's lobby */
  mine = 0;
  get me() { return this.members.find((m) => !m.bot && m.id === this.mine) ?? this.members[0]; }

  /** fill the seats the way the host asked. Bots keep their names and scores when they stay. */
  arrange(s: Setup) {
    const teams = solo(s.mode) ? Array.from({ length: s.rivals }, (_, i) => i + 1) : [...Array<number>(s.mates).fill(0), ...Array<number>(s.foes).fill(1)], bots = this.members.filter((m) => m.bot).slice(0, teams.length);
    while (bots.length < teams.length) { const used = new Set([this.me.name, ...bots.map((m) => m.name)]); bots.push({ id: Math.max(0, ...bots.map((m) => m.id)) + 1, name: BOT_NAMES.find((x) => !used.has(x)) ?? 'Recruit', bot: true, team: 0, score: 0, kills: 0, deaths: 0 }); }
    this.me.team = 0; bots.forEach((b, i) => { b.team = teams[i]; }); this.members = [this.me, ...bots];
  }
  sorted() { return [...this.members].sort((a, b) => b.score - a.score); }
}
