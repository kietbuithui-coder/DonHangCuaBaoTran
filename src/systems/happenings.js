// Things that turn up in a cell. Nothing is explained: you see it, and go to it or do not. No DOM here.
import { createRng } from '../core/rng.js';
import { isFood } from '../data/items.js';
import { inCell, floorPlan } from './floorgen.js';
import { staminaCap } from './survival.js';
import { addItem, removeAt } from './inventory.js';
import { giveOrDrop } from './chain.js';

export const HAPPENINGS = ['parcel', 'bag', 'rats', 'leak', 'hand', 'smoke', 'string', 'knock', 'light'];
// The loose brick of whoever had this cell before: three times, each with more behind it.
export const BRICK = [['wire'], ['wire', 'wire'], ['masterpick', 'can']];
export const HAPPENING_SECONDS = 75; // then it is gone
const CHANCE = 0.55;

export const happening = (s, id) => s.happening?.id === id;

// At most one a day, at an hour you cannot count on.
export function tickHappenings(game, seconds) {
  const s = game.state;
  if (s.happening) {
    if ((s.happening.left -= seconds) <= 0) {
      // Left to drift, the smoke ends up in your chest.
      if (s.happening.id === 'smoke' && inCell(s)) hurt(game, 4, 8);
      s.happening = null;
    }
    return;
  }
  const { day, hour } = s.clock;
  if (!inCell(s) || day < 2 || s.happeningDay >= day || s.sleeping || s.fight || s.inspection) return;
  const rng = createRng(s.seed, 'strange', s.floor, day);
  if (hour < 8 + rng() * 12) return;
  s.happeningDay = day;
  if (!rng.chance(CHANCE)) return;
  const brick = s.thread < BRICK.length && day - s.threadDay >= 2 && rng.chance(0.4);
  begin(game, brick ? 'brick' : rng.pick(HAPPENINGS));
}

export function begin(game, id) {
  game.state.happening = { id, left: HAPPENING_SECONDS };
  game.emit('happening', id);
}

const find = (s, test) => s.inventory.findIndex((i) => i && test(i.id));
const roll = (game, key) => createRng(game.state.seed, key, game.state.floor, game.state.clock.day)();

const over = (game, got = []) => {
  const s = game.state;
  for (const id of got) giveOrDrop(s, id);
  s.happening = null;
  if (got.length) game.emit('found', got);
};

function hurt(game, amount, sick = 0) {
  const s = game.state;
  s.body.health = Math.max(1, s.body.health - amount);
  s.body.lastHarm = 'sick';
  if (sick) s.body.sick = Math.min(36, s.body.sick + sick);
  game.emit('slam', 'you');
}

// Each of these starts an action, so it shows on the character and can be interrupted.
export const HANDLE = {
  // A rag in the crack, or breathe it.
  plug(game) {
    const s = game.state;
    const at = () => find(s, (id) => id === 'cloth');
    if (at() < 0) return game.emit('message', 'noCloth');
    game.startAction('pry', 1.5, () => {
      if (!happening(s, 'smoke') || at() < 0) return;
      removeAt(s.inventory, at());
      over(game);
    });
  },
  // Send food up on the string. Whoever pulls it remembers, two days on.
  tie(game) {
    const s = game.state;
    const at = () => s.inventory.findIndex((i) => i && isFood(i.id) && i.id !== 'laced' && i.fresh !== 0);
    if (at() < 0) return game.emit('message', 'nothingToGive');
    game.startAction('grab', 1.2, () => {
      if (!happening(s, 'string') || at() < 0) return;
      const unit = removeAt(s.inventory, at());
      game.emit('gave', unit.id);
      s.owed.push({ day: s.clock.day + 2, items: ['medicine', 'ration', 'cloth'] });
      over(game);
    });
  },
  // Answer, and the next chalk mark is meant for you.
  knockBack(game) {
    game.startAction('grab', 1, () => {
      const s = game.state;
      if (!happening(s, 'knock')) return;
      const rooms = floorPlan(s.seed, s.floor, s.size);
      const open = ['common', 'storage', 'washroom', 'medical', 'workshop'].filter((id) => rooms[id]);
      s.trail = { floor: s.floor, room: createRng(s.seed, 'knock', s.floor, s.clock.day).pick(open) };
      game.emit('trail');
      over(game);
    });
  },
  // Sit in it while it lasts.
  bask(game) {
    game.startAction('search', 3, () => {
      const s = game.state;
      if (!happening(s, 'light')) return;
      s.body.health = Math.min(100, s.body.health + 8);
      s.body.stamina = staminaCap(s.body);
      over(game);
    });
  },
  takeBrick(game) {
    const s = game.state;
    if (!game.spend(15)) return;
    game.startAction('pry', 2, () => {
      if (!happening(s, 'brick') || !BRICK[s.thread]) return;
      const got = BRICK[s.thread];
      s.thread += 1;
      s.threadDay = s.clock.day;
      over(game, got);
    });
  },
  openParcel(game) {
    game.startAction('search', 1.5, () => {
      if (!happening(game.state, 'parcel')) return;
      const r = roll(game, 'parcel');
      if (r < 0.3) return over(game, ['bread']);
      if (r < 0.5) return over(game, ['medicine']);
      if (r < 0.75) return over(game, ['cloth']);
      hurt(game, 8, 8); // something in it that should not be touched
      over(game);
    });
  },
  swap(game) {
    const s = game.state;
    const at = () => find(s, (id) => id === 'wire' || id === 'cloth');
    if (at() < 0) return game.emit('message', 'bagWants');
    game.startAction('grab', 1.2, () => {
      if (!happening(s, 'bag') || at() < 0) return;
      removeAt(s.inventory, at());
      over(game, [roll(game, 'bag') < 0.75 ? 'jerky' : 'tin']);
    });
  },
  catch(game) {
    if (!game.spend(20)) return;
    game.startAction('search', 1.3, () => {
      if (!happening(game.state, 'rats')) return;
      if (roll(game, 'rats') < 0.6) return over(game, ['ratMeat']);
      hurt(game, 6, 5);
      over(game);
    });
  },
  collect(game) {
    const s = game.state;
    const at = () => find(s, (id) => id === 'bottle');
    if (at() < 0) return game.emit('message', 'noBottle');
    game.startAction('fill', 2.2, () => {
      if (!happening(s, 'leak') || at() < 0) return;
      removeAt(s.inventory, at());
      over(game, [roll(game, 'leak') < 0.7 ? 'water' : 'dirtyWater']);
    });
  },
  offer(game) {
    const s = game.state;
    const at = () => s.inventory.findIndex((i) => i && isFood(i.id) && i.id !== 'laced' && i.fresh !== 0);
    if (at() < 0) return game.emit('message', 'nothingToGive');
    game.startAction('grab', 1, () => {
      if (!happening(s, 'hand') || at() < 0) return;
      const unit = removeAt(s.inventory, at());
      game.emit('gave', unit.id);
      s.happening = null;
      if (addItem(s.inventory, 'pick')) game.emit('found', ['pick']);
      else giveOrDrop(s, 'pick');
    });
  },
};
