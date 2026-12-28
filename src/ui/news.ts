// "What's New?" and "Report a bug". Only what is exciting or important goes at the top of NEWS, in one or two short lines a player would use. Small fixes stay out.
import { h } from './dom';

export const NEWS: { date: string; title: string; lines: string[] }[] = [
  { date: 'December 28', title: 'A new look in motion', lines: [
    'Screens slide in, guns swing into view, and what you choose lights up.',
    'In a match, your display boots up as you spawn, warns you when you are hurt or low on ammo, and lights up for kills.',
  ] },
  { date: 'December 28', title: 'Teflon Knees, rebuilt', lines: [
    'Look at cover and your suit marks the spot. Slide, and you roll straight into it with your gun up.',
  ] },
  { date: 'December 28', title: 'Every mode in public matches', lines: [
    'Press Public match and pick Any mode, Team Deathmatch, Free-for-all, Lockout or Gun Ladder.',
    'When the host leaves, the match carries on where it was.',
  ] },
  { date: 'December 28', title: 'Clearer Augments', lines: [
    'Plainer names, so you know what each one does.',
    'New: Resupply. Every second kill gives you back a piece of equipment.',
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
    'You start, stop, slide and climb the moment you ask.',
  ] },
  { date: 'December 27', title: 'New map: Junction', lines: [
    'A driverless train has stopped itself at the end of a quiet street. Run through it, or fight around it.',
  ] },
  { date: 'December 26', title: 'Seven new guns', lines: [
    'Swat 22, Pollo 9, BRN, Harrow 12, Series Burner, RSW PILA and Ricola.',
    'New equipment: Smoke. New GEAR: Winch Glove, a hook that hauls you in.',
  ] },
  { date: 'December 26', title: 'Fifteen new camos', lines: [
    'Every gun rebuilt, with camos to earn on each one.',
  ] },
  { date: 'December 26', title: 'Four new guns', lines: [
    'Famas, AN-94, Intermission and Sub-STG, which you can carry one in each hand.',
    'Attachments are earned with kills now.',
  ] },
  { date: 'December 25', title: 'Public matches and new GEAR', lines: [
    'Play against people you have never met.',
    'Riot Sleeve, Body Double, Chameleon Hood, Ground Ear, Hard Foam and Third Arm.',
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
