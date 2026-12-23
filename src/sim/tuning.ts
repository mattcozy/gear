// Every number that decides how moving feels. Metres and seconds.
export const TICK = 1 / 60;

export const MOVE = {
  walk: 4.5,
  sprint: 6.5,
  crouch: 2.4,
  aim: 2.5,
  backwards: 0.85,
  groundGrip: 14,
  /** Air control. 14 would match the ground, 2 would be almost none. */
  airGrip: 9,
  gravity: 17,
  jump: 6.1,
  /** a jump pressed this long before landing, or this long after leaving a ledge, still counts */
  jumpBuffer: 0.1,
  coyote: 0.09,

  /** seconds of sprint from full, wait before it refills, and seconds to refill */
  stamina: 4,
  staminaWait: 0.7,
  staminaRefill: 3,
  /** once empty, sprint stays locked until this much is back */
  staminaRestart: 0.25,
  sprintOut: 0.14,

  slideTime: 0.62,
  slideSpeed: 9.3,
  slideEndSpeed: 4.4,
  slideCooldown: 1.1,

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
  mantleTime: 0.34,
} as const;

export const HEALTH = { max: 100, regenWait: 4, regenRate: 40, respawn: 2, protection: 1.1 } as const;
