// Which scraps you have read and which endings are open to you. Headless.
import { FRAGMENTS, TRUTH_NEEDS, BEAST_KILLS } from '../data/story.js';
import { CLIMB_STAMINA, WAIT_DAYS } from './chain.js';
import { alive } from './cellmate.js';
import { standing } from './factions.js';

// The same note always says the same thing; a new one tells the next part.
export function readNote(s, key) {
  if (s.noteSpots[key] === undefined) {
    const next = [...Array(FRAGMENTS).keys()].find((i) => !s.notes.includes(i));
    const index = next ?? Object.keys(s.noteSpots).length % FRAGMENTS;
    s.noteSpots[key] = index;
    if (next !== undefined) s.notes.push(next);
  }
  return s.noteSpots[key];
}

export function endingsAt(s, where) {
  const knows = s.notes.length >= TRUTH_NEEDS;
  if (where === 'shaft') {
    const rope = s.inventory.some((i) => i?.id === 'rope');
    const friends = Object.keys(s.factions).filter((id) => standing(s, id) === 'friendly').length;
    return [
      { id: 'chain', open: rope && s.body.stamina >= CLIMB_STAMINA },
      { id: 'exodus', open: rope && friends >= 2 },
      { id: 'keeper', open: !!s.chain.broken && s.clock.day >= s.chain.broken + WAIT_DAYS },
    ];
  }
  if (where === 'top') {
    // Someone only climbs the whole way with you if they trust your promise.
    const together = alive(s.mate) && !!s.mate.pact && s.mate.trust >= 20;
    return [
      { id: 'truth', open: knows },
      { id: 'together', open: together },
      { id: s.kills >= BEAST_KILLS ? 'beast' : 'alone', open: true },
    ];
  }
  return [
    { id: 'shutdown', open: knows },
    { id: 'faithful', open: standing(s, 'cult') === 'friendly' },
    { id: 'swallowed', open: true },
  ];
}
