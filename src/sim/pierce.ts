// Bullets that carry on: what each gun can get through, how hard everything in every map is, and what is left of the bullet on the far side.
import type { Entry, RayHit, Solid, Space, Vec3 } from './solid';
import type { Weapon } from './weapons';
import { AUG } from './kit';

/** how hard a metre of each is to get through. What a bullet has to spend is the gun's `pierce`, and nothing at all gets through 'never' */
export type Stuff = 'glass' | 'mesh' | 'cloth' | 'leaf' | 'plaster' | 'wood' | 'timber' | 'sheet' | 'brick' | 'concrete' | 'heavy' | 'never';
export const HARD: Record<Stuff, number> = { glass: 0.5, mesh: 0.35, cloth: 0.7, leaf: 0.6, plaster: 1.3, wood: 1.5, timber: 3.2, sheet: 2, brick: 3, concrete: 6, heavy: 6, never: Infinity };
/** what it looks and sounds like when a bullet meets it */
export const SURFACES = ['ground', 'foam', 'shield', 'double', 'crate', 'barrier', 'metal', 'glass', 'plaster', 'cloth', 'leaf'] as const;
export type Look = (typeof SURFACES)[number];
const LOOKS: Record<Stuff, Look> = { glass: 'glass', mesh: 'metal', cloth: 'cloth', leaf: 'leaf', plaster: 'plaster', wood: 'crate', timber: 'crate', sheet: 'metal', brick: 'barrier', concrete: 'barrier', heavy: 'metal', never: 'barrier' };

