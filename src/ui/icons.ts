// Every small picture in the game, drawn as plain strokes so they stay clear at thumb size: GEAR, equipment, thumb buttons and medals.
import type { AugmentId, EquipId, GearId } from '../sim/kit';
import type { PartId } from '../sim/parts';

import type { StreakId } from '../sim/streaks';
import { medalOf, type MedalId } from '../sim/medals';

const P: Record<GearId, string> = {
  // a boot leaving the ground on two chevrons
  boots: '<path d="M17 4v11c0 3 2 4 5 5l9 3c3 1 4 2 4 5H12V4z"/><path d="M13 37l10-6 10 6M13 45l10-6 10 6" class="w"/>',
  // a boot side-on with jets behind the ankle
  stim: '<path d="M27 6v14c0 3 2 4 5 5l7 2c3 1 5 3 5 7H22V6z"/><path d="M22 25c-6-2-9 1-19 0 5 2 5 3 3 5 4 0 4 1 3 4 5-1 8 0 13 0" class="w"/><path d="M20 42h26" class="t"/>',
  // someone spread flat against a wall
  stick: '<path d="M40 4v40" class="w"/><circle cx="22" cy="11" r="4.5"/><path d="M25 18l-1 12M25 20l10-5M25 22l10 4M24 30l11-1M24 30l-1 6 12 5"/><path d="M36 13v4M36 24v4M36 27v4M36 39v4" class="w"/>',
  // a knee pad inside a roll
  knees: '<path d="M39 15a18 18 0 1 0 3 12"/><path d="M41 6v10H31"/><path d="M17 17c4-2 10-2 14 0l-1 11c-1 3-3 5-6 6-3-1-5-3-6-6z"/><path d="M19 24h10" class="t"/>',
  // a magnet pushing outwards
  magnet: '<path d="M8 17h9v11a7 7 0 0 0 14 0V17h9v11a16 16 0 0 1-32 0z"/><path d="M8 23h9M31 23h9" class="t"/><path d="M12 11l-3-4 5-1-3-4M36 11l-3-4 5-1-3-4M24 11V4" class="w"/>',
  // a glove fired backwards
  kickback: '<path d="M22 14h16a6 6 0 0 1 6 6v9a9 9 0 0 1-9 9H25l-3-4z"/><path d="M29 14v9M36 14v9M22 23h13a3 3 0 0 1 0 6h-6"/><path d="M15 26H4M9 20l-6 6 6 6" class="w"/>',
  // a cable curling back to its anchor
  snapback: '<circle cx="11" cy="38" r="5.5"/><path d="M38 42V20a13.5 13.5 0 0 0-27 0v7"/><path d="M5 21l6 7 6-7" class="w"/><path d="M31 42h14" class="t"/>',
  // a forearm behind five panels, fanned open
  sleeve: '<path d="M14 36L5 21 15 9 28 5l12 7 4 15z"/><path d="M14 36l1-27M14 36L28 5M14 36l26-24" class="t"/><path d="M4 45l12-11" class="w" style="stroke-width:7"/>',
  // someone, and a sheet of screen beside them hanging from a drone
  double: '<circle cx="12" cy="15" r="5.5" style="fill:currentColor"/><path d="M4 43V31c0-5 3-8 8-8s8 3 8 8v12"/><path d="M27 10h17M35.5 10V5M26 5h6M39 5h6" class="w"/><path d="M27 15h17v28H27z" stroke-dasharray="4 4.5"/><circle cx="35.5" cy="23" r="3.5"/><path d="M30 39c0-6 2-9 5.5-9s5.5 3 5.5 9" class="t"/>',
  // a hood breaking up into the wall behind it
  hood: '<path d="M27 4C14 6 8 16 8 28L5 44h22"/><path d="M27 14c-7 1-10 6-10 12 0 5 4 9 10 10"/><path d="M33 7h5v5h-5zM40 16h4v4h-4zM33 20h5v5h-5zM40 29h4v4h-4zM33 34h5v5h-5z" class="w" style="stroke-width:2.6"/>',
  // a flat hand on the floor, and the floor answering
  ear: '<path d="M7 5l3 12c1 4 3 7 7 7h25c2 0 2-5-1-5l-14-1-7-13"/><path d="M27 18l-4-6" class="t"/><path d="M4 30h40"/><path d="M14 36c5 4 15 4 20 0M9 40c8 7 22 7 30 0" class="w"/>',
  // a small can under a lumpy wall
  foam: '<path d="M7 31c-5-3-4-10 2-11 0-7 6-10 11-7 3-7 13-7 16 0 7 0 10 7 6 11 4 4 1 9-3 9"/><path d="M4 44h40M41 33v11"/><path d="M17 23h.1M27 18h.1M35 25h.1" style="stroke-width:4"/><path d="M12 30h13v14H12zM16 30v-4h5v4" class="w"/>',
  // an arm bolted behind the shoulder, holding a pistol
  arm: '<path d="M4 44c0-9 4-14 12-14 7 0 11 4 12 14"/><path d="M12 30L7 14 22 7"/><circle cx="7" cy="14" r="3.5" style="fill:currentColor"/><circle cx="23" cy="7" r="3" style="fill:currentColor"/><path d="M23 8l3 9M23 17h21v6H31v8h-6v-8h-2z" class="w"/>',
  // a drum of cable on a forearm, and the hook it has thrown
  winch: '<path d="M4 45l9-9M12 44l8-8"/><circle cx="19" cy="29" r="9"/><circle cx="19" cy="29" r="3" class="t"/><path d="M25 22L36 11" class="t"/><path d="M33 14l4-4c4-4 8 0 6 4-1 3-5 4-8 3M31 9l3 3" class="w"/>',
  // a square of floor, lit, and the swipe that sent it
  plate: '<path d="M4 40l10-12h30L34 40z"/><path d="M9 34h30M18 28l-6 12M29 28l-4 12" class="t"/><path d="M8 18c8-9 22-11 32-5M36 8l4 5-6 2" class="w"/>',
  // a pair of glasses, and the pulse going out from them
  specs: '<rect x="5" y="25" width="15" height="10" rx="3"/><rect x="28" y="25" width="15" height="10" rx="3"/><path d="M20 29c2-2 6-2 8 0"/><path d="M8 17c10-7 22-7 32 0M14 10c7-4 13-4 20 0" class="w"/><path d="M14 43h20" class="t"/>',
};
const svg = (d: string) => `<svg class="gi" viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`;
export const gearIcon = (id: GearId) => svg(P[id]);

