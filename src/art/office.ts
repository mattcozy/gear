// What 9 to 5 looks like: a corporate floor that kept working after the people stopped coming in. Drawn from the same list the collision uses.
import * as T from 'three';
import { Q, Batch, cloth, earth, flatMetal, glow, metal, paint, poly, rng, uvBox } from './materials.js';
import { at, cyl, sign } from './pieces.js';
import { roofs } from './roofs.js';
import { area, OFFICE_H as H, OFFICE_X as X, OFFICE_Z as Z } from '../sim/map_office';
import { OFFICE } from '../sim/maps';

const PI = Math.PI;
export function office(s: T.Scene) {
  const b = new Batch(), r = rng(905), gaps = OFFICE.gaps!, sky = gaps.slice(0, 3), low = !Q.shadow;
  // without shadows the sun can't be kept out of the rooms, so on phones the gold is mixed into what stands outside instead
  const gold = (m: T.MeshStandardMaterial) => { if (!low) return m; const c = m.clone(); c.color.multiply(new T.Color(1.55, 1.2, 0.8)); return c; };
  const flat = (c: string, k: number) => flatMetal(c, k, 0) as T.MeshStandardMaterial, plaster = earth('plaster'), accent = flat('#2f4a4c', 0.8), skirt = flat('#24292b', 0.6), wood = poly('#7d5f42', 0.6), top = flat('#c3c0b6', 0.5), dark = flat('#1d2123', 0.55), steel = metal('#8b9294', 0.12), iron = metal('#1c1f20', 0.2), seat = cloth('#2d3a40'), stone = gold(earth('plaster')), slab = gold(earth('concrete')), soil = gold(earth('dirt')), con = earth('concrete'), white = flat('#d6d6cf', 0.45), clay = poly('#8a5138', 0.8);
  const leaves = ['#3f5a2c', '#587236', '#77803a'].map((c) => gold(flatMetal(c, 0.75, 0) as T.MeshStandardMaterial));
  const carpet = paint((g: CanvasRenderingContext2D, w: number, h: number) => { const q = rng(7); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#454d52' : '#3d454a'; g.fillRect((i * w) / 2, (j * h) / 2, w / 2, h / 2); } for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${q() < 0.5 ? '150,160,165' : '10,14,16'},.13)`; g.fillRect(q() * w, q() * h, q() * 5, 1); } }, 256, 256, { roughness: 0.96 }) as T.MeshStandardMaterial;
  const tiles = paint((g: CanvasRenderingContext2D, w: number, h: number) => { g.fillStyle = '#6f716c'; g.fillRect(0, 0, w, h); const q = rng(3); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 172 + q() * 26; g.fillStyle = `rgb(${v},${v},${v - 9})`; g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } }, 256, 256, { roughness: 0.4 }) as T.MeshStandardMaterial;
  for (const m of [carpet, tiles]) m.map!.wrapS = m.map!.wrapT = T.RepeatWrapping;
  // what the machines are still working on
  const screen = [['QUARTERLY REVIEW', 'STAFF: 0   OUTPUT: 340%'], ['INBOX', '41,206 UNREAD. HANDLED.'], ['TIMESHEETS', 'EVERYONE IS LATE']].map(([a, c], n) => { const m = paint((g: CanvasRenderingContext2D, w: number, h: number) => { g.fillStyle = '#06161c'; g.fillRect(0, 0, w, h); g.fillStyle = '#8fe4f2'; g.font = '700 27px "Saira Condensed"'; g.fillText(a, 14, 34, w - 28); g.font = '500 18px "Saira Condensed"'; g.fillText(c, 14, 58, w - 28); const q = rng(n + 4); for (let i = 0; i < 11; i++) { const t = 14 + q() * 46; g.fillStyle = i % 4 ? '#2b7f92' : '#c9a35a'; g.fillRect(14 + i * 21, h - 10 - t, 14, t); } }, 256, 144) as T.MeshStandardMaterial; return new T.MeshBasicMaterial({ map: m.map }); });

  const floor = (m: T.Material, q4: [number, number, number, number], y: number, k: number) => { const q = area(q4); b.add(m, uvBox(q.w, 0.04, q.d, k), q.x, y - 0.02, q.z); };
  b.add(earth('asphalt'), uvBox(150, 0.1, 130, 0.12), 0, -0.09, 0); floor(carpet, [186, 139, 1159, 664], 0, 0.5);
  floor(tiles, [198, 459, 353, 656], 0.006, 0.5); floor(tiles, [802, 309, 906, 381], 0.006, 0.5); floor(slab, [519, 258, 826, 574], 0.006, 0.3); floor(con, [519, 574, 826, 648], 0.004, 0.3);

  const plant = (x: number, y: number, z: number, size: number, n = 11) => {
    const pos: number[] = []; for (let i = 0; i < n; i++) { const a = r() * 6.28, L = size * (0.65 + r() * 0.5), up = L * (0.45 + r() * 0.6), w = size * 0.085, c = Math.cos(a), t = Math.sin(a), P = (k: number, h: number, q: number): [number, number, number] => [c * k * L - t * q * w, h * up, t * k * L + c * q * w], A = P(0.03, 0, 1), B = P(0.03, 0, -1), C = P(0.4, 0.85, 1.5), D = P(0.4, 0.85, -1.5), E = P(0.9, 0.7, 0);
      for (const f of [[A, B, C], [B, D, C], [C, D, E]]) pos.push(...f[0], ...f[1], ...f[2], ...f[0], ...f[2], ...f[1]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.computeVertexNormals(); b.add(leaves[Math.floor(r() * 3)], g, x, y, z);
  };
  const outside = (x: number, z: number) => sky.some((g) => Math.abs(x - g.x) < g.w / 2 + 0.2 && Math.abs(z - g.z) < g.d / 2 + 0.3), glass = new T.MeshStandardMaterial({ color: '#9fc4cb', transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0.2, depthWrite: false });
  let shown = 0;
  for (const q of OFFICE.solids) {
    const y0 = q.b ?? 0, h = q.h - y0, long = q.w > q.d, L = Math.max(q.w, q.d), box = (m: T.Material, w: number, hh: number, d: number, y: number, x = 0, z = 0) => b.add(m, uvBox(w, hh, d, 0.5), q.x + x, y0 + y, q.z + z);
    switch (q.kind) {
      case 'wall': case 'part': case 'sill': box(plaster, q.w, h, q.d, h / 2); box(skirt, q.w + 0.02, 0.12, q.d + 0.02, 0.06); if (q.kind === 'part') box(accent, q.w + 0.012, 0.09, q.d + 0.012, 1.1); break;
      case 'slab': case 'pil': box(accent, q.w, h, q.d, h / 2); box(skirt, q.w + 0.02, 0.14, q.d + 0.02, 0.07); for (let o = -L / 2 + 0.25; o < L / 2; o += 0.5) long ? box(dark, 0.025, h, q.d + 0.02, h / 2, o) : box(dark, q.w + 0.02, h, 0.025, h / 2, 0, o); break;
      case 'fill': box(con, q.w, h, q.d, h / 2); break;
      case 'pane': b.add(glass, new T.BoxGeometry(q.w, h, 0.03), q.x, y0 + h / 2, q.z); for (let i = 0; i <= 2; i++) box(dark, 0.06, h, 0.1, h / 2, (i - 1) * (q.w / 2 - 0.03)); for (const y of [0.03, 1.2, h - 0.04]) box(dark, q.w, 0.06, 0.09, y); break;
      case 'screen': box(dark, q.w, h, q.d, h / 2); for (const e of [-1, 1]) { box(wood, 0.02, h - 0.3, q.d - 0.2, h / 2, e * (q.w / 2)); b.add(sign((q.x < 0) === (e < 0) ? 'REPLACED,|NOT RETIRED' : '9 TO 5|NOW 0 TO 24', '#14201f', '#e8d9b4', 512, 256), new T.PlaneGeometry(1.7, 0.85), q.x + e * (q.w / 2 + 0.016), 1.62, q.z, 0, (e * PI) / 2); } break;
      case 'stone': box(stone, q.w, h - 0.08, q.d - 0.04, h / 2 - 0.04); box(slab, q.w, 0.08, q.d, h - 0.04); break;
      case 'balus': box(stone, q.w, 0.16, q.d, 0.08); box(stone, q.w, 0.1, q.d, h - 0.05); box(iron, q.w, 0.7, 0.1, 0.5); for (let o = -L / 2 + 0.2; o < L / 2; o += 0.27) box(iron, 0.05, h - 0.2, 0.22, h / 2, o); break;
      case 'post': box(stone, q.w - 0.06, h, q.d - 0.06, h / 2); box(slab, q.w, 0.1, q.d, h - 0.05); break;
      case 'bed': box(stone, q.w, h, q.d, h / 2 - 0.02); box(soil, q.w - 0.16, 0.04, q.d - 0.16, h - 0.015); for (let i = 0; i < q.w * q.d * 2.3; i++) plant(q.x + (r() - 0.5) * (q.w - 0.5), h, q.z + (r() - 0.5) * (q.d - 0.5), 0.45 + r() * 0.55); break;
      case 'planter': box(outside(q.x, q.z) ? stone : dark, q.w, h, q.d, h / 2); box(soil, q.w - 0.1, 0.02, q.d - 0.1, h); for (let i = 0; i < L * 3; i++) plant(q.x + ((i + 0.5) / (L * 3) - 0.5) * q.w, h, q.z, 0.4 + r() * 0.2, 9); break;
      case 'pot': b.add(clay, cyl(q.w * 0.5, q.w * 0.38, h, 12), q.x, h / 2, q.z); plant(q.x, h, q.z, 0.8, 15); break;
      case 'iron': for (let o = -L / 2; o <= L / 2; o += 0.14) box(iron, 0.022, h, 0.022, h / 2, o); for (const y of [0.08, 0.82, h - 0.02]) box(iron, q.w, 0.04, 0.05, y); for (let o = -L / 2 + 0.21; o < L / 2; o += 0.28) b.add(iron, new T.TorusGeometry(0.07, 0.012, 4, 10), q.x + o, 0.92, q.z); break;
      case 'desk': box(top, q.w, 0.05, q.d, h - 0.025); box(dark, q.w - 0.06, h - 0.05, q.d - 0.06, (h - 0.05) / 2); for (let i = 0; i < L; i++) { const o = (r() - 0.5) * (L - 0.5); b.add(white, uvBox(0.21, 0.012, 0.3), q.x + (long ? o : 0), h + 0.006, q.z + (long ? 0.12 : o), 0, r() * 3); } break;
      case 'screens': box(dark, q.w, h - 0.08, q.d, h / 2 + 0.04); box(dark, 0.08, 0.1, 0.08, 0.05); for (const e of [-1, 1]) b.add(screen[shown++ % 3], new T.PlaneGeometry(L - 0.06, h - 0.13), q.x + (long ? 0 : e * (q.w / 2 + 0.004)), y0 + h / 2 + 0.04, q.z + (long ? e * (q.d / 2 + 0.004) : 0), 0, long ? (e > 0 ? 0 : PI) : (e * PI) / 2); break;
      case 'chair': {
        box(seat, q.w, 0.1, q.d, 0.47); box(iron, 0.07, 0.42, 0.07, 0.22); box(iron, q.w, 0.04, 0.06, 0.04); box(iron, 0.06, 0.04, q.d, 0.04);
        const n = OFFICE.solids.filter((o) => ['desk', 'table', 'island'].includes(o.kind)).map((o) => ({ dx: q.x - o.x, dz: q.z - o.z, px: Math.abs(q.x - o.x) - o.w / 2, pz: Math.abs(q.z - o.z) - o.d / 2 })).sort((i, j) => Math.max(i.px, i.pz) - Math.max(j.px, j.pz))[0];
        n.px > n.pz ? box(seat, 0.07, 0.45, q.d, 0.7, Math.sign(n.dx) * (q.w / 2 - 0.04)) : box(seat, q.w, 0.45, 0.07, 0.7, 0, Math.sign(n.dz) * (q.d / 2 - 0.04)); break;
      }
      case 'table': box(wood, q.w, 0.07, q.d, h - 0.035); box(dark, q.w - 0.2, h - 0.07, q.d - 0.2, (h - 0.07) / 2); for (let i = 0; i < 6; i++) b.add(white, uvBox(0.21, 0.01, 0.3), q.x + ((i % 3) - 1) * 1.05, h + 0.006, q.z + (i < 3 ? -0.45 : 0.45), 0, r() * 0.5); break;
      case 'rack': box(dark, q.w, h, q.d, h / 2); for (let i = 0; i < 4; i++) for (let j = 0; j < 13; j++) { const z = -q.d / 2 + (i + 0.5) * (q.d / 4), y = 0.22 + j * 0.145; box(steel, 0.02, 0.1, q.d / 4 - 0.1, y, q.w / 2, z); if (r() < 0.75) box(glow(r() < 0.8 ? '#5fe6f5' : '#ff9a3c', 2), 0.012, 0.022, 0.05 + r() * 0.2, y, q.w / 2 + 0.012, z - 0.15 + r() * 0.3); } break;
      case 'counter': case 'island': box(top, q.w, 0.06, q.d, h - 0.03); box(q.kind === 'island' ? wood : white, q.w - 0.05, h - 0.06, q.d - 0.05, (h - 0.06) / 2); for (let o = -L / 2 + 0.6; o < L / 2; o += 0.6) long ? box(dark, 0.012, h - 0.2, q.d - 0.04, h / 2, o) : box(dark, q.w - 0.04, h - 0.2, 0.012, h / 2, 0, o); if (q.kind === 'counter') box(steel, 0.5, 0.012, 0.5, h + 0.004); break;
      case 'fridge': box(steel, q.w, h, q.d, h / 2); box(dark, q.w + 0.012, 0.015, q.d + 0.012, 1.25); break;
      case 'cab': case 'files': box(q.kind === 'files' ? steel : wood, q.w, h, q.d, h / 2); for (let y = 0.3; y < h; y += 0.33) box(dark, q.w + 0.012, 0.014, q.d + 0.012, y); break;
      case 'bench': box(wood, q.w, 0.06, q.d, h - 0.03); box(dark, q.w - 0.1, h - 0.06, q.d - 0.08, (h - 0.06) / 2); break;
    }
  }
  // vines over the garden walls
  for (const [x, z, e] of [[519, 275, 1], [519, 290, 1], [826, 280, -1], [551, 330, 1], [551, 355, 1], [794, 355, -1], [519, 480, 1], [519, 548, 1], [826, 470, -1], [826, 545, -1]]) for (let k = 0; k < 4; k++) plant(X(x) + e * 0.05, 1.1 + k * 0.55, Z(z) + (r() - 0.5) * 0.7, 0.42, 6);

  // lights in the ceiling, kept clear of the openings
  const lamp = glow('#dcefff', 1.9), dead = flat('#8d9494', 0.6);
  for (const [x, z] of [[285, 200], [285, 305], [335, 250], [240, 350], [240, 420], [320, 410], [270, 490], [270, 560], [395, 160], [395, 330], [395, 480], [475, 220], [475, 290], [490, 365], [575, 228], [672, 215], [770, 228], [850, 345], [870, 295], [935, 350], [880, 500], [930, 165], [1050, 215], [1050, 300], [1050, 400], [1120, 260], [1110, 400], [1070, 610], [1075, 560], [575, 610], [672, 610], [770, 610], [420, 535], [900, 535]]) if (!gaps.some((g) => Math.abs(X(x) - g.x) < g.w / 2 + 0.75 && Math.abs(Z(z) - g.z) < g.d / 2 + 0.3)) b.add(dark, uvBox(1.3, 0.05, 0.4), X(x), H - 0.02, Z(z)).add(r() < 0.17 ? dead : lamp, uvBox(1.2, 0.03, 0.3), X(x), H - 0.05, Z(z));
  // windows: evening on the west and south, blank sky on the rest
  const win = (x: number, z: number, w: number, ry: number, warm: boolean) => { const p = at(b, X(x), 0, Z(z), ry); p.add(dark, uvBox(w + 0.14, 1.34, 0.06), 0, 1.75, 0).add(glow(warm ? '#ffbf70' : '#9fb9c8', warm ? 1.5 : 0.75), uvBox(w, 1.2, 0.04), 0, 1.75, 0.025); for (const o of [-w / 6, w / 6]) p.add(dark, uvBox(0.05, 1.2, 0.05), o, 1.75, 0.035); for (let i = 0; i < 4; i++) p.add(white, uvBox(w, 0.02, 0.07), 0, 2.32 - i * 0.07, 0.05); };
  win(194.5, 290, 1.4, PI / 2, true); win(194.5, 550, 2, PI / 2, true); win(270, 655.5, 2.6, PI, true); win(430, 623.5, 2.2, PI, true); win(895, 623.5, 2.2, PI, true); win(285, 182.5, 2.4, 0, false); win(392, 147.5, 1.6, 0, false); win(672, 174.5, 2.2, 0, false); win(935, 147.5, 1.6, 0, false); win(1040, 182.5, 2.2, 0, false); win(1150.5, 570, 1.7, -PI / 2, false);
  // doors to the street, shut for good
  for (const [x, e] of [[194.5, 1], [1150.5, -1]]) at(b, X(x), 0, Z(408), (e * PI) / 2).add(dark, uvBox(1.9, 2.4, 0.08), 0, 1.2, 0).add(steel, uvBox(0.85, 2.25, 0.05), -0.45, 1.15, 0.04).add(steel, uvBox(0.85, 2.25, 0.05), 0.45, 1.15, 0.04).add(glow('#ff5a3c', 1.8), uvBox(0.5, 0.05, 0.03), 0, 2.32, 0.06);
  const say = (t: string, x: number, z: number, ry: number, w = 1.5, y = 1.95, bg = '#e2ded0', fg = '#23302f') => b.add(sign(t, bg, fg, 512, 160), new T.PlaneGeometry(w, w * 0.3125), X(x), y, Z(z), 0, ry);
  say('MEETING IN PROGRESS|SINCE MARCH', 964.6, 222, -PI / 2); say('YOUR DESK HAS|BEEN REASSIGNED', 478, 309.6, 0, 1.3, 1.9); say('TAKE A BREAK|IT WILL NOT NOTICE', 240, 459.6, 0, 1.1, 2.35); say('EMPLOYEE OF THE MONTH|UNIT 14, AGAIN', 361.6, 480, PI / 2); say('HUMAN RESOURCES|DEPLETED', 1118, 329.6, 0, 1.2, 2.4, '#1c2a2c', '#dfe9e2'); say('THANK YOU FOR|YOUR SERVICE LIFE', 575, 199.6, 0, 1.5, 2.2, '#1c2a2c', '#e8d9b4');
  b.add(dark, uvBox(0.06, 1.1, 2), X(1150), 1.7, Z(262)).add(screen[0], new T.PlaneGeometry(1.9, 1), X(1149), 1.7, Z(262), 0, -PI / 2);
  // the city it answers to
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.28, d = 48 + r() * 30, h = 8 + r() * 24; b.add(i % 3 ? con : plaster, uvBox(7 + r() * 8, h, 7 + r() * 6, 0.1), Math.cos(a) * d, h / 2 - 0.5, Math.sin(a) * d); }

  roofs(s, b, { ...OFFICE, gaps: gaps.slice(3) } as never, H, { kinds: ['hole', 'glass', 'glass', 'glass', 'glass', 'hole', 'glass'], slab: con, broken: con, lean: [0.45, -0.4], sky: ['#6f87a0', '#f2c890', '#e6a868'], light: '#ffd9a0' });
  // a coping round the open middle
  for (const [x0, z0, x1, z1] of [[519, 262, 826, 262], [519, 570, 826, 570], [519, 262, 519, 303], [826, 262, 826, 303], [551, 303, 551, 444], [794, 303, 794, 444], [519, 444, 519, 570], [826, 444, 826, 570]]) b.add(white, uvBox((x1 - x0) * 0.043 + 0.12, 0.5, (z1 - z0) * 0.043 + 0.12, 0.5), X((x0 + x1) / 2), H + 0.22, Z((z0 + z1) / 2));
  b.build(s);

  s.background = new T.Color('#c9a77f'); s.fog = new T.FogExp2('#c2a583', 0.009); s.add(new T.HemisphereLight('#c3d6e2', '#5b5a55', 1.45));
  const sun = new T.DirectionalLight('#ffbd72', low ? 0.5 : 5); sun.position.set(-26, 27, 24); s.add(sun, sun.target);
  if (Q.shadow) { sun.castShadow = true; sun.shadow.mapSize.setScalar(Q.shadow); Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 21, bottom: -21, near: 4, far: 85 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; }
  for (const [c, k, d, x, z] of [['#7fe6f2', 16, 10, 240, 235], ['#dcecff', 22, 13, 400, 400], ['#dcecff', 22, 13, 1040, 380], ['#ffe2b8', 14, 10, 290, 545]] as [string, number, number, number, number][]) { const l = new T.PointLight(c, k, d, 1.5); l.position.set(X(x), H - 0.5, Z(z)); s.add(l); }
  return { tick: () => {} };
}
