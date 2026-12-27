// Moves the new guns' parts and both hands: drawing, firing, reloading. Each gun's moves are a list of poses over time, in moves.ts.
import * as T from 'three';
import { arm } from '../guns.js';
import type { Made } from './forge';
import type { Player } from '../../sim/player';

/** time, then position and turn. For hands the position is where the hand is on the gun; for everything else it is how far the part has moved. */
export type Key = [t: number, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number];
export type Casing = 'brass' | 'long' | 'red' | /** a red shell thrown out to the side */ 'slug';
export interface Clip {
  /** how long it runs. A reload runs for as long as the rules say, so it has none. */
  secs?: number; parts: Record<string, Key[]>;
  /** when casings fly, which kind, how many */
  eject?: [t: number, kind: Casing, n: number][];
  /** when the left hand wraps round something upright, such as a magazine */
  grab?: [number, number][]; hide?: Record<string, [number, number][]>; /** when a spare part is in view */ only?: Record<string, [number, number][]>;
}
export interface Moves { reload: Clip; empty?: Clip; draw: Clip; shot: Clip; /** the shot clip also works the action, so it waits when there is nothing left to load */ byHand?: boolean; /** the front hand is a fist round a grip, and only opens while `grab` says so */ fist?: boolean; /** parts nobody sees except mid-reload */ spare?: string[]; /** fed a shell at a time. The gun is brought up to `gun` on the first and let down after the last; each reload only moves the hand. From empty, `slide` is left open that far until the end */ shells?: { gun: number[]; slide: string; open: number } }
const ease = (x: number) => x * x * (3 - 2 * x), out = [0, 0, 0, 0, 0, 0];
function sample(k: Key[], t: number) {
  let i = 0; while (i < k.length - 1 && k[i + 1][0] <= t) i++; const a = k[i], b = k[Math.min(i + 1, k.length - 1)], f = a === b || t <= a[0] ? 0 : ease(Math.min(1, (t - a[0]) / (b[0] - a[0])));
  for (let j = 0; j < 6; j++) out[j] = ((a[j + 1] as number) ?? 0) * (1 - f) + ((b[j + 1] as number) ?? 0) * f; return out;
}
const within = (w: [number, number][] | undefined, t: number) => !!w && w.some(([a, b]) => t >= a && t < b);

