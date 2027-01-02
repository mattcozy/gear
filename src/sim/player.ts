// One player, one tick at a time. The same function runs for you, for bots, and later on the server.
import { MOVE, HEALTH, TICK } from './tuning';
import { clamp, type Space, type Vec3 } from './solid';
import { AUG, EQUIPMENT, GX, PX, carried, equipOf, type AugmentId, type EquipId, type Kit } from './kit';
import { rushing, stepBody } from './augments';
import { gearHands, letGo, startRoll, stepGear, stepReel, stepRoll, wearing } from './gear';
import { markOf, stepMark, type Cover } from './cover';
import { PAIR, has as fitted } from './parts';
import { KNIFE, SWAP_TIME, recoilAt, type Weapon } from './weapons';

/** What a player is asking for this tick. `forward` and `right` run from -1 to 1. */
export interface Command {
  forward: number; right: number;
  yaw: number; pitch: number;
  jump: boolean;
  /** true only on the tick it was pressed */
  crouch: boolean;
  sprint: boolean; aim: boolean; fire: boolean; reload: boolean;
  /** true only on the tick it was pressed */
  swap: boolean;
  /** true only on the tick it was pressed */
  melee: boolean;
  /** true only on the tick it was pressed: take the knife out, or put it away */
  knife?: boolean;
  /** held: true while the equipment button is down. Letting go throws. */
  equip: boolean;
  /** true only on the tick it was pressed */
  gear: boolean;
  /** held: encrypt or decrypt the server in front of you. Lockout only */
  use?: boolean;
  /** 1 to 3 on the tick a killstreak's button was pressed, cheapest first. 4 is the one from a crate, 5 Singularity */
  streak?: number;
  /** the phone's auto-fire pulled the trigger. These shots never count as headshots. */
  assisted: boolean;
  /** online: the tick this player was looking at when they pressed it */
  seen?: number;
  /** online: its number, counting up from 1 */
  seq?: number;
}
export const idle = (yaw = 0, pitch = 0): Command => ({ forward: 0, right: 0, yaw, pitch, jump: false, crouch: false, sprint: false, aim: false, fire: false, reload: false, swap: false, melee: false, equip: false, gear: false, assisted: false });

/** times the usual: reload and swap seconds, moving speed, the wait before healing, healing, and how big a body is */
export interface Boost { reload: number; swap: number; move: number; wait: number; heal: number; size: number }
export interface Player {
  id: number; name: string; team: number; bot: boolean;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  yaw: number; pitch: number;
  grounded: boolean; airTime: number; jumpWait: number; jumpHeld: boolean;
  crouching: boolean; sprinting: boolean; sprintOut: number;
  stamina: number; staminaWait: number; winded: boolean;
  slide: number; slideCooldown: number; slideX: number; slideZ: number;
  /** seconds until a slide has its full push again, and the push this one started with */
  slideRest: number; slidePace: number;
  /** a slide asked for in the air or a touch too early; and whether you are in the air out of a slide */
  slideAsked: boolean; hop: boolean;
  /** a trigger tap waiting for the gun to come up, and who pulled it */
  fireHeld: boolean; fireTap: number; tapAssisted: boolean;
  /** seconds each other press stays good for while your hands are busy */
  early: { swap: number; reload: number; melee: number; equip: number; gear: number };
  mantle: null | { t: number; from: Vec3; to: Vec3 };
  /** which ladder you are on, counting from 1 (0 = none), the way you face to climb it, and the wait before taking hold again */
  climb: number; climbYaw: number; climbWait: number;
  height: number; eye: number;
  /** 0 from the hip, 1 fully aimed */
  aim: number;
  /** Liquid Lens: 0 at the gun's normal aim, 1 zoomed all the way in; and seconds left of being shaken loose by a hard hit */
  zoom: number; jolt: number;
  /** Servo Bipod: 0 folded, 1 legs locked and the kick held. Anything between is on its way down */
  bipod: number;
  /** Magnetic Feed: seconds since a round last slid into the gun in your hands; and each gun's rest since it last fired or reloaded */
  fed: number; rested: number[];
  /** what you carry, the rounds in each, and which one is out */
  carry: Weapon[]; mags: number[]; slot: number; swap: number;
  /** what each gun still has to wait before its next shot. Putting it away doesn't skip that. */
  waits: number[];
  kit: Kit;
  /** a loadout picked mid-life, handed over at the next spawn */
  nextKit: Kit | null;
  /** equipment left this life; seconds the current one has been held (-1 = not holding); wait before the gun is back up */
  gear: number; ready: number; tossed: number; equipHeld: boolean;
  /** GEAR: uses left this life; seconds into putting it on (-1 = not); seconds it stays on */
  power: number; rig: number; active: number;
  /** Purist: the piece of equipment in place of GEAR (its place in EQUIPMENT plus one, 0 for none), how many are left, whether it is the one in your hand, and the GEAR button last tick */
  alt: number; altLeft: number; altReady: boolean; altHeld: boolean;
  /** Teflon Knees: seconds left in a roll, how long it is in all, how many metres, how fast it set off, and how far it bows out to the side */
  roll: number; rollAll: number; rollFar: number; rollPush: number; rollBend: number;
  /** just out of a roll: seconds the stick you were still holding is left alone, so you stay put, and where it was */
  stay: number; stayX: number; stayZ: number;
  /** Sentry Stick: which way the surface you are stuck to faces, and the wait before grabbing again */
  cling: Vec3 | null; clingWait: number; clingPull: number;
  /** Snapback Belt: where the anchor is, the way you came, and the ride back. The Winch Glove rides the same reel */
  anchor: Vec3 | null; trail: Vec3[]; reel: null | { path: Vec3[]; at: number[]; gone: number; speed: number; /** Winch Glove: what the hook is in, and whether you go there tucked in */ hook?: Vec3; low?: boolean };
  /** Winch Glove: hauls left */
  hooks: number;
  /** Teflon Knees: the spot a slide takes you to, counting from 1 in the map's own list (0 = none). Kept until you arrive */
  mark: number;
  /** Riot Sleeve: what the shield can still take, 0 when it is folded away; and the slot to go back to after it */
  guard: number; home: number;
  /** Chameleon Hood: how well you can be seen, 1 is plainly; and seconds left of being given away by a shot or a hit */
  veil: number; shown: number;
  /** Third Arm: who it is on (-1 = nobody), which way it points in the world, and the wait before it can fire */
  armFoe: number; armYaw: number; armPitch: number; armWait: number;
  /** Pulse Glasses: the last place they showed someone, for bots */
  felt: (Vec3 & { time: number }) | null;
  /** thrown by someone's Magnetic Repulsion: seconds left, direction and the height you ride at */
  shove: number; shoveX: number; shoveZ: number; shoveY: number;
  /** Kickback Gloves: a moment of carrying the speed a shot gave you */
  thrust: number;
  /** seconds left of being blinded, slowed by glass */
  blind: number; slowed: number;
  /** Mag Plate: seconds left of feet held to the floor */
  drag: number;
  /** Augments. Adrenaline: seconds left, 0 not used yet, -1 spent. Cold Suit: seconds held still. Radio Tap: seconds left of hearing their radio. Radar Decoy: where enemy radar shows you */
  rush: number; calm: number; radio: number; decoy: Vec3 | null;
  /** how long the current reload takes in all */
  reloadAll: number;
  /** spare rounds for each gun you carry. Infinity in practice. */
  spare: number[];
  /** seconds left in a knife swing, and whether it has landed yet */
  knife: number; knifeDone: boolean;
  /** the knife is out in your hand in place of a gun: the trigger swings it */
  blade: boolean;
  weapon: Weapon; ammo: number; reload: number; fireWait: number; triggerHeld: boolean;
  shots: number; sinceShot: number; bloom: number;
  /** rounds fired on this pull of the trigger, and rounds it still owes: the AN-94's opening pair, or the 22 Arma's next shell */
  pull: number; owed: number;
  /** recoil: where the view is being pushed, and where it is now */
  kickUp: number; kickRight: number; punchUp: number; punchRight: number;
  /** kills in this life, streaks earned and not yet used (they outlive you), and the missile you are flying */
  streak: number; earned: number[]; steer: number; /** one found in a crate: its place in the list, counting from 1 */ bonus: number; /** Singularity, earned at 30 and waiting for its button: 0 or 1 */ top: number;
  health: number; sinceHurt: number; alive: boolean; respawn: number; protection: number;
  kills: number; deaths: number; headshots: number; shotsFired: number; shotsHit: number;
  /** Lockout: seconds spent on a server so far, and which one (-1 = none) */
  using: number; useAt: number;
  /** Insanity: what perks, or the kind of enemy they are, do to the usual numbers. Null everywhere else */
  boost: Boost | null;
  /** last time (match clock) this player showed on radar by firing */
  pinged: number;
}

