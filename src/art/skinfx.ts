// How much of the machine-mind skins' living effects this device draws, from its graphics setting.
// It reads the setting through a handle that materials.js gives it, so that nothing here pulls in the renderer (profile.ts and the node tests reach this file through operators.ts).
let q: { lite: boolean; level: number } = { lite: true, level: 0 };
/** materials.js passes its quality object here once, as it loads */
export const useQuality = (x: { lite: boolean; level: number }) => { q = x; };

/** how much of a skin's effect this device draws: 0 still and dim (Ultra-Light and Low), 1 moving and lit (Medium), 2 everything: finer detail, reflections and drifting motes (High and Ultra) */
export const fxLevel = (): 0 | 1 | 2 => (q.lite || q.level < 1 ? 0 : q.level < 2 ? 1 : 2);
/** motes around each wearer of a machine-mind skin: none below High, more on Ultra */
export const moteCount = () => (fxLevel() < 2 ? 0 : q.level >= 3 ? 24 : 14);
