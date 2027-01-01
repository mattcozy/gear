// Everything you bring besides guns: equipment and Augments. One table each, read by the game, the menus and the bots.
import type { PartId } from './parts';
import { AMX27, PISTOL, type Weapon } from './weapons';

export type EquipId = 'frag' | 'tknife' | 'thermite' | 'flash' | 'mine' | 'glass' | 'smoke' | 'digi';
export interface Equipment { id: EquipId; name: string; short: string; about: string; /** metres per second, and extra lift */ throw: number; lift: number; gravity: number }
export const EQUIPMENT: Equipment[] = [
  { id: 'frag', name: 'Frag', short: 'FRAG', about: 'Hold to cook it. Goes off 2.6 seconds after you pull the pin, in your hand if you wait.', throw: 17, lift: 3, gravity: 13 },
  { id: 'tknife', name: 'Throwing knife', short: 'KNIFE', about: 'One hit kills. Your knives are marked where they land: walk over one to get it back.', throw: 31, lift: 0.9, gravity: 6 },
  { id: 'thermite', name: 'Thermite', short: 'THERM', about: 'Sticks where it lands and burns for 4.5 seconds.', throw: 17, lift: 2.4, gravity: 13 },
  { id: 'flash', name: 'Flashbang', short: 'FLASH', about: 'Blinds anyone looking its way, you included. You carry two.', throw: 18, lift: 3, gravity: 13 },
  { id: 'mine', name: 'Landmine', short: 'MINE', about: 'Arms after a second, then waits for a foot. Kills anyone close when it goes off.', throw: 7, lift: 1, gravity: 13 },
  { id: 'glass', name: 'Broken glass', short: 'GLASS', about: 'A noisy patch that slows and cuts deep for 14 seconds. Standing in it kills in a few seconds.', throw: 12, lift: 2, gravity: 13 },
  { id: 'smoke', name: 'Smoke', short: 'SMOKE', about: 'Fills a room with thick grey smoke for 11 seconds. Nobody sees through it, and nor do machines. Bullets still get through. You carry two.', throw: 18, lift: 3, gravity: 13 },
  { id: 'digi', name: 'Digi-Charge', short: 'DIGI', about: 'A glowing cobalt charge that bursts into lightning the moment it touches anything. Kills whoever is close.', throw: 19, lift: 2.6, gravity: 13 },
];
export const equipOf = (id: string) => EQUIPMENT.find((e) => e.id === id) ?? EQUIPMENT[0];
/** how many of your equipment you carry each life: flashbangs and smoke come two at a time, and Tactical Harness adds one */
export const carried = (k: { equipment: string; augments: readonly (string | null)[] }) => (k.equipment === 'flash' || k.equipment === 'smoke' ? 2 : 1) + (k.augments.includes('harness') ? 1 : 0);

export const FX = {
  frag: { fuse: 2.6, damage: 150, radius: 5.2 }, flash: { fuse: 1.5, radius: 18 }, thermite: { time: 4.5, radius: 2.3, perSecond: 36 },
  /** goes off on the first thing it touches, or after `fuse` seconds in the air */ digi: { damage: 175, radius: 3.6, self: 0.5, fuse: 2.4 },
  mine: { arm: 1.2, trigger: 1.6, damage: 220, radius: 5.2, life: 90 }, glass: { time: 14, radius: 2.2, cut: 11, every: 0.5, slow: 0.55 }, tknife: { life: 60, /** seconds stuck before it can be taken, and before one out of reach drops */ rest: 0.15, loose: 0.7, near: 1.5, reach: 2 },
  smoke: { /** seconds after it first touches a floor */ fuse: 1.1, time: 11, fade: 1.5, grow: 0.9, radius: 3.8, /** clouds in a match at once: past this the oldest starts to thin out */ clouds: 4, /** how far a puff stays off a wall */ off: 0.3, /** nearer to your eyes than this a puff is part of the grey around you. That grey, for each metre you look through, and the most of it */ near: 0.6, fog: 0.6, most: 1.3 },
} as const;

