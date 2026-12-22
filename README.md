# GEAR

A near-future arcade military shooter that runs in the browser. Build 1: movement, the AMX 27 and Dockyard Grid, offline against bots.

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
| `src/client` | Controls, sound, screen, menu and the main loop |
| `test` | Automated checks |

- Movement numbers: `src/sim/tuning.ts`. Air control is `airGrip`.
- Weapon numbers: `src/sim/weapons.ts`, the only place they exist.
- Add `?debug` to the address to expose `window.__gear` for testing.

GEAR grew out of the 1v1 Gunfight mini game in Paranoia. That repo and its worker are separate and must not be touched from here.
