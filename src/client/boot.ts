// The first thing that runs. Gets the browser to hand over its graphics before anything else loads, and says something useful when it won't.
// Consoles are the reason for the care: they refuse some requests outright, refuse any while their graphics are restarting, and block a page for a while after it ran out of memory.
type Lent = { gl?: WebGL2RenderingContext; why?: string; plain?: boolean };
const lent: Lent = ((window as unknown as { __lent: Lent }).__lent = {}), KEY = 'gear.starting', get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private window */ } };
const box = document.getElementById('boot'), console_ = /Xbox|PlayStation|Nintendo/i.test(navigator.userAgent), touch = matchMedia('(pointer:coarse)').matches, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** what to ask for, best first. A plainer request is better than none */
const ASK: WebGLContextAttributes[] = [{ powerPreference: touch || console_ ? 'default' : 'high-performance' }, {}, { powerPreference: 'low-power' }, { stencil: false, depth: true, premultipliedAlpha: true, powerPreference: 'default', failIfMajorPerformanceCaveat: false }];
let why = '';
async function ask(rounds = 5, again = false): Promise<WebGL2RenderingContext | null> {
  for (let n = 0; n < rounds; n++) {
    // a canvas that has been refused once can stay refused, so each round gets a new one
    if (n || again) { const old = document.getElementById('view')!, fresh = old.cloneNode() as HTMLCanvasElement; old.replaceWith(fresh); }
    const canvas = document.getElementById('view') as HTMLCanvasElement; canvas.addEventListener('webglcontextcreationerror', (e) => { why = (e as WebGLContextEvent).statusMessage || why; });
    for (const a of ASK) { try { const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: false, ...a }) as WebGL2RenderingContext | null; if (gl && !gl.isContextLost()) return gl; } catch (e) { why = String((e as Error)?.message ?? e); } }
    if (n < rounds - 1) { if (box && n === 1) box.lastElementChild!.textContent = 'Waiting for the graphics to start'; await wait(400 * 2 ** n); }
  }
  return null;
}
/** tell the people building the game, once per visit. No names, nothing about the player */
const tell = (text: string, info: string) => { void fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, who: 'automatic', info: info.slice(0, 480) }) }).catch(() => {}); };
let started = false;
async function start(gl: WebGL2RenderingContext) { lent.gl = gl; step('files'); await import('./main'); step('menu'); setTimeout(() => put(KEY, null), 6000); }
/** how far this start has got, for the report the next visit sends if this one dies */
const step = (s: string) => { if (get(KEY)) { put(KEY + '.at', s); } };
// leaving or switching away while it loads is not a crash
const left = () => put(KEY, null); addEventListener('pagehide', left); document.addEventListener('visibilitychange', () => { if (document.hidden) left(); });
// consoles bring back a page exactly as it was left, even days later: an unfinished or failed start is never worth bringing back
addEventListener('pageshow', (e) => { if (e.persisted && document.getElementById('boot')) location.reload(); });
function refused() {
  const c = document.createElement('canvas'); let one = false; try { one = !!c.getContext('webgl'); } catch { /* no */ } tell(`3D graphics would not start${one ? ', but the older kind does' : ''}`, `${why || 'no reason given'} | webgl2 ${'WebGL2RenderingContext' in window ? 'known' : 'missing'} | ${innerWidth}x${innerHeight} | ${navigator.userAgent}`);
  if (!box) return; const say = (tag: string, text: string, css: string) => { const e = document.createElement(tag); e.textContent = text; e.style.cssText = css; box.append(e); return e; }; box.lastElementChild!.textContent = 'The browser won\u2019t start 3D graphics right now.';
  for (const line of console_ ? ['Press the Xbox button, highlight Microsoft Edge, press Menu, and choose Quit. Then open this page again.', 'If it still won\u2019t start, turn the console off fully by holding its power button for ten seconds.'] : ['Close the browser completely and open this page again.', 'If that doesn\u2019t help, turn on \u201cUse graphics acceleration\u201d in the browser\u2019s settings, or try Chrome, Edge or Safari.']) say('span', line, 'max-width:34em;margin:auto');
  const b = say('button', 'Try again', 'justify-self:center;margin-top:12px;padding:14px 34px;border:0;border-radius:4px;background:#d9a22a;color:#14181a;font:700 22px/1 inherit;cursor:pointer') as HTMLButtonElement; b.onclick = () => location.reload(); b.focus(); if (why) say('small', why.slice(0, 160), 'opacity:.6;font-size:14px;max-width:44em;margin:auto');
  // a browser that blocked 3D after a graphics crash lets go by itself after a few minutes: keep asking, and carry on the moment it says yes
  const note = say('span', 'Still trying. The game starts by itself as soon as it can.', 'opacity:.75;font-size:16px;margin:auto'), words = [...box.children].slice(1); let left = 60;
  const more = async () => { if (!left--) return void (note.textContent = 'Press Try again when you\u2019re ready.'); const gl = document.hidden ? null : await ask(1, true); if (!gl) return void setTimeout(more, 8000); started = true; for (const w of words) w.remove(); say('span', 'Loading the yard', ''); lent.plain = true; void start(gl); }; setTimeout(more, 6000);
  const pad = () => { if (started) return; if ([...(navigator.getGamepads?.() ?? [])].some((g) => g?.buttons[0]?.pressed)) location.reload(); else requestAnimationFrame(pad); }; setTimeout(pad, 800);
}
void (async () => {
  // the last visit never got as far as the menu: whatever this device was asked to do was too much, so start with the plainest graphics
  const fell = Number(get(KEY)) || 0, at = get(KEY + '.at') ?? 'graphics'; put(KEY + '.at', 'graphics'); lent.plain = fell > 0; put(KEY, String(fell + 1)); if (fell) tell('The last visit stopped while starting', `${fell} in a row, at: ${at} | ${innerWidth}x${innerHeight} | ${navigator.userAgent}`);
  const gl = await ask(); lent.why = why; if (!gl) { put(KEY, null); return refused(); } void start(gl);
})();