/* Augments: one implant in the body, one in the hands, one in the head. They work all match and never need a button. Each is strong in one situation and does nothing in the rest: that is the balance. Numbers are here, what each does is where it happens (look for `has(p,`). */
export type Place = 'Body' | 'Hands' | 'Head';
export const PLACES: [Place, string][] = [['Body', 'How you move and stay alive'], ['Hands', 'How you fight'], ['Head', 'What you know']];
export type AugmentId = 'carbon' | 'evasion' | 'tendons' | 'adrenal' | 'mesh' | 'hibernate' | 'bearings' | 'harness' | 'draw' | 'loads' | 'reflex' | 'salvage' | 'purist' | 'tracking' | 'trace' | 'echo' | 'nape' | 'blackbox' | 'machine';
export interface Augment { id: AugmentId; name: string; group: Place; about: string }
export const AUGMENTS: Augment[] = [
  { id: 'carbon', name: 'Carbon Fiber', group: 'Body', about: 'Sprint never runs out.' },
  { id: 'evasion', name: 'Evasion', group: 'Body', about: 'Slide further and faster, and shoot while you do it.' },
  { id: 'tendons', name: 'Soft Landing', group: 'Body', about: 'Land without a sound from any height, and climb twice as fast.' },
  { id: 'adrenal', name: 'Adrenaline', group: 'Body', about: 'The first time you are badly hurt, you run faster for 4 seconds and start healing sooner. Once a life.' },
  { id: 'mesh', name: 'Blast Padding', group: 'Body', about: 'Blasts and fire hurt you much less. Flashes, shocks and glass wear off in half the time.' },
  { id: 'hibernate', name: 'Cold Suit', group: 'Body', about: 'Crouch and hold still for a second and a half and your suit cools you down. Enemy machines lose you, radar can’t find you, and you heal twice as fast.' },
  { id: 'bearings', name: 'Quick Reload', group: 'Hands', about: 'Reload and swap guns faster.' },
  { id: 'harness', name: 'Tactical Harness', group: 'Hands', about: 'Carry one more piece of equipment.' },
  { id: 'draw', name: 'Quick Draw', group: 'Hands', about: 'Your gun is up at once after a sprint, a climb or a throw.' },
  { id: 'loads', name: 'Piercing Rounds', group: 'Hands', about: 'Bullets go through thicker and harder walls, and come out with most of their strength.' },
  { id: 'reflex', name: 'Grenade Deflector', group: 'Hands', about: 'A powered sleeve sees grenades coming and slaps them back the way they came. Needs 10 seconds before it can do it again.' },
  { id: 'salvage', name: 'Resupply', group: 'Hands', about: 'Every second kill gives you back a piece of equipment.' },
  { id: 'purist', name: 'Purist', group: 'Hands', about: 'No GEAR. In its place you get a random piece of equipment every life, thrown with your GEAR button.' },
  { id: 'tracking', name: 'Tracking', group: 'Head', about: 'See enemy footprints for 2 seconds. Crouch-walking leaves none.' },
  { id: 'trace', name: 'Shot Tracer', group: 'Head', about: 'Microphones in your helmet work out where shots came from. One that hits or just misses you leaves a line in the air back to the gun.' },
  { id: 'echo', name: 'Radar Decoy', group: 'Head', about: 'Your radio lies for you. When you fire, enemy radar shows you somewhere you aren’t.' },
  { id: 'nape', name: 'Rear Sensor', group: 'Head', about: 'A camera on the back of your neck watches for gun barrels. Feel it when someone outside your view aims at you, and from which side.' },
  { id: 'blackbox', name: 'Radio Tap', group: 'Head', about: 'Walk over someone you killed to read their radio. You see their team on your radar for 3 seconds.' },
  { id: 'machine', name: 'Tech Scanner', group: 'Head', about: 'Pick up the signal every machine gives off. See enemy mines, equipment and machines through walls, up to 30 meters away.' },
];
export const augOf = (id: string) => AUGMENTS.find((a) => a.id === id);
/** one to a place, in the order body, hands, head. The first one given for a place wins */
export const cleanAugs = (v: unknown): (AugmentId | null)[] => PLACES.map(([g]) => (Array.isArray(v) ? (v.find((x) => typeof x === 'string' && augOf(x)?.group === g) as AugmentId | undefined) : null) ?? null);
export const AUG = {
  reload: 0.8, swap: 0.69, slideTime: 0.8, slideSpeed: 11.7, print: 2,
  tendons: { climb: 0.5 }, adrenal: { below: 45, speed: 1.2, time: 4, heal: 0.5 }, mesh: { blast: 0.55, fire: 0.5, wears: 2 }, hibernate: { still: 1.5, heal: 2, wait: 0.5 },
  draw: 0.4, loads: { /** how much more it can get through, and the share of the usual loss it takes */ deeper: 1.6, loss: 0.4 }, reflex: { reach: 2.4, wait: 10, fuse: 0.6, /** half the angle in front it covers, and how fast it goes back */ front: 1.1, speed: 13 }, salvage: { kills: 2 },
  trace: { near: 1.1, time: 1.6 }, echo: { least: 9, most: 15, /** seconds without firing before it moves */ again: 1.2 }, nape: { cone: 0.06, range: 45, hold: 0.25, /** further round than this is outside your view, and seconds between warnings */ view: 0.9, again: 1.1 }, blackbox: { reach: 1.4, time: 3 }, machine: { range: 30 },
} as const;

