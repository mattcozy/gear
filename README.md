# GEAR

A near-future arcade military shooter that runs in the browser. So far: title screen, menus, loadouts, stats, and a private lobby that runs 4v4 Teams or Free-for-all with bots on four maps, with five primary guns, a sidearm, a knife, six pieces of equipment, five Augments, seven GEAR abilities and six operators. Online play comes later.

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
| `src/server` | GEAR's own Worker: hands out the game and keeps the free backups. `schema.sql` is its one table |
| `test` | Automated checks |

- Movement numbers: `src/sim/tuning.ts`. Air control is `airGrip`.
- Weapon numbers: `src/sim/weapons.ts`, the only place they exist.
- Equipment, Augments and GEAR numbers: `src/sim/kit.ts`. What GEAR does: `src/sim/gear.ts`; how it looks going on: `src/art/gearview.ts`. Maps: `src/sim/maps.ts` for the rules, `src/art/worlds.ts` for the look, `src/ui/maps` for the menu pictures.
- Points and medals: `src/sim/medals.ts`. `match.sheet(player)` sums up one player's match for levels and records.
- Every icon, and which button does what: `src/ui/icons.ts`, and the lists above `controls()` in `src/ui/app.ts`.
- Levels, prestige, unlocks and the save format: `src/sim/levels.ts`. Keeping it on the device: `src/client/progress.ts`. Backing it up: `src/client/backup.ts`. The screens: `src/ui/career.ts`. If the save format changes, add a step and a sample to `test/saves.json`; never edit an old one.
- Operators: `src/art/operators.ts`. Looks only, one draw call each.
- Add `?debug` to the address to expose `window.__gear` for testing.

GEAR grew out of the 1v1 Gunfight mini game in Paranoia. That repo and its worker are separate and must not be touched from here.
