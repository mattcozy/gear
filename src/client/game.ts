// One match on this device: draws it, plays its sound, and feeds it your controls. The screens around it live in ui/.
import * as T from 'three';
import { rumble } from './rumble';
import { R, canvas, everyRenderer, renew, resize, view } from '../art/renderer';
import { MAXL, Q, cine, envMap, poly, metal, uvBox, setQuality, relevel, settle, warm, forgetEnv } from '../art/materials.js';
import { buildWorld, dropWorld, type World } from '../art/worlds';
import { itemModel, shards } from '../art/items';
import { Smoke } from '../art/smoke';
import { anchorModel, cable, coverMark, jacketModel } from '../art/gearview';
import { Corpse, Crowd, Figure } from '../art/figures';
import { Effects } from '../art/effects';
import { ViewModel } from '../art/viewmodel';
import { forgetGuns, heldOf, holdOf, laserAt, LaserLine, muzzleAt, worldGun } from '../art/armory';
import { has as fitted, type PartId } from '../sim/parts';
import { OPERATORS, operatorOf, type OperatorId } from '../art/operators';
import { MAPS, mapOf, type GameMap } from '../sim/maps';
import { BOT_GEAR, AUG, EQUIPMENT, botStreaks, kitOf, type EquipId, type Kit } from '../sim/kit';
import { wearing } from '../sim/gear';
import { DROP_LIFE, Match, type GameEvent, type Rules } from '../sim/match';
import { BLADE, CAMOS, PISTOL, PRIMARIES, withCamo, type Camo, type Weapon } from '../sim/weapons';
import { Nav, navOf } from '../sim/nav';
import { Bot, EASY, NORMAL, outfit } from '../sim/bot';
import { Hunter } from '../sim/bot_insanity';
import { InsanityView, TAKEN, bodyOf } from './insanityview';
import { BREEDS, BREED_LIST, HANDED, SHELF } from '../sim/insanity';
import { MOVE, TICK } from '../sim/tuning';
import { aimFovOf, aimOf, forwardOf, has, idle, type Command, type Player } from '../sim/player';
import { wrap } from '../sim/solid';
import { Input } from './input';
import { Assist } from './assist';
import { OneButton } from './onebutton';
import { Hud } from './hud';
import { Takeover } from './takeover';
import { Senses } from './senses';
import { cold, machines, traceOf } from '../sim/augments';
import { STREAKS, STRIKE_KINDS, SX, streakOf, type Strike, type StreakId } from '../sim/streaks';
import { animateStrike, heatMark, placeMark, setMark, strikeModel } from '../art/strikes';
import { callTime } from '../art/callin';
import { save, settings } from './settings';
import { room, type Began } from '../net/room';
import type { NetClient } from '../net/client';
import { Eyes, Pace, farOff } from '../net/pace';
import { readKit, type Seat } from '../net/people';
import { setEar, sound } from './audio';
import { GearFx } from './gearfx';
import { forgetDoubles } from '../art/doubles';
import { meleeOn, profile, tintOn } from './profile';
import { worn } from '../sim/cases';
import { LadderView } from './ladderview';
import { UpgradeView } from './upgradeview';
import { RUNGS, TOP } from '../sim/ladder';
import { LockView } from './lockview';
import { MODE_NAMES } from '../sim/lobby';
import { cue, hush, opening } from './music';
import { fall, falls, lent, note, tell, trail } from './lent';
import { lean, small } from './small';

const TAKEN_RED = 0xff2412, FOE = 0xff5a2e, MATE = 0x6fb9d6;

