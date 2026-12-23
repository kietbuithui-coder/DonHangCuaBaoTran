// A player that only does what a player can: walks to things and uses them. It is kept fed and
// left alone, because this checks that the game can be finished, not that it is fair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { roomOf, floorPlan, actionsOf, inCell, depthOf, GRATE_DEPTH } from '../src/systems/floorgen.js';
import { lockState, pinOrder } from '../src/systems/schemes.js';
import { smoking } from '../src/systems/warden.js';
import { endingsAt } from '../src/systems/story.js';
import { addItem } from '../src/systems/inventory.js';
import { ENDING_IDS, TRUTH_NEEDS } from '../src/data/story.js';
import { FACTION_IDS } from '../src/data/factions.js';

function player(seed, floor, size = 100) {
  const game = new Game(createRun({ seed, floor, size }));
  const s = game.state;
  const where = () => `seed ${seed} floor ${s.floor}/${s.size} ${s.room} day ${s.clock.day}`;

  const care = () => {
    s.unseen = 0;
    while (!smoking(s) || !smoking({ ...s, time: s.time + 1 })) s.time += 0.5; // move only while the guard looks away
    Object.assign(s.body, { health: 100, hunger: 90, thirst: 90, stamina: 100, awake: 0 });
    for (const id of FACTION_IDS) s.factions[id].rep = 60;
    s.clock.hour = 14;
  };
  const settle = (limit = 90) => {
    for (let t = 0; t < limit; t += 0.1) {
      care();
      game.update(0.1);
      if (!game.pending && !game.path.length && !s.action) return;
    }
    assert.fail(`never finished: ${where()}`);
  };
  const use = (id, action) => {
    care();
    assert.ok(actionsOf(s, id).includes(action), `${action} not offered on ${id}: ${where()}`);
    game.interact(id, action);
    settle();
  };
  const find = (room, test) => Object.entries(floorPlan(s.seed, s.floor, s.size)[room].objects).find(([, o]) => test(o));

  // Rooms between here and there, ignoring locks.
  const route = (to) => {
    if (s.room === to) return [];
    const plan = floorPlan(s.seed, s.floor, s.size);
    const queue = [[s.room, []]];
    const seen = new Set([s.room]);
    while (queue.length) {
      const [at, path] = queue.shift();
      const doors = at === 'cell' ? [{ to: 'corridor' }] : Object.values(plan[at].objects).filter((o) => o.kind === 'door');
      for (const door of doors) {
        if (seen.has(door.to) || (door.to === 'cell' && to !== 'cell')) continue;
        if (door.to === to) return [...path, door.to];
        seen.add(door.to);
        queue.push([door.to, [...path, door.to]]);
      }
    }
    assert.fail(`no way to ${to}: ${where()}`);
  };

  const search = (kind) => {
    const plan = floorPlan(s.seed, s.floor, s.size);
    const room = Object.keys(plan).find((r) => Object.values(plan[r].objects).some((o) => o.holds === kind));
    goTo(room);
    const [id] = find(room, (o) => o.holds === kind);
    use(id, 'search');
    assert.ok(s.keys[`${s.floor}:${kind}`], `no ${kind} found: ${where()}`);
  };

  const solve = (id) => {
    use(id, 'unlock');
    const puzzle = game.puzzleFor(id);
    assert.ok(puzzle, `no puzzle: ${where()}`);
    if (puzzle.kind === 'lights') {
      // The state of the board is what counts: find presses that light it from where it stands.
      const presses = [...Array(512).keys()].map((m) => [...Array(9).keys()].filter((i) => m & (1 << i)))
        .filter((set) => set.length <= puzzle.limit)
        .find((set) => set.reduce((lights, i) => lights.map((on, j) => (Math.abs((j % 3) - (i % 3)) + Math.abs(Math.floor(j / 3) - Math.floor(i / 3)) <= 1 ? !on : on)), puzzle.lights).every(Boolean));
      for (const cell of presses) game.pressLight(id, cell);
    } else game.answerPuzzle(id, puzzle.answer);
    assert.ok(s.opened[`${s.floor}:${s.room}:${id}`], `${puzzle.kind} lock stayed shut: ${where()}`);
  };

  const openDoor = (id) => {
    const [action] = actionsOf(s, id);
    if (action === 'unlock') solve(id);
    else if (action === 'pry') {
      if (!s.inventory.some((i) => i?.id === 'pipe')) assert.ok(addItem(s.inventory, 'pipe'));
      use(id, 'pry');
    } else if (action === 'swipe') {
      const back = s.room;
      if (!s.keys[`${s.floor}:card`]) search('card');
      goTo(back);
      use(id, 'swipe');
    } else if (action === 'check') {
      const back = s.room;
      if (!s.keys[`${s.floor}:fuse`] && !s.fuses[s.floor]) search('fuse');
      goTo('generator');
      use(find('generator', (o) => o.kind === 'breaker')[0], 'power');
      assert.ok(s.power[s.floor], `no power: ${where()}`);
      goTo(back);
    }
  };

  function goTo(room) {
    for (let hops = 0; s.room !== room; hops++) {
      assert.ok(hops < 40, `going in circles: ${where()}`);
      if (inCell(s)) {
        care();
        if (actionsOf(s, 'door').includes('picklock')) pick('door');
        use('door', 'leave');
        continue;
      }
      const next = route(room)[0];
      const [id] = next === 'cell' ? find(s.room, (o) => o.cellDoor) : find(s.room, (o) => o.to === next);
      if (actionsOf(s, id)[0] !== 'enter') openDoor(id);
      if (s.room !== next && actionsOf(s, id)[0] === 'enter') use(id, 'enter');
    }
  }

  function pick(id) {
    if (!s.inventory.some((i) => i?.id === 'pick' || i?.id === 'masterpick')) assert.ok(addItem(s.inventory, 'pick', null, 30), `no room for a pick: ${where()}`);
    care();
    for (const pin of [...pinOrder(s, id)].slice(lockState(s, id).set.length)) {
      // Walk up to the lock first, as the screen that opens for it does.
      Object.assign(s.player, roomOf(s).objects[id].stand);
      care();
      assert.ok(game.pushPin(id, pin), `pin refused: ${where()}`);
    }
  }

  const climb = (kind) => {
    goTo('technical');
    const [id] = find('technical', (o) => o.kind === kind);
    if (actionsOf(s, id).includes('picklock')) {
      assert.ok(depthOf(s.floor, s.size) > GRATE_DEPTH);
      pick(id);
    }
    const from = s.floor;
    use(id, kind === 'ladder' ? 'climbUp' : 'climbDown');
    assert.equal(s.floor, from + (kind === 'ladder' ? -1 : 1), `did not climb: ${where()}`);
    s.inventory.forEach((it, i) => it && it.id !== 'rope' && it.id !== 'bottle' && (s.inventory[i] = null)); // travel light
  };

  return { game, s, goTo, climb, use, find, pick, care, settle, where };
}

