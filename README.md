# GEAR

A near-future arcade military shooter that runs in the browser. So far: title screen, menus, loadouts, stats, and a private lobby that runs 4v4 Teams or Free-for-all with bots on four maps, with five primary guns, a sidearm, a knife, six pieces of equipment, five Augments, seven GEAR abilities and six operators. Friends can join with a code or a link.

```
npm install
npm run dev      # play locally
npm test         # movement, weapon, map and bot checks
npm run build    # type check and build into dist/
```

| Folder | What lives there |
|---|---|
| `src/sim` | The rules: movement, shooting, collision, map layout, spawns, bots. No graphics, so a server can run the same code |
| `src/art` | Materials, models, the yard, stand-in soldiers, effects. Everything is generated in code |
| `src/client` | One match on this device: controls, sound, HUD, saved settings and profile |
| `src/ui` | Everything outside a match: title, tabs, loadouts, lobby, stats, pause |
| `src/net` | Playing with friends. The host's browser runs the real match (`engine.ts`), every screen is a client of it (`client.ts`), and `room.ts` is the one interface the screens use |
| `src/server` | GEAR's own Worker, `main.ts`. `worker.ts` keeps the free backups (`schema.sql` is its one table). `desk.ts` gives out codes, introduces players and counts who is online. It never runs a match and stops itself after a fifth of the free daily allowance |
| `test` | Automated checks |

- Movement numbers: `src/sim/tuning.ts`. Air control is `airGrip`.
- Stick, thumb and dead zone numbers: `src/client/look.ts`. How hard bots are: `EASY` and `NORMAL` in `src/sim/bot.ts`.
- How it feels, measured: `tools/feel/run.sh move`, `bots normal 3` (a scripted average player against the bots) and `lockout 60`.
- Gun Ladder: rules and the order of guns in `src/sim/ladder.ts`, numbers in `LADDER` (`src/sim/tuning.ts`), the screen in `src/client/ladderview.ts`, how long bots take in `tools/feel/ladder.ts`.
- Public matches: finding a room and `Any mode` in `src/server/public.ts` and `src/net/room.ts`; the computer players' names, skill and habits in `src/net/crew.ts`, measured with `tools/feel/run.sh public 3`; checked in real browsers with `tools/net/modes.mjs` and `strangers.mjs`. Nothing there says bots, and nothing claims that everybody is a person: Settings has the one line about it, and only true counts are shown.
- Lockout: rules in `src/sim/lockout.ts`, server places in `src/sim/sites.ts`, numbers in `LOCK` (`src/sim/tuning.ts`), what bots want in `src/sim/bot_lock.ts`, the screen in `src/client/lockview.ts`, models in `src/art/server.ts`.
- Weapon numbers: `src/sim/weapons.ts`, the only place they exist.
- Bullets through walls and people: `src/sim/pierce.ts`. What each gun gets through is `POWER`, how hard each material is is `HARD`, and a new map's kinds of solid go in `KINDS` (a test says which are missing).
- Equipment, Augments and GEAR numbers: `src/sim/kit.ts`. What GEAR does: `src/sim/gear.ts`; how it looks going on: `src/art/gearview.ts`. Maps: `src/sim/maps.ts` for the rules, `src/art/worlds.ts` for the look, `src/ui/maps` for the menu pictures.
- Points and medals: `src/sim/medals.ts`. `match.sheet(player)` sums up one player's match for levels and records.
- Every icon, and which button does what: `src/ui/icons.ts`, and the lists above `controls()` in `src/ui/app.ts`.
- Levels, prestige, unlocks and the save format: `src/sim/levels.ts`. Keeping it on the device: `src/client/progress.ts`. Backing it up: `src/client/backup.ts`. The screens: `src/ui/career.ts`. If the save format changes, add a step and a sample to `test/saves.json`; never edit an old one.
- Operators: `src/art/operators.ts`. Looks only, one draw call each.
- Online: `npx vite build`, then `tools/net/local.sh` for the whole game with its desk at localhost:8799. `tools/net/lab.sh rooms` puts eight people in one match without a browser, `tools/net/friends.mjs` with real ones.
- Parties: the desk keeps them in `src/server/party.ts`; the client side is in `src/net/room.ts` (search for parties) and the panel in `src/ui/friends.ts`.
- Graphics settings, from Ultra-Light to Ultra: `src/art/materials.js` (`Q`), skin effects by setting in `src/art/skins.ts` (`fxLevel`). What each one draws: `docs/update-2026-12-31.md`.
- Controller menus: one system in `src/ui/dom.ts` (`move`, `stranded`). `tools/navcheck.mjs` lists anything a controller can't reach; `tools/stress.mjs` runs matches in a row and counts what stays on the graphics card.
- Add `?debug` to the address to expose `window.__gear` for testing.

GEAR grew out of the 1v1 Gunfight mini game in Paranoia. That repo and its worker are separate and must not be touched from here.
