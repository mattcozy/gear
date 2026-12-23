// Just enough of Node for the backup tests
declare module 'node:sqlite' { export class DatabaseSync { constructor(path: string); exec(q: string): void; prepare(q: string): { get(...v: any[]): any; all(...v: any[]): any[]; run(...v: any[]): { changes: number | bigint } } } }
declare module 'node:fs' { export function readFileSync(path: string, as: 'utf8'): string }
