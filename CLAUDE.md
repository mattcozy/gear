# GEAR: rules for anyone working here

GEAR is a near-future arcade military shooter in the browser. Matt owns it and decides scope. The main chat does the work, checks it and publishes. README.md says where everything lives.

## How work gets done
- The main chat makes ordinary changes itself.
- One agent at a time, and only for something big and self-contained, such as a new map. Give it a clear brief and a token budget.
- No roles, team chat, points or chain of handoffs. The main chat checks the agent's work, looks at the pictures full size, and publishes.
- Matt sees what changed, and decides anything huge first.

The goal is Alpha: Matt can easily host a match for friends, with a live player count, on phones, PC and the Xbox browser.

## Hard rules
- Never touch the `paranoia` repo or its Cloudflare worker. People are playing it.
- A push to `main` updates the live game. Only the main chat pushes, and only after the checks below pass. Matt has said it may publish ordinary updates without asking. Anything huge goes to Matt first: launching online play, new cloud resources, anything that could cost money or lose saved progress, or a big change he hasn't approved. An agent commits to its own branch and stops.
- This repo is public. No keys, passwords or private details in any file, and never ask Matt for one.
- Everything is original: no names, logos, sounds or lookalikes from other games.
- `src/sim` holds rules only: no graphics, no browser calls, same result every run, because a server will run it for online play.

## What the game is
- Feels like classic Call of Duty, with small grounded maps. 4v4 now, 6v6 later. Respawns. First to 50 by default.
- GEAR is once per life and never charges. It is semi-future technology, never magic.
- No enemy markers and no health bars over enemies. Teammate names are shown.
- Operators are serious humans augmented by AI who hide their identity. Never goofy, never robots.
- The world is modern places being taken over by AI nano-tech. Sound is gritty and hard hitting, never cartoony.
- Phone (upright and sideways), console browser and PC matter equally.
- Features, content and design come first. No balance work yet. Gun feel, bot strength and map size stay as they are unless the brief says otherwise.

## Working here
- Only big, cool changes (a map, a mode, guns, a new look) go at the top of `NEWS` in `src/ui/news.ts`: one or two short lines each, in a player's words. Small fixes stay out.
- Descriptions stand on their own: a gun's line never mentions another gun. Names say plainly what the thing does.
- Match the code around you: compact TypeScript, few comments, everything drawn or generated in code.
- Stay inside the files your brief gives you. If you need a change elsewhere, write it in your report instead.
- Nothing may build a new shader or load a model in the middle of a match. Show it once in `rehearse()` in `src/client/game.ts`.
- Before you report: `npx tsc --noEmit`, `npm test` and `npx vite build` all pass, and you have looked at pictures of what you changed.
- An agent reports in under 200 words: what changed, what it checked and what it could not check.
