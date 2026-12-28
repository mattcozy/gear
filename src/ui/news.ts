// "What's New?" and "Report a bug". Every release adds its lines to the top of NEWS, in words a player would use.
import { h } from './dom';

export const NEWS: { date: string; title: string; lines: string[] }[] = [
  { date: 'December 28', title: 'Every mode in public matches', lines: [
    'Press Public match and pick Any mode, Team Deathmatch, Free-for-all, Lockout or Gun Ladder.',
    'Any mode is the quickest way in, and you vote on the next mode and map after every match. Pick one mode and it stays that mode.',
    'Join Lockout halfway and you watch until the next round. Join Gun Ladder halfway and you start one step under whoever is last.',
    'When the host leaves, the match carries on where it was: same score, same key, same server clock, same step.',
  ] },
  { date: 'December 27', title: 'New map: Last Call', lines: [
    'Harlow is the last normal town: a sunny station yard with The Rusty Tap on one side and Bella Pizza on the other. Something new has started to be put in.',
    'There is a real ladder. Walk into it to climb, look down to go down, jump to let go. It takes you up to the billboard, where you see the whole yard and the whole yard sees you.',
    'Run straight through the passenger car or the boxcar. Vault the counters, or shoot over them.',
    'Junction stays, as the next town up the same line. Look for the signs in each that mention the other.',
  ] },
  { date: 'December 27', title: 'Junction, cleared out', lines: [
    'Three plain ways across: the top street, straight between the two rail cars, and the bottom street. Parked cars, fences, bins and crates are gone.',
    'Outdoors there are now twelve pieces of cover, small enough to learn by heart. The rooms are open too: walk in one side and out of the other.',
  ] },
  { date: 'December 27', title: 'New mode: Gun Ladder', lines: [
    'Everyone for themselves, up to eight. Every kill puts the next gun in your hands at once, with a full magazine.',
    'Eighteen steps, the same for everyone: SMGs and rifles first, the Ricola second to last, and a knife at the top. The first knife kill there wins.',
    'Get knifed and you drop a step. No loadouts, GEAR or killstreaks. Pick it in a private match, with bots or friends.',
  ] },
  { date: 'December 27', title: 'Moving feels right, and fairer bots', lines: [
    'You start, stop and turn as soon as you ask. Same top speed.',
    'Slides steer where you push. Pull back to stop one, and fire or aim out of one in half the time. Slide also works if you let go of the run a moment too soon.',
    'Climbing works from an angle and you come off the top at a run. You only climb what you jumped at. Slide pressed on the way up happens at the top.',
    'Controllers: a smaller dead zone, finer aim near the middle, and turning that builds up smoothly. Phones: once you run, you keep running until your thumb really comes back. Aim help no longer grabs, or pulls against you.',
    'Raising your gun out of a run or a slide no longer jolts the view.',
    'Bots take longer to notice you, longer still from the side or far away. They miss first shots, miss more when you move, and leave you to two at a time. Easy is really easy now.',
  ] },
  { date: 'December 27', title: 'Guns that hit', lines: [
    'Most guns need fewer hits now, above all from further away. Every SMG drops someone in four up close, and a hit to the head counts for more.',
    'The Pollo 9 is worth picking: it hits harder and further than before, and it still has 64 rounds.',
    'Hits look and sound like hits. Bodies jerk away from the round, blood and dust come off them, and the last shot throws them. There is a new mark for the body, the head, a shield and a kill.',
    'Public matches: someone joining on a slow device no longer takes the match over from its host.',
    'Online, whoever you shoot down falls at the same moment you see the mark and the message. Controllers give a small knock where the browser allows it.',
  ] },
  { date: 'December 27', title: 'New mode: Lockout', lines: [
    'Attack and defend, one life a round. Attackers carry a key and encrypt one of two servers. Defenders stop them, or decrypt it before the 45 seconds run out.',
    'First to 6 rounds, sides swap every 3. Everything refills each round, GEAR included. Pick it under Mode in a private match, on every map, with friends or bots.',
    'Down early? Watch your living teammates from behind, or through their eyes on better graphics.',
    'Three new medals: Key Turned, Cracked It and Last One Out.',
  ] },
  { date: 'December 27', title: 'New map: Junction', lines: [
    'Junction: a driverless train has stopped itself at the end of a quiet street, and it won\u2019t say why. The houses have locked everyone out.',
    'Three lanes left to right: past the front gardens, through the train, or round by the checkpoint. Nolan\u2019s has a room upstairs and Bella Pizza has a roof terrace, each with two ways up.',
  ] },
  { date: 'December 27', title: 'Smoother online, smoother everywhere', lines: [
    'Footsteps are far quieter and softer. Enemy steps still carry, and upstairs no longer sounds like a tin roof.',
    'Online, blood now means a hit that counted, unless they were already going down. Before, some of the hits you saw never happened.',
    'If the host\u2019s device stalls for a moment, everyone catches up in about a second. Before, your shots could stay half a second late for a long time.',
    'Other players no longer freeze or leap when the line drops something, and corrections to where you stand are eased in.',
    'Everywhere: stairs no longer jolt your view, recoil and aiming are smooth on fast screens, quick taps always fire or jump, and slow devices play at full speed.',
  ] },
  { date: 'December 27', title: 'Xbox: lighter graphics, and sound', lines: [
    'The Xbox browser says it is a PC, so the game gave it PC graphics until it crashed. It is now recognised, and gets a version made for it.',
    'Sound on Xbox: every gun, hit and the music. The browser there couldn\u2019t read our old sound files.',
    'On any device: if the graphics crash, the game starts again by itself, lighter.',
  ] },
  { date: 'December 26', title: 'Seven new guns, Smoke and the Winch Glove', lines: [
    'One new gun in every category. Swat 22: three-round burst rifle. Pollo 9: 64-round SMG. BRN: a machine gun that fires faster the longer you hold the trigger.',
    'Harrow 12: pump shotgun, loaded one shell at a time. Series Burner: sniper with a quick second shot. RSW PILA: a one-rocket launcher. Ricola: a heavy five-round revolver.',
    'New equipment: Smoke. Nobody sees through it, and neither do bots or killstreaks.',
    'New GEAR: Winch Glove. Fire a hook and it hauls you in, with a hand free to shoot. Jump to let go early and keep your speed.',
    'Fixed: a slide past a bench in The Baths could squeeze you through a wall.',
  ] },
  { date: 'December 26', title: 'Phones: a simpler set of buttons', lines: [
    'New and optional, in Settings under Controls: One action button. It climbs, slides, knifes or jumps depending on the moment, and shows you which before you press it.',
    'With it on, hold fire to aim and keep shooting, or tap to shoot from the hip. With a scope, hold to look and let go to shoot. A normal push of the stick runs, and a quick swipe turns you further.',
    'Fixed on every phone: the left stick shrank to a small square whenever you sprinted.',
  ] },
  { date: 'December 26', title: 'Public match, Private match', lines: [
    'Two ways to play. Public match: other players, with bots in any empty places. Private match: your map and rules, against bots or with friends you invite.',
    'Every gun is held the way it should be: low on the right, pointing at your crosshair.',
    'Sights sit in the middle on every gun, and nothing blocks your view when you aim a shotgun.',
    'STRGR is an SMG now, with 30 rounds and more punch. Dual wield still works.',
    'Real pictures of every gun in Loadouts.',
    'Fixed: the AN-94 could cause an error in the middle of a burst. Steel guns no longer look white in other people\u2019s hands.',
  ] },
  { date: 'December 26', title: 'Every gun rebuilt, fifteen new camos', lines: [
    'All thirteen older guns rebuilt to match the newest ones: brushed steel, worn edges, real screws and seams, chipped paint. You hold them closer and see more of them.',
    'Fifteen new camos. Ten to earn on each gun with that gun, and five for every gun from all your kills together. Press a locked one to see it on your gun and how many kills are left.',
    'Everyone sees your real camo now, on the gun you carry and on the one you drop.',
    'Four new attachments: Holographic sight, Muzzle brake, Quick mag and Angled grip. They come after the ones you already earned.',
    'Reloading no longer covers the middle of the screen.',
    'Controller: Play now can be reached from Loadouts, and the match pauses if the controller disconnects. Small phones held sideways no longer lose the Settings button.',
    'Fixed: soldiers could be invisible for a while after a match started, and you could come back facing a wall.',
  ] },
  { date: 'December 26', title: 'Four new guns, and multiplayer fixed', lines: [
    'Fixed: in a match with other people, whoever loaded fastest could end up standing still for everyone else, unable to hurt anyone or be hurt.',
    'Xbox: if the browser refuses to start 3D graphics, the game now keeps trying and starts by itself. Your device always gets the newest version.',
    'Joining a friend from a slow device no longer gives up too early, and you hear at once when the host leaves. Playing many matches in a row uses less memory.',
    'Fixed: a friend could be left behind in the lobby when the host started, or stuck in a match that had ended. Leaving and coming straight back works too.',
    'Famas: full auto, half rifle and half submachine gun. AN-94: the first two rounds of every burst leave together.',
    'Intermission: a fast sniper that hits hard. One hit kills, and it kicks like it.',
    'STRGR: a tiny full-auto. Earn Dual wield and carry one in each hand.',
    'New gloves and sleeves on every gun.',
    'Slides are 10% faster, bend where you look, and run straight into a sprint.',
    'Xbox: the game tries much harder to start in the Edge browser, and tells you what to do if it can\u2019t.',
  ] },
  { date: 'December 26', title: 'Earn it, use it', lines: [
    'Attachments are earned now. Every gun unlocks its own with kills, starting at 5. Whatever you already had fitted stays yours, and ready-made loadouts come with theirs so you can try them first.',
    'A killstreak you have earned comes up in the middle of the screen with the button that uses it, and reminds you if you forget. GEAR does the same at the start of each life.',
    'Safer spawns on every map, and many more places to come back in. You should hardly ever start in front of an enemy.',
    'Longer matches: Teams goes to 75 and Free-for-all to 30, and the host can set up to 150.',
    'Firing from the hip spreads out the longer you hold the trigger. Aim down the sights to stay accurate.',
    'Throwing knives are marked where they land, and anyone who carries knives can pick one up. One stuck out of reach drops to the floor.',
    'Assault rifles are a little stronger. Shotguns are a little weaker.',
    'Care crates and Overclock find another opening in the roof when the nearest one is blocked.',
  ] },
  { date: 'December 25', title: 'Find a match', lines: [
    'Play against people you have never met. Press Find a match, pick Teams or Free-for-all, and you are in. Bots fill any empty places.',
    'If the host leaves, somebody else takes over in a few seconds and the scores carry on. Other players never see your internet address.',
  ] },
  { date: 'December 25', title: 'Implants and six new GEAR', lines: [
    'Augments are implants now. Fit one in your head, one in your body and one in your hands, with six to choose from in each. If your old three shared a place, one of them stayed, so look over your loadouts.',
    'New implants: see where a shot came from, slap a grenade back, shoot through thin walls, feel it when someone aims at your back, and more.',
    'Riot Sleeve: a shield that fans out from your arm. Body Double: a drone holding up a screen that looks like you. Chameleon Hood: cloth that copies what is behind you.',
    'Ground Ear: feel enemy steps through the floor. Hard Foam: throw a can and it grows into a wall. Third Arm: a machine arm over your shoulder that fires your sidearm.',
  ] },
  { date: 'December 25', title: 'New guns, new menus', lines: [
    'Attachments: put up to three on every gun. Red dots, silencers and longer magazines, plus a lens that zooms while you hold your aim, a grip that fights the kick and a feed that reloads itself.',
    'Guns are sorted by kind, from assault rifles to launchers, and every gun has its own sights now. The M4 and Warmonger are much wider.',
    'New menus. Play now drops you straight into a match, the lobby shows your code with a link to share, and every gun has its picture in Loadouts.',
    'The operators stand on a roof in the rain now, over the city.',
    'Friends can see the camos you earned.',
  ] },
  { date: 'December 24', title: 'New maps, faster feet', lines: [
    'The Stack is rebuilt: a new training campus at midday. Climb the three-level tower for the view, or fight through a shoot-house whose walls have started moving themselves.',
    'Bargain Morty’s is rebuilt: a big all-night store at 2 AM in the rain, still open with nobody in it. Fight down a glowing fridge aisle, through the stockroom, across a wet charging forecourt and through a car wash you can run through.',
    'Dockyard Grid is rebuilt: a port that runs itself, an hour before sunrise. Fight under the side of a moored ship, through a control office and beneath a crane that never stops.',
    'The Baths is rebuilt: a bright modern bathhouse with sun coming through its broken glass roof, a pool you can wade across, a glowing sauna, hot tubs and a plant room behind the walls.',
    'Mujin Auto-Rail is rebuilt: a park at dusk, a sunken station with trains you can run through, a ticket hall and a lit-up plaza.',
    'Rise is rebuilt: the roof of Kestrel Point Hospital at dawn, with an air ambulance you can run through and a very long way down.',
    'Mayday Raceway is rebuilt around the crashed gunship, with a garage, a control tower, a grandstand and a footbridge.',
    '9 to 5 is rebuilt: a whole office floor, two overgrown gardens and the open bridge between them.',
    'You move about 8% faster, and speeding up, slowing down and landing out of a slide all run together more smoothly.',
    'Every gun kicks about a quarter harder.',
    "Crow's Nest hangs where it can see the most people, and swings to a better spot when they move out of view.",
    'You can report a bug from the menu or the pause screen.',
  ] },
  { date: 'December 24', title: 'Killstreaks', lines: [
    'Seventeen killstreaks. Pick three for each loadout.',
    'Four more maps, broken roofs over the indoor ones, and music at the start and end of a match.',
  ] },
  { date: 'December 23', title: 'Play with friends', lines: [
    'Host a match and send your friends the four-letter code.',
    'Levels, prestiges and camos, with a code that backs up your progress.',
    'Seven new guns, faster movement and medals.',
  ] },
];
const latest = NEWS[0].date + NEWS[0].title + NEWS[0].lines.length, KEY = 'gear.news';
export const unread = () => { try { return localStorage.getItem(KEY) !== latest; } catch { return false; } };
export const newsBody = () => { try { localStorage.setItem(KEY, latest); } catch { /* private window */ } return [h('div', { class: 'news' }, ...NEWS.map((n) => h('section', {}, h('small', {}, n.date), h('h3', {}, n.title), h('ul', {}, ...n.lines.map((l) => h('li', {}, l))))))]; };

/** the form itself. `about` is what it sends along, `who` the player's name */
export function reportBody(tap: (f: () => void) => () => void, who: string, about: string) {
  const box = h('textarea', { rows: 5, maxLength: 1000, placeholder: 'What happened, and where?', 'aria-label': 'What went wrong' }), say = h('p', { class: 'help', role: 'status' }, 'Your name, map, browser and screen size are sent with it.');
  const send = h('button', { class: 'go send', onclick: tap(() => { void go(); }) }, 'Send report');
  const go = async () => {
    const text = box.value.trim(); if (text.length < 5) { say.textContent = 'Write a few words first.'; box.focus(); return; } send.disabled = true; send.textContent = 'Sending';
    let why = 'That didn\u2019t send. Check your connection and try again.';
    try { const r = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, who, info: about }) }); if (r.ok) { box.remove(); send.remove(); say.textContent = 'Sent. Thank you, it goes straight to the people building the game.'; return; } if (r.status === 429) why = 'That\u2019s a lot of reports. Try again in a minute.'; } catch { /* offline */ }
    say.textContent = why; send.disabled = false; send.textContent = 'Send report';
  };
  return [box, say, send];
}