/* GEAR: one machine you wear, switched on once per life. Every number is here; what each one does is in gear.ts. */
export type GearId = 'boots' | 'stim' | 'stick' | 'knees' | 'magnet' | 'kickback' | 'snapback' | 'sleeve' | 'double' | 'hood' | 'ear' | 'foam' | 'arm' | 'winch' | 'plate' | 'specs';
export interface Gear { id: GearId; name: string; short: string; about: string; /** seconds to put it on, gun down */ rig: number; time: number }
export const GEARS: Gear[] = [
  { id: 'boots', name: 'Jump Boots', short: 'BOOTS', about: 'Jump three times as high for 15 seconds.', rig: 0.95, time: 15 },
  { id: 'stim', name: 'Stim Slide', short: 'STIM', about: 'Jet thrusters on your ankles. Slides are faster, longer and steerable for 10 seconds, with a breath between them.', rig: 0.95, time: 10 },
  { id: 'stick', name: 'Sentry Stick', short: 'STICK', about: 'Leap like a frog for 20 seconds. Stick to any wall or ceiling, look where you want to go, and jump to launch off.', rig: 0.95, time: 20 },
  { id: 'knees', name: 'Teflon Knees', short: 'KNEES', about: 'For 15 seconds your suit marks the best cover near where you look. Slide to roll straight into it, gun up and ready.', rig: 0.8, time: 15 },
  { id: 'magnet', name: 'Magnetic Repulsion', short: 'MAGNET', about: 'Raise a charged fist, then fire to throw one enemy across the map for 75 damage, and more if they hit a wall hard. One try.', rig: 0.75, time: 15 },
  { id: 'kickback', name: 'Kickback Gloves', short: 'KICK', about: 'Every shot shoves you the other way for 12 seconds. Keep firing at the floor to fly: those shots cost no ammo.', rig: 0.85, time: 12 },
  { id: 'snapback', name: 'Snapback Belt', short: 'SNAP', about: 'Drops an anchor. Press again and the cable reels you back to it, as often as you like for 20 seconds.', rig: 0.65, time: 20 },
  { id: 'sleeve', name: 'Riot Sleeve', short: 'SHIELD', about: 'Punch your forearm and a shield fans open for 12 seconds. It stops anything from the front until it breaks. You keep your sidearm.', rig: 0.7, time: 12 },
  { id: 'double', name: 'Body Double', short: 'DOUBLE', about: 'Tap your collar and a palm drone unfolds a sheet of screen that looks and runs like you, for 12 seconds. It shows on radar and draws fire. Press again to turn it.', rig: 0.6, time: 12 },
  { id: 'hood', name: 'Chameleon Hood', short: 'HOOD', about: 'Pull it up and tiny cameras print what is behind you on the cloth, for 14 seconds. Nearly gone when still, a shimmer when you move. Firing shows you for a moment.', rig: 0.8, time: 14 },
  { id: 'ear', name: 'Ground Ear', short: 'EAR', about: 'Slam your palm down. For 10 seconds a sensor in the glove reads the floor, and every enemy step nearby ripples through floors and walls. Crouch-walking makes none.', rig: 0.75, time: 10 },
  { id: 'foam', name: 'Hard Foam', short: 'FOAM', about: 'Throw a canister that grows into a wall in half a second. It stops bullets and people for 20 seconds, or until it breaks.', rig: 0.55, time: 20 },
  { id: 'arm', name: 'Third Arm', short: 'ARM', about: 'A machine arm unfolds over your shoulder for 20 seconds and fires your sidearm at whoever is in front of you, while you use your own gun.', rig: 0.9, time: 20 },
  { id: 'winch', name: 'Winch Glove', short: 'WINCH', about: 'A motor on your forearm fires a steel hook and hauls you to whatever it bites, up to 28 meters away. Three hauls in 15 seconds. Jump to let go early.', rig: 0.7, time: 15 },
  { id: 'plate', name: 'Mag Plate', short: 'PLATE', about: 'Crack your knuckles and swipe forward. A square of magnetic floor lights up ahead of you for 20 seconds, and any enemy who steps on it can barely walk: no sprint, no slide, hardly a jump.', rig: 0.9, time: 20 },
  { id: 'specs', name: 'Pulse Glasses', short: 'PULSE', about: 'Put the glasses on. For 5 seconds they send out two quick pulses, and every enemy within 40 meters flashes through the walls with each one.', rig: 0.6, time: 5 },
];
export const gearOf = (id: string) => GEARS.find((g) => g.id === id) ?? GEARS[0];
export const GX = {
  /** height goes up with the square of the speed, so three times as high is 1.73 times as fast */
  boots: { height: 3 },
  stim: { time: 1.15, speed: 14.5, end: 9, steer: 3.4, /** seconds after one ends before the next */ wait: 0.8 },
  stick: { again: 0.22, /** launch speed off a wall, the least of it that goes up, and how fast and high a leap from the ground is */ leap: 17, up: 4.5, run: 11.5, rise: 7.4, /** how near a wall your hands reach */ grab: 0.3, glide: 0.8, /** seconds of walking away from the wall that also let go */ pull: 0.35 },
  knees: {
    /** seconds a roll takes, before and for every metre, and the share of its pace you set off with, at least and at most */ time: 0.3, metre: 0.06, slow: 0.45, quick: 2.2, /** gun coming up, and getting up, this long before the end */ up: 0.14, rise: 0.22, /** and how long you stay put there with the stick still held */ stay: 0.6, /** metres to one turn of the body */ turn: 3.6,
    /** how near and far a spot can be when it is picked, the distance liked best, and where it is let go */ near: 2.5, reach: 11, best: 5, lose: 12.5, climb: 2.5, /** closer than this you are in it */ home: 1.2,
    /** how far off the middle of your view a spot can be picked, and where it is let go: further when it is close. Radians */ pick: 0.85, drop: 1.15, close: 0.5, /** and how far the way you would face there can be from the way you look */ face: 1.05, turned: 1.7, /** room to spare on the way when it is picked */ spare: 0.05, /** and what makes a way roomy, and what being tight counts against a spot */ wide: 0.45, tight: 0.35, /** ways round a corner to try, metres to the side, and the most of them for every metre of the way */ bends: [0, 0.8, -0.8, 1.6, -1.6, 2.6, -2.6], bent: 0.4,
    /** finding them: off the wall, and how much further back when you stand, in from its end, between two on one side, the narrowest side, the height that hides you, one step out, and how far you must see from there */ gap: 0.05, off: 0.5, inset: 0.37, every: 1.3, least: 0.35, hide: 0.9, lean: 0.75, view: 3.5, round: 0.5, apart: 0.7,
  },
  magnet: { range: 45, cone: 0.075, speed: 27, time: 2.2, lift: 1.1, damage: 75, /** for hitting something solid after flying at least this far */ wall: 15, far: 3 },
  kickback: { force: 52, most: 15, ground: 0.6, up: 7.5, side: 16, /** above this it only holds you up, so nobody fights from the clouds */ ceiling: 4, /** aim lower than this in the air and it is flight, not fighting */ down: -0.6 },
  snapback: { speed: 30, longest: 1.1, gap: 0.35 },
  sleeve: { health: 140, /** half the angle it covers, in radians */ half: 0.95, move: 0.88, /** how far from your middle it stands, and from where to where it covers you standing up */ out: 0.5, low: 0.45, top: 1.42, /** the share of a blast it takes, and the most one blow (a knife) can do to it */ blast: 0.8, blow: 90, /** what a thrown piece bouncing off does to it */ knock: 12 },
  double: { speed: 6.4, health: 40, /** its pace as it sets off, and how fast it picks up */ start: 2.6, gain: 3, turn: 8, /** seconds sideways along something before that becomes its way */ lost: 1.6, /** seconds between its harmless shots */ every: [1.1, 2.6], /** a bot this near sees through it after this long */ near: 12, doubt: 1.5 },
  hood: { still: 0.06, moving: 0.38, shown: 0.9, /** seconds a shot or a hit gives you away */ time: 0.8, /** how fast the picture settles, and is lost */ settle: 5, lose: 16, /** how far off a bot could notice someone in plain view */ sight: 45 },
  ear: { range: 28, /** metres to a step */ stride: 1.7, run: 2.3, /** slower than this is no step */ least: 1.2, walk: 0.45, sprint: 0.8, land: 1 },
  foam: { throw: 11, lift: 2, gravity: 13, grow: 0.5, wide: 3.4, high: 2.1, thick: 0.6, health: 420, life: 20, /** how wide a panel is, more or less */ panel: 0.68, /** blasts count this many times over */ blast: 3 },
  arm: { range: 24, half: 0.7, every: 0.34, damage: 12, spread: 0.035, /** seconds to swing on to someone new */ swing: 0.4, turn: 12, side: 0.28, up: 0.1 },
  /** Mag Plate: how far ahead it lands, half its width, how high off it still counts, and what it leaves you: walking pace, jump, and seconds it hangs on after you step off */
  plate: { out: 3.6, half: 2, over: 0.4, walk: 0.3, hop: 0.45, linger: 0.5, life: 20 },
  /** Pulse Glasses: how far they see, seconds between pulses, how many, and how long a body stays shown */
  specs: { range: 40, every: 2.5, pulses: 2, shown: 0.55 },
  winch: { range: 28, speed: 16, hauls: 3, /** what is left of the speed at each end, and the metres it takes to get to and from full */ ease: 0.3, away: 1.5, close: 2.2, /** shooting with one hand */ spread: 0.03, /** letting go: how much speed you keep, the hop on top, the most of it that goes up and how long it carries you */ keep: 0.75, hop: 3, up: 7, glide: 0.6, /** how far under the bite you hang, how high you can end up, and the shortest haul worth firing for */ hang: 1.35, top: 7.5, least: 1, /** how much higher than usual it can help you over a ledge */ boost: 0.9, /** it won't leave you hanging over a drop deeper than this */ drop: 12, /** metres hauled before the button fires again */ again: 1 },
} as const;