/* ---------- once, when the page opens ---------- */
// signs are painted onto canvases, so the typeface has to be here first
await Promise.race([Promise.all(['500 20px "Saira Condensed"', '700 20px "Saira Condensed"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});

resize(); setQuality(settings.graphics === 'auto' || settings.graphics === 'lite' ? settings.graphics : +settings.graphics);
let gm: GameMap = MAPS[0], world: World = buildWorld(gm.id), scene = world.scene;
/** people, effects and your hands: this moves from map to map */
const stage = new T.Group(), cam = new T.PerspectiveCamera(80, 1, 0.02, 400); cam.rotation.order = 'YXZ'; stage.add(cam);
const crowd = new Crowd(stage, Q.level > 1), fx = new Effects(stage), hands = new ViewModel(cam), smoke = new Smoke(); stage.add(smoke.root);
const settle_ = () => { scene.environment = envMap(); scene.environmentIntensity = world.env; scene.add(stage); }; settle_();

const navFor = (m: GameMap): Nav => navOf(m, new Match(m).space, m.spawns.slice(0, 1));
export const input = new Input(canvas); const assist = new Assist(), thumbs = new OneButton(); export const hud = new Hud(gm, input.pad); hud.btn = input.btn; const takeover = new Takeover(hud.root); const senses = new Senses(stage, hud.root);
/** Lockout's servers, key and screen */
const lockup = new LockView(stage, fx, hud); hud.onRadar = (g, m, p, x, z, a) => lockup.radar(g, m, p, x, z, a); lockup.canFirst = (p) => !Q.lite && hands.holds(p.weapon);
/** first round, and names over the door */
/** steel walkways underfoot. Everywhere else upstairs is wood, tile or carpet */
const decks = (y: number) => (y > 1 && gm.id === 'dockyard') || (y > 0.7 && gm.id === 'lastcall');
const climb = new LadderView(hud), ups = new UpgradeView(hud), insane = new InsanityView(stage, fx, hud); hud.onRadar = (g, m, p, x, z, a) => { lockup.radar(g, m, p, x, z, a); insane.radar(g, m); };
const opened = (r: Rules) => { lockup.begin(match); climb.begin(match); ups.begin(match); insane.begin(match); if (match.insanity) { sound.insaneReady(); hands.ready([PISTOL, ...SHELF]); for (const g of HANDED) hands.gear.ready(g, me); } if (match.ladder) hands.ready(RUNGS.slice(0, TOP).flatMap((k) => k.guns)); /* every loadout Upgrade will hand out is known before it starts: build them all now */ if (match.upgrade) { hands.ready(match.upgrade.rolls.map((u) => u.gun)); for (const g of new Set(match.upgrade.rolls.map((u) => u.gear))) hands.gear.ready(g, me); } if (match.lock) { if (!Q.lite) hands.ready(match.players.filter((p) => p !== me && p.team === me.team).flatMap((p) => p.kit.guns)); } hud.title(gm.name, r.mode === 'practice' ? 'Practice' : r.mode === 'insanity' ? 'Insanity. Keep the combo alive.' : match.ladder ? `${MODE_NAMES.ladder}. A new gun for every kill` : match.upgrade ? `${MODE_NAMES.upgrade}. A new loadout every 30 seconds. First to ${r.limit}.` : `${MODE_NAMES[r.mode]}. First to ${r.limit}${r.mode === 'lockout' ? ' rounds' : ''}.`); };
/** set while the match is online: `match` is then this device's copy of the host's */
let net: NetClient | null = null;
let match = new Match(gm), me: Player = match.add('You', 0, false), bots: (Bot | Hunter)[] = [];

/* ---------- people on screen ---------- */
interface Ghost { op: OperatorId; /** from GEAR Cases: which of the operator's skins, and their name colour */ skin: number; tint: string; fig: Figure; gun: T.Group; /** Dual wield: the one in their left hand, and which fired last */ gun2: T.Group | null; side: number; gunId: string; px: number; py: number; pz: number; pyaw: number; ppitch: number; step: number; beam?: LaserLine; bipod?: number }
const ghosts = new Map<number, Ghost>(); hud.tint = (p) => (p === me ? tintOn() : ghosts.get(p.id)?.tint ?? ''); /** who your last hit landed on */ let struckFig: Figure | undefined; const corpses: { body: Corpse; skin: number }[] = [], lying = new Map<number, T.Group>(), litter = new Map<number, T.Object3D>();
const gunKey = (w: { id: string; camo: Camo; parts?: readonly PartId[] }) => w.id + w.camo + (w.parts?.join() ?? ''), makeGun = (w: { id: string; camo: Camo; parts?: readonly PartId[] }) => { const g = worldGun(w.id, w.camo, w.parts); g.traverse((o) => { o.castShadow = Q.level > 1; }); stage.add(g); return g; };
const dropGun = (g: T.Group) => { stage.remove(g); }, twinOf = (w: { id: string; camo: Camo; parts?: readonly PartId[] }) => (w.parts?.includes('dual') ? makeGun(w) : null), dropGuns = (g: Ghost) => { dropGun(g.gun); if (g.gun2) dropGun(g.gun2); };
/** laser beams for the people around you: made with the match, handed out as they are needed */
const beams: LaserLine[] = Array.from({ length: 8 }, () => { const b = new LaserLine(true); b.hide(); return b; });
const ghostOf = (p: Player, op: OperatorId, skin = 0, tint = ''): Ghost => ({ op, skin, tint, fig: new Figure(), gun: makeGun(p.weapon), gun2: twinOf(p.weapon), side: 1, gunId: gunKey(p.weapon), px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, ppitch: 0, step: 0 });

/** how many enemies this device can carry in Insanity. The lightest setting never holds more soldiers than a normal match */
export const crowdFor = () => (Q.lite ? 7 : MAXL < 2 ? 10 : Q.level > 1 ? 16 : 14);
/** who is playing, on which side, and by which rules */
export interface Setup { map: string; rules: Rules; you: { name: string; team: number; kit: Kit }; others: { name: string; team: number }[]; skill: 'easy' | 'normal'; targets: boolean }
export let onOver: (m: Match, me: Player) => void = () => {}; export const whenOver = (f: typeof onOver) => { onOver = f; };
export let onPause: () => void = () => {}; export const whenPaused = (f: () => void) => { onPause = f; };

/** bots each bring a random gun in a random camo, and something to throw. They leave the launcher alone: it needs arcs and corners. */
const any = <X>(a: readonly X[]) => a[Math.floor(Math.random() * a.length)];
const botGun = (w: Weapon) => (w.camo === 'issue' && Math.random() < 0.45 ? w : withCamo(w, any(CAMOS)[0]));
const botKit = (): Kit => kitOf([botGun(any(PRIMARIES.filter((w) => !w.blast))), PISTOL], any(['frag', 'frag', 'flash', 'thermite', 'smoke', 'digi'] as EquipId[]), [], any(BOT_GEAR), botStreaks(Math.random));

/** swap the world. Slow (a second or so), so show a loading screen first. */
export function loadMap(id: string) {
  if (gm.id === id) return; note('map ' + id); end(); const old = small ? null : world; scene.remove(stage); /* a console never holds two maps at once */ if (small) { dropWorld(world); world = null as never; scene = null as never; } gm = mapOf(id); world = buildWorld(id); scene = world.scene; if (small) lean(scene); settle_(); if (old) dropWorld(old); navFor(gm); hud.setMap(gm); placePlates(); warm(scene, cam); settle(60);
}
export const mapNow = () => gm.id;
const here = () => OPERATORS.filter((o) => crowd.ready(o.id).loaded);
export const soldiersHere = () => here().length === OPERATORS.length;
/** wait for the soldiers to download, but never for ever */
export async function soldiers(most = 12000) { const t = performance.now(); while (!soldiersHere() && (performance.now() - t < most || !here().length)) { if (performance.now() - t > most * 4) break; await new Promise((f) => setTimeout(f, 80)); } }

export function begin(s: Setup) {
  relevel(); loadMap(s.map); end(); net = null; const nav = navFor(gm); match = new Match(gm, Math.random, s.rules); me = match.add(s.you.name, s.you.team, false, s.you.kit); bots = [];
  // everyone in a match gets someone different until the six run out
  const cast: OperatorId[] = []; while (cast.length < s.others.length) cast.push(...(here().length ? here() : OPERATORS).map((o) => o.id).sort(() => Math.random() - 0.5)); for (const o of OPERATORS) crowd.ready(o.id);
  if (match.insanity) for (let i = 0; i < match.insanity.cap; i++) { const p = match.add('Enemy', 1, true); bots.push(new Hunter(p, match, nav)); ghosts.set(p.id, ghostOf(p, 'static', TAKEN)); }
  for (const o of s.others) { const p = match.add(o.name, o.team, true, outfit(botKit(), s.skill, match.random)); bots.push(new Bot(p, match, nav, s.skill === 'easy' ? EASY : NORMAL)); /* computer players dress up too, now and then */ ghosts.set(p.id, ghostOf(p, cast.pop()!, Math.random() < 0.4 ? 1 + Math.floor(Math.random() * 5) : 0)); }
  match.setTargets(s.targets); match.events = []; hud.reset(me.team, s.rules); gunKills = {}; yaw = me.yaw; pitch = 0; hurt = shake = 0; pace.reset(); tapFire = tapJump = false; killer = null; shownOver = false; remember(); eyes.reset(me); playing = true; hands.ready(s.you.kit.guns); hands.melee(meleeOn()); hands.forget(); hands.gear.ready(s.you.kit.gear, me); hands.draw(); opened(s.rules); rehearse(); resume(); closing = false; if (match.phase === 'warmup' || match.lock) opening(match.clock);
}
/** a match with other people. The room feeds it; everything drawn is the same */
export function beginOnline(b: Began) {
  relevel(); loadMap(b.map); end(); net = b.client; net.onFix = (_, life, by) => { if (life) eyes.reset(me); else eyes.shift(by); }; match = net.match; me = net.me; bots = []; for (const o of OPERATORS) crowd.ready(o.id); people(b.seats);
  match.events = []; hud.reset(me.team, b.rules); gunKills = {}; yaw = me.yaw; pitch = 0; hurt = shake = 0; pace.reset(); tapFire = tapJump = false; killer = null; shownOver = false; remember(); eyes.reset(me); playing = true; hands.ready(me.kit.guns); hands.melee(meleeOn()); hands.forget(); hands.gear.ready(me.kit.gear, me); hands.draw(); opened(b.rules); rehearse(); resume(); closing = false; if (match.phase === 'warmup') opening(match.clock);
}
/** give everyone a body. Again whenever someone comes or goes */
export function people(seats: Seat[]) {
  if (!net) return; const used = new Set(seats.map((s) => worn(s.op).op).filter(Boolean)), spare = OPERATORS.map((o) => o.id).filter((o) => !used.has(o)), from = spare.length ? spare : OPERATORS.map((o) => o.id);
  for (const [id, g] of ghosts) if (!seats.some((s) => s.id === id)) { dropGuns(g); ghosts.delete(id); }
  for (const s of seats) { const p = match.get(s.id); if (!p || p === me) continue; const w = worn(s.op), op = OPERATORS.find((o) => o.id === w.op)?.id ?? from[s.id % from.length], g = ghosts.get(s.id); if (g) Object.assign(g, { op, skin: w.skin, tint: w.name }); else ghosts.set(s.id, ghostOf(p, op, w.skin, w.name)); if (playing) for (const w of readKit(s.kit, true).guns) worldGun(w.id, w.camo, w.parts); }
}
room.onSeats = people;
/** the host has called time */
export function finish() { if (net && playing) handle({ type: 'phase', phase: 'over' }); }
export function end() { lockup.end(); climb.end(); ups.end(); insane.end(); for (const b of beams) b.hide(); if (playing && match.phase !== 'over') hush(); playing = false; paused = true; input.active = false; input.release(true); input.unlock(); input.pad.classList.remove('live'); hud.show(false); for (const g of ghosts.values()) dropGuns(g); ghosts.clear(); corpses.length = 0; for (const g of lying.values()) dropGun(g); lying.clear(); for (const o of litter.values()) stage.remove(o); litter.clear(); clearGear(); fx.rounds([], 0); forgetGuns(); }
/** a loadout picked mid-match arrives with your next life */
export function kitNext(k: Kit) { if (!net) me.nextKit = k; hands.ready(k.guns); hands.gear.ready(k.gear, { ...me, kit: k }); rehearse(); hands.hold(me.weapon.id, me.weapon.camo, me.weapon.parts ?? []); }
/** the host's choices saved on this device */
export const lastSetup = () => settings.setup;
/** kills with each gun this match, by gun: what attachments are earned with */
export let gunKills: Record<string, number> = {};
export const unlocked = (name: string) => { sound.ui(); hud.say(`Earned: ${name}`, 3.5); };
export const state = () => ({ match, me, bots, playing, paused });

/* ---------- practice targets: steel plates that drop and swing back up ---------- */
const plateShape = (() => { const sh = new T.Shape(); sh.moveTo(-0.23, 0.12); sh.lineTo(0.23, 0.12); sh.lineTo(0.25, 1.1); sh.quadraticCurveTo(0.25, 1.4, 0.09, 1.43); sh.absarc(0, 1.6, 0.15, -0.95, Math.PI + 0.95, false); sh.quadraticCurveTo(-0.25, 1.4, -0.25, 1.1); sh.closePath(); return new T.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); })();
const plateSteel = metal('#c9b9a0', 0.25), plateDark = poly('#22262a', 0.7), stripeShape = new T.PlaneGeometry(0.3, 0.05), stripePaint = new T.MeshBasicMaterial({ color: FOE }), baseShape = uvBox(0.6, 0.1, 0.4);
const plates = Array.from({ length: Math.max(...MAPS.map((m) => m.targets.length)) }, () => {
  const g = new T.Group(), hinge = new T.Group(), plate = new T.Mesh(plateShape, plateSteel), stripe = new T.Mesh(stripeShape, stripePaint); stripe.position.set(0, 1.02, -0.004); stripe.rotation.y = Math.PI; const base = new T.Mesh(baseShape, plateDark); base.position.y = 0.05; plate.castShadow = plate.receiveShadow = true; hinge.position.y = 0.1; plate.position.y = stripe.position.y - 1.12; stripe.position.y -= 0.1; hinge.add(plate, stripe); g.add(hinge, base); stage.add(g); return { g, hinge, angle: 0 };
});

const placePlates = () => plates.forEach((p, i) => { const t = gm.targets[i]; if (t) { p.g.position.set(t.x, t.y, t.z); p.g.rotation.y = t.yaw; } }); placePlates();

/* ---------- state for this device ---------- */
let closing = false, streakPress = 0, splitHeld = false, fireLock = false, playing = false, shownOver = false, swapPress = false, meleePress = false, gearPress = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.2 : 1; let tipR = 0, slideR = 0;
/** your eyes, and the clock the rules run on, between one tick and the next */
let padHeld = 0; const pace = new Pace(), eyes = new Eyes(); /** pressed since the last tick, even if it was let go again before one came */ let tapFire = false, tapJump = false;
let yaw = me.yaw, pitch = 0, hurt = 0, hurtX = 0, hurtY = 0, shake = 0, stepped = 0, killer: Player | null = null, deathT = 0, auto = false, knifePress = false, crouchPress = false, reloadPress = false, wasAim = false, clock = 0, paused = true;
const remember = () => { for (const s of match.strikes.list) { const g = flown.get(s.id); if (g) Object.assign(g, { x: s.x, y: s.y, z: s.z }); } eyes.remember(me); for (const p of match.players) { const g = ghosts.get(p.id); if (g) Object.assign(g, { px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, ppitch: p.pitch }); } };

/** the six newer GEAR, on everybody */
const kitfx = new GearFx(stage, fx, crowd), seenBy = () => ({ match, me, body: (id: number) => ghosts.get(id), op: (id: number) => ghosts.get(id)?.op ?? (operatorOf(profile.operator).id as OperatorId), colour: (p: Player) => (p.team === me.team ? MATE : FOE), cam, hands, clock, calm, shake: (n: number) => { shake = Math.min(2.2, shake + n); } }); hands.calm = calm;
function handle(e: GameEvent) {
  kitfx.event(e, seenBy()); if (e.type === 'lock') return lockup.event(e, match, me); if (e.type === 'ladder') return climb.event(e, match, me); if (e.type === 'upgrade') return ups.event(e, match); if (e.type === 'insanity') return insane.event(e, match); if (e.type === 'medal') { if (e.who === me.id && !match.insanity) hud.paid([e.medal], e.points); return; }
  if (e.type === 'smoke') sound.device('smoke_pop', e.at);
  if (e.type === 'arm') { const p = match.get(e.who); if (p && p.team !== me.team) heardAt(p); }
  else if (e.type === 'double' && e.what === 'shot') { const p = match.get(e.who); if (p && p.team !== me.team) hud.ping({ ...p, id: 1000 + p.id, x: e.from.x, z: e.from.z }, match.time); }
  else if (e.type === 'double' && e.what === 'down' && e.who === me.id && e.by >= 0 && e.by !== me.id) { const by = match.get(e.by); if (by) hud.say(`${by.name} fell for your double`, 1.8); }
  if (e.type === 'move') {
    const p = match.get(e.who); if (!p) return; const mine = p === me, at = mine ? undefined : p;
    if (e.what === 'rig') sound.rig(p.kit.gear, at);
    else if (e.what === 'geared') { sound.geared(p.kit.gear, at); /* it switching on is something everyone sees: a cold flash of sparks off the suit */ if (p.id !== me.id) { fx.spray({ x: p.x, y: p.y + 1.15, z: p.z }, 22, '#9fe0ff', 2.4, 0.45, { x: 0, y: 0.45, z: 0 }, 1.5); fx.smoke({ x: p.x, y: p.y + 1.1, z: p.z }, 0.2, 1.1, 0.3, '#7fd0ff', 0.5, 0.3); } if (p.kit.gear === 'stick') dropJacket(p); }
    else if (e.what === 'gearoff') { if (mine && me.alive) sound.gearoff(); }
    else if (e.what === 'softland') { if (mine) hands.land(false); } else if (e.what === 'pump') { if (mine) { sound.pump(); beatT = 0; } }
    else if (e.what === 'boost') sound.boost(at); else if (e.what === 'roll') { sound.roll(at); fx.ring(p, '#9a9488', 0.7); } else if (e.what === 'leap') { sound.spring(at); sound.unstick(at); fx.ring(p, '#8d9a8a', 0.9); if (mine) shake = Math.min(1.2, shake + 0.3); }
    else if (e.what === 'stick') { sound.stick(at); if (mine) { shake = Math.min(1.4, shake + 0.35); } } else if (e.what === 'unstick') sound.unstick(at);
    else if (e.what === 'snap') { sound.reel(at); fx.ring(p, '#9a9488', 0.8); } else if (e.what === 'snapped') { sound.snapped(at); fx.ring(p, '#9a9488', 1); if (mine) { shake = Math.min(1.4, shake + 0.6); hands.land(true); } }
    else if (e.what === 'thud') { sound.thud(at); fx.ring({ x: p.x, y: p.y + 0.8, z: p.z }, '#b5b0a4', 0.8); if (mine) shake = Math.min(2.2, shake + 1.4); }
    else if (e.what === 'jump') { if (wearing(p, 'boots')) { sound.spring(at); fx.ring(p, '#a29b8c', 1.1); fx.spray(p, 14, '#ffb45c', 3, 0.35, { x: 0, y: 0.4, z: 0 }); if (mine) shake = Math.min(1.4, shake + 0.3); } else sound.jump(at); } else if (e.what === 'land' || e.what === 'hardland') { sound.land(e.what === 'hardland', at); if (mine) hands.land(e.what === 'hardland'); } else if (e.what === 'slide') sound.slide(at); else if (e.what === 'mantle') sound.mantle(at); else if (e.what === 'rung') sound.step(false, true, at); else if (e.what === 'ready') { if (mine) sound.pin(); } else if (e.what === 'reload') sound.reload(p.reloadAll, at, heldOf(p.weapon).reload, heldOf(p.weapon)[p.ammo ? 'cues' : 'cuesEmpty']); else if (e.what === 'knife') sound.knife(at); else if (mine && e.what === 'winded') sound.winded(); else if (mine && e.what === 'dry') sound.dry(); else if (mine && e.what === 'swap') { sound.swap(); assist.reset(); }
  } else if (e.type === 'shot') {
    const p = match.get(e.who); if (!p) return; const mine = p === me, w = p.weapon, H = holdOf(w.id); sound.shoot(w.id, mine ? undefined : p, fitted(w, 'silencer')); let whiz = false;
    if (mine) { hands.fire(); shake = Math.min(1.4, shake + 0.3 * H.kick); if (H.reload !== 'break' && H.reload !== 'rig') { const c = Math.cos(yaw), s = Math.sin(yaw); fx.shell({ x: me.x + c * 0.16 - s * 0.32, y: me.y + me.eye - 0.1, z: me.z - s * 0.16 - c * 0.32 }, yaw, me.y); } }
    const g = ghosts.get(p.id); if (g) g.side = g.gun2 && p.guard <= 0 ? 1 - g.side : 0; const m = mine ? hands.muzzle.clone() : g ? new T.Vector3(...(muzzleAt(w) as [number, number, number])).applyQuaternion(g.side ? g.fig.gun2Quat : g.fig.gunQuat).add(g.side ? g.fig.gun2Pos : g.fig.gunPos) : new T.Vector3(e.from.x, e.from.y, e.from.z);
    if (w.id === 'hammer50') fx.sides(m, mine ? yaw : p.yaw, p.y);
    if (!mine) { if (!w.silenced) { fx.smoke(m, 0.12, w.pellets ? 0.5 : 0.3, 0.05, '#ffd9a0', 1, 0); if (p.team !== me.team) heardAt(p, match.time, fitted(w, 'brake')); } if (p.team !== me.team && me.alive && has(me, 'trace')) { const to = traceOf(me, e.from, e.impacts); if (to && match.sees(cam.position, e.from)) senses.trace({ ...e.from, y: e.from.y - 0.14 }, to, AUG.trace.time); } }
    // silenced guns leave no tracer to follow back, and a shell only needs a few. A bullet's marks are in the order it made them: its streak goes to the last, by way of the first
    const N = e.impacts.length, end = e.impacts[N - 1], first = e.impacts[0], shells = w.pellets ?? 1, seenFrom = cam.position; if (end && !w.pellets && (!w.silenced || mine)) fx.tracer(m, end.to, N > 1 ? first.to : undefined);
    const big = w.category === 'Sniper' ? 1.35 : w.pellets ? 0.6 : w.category === 'Pistol' || w.category === 'SMG' ? 0.85 : 1, through = e.impacts.some((q) => q.out); let knocks = 2, gaveWay = false, /* Ultra-Light spends no more on a shot than it did when bullets stopped, and spends it on the marks you can see */ left = Q.lite ? e.impacts.reduce((n, q, i) => n + +(i < shells && q.hit === 'world'), 0) : 99;
    e.impacts.forEach((q, i) => {
      if (w.pellets && i < shells && i % 3 === 0 && (!w.silenced || mine)) fx.tracer(m, q.to);
      if (q.hit === 'world') {
        if (Q.lite && ((q.to.x - seenFrom.x) * q.normal.x + (q.to.y - seenFrom.y) * q.normal.y + (q.to.z - seenFrom.z) * q.normal.z > 0 || left-- <= 0)) fx.hole(q.to, q.normal); else if (!through || Q.lite) fx.impact(q.to, q.normal, q.kind); else fx.through(q.to, q.normal, dirTo(e.from, q.to), q.kind, !!q.out, big, roomFor(q.to, q.normal), match.space.floor(q.to.x + q.normal.x * 0.3, q.to.y, q.to.z + q.normal.z * 0.3));
        if (q.out && !gaveWay && knocks > 0) { gaveWay = true; knocks--; sound.exit(q.to, q.kind); } else if (!q.out && knocks > (through && !gaveWay ? 1 : 0)) { knocks--; sound.impact(q.to, q.kind); }
      } else if (q.hit === 'shield' || q.hit === 'double') { /* gearfx answers for these */ if (mine && q.hit === 'shield' && i === 0) { hud.hit(false, false, true); sound.hit(false, true); } } else if (q.hit !== 'sky' && (i % 3 === 0 || !w.pellets)) { if (q.hit === 'player') fx.flesh(q.to, dirTo(e.from, q.to), false); else { fx.body(q.to, dirTo(e.from, q.to), false); sound.target(q.to); } }
      if (!mine && me.alive && q.hit !== 'player' && !whiz && passes(e.from, q.to, cam.position) < 1.3) { whiz = true; sound.whiz(); }
    });
    if (wearing(p, 'kickback') && e.impacts[0]) { const d = dirTo(e.from, e.impacts[0].to); sound.jolt(mine ? undefined : p); if (!mine) fx.smoke({ x: p.x, y: p.y + 1.2, z: p.z }, 0.15, 0.8, 0.3, '#d8d2c4', 0.4, 0, { x: -d.x * 4, y: 0, z: -d.z * 4 }); else if (d.y < -0.5) fx.ring({ x: me.x, y: match.space.floor(me.x, me.y, me.z), z: me.z }, '#a29b8c', 0.6); }
  } else if (e.type === 'pulse') {
    const p = match.get(e.who); if (!p) return; sound.pulse(p === me ? undefined : p); fx.pulse(e.from, e.dir, e.far); if (p === me) { hands.gear.release(); shake = Math.min(2, shake + 0.9); if (e.hit < 0) hud.say('Missed', 1); } else if (e.hit === me.id) { shake = 2.2; hud.say(`${p.name} threw you`, 1.6); }
  } else if (e.type === 'round') {
    const p = match.get(e.who); if (!p) return; const mine = p === me, tube = !!p.weapon.blast?.rocket; sound.shoot(tube ? p.weapon.id : 'bucker', mine ? undefined : p); if (tube) fx.backblast(e.from, mine ? yaw : p.yaw, mine ? pitch : p.pitch); if (mine) { hands.fire(); shake = Math.min(1.4, shake + 0.5); } else if (p.team !== me.team) heardAt(p, match.time);
  } else if (e.type === 'bounce') sound.bounce(e.at, e.speed);
  else if (e.type === 'zap') { fx.zap(e.at); sound.digi(e.at); const d = Math.hypot(e.at.x - me.x, e.at.y - me.y - 1, e.at.z - me.z); shake = Math.min(1.6, shake + Math.max(0, 1.6 - d * 0.2)); }
  else if (e.type === 'boom') { fx.boom(e.at); sound.boom(e.at); const d = Math.hypot(e.at.x - me.x, e.at.y - me.y - 1, e.at.z - me.z); shake = Math.min(2.4, shake + Math.max(0, 2.4 - d * 0.2)); }
  else if (e.type === 'pickup') { if (e.who === me.id) { if (e.what === 'radio') { sound.radio(); hud.say('Listening to their radio', 1.4); } else { sound.ammo(); hud.say(e.what === 'knife' ? 'Knife back' : e.what === 'kit' ? `Resupply: ${EQUIPMENT.find((q) => q.id === me.kit.equipment)!.name.toLowerCase()}` : 'Ammo', 0.9); } } }
  else if (e.type === 'nape') { if (e.who === me.id) { senses.pulse(e.side); sound.nape(e.side === 0 ? -1 : e.side === 1 ? 1 : 0); if (input.device === 'touch') navigator.vibrate?.(e.side === 2 ? [28, 50, 28] : 32); } }
  else if (e.type === 'swat') { const mine = e.who === me.id; sound.slap(mine ? undefined : e.at); fx.spray(e.at, 5, '#ffe2b0', 1.6, 0.2, { x: 0, y: 0.4, z: 0 }); if (mine) { hands.threw(); shake = Math.min(1.4, shake + 0.45); } }
  else if (e.type === 'toss') { if (e.who === me.id) { hands.threw(); sound.toss(); } else sound.toss(match.get(e.who)); }
  else if (e.type === 'land') { sound.land_(e.kind, e.at, e.speed); if (e.kind === 'glass') fx.spray(e.at, 16, '#d6f0ea', 2.6, 0.5, { x: 0, y: 0.9, z: 0 }); }
  else if (e.type === 'flash') { fx.burst(e.at); sound.bang(e.at); if (me.blind > 0.7) sound.ring(me.blind); }
  else if (e.type === 'crunch') sound.crunch(e.who === me.id ? undefined : e.at);
  else if (e.type === 'beep') { sound.beep(e.at);
  } else if (e.type === 'hit' && e.by === me.id) { const kill = e.kill && !e.target; const past = !!((e.how ?? 0) & 1); hud.hit(kill, e.head, false, past); if (me.knife > 0) sound.stab(); if (kill && (e.how ?? 0) & 2) sound.collateral(); else if (kill) sound.kill(e.head); else sound.hit(e.head, false, past); if (e.head) struckFig?.flinch(undefined, true); if (input.device === 'pad') rumble(kill ? 0.6 : e.head ? 0.22 : 0.1, kill ? 0.5 : 0.35, kill ? 110 : 45); }
  else if (e.type === 'hurt' && e.who === me.id) { sound.hurt(); hurt = Math.min(1, hurt + 0.3 + e.amount / 90); const a = Math.atan2(-(e.from.x - me.x), -(e.from.z - me.z)) - yaw; hurtX = -Math.sin(a); hurtY = Math.cos(a) * 0.75; shake = Math.min(1, shake + 0.35); }
  else if (e.type === 'hurt') { const q = match.get(e.who), f = ghosts.get(e.who)?.fig; if (e.by === me.id) struckFig = f; if (q && f) f.flinch(dirTo({ ...e.from, y: 0 }, { x: q.x, y: 0, z: q.z })); }
  else if (e.type === 'kill') {
    const who = match.get(e.who), by = match.get(e.by); if (!who || !by) return; if (who !== me && by !== who && Math.hypot(e.dir.x, e.dir.y, e.dir.z) < 1.5) fx.flesh(e.at, e.dir, e.head, true); if (!match.insanity) hud.kill(by, who, e.weapon, e.head, me); if (by === me && who !== me && !match.insanity) { hud.paid(e.medals, undefined, e.head); const w = (/* the kill has already put the next one in your hands */ match.ladder ? RUNGS.slice(0, TOP).flatMap((k) => k.guns) : me.kit.guns).find((w) => w.name === e.weapon); if (w) gunKills[w.id] = (gunKills[w.id] ?? 0) + 1; }
    if (who === me) { killer = by; deathT = 0; sound.died(); input.stopAiming(); hud.say('', 0); hud.died(by, me, e.weapon); }
    else { const g = ghosts.get(who.id); if (g) { corpses.push({ body: new Corpse(g.fig.joints, match.insanity ? TAKEN_RED : who.team === me.team ? MATE : FOE, g.op, { x: who.vx, y: who.vy, z: who.vz }, e.dir, e.head), skin: g.skin }); g.gun.visible = false; if (g.gun2) g.gun2.visible = false; while (corpses.length > 6) corpses.shift(); } }
  } else if (e.type === 'spawn') {
    const p = match.get(e.who); if (!p) return; if (p === me) { yaw = me.yaw; pitch = 0; hurt = 0; killer = null; input.stopAiming(); assist.reset(); thumbs.reset(); hands.draw(); eyes.reset(me); } else { const g = ghosts.get(p.id); if (g) { g.gun.visible = true; if (g.gun2) g.gun2.visible = true; g.fig = new Figure(); if (match.insanity) { g.op = bodyOf(match.insanity.breed(p)); g.skin = TAKEN; } Object.assign(g, { px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, ppitch: 0 }); } }
  } else if (e.type === 'streak') {
    const by = match.get(e.who), S = STREAKS.find((s) => s.id === e.kind); if (!by || !S) return; const mine = by === me, ours = by.team === me.team;
    if (e.what === 'ready') { if (mine) { sound.ready(); if (input.device === 'touch') navigator.vibrate?.([40, 60, 90]); const i = me.kit.streaks.indexOf(S.id); hud.offer(S.free ? 4 : i >= 0 && me.earned[i] > 0 ? i : 3); } }
    else if (e.what === 'down') { hud.say(ours ? `Enemy ${S.name} destroyed` : `${S.name} destroyed`, 2); }
    else { sound.called(ours, S.id); if (S.id === 'singularity') hud.title(S.name, mine ? 'You win in 15 seconds' : ours ? `${by.name} wins it for your side in 15 seconds` : 'The machine is taking over'); if (S.id === 'killswitch') { hud.title(S.name, ours ? 'Two blasts. Every enemy goes down' : 'Two blasts are coming. Nowhere is safe'); sound.powerdown(); if (!ours) sound.inbound(); } if (!mine || !S.pilot) hud.say(mine ? S.name : `${ours ? by.name : 'Enemy'} ${ours ? 'called' : ''} ${S.name}`.replace(/  +/g, ' '), 2.2); if ((S.id === 'hellfall' || S.id === 'overclock') && !ours) sound.inbound(); if (S.id === 'blackout') { sound.powerdown(); if (!ours) shake = Math.min(2, shake + 1); } if (S.id === 'takeover' || S.id === 'reaper') sound.powerup(); if (S.id === 'singularity') sound.rise(); if (S.id === 'signal') sweepT = 0; }
  } else if (e.type === 'strafe') {
    const S = e.kind, mine = e.who === me.id && me.steer > 0, d = dirTo(e.from, e.to); fired.set(S + e.who, clock);
    if (S === 'gridlock') { fx.spray(e.to, 8, '#a9ecff', 2.4, 0.3, { x: 0, y: 0.5, z: 0 }, 2); fx.tracer(e.from, e.to); sound.zap(e.to); return; } if (S === 'hound') { sound.clamp(e.from); fx.flesh(e.to, d, false); return; }
    fx.tracer(e.from, e.to); if (!mine) fx.smoke(e.from, S === 'stray' ? 0.15 : 0.3, S === 'stray' ? 0.4 : 0.9, 0.05, '#ffd9a0', 1, 0);
    if (S === 'overwatch' || S === 'gunner') sound.cannon(e.from); else if (S === 'stray') sound.stray_shot(e.from); else if (S === 'turncoat') sound.turret(e.from); else if (S === 'hotwire') sound.robot_cannon(mine ? undefined : e.from); else if (S === 'nest') { sound.rail(mine ? undefined : e.from); fx.smoke(e.to, 0.2, 1, 0.5, '#cfc9bc', 0.5, 0.4); } if (mine) shake = Math.min(1.6, shake + (S === 'nest' ? 1 : 0.35));
    if (e.to.y < match.space.ground(e.to.x, e.to.z) + 0.15) fx.impact(e.to, { x: 0, y: 1, z: 0 }, 'ground'); if (me.alive && !mine && passes(e.from, e.to, cam.position) < 1.6) { sound.whiz(); shake = Math.min(1, shake + 0.25); }
  } else if (e.type === 'phase') { if (e.phase === 'live') { sound.go(); hud.count(0); } else if (!shownOver && match.insanity) { shownOver = true; input.active = false; input.release(true); input.pad.classList.remove('live'); sound.over(false); sound.drive(false); void cue('lost'); onOver(match, me); } else if (!shownOver) { shownOver = true; input.active = false; input.release(true); input.pad.classList.remove('live'); const w = match.winner; sound.over(w === me.team); void cue(w === me.team ? 'won' : 'lost'); hud.result(w < 0 ? 'Draw' : w === me.team ? 'Victory' : 'Defeat', match, me); onOver(match, me); } }
}
/** how much of a broken edge fits round a hole before it would hang over a corner: 1 is all of it */
const roomFor = (at: { x: number; y: number; z: number }, n: { x: number; y: number; z: number }) => { const flat = Math.abs(n.y) > 0.5, ax = flat ? 1 : n.z, az = flat ? 0 : -n.x, on = (a: number, b: number) => !!match.space.inside({ x: at.x - n.x * 0.02 + ax * a, y: at.y - n.y * 0.02 + (flat ? 0 : b), z: at.z - n.z * 0.02 + az * a + (flat ? b : 0) }); for (const k of [1, 0.55]) { const r = 0.16 * k; if (on(r, 0) && on(-r, 0) && on(0, r) && on(0, -r)) return k; } return 0.35; };
const dirTo = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => { const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z) || 1; return { x: d.x / l, y: d.y / l, z: d.z / l }; };
/** how close a bullet came to a point */
const passes = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, p: T.Vector3) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz || 1))); return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y, a.z + dz * t - p.z); };

