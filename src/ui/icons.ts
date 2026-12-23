// One picture per GEAR ability, drawn as plain strokes so they stay clear at thumb size.
import type { GearId } from '../sim/kit';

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
  snapback: '<circle cx="11" cy="38" r="5.5"/><path d="M38 42V20a13.500 13.500 0 0 0-27 0v7"/><path d="M5 21l6 7 6-7" class="w"/><path d="M31 42h14" class="t"/>',
};
export const gearIcon = (id: GearId) => `<svg class="gi" viewBox="0 0 48 48" aria-hidden="true">${P[id]}</svg>`;
