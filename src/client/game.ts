// One match on this device: draws it, plays its sound, and feeds it your controls. The screens around it live in ui/.
import * as T from 'three';
import { canvas, resize, view } from '../art/renderer';
import { Q, cine, envMap, poly, metal, uvBox, setQuality, settle, warm } from '../art/materials.js';
import { buildYard } from '../art/yard';
import { Corpse, Crowd, Figure } from '../art/figures';
import { Effects } from '../art/effects';
import { ViewModel } from '../art/viewmodel';
import { holdOf, worldGun } from '../art/armory';
import { DOCKYARD } from '../sim/dockyard';
import { DROP_LIFE, Match, type GameEvent, type Rules } from '../sim/match';
import { CAMOS, PISTOL, PRIMARIES, withCamo, type Camo, type Weapon } from '../sim/weapons';
import { Nav } from '../sim/nav';
import { Bot, EASY, NORMAL } from '../sim/bot';
import { TICK, HEALTH } from '../sim/tuning';
import { aimOf, forwardOf, idle, type Command, type Player } from '../sim/player';
import { wrap } from '../sim/solid';
import { Input } from './input';
import { Assist } from './assist';
import { Hud } from './hud';
import { settings } from './settings';
import { setEar, sound } from './audio';

const FOE = 0xff5a2e, MATE = 0x6fb9d6;