/** how wide you see with the aim button down. Two guns only lean you in a hair, whatever your own setting is */
const sightFov = () => (fitted(me.weapon, 'dual') ? baseFov() * 0.9 : aimFovOf(me) * (view.w < view.h ? 1.18 : 1));
let openFov = 0;
const baseFov = () => Math.min(104, settings.fov * (view.w < view.h ? 1.14 : 1));
function tick(cmd: Command, behind = 0) {
  if (net) return tickOnline(cmd, behind); remember(); const y0 = me.y, grounded = me.grounded, gun = me.kit, commands = new Map<number, Command>([[me.id, cmd]]); for (const b of bots) commands.set(b.me.id, b.command());
  match.step(commands); if (grounded && me.grounded && !me.mantle && Math.abs(me.y - y0) > 0.04) eyes.stair(me.y - y0);
  if (me.kit !== gun) { hands.ready(me.kit.guns); hands.gear.ready(me.kit.gear, me); }
  const evs = match.events; match.events = []; evs.forEach(handle); for (const c of corpses) c.body.step(match.space, TICK);
}

/** the same tick when the match is on someone else's device: yours is a copy that moves you at once and shows everyone else as they were a moment ago */
function tickOnline(cmd: Command, behind: number) {
  const n = net!; remember(); const y0 = me.y, grounded = me.grounded, gun = me.kit, evs = [...room.collect(), ...n.frame(behind)]; evs.push(...n.press(cmd)); if (me.kit !== gun) { hands.ready(me.kit.guns); hands.gear.ready(me.kit.gear, me); hands.hold(me.weapon.id, me.weapon.camo, me.weapon.parts ?? []); }
  if (grounded && me.grounded && !me.mantle && Math.abs(me.y - y0) > 0.04 && Math.abs(me.y - y0) < 1) eyes.stair(me.y - y0); evs.forEach(handle); for (const c of corpses) c.body.step(match.space, TICK);
  // nobody walks this far in a tick: they came back to life, and must not be drawn on the way there
  for (const p of match.players) { const g = ghosts.get(p.id); if (g && farOff(g, p)) Object.assign(g, { px: p.x, py: p.y, pz: p.z, pyaw: p.yaw, ppitch: p.pitch }); }
  // hits only the host could be sure of show here, on whoever took them
  for (const id of n.struck.splice(0)) { const q = match.get(id), g = ghosts.get(id); if (q && g) { const at = { x: q.x, y: q.y + q.height * 0.7, z: q.z }, d = dirTo({ x: me.x, y: me.y + me.eye, z: me.z }, at); fx.flesh({ x: at.x - d.x * 0.25, y: at.y, z: at.z - d.z * 0.25 }, d, false); } }
  if (room.moving) hud.say('The host left. Finding a new one', 1.2); else if (room.idle) hud.say(`Still there? Move, or lose your place in ${room.idle}`, 1.2);
  if (room.waiting && !room.hosting) hud.say(`Waiting for the host. ${Math.max(0, 40 - room.waiting)}`, 1.2);
}