test('the way up is open from deep floors to the top, in every size of prison', () => {
  for (const [seed, size, floor] of [['up1', 100, 99], ['up2', 100, 74], ['up3', 75, 75], ['up4', 50, 50], ['up5', 30, 30]]) {
    const p = player(seed, floor, size);
    while (p.s.floor > 1) p.climb('ladder');
    p.goTo('technical');
    p.use(p.find('technical', (o) => o.kind === 'ladder')[0], 'exit');
    assert.ok(p.game.chooseEnding('top', 'alone'), p.where());
  }
});

test('the way down reaches the bottom', () => {
  for (const [seed, floor] of [['dn1', 40], ['dn2', 80]]) {
    const p = player(seed, floor);
    while (p.s.floor < 100) p.climb('hatch');
    p.goTo('technical');
    p.use(p.find('technical', (o) => o.kind === 'hatch')[0], 'delve');
    assert.ok(p.game.chooseEnding('bottom', 'swallowed'), p.where());
  }
});

test('every room on a floor can be reached through its own locks, cards and power', () => {
  for (let n = 0; n < 24; n++) {
    const p = player(`rooms${n}`, [5, 45, 95][n % 3]);
    p.goTo('corridor');
    for (const room of Object.keys(floorPlan(p.s.seed, p.s.floor, p.s.size))) p.goTo(room);
    p.goTo('cell');
  }
});

test('every ending can be chosen', () => {
  const got = new Set();
  const end = (p, where, id) => {
    assert.ok(endingsAt(p.s, where).find((e) => e.id === id)?.open, `${id} closed: ${p.where()}`);
    assert.ok(p.game.chooseEnding(where, id), `${id}: ${p.where()}`);
    got.add(id);
  };
  const atTop = () => {
    const p = player('end-top', 2);
    p.climb('ladder');
    p.goTo('technical');
    p.use(p.find('technical', (o) => o.kind === 'ladder')[0], 'exit');
    return p;
  };
  const atBottom = () => {
    const p = player('end-bottom', 99);
    p.climb('hatch');
    p.goTo('technical');
    p.use(p.find('technical', (o) => o.kind === 'hatch')[0], 'delve');
    return p;
  };
  let p = atTop();
  end(p, 'top', 'alone');
  p = atTop();
  p.s.kills = 9;
  end(p, 'top', 'beast');
  p = atTop();
  p.s.notes = [...Array(TRUTH_NEEDS).keys()];
  end(p, 'top', 'truth');
  p = atTop();
  Object.assign(p.s.mate, { pact: true, trust: 60, state: 'idle' });
  p.s.mate.body.health = 80;
  end(p, 'top', 'together');
  p = atBottom();
  end(p, 'bottom', 'swallowed');
  p = atBottom();
  end(p, 'bottom', 'faithful');
  p = atBottom();
  p.s.notes = [...Array(TRUTH_NEEDS).keys()];
  end(p, 'bottom', 'shutdown');

  // The chain: three cuts on three days, with the cage away, then up or out.
  for (const id of ['chain', 'exodus', 'keeper']) {
    p = player(`end-${id}`, 30);
    const { s, game } = p;
    assert.ok(addItem(s.inventory, 'saw'));
    for (let cut = 0; cut < 3; cut++) {
      s.clock.day += 1;
      // Today's cage comes and goes first; nobody saws a chain with the cage on it.
      p.care();
      game.update(0.1);
      for (let t = 0; s.lift.phase !== 'away'; t += 1) {
        assert.ok(t < 300, `the cage never left: ${p.where()}`);
        p.care();
        game.update(1);
      }
      p.care();
      p.use('chain', 'saw');
    }
    assert.ok(s.chain.broken, `chain held: ${p.where()}`);
    if (id !== 'keeper') assert.ok(addItem(s.inventory, 'rope'));
    else s.clock.day += 7;
    p.care();
    p.use('chain', 'shaft');
    end(p, 'shaft', id);
    assert.equal(game.state.ended.id ?? game.state.ended, id);
  }
  assert.deepEqual([...got].sort(), [...ENDING_IDS].sort());
});

test('being worn out is told apart from being out of breath', () => {
  const { game, s } = player('worn', 50);
  const said = [];
  game.on((type, data) => said.push(data));
  s.body.stamina = 10;
  game.spend(70);
  s.body.awake = 40;
  game.spend(70);
  assert.deepEqual(said, ['tired', 'exhausted']);
});
