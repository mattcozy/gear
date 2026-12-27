// When the rules run and what is drawn between two runs of them. Shared by the game and the tools that measure how it feels.
import { TICK } from '../sim/tuning';
import type { NetClient } from './client';
/** a screen's clock: time in, ticks out */
export class Pace { acc = 0; add(dt: number) { this.acc = Math.min(this.acc + Math.min(0.05, dt), 0.12); } due() { if (this.acc < TICK) return false; this.acc -= TICK; return true; } get behind() { return this.acc / TICK; } get f() { return this.acc / TICK; } }
/** the host's clock */
export class HostClock { private last = -1; private owed = 0; readonly waits = false; run(now: number, tick: () => void) { if (this.last < 0) this.last = now; this.owed = Math.min(this.owed + now - this.last, 250); this.last = now; for (; this.owed >= TICK * 1000; this.owed -= TICK * 1000) tick(); } }
/** where your own eyes are between two ticks */
export class Drawn { private p = { x: 0, y: 0, z: 0 }; constructor(private c: NetClient) {} remember() { const { x, y, z } = this.c.me; this.p = { x, y, z }; } at(f: number) { const { me, slip } = this.c, p = this.p; return { x: p.x + (me.x - p.x) * f + slip.x, y: p.y + (me.y - p.y) * f + slip.y, z: p.z + (me.z - p.z) * f + slip.z }; } }
