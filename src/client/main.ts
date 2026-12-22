import './style.css';
import * as T from 'three';
import { R, canvas, resize, view } from '../art/renderer';
import { Q, cine, envMap, perf, poly, metal, uvBox, setQuality, settle, warm } from '../art/materials.js';
import { buildYard } from '../art/yard';
import { Corpse, Crowd, Figure } from '../art/figures';
import { Effects } from '../art/effects';
import { ViewModel } from '../art/viewmodel';
import { worldGun } from '../art/worldgun';
import { DOCKYARD } from '../sim/dockyard';
import { Match, type GameEvent } from '../sim/match';
import { Nav } from '../sim/nav';
import { Bot, EASY, NORMAL } from '../sim/bot';
import { TICK, HEALTH } from '../sim/tuning';
import { aimOf, eyeOf, forwardOf, idle, type Command, type Player } from '../sim/player';
import { wrap } from '../sim/solid';
import { Input, TOUCH } from './input';
import { Assist } from './assist';
import { Hud } from './hud';
import { Menu } from './menu';
import { settings } from './settings';
import { setEar, setVolume, sound } from './audio';

const FOE = 0xff5a2e, MATE = 0x6fb9d6;
const BOT_NAMES = ['Marlowe', 'Okafor', 'Reyes', 'Lindqvist', 'Tanaka'];