export type MoveEvent = 'jump' | 'land' | 'hardland' | 'slide' | 'mantle' | 'winded' | 'reload' | 'reloaded' | 'dry' | 'swap' | 'knife' | 'ready' | 'rig' | 'geared' | 'gearoff' | 'roll' | 'stick' | 'unstick' | 'snap' | 'snapped' | 'boost' | 'thud' | 'leap' | /** Riot Sleeve: put away, or smashed */ 'folded' | 'smashed' | /** Body Double: sent another way */ 'turned' | 'pump' | 'softland' | /** Winch Glove: the hook bit, the haul is over, let go early, nothing to bite */ 'hook' | 'hooked' | 'unhook' | 'nohook' | /** ladder: a hand on the next rung */ 'rung';

export function makePlayer(id: number, name: string, team: number, bot: boolean, kit: Kit): Player {
  const carry = kit.guns;
  return {
    id, name, team, bot, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, grounded: true, airTime: 0, jumpWait: 0, jumpHeld: false,
    crouching: false, sprinting: false, sprintOut: 0, stamina: 1, staminaWait: 0, winded: false, slide: 0, slideCooldown: 0, slideX: 0, slideZ: 0, slideRest: 0, slidePace: 0, slideAsked: false, hop: false, fireHeld: false, fireTap: 0, tapAssisted: false, early: { swap: 0, reload: 0, melee: 0, equip: 0, gear: 0 },
    mantle: null, climb: 0, climbYaw: 0, climbWait: 0, height: MOVE.height, eye: MOVE.eye, aim: 0, zoom: 0, jolt: 0, bipod: 0, fed: 99, rested: carry.map(() => 0), carry, mags: carry.map((w) => w.magazine), waits: carry.map(() => 0), slot: 0, swap: 0, kit, nextKit: null, gear: carried(kit), alt: 0, altLeft: 0, altReady: false, altHeld: false, ready: -1, tossed: 0, equipHeld: false, power: 1, rig: -1, active: 0, roll: 0, rollAll: 1, rollFar: 0, rollPush: 0, rollBend: 0, stay: 0, stayX: 0, stayZ: 0, cling: null, clingWait: 0, clingPull: 0, anchor: null, trail: [], reel: null, hooks: 0, mark: 0, guard: 0, home: 0, veil: 1, shown: 0, armFoe: -1, armYaw: 0, armPitch: 0, armWait: 0, felt: null, shove: 0, shoveX: 0, shoveZ: 0, shoveY: 0, thrust: 0, blind: 0, slowed: 0, drag: 0, rush: 0, calm: 0, radio: 0, decoy: null, reloadAll: 1, spare: carry.map((w) => w.reserve), knife: 0, knifeDone: true, blade: false, weapon: carry[0], ammo: carry[0].magazine, reload: 0, fireWait: 0, triggerHeld: false,
    shots: 0, sinceShot: 9, bloom: 0, pull: 0, owed: 0, kickUp: 0, kickRight: 0, punchUp: 0, punchRight: 0,
    health: HEALTH.max, sinceHurt: 99, alive: false, respawn: 0, protection: 0, kills: 0, deaths: 0, headshots: 0, shotsFired: 0, shotsHit: 0, pinged: -99, streak: 0, earned: [0, 0, 0], steer: 0, bonus: 0, top: 0, using: 0, useAt: -1, boost: null,
  };
}

/** A new life starts clean: nothing held, toggled or half-finished carries over. */
export function spawn(p: Player, x: number, y: number, z: number, yaw: number) {
  const endless = p.spare.map((n) => n === Infinity); const fresh = makePlayer(p.id, p.name, p.team, p.bot, p.nextKit ?? p.kit);
  if (endless[0]) { fresh.spare = fresh.spare.map(() => Infinity); fresh.gear = fresh.power = Infinity; }
  // what you earned comes along to a new loadout if it is in there too
  const earned = fresh.kit.streaks.map((id) => { const i = p.kit.streaks.indexOf(id); return i < 0 ? 0 : p.earned[i]; });
  Object.assign(p, fresh, { bonus: p.bonus, top: p.top, kills: p.kills, deaths: p.deaths, headshots: p.headshots, shotsFired: p.shotsFired, shotsHit: p.shotsHit, earned, x, y, z, yaw, alive: true, protection: HEALTH.protection, triggerHeld: true, fireHeld: true, jumpHeld: true, equipHeld: true });
}

export const has = (p: Player, a: AugmentId) => p.kit.augments.includes(a);
export const slideTime = (p: Player) => (has(p, 'evasion') ? AUG.slideTime : MOVE.slideTime);
/** a hair under the ceiling: touching it exactly counts as being inside it */
const CLEAR = 0.002;
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export const forwardOf = (yaw: number, pitch: number): Vec3 => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

