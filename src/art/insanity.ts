// What Insanity puts in the world: what its enemies wear over their kit, the loot on its marks, power-ups in their columns of light, and data chips.
// Everything is a few shapes drawn many times over, and all of it exists before a run starts.
import * as T from 'three';
import { BONE } from './operators';
import { flatMetal, rbox } from './materials.js';
import { itemModel } from './items';
import { worldGun } from './armory';
import { POWERS, SHELF, TOSS, type Breed, type Insanity, type Power } from '../sim/insanity';

/** bone, where, how big, 1 for light. Right is +x, up is +y, and they face -z */
type Piece = [bone: number, x: number, y: number, z: number, w: number, h: number, d: number, lit?: 1];
const B = BONE, both = (f: (s: number, k: 0 | 1) => Piece[]): Piece[] => [...f(-1, 0), ...f(1, 1)];
const VISOR: Piece[] = [[B.head, 0, 0.035, -0.125, 0.2, 0.03, 0.05, 1]];
const PLATES: Piece[] = [[B.chest, 0, 0.36, -0.15, 0.4, 0.36, 0.09], [B.chest, 0, 0.16, -0.14, 0.3, 0.12, 0.08], [B.chest, 0, 0.34, 0.15, 0.4, 0.4, 0.08], [B.chest, 0, 0.56, 0, 0.34, 0.1, 0.3], ...both((s, k) => [[B.uaL + k, s * 0.03, 0.03, 0, 0.17, 0.2, 0.2], [B.thL + k, s * 0.03, 0.2, -0.07, 0.15, 0.26, 0.08], [B.shL + k, 0, 0.18, -0.06, 0.13, 0.28, 0.07]])];
const KITS: Record<Breed, Piece[]> = {
  infantry: [...VISOR, [B.chest, 0.15, 0.47, -0.15, 0.05, 0.05, 0.03, 1]],
  // thin and quick: nothing on it but lines of light down the limbs
  runner: [[B.head, 0, 0.16, 0.05, 0.03, 0.08, 0.24], [B.head, 0, 0.205, 0.05, 0.03, 0.02, 0.24, 1], [B.chest, 0, 0.4, 0.17, 0.05, 0.5, 0.05, 1], [B.head, 0, 0.03, -0.13, 0.07, 0.1, 0.05, 1], ...both((s, k) => [[B.faL + k, s * 0.045, 0.14, 0, 0.02, 0.24, 0.03, 1], [B.shL + k, s * 0.06, 0.2, 0, 0.02, 0.3, 0.03, 1]])],
  armored: [...PLATES, ...both((s, k): Piece[] => [[B.uaL + k, s * 0.06, 0, 0, 0.28, 0.16, 0.3], [B.uaL + k, s * 0.07, 0.09, 0, 0.2, 0.025, 0.24, 1]]), [B.head, 0, 0.1, 0, 0.27, 0.12, 0.3], [B.head, 0, -0.06, -0.11, 0.22, 0.09, 0.09], ...VISOR, [B.chest, 0, 0.3, -0.2, 0.24, 0.022, 0.02, 1]],
  shield: [...VISOR, [B.head, 0, 0.19, 0, 0.05, 0.05, 0.3, 1], [B.chest, 0, 0.5, -0.17, 0.26, 0.03, 0.03, 1], [B.head, 0, 0.11, 0, 0.26, 0.1, 0.28], ...both((s, k): Piece[] => [[B.uaL + k, s * 0.03, 0.04, 0, 0.15, 0.17, 0.18], [B.thL + k, s * 0.03, 0.2, -0.07, 0.14, 0.24, 0.07]])],
  // a charge on the chest, two drums on the back
  sapper: [[B.head, 0, 0.03, -0.125, 0.18, 0.05, 0.05, 1], [B.chest, 0, 0.32, -0.19, 0.3, 0.24, 0.14], [B.chest, 0, 0.32, -0.27, 0.2, 0.15, 0.03, 1], ...both((s): Piece[] => [[B.chest, s * 0.1, 0.34, 0.2, 0.17, 0.46, 0.17], [B.chest, s * 0.1, 0.34, 0.295, 0.06, 0.34, 0.03, 1]])],
  elite: [...PLATES.map(([b, x, y, z, w, h, d]): Piece => [b, x, y, z * 1.12, w * 1.16, h * 1.06, d * 1.3]), [B.head, 0, 0.1, 0.01, 0.31, 0.15, 0.34], [B.head, 0, -0.07, -0.11, 0.25, 0.1, 0.11], [B.head, 0, 0.03, -0.15, 0.25, 0.045, 0.04, 1], [B.chest, 0, 0.42, 0.28, 0.44, 0.5, 0.2], ...both((s, k): Piece[] => [[B.chest, s * 0.17, 0.62, 0.27, 0.14, 0.16, 0.16], [B.uaL + k, s * 0.09, 0.1, 0, 0.2, 0.03, 0.26, 1], [B.uaL + k, s * 0.06, 0, 0, 0.22, 0.16, 0.26], [B.chest, s * 0.1, 0.33, -0.24, 0.05, 0.22, 0.03, 1]])],
};
const MOST = 420;
/** each kind burns its own color, so you know what is coming before you can make out its shape */
export const GLOW: Record<Breed, string> = { infantry: '#ff2a1a', runner: '#ffe23a', armored: '#b36bff', shield: '#3fb4ff', sapper: '#ff7a1a', elite: '#ff3fa4' };
const LIGHT = Object.fromEntries(Object.entries(GLOW).map(([k, v]) => [k, new T.Color(v).multiplyScalar(1.7)])) as Record<Breed, T.Color>;
/** a name to hang over something on the ground */
const sign = (text: string, color: string) => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d')!; g.font = '700 40px "Saira Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(244, g.measureText(text).width + 26); g.fillStyle = '#101416d9'; g.fillRect(128 - w / 2, 6, w, 52); g.fillStyle = color; g.fillRect(128 - w / 2, 54, w, 4); g.fillText(text, 128, 31, 230); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const o = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); o.name = 'sign'; return o; };
const TOSSED: Record<string, string> = { frag: 'Frags', tknife: 'Throwing knives', digi: 'Digi-Charges', thermite: 'Thermite', mine: 'Landmines' };
export const POWER_LOOK: Record<Power, { color: string; draw: (g: CanvasRenderingContext2D) => void }> = {
  time: { color: '#ffc648', draw: (g) => { g.beginPath(); g.arc(32, 34, 19, 0, 7); g.moveTo(32, 22); g.lineTo(32, 34); g.lineTo(41, 39); g.moveTo(26, 9); g.lineTo(38, 9); g.stroke(); } },
  ammo: { color: '#e9e6dc', draw: (g) => { for (const x of [18, 32, 46]) { g.beginPath(); g.moveTo(x - 5, 50); g.lineTo(x - 5, 26); g.quadraticCurveTo(x - 4, 16, x, 12); g.quadraticCurveTo(x + 4, 16, x + 5, 26); g.lineTo(x + 5, 50); g.closePath(); g.stroke(); } } },
  double: { color: '#ffae2b', draw: (g) => { g.font = '700 40px "Saira Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('×2', 32, 34); } },
  freeze: { color: '#7fd6ff', draw: (g) => { for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3, x = Math.cos(a) * 22, y = Math.sin(a) * 22; g.beginPath(); g.moveTo(32 - x, 32 - y); g.lineTo(32 + x, 32 + y); g.stroke(); } g.beginPath(); g.arc(32, 32, 9, 0, 7); g.stroke(); } },
  rage: { color: '#ff5a2e', draw: (g) => { g.beginPath(); g.moveTo(38, 7); g.lineTo(18, 36); g.lineTo(31, 36); g.lineTo(26, 57); g.lineTo(47, 27); g.lineTo(33, 27); g.closePath(); g.stroke(); } },
  guard: { color: '#9fe0c0', draw: (g) => { g.beginPath(); g.moveTo(32, 8); g.lineTo(52, 16); g.quadraticCurveTo(52, 44, 32, 57); g.quadraticCurveTo(12, 44, 12, 16); g.closePath(); g.stroke(); } },
  turret: { color: '#d9a22a', draw: (g) => { g.beginPath(); g.rect(20, 20, 20, 14); g.moveTo(40, 27); g.lineTo(58, 27); g.moveTo(30, 34); g.lineTo(30, 42); g.moveTo(30, 42); g.lineTo(16, 56); g.moveTo(30, 42); g.lineTo(44, 56); g.stroke(); } },
  rats: { color: '#d9a22a', draw: (g) => { g.beginPath(); g.rect(14, 22, 36, 16); g.moveTo(26, 44); g.arc(20, 44, 6, 0, 7); g.moveTo(50, 44); g.arc(44, 44, 6, 0, 7); g.moveTo(44, 22); g.lineTo(52, 10); g.stroke(); } },
};
/** the same picture for the screen */
export const powerIcon = (k: Power) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; g.lineWidth = 5; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = g.fillStyle = POWER_LOOK[k].color; POWER_LOOK[k].draw(g); return c; };

