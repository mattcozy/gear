// What each piece of GEAR does to a player's movement. The match handles anything that involves someone else.
import { MOVE } from './tuning';
import { clamp, type Space, type Vec3 } from './solid';
import { GX, gearOf } from './kit';
import { aimOf, eyeOf, forwardOf, slotTo, tryMantle, type Command, type MoveEvent, type Player } from './player';

/** is it switched on right now? */
export const wearing = (p: Player, id: string) => p.active > 0 && p.kit.gear === id;
/** both hands are busy: putting it on, holding up a charged fist, rolling or being reeled in */
export const gearHands = (p: Player) => p.rig >= 0 || wearing(p, 'magnet') || p.roll > 0 || (!!p.reel && !p.reel.hook);

/** the button, the putting-on and the clock. Runs every tick you are alive. */
export function stepGear(p: Player, c: Command, dt: number, on: (e: MoveEvent) => void, space: Space) {
  const g = gearOf(p.kit.gear); stepHood(p, dt); p.early.gear = c.gear ? MOVE.pressBuffer : p.early.gear - dt;
  if (p.active > 0) {
    p.active -= dt; if (g.id === 'snapback' && !p.reel) leaveTrail(p);
    if (c.gear && g.id === 'snapback' && p.anchor && !p.reel && p.trail.length > 4 && !p.mantle && p.shove <= 0) { startReel(p); on('snap'); }
    if (g.id === 'winch') { if (p.reel) p.active = Math.max(p.active, 0.01); if (p.early.gear > 0 && p.active > 0 && p.hooks > 0 && (!p.reel || p.reel.gone > GX.winch.again) && !p.mantle && p.shove <= 0) { p.early.gear = 0; fire(p, space, on); } }
    if (c.gear && g.id === 'sleeve') { on('folded'); switchOff(p, on); return; } if (c.gear && g.id === 'double' && p.active > 0) on('turned');
    if (p.active <= 0 && !p.reel) switchOff(p, on); return;
  }
  if (p.rig >= 0) { p.rig += dt; if (p.rig >= g.rig) { p.rig = -1; p.active = g.time; if (g.id === 'snapback') { p.anchor = { x: p.x, y: p.y, z: p.z }; p.trail = [{ ...p.anchor }]; } if (g.id === 'sleeve') p.guard = GX.sleeve.health; if (g.id === 'winch') { p.hooks = GX.winch.hauls; p.early.gear = 0; } on('geared'); } return; }
  if (c.gear && p.power > 0 && p.ready < 0 && p.knife <= 0 && !p.mantle && !p.climb && p.shove <= 0 && p.slide <= 0) { p.power--; p.rig = 0; p.reload = 0; p.aim = 0; p.sprinting = false; if (g.id === 'sleeve') { p.home = p.slot; slotTo(p, sidearm(p)); } on('rig'); }
}
/** Riot Sleeve: the gun you can hold in one hand */
const sidearm = (p: Player) => { const i = p.carry.findIndex((w) => w.id === 'pistol'); return i < 0 ? p.carry.length - 1 : i; };
/** Chameleon Hood: the picture settles slowly and is lost at once */
function stepHood(p: Player, dt: number) {
  const H = GX.hood; p.shown = Math.max(0, p.shown - dt); const to = !wearing(p, 'hood') ? 1 : p.shown > 0 ? H.shown : H.still + (H.moving - H.still) * clamp(Math.hypot(p.vx, p.vy, p.vz) / 3, 0, 1);
  p.veil += (to - p.veil) * (1 - Math.exp(-(to > p.veil ? H.lose : H.settle) * dt)); if (p.veil > 0.995) p.veil = 1;
}
export function switchOff(p: Player, on: (e: MoveEvent) => void) { p.active = 0; p.cling = null; p.armFoe = -1; if (p.kit.gear === 'sleeve') { p.guard = 0; p.early.swap = 0; slotTo(p, p.home); } p.anchor = null; p.trail = []; p.hooks = 0; on('gearoff'); }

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
  const from = { x: p.x, y: p.y, z: p.z }, r = p.reel!, all = r.at[r.at.length - 1], W = GX.winch; r.gone = Math.min(all, r.gone + r.speed * (r.hook ? Math.min(1, W.ease + r.gone / W.away, W.ease + (all - r.gone) / W.close) : 1) * dt); let i = 1; while (i < r.at.length - 1 && r.at[i] < r.gone) i++;
  const a = r.path[i - 1], b = r.path[i], k = clamp((r.gone - r.at[i - 1]) / (r.at[i] - r.at[i - 1] || 1), 0, 1); p.x = a.x + (b.x - a.x) * k; p.y = a.y + (b.y - a.y) * k; p.z = a.z + (b.z - a.z) * k; p.vx = p.vy = p.vz = 0; p.grounded = false; if (r.hook) { p.vx = (p.x - from.x) / dt; p.vy = (p.y - from.y) / dt; p.vz = (p.z - from.z) / dt; }
  // something was put up across the cable: it stops you short of it
  if (space.inExtra(p.x, p.y, p.z, MOVE.height) && !space.inExtra(from.x, from.y, from.z, MOVE.height)) { Object.assign(p, from); if (r.hook) return arrive(p, on, space); p.reel = null; p.airTime = 0; on('snapped'); if (p.active > 0 && p.anchor) p.trail = [{ ...p.anchor }]; else switchOff(p, on); return; }
  // the anchor stays put, so you can go out and come back again until the time is up
  if (r.gone >= all) { if (r.hook) return arrive(p, on, space); p.reel = null; p.airTime = 0; on('snapped'); if (p.active > 0 && p.anchor) p.trail = [{ ...p.anchor }]; else switchOff(p, on); }
}