/* ---------- once, when the page opens ---------- */
// signs are painted onto canvases, so the typeface has to be here first
await Promise.race([Promise.all(['500 20px "Saira Condensed"', '700 20px "Saira Condensed"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});

resize(); setQuality(settings.graphics === 'auto' || settings.graphics === 'lite' ? settings.graphics : +settings.graphics);
const yard = buildYard(), scene = yard.scene; scene.environment = envMap(); scene.environmentIntensity = 0.4;
const cam = new T.PerspectiveCamera(80, 1, 0.02, 400); cam.rotation.order = 'YXZ'; scene.add(cam);
const crowd = new Crowd(scene), fx = new Effects(scene), hands = new ViewModel(cam);

const nav = new Nav(new Match(DOCKYARD).space, DOCKYARD.spawns.slice(0, 1));
export const input = new Input(canvas); const assist = new Assist(); export const hud = new Hud(DOCKYARD, input.pad);
let match = new Match(DOCKYARD), me: Player = match.add('You', 0, false), bots: Bot[] = [];

/* ---------- people on screen ---------- */
interface Ghost { fig: Figure; gun: T.Group; gunId: string; px: number; py: number; pz: number; pyaw: number; ppitch: number; step: number }
const ghosts = new Map<number, Ghost>(); const corpses: { body: Corpse }[] = [], lying = new Map<number, T.Group>();
const makeGun = (w: { id: string; camo: Camo }) => { const g = worldGun(w.id, w.camo); g.traverse((o) => { o.castShadow = Q.level > 1; }); scene.add(g); return g; };
const dropGun = (g: T.Group) => { scene.remove(g); };
const ghostOf = (p: Player): Ghost => ({ fig: new Figure(), gun: makeGun(p.weapon), gunId: p.weapon.id + p.weapon.camo, px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, ppitch: 0, step: 0 });

/** who is playing, on which side, and by which rules */
export interface Setup { rules: Rules; you: { name: string; team: number; carry: Weapon[] }; others: { name: string; team: number }[]; skill: 'easy' | 'normal'; targets: boolean }
export let onOver: (m: Match, me: Player) => void = () => {}; export const whenOver = (f: typeof onOver) => { onOver = f; };
export let onPause: () => void = () => {}; export const whenPaused = (f: () => void) => { onPause = f; };

/** bots each bring a random gun in a random camo. They leave the launcher alone: it needs arcs and corners. */
const botCarry = (): Weapon[] => [withCamo(PRIMARIES[Math.floor(Math.random() * 4)], CAMOS[Math.floor(Math.random() * CAMOS.length)][0]), PISTOL];

export function begin(s: Setup) {
  end(); match = new Match(DOCKYARD, Math.random, s.rules); me = match.add(s.you.name, s.you.team, false, s.you.carry); bots = [];
  for (const o of s.others) { const p = match.add(o.name, o.team, true, botCarry()); bots.push(new Bot(p, match, nav, s.skill === 'easy' ? EASY : NORMAL)); ghosts.set(p.id, ghostOf(p)); }
  match.setTargets(s.targets); match.events = []; hud.reset(me.team, s.rules); yaw = me.yaw; pitch = 0; hurt = lift = shake = acc = 0; killer = null; shownOver = false; remember(); playing = true; hands.ready(s.you.carry); hands.draw(); resume(); hud.title(DOCKYARD.name, s.rules.mode === 'tdm' ? `Team Deathmatch. First to ${s.rules.limit}.` : 'Practice');
}
export function end() { playing = false; paused = true; input.active = false; input.release(); input.unlock(); input.pad.classList.remove('live'); hud.show(false); for (const g of ghosts.values()) dropGun(g.gun); ghosts.clear(); corpses.length = 0; for (const g of lying.values()) dropGun(g); lying.clear(); fx.rounds([], 0); }
/** a loadout picked mid-match arrives with your next life */
export function carryNext(c: Weapon[]) { me.nextCarry = c; hands.ready(c); hands.hold(me.weapon.id, me.weapon.camo); }
export const state = () => ({ match, me, bots, playing, paused });

/* ---------- practice targets: steel plates that drop and swing back up ---------- */
const plateShape = (() => { const sh = new T.Shape(); sh.moveTo(-0.23, 0.12); sh.lineTo(0.23, 0.12); sh.lineTo(0.25, 1.1); sh.quadraticCurveTo(0.25, 1.4, 0.09, 1.43); sh.absarc(0, 1.6, 0.15, -0.95, Math.PI + 0.95, false); sh.quadraticCurveTo(-0.25, 1.4, -0.25, 1.1); sh.closePath(); return new T.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); })();
const plateSteel = metal('#c9b9a0', 0.25), plateDark = poly('#22262a', 0.7), stripeShape = new T.PlaneGeometry(0.3, 0.05), stripePaint = new T.MeshBasicMaterial({ color: FOE }), baseShape = uvBox(0.6, 0.1, 0.4);
const plates = DOCKYARD.targets.map((t) => {
  const g = new T.Group(), hinge = new T.Group(), plate = new T.Mesh(plateShape, plateSteel), stripe = new T.Mesh(stripeShape, stripePaint); stripe.position.set(0, 1.02, -0.004); stripe.rotation.y = Math.PI; const base = new T.Mesh(baseShape, plateDark); base.position.y = 0.05; plate.castShadow = plate.receiveShadow = true; hinge.position.y = 0.1; plate.position.y = stripe.position.y - 1.12; stripe.position.y -= 0.1; hinge.add(plate, stripe); g.add(hinge, base); g.position.set(t.x, t.y, t.z); g.rotation.y = t.yaw; scene.add(g); return { g, hinge, angle: 0 };
});

/* ---------- state for this device ---------- */
let playing = false, shownOver = false, swapPress = false, meleePress = false;
let yaw = me.yaw, pitch = 0, acc = 0, hurt = 0, hurtX = 0, hurtY = 0, lift = 0, shake = 0, stepped = 0, killer: Player | null = null, deathT = 0, auto = false, crouchPress = false, reloadPress = false, wasAim = false, clock = 0, paused = true;
const prev = { x: me.x, y: me.y, z: me.z, eye: me.eye };
const remember = () => { Object.assign(prev, { x: me.x, y: me.y, z: me.z, eye: me.eye }); for (const p of match.players) { const g = ghosts.get(p.id); if (g) Object.assign(g, { px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, ppitch: p.pitch }); } };

function handle(e: GameEvent) {
  if (e.type === 'move') {
    const p = match.get(e.who); if (!p) return; const mine = p === me, at = mine ? undefined : p;
    if (e.what === 'jump') sound.jump(at); else if (e.what === 'land' || e.what === 'hardland') { sound.land(e.what === 'hardland', at); if (mine) hands.land(e.what === 'hardland'); } else if (e.what === 'slide') sound.slide(at); else if (e.what === 'mantle') sound.mantle(at); else if (e.what === 'reload') sound.reload(p.weapon.reload, at, holdOf(p.weapon.id).reload); else if (e.what === 'knife') sound.knife(at); else if (mine && e.what === 'winded') sound.winded(); else if (mine && e.what === 'dry') sound.dry(); else if (mine && e.what === 'swap') { sound.swap(); assist.reset(); }
  } else if (e.type === 'shot') {
    const p = match.get(e.who); if (!p) return; const mine = p === me, w = p.weapon, H = holdOf(w.id); sound.shoot(w.id, mine ? undefined : p); let whiz = false;
    if (mine) { hands.fire(); shake = Math.min(1.4, shake + 0.3 * H.kick); if (H.reload !== 'break') { const c = Math.cos(yaw), s = Math.sin(yaw); fx.shell({ x: me.x + c * 0.16 - s * 0.32, y: me.y + me.eye - 0.1, z: me.z - s * 0.16 - c * 0.32 }, yaw, me.y); } }
    const g = ghosts.get(p.id), m = mine ? hands.muzzle.clone() : g ? new T.Vector3(...(H.muzzle as [number, number, number])).applyQuaternion(g.fig.gunQuat).add(g.fig.gunPos) : new T.Vector3(e.from.x, e.from.y, e.from.z);
    if (!mine) { if (!w.silenced) { fx.smoke(m, 0.12, w.pellets ? 0.5 : 0.3, 0.05, '#ffd9a0', 1, 0); if (p.team !== me.team) hud.ping(p, match.time); } }
    e.impacts.forEach((q, i) => {
      // silenced guns leave no tracer to follow back, and a shell only needs a few
      if ((!w.silenced || mine) && (!w.pellets || i % 3 === 0)) fx.tracer({ x: m.x, y: m.y, z: m.z }, q.to);
      if (q.hit === 'world') { fx.impact(q.to, q.normal, q.kind); if (i < 2) sound.impact(q.to, q.kind); } else if (q.hit !== 'sky' && (i % 3 === 0 || !w.pellets)) { fx.body(q.to, dirTo(e.from, q.to), false); if (q.hit === 'target') sound.target(q.to); }
      if (!mine && me.alive && q.hit !== 'player' && !whiz && passes(e.from, q.to, cam.position) < 1.3) { whiz = true; sound.whiz(); }
    });
  } else if (e.type === 'round') {
    const p = match.get(e.who); if (!p) return; const mine = p === me; sound.shoot('bucker', mine ? undefined : p); if (mine) { hands.fire(); shake = Math.min(1.4, shake + 0.5); } else if (p.team !== me.team) hud.ping(p, match.time);
  } else if (e.type === 'bounce') sound.bounce(e.at, e.speed);
  else if (e.type === 'boom') { fx.boom(e.at); sound.boom(e.at); const d = Math.hypot(e.at.x - me.x, e.at.y - me.y - 1, e.at.z - me.z); shake = Math.min(2.4, shake + Math.max(0, 2.4 - d * 0.2)); }
  else if (e.type === 'pickup') { if (e.who === me.id) { sound.ammo(); hud.say('Ammo', 0.9); }
  } else if (e.type === 'hit' && e.by === me.id) { hud.hit(e.kill && !e.target); if (me.knife > 0) sound.stab(); if (e.kill && !e.target) sound.kill(); else sound.hit(e.head); }
  else if (e.type === 'hurt' && e.who === me.id) { sound.hurt(); hurt = Math.min(1, hurt + 0.3 + e.amount / 90); const a = Math.atan2(-(e.from.x - me.x), -(e.from.z - me.z)) - yaw; hurtX = -Math.sin(a); hurtY = Math.cos(a) * 0.75; shake = Math.min(1, shake + 0.35); }
  else if (e.type === 'hurt') ghosts.get(e.who)?.fig.flinch();
  else if (e.type === 'kill') {
    const who = match.get(e.who), by = match.get(e.by); if (!who || !by) return; hud.kill(by, who, e.weapon, e.head, me);
    if (who === me) { killer = by; deathT = 0; sound.died(); input.stopAiming(); hud.say(by === me ? 'You got yourself' : `${by.name} got you`, HEALTH.respawn - 0.3); }
    else { const g = ghosts.get(who.id); if (g) { corpses.push({ body: new Corpse(g.fig.joints, who.team === me.team ? MATE : FOE, { x: who.vx, y: who.vy, z: who.vz }, e.dir, e.head) }); g.gun.visible = false; while (corpses.length > 6) corpses.shift(); } }
  } else if (e.type === 'spawn') {
    const p = match.get(e.who); if (!p) return; if (p === me) { yaw = me.yaw; pitch = 0; hurt = 0; lift = 0; killer = null; input.stopAiming(); assist.reset(); hands.draw(); Object.assign(prev, { x: me.x, y: me.y, z: me.z, eye: me.eye }); } else { const g = ghosts.get(p.id); if (g) { g.gun.visible = true; g.fig = new Figure(); Object.assign(g, { px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, ppitch: 0 }); } }
  } else if (e.type === 'phase') { if (e.phase === 'live') { sound.go(); hud.count(0); } else if (!shownOver) { shownOver = true; input.active = false; input.release(); input.pad.classList.remove('live'); const w = match.winner; sound.over(w === me.team); hud.result(w < 0 ? 'Draw' : w === me.team ? 'Victory' : 'Defeat', match, me); onOver(match, me); } }
}
const dirTo = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => { const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z) || 1; return { x: d.x / l, y: d.y / l, z: d.z / l }; };
/** how close a bullet came to a point */
const passes = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, p: T.Vector3) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz || 1))); return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y, a.z + dz * t - p.z); };

