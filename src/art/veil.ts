/** the Chameleon Hood's cloth, for any shader that wears it. Pixels of cloth switch off and let the place behind show: nothing is copied and no picture of the screen is taken.
    `veilAt` gives each speck of cloth its turn: anything over how well you can be seen is not drawn */
export const VEIL = `
float veilHash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float veilDots(vec2 q){vec2 p=mod(q,4.);vec2 a=floor(p/2.),b=mod(p,2.);float m=mod(b.x+b.y,2.)*2.+b.y,n=mod(a.x+a.y,2.)*2.+a.y;return (m*4.+n+.5)/16.;}
float veilAt(vec3 cell){return mix(veilHash(floor(cell)),veilDots(gl_FragCoord.xy),.62);}`;
