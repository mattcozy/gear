// Names strangers see. Slurs and the crudest words become "Recruit", also when they are spelled with digits, spaces, doubled letters or other alphabets.
// The lists are encoded so nobody has to read them here. To add one: atob(list), add a word after a comma, btoa(it).
const read = (s: string) => atob(s).split(',');
/** never part of a normal name */ const ANYWHERE = read('bmlnZ2VyLG5pZ2dhLGZhZ2dvdCxmYWdvdCxraWtlLGNoaW5rLGdvb2ssd2V0YmFjayx0cmFubnkscmV0YXJkLGN1bnQsZnVjayxzaGl0LGJpdGNoLHdob3JlLHNsdXQscmFwaXN0LHB1c3N5LHBlbmlzLHZhZ2luYSxibG93am9iLGppenosaGl0bGVyLG5hemksZ2FzdGhlLGNvb25hc3MscmFnaGVhZCx0b3dlbGhlYWQsc2FuZG5pZyxwb3JuLGNvY2ssZGlsZG8scGVkbyxtb2xlc3Qsa2lsbHlvdXJzZWxmLHNwYXN0aWMsYmVhbmVyLGppZ2Fib28sZGFya2llLGhlaWxoLHdhbmssYXNzaG9sZSxra2s=');
/** only when it is the whole name or a word of it: Cassie, Titus and Dickson are fine */ const ALONE = read('ZmFnLGZhZ3MsY29vbixzcGljLHNwaWNrLHBha2ksZHlrZSxob21vLHJhcGUscmFwZXIsY3VtLHRpdCx0aXRzLGRpY2ssYW5hbCxhbnVzLGt5cyxuaWcsbmlncyxhc3MsYXJzZSx0d2F0LG5lZ3JvLGphcCxqYXBzLGd5cCxhYm8sc3MsaGgsaXNpcyxzZXgsc2V4eSxob2UsYm9vYnMsMTQ4OCw4OA==');
/** real names and words that happen to hold one of the first kind */ const FINE = read('Y29ja2J1cm4saGFuY29jayxwZWFjb2NrLGJhYmNvY2ssaGl0Y2hjb2NrLHdvb2Rjb2NrLGNvY2twaXQsY29ja3RhaWwsY29ja2F0b28sY29ja25leSxnYW1lY29jayxzaHV0dGxlY29jayxzY3VudGhvcnBlLHNoaXRha2Usc2hpaXRha2UsbWF0c3VzaGl0YSx0YWtlc2hpdGEsc3dhbmssdG9ycGVkbyxwZWRvcixwZWRvbWV0ZXIscG9ybnNhayxrb3dhbmtvLHdhbmtlbCxzbmlnZ2VyLHJldGFyZGFudCxjaGlua2FwLHRoZXJhcGlzdCxraWtlbG9tbyxzbHV0ZXI=');
const LOOKS: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g', '@': 'a', $: 's', '!': 'i', '|': 'i', а: 'a', е: 'e', ё: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', к: 'k', і: 'i', ѕ: 's', н: 'h', т: 't', в: 'b', м: 'm', ο: 'o', α: 'a', ε: 'e', ι: 'i', κ: 'k', ν: 'v', τ: 't', ρ: 'p', υ: 'u', ı: 'i', ß: 'ss', ø: 'o', ł: 'l' };
const flat = (s: string, l = false) => [...s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')].map((c) => (l && c === '1' ? 'l' : LOOKS[c] ?? c)).join('').replace(/ph(?=[ua])/g, 'f').replace(/v(?=[^aeiou])/g, 'u');
/** doubled letters, down to one in both the name and the word */
const thin = (s: string) => s.replace(/(.)\1+/g, '$1');
export function rude(name: string): boolean {
  const bare = name.toLowerCase(), words = bare.split(/[^\p{L}\p{N}]+/u).filter(Boolean); if (words.some((w) => ALONE.includes(w) || ALONE.includes(w.replace(/(?<=\D)\d+$/, '')))) return true;
  for (const l of [false, true]) {
    let s = flat(name, l).replace(/[^\p{L}\p{N}]/gu, ''); for (const f of FINE) s = s.replaceAll(f, ' '); const t = thin(s), parts = flat(name.replace(/([a-z])([A-Z])/g, '$1 $2'), l).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    if (ANYWHERE.some((w) => s.includes(w) || (w.length > 3 && w !== thin(w) ? t.includes(thin(w)) && new RegExp([...thin(w)].map((c) => (w.includes(c + c) ? c + '{2,}' : c + '+')).join('')).test(s) : w.length > 3 && t.includes(w)))) return true;
    // one letter at a time, spaced out: "f a g"
    if (parts.length > 1 && parts.every((p) => p.length === 1) && ALONE.includes(parts.join(''))) return true; if (parts.some((p) => p.length > 2 && ALONE.includes(p))) return true; const z = s.replace(/\d+$/, ''); if (z.length > 2 && ALONE.includes(z)) return true;
  } return false;
}
export const decent = (name: string) => (rude(name) ? 'Recruit' : name);