const baseFov = () => Math.min(104, settings.fov * (view.w < view.h ? 1.14 : 1));
function tick(cmd: Command) {
  remember(); const y0 = me.y, grounded = me.grounded, commands = new Map<number, Command>([[me.id, cmd]]); for (const b of bots) commands.set(b.me.id, b.command());
  match.step(commands); if (grounded && me.grounded && !me.mantle && Math.abs(me.y - y0) > 0.04) lift = Math.max(-0.6, Math.min(0.6, lift + y0 - me.y));
  const evs = match.events; match.events = []; evs.forEach(handle); for (const c of corpses) c.body.step(match.space, TICK);
}

/** one frame of the match, paused or not */
export function advance(dt: number) {
  clock += dt; const zoom = 1 + (Math.tan((me.weapon.aimFov * Math.PI) / 360) / Math.tan((baseFov() * Math.PI) / 360) - 1) * me.aim, wish = input.poll(dt, zoom);
  if (input.take('pause') && !paused && match.phase !== 'over') pause();
  if (input.take('crouch')) crouchPress = true; if (input.take('reload')) reloadPress = true; if (input.take('swap')) swapPress = true; if (input.take('melee')) meleePress = true; if (input.take('gear')) { hud.empty('gear'); sound.nope(); } if (input.take('equipment')) { hud.empty('equipment'); sound.nope(); }
  auto = assist.apply(wish, input.device, match, me, dt, settings.autoFire);
  if (me.alive) { yaw = wrap(yaw - wish.lookX); pitch = Math.max(-1.45, Math.min(1.45, pitch - wish.lookY)); }
  if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) { yaw = me.yaw; pitch = 0; }
  if (!paused) {
    acc = Math.min(acc + dt, 0.12); // a phone's auto-fire taps a semi-automatic instead of holding it
    const tap = auto && !me.weapon.blast && (!me.weapon.scope || me.aim > 0.97) && (me.weapon.auto || me.fireWait < -0.05), cmd: Command = { ...idle(yaw, pitch), forward: wish.forward, right: wish.right, jump: wish.jump, sprint: wish.sprint, aim: wish.aim, fire: wish.fire || (tap && !(me.triggerHeld && !me.weapon.auto)), assisted: auto && !wish.fire, reload: reloadPress, crouch: crouchPress, swap: swapPress, melee: meleePress };
    while (acc >= TICK) { acc -= TICK; tick(cmd); cmd.crouch = cmd.reload = cmd.swap = cmd.melee = false; crouchPress = reloadPress = swapPress = meleePress = false; cmd.yaw = yaw; cmd.pitch = pitch; }
  }
  if (wish.aim && !wasAim) sound.aim(); wasAim = wish.aim; if (!me.alive) deathT += dt;
  if (match.phase === 'warmup') hud.count(Math.ceil(match.clock)); draw(dt, wish.lookX, wish.lookY);
}

