// "What's New?" and "Report a bug". Only big, cool changes go at the top of NEWS: a map, a mode, guns, a new look, in one or two short lines a player would use. Small fixes stay out.
import { h } from './dom';

export const NEWS: { date: string; title: string; lines: string[] }[] = [
  { date: 'January 2', title: 'Insanity: two new maps and Overdrive', lines: [
    'Insanity now runs on Operation 55 and Rise too, each with its own best score.',
    'Kill with style to add time and fill the new meter. Full, it sets off Overdrive: free ammo, double points, and kills that jump from one enemy to the next.',
    'The enemies come sooner, in bigger numbers, and hit harder.',
  ] },
  { date: 'January 2', title: 'Half-price cases until January 4', lines: [
    'GEAR Cases are 250 tokens instead of 500 through the end of Monday, January 4, Eastern time.',
  ] },
  { date: 'January 1', title: 'Insanity (Beta)', lines: [
    'You against everything, alone on Mayday Raceway. Two minutes on the clock, guns on the ground, and a combo that makes every kill worth more and hands you Augments and GEAR as it climbs.',
    'When the clock runs out, you last exactly as long as your combo does.',
    'Now with exploding Sappers, heavy Elites, and supply drops across the map that add time to your clock.',
  ] },
  { date: 'January 1', title: 'Three new guns', lines: [
    'Hammer 50: a semi-auto .50 sniper that kicks like a truck. Squeaker: a very fast, very accurate SMG. 22 Arma: a full-auto shotgun that fires two shells at a time for as long as you hold on.',
  ] },
  { date: 'January 1', title: 'Shoot through walls', lines: [
    'Bullets go through wood, glass, thin metal and some brick. Bigger guns reach deeper and lose less. Sniper rounds go through everyone in line: two kills with one bullet is a Collateral.',
  ] },
  { date: 'January 1', title: '15 new name colors', lines: [
    'Three more in every rarity, from GEAR Cases: clean tones, two-tones, metal and glass, and three that move: Molten, Dead Air and Cold Light.',
  ] },
  { date: 'December 31', title: 'New mode: Upgrade', lines: [
    'Everyone for themselves, first to 50. Every 30 seconds everyone gets the same random gun, camo, attachments, GEAR, equipment and Augments, with a 3 second warning. Every kill gives your GEAR back.',
  ] },
  { date: 'December 31', title: 'Digi-Charge and Purist', lines: [
    'Digi-Charge: a glowing cobalt charge that bursts into lightning the moment it touches anything. Purist, a new Hands Augment: no GEAR, and a random piece of equipment every life in its place.',
  ] },
  { date: 'December 31', title: 'Deadlier equipment', lines: [
    'Landmines and broken glass hit much harder. Flashbangs and smoke come two at a time. Third Arm lasts 20 seconds, and Pulse Glasses send two quick pulses in 5 seconds.',
  ] },
  { date: 'December 31', title: '18 machine-mind skins', lines: [
    'Three new skins for every operator, all Super Intelligent: living light, liquid chrome, cracks that glow, stars in the cloth and code that writes itself. Every knife look is Super Intelligent now too.',
  ] },
  { date: 'December 31', title: 'Knife in hand, and inspect', lines: [
    'Take your knife out and fight with it: B, or hold Y. Look over any weapon with I or D-pad down.',
  ] },
  { date: 'December 31', title: 'Parties', lines: [
    'Invite friends by their name from the Play tab. Your party goes into matches together, on the same team.',
  ] },
  { date: 'December 31', title: 'Ultra-Light graphics', lines: [
    'A new lightest setting, made for Xbox and picked there automatically. Xbox players can still choose any setting.',
  ] },
  { date: 'December 30', title: 'New map: Operation 55', lines: [
    'Fab 55, a chip plant on the coast, at night. An army raided it five years ago and carried off its machines. Fight through the bunkers, both fabs, the pad and the tank yard.',
  ] },
  { date: 'December 30', title: 'Two new GEAR', lines: [
    'Mag Plate: crack your knuckles and swipe forward. A square of magnetic floor lights up for 20 seconds, and enemies who step on it can barely walk.',
    'Pulse Glasses: four pulses in 7 seconds, and every enemy within 40 meters shows through the walls after each one.',
  ] },
  { date: 'December 30', title: 'Kill Switch and a new Singularity', lines: [
    'Kill Switch, at 20 kills: two blasts, 10 seconds apart, take out every enemy on the map. Singularity is now everyone\u2019s at 30 kills, and the machine takes over every screen before you win.',
    'Killstreaks now go with every loadout, three at three different kill counts. Free-for-all runs to 45.',
  ] },
  { date: 'December 29', title: 'Daily challenges and streaks', lines: [
    'Three new challenges every day pay Crypto Tokens, and every match counts toward them.',
    'Open GEAR each day in a row for a bigger login bonus, with extra on every 7th day.',
  ] },
  { date: 'December 29', title: 'Pre-game lobby', lines: [
    'Public matches open with a short countdown. One map comes up, and if more than half the lobby votes to skip it, another takes its place.',
    'Everyone\u2019s rank shows next to their name while you wait.',
  ] },
  { date: 'December 29', title: 'GEAR Cases', lines: [
    'Everyone starts with 2,500 Crypto Tokens, and every match earns more. Spend them on the Cases tab to crack open a GEAR Case and watch the reel stop.',
    '30 operator skins, 30 camos for every gun, 12 name colors, and rare finds: six melee weapons and a menu background for every map. From Scripted all the way up to Super Intelligent.',
  ] },
  { date: 'December 28', title: 'A new look in motion', lines: [
    'Screens slide in, guns swing into view, and what you choose lights up.',
    'In a match, your display boots up as you spawn, warns you when you are hurt or low on ammo, and lights up for kills.',
  ] },
  { date: 'December 28', title: 'Teflon Knees, rebuilt', lines: [
    'Look at cover and your suit marks the spot. Slide, and you roll straight into it with your gun up.',
  ] },
  { date: 'December 28', title: 'Every mode in public matches', lines: [
    'Press Public match and pick Any mode, Team Deathmatch, Free-for-all, Lockout or Gun Ladder.',
  ] },
  { date: 'December 27', title: 'New map: Last Call', lines: [
    'Harlow, the last normal town. Fight across a sunny station yard between The Rusty Tap and Bella Pizza, through the rail cars, or from the billboard up the ladder.',
  ] },
  { date: 'December 27', title: 'New mode: Gun Ladder', lines: [
    'Every kill gives you the next gun. Eighteen steps, and the last one is a knife.',
  ] },
  { date: 'December 27', title: 'New mode: Lockout', lines: [
    'One life a round. Attackers encrypt a server, defenders stop them or decrypt it in time.',
  ] },
  { date: 'December 27', title: 'Stronger guns, smoother movement', lines: [
    'Most guns need fewer hits, and every hit looks and sounds like one.',
  ] },
  { date: 'December 27', title: 'New map: Junction', lines: [
    'Wildfire has closed in on a quiet street, and a driverless train has stopped itself at the end of it. Run through it, or fight around it.',
  ] },
  { date: 'December 26', title: 'Seven new guns', lines: [
    'Swat 22, Pollo 9, BRN, Harrow 12, Series Burner, RSW PILA and Ricola.',
  ] },
  { date: 'December 26', title: 'Fifteen new camos', lines: [
    'Every gun rebuilt, with camos to earn on each one.',
  ] },
  { date: 'December 26', title: 'Four new guns', lines: [
    'Famas, AN-94, Intermission and Sub-STG, which you can carry one in each hand.',
  ] },
  { date: 'December 25', title: 'Public matches and new GEAR', lines: [
    'Play against people you have never met.',
    'Riot Sleeve, Body Double, Chameleon Hood, Hard Foam and Third Arm.',
  ] },
  { date: 'December 24', title: 'Eight maps rebuilt, and killstreaks', lines: [
    'Every map is bigger and more detailed.',
    'Seventeen killstreaks. Pick three for each loadout.',
  ] },
  { date: 'December 23', title: 'Play with friends', lines: [
    'Host a match and send your friends the four-letter code.',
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