const blade = '<path d="M43 5C30 9 20 18 15 28l5 5C30 28 39 18 43 5z"/><path d="M11 24l13 13"/><path d="M15 33L5 43" class="w"/>';
const E: Record<EquipId, string> = {
  frag: '<path d="M17 18h12c5 3 8 7 8 13 0 8-6 13-14 13S9 39 9 31c0-6 3-10 8-13z"/><path d="M18 18v-7h10v7M28 11h6l6 12"/><path d="M10 31h26M23 19v24" class="t"/><circle cx="13" cy="9" r="5" class="w"/>',
  // one piece of steel with a hole in the grip, and the line it flies along
  tknife: '<path d="M44 4L24 14l-6 10 6 6 10-6z"/><path d="M19 23L9 33a4.5 4.5 0 1 0 6 6l10-10"/><path d="M30 38l-6 6M40 30l-8 8" class="w"/>',
  thermite: '<path d="M14 24h20v20H14z"/><path d="M14 31h20M14 37h20" class="t"/><path d="M24 4c1 5 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6 1 1 2 2 2 3 1-2 1-5 1-8z" class="w"/>',
  flash: '<path d="M12 22h15v22H12zM15 22v-6h9v6"/><path d="M12 29h15M12 37h15" class="t"/><path d="M37 5v7M37 20v7M26 9l4 3M44 9l-4 3M30 20l-3 2M44 23l-4-3" class="w"/>',
  mine: '<path d="M5 36h38l-5-10H10z"/><path d="M5 36v5h38v-5M17 26v-5h14v5"/><path d="M24 14V6M15 15l-4-6M33 15l4-6" class="w"/>',
  glass: '<path d="M22 4l8 17-10 8-6-9z"/><path d="M36 20l7 14-12 1-3-7z"/><path d="M12 30l9 5-5 9-11-3z"/><path d="M31 41l7 3M4 22l4 2" class="w"/>',
  // a can on its side of a cloud taller than it is
  smoke: '<path d="M7 26h11v18H7zM9 26v-5h7v5"/><path d="M7 32h11" class="t"/><path d="M24 44h13c6 0 9-7 5-11 4-5 1-12-5-11 0-7-9-10-13-5-3-4-9-3-10 1"/><path d="M25 36c0-4 5-6 8-3M27 26c1-3 4-4 7-2" class="w"/>',
  // a round charge with a lit band, and lightning off it
  digi: '<circle cx="18" cy="30" r="12"/><path d="M6 30h24" class="t"/><path d="M14 18v-5h8v5"/><path d="M36 4l-6 10h6l-5 10M44 16l-5 6h4l-4 6" class="w"/>',
};
export const equipIcon = (id: EquipId) => svg(E[id]);