export function stepPlayer(p: Player, c: Command, space: Space, dt: number, on: (e: MoveEvent) => void, /** the map's own list of places to roll to */ covers: () => Cover[] = () => []): void {
  move(p, c, space, dt, on, covers); stepMark(p, space, wearing(p, 'knees'), covers);
  // your eyes never go through a ceiling, however you got up there
  p.eye = Math.min(p.eye, Math.max(0.3, space.roof(p.x, p.y + 0.3, p.z, 0.2, true) - p.y - MOVE.eyeRoom));
}
function move(p: Player, c: Command, space: Space, dt: number, on: (e: MoveEvent) => void, covers: () => Cover[]): void {
  p.yaw = c.yaw; p.pitch = clamp(c.pitch, -1.45, 1.45);
  // you arrive and stop, even with the run still held. Letting go, pushing another way or jumping ends that at once
  if (p.stay > 0) { p.stay = Math.hypot(c.forward, c.right) < 0.3 || Math.hypot(c.forward - p.stayX, c.right - p.stayZ) > 0.5 || c.jump ? 0 : p.stay - dt; if (p.stay > 0) c = { ...c, forward: 0, right: 0, sprint: false }; }
  p.slideCooldown -= dt; p.slideRest -= dt; p.clingWait -= dt; p.climbWait -= dt; p.thrust -= dt; p.sprintOut -= dt / ((has(p, 'draw') ? AUG.draw : 1) * (p.weapon.parts?.includes('grip') ? PX.grip : 1)); p.staminaWait -= dt; p.sinceHurt += dt; p.protection -= dt; stepBody(p, dt, on);

  const jumpPressed = c.jump && !p.jumpHeld; p.jumpHeld = c.jump;
  p.jumpWait = jumpPressed ? MOVE.jumpBuffer : p.jumpWait - dt;

  // a tap while the gun is still coming up is kept, but never speeds up the gun itself
  if (p.roll <= 0 && (p.slide <= 0 || wearing(p, 'stim') || shootsSliding(p))) p.fireTap -= dt;
  if (c.fire && !p.fireHeld && p.fireWait <= 0) { p.fireTap = MOVE.pressBuffer; p.tapAssisted = c.assisted; } p.fireHeld = c.fire;

  stepGear(p, c, dt, on, space); if (p.reel?.hook && jumpPressed) letGo(p, on);
  if (p.reel || p.shove > 0 || p.mantle || p.cling) p.slideAsked = p.hop = !!p.mantle && (p.slideAsked || (c.crouch && c.sprint));
  if (p.reel || p.shove > 0 || p.mantle || p.cling) p.climb = 0; if (p.climb && stepLadder(p, c, space, dt, on, jumpPressed)) { settleEye(p, dt); stepHands(p, c, dt, on, true); return; }
  if (p.reel) { stepReel(p, dt, on, space); settleEye(p, dt); stepHands(p, c, dt, on, true); return; }
  if (p.shove > 0) { stepShove(p, space, dt, on); settleEye(p, dt); stepHands(p, c, dt, on, false); return; }
  if (p.mantle) { stepMantle(p, c, dt); settleEye(p, dt); stepHands(p, c, dt, on, true); return; }
  if (p.roll > 0) {
    const to = markOf(p, covers); if (!to || stepRoll(p, to, dt, space)) { p.roll = 0; p.height = MOVE.crouchHeight; if (canStand(p, space)) { if (!p.crouching) p.height = MOVE.height; } else p.crouching = true; p.stay = GX.knees.stay; p.stayX = c.forward; p.stayZ = c.right; } else p.height = MOVE.slideHeight;
    settleEye(p, dt, to); stepHands(p, c, dt, on, false); return;
  }
  if (p.cling) {
    // stuck fast: look and shoot all you like. Jump or crouch lets go.
    p.vx = p.vy = p.vz = 0; p.grounded = false; p.sprinting = false; p.crouching = false; settleEye(p, dt);
    // so does walking away from the wall for a moment
    const away = p.cling.x * (c.right * Math.cos(p.yaw) - c.forward * Math.sin(p.yaw)) + p.cling.z * (-c.right * Math.sin(p.yaw) - c.forward * Math.cos(p.yaw)); p.clingPull = away > 0.6 ? p.clingPull + dt : 0; const walked = p.clingPull > GX.stick.pull; if (walked) p.clingPull = 0;
    if (jumpPressed || c.crouch || walked) {
      const n = p.cling, S = GX.stick; p.cling = null; p.clingWait = S.again; p.jumpWait = 0; p.airTime = 1; on('unstick');
      if (jumpPressed) {
        // off you go where you are looking. Looking into the wall turns that into along it and away.
        let x = -Math.sin(p.yaw) * Math.cos(p.pitch), y = Math.sin(p.pitch), z = -Math.cos(p.yaw) * Math.cos(p.pitch); const into = x * n.x + y * n.y + z * n.z;
        if (into < 0.25) { const o = 0.25 - into; x += n.x * o; y += n.y * o; z += n.z * o; } const l = Math.hypot(x, y, z) || 1;
        p.vx = (x / l) * S.leap; p.vz = (z / l) * S.leap; p.vy = n.y < -0.5 ? Math.min(0, (y / l) * S.leap) : Math.min(11, Math.max(S.up, (y / l) * S.leap + S.up)); p.thrust = S.glide; on('leap');
      }
    }
    if (p.cling) { stepHands(p, c, dt, on, false); return; }
  }

  let mag = Math.hypot(c.forward, c.right), fwd = c.forward, side = c.right;
  if (mag > 1) { fwd /= mag; side /= mag; mag = 1; }
  if (fwd < 0) fwd *= MOVE.backwards;
  const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);

  if (mag > 0.3 && takeLadder(p, space, side * cos - fwd * sin, -side * sin - fwd * cos, on)) { settleEye(p, dt); stepHands(p, c, dt, on, true); return; }

  // a slide asked for too early waits until it can happen: when you land, or when the last one is over
  const stim = wearing(p, 'stim'), mark = wearing(p, 'knees') && !handsOnGear(p) ? markOf(p, covers) : null, to = p.grounded ? mark : null; let crouch = c.crouch;
  // a marked spot always comes first, whatever your feet were doing
  if ((crouch || (p.slideAsked && p.slide <= 0)) && to && startRoll(p, to, space)) { on('roll'); settleEye(p, dt, to); stepHands(p, c, dt, on, false); return; }
  if (crouch && (p.grounded ? (p.slide > 0 ? !stim && p.slide < MOVE.slideBuffer && c.sprint : p.slideCooldown > 0 && !p.crouching && (stim || (c.sprint && !p.winded))) : p.sprinting || p.hop || stim || !!mark)) p.slideAsked = true;
  if (p.slideAsked) { crouch = p.grounded && p.slide <= 0 && p.slideCooldown <= 0; if (crouch) p.slideAsked = false; }

  // crouch button: slide if sprinting, otherwise toggle the stance
  if (crouch) {
    if (p.drag > 0 && p.grounded) { if (p.slide > 0) endSlide(p); p.crouching = !p.crouching; }
    else if (stim && p.grounded && p.slideCooldown <= 0 && Math.hypot(p.vx, p.vz) > 1.5) {
      const l = Math.hypot(p.vx, p.vz); p.slide = GX.stim.time; p.slideCooldown = p.slide + GX.stim.wait; p.slideX = p.vx / l; p.slideZ = p.vz / l; p.sprinting = false; p.sprintOut = 0; p.crouching = false; on('boost');
    } else if ((p.sprinting || (p.hop && Math.hypot(p.vx, p.vz) > MOVE.walk + 0.3) || /* you let go of the run a moment ago and still have some of its speed */ (p.sprintOut > 0 && !c.aim && !c.fire && Math.hypot(p.vx, p.vz) > 1.5)) && p.grounded && p.slideCooldown <= 0) {
      const l = Math.hypot(p.vx, p.vz) || 1, full = has(p, 'evasion') ? AUG.slideSpeed : MOVE.slideSpeed; p.slidePace = full + (MOVE.slideTired - full) * clamp(p.slideRest / MOVE.slideRest, 0, 1);
      p.slide = slideTime(p); p.slideCooldown = p.slide + MOVE.slideCooldown; p.slideRest = p.slide + MOVE.slideRest; p.slideX = p.vx / l; p.slideZ = p.vz / l;
      p.sprinting = false; p.sprintOut = 0; on('slide');
    } else if (p.slide > 0) { endSlide(p); p.crouching = true; } else p.crouching = !p.crouching;
  }
  if (p.grounded) p.hop = false;
  // wanting the gun brings you out of a slide early. A phone's auto-fire doesn't.
  if (MOVE.slideFire === 'ends' && p.slide > 0 && !stim && !has(p, 'evasion') && slideTime(p) - p.slide >= MOVE.slideGun && (c.aim || (c.fire && !c.assisted) || (p.fireTap > 0 && !p.tapAssisted) || (side * cos - fwd * sin) * p.slideX + (-side * sin - fwd * cos) * p.slideZ < -MOVE.slideBrake)) { endSlide(p); p.crouching = !canStand(p, space); }

  const wantsSprint = c.sprint && fwd > 0.35 && !c.aim && !((c.fire || p.fireTap > 0 || p.owed > 0) && p.reload <= 0) && p.slide <= 0 && !p.winded && p.slowed <= 0 && p.drag <= 0 && p.rig < 0 && p.guard <= 0;
  if (wantsSprint && p.crouching && canStand(p, space)) p.crouching = false;
  const was = p.sprinting; p.sprinting = wantsSprint && !p.crouching && (p.grounded || was);
  if (was && !p.sprinting && p.slide <= 0) p.sprintOut = MOVE.sprintOut;
  // slides and the jumps out of them cost the same breath as sprinting
  if ((p.sprinting || p.hop || (p.slide > 0 && !stim)) && !p.winded) {
    if (!has(p, 'carbon')) p.stamina -= dt / MOVE.stamina; p.staminaWait = MOVE.staminaWait;
    if (p.stamina <= 0) { p.stamina = 0; p.winded = true; if (p.sprinting) p.sprintOut = MOVE.sprintOut; p.sprinting = false; on('winded'); }
  } else if (p.staminaWait <= 0) p.stamina = Math.min(1, p.stamina + dt / MOVE.staminaRefill);
  if (p.winded && p.stamina >= MOVE.staminaRestart) p.winded = false;

  // Mag Plate: a slide that runs on to it stops dead
  if (p.drag > 0 && p.grounded && p.slide > 0) { endSlide(p); p.crouching = !canStand(p, space); }
  // speed
  let tx: number, tz: number, snap = 0, grip: number = p.grounded ? MOVE.groundGrip : MOVE.airGrip;
  if (p.slide > 0 && stim) {
    const S = GX.stim; p.slide -= dt; const v = S.end + (S.speed - S.end) * Math.min(1, clamp(p.slide / S.time, 0, 1) * 1.6); let wx = side * cos - fwd * sin, wz = -side * sin - fwd * cos;
    // no stick: it follows your eyes
    if (mag < 0.1) { wx = -sin; wz = -cos; } const turn = Math.min(1, S.steer * dt), sx = p.slideX + wx * turn, sz = p.slideZ + wz * turn, sl = Math.hypot(sx, sz); if (sl > 0.2) { p.slideX = sx / sl; p.slideZ = sz / sl; }
    tx = p.slideX * v; tz = p.slideZ * v; grip = 30; if (p.slide <= 0) p.crouching = !canStand(p, space);
  } else if (p.slide > 0) {
    p.slide -= dt; const k = clamp(p.slide / slideTime(p), 0, 1), out = c.sprint && fwd > 0.35 && !p.winded ? MOVE.slideInto : MOVE.slideEndSpeed, v = out + (p.slidePace - out) * k ** MOVE.slideEase;
    // it leans towards where you push, or where you look with your hands off the stick
    const wx = mag < 0.1 ? -sin : side * cos - fwd * sin, wz = mag < 0.1 ? -cos : -side * sin - fwd * cos, turn = Math.min(1, MOVE.slideSteer * dt), sx = p.slideX + wx * turn, sz = p.slideZ + wz * turn, sl = Math.hypot(sx, sz); if (sl > 0.2) { p.slideX = sx / sl; p.slideZ = sz / sl; }
    tx = p.slideX * v; tz = p.slideZ * v; grip = MOVE.slideGrip;
    if (p.slide <= 0) p.crouching = !canStand(p, space);
  } else {
    const top = p.sprinting || (p.hop && wantsSprint) ? MOVE.sprint : p.crouching && p.grounded ? MOVE.crouch : MOVE.walk;
    const v = (top + (Math.min(top, MOVE.aim) - top) * p.aim) * p.weapon.moveScale * (p.slowed > 0 ? 0.55 : 1) * (p.drag > 0 ? GX.plate.walk : 1) * rushing(p) * (p.rig >= 0 ? 0.7 : p.guard > 0 ? GX.sleeve.move : 1);
    tx = (side * cos - fwd * sin) * v; tz = (-side * sin - fwd * cos) * v;
    // letting go of the stick mid-air keeps your momentum
    if (!p.grounded && mag < 0.1) { tx = p.vx; tz = p.vz; }
    if (p.grounded) snap = MOVE.snap;
    if (p.grounded && mag > 0.1 && tx * p.vx + tz * p.vz >= 0) grip = Math.hypot(tx, tz) < Math.hypot(p.vx, p.vz) - 0.3 ? MOVE.easeGrip : MOVE.startGrip;
  }
  // a shot from Kickback Gloves carries you instead of being braked at once
  if (p.thrust > 0) grip = p.grounded ? 5 : 1.6; else if (!p.grounded && wearing(p, 'kickback')) grip = 3;
  if (p.thrust > 0) snap = 0; const e = Math.min(1, Math.max(ease(grip, dt), (snap * dt) / (Math.hypot(tx - p.vx, tz - p.vz) || 1))); p.vx += (tx - p.vx) * e; p.vz += (tz - p.vz) * e;

  // jump. Out of a slide it keeps the slide's speed, which settles to a sprint in the air.
  if (p.jumpWait > 0 && (p.grounded || p.airTime < MOVE.coyote) && p.vy <= 0.01) {
    if (p.crouching && canStand(p, space)) p.crouching = false;
    if (!p.crouching) { p.vy = MOVE.jump * (wearing(p, 'boots') ? Math.sqrt(GX.boots.height) : 1) * (p.drag > 0 ? GX.plate.hop : 1); p.grounded = false; p.airTime = 1; p.jumpWait = 0; p.hop = p.slide > 0 && !stim; if (p.hop) endSlide(p); else if (p.slide > 0) p.slideCooldown = GX.stim.wait; p.slide = 0;
      // Sentry Stick: a frog's leap, the way you are heading
      if (wearing(p, 'stick')) { const S = GX.stick; p.vy = S.rise; if (mag > 0.1) { const wx = side * cos - fwd * sin, wz = -side * sin - fwd * cos, l = Math.hypot(wx, wz) || 1; p.vx = (wx / l) * S.run; p.vz = (wz / l) * S.run; p.thrust = S.glide; } on('leap'); }
      on('jump'); }
  }

  // no headroom (just climbed up, let go, or been reeled in): duck before moving, or the ceiling shoves you out sideways through every wall on the way
  if (p.height > MOVE.crouchHeight && !canStand(p, space, p.height)) { p.crouching = true; p.height = MOVE.crouchHeight; }
  const step = p.grounded ? MOVE.step : 0.16;
  const ox = p.x, oz = p.z; p.x += p.vx * dt; p.z += p.vz * dt;
  const bx = p.x, bz = p.z;
  // wedged between two things, each pushes you into the other, and the thin one lets you out of its far side. Your middle never goes into anything it wasn't in
  if (!space.resolve(p, p.height, step) && space.blocked(p.x, p.y, p.z, p.height, MOVE.step, 0.02) && !space.blocked(ox, p.y, oz, p.height, MOVE.step, 0.02)) { p.x = ox; p.z = oz; p.vx = p.vz = 0; }
  // walls take away the speed you were pushing into them with
  const px = p.x - bx, pz = p.z - bz, pl = Math.hypot(px, pz);
  if (pl > 1e-5) { const nx = px / pl, nz = pz / pl, into = p.vx * nx + p.vz * nz; if (into < 0) { p.vx -= nx * into; p.vz -= nz * into; } }

  // Sentry Stick: grab whatever you just bumped into. Ledges you could climb still get climbed.
  // Not until the jump is nearly spent, so you don't stick at ankle height.
  const grabs = wearing(p, 'stick') && !p.grounded && p.clingWait <= 0 && p.rig < 0;
  let near: Vec3 | null = grabs && pl > 1e-5 ? { x: px / pl, y: 0, z: pz / pl } : null;
  // hands reach a little further than your shoulders
  if (grabs && !near && p.airTime > 0.05) for (let i = 0; i < 8 && !near; i++) { const x = Math.cos((i * Math.PI) / 4), z = Math.sin((i * Math.PI) / 4), r = GX.stick.grab; if (p.vx * x + p.vz * z < -0.5 && space.blocked(p.x - x * r, p.y, p.z - z * r, p.height, 0.5, MOVE.radius - 0.03)) near = { x, y: 0, z }; }
  if (near && (p.vy < 1.6 || (p.thrust > 0 && p.thrust < GX.stick.glide - 0.12)) && !(mag > 0.3 && tryMantle(p, space, side * cos - fwd * sin, -side * sin - fwd * cos))) { p.cling = near; p.thrust = 0; p.vx = p.vy = p.vz = 0; on('stick'); stepHands(p, c, dt, on, false); return; }
  if (p.mantle) { on('mantle'); return; }
  // only when you jumped, or hold jump: walking off something never grabs the next thing for you
  if (!p.grounded && mag > 0.3 && (p.airTime >= 1 || (c.jump && p.airTime > 0.05)) && tryMantle(p, space, side * cos - fwd * sin, -side * sin - fwd * cos)) { on('mantle'); return; }

  // flying on Kickback Gloves, you fall more slowly between shots
  p.vy -= MOVE.gravity * (p.thrust > 0 && wearing(p, 'kickback') ? 0.6 : 1) * dt; p.y += p.vy * dt;
  if (p.vy > 0) { const r = space.roof(p.x, p.y + 0.5, p.z) - p.height - CLEAR; if (p.y > r) { p.y = r; p.vy = 0; if (grabs) { p.cling = { x: 0, y: -1, z: 0 }; p.vx = p.vz = 0; on('stick'); stepHands(p, c, dt, on, false); return; } } }
  const floor = space.floor(p.x, p.y, p.z, step);
  if (p.y <= floor) {
    if (!p.grounded) on(has(p, 'tendons') ? 'softland' : p.vy < -8 ? 'hardland' : 'land');
    p.y = floor; p.vy = 0; p.grounded = true; p.airTime = 0;
  } else if (p.grounded && p.vy <= 0 && p.y - floor < 0.4) { p.y = floor; p.vy = 0; } // stick to stairs going down
  else { p.grounded = false; p.airTime += dt; }

  const h = p.slide > 0 ? MOVE.slideHeight : p.crouching ? MOVE.crouchHeight : MOVE.height;
  if (h < p.height) p.height = h; else if (canStand(p, space, h)) p.height = h; else p.crouching = true;
  settleEye(p, dt);
  stepHands(p, c, dt, on, false);
}