/** one frame of the match, paused or not */
export function advance(dt: number) {
  clock += dt; const zoom = 1 + (Math.tan(((fitted(me.weapon, 'dual') ? sightFov() : aimFovOf(me)) * Math.PI) / 360) / Math.tan((baseFov() * Math.PI) / 360) - 1) * me.aim, wish = input.poll(dt, zoom);
  if (input.take('pause') && !paused && match.phase !== 'over') pause();
  if (spot4 && (input.take('melee') || (wish.aim && !wasAim && input.device !== 'touch'))) { spot4 = null; dropAim = true; } if (!wish.aim) dropAim = false; if (spot4 || dropAim) wish.aim = false;
  // hands on a server: the button that also reloads or knifes means only one thing here
  const next = input.take('next'), eyes = input.take('eyes'); if (match.lock && !me.alive && !paused) { if (next) lockup.next(match, me); if (eyes) lockup.eyesOn(); }
  /* and a gun on the ground: a controller has to hold it, because the same button reloads */ if (match.insanity) { padHeld = wish.use && input.device === 'pad' ? padHeld + dt : 0; if (input.device === 'pad' && padHeld < 0.25) wish.use = false; }
  const atServer = wish.use && ((!!match.lock && me.alive && match.lock.offer(me) >= 0) || (!!match.insanity && match.insanity.offer(me) >= 0)); if (atServer) { if (input.device === 'pad') input.take('reload'); else input.take('melee'); }
  if (input.take('crouch')) crouchPress = true; if (input.take('reload')) reloadPress = true; if (input.take('swap')) swapPress = true; if (input.take('melee')) meleePress = true; if (input.take('knife')) knifePress = true; if (input.take('inspect') && me.alive) hands.inspect(); if (input.take('gear')) { /* Purist: the button throws the piece of equipment that stands in for GEAR, while there is one left */ const spent = me.alt ? me.altLeft <= 0 : me.power <= 0 && me.active <= 0 && me.rig < 0 && !me.reel; if (me.alive && match.phase === 'live' && spent) { hud.empty(!!me.alt); sound.nope(); } else gearPress = true; }
  for (const [k, i] of [['s1', 0], ['s2', 1], ['s3', 2], ['s4', 3], ['s5', 4], ['cheap', me.earned.findIndex((n) => n > 0) < 0 ? (me.bonus ? 3 : me.top ? 4 : -1) : me.earned.findIndex((n) => n > 0)], ['best', me.top ? 4 : me.bonus && !me.earned.some((n) => n > 0) ? 3 : me.earned.reduce((a, n, i) => (n > 0 ? i : a), -1)]] as const) if (input.take(k)) callIn(i);
  // the one-button set steps aside while you are placing, calling in or flying something: there, fire is just fire
  const one = settings.thumbs === 'one' && input.device === 'touch'; input.pad.classList.toggle('one', one); if (one && !paused && !me.steer && !spot4 && !calling) { const t = input.thumbs; thumbs.apply(wish, t.fire, t.act, match, me, dt, (p) => { if (p === 'melee') meleePress = true; else if (p === 'crouch') crouchPress = true; }); hud.act(thumbs.act); }
  auto = assist.apply(wish, input.device, match, me, dt, settings.autoFire); if (me.steer || spot4 || calling) auto = false;
  if (me.alive) { yaw = wrap(yaw - wish.lookX); pitch = Math.max(-1.45, Math.min(1.45, pitch - wish.lookY)); }
  if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) { yaw = me.yaw; pitch = 0; }
  // an online match doesn't stop for one person's menu
  if (paused && net && playing && match.phase !== 'over') { pace.add(dt); while (pace.due()) tick(idle(yaw, pitch), pace.f); }
  if (!paused) {
    pace.add(dt); if (wish.fire) tapFire = true; if (wish.jump) tapJump = true; // a phone's auto-fire taps a semi-automatic instead of holding it
    const tap = auto && !me.weapon.blast && (!me.weapon.scope || me.aim > 0.97) && (me.weapon.auto || me.fireWait < -0.05), cmd: Command = { ...idle(yaw, pitch), forward: wish.forward, right: wish.right, jump: tapJump, sprint: wish.sprint, aim: wish.aim, fire: tapFire || (tap && !(me.triggerHeld && !me.weapon.auto)), assisted: auto && !wish.fire, reload: reloadPress, crouch: crouchPress, swap: swapPress, melee: meleePress, knife: knifePress, equip: wish.equip, gear: gearPress, streak: streakPress, use: wish.use };
    // in a missile, your thumbs belong to the missile: look to steer, fire to split it
    const click = wish.fire && !splitHeld; if (me.steer) { const s = match.strikes.list.find((q) => q.id === me.steer), split = s?.kind === 'hellfall'; Object.assign(cmd, { jump: false, sprint: false, aim: false, equip: false, crouch: false, melee: false, knife: false, gear: false, swap: false, reload: false, fire: !split && wish.fire && !fireLock, streak: streakPress || (split && click && flown.size ? 1 : 0) }); if (split) fireLock = true; if (s?.kind !== 'hotwire') cmd.forward = cmd.right = 0; }
    if (spot4 && click) { if (spot4.ok) { begin4(spot4.id, spot4.i); fireLock = true; } else { sound.nope(); fireLock = true; } } if (!wish.fire) fireLock = false; else if (fireLock || spot4 || calling) { cmd.fire = tapFire = false; if (!me.steer) fireLock = true; } if (calling) Object.assign(cmd, { aim: false, reload: false, swap: false, melee: false, knife: false, equip: false, gear: false }); splitHeld = wish.fire;
    while (pace.due()) { const rode = me.steer; tick(cmd, pace.f); tapFire = tapJump = false; if (rode && !me.steer) { cmd.fire = false; fireLock = true; } cmd.crouch = cmd.reload = cmd.swap = cmd.melee = cmd.knife = cmd.gear = false; cmd.streak = streakPress = 0; crouchPress = reloadPress = swapPress = meleePress = knifePress = gearPress = false; cmd.yaw = yaw; cmd.pitch = pitch; }
  }
  if (wish.aim && !wasAim) sound.aim(); wasAim = wish.aim; if (!me.alive) deathT += dt;
  // the last half minute, or the last five kills
  if (!closing && playing && match.phase === 'live' && match.rules.mode !== 'practice' && !match.lock && (match.clock < 30 || (match.rules.limit >= 15 && match.rules.limit - Math.max(...match.scores) <= 5))) { closing = true; void cue('last', match.clock < 30 ? Math.max(0, 30 - match.clock) : 0); }
  if (match.phase === 'warmup') hud.count(Math.ceil(match.clock)); climb.update(match, me, dt); ups.update(match, me, dt); insane.update(match, me, cam, input.device, paused ? 0 : dt); draw(dt, wish.lookX, wish.lookY);
}

const splash = (p: Player) => { world.ripple?.(p.x, p.z, p.sprinting ? 1.2 : 0.7); fx.spray({ x: p.x, y: -0.12, z: p.z }, p.sprinting ? 9 : 5, '#b9d4d8', 1.8, 0.4, { x: 0, y: 1, z: 0 }); };
let hissT = 0;
/* ---------- what GEAR leaves in the world ---------- */
const anchors = new Map<number, T.Group>(), jackets: { g: T.Group; t: number }[] = []; const line = cable(); line.visible = false; stage.add(line);
const bin = (g: T.Group) => { stage.remove(g); };
/** draw everything a match can show, once, behind the loading picture: abilities and what they leave, smoke, flashes, both guns, whatever anyone can throw.
    A picture or shape met for the first time mid-fight has to be sent to the graphics card on the spot, and phones hitch on that. */