// signs are painted onto canvases, so the typeface has to be here first
await Promise.race([Promise.all(['500 20px "Saira Condensed"', '700 20px "Saira Condensed"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});

resize(); setQuality(settings.graphics === 'auto' || settings.graphics === 'lite' ? settings.graphics : +settings.graphics);
const yard = buildYard(), scene = yard.scene; scene.environment = envMap(); scene.environmentIntensity = 0.4;
const cam = new T.PerspectiveCamera(80, 1, 0.02, 400); cam.rotation.order = 'YXZ'; scene.add(cam);
const crowd = new Crowd(scene), fx = new Effects(scene), hands = new ViewModel(cam);

const match = new Match(DOCKYARD), nav = new Nav(match.space, DOCKYARD.spawns.slice(0, 1)), me = match.add('You', 0, false); let bots: Bot[] = [];
const input = new Input(canvas), assist = new Assist(), hud = new Hud(DOCKYARD, input.pad);

/* ---------- people on screen ---------- */
interface Ghost { fig: Figure; gun: T.Group; px: number; py: number; pz: number; pyaw: number; ppitch: number; step: number }
const ghosts = new Map<number, Ghost>(); const corpses: { body: Corpse; gun: T.Group }[] = []; const spareGuns: T.Group[] = [];
const pattern = worldGun();
const makeGun = () => { const g = spareGuns.pop() ?? pattern.clone(); g.visible = true; g.traverse((o) => { o.castShadow = Q.level > 1; }); scene.add(g); return g; };
const dropGun = (g: T.Group) => { g.visible = false; scene.remove(g); spareGuns.push(g); };
function setBots(n: number) {
  while (bots.length > n) { const b = bots.pop()!; match.remove(b.me); const g = ghosts.get(b.me.id); if (g) { dropGun(g.gun); ghosts.delete(b.me.id); } }
  while (bots.length < n) { const p = match.add(BOT_NAMES[bots.length], 1, true); p.id = bots.length + 1; match.events = match.events.filter((e) => e.type !== 'spawn'); bots.push(new Bot(p, match, nav, NORMAL)); ghosts.set(p.id, { fig: new Figure(), gun: makeGun(), px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, ppitch: 0, step: 0 }); }
  for (const b of bots) b.skill = settings.skill === 'easy' ? EASY : NORMAL;
}

/* ---------- practice targets: steel plates that drop and swing back up ---------- */
const plateShape = (() => { const sh = new T.Shape(); sh.moveTo(-0.23, 0.12); sh.lineTo(0.23, 0.12); sh.lineTo(0.25, 1.1); sh.quadraticCurveTo(0.25, 1.4, 0.09, 1.43); sh.absarc(0, 1.6, 0.15, -0.95, Math.PI + 0.95, false); sh.quadraticCurveTo(-0.25, 1.4, -0.25, 1.1); sh.closePath(); return new T.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); })();
const plateSteel = metal('#c9b9a0', 0.25), plateDark = poly('#22262a', 0.7), stripeShape = new T.PlaneGeometry(0.3, 0.05), stripePaint = new T.MeshBasicMaterial({ color: FOE }), baseShape = uvBox(0.6, 0.1, 0.4);
const plates = DOCKYARD.targets.map((t) => {
  const g = new T.Group(), hinge = new T.Group(), plate = new T.Mesh(plateShape, plateSteel), stripe = new T.Mesh(stripeShape, stripePaint); stripe.position.set(0, 1.02, -0.004); stripe.rotation.y = Math.PI; const base = new T.Mesh(baseShape, plateDark); base.position.y = 0.05; plate.castShadow = plate.receiveShadow = true; hinge.position.y = 0.1; plate.position.y = stripe.position.y - 1.12; stripe.position.y -= 0.1; hinge.add(plate, stripe); g.add(hinge, base); g.position.set(t.x, t.y, t.z); g.rotation.y = t.yaw; scene.add(g); return { g, hinge, angle: 0 };
});

/* ---------- state for this device ---------- */
let yaw = me.yaw, pitch = 0, acc = 0, last = performance.now(), hurt = 0, hurtX = 0, hurtY = 0, lift = 0, shake = 0, stepped = 0, killer: Player | null = null, deathT = 0, auto = false, crouchPress = false, reloadPress = false, wasAim = false, clock = 0, paused = true;
const prev = { x: me.x, y: me.y, z: me.z, eye: me.eye };
const remember = () => { Object.assign(prev, { x: me.x, y: me.y, z: me.z, eye: me.eye }); for (const p of match.players) { const g = ghosts.get(p.id); if (g) Object.assign(g, { px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, ppitch: p.pitch }); } };

function handle(e: GameEvent) {
  if (e.type === 'move') {
    const p = match.get(e.who); if (!p) return; const mine = p === me, at = mine ? undefined : p;
    if (e.what === 'jump') sound.jump(at); else if (e.what === 'land' || e.what === 'hardland') { sound.land(e.what === 'hardland', at); if (mine) hands.land(e.what === 'hardland'); } else if (e.what === 'slide') sound.slide(at); else if (e.what === 'mantle') sound.mantle(at); else if (e.what === 'reload') sound.reload(p.weapon.reload, at); else if (mine && e.what === 'winded') sound.winded(); else if (mine && e.what === 'dry') sound.dry();
  } else if (e.type === 'shot') {
    const p = match.get(e.who); if (!p) return; const mine = p === me; const wall = e.hit === 'world', near = wall ? match.space.ray(eyeOf(p), dirTo(eyeOf(p), e.to)).solid?.kind ?? 'ground' : '';
    if (mine) { sound.shot(); hands.fire(); shake = Math.min(1, shake + 0.32); fx.tracer({ x: hands.muzzle.x, y: hands.muzzle.y, z: hands.muzzle.z }, e.to); const c = Math.cos(yaw), s = Math.sin(yaw); fx.shell({ x: me.x + c * 0.16 - s * 0.32, y: me.y + me.eye - 0.1, z: me.z - s * 0.16 - c * 0.32 }, yaw, me.y); }
    else { const g = ghosts.get(p.id), m = g ? new T.Vector3(0, 0.012, -0.62).applyQuaternion(g.fig.gunQuat).add(g.fig.gunPos) : new T.Vector3(e.from.x, e.from.y, e.from.z); sound.shot(m); fx.tracer(m, e.to); fx.smoke(m, 0.12, 0.3, 0.05, '#ffd9a0', 1, 0); if (p.team !== me.team) hud.ping(p, match.time); if (me.alive && e.hit !== 'player' && passes(e.from, e.to, cam.position) < 1.3) sound.whiz(); }
    if (wall) { fx.impact(e.to, e.normal, near); sound.impact(e.to, near); } else if (e.hit === 'player' || e.hit === 'target') fx.body(e.to, dirTo(e.from, e.to), false); if (e.hit === 'target') sound.target(e.to);
  } else if (e.type === 'hit' && e.by === me.id) { hud.hit(e.kill && !e.target); if (e.kill && !e.target) sound.kill(); else sound.hit(e.head); }
  else if (e.type === 'hurt' && e.who === me.id) { sound.hurt(); hurt = Math.min(1, hurt + 0.3 + e.amount / 90); const a = Math.atan2(-(e.from.x - me.x), -(e.from.z - me.z)) - yaw; hurtX = -Math.sin(a); hurtY = Math.cos(a) * 0.75; shake = Math.min(1, shake + 0.35); }
  else if (e.type === 'hurt') ghosts.get(e.who)?.fig.flinch();
  else if (e.type === 'kill') {
    const who = match.get(e.who), by = match.get(e.by); if (!who || !by) return; hud.kill(by, who, e.weapon, e.head);
    if (who === me) { killer = by; deathT = 0; sound.died(); input.stopAiming(); hud.say(`${by.name} got you`, HEALTH.respawn - 0.3); }
    else { const g = ghosts.get(who.id); if (g) { corpses.push({ body: new Corpse(g.fig.joints, who.team === me.team ? MATE : FOE, { x: who.vx, y: who.vy, z: who.vz }, e.dir, e.head), gun: makeGun() }); g.gun.visible = false; while (corpses.length > 6) dropGun(corpses.shift()!.gun); } }
  } else if (e.type === 'spawn') {
    const p = match.get(e.who); if (!p) return; if (p === me) { yaw = me.yaw; pitch = 0; hurt = 0; lift = 0; killer = null; input.stopAiming(); assist.reset(); hands.draw(); Object.assign(prev, { x: me.x, y: me.y, z: me.z, eye: me.eye }); } else { const g = ghosts.get(p.id); if (g) { g.gun.visible = true; g.fig = new Figure(); Object.assign(g, { px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, ppitch: 0 }); } }
  }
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

function advance(dt: number) {
  clock += dt; const zoom = 1 + (Math.tan((me.weapon.aimFov * Math.PI) / 360) / Math.tan((baseFov() * Math.PI) / 360) - 1) * me.aim, wish = input.poll(dt, zoom);
  if (input.take('pause')) { if (paused) start(); else pause(); }
  if (input.take('crouch')) crouchPress = true; if (input.take('reload')) reloadPress = true; if (input.take('gear')) { hud.empty('gear'); sound.nope(); } if (input.take('equipment')) { hud.empty('equipment'); sound.nope(); }
  auto = assist.apply(wish, input.device, match, me, dt, settings.autoFire);
  if (me.alive) { yaw = wrap(yaw - wish.lookX); pitch = Math.max(-1.45, Math.min(1.45, pitch - wish.lookY)); }
  if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) { yaw = me.yaw; pitch = 0; }
  if (!paused) {
    acc = Math.min(acc + dt, 0.12); const cmd: Command = { ...idle(yaw, pitch), forward: wish.forward, right: wish.right, jump: wish.jump, sprint: wish.sprint, aim: wish.aim, fire: wish.fire || auto, assisted: auto && !wish.fire, reload: reloadPress, crouch: crouchPress };
    while (acc >= TICK) { acc -= TICK; tick(cmd); cmd.crouch = cmd.reload = false; crouchPress = reloadPress = false; cmd.yaw = yaw; cmd.pitch = pitch; }
  }
  if (wish.aim && !wasAim) sound.aim(); wasAim = wish.aim; if (!me.alive) deathT += dt;
  draw(dt, wish.lookX, wish.lookY);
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
    g.fig.pose(p, px, py, pz, pw, pp, paused ? 0 : dt); crowd.draw(g.fig.joints, p.team === me.team ? MATE : FOE, new T.Vector3(-Math.sin(pw), 0, -Math.cos(pw))); g.gun.position.copy(g.fig.gunPos); g.gun.quaternion.copy(g.fig.gunQuat);
    if (p.grounded && p.slide <= 0 && !p.crouching && !paused) { g.step += Math.hypot(p.vx, p.vz) * dt; if (g.step > (p.sprinting ? 2.35 : 1.75)) { g.step = 0; sound.step(p.sprinting, p.y > 1, p); } }
  }
  for (const c of corpses) { crowd.draw(c.body.joints, c.body.accent); const h = c.body.joints[8], e = c.body.joints[6]; c.gun.position.copy(h); c.gun.lookAt(h.x * 2 - e.x, h.y * 2 - e.y, h.z * 2 - e.z); c.gun.rotateY(Math.PI); }
  while (corpses.length && corpses[0].body.age > 9) dropGun(corpses.shift()!.gun);
  crowd.end();
  plates.forEach((p, i) => { const t = match.targets[i]; p.g.visible = !!t; const to = t && t.down > 0 ? Math.PI / 2 - 0.06 : 0; p.angle += (to - p.angle) * Math.min(1, dt * (to ? 16 : 7)); p.hinge.rotation.x = p.angle; });

  fx.update(paused ? 0 : dt); yard.update(clock); setEar(eyeAt, yaw);
  const low = me.alive ? Math.max(0, 1 - me.health / 60) : 0.6, lowOn = Math.min(1, low);
  hud.update(match, me, x, z, yaw, dt, input.device, assist.charge, view.h / 2 / Math.tan((cam.fov * Math.PI) / 360), Q.lite ? Math.min(0.8, hurt + lowOn * 0.4) : 0);
  cine(scene, cam, 0, 0, view.w, view.h, { time: clock, hurt, low: lowOn, fromX: hurtX, fromY: hurtY, expo: 1.12 });
}

/* ---------- start, pause, resize ---------- */
function start() { if (!paused) return; paused = false; menu.hide(); hud.show(true); input.pad.classList.add('live'); input.active = true; input.release(); input.lock(); acc = 0; settle(60); if (!begun) { begun = true; hud.title(DOCKYARD.name); } }
function pause() { if (paused) return; paused = true; input.active = false; input.release(); input.unlock(); input.pad.classList.remove('live'); hud.show(false); menu.show(true); }
let begun = false;
const menu = new Menu(start, (k) => {
  if (k === 'volume') setVolume(settings.volume); if (k === 'bots' || k === 'skill') { setBots(settings.bots); hud.reset(); } if (k === 'targets') match.setTargets(settings.targets);
  if (k === 'graphics') { const g = settings.graphics; setQuality(g === 'auto' || g === 'lite' ? g : +g); warm(scene, cam); }
});
input.onLockLost = pause; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('resize', () => { resize(); settle(30); }); addEventListener('orientationchange', () => setTimeout(resize, 250));
document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault());

setVolume(settings.volume); setBots(settings.bots); match.setTargets(settings.targets); match.events = []; yaw = me.yaw; remember(); menu.show(false); if (TOUCH) hud.root.classList.add('touching');
warm(scene, cam);
function frame(now: number) { const raw = (now - last) / 1000; last = now; perf(raw); advance(Math.min(0.05, Math.max(0, raw))); if (running) requestAnimationFrame(frame); }
let running = true; requestAnimationFrame((t) => { last = t; frame(t); document.getElementById('boot')?.remove(); });

// ?debug opens a door for the automated tests: stop the clock, step it by hand, look anywhere
if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __gear: { match, me, bots, ghosts, cam, scene, Q, R, input, start, pause, stop: () => { running = false; }, advance, view: (y: number, p: number) => { yaw = y; pitch = p; }, corpses, crowd, hud, T, cine: (c: T.Camera, w: number, h: number) => cine(scene, c, 0, 0, w, h, { time: 1, expo: 1.12 }) } });