/** every kind of thing the maps are built from. One that isn't here counts as machinery, or as a thin panel when it is thin */
const KINDS: Record<Stuff, string> = {
  glass: 'glass bwin pwin clere win glasswall skylight psd louvre blouvre',
  mesh: 'cage chain gatefence barricade',
  cloth: 'curtain sofa armchair couch bed cot chair chairs pchairs booth seat towelwall towelcart lounger loungestack coats boxes cartbox sandbags sandbag mbrush bscreen picture',
  leaf: 'hedge tallhedge livewall plantpot pot plantbox planter2',
  plaster: 'offwall hwall2 hpanel tmod sback mwall2 board iwall hub wall cabwall mwallin mlint mbakewall dwall baywall hwall hlint screen signwall booth2 kiosk2 stall slint easel mapboard twall stalls darts',
  wood: 'crate crates pallets pack desk offdesk desk2 table ttable stable mdesk mtable tdesk wardrobe cabinet files drawers cab bench benchback boxbench parkbench platbench modbench cbench scabin slat tier teabar sbar pbar bar counter pcounter order backbar pback reception station infodesk workbench shelf-med sshelf picnic parasol kitpile cargo mpallet mpallets mfruit mbakery courier mcourier lowtable island kitchen tcase mcase plectern shed trolley rackisle mshelf mself console control',
  sheet: 'box box20 tunnel-part modwall rust silver tw locker lockers mlocker mlockers mlockerin rack mrack racking fridge cooler mfreeze mcool vend mvend kiosk panel panels pscreen2 pscreens hull trainback trainside charger charge2 mcharger leg ccol tcol canpost tpost tleg strut lookleg lookside duct ductrun dumpster mdump skip bin mbin bincart toolcart gurney monitor mtrolley mtrolleyrow mcagecart mgascage cabin car mcar van bus wreck heli buggy shellcar shelter madwall drum2 drums kegs tool clean acbox vent wc sinks sluice vanity dryers ticket copier stool wheelchair targetbot drone bot battery mbattery mpay mtill mkrail mkitchen units tall dcase gpost balus mframe mstocker stocker mpicker mrecycle mvac mscrub scrubber railgate gate meet toppled lantern intake pcol mbaskets mfile mtotem grill',
  timber: 'tree trunk divider',
  brick: 'bwall bhigh bentry blint bwall2 gwall sfront mwall msill lintel lintel2 mwallout washwall mjag mhead mpier mpost lowwall gardenwall alleywall ywall swall arc curve archtop fascia low lip front endpost headwall ledge broke fall kpost planter treebed gbed sill head tlow hsill rim kerb stone tubstep oven stove mbooth tsill mcaseback',
  concrete: 'hotbed barrier jersey krail hblock mblock hoard pwall parapet lanewall retain seawall column pillar hcolumn pier tcore plinth footing mwedge bollard mbollard rubble post wellwall arm',
  heavy: 'agv engine genset gen mgenset bess transformer xfmr inverter machine gun boiler filter pumps mpump exchanger guard reel tank chiller oxygen trailer mtruck straddle forklift jeep mast mast2 crane-leg crane-post pole tyres mbaler mtower drive gridhub cradle plunge tub pool icewell pod shaft footbath waterb dock works hut lift scrap mcondense mice pipes pipe-post mower',
  never: 'ground ceiling deck cabroof offroof stair step tstair bridge bridge-step tunnel canopy modroof mroof proof troof tdeck tramp ramp rooftop row landing landing-in stairs-up esc above apron bank carroof cardeck droof hallroof neckroof wellroof broof groof rustroof rustdeck silverroof silverdeck boxroof boxdeck cartop carstep boxstep slab lookdeck lookroof platform grate walkover standroof standback standside backs wingtop upper city lot fill admin bunker vault foam pond catwalk mezz pad hatch solar mcanopy mshelterroof washroof misland isle fire gbeam plant',
};
/** the same word means something else on these maps */
const PLACES: Record<string, Partial<Record<Stuff, string>>> = {
  office: { plaster: 'lintel', concrete: 'stone', cloth: 'bed planter' },
  rise: { sheet: 'panel', wood: 'bench' },
  op55: { concrete: 'wall sill head lintel', brick: 'iwall lowwall', sheet: 'twall' },
  junction: { brick: 'hwall', wood: 'gwall lintel', sheet: 'gate' },
  lastcall: { sheet: 'car box', brick: 'wall', timber: 'screen' },
  stack: { concrete: 'gwall', heavy: 'gate', sheet: 'bscreen' },
  store: { wood: 'mstand' },
};
const TABLE = new Map<string, Stuff>(), sort = (list: Partial<Record<Stuff, string>>, pre = '') => { for (const [s, names] of Object.entries(list)) for (const n of names!.split(' ')) TABLE.set(pre + n, s as Stuff); };
sort(KINDS); for (const [map, list] of Object.entries(PLACES)) sort(list, map + ':');
export const known = (kind: string, map = '') => TABLE.has(map + ':' + kind) || TABLE.has(kind);
/** an inside wall this thick is no partition: it holds the building up */
const BEARING = (map: string) => (map === 'rise' ? 0.28 : 0.42);
export function stuffOf(s: { kind: string; w: number; d: number }, map = ''): Stuff { const thin = Math.min(s.w, s.d), is = TABLE.get(map + ':' + s.kind) ?? TABLE.get(s.kind) ?? (thin <= 0.2 ? 'sheet' : 'heavy'); return is === 'plaster' && thin > BEARING(map) ? 'brick' : is; }
export const lookOf = (s: { kind: string; w: number; d: number } | null, map = ''): Look => (!s ? 'ground' : s.kind === 'foam' ? 'foam' : LOOKS[stuffOf(s, map)]);

/** `deep`: no bullet carries on through more than this, however soft. `least`: with less than this share of itself left, it stays in */
export const PIERCE = { deep: 1.3, least: 0.08, /** lost on the way in, whatever it is */ skin: 0.08, walls: 2, sniper: 3, pellets: 1, /** the most marks one shot can leave past its first ones */ marks: 7 } as const;
const POWER: Record<Weapon['category'], number> = { Pistol: 0.42, SMG: 0.42, Shotgun: 0.5, 'Assault rifle': 0.95, LMG: 1.25, Sniper: 2.4, Launcher: 0 };
/** the ones that are more than their kind */
const SPECIAL: Record<string, number> = { hammer50: 3.6 };
export const powerOf = (w: Weapon, hard = false) => (w.pierce ?? SPECIAL[w.id] ?? POWER[w.category]) * (hard ? AUG.loads.deeper : 1);
export const wallsOf = (w: Weapon) => (w.category === 'Sniper' ? PIERCE.sniper : w.pellets ? PIERCE.pellets : PIERCE.walls);
/** What is left of a round after going through `n` people. A sniper's is as good as new for the second, a strong rifle's or a machine gun's goes through one, and the rest stay in */
export const fleshOf = (w: Weapon, n: number) => (n < 1 ? 1 : w.category === 'Sniper' ? 0.85 ** (n - 1) : n === 1 && (w.category === 'LMG' || (w.category === 'Assault rifle' && w.damage >= 33)) ? 0.45 : 0);