function draw(dt: number, lookX: number, lookY: number) {
  const f = paused ? 1 : acc / TICK, L = (a: number, b: number) => a + (b - a) * f, x = L(prev.x, me.x), y = L(prev.y, me.y), z = L(prev.z, me.z), eye = L(prev.eye, me.eye), speed = Math.hypot(me.vx, me.vz);
  lift *= Math.exp(-dt * 13); shake *= Math.exp(-dt * 9); hurt = Math.max(0, hurt - dt * 1.9); const j = () => (Math.random() - 0.5) * shake * 0.006;
  // footsteps, yours and theirs
  if (me.alive && me.grounded && me.slide <= 0 && !paused) { stepped += speed * dt; if (stepped > (me.sprinting ? 2.35 : 1.75)) { stepped = 0; if (!me.crouching) sound.step(me.sprinting, me.y > 1); } }
  const a = aimOf(me), dead = me.alive ? 0 : Math.min(1, deathT * 3.2);
  if (killer && !me.alive) { const w = Math.atan2(-(killer.x - x), -(killer.z - z)); yaw += wrap(w - yaw) * Math.min(1, dt * 5); }
  cam.position.set(x, y + lift + eye * (1 - dead) + 0.32 * dead, z); cam.rotation.set((me.alive ? pitch + me.punchUp : pitch * (1 - dead) + 0.1) + j(), (me.alive ? yaw - me.punchRight : yaw) + j(), dead * 0.7 + j() * 2 - (me.alive ? ((me.vx * Math.cos(yaw) - me.vz * Math.sin(yaw)) / 4.5) * 0.011 : 0) + (me.slide > 0 ? 0.03 : 0));
  const base = baseFov(), ads = me.aim * me.aim * (3 - 2 * me.aim), open = base + (me.sprinting ? 4 : 0) + (me.slide > 0 ? 6 : 0), want = open + (me.weapon.aimFov * (view.w < view.h ? 1.18 : 1) - open) * ads; cam.fov += (want - cam.fov) * (me.aim > 0 ? 1 : Math.min(1, dt * 12)); cam.aspect = view.w / view.h; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const eyeAt = { x, y: y + eye, z }, wall = match.space.ray(eyeAt, forwardOf(a.yaw, a.pitch), 2).t; hands.update(me, dt, { x: lookX, y: lookY }, wall);

  crowd.begin();
  for (const p of match.players) {
    const g = ghosts.get(p.id); if (!g || !p.alive) continue; const px = g.px + (p.x - g.px) * f, py = g.py + (p.y - g.py) * f, pz = g.pz + (p.z - g.pz) * f, pw = g.pyaw + wrap(p.yaw - g.pyaw) * f, pp = g.ppitch + (p.pitch - g.ppitch) * f;
    g.fig.pose(p, px, py, pz, pw, pp, paused ? 0 : dt); crowd.draw(g.fig.joints, p.team === me.team ? MATE : FOE, new T.Vector3(-Math.sin(pw), 0, -Math.cos(pw))); const key = p.weapon.id + p.weapon.camo; if (g.gunId !== key) { dropGun(g.gun); g.gun = makeGun(p.weapon); g.gunId = key; } g.gun.position.copy(g.fig.gunPos); g.gun.quaternion.copy(g.fig.gunQuat);
    if (p.grounded && p.slide <= 0 && !p.crouching && !paused) { g.step += Math.hypot(p.vx, p.vz) * dt; if (g.step > (p.sprinting ? 2.35 : 1.75)) { g.step = 0; sound.step(p.sprinting, p.y > 1, p); } }
  }
  for (const c of corpses) crowd.draw(c.body.joints, c.body.accent);
  while (corpses.length && corpses[0].body.age > 9) corpses.shift();
  // guns on the ground: walk over one for ammo
  for (const d of match.drops) { let g = lying.get(d.id); if (!g) { g = makeGun({ id: d.weapon, camo: d.camo as Camo }); g.position.set(d.x, d.y + 0.05, d.z); g.rotation.set(0, d.id * 2.4, Math.PI / 2 - 0.08, 'YXZ'); lying.set(d.id, g); } g.visible = d.age < DROP_LIFE - 3 || Math.sin(d.age * 14) > -0.2; }
  for (const [id, g] of lying) if (!match.drops.some((d) => d.id === id)) { dropGun(g); lying.delete(id); }
  crowd.end();
  plates.forEach((p, i) => { const t = match.targets[i]; p.g.visible = !!t; const to = t && t.down > 0 ? Math.PI / 2 - 0.06 : 0; p.angle += (to - p.angle) * Math.min(1, dt * (to ? 16 : 7)); p.hinge.rotation.x = p.angle; });

  fx.rounds(match.rounds, paused ? 0 : dt); fx.update(paused ? 0 : dt); yard.update(clock); setEar(eyeAt, yaw);
  const low = me.alive ? Math.max(0, 1 - me.health / 60) : 0.6, lowOn = Math.min(1, low);
  hud.names(match, me, cam, view.w, view.h); hud.board(match, me, input.board); hud.scope(!!me.weapon.scope && me.aim > 0.86 && me.alive); hud.update(match, me, x, z, yaw, dt, input.device, assist.charge, view.h / 2 / Math.tan((cam.fov * Math.PI) / 360), Q.lite ? Math.min(0.8, hurt + lowOn * 0.4) : 0);
  cine(scene, cam, 0, 0, view.w, view.h, { time: clock, hurt, low: lowOn, fromX: hurtX, fromY: hurtY, expo: 1.12 });
}