export type ActionId = 'fire' | 'aim' | 'jump' | 'drop' | 'slide' | 'knife' | 'climb';
const head = 'style="fill:currentColor"', A: Record<ActionId, string> = {
  fire: `<g transform="rotate(42 24 24)"><path d="M18 20c0-7 2-12 6-17 4 5 6 10 6 17z" ${head}/><path d="M18 20l-3 5v14h18V25l-3-5"/><path d="M14 45h20" class="w"/></g>`,
  aim: '<circle cx="24" cy="24" r="14"/><path d="M24 4v11M24 33v11M4 24h11M33 24h11"/><circle cx="24" cy="24" r="3" class="d"/>',
  jump: `<circle cx="30" cy="7" r="4.4" ${head}/><path d="M27 15l-4 12" style="stroke-width:6.5"/><path d="M27 16l9 4 5-5M26 16l-9 1-4 7" style="stroke-width:3.6"/><path d="M23 27l10 2 1 9M23 27l-6 8-10-1" style="stroke-width:4.6"/><path d="M41 43V28M36 33l5-5 5 5" class="w"/>`,
  // hands off the wall, straight down
  drop: `<path d="M42 3v42"/><circle cx="24" cy="9" r="4.4" ${head}/><path d="M23 18l1 11" style="stroke-width:6.5"/><path d="M22 18l-7-7M25 18l7-6" style="stroke-width:3.6"/><path d="M23 30l-3 12M25 30l5 11" style="stroke-width:4.6"/><path d="M8 20v18M3 33l5 5 5-5" class="w"/>`,
  slide: `<circle cx="35" cy="13" r="4.4" ${head}/><path d="M31 20l-8 11" style="stroke-width:6.5"/><path d="M31 20l9 6 1 8M29 20l-9 1-5-4" style="stroke-width:3.6"/><path d="M23 32l-8-6-5 9M23 33L5 38" style="stroke-width:4.6"/><path d="M5 45h22M33 45h10" class="w"/>`,
  knife: blade,
  climb: `<path d="M28 45V22h17" class="w"/><circle cx="17" cy="15" r="4.4" ${head}/><path d="M16 23l-2 11" style="stroke-width:6.5"/><path d="M17 22l10-4M17 24l10-3" style="stroke-width:3.6"/><path d="M14 34l9 1 1 8M14 34l-5 10" style="stroke-width:4.6"/><path d="M37 16V4M32 9l5-5 5 5" class="w"/>`,
};
export const actionIcon = (id: ActionId) => svg(A[id]);