/** what bots bring */
export const BOT_GEAR: GearId[] = ['stim', 'knees', 'magnet', 'sleeve', 'double', 'hood', 'ear', 'foam', 'arm', 'plate', 'specs'];

/* Attachments whose work isn't one of the gun's own numbers. The rest are in parts.ts. */
export const PX = {
  /** zoom on top of the gun's normal aim, seconds to get there and back, and the damage in one blow that shakes it loose. A sniper's scope starts wider than usual by the root of `times` and ends tighter by the same */
  lens: { times: 2.2, time: 0.7, back: 0.18, hard: 40 },
  /** seconds without firing or reloading before the first round, and between rounds after that */
  feed: { wait: 1.5, every: 0.45 },
  /** seconds crouched and slower than `still` before the legs lock, and what is left of the kick */
  bipod: { time: 0.35, still: 0.4, kick: 0.45 },
  /** metres before it can go off, and the fuse when there is nothing to measure */
  airburst: { safe: 4, fuse: 1.5 },
  /** how much sooner you can shoot after a sprint */
  grip: 0.7,
  /** how far off a shot is noticed, and with a muzzle brake */
  loud: [28, 42],
} as const;

/** attachments bots know what to do with, and how often they bring one: a first, then a second */
export const BOT_PARTS: Record<'easy' | 'normal', { knows: PartId[]; chance: number[] }> = { easy: { knows: ['dot', 'mag', 'gyro'], chance: [0.2] }, normal: { knows: ['dot', 'silencer', 'barrel', 'choke', 'mag', 'gyro', 'feed', 'laser', 'holo', 'brake', 'quick', 'grip'], chance: [0.4, 0.4] } };

