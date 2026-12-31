import { skip } from './small';
import './style.css';
import '../ui/ui.css';
import '../ui/career.css';
import '../ui/cases.css';
import { resize } from '../art/renderer';
import { drip } from '../art/trickle';
import { perf, settle, watch, Q } from '../art/materials.js';
import * as game from './game';
import * as app from '../ui/app';
import { settings } from './settings';
import { setVolume, taped } from './audio';
import { setMusic, hearing } from './music';
import { WEAPONS } from '../sim/weapons';
import { HOLDS } from '../art/armory';
import { forceDesk, room } from '../net/room';
import { oops } from '../net/oops';
import { stranded } from '../ui/dom';
addEventListener('error', (e) => oops('Error', e.error ?? e.message)); addEventListener('unhandledrejection', (e) => oops('Promise', e.reason));

setVolume(settings.volume); setMusic(settings.music, settings.volume); app.open();
// ?perf shows how this device is coping
let readout: typeof import('./readout') | null = null; if (new URLSearchParams(location.search).has('perf')) void import('./readout').then((m) => { readout = m; });
let last = performance.now(), running = true;
function frame(now: number) { const raw = (now - last) / 1000; if (running && skip(raw)) return void requestAnimationFrame(frame); last = now; perf(raw); if (running) requestAnimationFrame(frame); readout?.open(); try { drip(); app.step(Math.min(0.12, Math.max(0, raw))); } catch (e) { oops('Drawing', e); } readout?.close(raw, game.tools.scene); }
requestAnimationFrame((t) => { last = t; frame(t); document.getElementById('boot')?.remove(); });
const refit = () => { resize(); settle(30); app.resized(); };
addEventListener('resize', refit); addEventListener('orientationchange', () => setTimeout(refit, 250));
document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault());

// ?debug opens a door for the automated tests: stop the clock and step it by hand
if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __gear: Object.assign(game.tools, { Q, watch, input: game.input, hud: game.hud, state: game.state, app: app.peek, step: app.step, begin: game.begin, kitNext: game.kitNext, soldiersHere: game.soldiersHere, hearing, taped, weapons: WEAPONS, holds: HOLDS, appMatch: app.asMatch, room, forceDesk, stranded, stop: () => { running = false; } }) });