const M: Record<MedalId, string> = {
  high: '<path d="M12 44v-4c0-5 5-8 12-8s12 3 12 8v4"/><circle cx="24" cy="18" r="11"/><path d="M24 2v9M24 25v3M10 18h4M34 18h4" class="w"/><circle cx="24" cy="17" r="3.4" class="d"/>',
  far: '<path d="M4 40h40M4 40v-6M14 40v-4M24 40v-4M34 40v-4"/><path d="M5 26L26 15" stroke-dasharray="5 6"/><circle cx="35" cy="12" r="8" class="w"/><circle cx="35" cy="12" r="2.4" class="d"/>',
  close: blade,
  deliver: '<path d="M14 24h10c4 2 6 6 6 10 0 6-5 10-11 10S8 40 8 34c0-4 2-8 6-10z"/><path d="M15 24v-5h8v5M23 19h5l4 8"/><path d="M36 14V4M40 18l7-6M41 24h6M31 15l-5-7" class="w"/>',
  even: '<path d="M15 42V8M6 17l9-10 9 10"/><path d="M33 6v34M24 31l9 10 9-10" class="w"/>',
  ingear: '<path d="M15 11a17 17 0 1 0 18 0"/><path d="M24 4v19" class="w"/>',
  unplug: '<path d="M4 38c8 0 8-6 12-10M12 20l16 16c4-2 7-6 7-10L22 13c-4 0-8 3-10 7z"/><path d="M27 17l6-6M33 23l6-6"/><path d="M39 33l5 2M34 38l2 6M43 26h3" class="w"/>',
  thread: '<path d="M3 25h9l5-15 8 29 5-14h4"/><path d="M39 25h6" class="w"/>',
  two: '<path d="M9 22c0-8 2-12 6-15 4 3 6 7 6 15v14H9zM27 22c0-8 2-12 6-15 4 3 6 7 6 15v14H27z"/><path d="M8 43h14M26 43h14" class="w"/>',
  room: '<path d="M12 44V5h24v39M4 44h40"/><path d="M12 5l13 6v33"/><path d="M31 15v0M31 25v0M31 35v0" class="w" style="stroke-width:5.5"/>',
  // a server rack with a closed lock, an open one, and one man left of four
  encrypt: '<path d="M6 5h24v38H6zM6 17h24M6 29h13"/><path d="M12 11h6M12 23h6"/><path d="M25 32v-4a6 6 0 0 1 12 0v4M22 32h18v12H22z" class="w"/>',
  ladder: '<path d="M14 5v38M34 5v38M14 13h20M14 22h20M14 31h20"/><path d="M24 2l6 9v17H18V11zM15 28h18M24 28v12" class="w"/>',
  decrypt: '<path d="M6 5h24v38H6zM6 17h24M6 29h13"/><path d="M12 11h6M12 23h6"/><path d="M25 32v-6a6 6 0 0 1 11-3M22 32h18v12H22z" class="w"/>',
  // a slab with a hole broken through it, and two men behind one another on a single line
  through: '<path d="M18 3v15l4 6-4 6v15M30 3v13l-4 8 4 8v13M18 3h12M18 45h12"/><path d="M2 24h12M33 24h13M40 18l6 6-6 6" class="w"/>',
  collateral: '<circle cx="15" cy="13" r="5.5"/><path d="M6 44V30c0-5 3-8 9-8s9 3 9 8v14"/><circle cx="34" cy="13" r="5.5"/><path d="M27 23c2-1 4-1 7-1 6 0 9 3 9 8v14M29 44V31"/><path d="M1 33h45M40 27l6 6-6 6" class="w"/>',
  last: '<circle cx="24" cy="13" r="6" class="w"/><path d="M14 44V31c0-6 4-9 10-9s10 3 10 9v13" class="w"/><path d="M4 20l6 6M10 20l-6 6M38 20l6 6M44 20l-6 6"/>',
};
/** steel, amber or ember by what it is worth: lit side, shaded side */
const TONE: Record<number, [string, string]> = { 25: ['#d3d8db', '#8d969c'], 50: ['#f0bb45', '#b07c17'], 100: ['#ff7a4d', '#c23c16'] };
// a machined washer with eight teeth, lit from the top left
const washer = (() => { let d = ''; const n = 8, q = (Math.PI * 2) / n, p = (r: number, a: number) => `${(50 + Math.sin(a) * r).toFixed(1)} ${(50 - Math.cos(a) * r).toFixed(1)}`; for (let i = 0; i < n; i++) { const a = i * q; d += `${i ? 'L' : 'M'}${p(49, a - q * 0.27)}A49 49 0 0 1 ${p(49, a + q * 0.27)}L${p(42.5, a + q * 0.36)}A42.5 42.5 0 0 1 ${p(42.5, a + q * 0.64)}`; } return d + 'z'; })();
let uid = 0;
export function medalBadge(id: MedalId): string {
  const [lit, shade] = TONE[medalOf(id).points], clip = 'mb' + uid++;
  return `<svg class="badge" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${clip}"><path d="M0 0H100L0 100z"/></clipPath></defs><path d="${washer}" fill="${shade}" stroke="#14181a" stroke-width="3"/><path d="${washer}" fill="${lit}" clip-path="url(#${clip})"/><circle cx="50" cy="50" r="34.5" fill="#14181a"/><circle cx="50" cy="50" r="31.5" fill="none" stroke="${lit}" stroke-width="1.6" opacity=".55"/><svg x="28" y="28" width="44" height="44" viewBox="0 0 48 48" class="gi" style="color:#f4f2ea;stroke-width:3.6">${M[id]}</svg></svg>`;
}
const ST: Record<StreakId, string> = {
  // a dish listening
  signal: '<path d="M8 16a18 18 0 0 0 22 22z"/><path d="M19 27l9-9"/><circle cx="30" cy="16" r="2.5"/><path d="M27 6a15 15 0 0 1 14 14M28 41h-14l5-8" class="w"/>',
  // a missile coming down
  hellfall: '<path d="M24 44l-6-9V15h12v20z"/><path d="M18 25l-7-6V9l7 5M30 25l7-6V9l-7 5"/><path d="M24 11V4M19 9V5M29 9V5" class="t"/><path d="M18 30h12" class="t"/>',
  // a gunship between two rotors
  overwatch: '<path d="M17 19h14l3 8-5 9h-10l-5-9z"/><path d="M3 13h16M29 13h16" class="w"/><path d="M11 13v8l6 2M37 13v8l-6 2"/><path d="M24 36v7M21 28h6" class="t"/>',
  // a quadcopter from above, one eye
  stray: '<path d="M14 14l20 20M34 14L14 34"/><circle cx="10" cy="10" r="6.5"/><circle cx="38" cy="10" r="6.5"/><circle cx="10" cy="38" r="6.5"/><circle cx="38" cy="38" r="6.5"/><circle cx="24" cy="24" r="6" class="d"/>',
  // a crate under a parachute
  care: '<path d="M5 20C6 9 14 4 24 4s18 5 19 16c-4-3-8-3-11 0-5-4-11-4-16 0-3-3-7-3-11 0z"/><path d="M6 21l10 9M42 21l-10 9" class="t"/><path d="M15 30h18v14H15z" class="w"/>',
  // a rat on wheels: ear, nose, tail
  rats: '<path d="M10 33c0-11 7-17 17-17 6 3 12 8 18 17z"/><circle cx="25" cy="14" r="5.5"/><circle cx="18" cy="38" r="5" style="fill:currentColor"/><circle cx="36" cy="38" r="5" style="fill:currentColor"/><path d="M10 33C2 33 1 25 6 23s6-8 1-11" class="w"/>',
  // a gun on a tripod, spun round to face the other way
  turncoat: '<path d="M10 20h17v10H10zM27 25h17"/><path d="M19 30v5M19 35L8 45M19 35l11 10"/><path d="M34 14C30 4 14 3 9 11M8 3v9h9" class="w"/>',
  // a delivery box on wheels with a cannon on the roof
  hotwire: '<path d="M5 22h33v14H5z"/><circle cx="13" cy="40" r="5" style="fill:currentColor"/><circle cx="31" cy="40" r="5" style="fill:currentColor"/><path d="M14 21v-6h10v6" /><path d="M24 15l19-8" class="w" style="stroke-width:5"/>',
  // a pylon throwing current both ways
  gridlock: '<path d="M24 4l-8 40M24 4l8 40M20 22h8M18 33h12M11 44h26"/><path d="M12 8L5 18h7L5 29M36 8l7 10h-7l7 11" class="w"/>',
  // a long scoped rifle hung on two cables
  nest: '<path d="M4 5h40M12 5v22M36 5v24" class="t"/><path d="M3 41V29h17l3 3v5h-9z"/><path d="M23 33h23" style="stroke-width:4"/><path d="M16 21h16" class="w" style="stroke-width:6.5"/>',
  // a banded reactor barrel giving off heat
  overclock: '<path d="M9 21v18c0 3 7 6 15 6s15-3 15-6V21"/><ellipse cx="24" cy="21" rx="15" ry="5"/><path d="M9 31c0 3 7 6 15 6s15-3 15-6"/><path d="M16 11c-3-4 3-4 0-9M24 11c-3-4 3-4 0-9M32 11c-3-4 3-4 0-9" class="w"/>',
  // three spinning barrels on a mount, firing
  gunner: '<path d="M4 11h13v18H4zM17 13h16M17 20h16M17 27h16M28 11v18"/><path d="M12 29l-5 15M12 29l6 15"/><path d="M39 20h6M38 12l5-5M38 28l5 5" class="w"/>',
  // four bent legs and a sensor for a head
  hound: '<path d="M9 17h23v8H9z"/><path d="M12 25l-6 8 5 10M17 25l-1 9 6 9M27 25l-3 9 5 9M31 25l4 9-1 9"/><path d="M32 18l6-9h7v7l-9 5z"/><circle cx="41" cy="12" r="3" class="d"/>',
  // a screen struck out
  blackout: '<path d="M4 9h40v26H4zM24 35v8M14 43h20"/><path d="M12 29L36 15" class="w" style="stroke-width:5"/>',
  // shards bursting out of a surface
  takeover: '<path d="M3 43h42"/><path d="M8 43L4 24l13 19M31 43l13-23-3 23"/><path d="M15 38L22 4l11 32" class="w"/><path d="M9 13v0M36 9v0" style="stroke-width:5"/>',
  // a satellite ruling beams straight down
  reaper: '<path d="M18 4h12v11H18zM3 6h9v7H3zM36 6h9v7h-9zM12 9.5h6M30 9.5h6"/><path d="M10 21v20M24 21v20M38 21v20" class="w"/><path d="M5 45h10M19 45h10M33 45h10"/>',
  // a power switch, with sparks off it
  killswitch: '<path d="M15 13a15 15 0 1 0 18 0"/><path d="M24 5v18" class="w"/><path d="M6 6l4 4M42 6l-4 4" style="stroke-width:3"/>',
  // a machine eye, wide open
  singularity: '<path d="M3 24c6-10 13-15 21-15s15 5 21 15c-6 10-13 15-21 15S9 34 3 24z"/><circle cx="24" cy="24" r="7" class="w"/><circle cx="24" cy="24" r="2.5" style="fill:currentColor"/>',
};
export const streakIcon = (id: StreakId) => svg(ST[id] ?? ST.signal);

