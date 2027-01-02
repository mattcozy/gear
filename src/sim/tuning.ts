// Every number that decides how moving feels. Metres and seconds.
export const TICK = 1 / 60;

export const MOVE = {
  walk: 4.86,
  sprint: 7.02,
  crouch: 2.6,
  aim: 2.7,
  backwards: 0.85,
  groundGrip: 18,
  /** getting up to speed, and easing down from one speed to a slower one, are softer than turning around, so moves run into each other */
  startGrip: 16,
  easeGrip: 9.5,
  /** and never slower than this many metres a second, every second, so you really arrive at a speed or a stop instead of creeping up on it */
  snap: 16,
  /** Air control. 14 would match the ground, 2 would be almost none. */
  airGrip: 9,
  gravity: 17,
  jump: 6.1,
  /** a jump pressed this long before landing, or this long after leaving a ledge, still counts */
  jumpBuffer: 0.2,
  /** any other press (fire, swap, reload, knife, equipment) made this long before you are free still counts */
  pressBuffer: 0.2,
  coyote: 0.09,

  /** seconds of sprint from full, wait before it refills, and seconds to refill */
  stamina: 4,
  staminaWait: 0.7,
  staminaRefill: 3,
  /** once empty, sprint stays locked until this much is back */
  staminaRestart: 0.25,
  sprintOut: 0.1,

  slideTime: 0.62,
  slideSpeed: 11.05,
  slideEndSpeed: 5.4,
  /** still holding sprint: a slide settles into the run instead of dropping below it and picking up again */
  slideInto: 6.5,
  /** how the speed goes: 1 is a straight line, more spends it early and glides out */
  slideEase: 1.5,
  /** how hard a slide leans towards where you look or push, and how fast it gets going */
  slideSteer: 3,
  /** pushing this far back against a slide stops it, once `slideGun` seconds have gone */
  slideBrake: 0.5,
  slideGrip: 20,
  /** wait after a slide ends, however it ends, before the next one */
  slideCooldown: 0.2,
  /** pressing slide again this close to the end of one asks for the next. Earlier than that stands you up. */
  slideBuffer: 0.2,
  /** full push only comes back this long after a slide. Straight away you only get `slideTired`: the one number for how much chaining pays.
      Chaining nonstop is worth about 5% over sprinting at 7.5. */
  slideRest: 1.1,
  slideTired: 7.45,
  /** firing or aiming in a slide: 'ends' it once `slideGun` seconds have gone, 'waits' until it is over, or is 'free' for everyone. Evasion is always free. */
  slideFire: 'ends' as 'ends' | 'waits' | 'free',
  slideGun: 0.14,

  radius: 0.32,
  height: 1.78,
  crouchHeight: 1.2,
  slideHeight: 1.0,
  eye: 1.6,
  crouchEye: 1.02,
  slideEye: 0.78,
  /** your eyes stay at least this far under whatever is over your head */
  eyeRoom: 0.15,
  step: 0.45,
  /** the most a wall can push you in one tick, whatever went wrong */
  push: 0.35,

  /** ledges this far above your feet get climbed when you jump at them */
  mantleMin: 0.5,
  mantleMax: 1.42,
  mantleReach: 0.55,
  /** seconds for the highest one, and for a knee-high one */
  mantleTime: 0.26,
  mantleQuick: 0.17,
  /** how squarely you have to be pushing at a ledge to climb it: 1 is dead on, 0 is along it */
  mantlePush: 0.64,
  /** you come off the top at a run, a walk, or nearly still, whichever you are asking for */
  mantleRun: 6.4,
  mantleWalk: 4.6,
  mantleStop: 0.8,

  /** ladders: how fast you climb, how far down you have to look to go down instead, how squarely you push at one to take hold, and the wait before the next grab */
  ladder: 2.4,
  ladderDown: -0.35,
  ladderPush: 0.6,
  ladderAgain: 0.45,
  /** how far apart the rungs are, and how hard jump pushes you off */
  rung: 0.3,
  ladderOff: 2.6,
} as const;

export const HEALTH = { max: 100, regenWait: 4, regenRate: 40, respawn: 2, protection: 1.1 } as const;

/** Gun Ladder */
export const LADDER = {
  /** the most a match can last, in seconds, and how long the next gun takes to come up */
  seconds: 600, swap: 0.35,
  /** what kills and medals are multiplied by, which keeps points a minute level with the other modes */
  pay: 1.2,
} as const;

/** Upgrade. Seconds */
export const UPGRADE = {
  /** everyone is handed the next loadout this often, warned this long before, and the new gun takes this long to come up */
  every: 30, warn: 3, swap: 0.35,
  /** how many different loadouts one match deals out before it shuffles them again. Every screen builds them all before it starts */
  rolls: 24,
} as const;