/** Augments bots carry: one of each kind, from those that do something for the way they play. Nobody who can't sit still gets Hibernate, and footprints and outlines are for eyes */
export const BOT_AUGS: Record<'easy' | 'normal', AugmentId[]> = { easy: ['carbon', 'tendons', 'mesh', 'bearings', 'harness', 'salvage', 'echo', 'blackbox'], normal: ['carbon', 'evasion', 'tendons', 'adrenal', 'mesh', 'bearings', 'harness', 'draw', 'reflex', 'salvage', 'trace', 'echo', 'nape', 'blackbox'] };

/* Killstreaks: pick three, no two at the same number of kills. They go with every loadout. What each one does is in streaks.ts. */
export type StreakId = 'signal' | 'stray' | 'care' | 'rats' | 'turncoat' | 'hotwire' | 'gridlock' | 'hellfall' | 'nest' | 'overclock' | 'overwatch' | 'gunner' | 'hound' | 'blackout' | 'takeover' | 'reaper' | 'killswitch' | 'singularity';
export interface Streak { id: StreakId; name: string; kills: number; about: string; /** you choose the spot first */ place?: boolean; /** you fly, drive or aim it yourself */ pilot?: boolean; /** nobody picks it: everyone earns it, and it goes off the moment it is earned */ free?: boolean }
/** cheapest first */
export const STREAKS: Streak[] = [
  { id: 'signal', name: 'Dead Signal', kills: 3, about: 'A hijacked satellite shows every enemy on your side\'s radar for 20 seconds.' },
  { id: 'stray', name: 'Stray', kills: 4, about: 'A stray drone follows you for 30 seconds and shoots whoever it sees. They can shoot it down.' },
  { id: 'care', name: 'Care Drop', kills: 4, place: true, about: 'Marks a spot for a crate with a random killstreak inside. Stand by it to open it. Enemies can steal it.' },
  { id: 'turncoat', name: 'Turncoat', kills: 5, place: true, about: 'An enemy turret that changed sides. Put it down and it guards the spot for 45 seconds.' },
  { id: 'hotwire', name: 'Hotwire', kills: 5, pilot: true, about: 'Drive a stolen delivery robot with a cannon on top for 25 seconds. It blows up at the end.' },
  { id: 'gridlock', name: 'Gridlock', kills: 5, place: true, about: 'A pylon electrifies the ground around it for 16 seconds. Enemies inside are slowed and shocked.' },
  { id: 'hellfall', name: 'Hellfall', kills: 5, pilot: true, about: 'Steer a missile down from the sky. Fire to split it into a cluster.' },
  { id: 'nest', name: 'Crow\'s Nest', kills: 6, pilot: true, about: 'Look through a sniper rifle hung high over the map for 20 seconds. One hit kills.' },
  { id: 'overclock', name: 'Overclock', kills: 6, place: true, about: 'Drops a giant reactor barrel that slowly cooks every enemy near it, even through walls, for 25 seconds.' },
  { id: 'rats', name: 'Rat Pack', kills: 7, about: 'Three wheeled robots hunt down the nearest enemies and blow up.' },
  { id: 'overwatch', name: 'Overwatch', kills: 8, about: 'A pilotless gunship circles the map and fires on enemies. They can shoot it down.' },
  { id: 'gunner', name: 'Door Gunner', kills: 8, pilot: true, about: 'Take over the cannon of a circling gunship for 22 seconds. Its rounds explode.' },
  { id: 'hound', name: 'Hound', kills: 8, about: 'A four-legged robot runs enemies down for 28 seconds. It takes a lot of bullets to stop.' },
  { id: 'blackout', name: 'Blackout', kills: 9, about: 'Kills the enemy\'s displays, radar and machines, and leaves them in the dark for 15 seconds.' },
  { id: 'takeover', name: 'Takeover', kills: 10, about: 'Nano-tech swallows the map for 20 seconds. Spikes burst out of any wall an enemy gets close to.' },
  { id: 'reaper', name: 'Reaper Grid', kills: 12, about: 'Six lasers from orbit chase enemies across the map for 14 seconds. Only a solid floor above stops them.' },
  { id: 'killswitch', name: 'Kill Switch', kills: 20, about: 'Rogue code seizes the power grid under the map. Two blasts, 10 seconds apart, kill every enemy wherever they are. The match goes on.' },
  { id: 'singularity', name: 'Singularity', kills: 30, free: true, about: 'Everyone earns it at 30 kills in one life, on top of their three. Killstreak kills don\'t count. The machine takes over every screen for 15 seconds, then you win.' },
];
export const streakOf = (id: string) => STREAKS.find((s) => s.id === id) ?? STREAKS[0];
/** the ones you can pick */
export const PICKABLE = STREAKS.filter((s) => !s.free);
/** the one everyone earns */
export const TOP = STREAKS.find((s) => s.free)!;
export const USUAL: StreakId[] = ['signal', 'hellfall', 'overwatch'];
/** three different ones at three different kill counts, cheapest first, whatever came in. A later one at a count already taken is left out */
export const threeOf = (v: unknown): StreakId[] => {
  const got: StreakId[] = [], fits = (x: unknown) => { const s = PICKABLE.find((q) => q.id === x); return !!s && got.length < 3 && !got.some((g) => streakOf(g).kills === s.kills); };
  for (const x of Array.isArray(v) ? v : []) if (fits(x)) got.push(x as StreakId); for (const s of [...USUAL, ...PICKABLE.map((q) => q.id)]) if (fits(s)) got.push(s);
  return got.sort((a, b) => streakOf(a).kills - streakOf(b).kills);
};
/** a bot's three: one cheap, one in the middle and one big, Kill Switch included */
export const botStreaks = (r: () => number): StreakId[] => { const one = (a: number, b: number) => { const all = PICKABLE.filter((s) => s.kills >= a && s.kills <= b); return all[Math.floor(r() * all.length)].id; }; return threeOf([one(3, 5), one(6, 9), one(10, 20)]); };

/** a full loadout, as the match sees it */
export interface Kit { guns: Weapon[]; equipment: EquipId; augments: AugmentId[]; gear: GearId; streaks: StreakId[] }
export const kitOf = (guns: Weapon[] = [AMX27, PISTOL], equipment: EquipId = 'frag', augments: AugmentId[] = [], gear: GearId = 'boots', streaks: readonly unknown[] = USUAL): Kit => ({ guns, equipment, augments: cleanAugs(augments).filter((a): a is AugmentId => !!a), gear, streaks: threeOf(streaks) });
