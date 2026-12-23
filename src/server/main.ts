// GEAR's Worker. /api/online goes to the front desk; everything else is the game's own files.
// When the backup Worker (worker.ts) arrives, hand it the rest: `import rest from './worker'` and `?? rest.fetch(req, env)`.
import { online, type DeskEnv } from './desk';
export { Desk } from './desk';
type Env = DeskEnv & { ASSETS?: { fetch(r: Request): Promise<Response> } };
export default { async fetch(req: Request, env: Env): Promise<Response> { return (await online(req, env)) ?? (env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 })); } };
