// Which kind of machine someone is on, for the owner's page. Only the kind: nothing that could pick a person out.
export const DEVICES = ['iPhone', 'iPad', 'Android', 'Xbox', 'PC', 'Mac', 'Other'] as const;
/** `odd`: it can't read AAC sound, which is how the Xbox's Edge gives itself away. It calls itself a Windows PC */
export const deviceOf = (ua: string, touch = 0, odd = false) => /Xbox/i.test(ua) || (odd && /Windows/.test(ua) && /Edg\//.test(ua)) ? 3 : /iPhone|iPod/.test(ua) ? 0 : /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? 1 : /Android/.test(ua) ? 2 : /Macintosh/.test(ua) ? 5 : /Windows|Linux|CrOS/.test(ua) ? 4 : 6;
/** what a visitor said they are on, from outside, so anything odd is Other */
export const readDevice = (v: string | null) => (v && /^[0-6]$/.test(v) ? Number(v) : 6);
/** this machine. The page's start-up check leaves its finding on `__lent` */
export const deviceHere = () => { const g = globalThis as { navigator?: { userAgent?: string; maxTouchPoints?: number }; __lent?: { ogg?: boolean } }; return deviceOf(g.navigator?.userAgent ?? '', g.navigator?.maxTouchPoints, !!g.__lent?.ogg); };
