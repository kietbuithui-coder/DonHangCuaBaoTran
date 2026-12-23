// The old man. His story is told only by where you find him and what state he is in. No DOM here.
import { createRng } from '../core/rng.js';
import { isFood } from '../data/items.js';
import { allowedArea, floorPlan } from './floorgen.js';
import { removeAt } from './inventory.js';
import { giveOrDrop } from './chain.js';
import { FRAGMENTS } from '../data/story.js';

export const ELDER_FIRST = 3;
export const ELDER_GAP = 2; // days between meetings
export const ELDER_PATIENCE = 4; // days a beaten man lasts without help

export const createElder = () => ({ stage: 'tally', next: ELDER_FIRST, since: 0 });

// Where he is today: the same all day, null when he is not about.
export function elderToday(s) {
  const e = s.elder;
  if (!e || e.stage === 'over' || s.clock.day < e.next) return null;
  const rooms = floorPlan(s.seed, s.floor, s.size);
  const at = createRng(s.seed, 'elder', s.floor, s.clock.day).pick(['corridor', allowedArea(s)]);
  return { stage: e.stage, room: rooms[at] ? at : 'corridor' };
}

const move = (s, stage) => {
  s.elder = { stage, next: s.clock.day + ELDER_GAP, since: s.clock.day + ELDER_GAP };
};

// Left beaten too long, there is only what he left behind.
export function elderNewDay(s) {
  const e = s.elder;
  if (e.stage === 'hurt' && s.clock.day > e.since + ELDER_PATIENCE) s.elder = { ...e, stage: 'gone', next: s.clock.day, lost: true };
}

// Each thing he has to show is one of the scraps of the story you have not read.
function learn(s) {
  const next = [...Array(FRAGMENTS).keys()].find((i) => !s.notes.includes(i));
  if (next !== undefined) s.notes.push(next);
}

export const ELDER_ACTIONS = { tally: ['shareFood'], hurt: ['tend'], show: ['accept_rope'], gone: ['keepsake'] };

const STEPS = {
  shareFood: ['tally', (game) => {
    const s = game.state;
    const at = s.inventory.findIndex((i) => i && isFood(i.id) && i.id !== 'laced' && i.fresh !== 0);
    if (at < 0) return game.emit('message', 'nothingToGive');
    game.emit('gave', removeAt(s.inventory, at).id);
    learn(s);
    move(s, 'hurt');
    game.emit('elder', 'fed');
  }],
  tend: ['hurt', (game) => {
    const s = game.state;
    const at = s.inventory.findIndex((i) => i && (i.id === 'medicine' || i.id === 'cloth'));
    if (at < 0) return game.emit('message', 'noCloth');
    game.emit('gave', removeAt(s.inventory, at).id);
    move(s, 'show');
    game.emit('elder', 'tended');
  }],
  accept_rope: ['show', (game) => {
    const s = game.state;
    learn(s);
    giveOrDrop(s, 'rope');
    game.emit('found', ['rope']);
    move(s, 'gone');
    game.emit('elder', 'rope');
  }],
  keepsake: ['gone', (game) => {
    const s = game.state;
    learn(s);
    const got = s.elder.lost ? ['cloth'] : ['medicine', 'jerky'];
    for (const id of got) giveOrDrop(s, id);
    game.emit('found', got);
    s.elder = { stage: 'over', next: 0, since: 0 };
  }],
};

export const ELDER_HANDLE = Object.fromEntries(Object.entries(STEPS).map(([action, [stage, fn]]) => [action, (game) => {
  game.startAction('grab', 1.2, () => {
    const today = elderToday(game.state);
    if (today?.stage === stage && today.room === game.state.room) fn(game);
  });
}]));
