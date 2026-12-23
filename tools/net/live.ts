// The same prototype between two real browser tabs over a direct WebRTC link, drawn from above. ?host or ?guest. Introductions are passed by hand (tools/net/live.mjs).
import { Match, TDM } from '../../src/sim/match';
import { mapOf } from '../../src/sim/maps';
import { Nav } from '../../src/sim/nav';
import { Bot, NORMAL } from '../../src/sim/bot';
import { kitOf } from '../../src/sim/kit';
import type { Command } from '../../src/sim/player';
import { NetHost } from '../../src/net/host';
import { NetClient, type Person } from '../../src/net/client';
const map = mapOf('dockyard'), rules = { ...TDM, warmup: 0, limit: 250, seconds: 6000 }, people: Person[] = Array.from({ length: 8 }, (_, id) => ({ id, name: ['Host', 'Guest', 'Marlowe', 'Okafor', 'Reyes', 'Lindqvist', 'Tanaka', 'Brandt'][id], team: id % 2, bot: id > 1, kit: kitOf() })), hosting = location.search.includes('host');
const pc = new RTCPeerConnection(), stats = { sent: 0, bytes: 0, busy: 0, ticks: 0, fixes: 0, jumps: 0 }; let ch: RTCDataChannel, onData = (_: Uint8Array) => {}; const wire = (c: RTCDataChannel) => { ch = c; c.binaryType = 'arraybuffer'; c.onmessage = (e) => onData(new Uint8Array(e.data)); };
// late or lost packets are never sent again: the next one is newer
if (hosting) wire(pc.createDataChannel('gear', { ordered: false, maxRetransmits: 0 })); else pc.ondatachannel = (e) => wire(e.channel);
const send = (a: Uint8Array) => { if (ch?.readyState !== 'open') return; stats.sent++; stats.bytes += a.length; ch.send(a as Uint8Array<ArrayBuffer>); };
const m = new Match(map, Math.random, rules), nav = new Nav(m.space, map.spawns.slice(0, 1)); let host: NetHost | null = null, bots: Bot[] = [], mine: NetClient;
if (hosting) { host = new NetHost(m); for (const q of people) m.add(q.name, q.team, q.bot, q.kit); bots = m.players.slice(2).map((p) => new Bot(p, m, nav, NORMAL)); const g = m.get(1)!; host.join(g, send); onData = (a) => host!.receive(g, a); const up: Uint8Array[] = [], me = m.get(0)!; mine = new NetClient(map, rules, people, 0, (a) => up.push(a)); host.join(me, (a) => mine.receive(a)); const step = host.step.bind(host); host.step = (l) => { for (const a of up.splice(0)) host!.receive(me, a); step(l); }; }
else { mine = new NetClient(map, rules, people, 1, send); onData = (a) => { mine.receive(a); }; }
mine.onFix = (j, life) => { if (!life) { stats.fixes++; if (j > 0.05) stats.jumps++; } }; const brain = new Bot(mine.me, mine.match, nav, NORMAL);
const tick = () => { const t = performance.now(); if (host) { const l = new Map<number, Command>(); for (const b of bots) l.set(b.me.id, b.command()); host.step(l); } mine.frame(); mine.press(brain.command()); stats.busy += performance.now() - t; stats.ticks++; };
const cv = document.querySelector('canvas')!, g = cv.getContext('2d')!, S = 24, px = (x: number) => (x + 24.5) * S, pz = (z: number) => (z + 15.5) * S + 50;
const draw = () => {
  requestAnimationFrame(draw); g.fillStyle = '#12161b'; g.fillRect(0, 0, cv.width, cv.height); for (const s of map.solids) { g.save(); g.translate(px(s.x), pz(s.z)); g.rotate(-(s.r ?? 0)); g.fillStyle = s.h > 2 ? '#46515c' : '#2c353e'; g.fillRect((-s.w * S) / 2, (-s.d * S) / 2, s.w * S, s.d * S); g.restore(); }
  for (const p of mine.match.players) if (p.alive) { const x = px(p.x), z = pz(p.z), me = p === mine.me; g.fillStyle = p.team ? '#ff8a3d' : '#5fb4ff'; g.strokeStyle = g.fillStyle; g.lineWidth = 3; g.beginPath(); g.moveTo(x, z); g.lineTo(x - Math.sin(p.yaw) * 26, z - Math.cos(p.yaw) * 26); g.stroke(); g.beginPath(); g.arc(x, z, me ? 11 : 8, 0, 7); g.fill(); if (me) { g.strokeStyle = '#fff'; g.stroke(); } g.fillStyle = '#e8edf2'; g.font = '15px sans-serif'; g.fillText(p.name, x + 13, z - 10); }
  g.fillStyle = '#e8edf2'; g.font = 'bold 22px sans-serif'; g.fillText(`${hosting ? 'HOST' : 'GUEST'}'s screen     blue ${mine.match.scores[0]}  orange ${mine.match.scores[1]}`, 14, 32);
};
Object.assign(window, { net: {
  offer: async () => { await pc.setLocalDescription(await pc.createOffer()); await gathered(); return pc.localDescription!.toJSON(); }, answer: async (o: RTCSessionDescriptionInit) => { await pc.setRemoteDescription(o); await pc.setLocalDescription(await pc.createAnswer()); await gathered(); return pc.localDescription!.toJSON(); }, accept: (a: RTCSessionDescriptionInit) => pc.setRemoteDescription(a), open: () => ch?.readyState === 'open',
  // a worker keeps time, because a page's own timers slow down when it is hidden
  go: () => { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),4)']))), t0 = performance.now(); let done = 0; w.onmessage = () => { const due = Math.floor((performance.now() - t0) * 0.06); if (due - done > 15) done = due - 1; while (done < due) { done++; tick(); } }; draw(); },
  report: async () => { let rtt = 0, wireBytes = 0; (await pc.getStats()).forEach((r) => { if (r.type === 'candidate-pair' && r.nominated) { rtt = r.currentRoundTripTime * 1000; wireBytes = r.bytesSent; } }); return { ...stats, rtt, wireBytes, msPerTick: stats.busy / stats.ticks, x: mine.me.x, kills: hosting ? m.players.map((p) => p.kills) : [], scores: mine.match.scores, where: mine.match.players.map((p) => [p.x, p.z, p.alive]) }; },
} });
const gathered = () => new Promise<void>((r) => { if (pc.iceGatheringState === 'complete') r(); else pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()); });
