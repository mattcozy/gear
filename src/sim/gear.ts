// What each piece of GEAR does to a player's movement. The match handles anything that involves someone else.
import { MOVE } from './tuning';
import { clamp, type Space, type Vec3 } from './solid';
import { GX, gearOf } from './kit';
import { slotTo, type Command, type MoveEvent, type Player } from './player';

/** is it switched on right now? */
export const wearing = (p: Player, id: string) => p.active > 0 && p.kit.gear === id;
/** both hands are busy: putting it on, holding up a charged fist, rolling or being reeled in */
export const gearHands = (p: Player) => p.rig >= 0 || wearing(p, 'magnet') || p.roll > 0 || !!p.reel;

/** the button, the putting-on and the clock. Runs every tick you are alive. */
export function stepGear(p: Player, c: Command, dt: number, on: (e: MoveEvent) => void) {
  const g = gearOf(p.kit.gear); stepHood(p, dt);
  if (p.active > 0) {
    p.active -= dt; if (g.id === 'snapback' && !p.reel) leaveTrail(p);
    if (c.gear && g.id === 'snapback' && p.anchor && !p.reel && p.trail.length > 4 && !p.mantle && p.shove <= 0) { startReel(p); on('snap'); }
    if (c.gear && g.id === 'sleeve') { on('folded'); switchOff(p, on); return; } if (c.gear && g.id === 'double' && p.active > 0) on('turned');
    if (p.active <= 0 && !p.reel) switchOff(p, on); return;
  }
  if (p.rig >= 0) { p.rig += dt; if (p.rig >= g.rig) { p.rig = -1; p.active = g.time; if (g.id === 'snapback') { p.anchor = { x: p.x, y: p.y, z: p.z }; p.trail = [{ ...p.anchor }]; } if (g.id === 'sleeve') p.guard = GX.sleeve.health; on('geared'); } return; }
  if (c.gear && p.power > 0 && p.ready < 0 && p.knife <= 0 && !p.mantle && p.shove <= 0 && p.slide <= 0) { p.power--; p.rig = 0; p.reload = 0; p.aim = 0; p.sprinting = false; if (g.id === 'sleeve') { p.home = p.slot; slotTo(p, sidearm(p)); } on('rig'); }
}
/** Riot Sleeve: the gun you can hold in one hand */
const sidearm = (p: Player) => { const i = p.carry.findIndex((w) => w.id === 'pistol'); return i < 0 ? p.carry.length - 1 : i; };
/** Chameleon Hood: the picture settles slowly and is lost at once */
function stepHood(p: Player, dt: number) {
  const H = GX.hood; p.shown = Math.max(0, p.shown - dt); const to = !wearing(p, 'hood') ? 1 : p.shown > 0 ? H.shown : H.still + (H.moving - H.still) * clamp(Math.hypot(p.vx, p.vy, p.vz) / 3, 0, 1);
  p.veil += (to - p.veil) * (1 - Math.exp(-(to > p.veil ? H.lose : H.settle) * dt)); if (p.veil > 0.995) p.veil = 1;
}
export function switchOff(p: Player, on: (e: MoveEvent) => void) { p.active = 0; p.cling = null; p.armFoe = -1; if (p.kit.gear === 'sleeve') { p.guard = 0; p.early.swap = 0; slotTo(p, p.home); } p.anchor = null; p.trail = []; on('gearoff'); }

/* ---------- Snapback Belt ---------- */
function leaveTrail(p: Player) {
  const T = p.trail, end = T[T.length - 1]; if (!end || Math.hypot(p.x - end.x, p.y - end.y, p.z - end.z) < GX.snapback.gap) return;
  // crossing your own path takes the loop out of the cable
  for (let i = 0; i < T.length - 4; i++) if (Math.hypot(p.x - T[i].x, (p.y - T[i].y) * 1.5, p.z - T[i].z) < 0.6) { T.length = i + 1; return; }
  T.push({ x: p.x, y: p.y, z: p.z });
}
function startReel(p: Player) {
  const path = [{ x: p.x, y: p.y, z: p.z }, ...p.trail.slice().reverse()], at = [0]; for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z));
  const all = at[at.length - 1]; p.reel = { path, at, gone: 0, speed: Math.max(GX.snapback.speed, all / GX.snapback.longest) }; p.reload = 0; p.aim = 0; p.sprinting = false; p.cling = null; p.slide = p.roll = 0;
}
/** along the way you came, so it can never pull you through a wall */
export function stepReel(p: Player, dt: number, on: (e: MoveEvent) => void, space: Space) {
  const from = { x: p.x, y: p.y, z: p.z }, r = p.reel!, all = r.at[r.at.length - 1]; r.gone = Math.min(all, r.gone + r.speed * dt); let i = 1; while (i < r.at.length - 1 && r.at[i] < r.gone) i++;
  const a = r.path[i - 1], b = r.path[i], k = clamp((r.gone - r.at[i - 1]) / (r.at[i] - r.at[i - 1] || 1), 0, 1); p.x = a.x + (b.x - a.x) * k; p.y = a.y + (b.y - a.y) * k; p.z = a.z + (b.z - a.z) * k; p.vx = p.vy = p.vz = 0; p.grounded = false;
  // something was put up across the cable: it stops you short of it
  if (space.inExtra(p.x, p.y, p.z, MOVE.height) && !space.inExtra(from.x, from.y, from.z, MOVE.height)) { Object.assign(p, from); p.reel = null; p.airTime = 0; on('snapped'); if (p.active > 0 && p.anchor) p.trail = [{ ...p.anchor }]; else switchOff(p, on); return; }
  // the anchor stays put, so you can go out and come back again until the time is up
  if (r.gone >= all) { p.reel = null; p.airTime = 0; on('snapped'); if (p.active > 0 && p.anchor) p.trail = [{ ...p.anchor }]; else switchOff(p, on); }
}

