// The room before and between matches: who is in it, which side they are on, the countdown, and the map vote. No screens in here.
export interface Member { id: number; name: string; bot: boolean; team: number; score: number; kills: number; deaths: number }
export interface MapInfo { id: string; name: string }

export const LOBBY = { seats: 8, countdown: 20 } as const;
const BOT_NAMES = ['Marlowe', 'Okafor', 'Reyes', 'Lindqvist', 'Tanaka', 'Brandt', 'Achebe', 'Kowalski', 'Moreau', 'Haddad', 'Varga'];

export class Lobby {
  members: Member[] = [];
  /** the maps up for a vote: two of them once there are enough maps */
  choices: string[] = [];
  private votes = new Map<number, number>();
  /** seconds until the next match, or null while waiting for the host */
  countdown: number | null = null;
  held = false;

  constructor(host: string, readonly maps: MapInfo[], private random: () => number = Math.random) { this.members.push({ id: 0, name: host, bot: false, team: 0, score: 0, kills: 0, deaths: 0 }); this.offer(); }
  get me() { return this.members[0]; }

  setBots(n: number) {
    n = Math.max(0, Math.min(LOBBY.seats - 1, n)); const bots = this.members.filter((m) => m.bot);
    while (bots.length > n) { const b = bots.pop()!; this.members.splice(this.members.indexOf(b), 1); this.votes.delete(b.id); }
    while (bots.length < n) { const used = new Set(this.members.map((m) => m.name)), name = BOT_NAMES.find((x) => !used.has(x)) ?? 'Recruit'; const b: Member = { id: Math.max(...this.members.map((m) => m.id)) + 1, name, bot: true, team: this.smaller(), score: 0, kills: 0, deaths: 0 }; bots.push(b); this.members.push(b); }
    this.even();
  }
  private count(t: number) { return this.members.filter((m) => m.team === t).length; }
  private smaller() { return this.count(0) <= this.count(1) ? 0 : 1; }
  private even() { for (let k = 0; Math.abs(this.count(0) - this.count(1)) > 1 && k < 12; k++) { const big = this.count(0) > this.count(1) ? 0 : 1, m = [...this.members].reverse().find((q) => q.team === big && q.bot); if (!m) break; m.team = 1 - big; } }
  shuffle() { const order = this.members.map((m) => ({ m, k: this.random() })).sort((a, b) => a.k - b.k), flip = this.random() < 0.5 ? 1 : 0; order.forEach(({ m }, i) => { m.team = (i + flip) % 2; }); }

  /** put maps up for a vote. The one just played sits out if there are others. */
  private offer(last?: string) {
    const pool = this.maps.map((m) => m.id).filter((id) => id !== last || this.maps.length === 1); this.choices = []; this.votes.clear();
    while (this.choices.length < 2 && pool.length) this.choices.push(pool.splice(Math.floor(this.random() * pool.length), 1)[0]);
  }
  vote(id: number, choice: number) { if (choice >= 0 && choice < this.choices.length) this.votes.set(id, choice); }
  tally() { return this.choices.map((_, i) => [...this.votes.values()].filter((v) => v === i).length); }
  choiceOf(id: number) { return this.votes.get(id) ?? -1; }
  pickMap(): string { const t = this.tally(), top = Math.max(...t), tied = this.choices.filter((_, i) => t[i] === top); return tied[Math.floor(this.random() * tied.length)]; }

  /** a match just ended: same people, new sides, start counting */
  intermission(lastMap: string) { this.shuffle(); this.offer(lastMap); this.countdown = LOBBY.countdown; this.held = false; }
  /** returns true on the tick the next match should begin */
  tick(dt: number): boolean {
    if (this.countdown === null || this.held) return false;
    // bots vote at their own pace
    for (const m of this.members) if (m.bot && this.choices.length > 1 && !this.votes.has(m.id) && this.random() < dt * 0.25) this.vote(m.id, this.random() < 0.5 ? 0 : 1);
    this.countdown -= dt; if (this.countdown > 0) return false; this.countdown = null; return true;
  }
  sorted() { return [...this.members].sort((a, b) => b.score - a.score); }
}