/** where your eyes are heading. Jump Boots and Stim Slide have you reach down to your feet. */
function settleEye(p: Player, dt: number, /** where a roll is going: you start to get up before you are there */ to: Cover | null = null) {
  if (p.reel || p.cling) p.height = p.reel?.low ? MOVE.crouchHeight : MOVE.height;
  const down = p.rig >= 0 && (p.kit.gear === 'boots' || p.kit.gear === 'stim'); p.eye += ((p.slide > 0 || p.roll > GX.knees.rise ? MOVE.slideEye : p.roll > 0 && to && !to.low ? MOVE.eye : p.roll > 0 ? MOVE.crouchEye : p.crouching ? MOVE.crouchEye : down ? 1.18 : MOVE.eye) - p.eye) * ease(p.slide > 0 ? 12 : 14, dt);
}
const handsOnGear = (p: Player) => p.rig >= 0 || !!p.reel;

/** thrown by a magnet: straight back, a little off the ground, until something solid stops you */
function stepShove(p: Player, space: Space, dt: number, on: (e: MoveEvent) => void) {
  p.height = canStand(p, space) ? MOVE.height : Math.min(p.height, MOVE.crouchHeight);
  const M = GX.magnet; p.shove -= dt; p.vx = p.shoveX * M.speed; p.vz = p.shoveZ * M.speed; p.grounded = false; p.airTime = 1;
  p.vy = clamp((p.shoveY - p.y) * 9, -6, 6); let stop = false;
  // small steps, so nothing thin is ever skipped
  for (let n = 0; n < 3 && !stop; n++) { p.x += (p.vx * dt) / 3; p.z += (p.vz * dt) / 3; const x = p.x, z = p.z; space.resolve(p, p.height, 0.3); if ((p.x - x) * p.shoveX + (p.z - z) * p.shoveZ < -0.01) stop = true; }
  p.y += p.vy * dt; const r = space.roof(p.x, p.y + 0.5, p.z) - p.height - CLEAR; if (p.y > r) p.y = r; const f = space.floor(p.x, p.y, p.z, 0.3); if (p.y < f) p.y = f;
  if (stop) { p.shove = 0; p.vx = p.vz = 0; p.vy = 0; on('thud'); }
}

