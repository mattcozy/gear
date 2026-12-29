import type { Match } from '../sim/match';
import { has, type Player } from '../sim/player';

export const canRemember = (m: Match, p: Player) => has(p, 'memory') && p.alive && !p.steer && m.phase !== 'over' && !m.strikes.dark(p.team);

// Only positions already drawn on the wearer’s radar enter memory, including rim and decoy pings.
interface Contact { x: number; z: number; t: number }
export const BLIP_TIME = 1.6;
export class RadarMemory {
  readonly contacts = new Map<number, Contact>();
  seen(id: number, x: number, z: number, t: number) { this.contacts.set(id, { x, z, t }); }
  draw(now: number, show: (contact: Contact, alpha: number) => void) {
    for (const [id, b] of this.contacts) {
      const age = now - b.t - BLIP_TIME;
      if (now >= b.t + BLIP_TIME + 4) this.contacts.delete(id);
      else if (age >= -1e-9) show(b, 0.75 * (1 - age / 4));
    }
  }
}