/** the new guns say themselves when a casing leaves */
hands.noise = (name) => sound.gun(name);
hands.eject = (kind, n, side = 1) => { const c = Math.cos(yaw), s = Math.sin(yaw); for (let i = 0; i < n; i++) { const r = kind === 'red' ? (Math.random() - 0.5) * 0.12 : side < 0 ? -0.1 : 0.16, d = kind === 'red' ? 0.3 : 0.34; fx.shell({ x: me.x + c * r - s * d, y: me.y + me.eye - (kind === 'red' ? 0.16 : 0.1), z: me.z - s * r - c * d }, yaw, me.y, kind); } };
let heat: T.Object3D | null = null;
function rehearse() {
  note('ready ' + gm.id); fx.ready(stage);
  match.strikes.ready(); senses.parade(true); lockup.parade(true);
  hud.rehearse(match.players.filter((p) => p.team !== me.team), match.players);
  const guns = [...match.players.map((p) => p.kit), ...(match.ladder ? RUNGS : []), ...(match.insanity ? [{ guns: [...SHELF, ...BREED_LIST.flatMap((b) => BREEDS[b].guns)] }] : []), ...(match.upgrade?.rolls.map((u) => ({ guns: [u.gun] })) ?? [])].flatMap((k) => k.guns.map((w) => worldGun(w.id, w.camo, w.parts))), extra: T.Object3D[] = [...(match.insanity ? insane.art.parade() : []), anchorModel(), jacketModel(), (mark ??= coverMark()), /* and the places it can go are found now, not at the first scan */ ...(match.covers() && []), ...STRIKE_KINDS.map((k) => strikeModel(k)), ...[0, 5, 8].map(markOf), (heat ??= heatMark(FOE)), shards(), ...kitfx.rehearse(seenBy(), scene, (p) => worldGun(p.kit.guns[0].id, p.kit.guns[0].camo, p.kit.guns[0].parts)), ...EQUIPMENT.map((e) => itemModel(e.id)), worldGun(BLADE.id, BLADE.camo), ...guns, ...beams.map((b) => b.group)], was: [T.Object3D, boolean, boolean][] = [];
  extra.forEach((g, i) => { g.position.set(cam.position.x + (i % 6) * 0.3, cam.position.y, cam.position.z - 2); g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); stage.add(g); });
  smoke.parade(true, cam); hands.gear.parade(true); hands.parade(true); scene.traverse((o) => { if ((o as T.Light).isLight) return; was.push([o, o.visible, o.frustumCulled]); o.frustumCulled = false; }); stage.traverse((o) => { if (!(o as T.Light).isLight) o.visible = true; });
  warm(scene, cam); cam.updateMatrixWorld(); /* a console never draws all of it in one frame: its shaders are built a few at a time instead (warm) */ if (!small) cine(scene, cam, 0, 0, view.w, view.h, { time: 0, expo: world.expo });
  senses.parade(false); lockup.parade(false); for (const [o, v, c] of was) { o.visible = v; o.frustumCulled = c; } smoke.parade(false, cam); hands.gear.parade(false); hands.parade(false); for (const g of extra) stage.remove(g); for (const b of beams) { b.hide(); b.group.rotation.set(0, 0, 0); stage.add(b.group); }
}
/* ---------- what attachments do on this screen ---------- */
/** metres to whatever `p` is looking at: a wall, or somebody on the other side */
function ahead(p: Player, from: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }) {
  let far = match.space.ray(from, d, 60).t; for (const q of match.players) { if (q === p || !q.alive || q.team === p.team) continue; const x = q.x - from.x, y = q.y + q.height * 0.55 - from.y, z = q.z - from.z, t = x * d.x + y * d.y + z * d.z; if (t > 0 && t < far && Math.hypot(x - d.x * t, z - d.z * t) < 0.34 && Math.abs(y - d.y * t) < q.height * 0.55) far = t; }
  return far >= 59.9 ? Infinity : far;
}
const laserFrom = new T.Vector3(), laserTo = new T.Vector3(); let hadFed = 99, hadBipod = 0, hadZoom = 0, hadGun: Player['weapon'] | null = null;
function shine(b: LaserLine, p: Player, box: number[], fig: Figure, eye: { x: number; y: number; z: number }, yaw_: number, pitch_: number) { const d = forwardOf(yaw_, pitch_), far = Math.min(45, ahead(p, eye, d)); laserFrom.set(box[0], box[1], box[2]).applyQuaternion(fig.gunQuat).add(fig.gunPos); laserTo.set(eye.x + d.x * far, eye.y + d.y * far, eye.z + d.z * far); b.set(laserFrom, laserTo, far < 45); }
/** your own: the distance ahead, and a sound when a round comes home, the legs lock or the lens starts to bend */
function partsWork(eye: { x: number; y: number; z: number }, a: { yaw: number; pitch: number }) {
  const w = me.weapon; hands.far = fitted(w, 'laser') || fitted(w, 'airburst') ? ahead(me, eye, forwardOf(a.yaw, a.pitch)) : Infinity;
  if (w === hadGun && me.alive) { if (me.fed < hadFed) sound.feed(); if (me.bipod >= 1 !== hadBipod >= 1) sound.legs(me.bipod >= 1); if (me.zoom > 0 && hadZoom <= 0) sound.bend(); } hadGun = w; hadFed = me.fed; hadBipod = me.bipod; hadZoom = me.zoom;
}
function dropJacket(p: Player) { const g = jacketModel(); g.position.set(p.x, match.space.floor(p.x, p.y, p.z), p.z); g.rotation.y = p.yaw + 0.5; g.traverse((o) => { o.receiveShadow = true; }); /* flat on the floor, so no shadow: a two-sided one needs its own shader */ stage.add(g); jackets.push({ g, t: 15 }); while (jackets.length > 4) bin(jackets.shift()!.g); }
/** Teflon Knees: draws the spot the rules have marked for you, which is exactly where a slide goes */
let mark: T.Group | null = null, markT = 0, marked = 0, told = false, markLow = 0; const markFrom = { x: 0, y: 0, z: 0, yaw: 0 };
function scan(dt: number) {
  const on = playing && me.alive && wearing(me, 'knees'), spot = on ? match.markOf(me) : null; if (!on) told = false; if (!mark) { if (!spot) return; mark = coverMark(); } if (!mark.parent) stage.add(mark);
  const paint = (mark.children[0] as T.Mesh).material as T.MeshBasicMaterial;
  // gone: it fades where it was. A new one while the last is still there slides across to its place, so it never blinks
  if (!spot) { marked = 0; paint.opacity = on ? Math.max(0, paint.opacity - dt / 0.14) : 0; mark.visible = paint.opacity > 0.01; return; }
  if (me.mark !== marked) { const fresh = !mark.visible; marked = me.mark; markT = 0; Object.assign(markFrom, fresh ? spot : { x: mark.position.x, y: mark.position.y - 0.07, z: mark.position.z, yaw: mark.rotation.y }); if (fresh) { markLow = 0; paint.opacity = 0; } if (!told) { told = true; hud.say('Cover marked. Slide to go', 1.6); } }
  mark.visible = true; paint.opacity = Math.max(0, Math.min(0.95, paint.opacity + dt / 0.12, /* you are nearly on it: out of your eyes */ (Math.hypot(me.x - spot.x, me.z - spot.z) - 0.5) / 1.4)); markT = Math.min(1, markT + dt / 0.16); const k = 1 - (1 - markT) ** 3, o = markFrom; mark.position.set(o.x + (spot.x - o.x) * k, o.y + (spot.y - o.y) * k + 0.07, o.z + (spot.z - o.z) * k); mark.rotation.y = o.yaw + wrap(spot.yaw - o.yaw) * k; markLow += ((spot.low ? 0.4 : 0.95) - markLow) * k; mark.children[1].scale.y = Math.max(0.01, markLow); mark.children[2].position.y = markLow;
}
/* ---------- killstreaks ---------- */
interface Flown { o: T.Group; x: number; y: number; z: number; puff: number; snd: number; yaw: number }
const flown = new Map<number, Flown>(), marks = Array.from({ length: 8 }, () => heatMark(FOE)), fired = new Map<string, number>(), aimMarks = new Map<number, T.Group>(); let rotorT = 0, roarT = 0, sweepT = 0, wasFlying = 0, perch = { x: 0, z: 0 }, homeYaw = 0, homePitch = 0, gloom = 0, swallowed = 0, cooked = 0, crateT = 0, wasDark = false, hole = 0;
/** choosing a spot, and the hands calling one in. The streak itself goes off when the hands say so */
const warned = new Map<number, number>();
let spot4: { id: StreakId; i: number; ok: boolean } | null = null, calling: { id: StreakId; i: number; t: number; sent: boolean } | null = null, dropAim = false;
const begin4 = (id: StreakId, i: number) => { spot4 = spot4 && { ...spot4 }; calling = { id, i, t: 0, sent: false }; hands.call.start(id); const s = streakOf(id); if (s.place) sound.toss_beacon(); else if (id === 'stray' || id === 'rats' || id === 'hound') sound.canister(); else sound.tablet(); };
const callIn = (i: number) => {
  if (paused || !me.alive || match.phase !== 'live' || i < 0) return; if (me.steer) { streakPress = 1; return; } if (calling || me.rig >= 0 || me.reel) return; const id = match.strikes.held(me, i); if (!id) { sound.nope(); return; }
  if (!streakOf(id).place) { spot4 = null; begin4(id, i); } else if (spot4?.i === i) { if (spot4.ok) begin4(id, i); else sound.nope(); } else spot4 = { id, i, ok: false };
}; hud.onStreak = callIn; hud.onWaiting = () => sound.waiting(); hud.onGear = () => { gearPress = true; }; hud.onCancel = () => { if (!calling) spot4 = null; };
const reachOf = (id: StreakId) => (id === 'overclock' ? SX.overclock.radius : id === 'gridlock' ? SX.gridlock.radius : 0), markOf = (r: number) => { let g = aimMarks.get(r); if (!g) aimMarks.set(r, (g = placeMark(r))); return g; };
/** the call-in, one frame at a time */
function calls(dt: number) {
  if (!me.alive || match.phase !== 'live' || !playing) { if (calling) hands.call.stop(); calling = spot4 = null; }
  if (calling && !paused) { calling.t += dt; if (!calling.sent && calling.t >= callTime(calling.id)) { calling.sent = true; if (!spot4 || spot4.ok) streakPress = calling.i + 1; else hud.say('No room there', 1.2); spot4 = null; } if (calling.t > 1) calling = null; }
  for (const g of aimMarks.values()) if (g.parent) stage.remove(g); if (spot4) { const at = match.strikes.spot(me, spot4.id, yaw, pitch), g = markOf(reachOf(spot4.id)); spot4.ok = at.ok; g.position.set(at.x, at.y + 0.06, at.z); g.rotation.y = yaw; setMark(g, at.ok); stage.add(g); } hud.placing(spot4 && !calling ? streakOf(spot4.id).name : null, !!spot4?.ok);
}
const clearStrikes = () => { for (const f of flown.values()) stage.remove(f.o); flown.clear(); for (const m of marks) { m.visible = false; m.removeFromParent(); } for (const g of aimMarks.values()) g.removeFromParent(); wasFlying = 0; spot4 = calling = null; dropAim = false; hands.call.stop(); gloom = swallowed = cooked = crateT = hole = 0; takeover.reset(); wasDark = false; world.swallow(0); hud.dark(false); hud.heat(0); hud.crate(0); hud.placing(null, false); hud.fly(me, null); };
/** the machine you are steering, if any. Your eyes go with it, and come home to where you were looking */
function flying() {
  const s = me.alive && me.steer && match.phase === 'live' ? match.strikes.list.find((q) => q.id === me.steer) ?? null : null, id = s?.id ?? 0;
  if (s && id !== wasFlying) { if (!wasFlying) { homeYaw = yaw; homePitch = pitch; } input.stopAiming(); if (s.kind === 'hellfall') { pitch = -1.15; sound.split(); } else { sound.powerup(); if (s.kind !== 'hotwire') { yaw = Math.atan2(s.x || 0.01, s.z || 0.01); pitch = -0.75; if (s.kind === 'nest') { ({ yaw, pitch } = match.strikes.face(me, s)); perch = { x: s.x, z: s.z }; } } else pitch = 0; } } else if (s?.kind === 'nest' && Math.hypot(s.x - perch.x, s.z - perch.z) > 2) { ({ yaw, pitch } = match.strikes.face(me, s)); perch = { x: s.x, z: s.z }; sound.powerup(); } else if (!id && wasFlying && me.alive) { yaw = homeYaw; pitch = homePitch; } wasFlying = id; return s;
}
/** a friend's copy of the match only knows where a machine is, so the rest is worked out here */
function dress(s: Strike) {
  if (s.kind === 'care' || s.kind === 'overclock') { if (net) s.wait = s.y > match.space.floor(s.x, s.y + 0.2, s.z, 0.3) + 0.08 ? 1 : 0; if (s.kind === 'overclock') s.left = s.wait > 0 ? 0 : Math.min(1, s.age / 8); } else if (s.kind === 'gridlock') { if (net) s.wait = 0.7 - s.age; } else if (s.kind === 'reaper') { if (net) s.wait = 1.2 - s.age; } else if (s.kind === 'singularity') s.left = Math.min(1, s.age / SX.singularity.time); else if (s.kind === 'killswitch') s.wait = SX.killswitch.first + (s.age < SX.killswitch.first ? 0 : SX.killswitch.gap) - s.age;
  return s.kind === 'turncoat' || s.kind === 'hotwire' || s.kind === 'stray' ? { ...s, left: clock - (fired.get(s.kind + s.who) ?? -9) < 0.16 ? 1 : 0 } : s;
}
const LOOPS: Partial<Record<Strike['kind'], [every: number, play: (at: Strike) => void]>> = { rats: [0.6, (s) => sound.skitter(s)], hound: [0.5, (s) => sound.gallop(s)], gridlock: [1, (s) => sound.hum(s)], overclock: [1, (s) => sound.sizzle(s)], reaper: [1, (s) => sound.laser(s)] };
function drawStrikes(dt: number, f: number) {
  const L = match.strikes.list, run = paused ? 0 : dt; let signal = false, whole = false, near = 0, box = 0, night = 0, mind: Strike | null = null; const had = hole; hole = 0;
  for (const s0 of L) {
    const team = match.get(s0.who)?.team, ours = team === me.team, s = dress(s0); if (s.kind === 'signal') { if (ours) signal = true; continue; } if (s.kind === 'blackout') { night = Math.max(night, ours ? 0.22 : 0.62); continue; } if (s.kind === 'takeover') { whole = s.age < SX.takeover.time - 1.5; continue; }
    if (s.kind === 'singularity') { if (!mind || s.left > mind.left) mind = s; hole = s.left; shake = Math.min(2.2, Math.max(shake, s.left * 0.5)); continue; }
    if (s.kind === 'killswitch') { const n = Math.ceil(s.wait); if (n > 0 && n <= 3 && n !== warned.get(s.id)) { warned.set(s.id, n); hud.say(`${ours ? 'Kill Switch' : 'Enemy Kill Switch'}: blast in ${n}`, 0.9); if (!ours) sound.beep(me); } continue; }
    let g = flown.get(s.id); if (!g) { const o = strikeModel(s.kind); stage.add(o); flown.set(s.id, (g = { o, x: s.x, y: s.y, z: s.z, puff: 0, snd: 0, yaw: s.yaw })); if (s.kind === 'bomblet' && s.age < 0.1) sound.split(me.steer ? undefined : s); if (s.kind === 'spike') sound.spike(s); }
    const ease = net ? 1 : f, x = g.x + (s.x - g.x) * ease, y = g.y + (s.y - g.y) * ease, z = g.z + (s.z - g.z) * ease, o = g.o; o.position.set(x, y, z); o.visible = s.id !== me.steer;
    // it flies its circle side-on, leaning into the turn
    if (s.kind === 'overwatch' || s.kind === 'gunner') { o.rotation.set(-0.08, -s.yaw + Math.PI, 0.2, 'YXZ'); if (!paused && (rotorT -= dt) <= 0) { rotorT = 1.13; sound.rotor(s); } }
    else if (s.kind === 'hellfall' || s.kind === 'bomblet') { o.rotation.set(s.pitch, s.yaw, 0, 'YXZ'); if (!paused && (g.puff -= dt) <= 0) { g.puff = 0.02; const d = forwardOf(s.yaw, s.pitch); if (s.id !== me.steer) fx.smoke({ x: x - d.x * 1.2, y: y - d.y * 1.2, z: z - d.z * 1.2 }, 0.2, 0.9, 0.8, '#b9b4a8', 0.4, 0.1); } if (s.kind === 'hellfall' && !paused && (roarT -= dt) <= 0) { roarT = 0.8; sound.roar(s.id === me.steer ? undefined : s); } }
    else { g.yaw = net && s.kind !== 'spike' ? g.yaw + wrap(s.yaw - g.yaw) * Math.min(1, dt * 14) : s.yaw; o.rotation.set(0, g.yaw, 0, 'YXZ'); }
    animateStrike(o, s === s0 ? Object.assign(Object.create(s), { x, y, z }) : { ...s, x, y, z }, run, clock); if (paused) continue;
    const loop = LOOPS[s.kind]; if (loop && s.wait <= 0.3 && (g.snd -= dt) <= 0) { g.snd = loop[0]; loop[1](s); }
    const far = Math.hypot(me.x - s.x, me.z - s.z), flat = Math.abs(me.y - s.y); g.puff -= dt;
    if (s.kind === 'overclock' && s.wait <= 0) { if (g.puff <= 0) { g.puff = 0.07; const a = Math.random() * 6.283, r = 1 + Math.random() * 6.5; fx.spray({ x: s.x + Math.cos(a) * r, y: s.y + 0.1, z: s.z + Math.sin(a) * r }, 2, '#ff8a3a', 1.1, 1.3, { x: 0, y: 1.2, z: 0 }, -0.6); if (Math.random() < 0.3) fx.smoke({ x: s.x, y: s.y + 2.7, z: s.z }, 0.4, 1.8, 1.4, '#5a5048', 0.35, 1.3); } if (!ours && me.alive && far < SX.overclock.radius && flat < 5) near = 1; }
    if (s.kind === 'reaper' && s.wait <= 0 && g.puff <= 0) { g.puff = 0.06; fx.spray({ x, y: s.y + 0.1, z }, 5, '#ff6a3c', 3.4, 0.4, { x: 0, y: 1, z: 0 }); fx.smoke({ x, y: s.y + 0.1, z }, 0.3, 1.1, 0.6, '#5b4a42', 0.4, 0.9); if (far < 6) shake = Math.min(1.2, shake + 0.12); }
    if (s.kind === 'care' && s.wait <= 0 && me.alive && far < SX.care.reach && flat < 1.6) box = 1 / (ours ? SX.care.mine : SX.care.theirs);
  }
  for (const [id, g] of flown) if (!L.some((s) => s.id === id)) { stage.remove(g.o); flown.delete(id); }
  if (had > 0.9 && !hole) sound.collapse(); const caller = mind && match.get(mind.who); takeover.update(dt, mind ? mind.left : -1, mind ? SX.singularity.time * (1 - mind.left) : 0, !caller ? '' : caller === me ? 'SOURCE: YOU' : caller.team === me.team ? `SOURCE: ${caller.name.toUpperCase()}, YOUR SIDE` : `SOURCE: ${caller.name.toUpperCase()}`);
  const dark = me.alive && match.strikes.dark(me.team); if (dark !== wasDark) { wasDark = dark; if (!dark) sound.powerup(); } hud.dark(dark); gloom += (night - gloom) * Math.min(1, run * 4); cooked += ((near ? 1 : 0) - cooked) * Math.min(1, run * (near ? 0.35 : 1.5)); hud.heat(cooked > 0.02 ? cooked : 0); crateT = box ? Math.min(1, crateT + run * box) : 0; hud.crate(crateT);
  const to = whole ? 1 : 0; if (to !== swallowed) { swallowed = to > swallowed ? Math.min(1, swallowed + run / 2.2) : Math.max(0, swallowed - run / 1.4); world.swallow(swallowed * swallowed * (3 - 2 * swallowed)); }
  if (me.radio > 0 && me.alive) for (const q of match.players) if (q.alive && q.team !== me.team && !cold(q)) hud.ping(q, match.time, true);
  if (signal) { for (const q of match.players) if (q.alive && q.team !== me.team && !cold(q)) hud.ping(q, match.time, true); if (!paused && (sweepT -= dt) <= 0) { sweepT = 2.4; sound.sweep(); } }
  let n = 0; const seat = wasFlying ? L.find((s) => s.id === wasFlying)?.kind : null; if (seat === 'hellfall' || seat === 'gunner') for (const q of match.players) { if (!q.alive || q.team === me.team || n >= marks.length) continue; const m = marks[n++]; if (!m.parent) stage.add(m); m.visible = true; m.position.set(q.x, q.y + 0.9, q.z); m.quaternion.copy(cam.quaternion); m.scale.setScalar(Math.max(0.9, m.position.distanceTo(cam.position) * (seat === 'gunner' ? 0.024 : 0.036))); } for (; n < marks.length; n++) marks[n].visible = false;
}
/** where a shot shows on radar: for Radar Decoy, not where it was */
const heardAt = (p: Player, now = match.time, far = false) => hud.ping(p.decoy ? { ...p, x: p.decoy.x, z: p.decoy.z } : p, now, far);
let beatT = 0, breathT = 0;
/** what your own implants feel like: a heartbeat while the pump runs, a slow breath when you have gone cold, and what the head ones see */
function feelings(dt: number) {
  const on = playing && me.alive, still = on && cold(me), rush = on ? Math.max(0, me.rush) : 0; if (rush > 0 && dt && (beatT -= dt) <= 0) { beatT = 0.44; sound.beat(Math.min(1, 0.45 + rush / 4)); } if (!still) breathT = 0; else if (dt && (breathT -= dt) <= 0) { breathT = 3.6; sound.breath(); }
  senses.update(cam, view.h, dt, on && !me.steer && match.phase !== 'over' ? machines(match, me) : [], still, rush, clock);
}
function clearGear() { clearStrikes(); smoke.clear(scene.fog); kitfx.clear(); hands.gear.worn.reset(); senses.clear(); if (mark) { mark.visible = false; mark.removeFromParent(); } marked = 0; for (const g of anchors.values()) bin(g); anchors.clear(); for (const j of jackets.splice(0)) bin(j.g); line.visible = false; }
function drawGear(dt: number, x: number, y: number, z: number, eye: number) {
  line.visible = false; scan(dt);
  for (const p of match.players) {
    let g = anchors.get(p.id); if (p.anchor && !g) { g = anchorModel(); stage.add(g); anchors.set(p.id, g); } else if (!p.anchor && g) { bin(g); anchors.delete(p.id); }
    if (g && p.anchor) { g.position.set(p.anchor.x, match.space.floor(p.anchor.x, p.anchor.y, p.anchor.z), p.anchor.z); g.rotation.y = clock * 1.5; }
    // the cable follows the way you came, so only ever draw the next stretch of it
    if (p.reel && !p.reel.hook) { const r = p.reel; let i = 1; while (i < r.at.length - 1 && r.at[i] < r.gone + 1.2) i++; const to = r.path[Math.min(r.path.length - 1, i + 3)], a = p === me ? new T.Vector3(x, y + eye - 0.55, z) : new T.Vector3(p.x, p.y + 1, p.z), b = new T.Vector3(to.x, to.y + 0.3, to.z), l = a.distanceTo(b); if (l > 0.1) { line.visible = true; line.position.lerpVectors(a, b, 0.5); line.scale.set(1, 1, l); line.lookAt(b); } }
    if (paused || !p.alive) continue;
    if (p.slide > 0 && wearing(p, 'stim')) { const f = ghosts.get(p.id)?.fig.joints; for (const s of [-1, 1]) { const at = f ? f[s < 0 ? 13 : 14] : { x: p.x + p.slideZ * s * 0.2 + p.slideX * 1.15, y: p.y + 0.14, z: p.z - p.slideX * s * 0.2 + p.slideZ * 1.15 }; fx.jet({ x: at.x, y: at.y, z: at.z }, { x: -p.slideX, y: 0, z: -p.slideZ }, dt); } }
    if (p !== me && wearing(p, 'magnet')) { const h = ghosts.get(p.id)?.fig.joints[7]; if (h && Math.random() < dt * 40) { fx.smoke(h, 0.12, 0.4, 0.16, '#8fd0ff', 0.8, 0); fx.spray(h, 2, '#a9dcff', 1.2, 0.25, { x: 0, y: 0, z: 0 }, 1); } }
    if (p.shove > 0 && Math.random() < dt * 60) fx.spray({ x: p.x, y: p.y + 0.9, z: p.z }, 3, '#a9dcff', 1.6, 0.4, { x: -p.shoveX, y: 0, z: -p.shoveZ }, 1);
  }
  for (const [id, g] of anchors) if (!match.get(id)) { bin(g); anchors.delete(id); }
  for (let i = jackets.length - 1; i >= 0; i--) { const j = jackets[i]; if (!paused) j.t -= dt; if (j.t <= 0) { bin(j.g); jackets.splice(i, 1); } }
}
/** equipment lying about, flying or burning */
function drawThings(dt: number) {
  for (const t of match.things) {
    let o = litter.get(t.id); if (!o) { o = itemModel(t.kind); o.castShadow = true; stage.add(o); litter.set(t.id, o); }
    if (t.kind === 'glass' && t.stuck >= 0 && !o.userData.down) { stage.remove(o); o = shards(); o.userData.down = true; stage.add(o); litter.set(t.id, o); }
    o.position.set(t.x, t.y - (t.stuck >= 0 ? (t.kind === 'mine' ? 0.03 : t.kind === 'glass' ? 0.05 : 0) : 0), t.z);
    if (t.stuck < 0) { if (t.kind === 'tknife') { o.rotation.set(t.pitch - t.age * 26, t.yaw, 0, 'YXZ'); } else o.rotation.set(t.age * 9, t.yaw, t.age * 5, 'YXZ'); } else if (t.kind === 'tknife') o.rotation.set(t.pitch, t.yaw, 0, 'YXZ'); else o.rotation.set(t.kind === 'thermite' ? Math.PI / 2 : 0, t.yaw, 0, 'YXZ');
    if (t.kind === 'digi' && !paused) fx.crackle(t, dt);
    if (t.kind === 'thermite' && t.stuck >= 0 && !paused) { fx.fire(t, dt); if ((hissT -= dt) <= 0) { hissT = 0.24; sound.burning(t); } }
    if (t.kind === 'mine' && t.stuck > 1.2 && !paused && Math.floor(t.stuck * 1.2) !== Math.floor((t.stuck - dt) * 1.2)) fx.spray({ x: t.x, y: t.y + 0.05, z: t.z }, 2, '#ff3a1e', 0.2, 0.3, { x: 0, y: 1, z: 0 }, 0);
  }
  for (const [id, o] of litter) if (!match.things.some((t) => t.id === id)) { stage.remove(o); litter.delete(id); }
}