/* ---------- Teflon Knees ---------- */
/** nearest spot you can roll straight to where none of `foes` can see you crouched */
export function findCover(p: Player, space: Space, foes: Vec3[], inView = false): Vec3 | null {
  if (!foes.length) return null;
  for (let r = 1; r <= GX.knees.reach; r += 0.5) {
    let best: Vec3 | null = null, score = Infinity; const n = Math.max(12, Math.round(r * 7));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (inView && -Math.cos(a) * Math.sin(p.yaw) - Math.sin(a) * Math.cos(p.yaw) < 0.4) continue; const y = space.floor(x, p.y, z);
      if (Math.abs(y - p.y) > 0.45 || space.blocked(x, y, z, MOVE.crouchHeight)) continue;
      if (foes.some((f) => [0.95, 0.35].some((h) => space.clear(f, { x, y: y + h, z })))) continue; if (!lane(p, x, z, space)) continue;
      // of the equally close ones, the least like running at them
      const v = foes.reduce((m, f) => m - Math.hypot(f.x - x, f.z - z), 0); if (v < score) { score = v; best = { x, y, z }; }
    }
    if (best) return best;
  }
  return null;
}
function lane(p: Player, x: number, z: number, space: Space) { const l = Math.hypot(x - p.x, z - p.z), n = Math.ceil(l / 0.3); let y = p.y; for (let i = 1; i <= n; i++) { const X = p.x + ((x - p.x) * i) / n, Z = p.z + ((z - p.z) * i) / n; if (space.blocked(X, y, Z, MOVE.slideHeight)) return false; const f = space.floor(X, y, Z); if (Math.abs(f - y) > 0.46) return false; y = f; } return true; }
export function startRoll(p: Player, c: Command, cover: Vec3 | null) {
  let dx: number, dz: number, l: number;
  if (cover) { dx = cover.x - p.x; dz = cover.z - p.z; l = Math.hypot(dx, dz) || 1; }
  else { const s = Math.sin(p.yaw), k = Math.cos(p.yaw), f = Math.hypot(c.forward, c.right) > 0.1 ? c.forward : 1, r = f === 1 && Math.hypot(c.forward, c.right) <= 0.1 ? 0 : c.right; dx = r * k - f * s; dz = -r * s - f * k; const m = Math.hypot(dx, dz) || 1; dx /= m; dz /= m; l = GX.knees.plain; dx *= l; dz *= l; }
  p.slideX = dx / l; p.slideZ = dz / l; p.roll = p.rollAll = l / GX.knees.speed; p.rollCover = !!cover; p.slideCooldown = p.roll + GX.knees.wait; p.sprinting = false; p.reload = 0; p.aim = 0; p.crouching = false;
}

/** what the suit looks for cover from: whoever can see you, or else whatever lies ahead */
export const threats = (p: Player, seen: Vec3[]): Vec3[] => (seen.length ? seen : [{ x: p.x - Math.sin(p.yaw) * GX.knees.ahead, y: p.y + MOVE.eye, z: p.z - Math.cos(p.yaw) * GX.knees.ahead }]);

/* ---------- Kickback Gloves ---------- */
/** in the air and firing at the ground: the shot is fuel */
export const flying = (p: Player, dir: Vec3) => !p.grounded && wearing(p, 'kickback') && dir.y < GX.kickback.down;
/** one shot's worth of push, opposite to where it went */
export function kickback(p: Player, dir: Vec3) {
  const K = GX.kickback; let f = Math.min(K.most, K.force * Math.max(0.08, p.weapon.interval)); if (p.grounded && dir.y > -0.45) f *= K.ground;
  p.vx -= dir.x * f; p.vz -= dir.z * f; const up = p.vy - dir.y * f; p.vy = up > 0 ? Math.min(p.y > K.ceiling ? 1.2 : K.up, up) : Math.max(p.vy, up); p.thrust = 0.3; if (p.vy > 0.6) { p.grounded = false; p.airTime = 1; }
  const h = Math.hypot(p.vx, p.vz); if (h > K.side) { p.vx *= K.side / h; p.vz *= K.side / h; }
}