/** Lockout. Seconds and metres */
export const LOCK = {
  rounds: 6, swap: 3,
  /** held in place, then the round, then the lockout clock once a server is encrypted, and the pause to take in the result */
  ready: 5, round: 120, lockout: 45, after: 5, /** the last result of a match */ last: 3,
  encrypt: 5, decrypt: 7.5,
  /** points everyone on the winning side gets for a round; and one life makes every kill and medal worth this many times more, which keeps points a minute level with the other modes */
  win: 250, pay: 2,
  /** how near a server's middle you have to be, and how far above or below it */
  reach: 1.75, tall: 1.3,
  /** walking over the key picks it up */
  key: 1.1,
  /** hands off the server and back on the gun */
  up: 0.22,
  /** the clock turns orange and starts to rise */
  hot: 10,
} as const;

/** Insanity: one player against everything. Seconds, metres, and minutes where it says so */
export const INSANITY = {
  /** what is in it so far. Invulnerability and the Rat Pack are written and waiting: add them here */
  kinds: ['infantry', 'runner', 'armored', 'shield', 'sapper', 'elite'] as readonly ('infantry' | 'armored' | 'shield' | 'runner' | 'sapper' | 'elite')[], powers: ['time', 'time', 'ammo', 'double', 'freeze', 'rage', 'turret'] as readonly ('time' | 'ammo' | 'double' | 'freeze' | 'rage' | 'guard' | 'turret' | 'rats')[], surges: true,
  clock: 120, warmup: 3, /** what kills and medals pay towards levels, next to a normal match, and the most one run can pay */ pay: 0.11, most: 4500, /** minutes that pay */ longest: 15,
  /** seconds to keep a combo: at none, at `tight` kills and past it; and what it starts with in overtime */
  hold: [7.5, 4.4], tight: 110, over: 6, mercy: 3.5,
  /** kills in a row, and what every point is worth from there */
  steps: [[0, 1], [3, 2], [6, 3], [10, 5], [15, 8], [20, 10], [30, 15], [40, 20], [55, 25], [70, 30], [90, 40], [120, 50]],
  perks: [5, 10, 15, 20, 30, 40, 50, 65, 80], gear: [10, 25, 40], gearAgain: 25,
  /** loot only counts for the combo while kills have paid for it: what a kill adds, the most saved up, and what one pick-up gives the timer back */
  loot: { kill: 2, most: 6, back: 1.6 },
  chip: { life: 10, pull: 3.4, take: 0.9, speed: 13, most: 24, points: 20, /** the share of a magazine in each */ rounds: 0.4 }, take: { points: 30, reach: 1.15, gun: 1.7 },
  /** a spot only fills up again once you have moved on from it */ away: 9, refill: { gun: 14, ammo: 14, kit: 26, gear: 70, power: 30 }, powerLife: 20, powerEvery: [24, 32], /** a supply drop: how far off it lands, how long it waits for you, and the seconds it is worth on top */ dropFar: 22, dropLife: 28, dropTime: 15, /** spare ammo, next to the usual */ pouch: 1.6, odds: 1 / 14, extra: 20,
  lasts: { double: 15, freeze: 8, rage: 12, guard: 7 },
  boost: { rage: 2 },
  /** the opening, then how many at once, how soon the next one comes, and how all of it climbs every minute. It never stops climbing */
  /** nobody comes at all, then only a couple, then it opens up */ quietly: 8, calm: 28, pair: 2, first: 5, more: 2, gap: 1.2, sooner: 0.28, least: 0.18, /** the crowd all this was balanced for: with fewer bodies they come quicker */ usual: 14,
  /** what their hits do, and how much more each minute, and each minute squared. A kill gives back `mend` health */ harm: [0.041, 0.001, 0.0003], mend: 18, /** the wait before healing, next to the usual: short, or a stray hit every few seconds would wear anyone down */ rest: 0.4, tough: [1, 0.03], skill: 14, /** seconds a hit on a big one gives the combo back, so wearing it down never costs you */ chew: 0.12,
  spawn: { near: 12, far: 22, lost: 30, stuck: 5, quiet: 3 }, event: 40,
  /** standing in one place: how wide that is, when you are told, and when the grenades come, and how often */
  still: { wide: 5, warn: 12, flush: 18, every: 4 },
  /** Killing with style. Each style on a kill pays points and fills the Overdrive meter, a lot less if it was one of your last `stale` styles. A fresh one also puts seconds on the clock, fewer as the run goes on */
  style: { stale: 3, again: 0.3, plain: 0.12, time: [1.2, 0.12, 0.35], far: 24, thread: 30, quick: 2.2 },
  /** Overdrive: styles to fill it, and how many more each time. Then for a few seconds ammo is free, everything is faster and harder, and every kill jumps to whoever stands near. Kills make it last, and pay out together at the end */
  drive: { first: 9, more: 1.5, most: 18, lasts: 8, kill: 0.45, longest: 16, damage: 1.6, move: 1.14, fire: 0.3, points: 2, arc: 4.5, shock: 75, pay: 60, crowd: 4 },
  /** going over the edge of Rise: what it costs, and how long you are safe once you are back */
  fall: { hurt: 40, least: 15, safe: 2 },
  fuse: { near: 2.3, time: 0.75, damage: 165, radius: 4.6, self: 0.2 }, dull: 0.35,
} as const;