function draw(dt: number, lookX: number, lookY: number) {
  const f = paused && !net ? 1 : pace.f; eyes.ease(dt); const E = eyes.at(me, f), { x, y, z, eye } = E, speed = Math.hypot(me.vx, me.vz);
  shake *= Math.exp(-dt * 9); hurt = Math.max(0, hurt - dt * 1.9); const j = () => (Math.random() - 0.5) * shake * 0.006;
  if (gm.id === 'lastcall' && playing && !paused) sound.town(dt);
  // footsteps, yours and theirs
  if (me.alive && me.grounded && me.slide <= 0 && me.roll <= 0 && !paused) { stepped += speed * dt; if (stepped > (me.sprinting ? 2.35 : 1.75)) { stepped = 0; if (gm.wet?.(me.x, me.z)) { sound.splash(me.sprinting); splash(me); } else if (!me.crouching) sound.step(me.sprinting, decks(me.y)); } }
  const a = aimOf(me), dead = me.alive ? 0 : Math.min(1, deathT * 3.2);
  if (killer && !me.alive) { const w = Math.atan2(-(killer.x - x), -(killer.z - z)); yaw += wrap(w - yaw) * Math.min(1, dt * 5); }
  // a roll leans the view a touch when it goes sideways, never more: you are already looking where you want to shoot. A wall leans it too. Reduced-motion settings get a hint of it.
  const ru = me.roll > 0 ? Math.sin((1 - me.roll / me.rollAll) * Math.PI) : 0, lean = me.cling && me.cling.y === 0 ? (me.cling.x * Math.cos(yaw) - me.cling.z * Math.sin(yaw)) * -0.13 : 0; tipR += (ru * (me.slideX * Math.cos(yaw) - me.slideZ * Math.sin(yaw)) * -0.07 * calm + lean - tipR) * Math.min(1, dt * 16);
  // the view rolls into a slide, further the harder it turns, and comes back up as gently
  slideR += ((me.slide > 0 ? 0.035 * calm + Math.max(-0.05, Math.min(0.05, (me.slideX * Math.cos(yaw) - me.slideZ * Math.sin(yaw)) * -0.06)) * calm : 0) - slideR) * Math.min(1, dt * 9);
  const kn = kitfx.kneel(me); cam.position.set(x, y + eye * (1 - dead) + 0.32 * dead - kn * (0.25 + 0.4 * calm), z); cam.rotation.set((me.alive ? pitch + E.up - kn * 0.42 * calm * (pitch < -0.6 ? 0.2 : 1) : pitch * (1 - dead) + 0.1) + j(), (me.alive ? yaw - E.right : yaw) + j(), dead * 0.7 + j() * 2 + tipR - (me.alive ? ((me.vx * Math.cos(yaw) - me.vz * Math.sin(yaw)) / 4.5) * 0.011 : 0) + slideR);
  const base = baseFov(), ads = E.aim * E.aim * (3 - 2 * E.aim), open = base + (me.sprinting ? 4 : 0) + (me.slide > 0 ? (wearing(me, 'stim') ? 14 : 4 + 5 * Math.min(1, speed / MOVE.slideSpeed)) : 0) + (me.reel || me.shove > 0 ? 14 : 0) + (me.roll > 0 ? 6 : 0); /* the wide end eases by itself, so raising the gun out of a run or a slide never snaps the view */ openFov = openFov ? openFov + (open - openFov) * Math.min(1, dt * 12) : open; const want = openFov + (sightFov() - openFov) * ads; cam.fov = want; cam.aspect = view.w / view.h;
  const ride = flying(); if (ride) { const g = flown.get(ride.id), e = net ? 1 : f, up = ride.kind === 'hotwire' ? 1.02 : ride.kind === 'gunner' ? -1.15 : 0, still = ride.kind === 'hellfall' ? 0.35 : 0; cam.position.set(g ? g.x + (ride.x - g.x) * e : ride.x, (g ? g.y + (ride.y - g.y) * e : ride.y) + up, g ? g.z + (ride.z - g.z) * e : ride.z); cam.rotation.set(pitch + j() * 3, yaw + j() * 3, 0); cam.fov = ride.kind === 'nest' ? (gm.gaps ? 44 : 24) : ride.kind === 'gunner' ? 42 : ride.kind === 'hotwire' ? 74 : 62; shake = Math.max(shake, still); }
  const watch = lockup.look(match, me, deathT, dt, (p) => { const g = ghosts.get(p.id); return g ? { x: g.px + (p.x - g.px) * f, y: g.py + (p.y - g.py) * f, z: g.pz + (p.z - g.pz) * f, yaw: g.pyaw + wrap(p.yaw - g.pyaw) * f, pitch: g.ppitch + (p.pitch - g.ppitch) * f } : p; }), seer = watch?.first ? watch.who : me; if (watch) { cam.position.set(watch.x, watch.y, watch.z); cam.rotation.set(watch.pitch, watch.yaw, 0); cam.fov = base - (watch.first ? (base - aimFovOf(watch.who)) * watch.who.aim : 6); }
  calls(dt); hud.fly(me, ride ? { kind: ride.kind as StreakId, high: cam.position.y, left: Math.max(0, ((SX[ride.kind] as { time?: number }).time ?? 0) - ride.age), health: ride.kind === 'hotwire' ? ride.pitch : undefined, reload: ride.kind === 'gunner' ? ride.pitch : undefined } : null);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const eyeAt = { x, y: y + eye, z }, wall = match.space.ray(eyeAt, forwardOf(a.yaw, a.pitch), 2).t; partsWork(eyeAt, a); { const real = me.aim; if (seer === me) me.aim = E.aim; hands.update(seer, dt, { x: lookX, y: lookY }, wall); me.aim = real; } if (watch && !watch.first) hands.root.visible = false; if (ride) hands.root.visible = false;

  crowd.begin(); insane.art.start(); let lit = 0;
  for (const p of match.players) {
    const g = ghosts.get(p.id); if (!g || !p.alive) continue; const px = g.px + (p.x - g.px) * f, py = g.py + (p.y - g.py) * f, pz = g.pz + (p.z - g.pz) * f, pw = g.pyaw + wrap(p.yaw - g.pyaw) * f, pp = g.ppitch + (p.pitch - g.ppitch) * f;
    g.fig.pose(p, px, py, pz, pw, pp, paused ? 0 : dt); const big = p.boost?.size ?? 1; if (big > 1) { for (const j of g.fig.joints) j.set(px + (j.x - px) * big, py + (j.y - py) * big, pz + (j.z - pz) * big); g.fig.gunPos.set(px + (g.fig.gunPos.x - px) * big, py + (g.fig.gunPos.y - py) * big, pz + (g.fig.gunPos.z - pz) * big); } if (seer !== p) crowd.draw(g.fig.joints, match.insanity ? TAKEN_RED : p.team === me.team ? MATE : FOE, g.op, new T.Vector3(-Math.sin(pw), 0, -Math.cos(pw)), { x: p.vx, y: p.vy, z: p.vz }, clock + p.id, kitfx.hide(p), g.skin); if (match.insanity) insane.dress(match, p, crowd.last); g.gun.visible = seer !== p; if (g.gun2) g.gun2.visible = seer !== p; const inHand = p.blade ? BLADE : p.weapon, key = gunKey(inHand); if (g.gunId !== key) { dropGuns(g); g.gun = makeGun(inHand); g.gun2 = twinOf(inHand); g.gunId = key; } g.gun.position.copy(g.fig.gunPos); g.gun.quaternion.copy(g.fig.gunQuat); if (g.gun2) { g.gun2.position.copy(g.fig.gun2Pos); g.gun2.quaternion.copy(g.fig.gun2Quat); } kitfx.person(p, g, px, py, pz, pw, paused ? 0 : dt, seenBy()); const box = lit < beams.length && p.aim < 0.35 && !p.sprinting && p.reload <= 0 && p.knife <= 0 && p.swap <= 0 && !p.blade && laserAt(p.weapon); if (box) shine(beams[lit++], p, box, g.fig, { x: px, y: py + p.eye, z: pz }, pw, pp);
    if (fitted(p.weapon, 'bipod')) { if (p.bipod >= 1 !== (g.bipod ?? 0) >= 1) sound.legs(p.bipod >= 1, p); g.bipod = p.bipod; }
    if (p.grounded && p.slide <= 0 && p.roll <= 0 && !p.crouching && !paused) { const far = p.sprinting ? 2.35 : 1.75, was = g.step, heel = (l: boolean) => { if (p.team !== me.team && has(me, 'tracking')) fx.print(p.x, p.y, p.z, Math.atan2(-p.vx, -p.vz), l); }; g.step += Math.hypot(p.vx, p.vz) * dt; if (was < far / 2 && g.step >= far / 2) heel(true); if (g.step > far) { g.step = 0; if (gm.wet?.(p.x, p.z)) { sound.splash(p.sprinting, p); splash(p); } else sound.step(p.sprinting, decks(p.y), p, p.team === me.team && match.rules.mode !== 'ffa'); heel(false); } }
  }
  lockup.update(match, me, paused ? 0 : dt, (id) => (seer.id === id ? undefined : ghosts.get(id)?.fig));
  for (let i = lit; i < beams.length; i++) beams[i].hide();
  for (const c of corpses) crowd.draw(c.body.joints, c.body.accent, c.body.op, undefined, undefined, 0, 0, c.skin);
  while (corpses.length && corpses[0].body.age > 9) corpses.shift();
  // guns on the ground: walk over one for ammo
  for (const d of match.drops) { let g = lying.get(d.id); if (!g) { g = makeGun({ id: d.weapon, camo: d.camo as Camo, parts: d.parts }); g.position.set(d.x, d.y + 0.05, d.z); g.rotation.set(0, d.id * 2.4, Math.PI / 2 - 0.08, 'YXZ'); lying.set(d.id, g); } g.visible = d.age < DROP_LIFE - 3 || Math.sin(d.age * 14) > -0.2; }
  for (const [id, g] of lying) if (!match.drops.some((d) => d.id === id)) { dropGun(g); lying.delete(id); }
  crowd.end(); insane.art.finish();
  plates.forEach((p, i) => { const t = match.targets[i]; p.g.visible = !!t; const to = t && t.down > 0 ? Math.PI / 2 - 0.06 : 0; p.angle += (to - p.angle) * Math.min(1, dt * (to ? 16 : 7)); p.hinge.rotation.x = p.angle; });

  drawStrikes(dt, f); drawThings(dt); drawGear(dt, x, y, z, eye); kitfx.update(paused ? 0 : dt, seenBy()); fx.rounds(match.rounds, paused ? 0 : dt); fx.update(paused ? 0 : dt); smoke.update(match.clouds, cam, match.space, scene.fog); world.update(clock, paused ? 0 : dt); setEar(watch ? cam.position : eyeAt, watch ? watch.yaw : yaw);
  feelings(paused ? 0 : dt);
  const low = me.alive ? Math.max(0, 1 - me.health / 60) : watch ? 0 : 0.6, lowOn = Math.min(1, low);
  hud.names(match, me, cam, view.w, view.h); hud.knives(match, me, cam, view.w, view.h); hud.board(match, me, input.board); hud.scope(!!me.weapon.scope && me.aim > 0.86 && me.alive, me.weapon.id); lockup.screen(match, me, cam, view.w, view.h, input.device, input.btn); hud.update(match, me, watch ? watch.who.x : x, watch ? watch.who.z : z, watch ? watch.yaw : yaw, dt, input.device, assist.charge, view.h / 2 / Math.tan((cam.fov * Math.PI) / 360), Q.lite ? Math.min(0.8, hurt + lowOn * 0.4) : 0);
  cine(scene, cam, 0, 0, view.w, view.h, { time: clock, hurt, low: lowOn, fromX: hurtX, fromY: hurtY, expo: world.expo * (1 - Math.max(gloom, lockup.gloom(cam.position, match.lock))) });
}

