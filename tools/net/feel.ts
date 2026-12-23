import { play } from './lab';
declare const process: { argv: string[] };
const nets = [[0, 0, 0], [50, 10, 0.02], [100, 20, 0.02], [200, 40, 0.02]], mode = process.argv[2] ?? 'guns', minutes = +(process.argv[3] ?? 4);
for (const [rtt, jitter, loss] of mode === 'cap' ? [nets[3]] : nets) { const n = { rtt, jitter, loss }; for (const most of mode === 'cap' ? [12, 18, 24, 30] : [undefined]) console.log(mode, most ?? '', JSON.stringify(play({ nets: [n, n], seats: 8, minutes, most, full: mode === 'full', rewind: mode !== 'norewind', seed: 5 }).line)); }