/** the wait for the next one starts when this one stops, not when it would have */
function endSlide(p: Player) { p.slide = 0; p.slideCooldown = Math.min(p.slideCooldown, MOVE.slideCooldown); }

function canStand(p: Player, space: Space, h: number = MOVE.height) { return !space.blocked(p.x, p.y, p.z, h, MOVE.step, MOVE.radius - 0.03); }

/** is there something in front, up to `ahead` metres off, that a jump would take you onto? Lets a control say "climb" before you press it */
export function climbs(p: Player, space: Space, ahead = 0.8): boolean {
  const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw);
  for (let a = 0; a <= ahead + 1e-6; a += 0.2) {
    const x = p.x + dx * a, z = p.z + dz * a; if (!space.blocked(x + dx * 0.24, p.y, z + dz * 0.24, p.height, MOVE.step)) continue;
    // a jump gets your hands about 70 cm higher than they are now
    const reach = MOVE.radius + MOVE.mantleReach * 0.5, tx = x + dx * (MOVE.radius * 2 + 0.12), tz = z + dz * (MOVE.radius * 2 + 0.12), top = space.floor(x + dx * reach, p.y + MOVE.mantleMax + 0.7 - MOVE.step, z + dz * reach, MOVE.step, 0.1), rise = top - p.y;
    return rise > MOVE.step && rise <= MOVE.mantleMax + 0.7 && !space.blocked(tx, top, tz, MOVE.crouchHeight, 0.16) && space.roof(x, p.y + 1, z) >= top + MOVE.crouchHeight && space.floor(tx, top, tz, 0.05) >= top - 0.05;
  }
  return false;
}
/** climb what you are pushing at. Straight on first, then square to it, so coming in at an angle works as well. Something behind you or beside you is never grabbed */
export function tryMantle(p: Player, space: Space, wx?: number, wz?: number): boolean {
  if (wx === undefined || wz === undefined) return mantleTo(p, space, -Math.sin(p.yaw), -Math.cos(p.yaw));
  const l = Math.hypot(wx, wz) || 1, x = wx / l, z = wz / l, look = -Math.sin(p.yaw) * x - Math.cos(p.yaw) * z; if (look < 0.3) return false;
  // which sides you are up against, and how squarely you push at them
  const up = (dx: number, dz: number) => space.blocked(p.x + dx * 0.22, p.y, p.z + dz * 0.22, p.height, 0.16), atX = up(Math.sign(x), 0), atZ = up(0, Math.sign(z)); if ((atX || atZ) && Math.max(atX ? Math.abs(x) : 0, atZ ? Math.abs(z) : 0) < MOVE.mantlePush) return false;
  if (mantleTo(p, space, x, z)) return true;
  return Math.abs(x) > Math.abs(z) ? mantleSide(p, space, Math.sign(x), 0, Math.abs(x)) || mantleSide(p, space, 0, Math.sign(z), Math.abs(z)) : mantleSide(p, space, 0, Math.sign(z), Math.abs(z)) || mantleSide(p, space, Math.sign(x), 0, Math.abs(x));
}
const mantleSide = (p: Player, space: Space, dx: number, dz: number, push: number) => push > MOVE.mantlePush && push < 0.9999 && mantleTo(p, space, dx, dz);
function mantleTo(p: Player, space: Space, dx: number, dz: number): boolean {
  const ax = p.x + dx * (MOVE.radius + MOVE.mantleReach * 0.5), az = p.z + dz * (MOVE.radius + MOVE.mantleReach * 0.5);
  const top = space.floor(ax, p.y + MOVE.mantleMax - MOVE.step, az, MOVE.step, 0.1), rise = top - p.y;
  if (rise < MOVE.mantleMin || rise > MOVE.mantleMax) return false;
  // must really be up against it, with room to crouch on top and nothing over your head on the way
  if (!space.blocked(p.x + dx * 0.22, p.y, p.z + dz * 0.22, p.height, 0.16)) return false;
  const tx = p.x + dx * (MOVE.radius * 2 + 0.12), tz = p.z + dz * (MOVE.radius * 2 + 0.12);
  if (space.blocked(tx, top, tz, MOVE.crouchHeight, 0.16) || space.roof(p.x, p.y + 1, p.z) < top + MOVE.crouchHeight) return false;
  if (space.floor(tx, top, tz, 0.05) < top - 0.05) return false;
  // the way over has to be clear too: a ceiling can end right beside a gap that is open
  if (space.blocked((p.x + tx) / 2, top, (p.z + tz) / 2, MOVE.crouchHeight, 0.16)) return false;
  p.mantle = { t: 0, from: { x: p.x, y: p.y, z: p.z }, to: { x: tx, y: top, z: tz } };
  // only room to crouch up there: tuck in on the way, not once your head is in the ceiling
  if (space.blocked(tx, top, tz, MOVE.height, 0.16)) { p.crouching = true; p.height = Math.min(p.height, MOVE.crouchHeight); }
  p.sprinting = false; p.slide = 0; return true;
}
function stepMantle(p: Player, c: Command, dt: number) {
  const m = p.mantle!, high = clamp((m.to.y - m.from.y - MOVE.mantleMin) / (MOVE.mantleMax - MOVE.mantleMin), 0, 1); m.t = Math.min(1, m.t + dt / ((MOVE.mantleQuick + (MOVE.mantleTime - MOVE.mantleQuick) * high) * (has(p, 'tendons') ? AUG.tendons.climb : 1)));
  // up first, then over
  const up = Math.sin(Math.min(1, m.t / 0.7) * Math.PI / 2), over = clamp((m.t - 0.35) / 0.65, 0, 1);
  p.x = m.from.x + (m.to.x - m.from.x) * over; p.z = m.from.z + (m.to.z - m.from.z) * over; p.y = m.from.y + (m.to.y - m.from.y) * up;
  if (m.t >= 1) {
    p.mantle = null; p.grounded = true; p.airTime = 0; p.vy = 0;
    const s = Math.hypot(m.to.x - m.from.x, m.to.z - m.from.z) || 1, v = Math.hypot(c.forward, c.right) < 0.3 ? MOVE.mantleStop : c.sprint && !p.winded && !p.crouching ? MOVE.mantleRun : MOVE.mantleWalk; p.vx = ((m.to.x - m.from.x) / s) * v; p.vz = ((m.to.z - m.from.z) / s) * v;
  } else p.grounded = false;
}