/* ---------- pause and resume ---------- */
export function resume() { if (!playing) return; paused = false; hud.show(true); input.pad.classList.add('live'); input.active = true; input.release(); input.lock(); acc = 0; settle(60); }
export function pause() { if (paused || !playing || match.phase === 'over') return; paused = true; input.active = false; input.release(); input.unlock(); input.pad.classList.remove('live'); hud.show(false); onPause(); }
input.onLockLost = pause; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------- pictures of the map for the title screen and previews ---------- */
const tour = new T.PerspectiveCamera(52, 1, 0.1, 400); scene.add(tour);
const PATH: [number, number, number, number, number, number][] = [[-9, 6.8, 21.5, 0, 1.8, -1], [8, 8.5, 21, 0, 1.5, -2], [21, 4.2, 6, -4, 2.5, -3], [14, 7.5, -19, -2, 1.5, 0], [-13, 4.6, -10.5, 2, 2.6, 0]];
/** a slow camera move round the yard, behind the title */
export function flyover(t: number, dt: number) {
  clock += dt; const u = (t / 14) % PATH.length, i = Math.floor(u), f = u - i, k = f * f * (3 - 2 * f), a = PATH[i], b = PATH[(i + 1) % PATH.length], L = (n: number) => a[n] + (b[n] - a[n]) * k;
  tour.position.set(L(0), L(1), L(2)); tour.lookAt(L(3), L(4), L(5)); clearPeople(); yard.update(clock); cine(scene, tour, 0, 0, view.w, view.h, { time: clock % 10, expo: 1.08 });
}
const clearPeople = () => { crowd.begin(); crowd.end(); plates.forEach((p) => { p.g.visible = false; }); hands.root.visible = false; };
/** a still of the map, taken from the game itself */
export function snapshot(w: number, h: number): string {
  tour.position.set(-10, 7.6, 20.5); tour.lookAt(0, 1.4, -2); clearPeople(); const keep = { ...view }, out = { w, h }; if (w > keep.w) { h = Math.round((h * keep.w) / w); w = keep.w; } cine(scene, tour, 0, 0, w, h, { time: 1, expo: 1.1 });
  const c = document.createElement('canvas'), r = canvas.width / keep.w; c.width = out.w; c.height = out.h; c.getContext('2d')!.drawImage(canvas, 0, 0, Math.round(w * r), Math.round(h * r), 0, 0, out.w, out.h); return c.toDataURL('image/jpeg', 0.82);
}
warm(scene, cam);
export const tools = { cam, scene, corpses, crowd, ghosts, T, view: (y: number, p: number) => { yaw = y; pitch = p; }, cine: (c: T.PerspectiveCamera, w: number, h: number) => cine(scene, c, 0, 0, w, h, { time: 1, expo: 1.12 }) };