/* Attachments, side on, muzzle to the left like the guns. The parts marked with a class of their own move, slowly, in the menu */
const F: Record<PartId, string> = {
  dot: '<path d="M10 38h28M14 38v-5h20v5"/><path d="M14 33V13c0-3 2-5 5-5h10c3 0 5 2 5 5v20z"/><circle cx="24" cy="21" r="3" class="d"/>',
  // a drop of clear liquid held in a ring, bulging as it zooms
  lens: '<path d="M10 42h28M18 42v-5M30 42v-5"/><circle cx="24" cy="21" r="16"/><g class="swell"><path d="M24 9c6 6 6 18 0 24-6-6-6-18 0-24z" class="w"/></g><path d="M12 21h4M32 21h4" class="t"/>',
  silencer: '<path d="M4 17h31v14H4zM35 21h9v6h-9"/><path d="M11 17v14M18 17v14M25 17v14" class="t"/><path d="M8 40h20M8 8h20" class="w" stroke-dasharray="2 6"/>',
  barrel: '<path d="M4 20h28v8H4zM32 16h12v16H32z"/><path d="M4 16v16" class="w"/><path d="M12 38H4l4-4M4 38l4 4" class="w"/><path d="M16 38h16" class="w"/>',
  choke: '<path d="M44 14H26L10 20v8l16 6h18z"/><path d="M26 14v20" class="t"/><path d="M4 21h3M2 24h5M4 27h3" class="w"/>',
  mag: '<path d="M14 5h17l-2 17 4 20H17L13 22z"/><path d="M13 22h16" class="t"/><path d="M39 26v14M32 33h14" class="w"/>',
  // a flywheel inside a grip
  gyro: '<path d="M13 4h22l-2 10v22c0 4-4 8-9 8s-9-4-9-8V14z"/><g class="whirl"><circle cx="24" cy="25" r="7" class="w"/><path d="M24 18v14M17 25h14" class="w"/></g>',
  // rounds pulled up between two poles
  feed: '<path d="M11 44V12c0-4 3-7 7-7h12c4 0 7 3 7 7v32"/><path d="M11 36h6M31 36h6" class="t"/><g class="rise"><path d="M20 21l4-5 4 5v5h-8z" class="w"/><path d="M20 35l4-5 4 5v5h-8z" class="w"/></g>',
  // a square window, a ring and a dot hanging in it
  holo: '<path d="M8 40h32M12 40v-5h24v5"/><path d="M10 35V9h28v26z"/><circle cx="24" cy="21" r="8" class="w"/><circle cx="24" cy="21" r="1.6" class="d"/>',
  // gas thrown out and back through slanted ports
  brake: '<path d="M8 17h24v14H8zM32 20h12v8H32z"/><path d="M14 17l3 14M21 17l3 14" class="t"/><path d="M12 12L6 5M20 12l-4-8M12 36l-6 7M20 36l-4 8" class="w"/>',
  // a short mag with a loop to pull it by
  quick: '<path d="M16 6h16l-1 12 2 12H19l-3-10z"/><path d="M16 18h15" class="t"/><path d="M22 30c0 6-1 11 4 11s5-5 4-11"/><path d="M42 12v20M37 27l5 5 5-5" class="w"/>',
  // a grip that leans back toward you
  grip: '<path d="M4 8h40v7H4z"/><path d="M12 15h26l-4 6-14 17c-2 2-7 2-9 0-2-2-2-5 0-7l6-10z"/><path d="M21 21l-8 11M28 21L17 34" class="t"/>',
  // two of the same gun, back to back
  dual: '<path d="M22 9H5v8h7l2 12h7l-1-12h2zM26 9h17v8h-7l-2 12h-7l1-12h-2z"/><path d="M24 5v28" class="t"/><path d="M14 40h-9l4-4M5 40l4 4M34 40h9l-4-4M43 40l-4 4" class="w"/>',
  laser: '<path d="M22 16h22v14H22zM28 30v7M38 30v7"/><path d="M34 16v14" class="t"/><path d="M18 23H3" class="w"/><circle cx="4" cy="23" r="2" class="d"/>',
  bipod: '<path d="M6 10h36v7H6z"/><path d="M22 17L9 43M26 17l13 26M4 43h10M34 43h10"/><circle cx="24" cy="17" r="4" class="w"/>',
  airburst: '<path d="M4 40h9"/><path d="M8 34c4-12 11-18 20-19" stroke-dasharray="4 5"/><circle cx="32" cy="16" r="4.5"/><path d="M32 3v5M32 24v6M19 16h-1M45 16h-5M41 7l-3 3M41 25l-3-3M23 7l3 3" class="w"/>',
};
export const partIcon = (id: PartId) => svg(F[id]);