/** take hold of a ladder you are pushing at. From the ground that means looking level or up; at the top, walking out over it while looking down */
function takeLadder(p: Player, space: Space, wx: number, wz: number, on: (e: MoveEvent) => void): boolean {
  if (!space.ladders.length || p.climbWait > 0 || p.cling || p.slide > 0 || p.roll > 0 || p.rig >= 0 || p.ready >= 0 || p.knife > 0) return false; const l = Math.hypot(wx, wz) || 1, down = p.pitch < MOVE.ladderDown;
  for (let i = 0; i < space.ladders.length; i++) {
    const L = space.ladders[i], dx = p.x - L.x, dz = p.z - L.z, u = dx * L.cos - dz * L.sin, v = dx * L.sin + dz * L.cos, into = -(wx * L.sin + wz * L.cos) / l; if (Math.abs(u) > L.w / 2 + 0.14) continue;
    const front = v > 0 && v < L.d / 2 + MOVE.radius + 0.2 && into > MOVE.ladderPush && p.y > L.bottom - 0.3 && p.y < L.h - 0.35 && !(p.grounded && down), top = p.grounded && Math.abs(p.y - L.h) < 0.12 && v > -0.75 && v < 0.35 && into < -MOVE.ladderPush && down; if (!front && !top) continue;
    if (p.crouching && !canStand(p, space)) return false;
    p.climb = i + 1; p.climbYaw = Math.atan2(L.sin, L.cos); p.vx = p.vy = p.vz = 0; p.grounded = false; p.airTime = 1; p.crouching = p.sprinting = p.hop = p.slideAsked = false; p.sprintOut = 0; p.thrust = 0; p.reload = 0; p.aim = 0; p.jumpWait = 0; on('rung'); return true;
  }
  return false;
}
/** one tick on a ladder: up when you look level or up, down when you look down, back the other way if you pull back. False once you have let go */
function stepLadder(p: Player, c: Command, space: Space, dt: number, on: (e: MoveEvent) => void, jumped: boolean): boolean {
  const L = space.ladders[p.climb - 1], off = () => { p.climb = 0; p.climbWait = MOVE.ladderAgain; p.vx = p.vy = p.vz = 0; return false; }; if (!L) return off();
  const nx = L.sin, nz = L.cos; p.vx = p.vy = p.vz = 0; p.grounded = false; p.airTime = 1; p.sprinting = p.crouching = false; p.slideAsked = p.hop = false; p.height = MOVE.height;
  if (jumped) { off(); p.vx = nx * MOVE.ladderOff; p.vz = nz * MOVE.ladderOff; p.thrust = 0.3; p.jumpWait = 0; on('jump'); return false; }
  const push = Math.abs(c.forward) > 0.2 ? c.forward : -(c.right * Math.cos(p.yaw) * nx - c.right * Math.sin(p.yaw) * nz) > 0.4 ? Math.abs(c.right) : 0, want = clamp(push, -1, 1) * (p.pitch < MOVE.ladderDown ? -1 : 1);
  // hands first: square up to it, then climb
  const gap = L.d / 2 + MOVE.radius + 0.03, ax = L.x + nx * gap - p.x, az = L.z + nz * gap - p.z, far = Math.hypot(ax, az), step = Math.min(1, (3.2 * dt) / (far || 1)); p.x += ax * step; p.z += az * step; if (far * (1 - step) > 0.12 || !want) return true;
  const y = p.y + want * MOVE.ladder * (has(p, 'tendons') ? 1 / AUG.tendons.climb : 1) * dt, rung = Math.floor(p.y / MOVE.rung);
  if (want > 0 && y > L.h - 0.7) {
    // over the top, the same way as over any ledge
    const tx = L.x - nx * (MOVE.radius + 0.22), tz = L.z - nz * (MOVE.radius + 0.22); if (space.blocked(tx, L.h, tz, MOVE.crouchHeight, 0.16)) return true;
    p.climb = 0; p.climbWait = 0.3; p.mantle = { t: 0, from: { x: p.x, y: p.y, z: p.z }, to: { x: tx, y: L.h, z: tz } }; on('mantle'); return true;
  }
  const floor = space.floor(p.x, p.y, p.z, 0.1); if (want < 0 && y <= floor) { p.y = floor; off(); p.grounded = true; p.airTime = 0; return true; }
  if (want < 0 || !space.blocked(p.x, y, p.z, p.height, 0.05, MOVE.radius - 0.03)) p.y = Math.max(y, floor); if (Math.floor(p.y / MOVE.rung) !== rung) on('rung'); return true;
}

