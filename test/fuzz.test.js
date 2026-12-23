// A monkey plays: random clicks across whole runs, checking that nothing throws or goes out of bounds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { actionsOf, roomOf, inCell } from '../src/systems/floorgen.js';
import { socialActions } from '../src/systems/social.js';
import { peopleHere, personActions } from '../src/systems/factions.js';
import { encounterChoices, inspectionChoices } from '../src/systems/schemes.js';
import { totalWeight, addItem } from '../src/systems/inventory.js';
import { INVENTORY } from '../src/data/config.js';
import { createRng } from '../src/core/rng.js';
import { createSaveStore } from '../src/core/save.js';

function monkey(seed, floor, steps) {
  const rng = createRng('monkey', seed);
  let game = new Game(createRun({ seed, floor, endless: seed.endsWith('e') }));
  let s = game.state;
  const disk = new Map();
  const store = createSaveStore({ getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, v), removeItem: (k) => disk.delete(k) });
  const slot = () => (rng() < 0.5 ? null : rng.int(0, INVENTORY.slots - 1));
  const rooms = new Set();
  const floors = new Set();
  let lives = 0;
  for (let step = 0; step < steps; step++) {
    // Keep them fed, so the run lasts long enough to reach the odd corners.
    Object.assign(s.body, { health: 100, hunger: 80, thirst: 80 });
    if (step % 200 === 0) for (const id of ['saw', 'wedge', 'rope', 'laced', 'stew', 'cloth', 'tin', 'wire']) addItem(s.inventory, id);
    if (s.dead || s.ended) break;
    if (s.inspection && inCell(s) && rng() < 0.2) game.resolveInspection(rng.pick(inspectionChoices(s)));
    else if (s.encounter && rng() < 0.5) {
      const open = encounterChoices(s).filter((c) => c.open);
      if (open.length) game.resolveEncounter(rng.pick(open).id);
      else s.encounter = null;
    } else {
      const roll = rng();
      const person = peopleHere(s)[0];
      const things = Object.keys(roomOf(s).objects).filter((id) => actionsOf(s, id).length);
      if (roll < 0.45 && things.length) {
        const id = rng.pick(things);
        game.interact(id, rng.pick(actionsOf(s, id)));
      } else if (roll < 0.55 && person && personActions(s, person).length) game.deal(person.id, rng.pick(personActions(s, person)), slot());
      else if (roll < 0.62 && socialActions(s).length) game.social(rng.pick(socialActions(s)), slot());
      else if (roll < 0.66) game.useSlot(rng.int(0, INVENTORY.slots - 1));
      else if (roll < 0.68) game.dropSlot(rng.int(0, INVENTORY.slots - 1));
      else if (roll < 0.72) game.pickUp(0);
      else if (roll < 0.76 && inCell(s) && s.lift.phase === 'docked') game.takeFromLift(rng.int(0, s.lift.cargo.length - 1));
      else if (roll < 0.8) game.craft(rng.pick(['pick', 'trap', 'panel', 'club', 'saw', 'wedge', 'rope', 'stew', 'laced', 'water']));
      else if (roll < 0.84 && s.fight) game.fightMove(rng.pick(['light', 'heavy', 'shove', 'dodge']), { dx: rng() - 0.5, dy: rng() - 0.5 });
      else if (roll < 0.86 && s.sleeping) game.wake();
      // Forced moves reach places a monkey would never unlock.
      else if (roll < 0.88 && !s.fight && !s.action && !s.sleeping) {
        const out = Object.values(roomOf(s).objects).filter((o) => o.kind === 'door' && o.to);
        s.clock.hour = 14;
        if (out.length) game.goRoom(rng.pick(out).to);
        else if (inCell(s)) game.goRoom('corridor');
      } else if (roll < 0.93 && !s.fight && !s.action && !s.sleeping && s.room === 'technical') {
        game.changeFloor(Math.max(1, Math.min(s.size, s.floor + (rng() < 0.5 ? 1 : -1))));
      }
    }
    // Close the tab and come back, in the middle of whatever is going on.
    if (step % 97 === 96) {
      store.saveRun(s);
      game = new Game(store.loadRun());
      s = game.state;
    }
    for (let i = rng.int(1, 12); i > 0; i--) game.update(rng() < 0.02 ? 5 : 0.1, { dx: 0, dy: 0, run: false });
    rooms.add(s.room);
    floors.add(s.floor);
    lives = step;
    const where = `${seed} step ${step} in ${s.room}`;
    for (const v of [s.player.x, s.player.y, s.body.stamina, s.clock.hour]) assert.ok(Number.isFinite(v), where);
    assert.ok(totalWeight(s.inventory) <= INVENTORY.maxWeight + 1e-6, `${where}: bag too heavy`);
    for (const it of s.inventory) assert.ok(!it || it.qty > 0, `${where}: empty stack`);
    JSON.stringify(s);
    if (s.fight?.npc) assert.ok(s.people[s.floor].list.some((p) => p.id === s.fight.npc), `${where}: fighting nobody`);
  }
  return { rooms: rooms.size, floors: floors.size, lives };
}

test('random play across many runs never crashes or breaks the state', () => {
  const rooms = [];
  for (const [seed, floor] of [['a', 5], ['b', 30], ['c', 55], ['d', 70], ['e', 90], ['f', 99], ['g', 1], ['he', 40]]) rooms.push(monkey(seed, floor, 1500).rooms);
  assert.ok(Math.max(...rooms) > 8, `only reached ${rooms}`);
});
