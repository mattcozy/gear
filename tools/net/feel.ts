// How it feels by the numbers. tools/net/lab.sh feel [guns|full|desk] [minutes]
import { play, type Net } from './lab';
declare const process: { argv: string[] };
const mode = process.argv[2] || 'guns', minutes = +(process.argv[3] || 4), nets: Net[] = mode === 'desk' ? [2, 4, 6, 8].map((every) => ({ rtt: 120, jitter: 40, loss: 0, every })) : [[50, 10, 0.02], [100, 20, 0.02], [200, 40, 0.02], [150, 60, 0.05]].map(([rtt, jitter, loss]) => ({ rtt, jitter, loss }));
for (const n of nets) console.log(mode, n.every ?? '', JSON.stringify(play({ nets: [n, n], seats: 8, minutes, full: mode !== 'guns', seed: 21 }).line));