/* ---------- Winch Glove ---------- */
/** is there nothing here a body would be inside of? Its feet have to be on top of things, not in them */
const fits = (space: Space, q: Vec3, high: number) => !space.blocked(q.x, q.y, q.z, high, 0.05);
/** The whole way there, worked out as the hook bites: straight at it, sliding round what you brush and lifted over what the hook cleared. Every step of it is somewhere a body fits, so it can't end in a wall. */
function wayTo(space: Space, start: Vec3, to: Vec3, high: number, /** nothing lifts you above the cable */ line: (x: number, z: number) => number): Vec3[] {
  const S = 0.1, out = [{ ...start }]; let q = { ...start }; if (!fits(space, q, high)) return out; const left = (v: Vec3) => Math.hypot(to.x - v.x, to.y - v.y, to.z - v.z);
  for (let i = 0; i < 800; i++) {
    const l = left(q); if (l < 0.02) break; const s = Math.min(S, l) / l, n = { x: q.x + (to.x - q.x) * s, y: q.y + (to.y - q.y) * s, z: q.z + (to.z - q.z) * s }; n.y = Math.max(n.y, space.floor(n.x, q.y, n.z, 0.05, MOVE.radius));
    let next: Vec3 | null = fits(space, n, high) ? n : null; if (!next) { const m = { ...n }; if (space.resolve(m, high, 0.05) && Math.hypot(m.x - q.x, m.z - q.z) < S * 2 && fits(space, m, high) && left(m) < l - 0.02) next = m; }
    if (!next || left(next) > l - 0.005) { const up = { x: q.x, y: q.y + S, z: q.z }; next = up.y < line(q.x, q.z) && fits(space, up, high) ? up : null; } if (!next) break; q = next; out.push({ ...q });
  }
  // straight stretches need only their ends
  return out.filter((v, i) => { const a = out[i - 1], b = out[i + 1]; if (!a || !b) return true; const x = v.x - a.x, y = v.y - a.y, z = v.z - a.z, X = b.x - v.x, Y = b.y - v.y, Z = b.z - v.z, m = Math.hypot(x, y, z) * Math.hypot(X, Y, Z); return m > 0 && Math.hypot(y * Z - z * Y, z * X - x * Z, x * Y - y * X) / m > 1e-6; });
}
const length = (w: Vec3[]) => w.slice(1).reduce((n, v, i) => n + Math.hypot(v.x - w[i].x, v.y - w[i].y, v.z - w[i].z), 0);
/** what the hook would bite from here and the way there, or null: nothing solid in reach, or no way to follow it */
export function winchTo(p: Player, space: Space): { hook: Vec3; path: Vec3[]; low: boolean } | null {
  const W = GX.winch, a = aimOf(p), d = forwardOf(a.yaw, a.pitch), e = eyeOf(p), h = space.ray(e, d, W.range); if (h.t >= W.range) return null;
  const hook = { x: e.x + d.x * h.t, y: e.y + d.y * h.t, z: e.z + d.z * h.t }, n = h.normal, side = Math.abs(n.y) < 0.6, off = MOVE.radius + 0.06, flat = Math.hypot(d.x, d.z), start = { x: p.x, y: p.y, z: p.z };
  const try_ = (high: number) => {
    const to = side ? { x: hook.x + n.x * off, y: hook.y - W.hang, z: hook.z + n.z * off } : { x: hook.x, y: n.y > 0 ? hook.y : hook.y - high - 0.06, z: hook.z }; to.y = Math.max(space.ground(to.x, to.z), Math.min(W.top, to.y));
    const path = wayTo(space, start, to, high, (x, z) => (flat < 0.05 ? e.y : e.y + (d.y / flat) * Math.hypot(x - e.x, z - e.z))), end = path[path.length - 1]; return { path, end, miss: Math.hypot(to.x - end.x, to.y - end.y, to.z - end.z), low: high < MOVE.height };
  };
  let best = try_(MOVE.height); if (best.miss > 1) { const tucked = try_(MOVE.crouchHeight); if (tucked.miss < best.miss - 0.5) best = tucked; }
  const end = best.end, up = ledge(Object.assign({ ...p }, end, { height: best.low ? MOVE.crouchHeight : MOVE.height }), hook, space);
  if (!up && (length(best.path) < W.least || end.y - space.floor(end.x, end.y, end.z) > W.drop)) return null; return { hook, path: best.path, low: best.low };
}
/** up on to whatever the hook is in, if hands can reach the top of it */
function ledge(p: Player, hook: Vec3, space: Space): boolean {
  const dx = hook.x - p.x, dz = hook.z - p.z; if (Math.hypot(dx, dz) < 0.05) return false; const { y, yaw } = p; p.yaw = Math.atan2(-dx, -dz); let got = false;
  for (let up = 0; up <= GX.winch.boost + 1e-6 && !got; up += 0.15) { p.y = y + up; if (up && !fits(space, p, p.height)) break; got = tryMantle(p, space); } p.y = y; p.yaw = yaw; if (got) p.mantle!.from.y = y; return got;
}
function fire(p: Player, space: Space, on: (e: MoveEvent) => void) {
  const w = winchTo(p, space); if (!w) { on('nohook'); return; } const at = [0]; for (let i = 1; i < w.path.length; i++) at.push(at[i - 1] + Math.hypot(w.path[i].x - w.path[i - 1].x, w.path[i].y - w.path[i - 1].y, w.path[i].z - w.path[i - 1].z));
  if (w.path.length < 2) { w.path.push({ ...w.path[0] }); at.push(0); } if (p.reload > 0) p.early.reload = MOVE.pressBuffer;
  p.hooks--; p.reel = { path: w.path, at, gone: 0, speed: GX.winch.speed, hook: w.hook, low: w.low }; p.reload = 0; p.aim = 0; p.sprinting = false; p.sprintOut = 0; p.cling = null; p.slide = p.roll = 0; p.crouching = w.low; p.protection = 0; on('hook');
}
/** the end of a haul: up on to the ledge if there is one, and off it comes after the last */
function arrive(p: Player, on: (e: MoveEvent) => void, space: Space) {
  const hook = p.reel!.hook!; p.height = p.reel!.low ? MOVE.crouchHeight : MOVE.height; p.reel = null; p.airTime = 0; p.vx = p.vy = p.vz = 0; on('hooked'); if (ledge(p, hook, space)) on('mantle'); if (p.hooks <= 0) switchOff(p, on);
}
/** jump lets go of the cable and keeps some of the speed */
export function letGo(p: Player, on: (e: MoveEvent) => void) {
  const W = GX.winch; p.reel = null; p.vx *= W.keep; p.vz *= W.keep; p.vy = Math.min(W.up, p.vy * W.keep + W.hop); p.thrust = W.glide; p.jumpWait = 0; p.airTime = 1; p.grounded = false; on('unhook'); if (p.hooks <= 0) switchOff(p, on);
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
