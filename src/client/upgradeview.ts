// Everything Upgrade puts on this screen: how long until the next loadout, the count down to it, and what everyone was just handed.
import { equipOf, gearOf } from '../sim/kit';
import { UPGRADE } from '../sim/tuning';
import type { UpgradeEvent } from '../sim/upgrade';
import type { Match } from '../sim/match';
import type { Player } from '../sim/player';
import type { Hud } from './hud';
import { sound } from './audio';

export class UpgradeView {
  private pill = document.createElement('div'); private shown = '';
  /** seconds until the next loadout as this screen last heard it, or -1 before it has heard */
  private left = -1; private warn = 0;
  constructor(private hud: Hud) { this.pill.className = 'abs upn'; this.pill.setAttribute('role', 'timer'); hud.root.append(this.pill); }
  begin(m: Match) { this.shown = ''; this.warn = 0; /* on someone else's device this screen can't tell how far in the match is until the next swap */ this.left = m.upgrade && !m.echo && m.phase !== 'over' ? m.upgrade.left : -1; this.hud.root.classList.toggle('upgrade', !!m.upgrade); }
  end() { this.hud.root.classList.remove('upgrade', 'bladed'); this.warn = 0; }
  event(e: UpgradeEvent, m: Match) {
    if (e.what === 'go') this.left = UPGRADE.every;
    else if (e.what === 'warn') { this.warn = UPGRADE.warn; this.left = UPGRADE.warn; }
    else { this.warn = 0; this.left = UPGRADE.every; this.hud.count(0); sound.go(); const r = m.upgrade?.roll(e.stage); if (r) this.hud.title(r.gun.name, `${gearOf(r.gear).name} · ${equipOf(r.equipment).name}`); }
  }
  update(m: Match, me: Player, dt: number) {
    if (!m.upgrade) return; /* the knife came up: no ammo to show */ this.hud.root.classList.toggle('bladed', me.weapon.id === 'blade'); const live = m.phase === 'live'; if (live && this.left > 0) this.left = Math.max(0, this.left - dt);
    if (this.warn > 0) { this.warn = Math.max(0, this.warn - dt); this.hud.count(this.warn > 0 ? Math.ceil(this.warn) : 0); }
    const c = live && this.left >= 0 ? Math.ceil(this.left) : -1, s = String(c); if (s === this.shown) return; this.shown = s;
    this.pill.textContent = c < 0 ? '' : `Next upgrade ${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; this.pill.classList.toggle('soon', c >= 0 && c <= UPGRADE.warn);
  }
}