/* Augments. What each one does, as one plain thing */
const I: Record<AugmentId, string> = {
  // a runner's blade
  carbon: '<path d="M16 3h15l-2 9H18z"/><path d="M24 12c0 9-13 10-13 20 0 8 10 11 26 11" style="stroke-width:5"/><path d="M36 14h8M33 22h11M30 30h14" class="w"/>',
  // sliding under a shot
  evasion: '<path d="M3 9h22M33 9h3" class="w"/><circle cx="32" cy="20" r="4.5" style="fill:currentColor"/><path d="M29 26l-9 9" style="stroke-width:7"/><path d="M20 36L4 39M21 35l-9-6-6 5" style="stroke-width:4.5"/><path d="M14 45h30" class="t"/>',
  // a cat's paw
  tendons: '<path d="M24 23c7 0 12 7 12 13 0 5-5 7-8 5-3-1-5-1-8 0-3 2-8 0-8-5 0-6 5-13 12-13z"/><ellipse cx="7.5" cy="22" rx="3.5" ry="5" class="w"/><ellipse cx="18" cy="11" rx="4" ry="6" class="w"/><ellipse cx="30" cy="11" rx="4" ry="6" class="w"/><ellipse cx="40.5" cy="22" rx="3.5" ry="5" class="w"/>',
  // a heart kicked into life
  adrenal: '<path d="M24 43C12 34 5 27 5 17 5 5 20 3 24 13 28 3 43 5 43 17c0 10-7 17-19 26z"/><path d="M27 12l-8 12h10l-7 11" class="w"/>',
  // a vest of net
  mesh: '<path d="M14 4c0 6-3 9-8 10v28h36V14c-5-1-8-4-8-10h-5c0 9-10 9-10 0z"/><path d="M7 26l16 16M7 37l5 5M14 17l25 25M26 14l16 16M41 20L20 42M41 33l-9 9M32 14L7 39M18 16L7 27" class="w" style="stroke-width:2.2"/>',
  // a crescent moon over a flat line of heat
  hibernate: '<path d="M27 3a16 16 0 1 0 14 22A14 14 0 0 1 27 3z"/><path d="M4 42h11l3-4 4 7 3-3h19" class="w"/>',
  // balls running in a ring
  bearings: '<circle cx="24" cy="24" r="20"/><circle cx="24" cy="24" r="7"/><circle cx="24" cy="10.5" r="4.2" class="d"/><circle cx="35.7" cy="17.2" r="4.2" class="d"/><circle cx="35.7" cy="30.7" r="4.2" class="d"/><circle cx="24" cy="37.5" r="4.2" class="d"/><circle cx="12.3" cy="30.7" r="4.2" class="d"/><circle cx="12.3" cy="17.2" r="4.2" class="d"/>',
  // crossed straps, two pouches
  harness: '<path d="M8 3l27 27M40 3L13 30" style="stroke-width:5"/><path d="M5 29h15v15H5zM28 29h15v15H28z" class="w"/><path d="M5 35h15M28 35h15" class="t"/>',
  // a pistol snapping up
  draw: '<path d="M4 9h33v9H22l-1 5h-6l-3 14H4l3-19H4z"/><path d="M36 44V26M29 32l7-7 7 7" class="w"/>',
  // a round coming out of the far side of a wall
  loads: '<path d="M16 3h11v12M27 33v12H16V33M16 3v12"/><path d="M3 24h23" stroke-dasharray="5 5"/><path d="M29 18h6c5 1 8 3 10 6-2 3-5 5-10 6h-6z" class="w"/>',
  // a grenade slapped back
  reflex: '<path d="M8 44V34c-3-4-5-8-5-12 0-3 4-3 5 0l2 4V9c0-3.5 5-3.5 5 0V6c0-3.5 5-3.5 5 0v3c0-3.5 5-3.5 5 0v18c0 5-2 7-4 9v8"/><path d="M15 9v12M20 9v12" class="t"/><circle cx="38" cy="34" r="6" style="fill:currentColor"/><path d="M38 23V6M31 13l7-7 7 7" class="w"/>',
  // a grenade coming back round
  salvage: '<path d="M12 27a13 13 0 0 1 22-11M36 23a13 13 0 0 1-22 11"/><path d="M35 9v8h-8M13 41v-8h8"/><path d="M24 20.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM22 20.5v-3h4" class="w"/>',
  // an open hand with no machine on it, and a grenade dropping into it
  purist: '<path d="M10 44V26c0-3 4-3 4 0v-8c0-3 4-3 4 0v-3c0-3 4-3 4 0v3c0-3 4-3 4 0v12l3-3c2-2 5 0 4 2l-6 9c-2 4-5 6-9 6z"/><path d="M33 4h6l-1 4M31 12a5 5 0 1 0 10 0 5 5 0 0 0-10 0" class="w"/>',
  // two boot prints
  tracking: '<path d="M9 25c-3-8-2-15 4-15s7 7 5 15zM10 30h7c1 9-7 9-7 0z"/><path d="M30 18c-3-8-2-15 4-15s7 7 5 15zM31 23h7c1 9-7 9-7 0z" class="w"/>',
  // the line of a shot, back to where it began
  trace: '<circle cx="35" cy="13" r="9"/><path d="M35 1v6M35 19v6M23 13h6M41 13h6" class="t"/><path d="M4 44l24-24" class="w" stroke-dasharray="6 6"/><path d="M4 34v10h10" class="w"/>',
  // you, and a false blip somewhere else
  echo: '<path d="M8 20h15v24H8zM12 20V5"/><path d="M12 27h7M12 33h7" class="t"/><circle cx="37" cy="12" r="3" class="d"/><path d="M29 12a8 8 0 0 1 16 0 8 8 0 0 1-16 0" class="w" stroke-dasharray="4 4.4"/><path d="M29 32l8 8M37 32l-8 8"/>',
  // the back of a head, and the eye in its neck
  nape: '<path d="M14 25C9 20 9 4 24 4s15 16 10 21v6c0 4 5 5 10 7v6H4v-6c5-2 10-3 10-7z"/><circle cx="24" cy="29" r="6.5" class="w"/><circle cx="24" cy="29" r="1.8" class="w"/>',
  // a recorder with a voice on it
  blackbox: '<path d="M5 13h38v28H5zM15 13V6h18v7"/><path d="M11 27h4l3-7 5 14 5-12 3 5h6" class="w"/>',
  // a chip that looks back
  machine: '<path d="M11 11h26v26H11z"/><path d="M18 11V4M30 11V4M18 44v-7M30 44v-7M11 18H4M11 30H4M44 18h-7M44 30h-7"/><path d="M15 24c5-7 13-7 18 0-5 7-13 7-18 0z" class="w" style="stroke-width:2.8"/><circle cx="24" cy="24" r="2" class="d"/>',
};
export const augIcon = (id: AugmentId) => svg(I[id]);
