// What eight people in a public match send through the relay, and what the free share carries. Run with tools/net/lab.sh cost
import { play } from './lab';
const N = 8, MIN = 3, WRAP = /** channel 4, DTLS 29, SCTP 28, UDP and IP 28 */ 89, ACK = /** one for every other packet, going the other way */ 0.5 * (4 + 29 + 28 + 28);
for (const ffa of [false, true]) {
  const r = play({ nets: Array(N).fill({ rtt: 60, jitter: 10, loss: 0.01 }), seats: N, minutes: MIN, full: true, map: 'dockyard', ffa }), G = r.guests.slice(1), s = MIN * 60, sum = (f: (g: (typeof G)[0]) => number) => G.reduce((n, g) => n + f(g), 0) / G.length / s;
  // the host's own copy never leaves its device, so seven lines carry eight people
  const down = sum((g) => g.down.bytes + g.down.packets * WRAP + g.up.packets * ACK), up = sum((g) => g.up.bytes + g.up.packets * WRAP + g.down.packets * ACK), save = (1450 + WRAP + ACK * 2) / 2, facts = 1500 / 5, line = down + up + save + facts, hour = (line * 7 * 3600) / 8 / 1e6;
  console.log(ffa ? 'free-for-all' : 'teams', `to a guest ${(down / 1000).toFixed(1)} kB/s (${Math.round(G[0].down.bytes / G[0].down.packets)} bytes each), to the host from each guest ${(up / 1000).toFixed(1)} kB/s, the spare copy ${(save / 1000).toFixed(2)} kB/s (${((100 * save) / line).toFixed(1)}%), ${hour.toFixed(0)} MB a player-hour, 700 GB is ${Math.round(7e5 / hour)} player-hours a month, ${Math.round(7e5 / hour / 30)} a day`);
}
export {};