export class InsaneArt {
  readonly root = new T.Group();
  private dark: T.InstancedMesh; private lit: T.InstancedMesh; private chips: T.InstancedMesh; private rings: T.InstancedMesh; private m = new T.Matrix4(); private p = new T.Matrix4(); private e = new T.Euler(); private q = new T.Quaternion(); private v = new T.Vector3(); private s = new T.Vector3(); private c = new T.Color(); private nd = 0; private nl = 0; private t = 0;
  private loot: { g: T.Group; item: number }[] = []; private stock = new Map<string, T.Object3D[]>(); private beams: { g: T.Group; kind: Power }[] = [];
  constructor() {
    const box = rbox(1, 1, 1, 0.12, 1), make = (g: T.BufferGeometry, m: T.Material, n: number) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.setColorAt(0, this.c.set('#fff')); this.root.add(o); return o; };
    this.dark = make(box, flatMetal('#1b1e21', 0.52, 0.55), MOST); this.dark.castShadow = true; this.lit = make(box, new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), MOST);
    this.chips = make(new T.OctahedronGeometry(0.13, 0), new T.MeshBasicMaterial({ color: '#ffb42e', toneMapped: false }), 26); this.rings = make(new T.RingGeometry(0.62, 0.72, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }), 32);
  }
  /** one enemy's extra kit, straight after the body was drawn. `beat`: how hard a charge is glowing */
  dress(breed: Breed, bones: T.Matrix4[], size: number, beat: number) {
    for (const [b, x, y, z, w, h, d, lit] of KITS[breed]) {
      if (lit ? this.nl >= MOST : this.nd >= MOST) return; this.p.compose(this.v.set(x * size, y * size, z * size), this.q.identity(), this.s.set(w * size, h * size, d * size)); this.m.multiplyMatrices(bones[b], this.p);
      if (lit) { this.lit.setMatrixAt(this.nl, this.m); this.lit.setColorAt(this.nl++, breed === 'sapper' ? this.c.setRGB(1.1 + beat * 2.2, 0.16 + beat * 1.1, 0.06 + beat * 0.6) : LIGHT[breed]); } else this.dark.setMatrixAt(this.nd++, this.m);
    }
  }
  /** a gun, a crate or a piece of equipment to lie on a mark. Kept and handed out again */
  private model(key: string, make: () => T.Object3D) { let l = this.stock.get(key); if (!l) this.stock.set(key, (l = [])); const o = l.find((q) => !q.parent) ?? make(); if (!l.includes(o)) l.push(o); return o; }
  private box(gear: boolean) { const g = new T.Group(), a = new T.Mesh(rbox(0.62, 0.3, 0.4, 0.04), flatMetal(gear ? '#23282c' : '#4a4f3c', 0.6, 0.3)), b = new T.Mesh(rbox(0.64, 0.05, 0.42, 0.02), flatMetal('#15181a', 0.5, 0.5)), l = new T.Mesh(rbox(gear ? 0.5 : 0.2, 0.05, 0.02, 0.01), new T.MeshBasicMaterial({ color: gear ? '#ffb42e' : '#e9e6dc', toneMapped: false })); a.position.y = 0.15; b.position.y = 0.3; l.position.set(0, 0.17, 0.205); const k = l.clone(); k.position.z = -0.205; g.add(a, b, l, k); return g; }
  private put(i: number, kind: string, item: number) {
    const L = this.loot[i]; if (L.item === item) return; L.item = item; L.g.clear(); if (item < 0) return;
    if (kind === 'gun') { const w = SHELF[item], o = this.model('g' + w.id, () => { const g = worldGun(w.id, w.camo, w.parts); g.scale.setScalar(1.25); return g; }); o.rotation.set(0, 0, 0.16); L.g.add(o, this.model('s' + w.id, () => sign(w.name, '#f2efe4'))); } else if (kind === 'kit') { const id = TOSS[item][0], o = this.model('k' + id, () => { const m = itemModel(id); m.scale.setScalar(2.4); return m; }); L.g.add(o, this.model('s' + id, () => sign(TOSSED[id] ?? id, '#a9d3a0'))); } else L.g.add(this.model(kind, () => this.box(kind === 'gear')), this.model('sAmmo', () => sign('Ammo', '#ffc648')));
    const n = L.g.getObjectByName('sign'); if (n) n.position.y = kind === 'gun' ? 0.55 : kind === 'kit' ? 0.5 : 0.85;
  }
  private column(kind: Power) {
    const g = new T.Group(), C = new T.Color(POWER_LOOK[kind].color), tube = new T.CylinderGeometry(0.34, 0.5, 5.2, 14, 1, true), n = tube.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = tube.attributes.position.getY(i) < 0 ? 0.2 : 0; col.set([C.r * k, C.g * k, C.b * k], i * 3); } tube.setAttribute('color', new T.BufferAttribute(col, 3));
    const light = new T.Mesh(tube, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false })); light.position.y = 2.6; const face = document.createElement('canvas'); face.width = face.height = 96; const fg = face.getContext('2d')!; fg.fillStyle = '#101416e6'; fg.beginPath(); fg.arc(48, 48, 46, 0, 7); fg.fill(); fg.strokeStyle = POWER_LOOK[kind].color; fg.lineWidth = 4; fg.stroke(); fg.drawImage(powerIcon(kind), 16, 16); const name = sign(POWERS[kind], POWER_LOOK[kind].color); name.name = 'name'; name.position.y = 1.85; name.scale.set(1.7, 0.425, 1); const map = new T.CanvasTexture(face); map.colorSpace = T.SRGBColorSpace; const icon = new T.Mesh(new T.PlaneGeometry(0.85, 0.85), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false })); icon.position.y = 1.15; icon.name = 'icon'; g.add(light, icon, name); return g;
  }
  /** build what this run can show, before it starts */
  begin(I: Insanity) { this.end(); for (const k of I.picks) { const g = new T.Group(); g.position.set(k.x, k.y, k.z); this.root.add(g); this.loot.push({ g, item: -1 }); } if (!this.beams.length) for (const k of Object.keys(POWER_LOOK) as Power[]) for (let n = 0; n < 2; n++) { const g = this.column(k); g.visible = false; this.root.add(g); this.beams.push({ g, kind: k }); } }
  end() { for (const l of this.loot) { l.g.clear(); this.root.remove(l.g); } this.loot = []; for (const b of this.beams) b.g.visible = false; this.start(); this.finish(); this.chips.count = this.rings.count = 0; }
  /** one of each, for the picture nobody sees */
  parade(): T.Object3D[] { const g = new T.Group(); for (const w of SHELF) g.add(worldGun(w.id, w.camo, w.parts)); for (const [id] of TOSS) g.add(itemModel(id)); g.add(this.box(true), this.box(false), sign('Ammo', '#ffc648')); this.dark.count = this.lit.count = this.chips.count = this.rings.count = 1; return [g]; }
  start() { this.nd = this.nl = 0; }
  finish() { for (const [o, n] of [[this.dark, this.nd], [this.lit, this.nl]] as const) { o.count = n; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } }
  update(I: Insanity, cam: T.Camera, dt: number) {
    this.t += dt; const t = this.t, s = I.s; let r = 0;
    I.picks.forEach((k, i) => { const q = s.spots[i], here = q.wait <= 0, L = this.loot[i]; if (!L) return; this.put(i, k.kind, here && k.kind !== 'power' ? q.item : -1); L.g.position.y = k.y + (k.kind === 'gun' ? 0.75 : k.kind === 'kit' ? 0.55 : 0.05) + (k.kind === 'ammo' || k.kind === 'gear' ? 0 : Math.sin(t * 2 + i) * 0.05); L.g.rotation.y = t * 1.1 + i; const tag = L.item >= 0 ? L.g.children[1] : null; if (tag) { const d = Math.hypot(cam.position.x - k.x, cam.position.z - k.z), z = Math.max(0.85, Math.min(2.6, d * 0.085)); tag.visible = d < 34; tag.scale.set(z, z / 4, 1); } if (k.kind === 'power' || r >= 32) return; this.m.makeTranslation(k.x, k.y + 0.03, k.z); this.rings.setMatrixAt(r, this.m); this.rings.setColorAt(r++, this.c.set(!here ? '#3a3f42' : k.kind === 'gear' ? '#ffb42e' : k.kind === 'gun' ? '#ffffff' : k.kind === 'ammo' ? '#ffc648' : '#8fbf87')); });
    this.rings.count = r; this.rings.instanceMatrix.needsUpdate = true; if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
    let n = 0; for (const c of s.chips) { if (n >= 26 || (c.age > 7.5 && Math.sin(c.age * 16) < -0.1)) continue; this.q.setFromEuler(this.e.set(0, t * 3 + c.id, 0)); this.m.compose(this.v.set(c.x, c.y + 0.42 + Math.sin(t * 4 + c.id) * 0.05, c.z), this.q, this.s.set(0.8, 1.25, 0.8)); this.chips.setMatrixAt(n++, this.m); } this.chips.count = n; this.chips.instanceMatrix.needsUpdate = true;
    for (const b of this.beams) b.g.visible = false; for (const b of s.boons) { const o = this.beams.find((q) => q.kind === b.kind && !q.g.visible); if (!o) continue; o.g.visible = b.age < 16 || Math.sin(b.age * 12) > -0.3; o.g.position.set(b.x, b.y, b.z); const icon = o.g.getObjectByName('icon')!; icon.rotation.y = Math.atan2(cam.position.x - b.x, cam.position.z - b.z); icon.position.y = 1.15 + Math.sin(t * 3) * 0.08; }
  }
}