/** put one gun away and take out another */
export function slotTo(p: Player, slot: number) {
  if (slot === p.slot || !p.carry[slot]) return; p.mags[p.slot] = p.ammo; p.waits[p.slot] = p.fireWait; p.slot = slot; p.weapon = p.carry[p.slot]; p.ammo = p.mags[p.slot];
  p.swap = SWAP_TIME * (has(p, 'bearings') ? AUG.swap : 1) * (p.boost?.swap ?? 1); p.reload = 0; p.shots = p.pull = p.owed = 0; p.bloom = 0; p.aim = 0; p.zoom = 0; p.fed = 99; p.fireWait = Math.max(0, p.waits[p.slot]); p.fireTap = 0; p.triggerHeld = true;
}
/** aiming, reloading and recoil. Firing itself is decided by the match. */
function stepHands(p: Player, c: Command, dt: number, on: (e: MoveEvent) => void, busy: boolean) {
  p.tossed -= dt / (has(p, 'draw') ? AUG.draw : 1); const E = p.early, B = MOVE.pressBuffer;
  E.equip = c.equip && !p.equipHeld ? B : E.equip - dt; E.melee = c.melee ? B : E.melee - dt; E.swap = c.swap ? B : E.swap - dt;
  // a reload asked for mid-swap waits for the gun you are swapping to
  if (c.reload) E.reload = B; else if (p.swap <= 0 && !p.reel?.hook && p.roll <= 0) E.reload -= dt;
  // equipment: press to pull it out, let go to throw. The match does the throwing.
  if (E.equip > 0 && p.guard <= 0 && p.gear > 0 && p.ready < 0 && !gearHands(p) && !busy && p.knife <= 0 && p.tossed <= 0) { p.ready = 0; p.reload = 0; p.aim = 0; E.equip = 0; on('ready'); }
  p.equipHeld = c.equip; if (p.ready >= 0) p.ready += dt;
  for (let i = 0; i < p.waits.length; i++) p.waits[i] -= dt;
  if (p.swap > 0) p.swap -= dt; if (p.knife > 0) p.knife -= dt;
  if (E.melee > 0 && p.guard <= 0 && p.knife <= 0 && !busy && p.ready < 0 && !gearHands(p)) { E.melee = 0; p.knife = KNIFE.time; p.knifeDone = false; p.reload = 0; p.aim = 0; p.sprinting = false; on('knife'); }
  // the knife: one button takes it out and puts it away again, and swapping goes back to the gun you had
  if (c.knife && p.guard <= 0 && !busy && p.ready < 0 && p.rig < 0 && p.knife <= 0 && p.weapon.id !== 'blade') { p.blade = !p.blade; p.swap = SWAP_TIME * (has(p, 'bearings') ? AUG.swap : 1) * (p.boost?.swap ?? 1); p.reload = 0; p.aim = 0; p.zoom = 0; E.swap = E.reload = 0; on('swap'); }
  if (E.swap > 0 && p.guard <= 0 && (p.carry.length > 1 || p.blade) && !busy && p.ready < 0 && p.rig < 0) {
    if (p.blade) { p.blade = false; p.swap = SWAP_TIME * (has(p, 'bearings') ? AUG.swap : 1) * (p.boost?.swap ?? 1); p.triggerHeld = true; } else slotTo(p, (p.slot + 1) % p.carry.length); E.swap = E.reload = 0; on('swap');
  }
  const w = p.weapon, aiming = c.aim && !busy && p.reload <= 0 && p.swap <= 0 && p.knife <= 0 && !p.sprinting && handsFree(p);
  p.aim = clamp(p.aim + (aiming ? dt : -dt * 1.25) / w.aimTime, 0, 1);
  stepParts(p, aiming, dt); feed(p, dt);
  p.fireWait -= dt; p.sinceShot += dt;
  if (p.sinceShot > 0.2) p.shots = 0;
  // it holds while you keep firing, and closes up fast once you stop
  if (p.sinceShot > w.interval + 0.05) p.bloom = Math.max(0, p.bloom - dt * BLOOM.settle);
  const settle = ease(p.sinceShot > w.interval * 1.6 ? 7 : 0.9, dt); p.kickUp -= p.kickUp * settle; p.kickRight -= p.kickRight * settle;
  const push = ease(34, dt); p.punchUp += (p.kickUp - p.punchUp) * push; p.punchRight += (p.kickRight - p.punchRight) * push;
  // fed by hand: a pull of the trigger stops it, with what is already in
  if (p.reload > 0 && w.shells && p.ammo > 0 && c.fire && !p.triggerHeld) { p.reload = 0; E.reload = 0; }
  if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) { const over = p.reload; p.reload = 0; const n = Math.min(w.shells ? 1 : w.magazine - p.ammo, p.spare[p.slot]); p.ammo += n; p.spare[p.slot] -= n; if (w.shells && p.ammo < w.magazine && p.spare[p.slot] > 0) { p.reloadAll = w.reload * (has(p, 'bearings') ? AUG.reload : 1) * (p.boost?.reload ?? 1); p.reload = Math.max(dt, p.reloadAll + over); on('reload'); } else on('reloaded'); } }
  else if (!busy && p.swap <= 0 && p.knife <= 0 && p.ready < 0 && !gearHands(p) && p.spare[p.slot] > 0 && p.ammo < w.magazine && (E.reload > 0 || (p.ammo === 0 && p.sinceShot > Math.max(0.25, Math.min(0.5, w.interval))))) { p.reload = p.reloadAll = (p.ammo ? w.reload : w.reloadEmpty ?? w.reload) * (has(p, 'bearings') ? AUG.reload : 1) * (p.boost?.reload ?? 1); E.reload = 0; on('reload'); } else if (p.swap <= 0 && p.ammo >= w.magazine) E.reload = 0;
  if (c.fire && p.ammo === 0 && !p.triggerHeld) on('dry');
}