export class Rig {
  readonly left = new T.Group(); readonly grab = new T.Group(); readonly right = new T.Group(); private at = new Map<string, number[]>(); private rest = new Map<string, number[]>(); private last = { clip: null as Clip | null, t: 0 }; private drawn = 9; private n = 0; private want = new Map<string, number[]>();
  /** how the whole gun moves, on top of sway and recoil */
  private up = 0; private open = false; private hand = [0, 0, 0, 0, 0, 0]; /** a sound the gun makes by itself: a slide run home */ noise: (name: string) => void = () => {};
  readonly gun = [0, 0, 0, 0, 0, 0]; eject: (kind: Casing, n: number) => void = () => {};
  constructor(readonly made: Made, private moves: Moves, tint: string) {
    const M = made, O = [0, 0, 0], hand = (g: T.Group, u: object, side: number, at: number[]) => { g.add(arm(u, tint, side) as T.Group); g.position.set(at[0], at[1], at[2]); M.group.add(g); };
    hand(this.left, { lh: O, rh: O, lm: M.lm, rm: M.rm, elbow: M.elbow }, -1, M.lh); hand(this.grab, { lh: O, rh: O, lm: 'grip' }, -1, M.lh); hand(this.right, { lh: O, rh: O, lm: M.lm, rm: M.rm ?? 'grip' }, 1, M.rh); this.grab.visible = false; if (M.span) this.left.scale.x = M.span;
    for (const [k, g] of Object.entries(M.parts)) this.rest.set(k, g.position.toArray()); this.rest.set('left', M.lh); this.rest.set('right', M.rh); this.rest.set('gun', O); for (const k of this.rest.keys()) { this.at.set(k, [0, 0, 0, 0, 0, 0]); this.want.set(k, [0, 0, 0, 0, 0, 0]); }
  }
  /** which hands are drawn: both, or only the left (-1) or right (1) one */
  solo: -1 | 0 | 1 = 0; private t = 0; private dt = 0;
  /** screens, belts and dots, once the gun is where it will be drawn */
  settle(p: Player, cam: T.Camera) { this.made.live?.({ ammo: p.ammo, most: p.weapon.magazine, reload: this.t, dt: this.dt, aim: p.aim, cam, since: p.sinceShot, drawn: this.drawn, pull: p.pull, ramp: p.weapon.ramp?.rounds }); }
  draw() { this.drawn = 0; this.up = 0; this.open = false; }
  private add(c: Clip, t: number) {
    for (const [k, keys] of Object.entries(c.parts)) { const w = this.want.get(k)!; if (!w) continue; const s = sample(keys, t), r = k === 'left' || k === 'right' ? this.rest.get(k)! : [0, 0, 0]; for (let j = 0; j < 6; j++) w[j] += s[j] - (j < 3 ? r[j] : 0); }
    if (this.last.clip !== c || t < this.last.t) this.last = { clip: c, t: -1 }; for (const [at, kind, n] of c.eject ?? []) if (this.last.t < at && t >= at) this.eject(kind, n); this.last.t = t;
  }
  /** loading shell by shell: one long pose under many short reloads */
  private feed(S: NonNullable<Moves['shells']>, p: { reload: number; sinceShot: number }, dt: number, empty: boolean, t: number) {
    const L = this.want.get('left')!, G = this.want.get('gun')!, W = this.want.get(S.slide)!, on = p.reload > 0, shot = p.sinceShot < 0.1; if (shot) this.open = false;
    this.up = on ? Math.min(1, this.up + dt / 0.2) : Math.max(0, this.up - dt / (shot ? 0.12 : 0.26)); const e = ease(this.up);
    if (on) for (let j = 0; j < 6; j++) { this.hand[j] = L[j]; L[j] *= e; } else if (!shot) for (let j = 0; j < 6; j++) L[j] += this.hand[j] * e;
    for (let j = 0; j < 6; j++) G[j] += S.gun[j] * e;
    if (on && empty) { if (t > 0.3) this.open = true; } else if (this.open) { if (!on && this.up < 0.12) { this.open = false; this.noise('ll_shut'); } else { W[2] += S.open; const b = this.want.get('bolt'); if (b) b[2] += S.open * 0.6; L[2] += S.open * (1 - e); } }
  }
  pose(p: Pick<Player, 'ammo' | 'reload' | 'reloadAll' | 'sinceShot' | 'shotsFired'>, dt: number) {
    const M = this.moves, empty = p.ammo === 0; this.drawn += dt; for (const w of this.want.values()) w.fill(0); let grabbing = false, clip: Clip | null = null, t = 0;
    if (p.reload > 0) { clip = (empty && M.empty) || M.reload; t = 1 - p.reload / p.reloadAll; }
    else if (p.sinceShot < M.shot.secs! && p.shotsFired > 0 && p.sinceShot < this.drawn && (!M.byHand || !empty)) { clip = M.shot; t = p.sinceShot / M.shot.secs!; }
    else if (this.drawn < M.draw.secs!) { clip = M.draw; t = this.drawn / M.draw.secs!; }
    if (clip) { this.add(clip, t); grabbing = within(clip.grab, t); } else this.last.clip = null; if (M.fist) grabbing = !within(clip?.grab, t);
    if (M.shells) this.feed(M.shells, p, dt, empty, t);
    const f = this.n++ ? 1 - Math.exp(-dt * 48) : 1; for (const [k, w] of this.want) { const a = this.at.get(k)!, r = this.rest.get(k)!; for (let j = 0; j < 6; j++) a[j] += (w[j] - a[j]) * f; if (k === 'gun') { for (let j = 0; j < 6; j++) this.gun[j] = a[j]; continue; } const g = k === 'left' ? this.left : k === 'right' ? this.right : this.made.parts[k]; g.position.set(r[0] + a[0], r[1] + a[1], r[2] + a[2]); g.rotation.set(a[3], a[4], a[5]); if (k !== 'left' && k !== 'right') g.visible = M.spare?.includes(k) ? within(clip?.only?.[k], t) : !clip || !within(clip.hide?.[k], t); }
    this.grab.position.copy(this.left.position); this.grab.rotation.copy(this.left.rotation); this.grab.visible = grabbing && this.solo === 0; this.left.visible = !grabbing && this.solo < 1; this.right.visible = this.solo > -1;
    this.t = p.reload > 0 ? t : 0; this.dt = dt;
  }
}
