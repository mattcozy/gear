// GEAR's Worker. /api/online goes to the front desk, the rest of /api to the backups, and everything else is the game's own files.
import { online, type DeskEnv } from './desk';
import rest, { type Env } from './worker';
export { Desk } from './desk';
export default { async fetch(req: Request, env: DeskEnv & Env): Promise<Response> { return (await online(req, env)) ?? rest.fetch(req, env); } };
