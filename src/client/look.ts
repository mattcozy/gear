// How thumbs turn into walking and looking. Numbers and curves only, no browser, so they can be tested.
export const FEEL = {
  /** controller, right stick: how far it moves before anything happens, and how far counts as all the way */
  dead: 0.08, full: 0.95,
  /** how much of the answer is a straight line. The rest is a cube: fine near the middle, quick at the edge */
  line: 0.3,
  /** radians a second at full push, across and up. Held right over for `rush` seconds it eases up to `faster` times that */
  across: 3.4, up: 2.4, faster: 1.35, rush: 0.22, edge: 0.92,
  /** left stick, and the thumb stick on glass: inner dead zone, and where a full walk begins */
  walkDead: 0.12, walkFull: 0.88, glassDead: 0.1, glassFull: 0.82,
  /** glass: push up this far to run. Once running you keep running until the thumb comes back this far, or this far to the side */
  run: 0.93, runKeep: 0.62, runSide: 0.5, runKeepSide: 0.75,
} as const;

/** a round dead zone that starts from nothing at its edge, so there is never a jump */
export const round = (x: number, y: number, dead: number, full: number, shape = (m: number) => m): [number, number] => { const l = Math.hypot(x, y); if (l <= dead) return [0, 0]; const m = shape(Math.min(1, (l - dead) / (full - dead))); return [(x / l) * m, (y / l) * m]; };
export const curve = (m: number) => m * (FEEL.line + (1 - FEEL.line) * m * m);

/** the right stick: how far to turn this frame, in radians */
/** A worn stick rests a little off centre and would turn you by itself. When one sits perfectly still, off centre, for longer than a thumb can hold it, that is where it rests, and it is measured from there */
export class Rest {
  private x = 0; private y = 0; private still = 0; private ox = 0; private oy = 0;
  read(x: number, y: number, dt: number): [number, number] {
    if (Math.hypot(x - this.x, y - this.y) > 0.012) { this.x = x; this.y = y; this.still = 0; } else if ((this.still += dt) > 1.2 && Math.hypot(this.x, this.y) < 0.32) { this.ox = this.x; this.oy = this.y; }
    return [x - this.ox, y - this.oy];
  }
}
export class StickLook {
  private held = 0;
  turn(x: number, y: number, dt: number): [number, number] {
    const [a, b] = round(x, y, FEEL.dead, FEEL.full, curve); this.held = Math.hypot(a, b) > FEEL.edge ? Math.min(1, this.held + dt / FEEL.rush) : Math.max(0, this.held - (dt * 3) / FEEL.rush);
    return [a * FEEL.across * (1 + (FEEL.faster - 1) * this.held) * dt, b * FEEL.up * dt];
  }
}
/** is the thumb on the glass asking to run? `was`: it already is */
export const runs = (x: number, y: number, was: boolean) => (was ? -y > FEEL.runKeep && Math.abs(x) < FEEL.runKeepSide : -y > FEEL.run && Math.abs(x) < FEEL.runSide);
/** 1 on target, 0 once you are `far` away from it, and no edge you can feel in between */
export const near = (off: number, close: number, far: number) => { const t = Math.max(0, Math.min(1, (far - off) / (far - close))); return t * t * (3 - 2 * t); };
