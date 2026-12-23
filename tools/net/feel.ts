// How it feels by the numbers. tools/net/lab.sh feel [guns|full|norewind|rough] [minutes]
import { play } from './lab';
declare const process: { argv: string[] };
const mode = process.argv[2] || 'guns', minutes = +(process.argv[3] || 4), nets = mode === 'rough' ? [[150, 60, 0.05], [300, 80, 0.05]] : [[0, 0, 0], [50, 10, 0.02], [100, 20, 0.02], [200, 40, 0.02]];
for (const [rtt, jitter, loss] of nets) { const n = { rtt, jitter, loss }; console.log(mode, JSON.stringify(play({ nets: [n, n], seats: 8, minutes, full: mode === 'full' || mode === 'rough', rewind: mode !== 'norewind', seed: 21 }).line)); }