/** the lens and the legs. Also run for everyone else's body online, from what can be seen of it */
export function stepParts(p: Player, aiming: boolean, dt: number) {
  const L = PX.lens, B = PX.bipod; p.jolt = Math.max(0, p.jolt - dt);
  p.zoom = clamp(p.zoom + (fitted(p.weapon, 'lens') && aiming && p.aim >= 1 && p.jolt <= 0 ? dt / L.time : -dt / L.back), 0, 1);
  p.bipod = fitted(p.weapon, 'bipod') && p.crouching && p.grounded && p.slide <= 0 && p.roll <= 0 && p.swap <= 0 && Math.hypot(p.vx, p.vz) < B.still ? Math.min(1, p.bipod + dt / B.time) : 0;
}
/** a hard blow shakes the lens loose. It starts again once it has settled */
export const jolt = (p: Player, amount: number) => { if (amount >= PX.lens.hard) p.jolt = PX.lens.back; };
/** how wide you see down the sights right now, in degrees */
export function aimFovOf(p: Player): number {
  const w = p.weapon; if (!fitted(w, 'lens')) return w.aimFov; const T = PX.lens.times, z = p.zoom * p.zoom * (3 - 2 * p.zoom);
  return (Math.atan(Math.tan((w.aimFov * Math.PI) / 360) / T ** (z - (w.scope ? 0.5 : 0))) * 360) / Math.PI;
}
/** Magnetic Feed: spare rounds slide back in while a gun rests, in your hands or on your back */
function feed(p: Player, dt: number) {
  p.fed += dt; const F = PX.feed;
  p.carry.forEach((w, i) => {
    if (i === p.slot && p.reload > 0) { p.rested[i] = 0; return; } p.rested[i] = Math.min(F.wait, p.rested[i] + dt); const mine = i === p.slot;
    if (!fitted(w, 'feed') || p.rested[i] < F.wait - 1e-6 || p.spare[i] <= 0 || (mine ? p.ammo : p.mags[i]) >= w.magazine) return;
    p.rested[i] -= F.every; p.spare[i]--; if (mine) { p.ammo++; p.fed = 0; } else p.mags[i]++;
  });
}

export const shootsSliding = (p: Player) => MOVE.slideFire === 'free' || has(p, 'evasion');
/** Holding equipment lowers the gun. So does a slide, unless you have Evasion. */
export const handsFree = (p: Player) => p.ready < 0 && p.tossed <= 0 && !gearHands(p) && (p.slide <= 0 || shootsSliding(p));
/** the equipment in your hand: your own, or with Purist the piece that stands in for GEAR */
export const inHand = (p: Player): EquipId => (p.altReady && p.alt ? EQUIPMENT[p.alt - 1].id : p.kit.equipment);
export const throwOf = (p: Player) => equipOf(inHand(p));

/** Dual wield: a gun in each hand. With a shield on the left arm only the right one fires, at its own pace */
export const paired = (p: Player) => fitted(p.weapon, 'dual') && p.guard <= 0;
/** a gun that works up to its speed: how far along it is on this pull */
const pace = (w: Weapon, pull: number) => { const r = w.ramp; return r ? w.interval + (r.from - w.interval) * Math.max(0, 1 - pull / r.rounds) : w.interval; };
export const gapOf = (p: Player) => pace(p.weapon, p.pull) * (fitted(p.weapon, 'dual') && p.guard > 0 ? PAIR : 1);
/** Should a shot leave the gun this tick? If so, spend the round and apply recoil. */
export function tryFire(p: Player, c: Command): boolean {
  const w = p.weapon, held = p.triggerHeld, fire = c.fire || p.fireTap > 0; if (!c.fire) p.triggerHeld = false;
  if (!p.alive || p.climb || (p.mantle && !(has(p, 'draw') && p.mantle.t > AUG.draw)) || p.swap > 0 || p.knife > 0 || p.reload > 0 || p.ammo <= 0 || p.sprinting || p.sprintOut > 0 || !handsFree(p)) { p.owed = 0; return false; }
  if (p.fireWait > 0) return false; const O = w.opener, B = w.repeat;
  // the rest of an opening pair comes whether or not the trigger is still down. A fresh pull during it stays fresh
  if (p.owed > 0) p.owed--; else { if (!fire || (held && !w.auto)) return false; if (!held) p.pull = 0; if (B || (O && !p.pull)) p.owed = Math.min((B ?? O)!.rounds, p.ammo) - 1; if (c.fire) p.tapAssisted = c.assisted; p.triggerHeld = true; p.fireTap = 0; }
  p.pull = Math.min(200, p.pull + 1); p.ammo--; const wait = B ? (p.owed ? B.interval : gapOf(p) * B.rounds - B.interval * (B.rounds - 1)) : O && p.pull <= O.rounds ? (p.owed ? O.interval : O.rest) : gapOf(p); p.fireWait = Math.max(-TICK, p.fireWait) + wait; p.protection = 0; p.shotsFired++; p.calm = 0; p.rested[p.slot] = 0; return true;
}
/** hip fire opens up with every shot: `by` is how many times wider than the first shot it gets, for each kind of gun. Aiming down sights has none. Two guns never get to aim: `pair` is how much of their width is left while they try */
export const BLOOM = { shot: 0.14, settle: 3.2, pair: 0.76, by: { 'Assault rifle': 1.35, SMG: 1, LMG: 1.1, Pistol: 1.5 } as Partial<Record<Weapon['category'], number>> } as const;
/** how hard every gun kicks, over the pattern it was given */
const KICK = 1.25;
export function kick(p: Player) {
  // the opening pair is gone before you feel it: the last of them brings the kick of both
  const O = p.weapon.opener, open = !!O && p.pull > 0 && p.pull <= O.rounds; let [u, r] = open && p.owed ? [0, 0] : recoilAt(p.weapon, p.shots); if (open && !p.owed) for (let i = 1; i < p.pull; i++) { const k = recoilAt(p.weapon, Math.max(0, p.shots - i)); u += k[0]; r += k[1]; }
  const s = KICK * (1 - p.aim * 0.15) * (p.bipod >= 1 ? PX.bipod.kick : 1);
  p.kickUp += u * s; p.kickRight += r * s; p.shots++; p.sinceShot = 0; p.bloom = Math.min(1, p.bloom + BLOOM.shot * (fitted(p.weapon, 'dual') ? 1 / PAIR : 1 - p.aim));
}
export function spreadOf(p: Player): number {
  const w = p.weapon, moving = Math.min(1, Math.hypot(p.vx, p.vz) / MOVE.walk);
  const hip = Math.min(w.hipSpreadMax, (w.hipSpread + w.hipSpreadMoving * moving + (p.grounded || p.cling || wearing(p, 'kickback') ? 0 : 0.014) ) * (p.crouching && !w.pellets ? 0.75 : 1));
  const wide = hip + (p.reel?.hook ? GX.winch.spread : 0) + w.hipSpread * (BLOOM.by[w.category] ?? 0) * p.bloom * (p.bipod >= 1 ? 0.5 : 1); if (fitted(w, 'dual')) return wide * (1 - (1 - BLOOM.pair) * p.aim * p.aim); return wide + (w.aimSpread - wide) * p.aim * p.aim;
}
export const eyeOf = (p: Player): Vec3 => ({ x: p.x, y: p.y + p.eye, z: p.z });
/** where shots go: your view, plus recoil */
export const aimOf = (p: Player) => ({ yaw: p.yaw - p.punchRight, pitch: clamp(p.pitch + p.punchUp, -1.5, 1.5) });