/** where a line leaves a box it is in or has gone into */
function leave(s: Solid, o: Vec3, d: Vec3): { t: number; normal: Vec3; side: boolean } {
  const c = Math.cos(s.r ?? 0), n = Math.sin(s.r ?? 0), dx = o.x - s.x, dz = o.z - s.z; let t = Infinity, axis = 0, g = 1;
  for (let a = 0; a < 3; a++) { const v = a === 0 ? d.x * c - d.z * n : a === 1 ? d.y : d.x * n + d.z * c; if (Math.abs(v) < 1e-9) continue; const p = a === 0 ? dx * c - dz * n : a === 1 ? o.y : dx * n + dz * c, e = a === 0 ? s.w / 2 : a === 1 ? (v > 0 ? s.h : -(s.b ?? -1)) : s.d / 2, u = (Math.sign(v) * e - p) / v; if (u < t) { t = u; axis = a; g = Math.sign(v); } }
  const nu = axis === 0 ? g : 0, nv = axis === 2 ? g : 0; return { t, side: axis !== 1, normal: axis === 1 ? { x: 0, y: g, z: 0 } : { x: nu * c + nv * n, y: 0, z: -nu * n + nv * c } };
}
/** floors, roofs and the walls round the outside never let anything through */
function shut(s: Solid, edge: { halfX: number; halfZ: number }) {
  if (s.h - (s.b ?? -1) < 0.8 && Math.min(s.w, s.d) > 1.6) return true; const c = Math.abs(Math.cos(s.r ?? 0)), n = Math.abs(Math.sin(s.r ?? 0));
  return Math.abs(s.x) + (s.w * c + s.d * n) / 2 > edge.halfX - 0.05 || Math.abs(s.z) + (s.w * n + s.d * c) / 2 > edge.halfZ - 0.05;
}

export interface Past { /** how far from `o` it comes out */ t: number; at: Vec3; normal: Vec3; /** what it cost, out of the gun's power */ cost: number; out: Entry }
/** Where a bullet comes out of what it hit, or null if it stays in. Things standing against each other count as one, and it pays for each of them */
export function passThrough(space: Space, map: { id?: string; halfX: number; halfZ: number }, hit: RayHit, o: Vec3, d: Vec3, power: number): Past | null {
  let s = hit.solid as Entry | null, from = hit.t, cost = 0; if (!s || hit.t === Infinity || power <= 0) return null;
  for (let n = 0; n < 3; n++) {
    const hard = HARD[stuffOf(s, map.id)]; if (hard === Infinity || shut(s, map)) return null;
    const e = leave(s, o, d); if (e.t <= from || e.t - hit.t > PIERCE.deep || (!e.side && hit.normal.y !== 0)) return null; cost += (e.t - from) * hard; if (cost >= power) return null;
    const past = e.t + 0.02, at = { x: o.x + d.x * past, y: o.y + d.y * past, z: o.z + d.z * past }; if (at.y < space.ground(at.x, at.z) + 0.01 || Math.abs(at.x) > map.halfX || Math.abs(at.z) > map.halfZ) return null;
    const next = space.inside(at, s); if (!next) return { t: past, at, normal: e.normal, cost, out: s }; s = next; from = e.t;
  }
  return null;
}
/** the share of itself a bullet keeps after paying `cost` out of `power`. 0: it stayed in */
export function keepOf(cost: number, power: number, hard: boolean) { const k = (1 - PIERCE.skin) * (1 - (cost / power) * (hard ? AUG.loads.loss : 1)); return k < PIERCE.least ? 0 : k; }