/* ---------- pause and resume ---------- */
export function resume() { if (!playing) return; paused = false; hud.show(true); input.pad.classList.add('live'); input.active = true; input.release(true); input.lock(); pace.reset(); tapFire = tapJump = false; settle(60); }
export function pause() { if (paused || !playing || match.phase === 'over') return; paused = true; input.active = false; input.release(true); input.unlock(); input.pad.classList.remove('live'); hud.show(false); onPause(); }
// phones take the graphics card away from a page left in the background. three.js sets itself up again; the map has to be built again too, under whatever is on screen
let shownAt = performance.now(); document.addEventListener('visibilitychange', () => { shownAt = performance.now(); });
/** what this device draws with, and how much it was asked to do */
export const load = () => { const g = R.getContext(), who = g.isContextLost() ? null : g.getExtension('WEBGL_debug_renderer_info'), i = R.info; return `${Q.lite ? 'lite' : 'level ' + Q.level}${lent().bare ? ' bare' : ''} | ${Math.round(Q.fps)} fps | pictures ${i.memory.textures} shapes ${i.memory.geometries} shaders ${i.programs?.length ?? 0} | ${playing ? `${gm.id} ${Math.round(match.time)}s` : 'menu'} | ${card || (card = who ? String(g.getParameter(who.UNMASKED_RENDERER_WEBGL)).slice(0, 90) : '')} | ${view.w}x${view.h} ${navigator.hardwareConcurrency} cores | heap ${Math.round(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1e6)} MB | triangles ${i.render.triangles} | parallel shaders ${g.isContextLost() ? '?' : R.extensions.has('KHR_parallel_shader_compile') ? 'yes' : 'no'} | ${Math.round(performance.now() / 1000)}s on the page`; }; let card = ''; load();
// lost in full view is a crash, not a phone tidying up. Next time starts lighter
const cover = (t: string | null) => { let e = document.getElementById('lost'); if (t === null) return void e?.remove(); if (!e) { e = document.createElement('div'); e.id = 'lost'; e.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-content:center;background:#14181a;color:#e9e6dc;font:500 22px/1.4 "Saira Condensed",sans-serif;text-align:center;padding:28px'; document.body.append(e); } e.textContent = t; };
let lostAt = 0, held = false;
function lost() {
  const seen = !document.hidden && performance.now() - shownAt > 2500, was = playing && !paused; pause(); settle(120);
  if (seen) { tell('The graphics crashed while playing', `${falls() + 1} this week | ${load()} | ${trail()} | ${navigator.userAgent}`); fall(); if (settings.graphics !== 'auto') { settings.graphics = 'auto'; save(); } }
  if (!small) { if (seen) { cover('The graphics stopped. Starting again, lighter this time.'); setTimeout(() => { if (R.getContext().isContextLost()) location.reload(); else cover(null); }, 5000); } return; }
  // A console stays on the page. Starting the page again kept the browser's block on it and threw the player out of the match; here the match carries on while the graphics come back
  if (lostAt) return; lostAt = performance.now(); held = was; cover(playing ? 'The Xbox restarted its graphics. You\u2019re still in the match, back in a moment.' : 'The Xbox restarted its graphics. Back in a moment.'); setTimeout(again, 4000);
}
/** the browser hands the graphics back to a page that lost them when it is ready, and blocks it for a minute or so if it thinks the page caused it. Ask on a new canvas until it says yes */
function again() {
  if (!lostAt) return; if (!R.getContext().isContextLost()) return void back(); if (document.hidden) return void setTimeout(again, 3000);
  const c = canvas.cloneNode() as HTMLCanvasElement; let gl: WebGL2RenderingContext | null = null; try { gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: false, powerPreference: 'default' }) as WebGL2RenderingContext | null; } catch { gl = null; }
  const gone = Math.round((performance.now() - lostAt) / 1000);
  if (gl && !gl.isContextLost()) { renew(c, gl); tell('A console got its graphics back', `after ${gone}s | ${playing ? 'in a match' : 'menu'} | ${navigator.userAgent}`); return void back(); }
  // two and a half minutes is far longer than the browser's block. Something else is wrong, and starting again is all that is left
  if (gone > 150) { tell('A console never got its graphics back', `${gone}s | ${navigator.userAgent}`); lostAt = 0; return void location.reload(); }
  if (gone > 10) cover(`The Xbox restarted its graphics and is holding them back for a moment. ${playing ? 'You\u2019re still in the match. ' : ''}Back as soon as it lets go.`); setTimeout(again, 6000);
}
function back() { if (!R.getContext().isContextLost()) { forgetEnv(); forgetDoubles(); rebuild(); } cover(null); lostAt = 0; if (held && playing) resume(); held = false; }
everyRenderer((r) => { r.domElement.addEventListener('webglcontextlost', () => { if (r === R) lost(); }); r.domElement.addEventListener('webglcontextrestored', () => { if (r === R) back(); }); });
// consoles can't be tested here, so they say how it is going: once at the menu, once after a minute and a half of play
if (lent().small) { let s = 0, said = 0; const hi = (t: string) => tell(t, `${load()} | sound ${lent().ogg ? 'opus' : 'aac'} | ${navigator.userAgent}`); setTimeout(() => hi('A console reached the menu'), 8000); setInterval(() => { if (playing && !paused && !document.hidden) s += 5; if ((s >= 20 && said === 0) || (s >= 90 && said === 1) || (s >= 240 && said === 2)) { said++; hi(`A console has played ${s} seconds | ${trail()}`); } }, 5000); }
function rebuild() { const old = world; scene.remove(stage); /* one map at a time on a console */ if (small) dropWorld(old); world = buildWorld(gm.id); scene = world.scene; if (small) lean(scene); settle_(); if (!small) dropWorld(old); warm(scene, cam); if (playing) rehearse(); settle(120); onRestored(); }
export let onRestored: () => void = () => {}; export const whenRestored = (f: () => void) => { onRestored = f; };
input.onLockLost = pause; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------- pictures of the map for the title screen and previews ---------- */
const tour = new T.PerspectiveCamera(52, 1, 0.1, 400);
const PATHS: Record<string, [number, number, number, number, number, number][]> = {
  mayday: [[-19, 6.5, 4, 0, 1.5, -4], [-8, 7, 9.6, 6, 2, -4], [11, 6.5, 19, 4, 1.5, 0], [21, 5, 3, 5, 2, -4], [18, 5.5, -14, 4, 2, -6], [-3, 7, -16, 6, 2, 0]],
  junction: [[-15, 7, 13, 1, 1.5, -2], [2, 5.4, 12.5, 6, 2, -4], [18, 5.6, -12, 4, 1.6, -3], [6, 4.2, -14.5, -9, 2.4, -7], [-4.6, 3.2, -14.6, 4, 2, -5], [-20.4, 4.6, 4.6, -9, 2, -6]],
  op55: [[-24, 5.2, -17.6, -6, 2, -3], [-1.6, 2.2, -22, 2.4, 1.4, -12], [10, 4.6, -6, 24, 2, -18], [26, 2.4, 8, 12, 1.6, -2], [-6, 2.6, 18, -18, 1.4, 8], [-33, 3.4, -5.6, -16, 2, -5]],
  lastcall: [[-7, 3.2, -8, 2, 1.8, 6], [6.5, 5.4, 10, -4, 2, -6], [23, 2.2, -11.5, 15, 1.4, -6], [12, 2.4, 1, 20, 1.6, -4], [-23, 2.2, 11.5, -15, 1.4, 6], [-3, 5.8, -15.6, 1, 1.6, 6]],
  mujin: [[-24.4, 5.6, -38, -12, 3.6, -29], [-9.6, 6, -24.4, -3.4, 2.4, -14], [-1.6, 1.7, -14.6, 4.6, 1.3, -6.6], [5.2, 1.9, 6.4, 13, 1.4, 14], [10.5, 2.2, 19.4, 10.5, 3, 30], [16, 6, 44.6, 7, 4.6, 26]],
  dockyard: [[-19, 5.6, 9, 4, 3, 4], [-6, 4.4, 24, 14, 5.5, 25], [10, 6.5, 15.5, -4, 3.5, -2], [20, 5.2, -10, 2, 4, -16], [-6, 7, -13.5, 6, 5, 6]],
  stack: [[13, 4.6, -12, 0, 4, 0], [-3.4, 7.7, -3.9, -18, 1.5, -12.5], [-13, 6.4, -3, -18, 1, -13], [-12.6, 3, 3.4, -1, 3.6, 0], [-2, 4.4, 13, -16, 2.4, 9], [11, 4.6, 9, 20, 1.8, 12.4]],
  baths: [[-7, 2.4, 6.4, 3, 1, -5], [-10.4, 1.9, -6.9, 3, 1.4, 0], [5.4, 1.4, 2.2, -3, 1.8, -7], [9.8, 2.6, 6.8, -4, 1, -5], [1.6, 3.4, -4.4, 2.6, 0.4, 6]],
  office: [[-6.4, 2.3, 0.5, 5, 1.2, 0.2], [6, 2.4, -6.6, -3, 1.1, -1], [5.4, 2.3, 8.2, -4, 1.2, 2]],
  rise: [[-7, 4.6, 21, -18, 4.2, 9], [-2, 5.5, 15, 10, 0.5, -4], [14, 3.6, 13, 24, 2.2, -9], [15, 3.4, -9, -6, 2.4, -14], [-8.5, 2.9, -7, -12, 1.8, -20], [-24, 6.6, -5, -15, 3.8, 10]],
  store: [[-11.4, 1.9, 12.4, 0, 2.6, 7.4], [8.4, 1.8, 10.8, -4, 2.6, 7.6], [8, 1.9, 5.3, 2, 1.4, -3], [-3, 1.9, -4.7, -4.6, 1.5, 3], [-9.95, 1.7, 2.8, -9.9, 1.4, -6]],
};
/** a slow camera move round the map, behind the title */
export function flyover(t: number, dt: number) {
  clock += dt; const P = PATHS[gm.id], u = (t / 14) % P.length, i = Math.floor(u), f = u - i, k = f * f * (3 - 2 * f), a = P[i], b = P[(i + 1) % P.length], L = (n: number) => a[n] + (b[n] - a[n]) * k;
  tour.position.set(L(0), L(1), L(2)); tour.lookAt(L(3), L(4), L(5)); clearPeople(); world.update(clock, dt); cine(scene, tour, 0, 0, view.w, view.h, { time: clock % 10, expo: world.expo });
}
const clearPeople = () => { crowd.begin(); crowd.end(); plates.forEach((p) => { p.g.visible = false; }); hands.root.visible = false; };
warm(scene, cam); navFor(gm);
export const tools = { lockup, senses, memory: () => ({ ...R.info.memory }), programs: () => R.info.programs?.length ?? 0, cam, get scene() { return scene; }, loadMap, clearPeople, tour, corpses, crowd, ghosts, T, worldTick: (t: number) => world.update(t, 1 / 60), view: (y: number, p: number) => { yaw = y; pitch = p; }, cine: (c: T.PerspectiveCamera, w: number, h: number) => cine(scene, c, 0, 0, w, h, { time: 1, expo: world.expo }) };
