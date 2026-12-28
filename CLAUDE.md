# GEAR: rules for anyone working here

GEAR is a near-future arcade military shooter in the browser. Matt owns it and decides scope. The project manager (the main chat) hands out work, reviews it, merges it and publishes. README.md says where everything lives.

Every release goes: builder, project manager or release lead, playtester, live. Matt sees what changed, and decides anything huge first.

The goal is Alpha: Matt can easily host a match for friends, with a live player count, on phones, PC and the Xbox browser.

## Hard rules
- Never touch the `paranoia` repo or its Cloudflare worker. People are playing it.
- A push to `main` updates the live game. Only the project manager pushes, and only after the playtester says READY. Matt has said the project manager may publish ordinary updates without asking. Anything huge goes to Matt first: launching online play, new cloud resources, anything that could cost money or lose saved progress, or a big change he hasn't approved. Everyone else commits to their own branch and stops.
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
- Talk to the team in the team chat as you work (`/home/claude/work/office/README`). Read it before you start and before you hand over.
- Report in under 200 words: what changed, what you checked, what you could not check, and what you need from others.
