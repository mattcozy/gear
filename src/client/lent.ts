// What the first script on the page found out about this device, for everything after it. Tiny on purpose: it loads before the game does.
export type Lent = { gl?: WebGL2RenderingContext; why?: string; /** simple graphics only */ plain?: boolean; /** simpler still: it crashed even so */ bare?: boolean; /** a console, whatever it calls itself */ small?: boolean; /** the last visit died before it reached the menu */ crashed?: boolean; /** can't unpack our usual sound files */ ogg?: boolean };
export const lent = () => (window as unknown as { __lent?: Lent }).__lent ?? {};
/** how often the graphics have crashed here in the last week. Choosing a quality by hand forgets it */
export const FELL = 'gear.fell';
export const falls = () => { try { const [n, at] = (localStorage.getItem(FELL) ?? '0 0').split(' ').map(Number); return Date.now() - at < 6048e5 ? n || 0 : 0; } catch { return 0; } };
export const fall = () => { try { localStorage.setItem(FELL, `${falls() + 1} ${Date.now()}`); } catch { /* private window */ } };
export const forgive = () => { try { localStorage.removeItem(FELL); } catch { /* private window */ } };
/** tell the people building the game. No names, nothing about the player */
export const tell = (text: string, info: string) => { void fetch('/api/report', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, who: 'automatic', info: info.slice(0, 480) }) }).catch(() => {}); };
/** the last few things the game did, with the seconds since, for a crash report */
const done: [string, number][] = [];
export const note = (what: string) => { done.push([what, performance.now()]); if (done.length > 6) done.shift(); };
export const trail = () => done.map(([w, t]) => `${w} ${Math.round((performance.now() - t) / 1000)}s ago`).join(', ');
