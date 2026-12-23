import { smoking } from '../src/systems/warden.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { peopleOn, peopleHere, personActions } from '../src/systems/factions.js';
import { maybeBrawl, thieves, BRAWL_SECONDS } from '../src/systems/society.js';
import { rankOf, deed, dole, RIVAL } from '../src/systems/membership.js';
import { createSaveStore } from '../src/core/save.js';
import { FACTION_LINES } from '../src/data/dialogue.js';
import { STRINGS } from '../src/data/strings.js';

const DT = 1 / 60;
const run = (game, seconds) => {
  for (let t = 0; t < seconds; t += DT) {
    // These are about the prisoners; the guard is kept looking the other way.
    while (!smoking(game.state) || !smoking({ ...game.state, time: game.state.time + 1 })) game.state.time += 0.5;
    game.update(DT);
  }
};

function scene(seed = 'soc') {
  const game = new Game(createRun({ seed, floor: 30 }));
  const s = game.state;
  s.clock.day = 3;
  s.clock.hour = 14;
  s.turf[30] = 'council';
  const host = peopleOn(s).find((p) => p.role === 'trader');
  s.room = host.room;
  Object.assign(s.player, { x: host.x - 85, y: host.y });
  const events = [];
  game.on((type, data) => events.push({ type, data }));
  return { game, s, host, events };
}

test('left alone, a brawl ends with one side down and its pockets on the floor', () => {
  const { game, s, host } = scene();
  assert.ok(maybeBrawl(game, 1));
  const raider = peopleHere(s).find((p) => p.role === 'raider');
  assert.equal(raider.faction, RIVAL.council);
  assert.deepEqual(personActions(s, host), ['back']);
  assert.ok(!maybeBrawl(game, 1), 'once a day per room');
  run(game, BRAWL_SECONDS + 0.5);
  assert.ok([host, raider].some((p) => p.state === 'yield' || p.state === 'dead'));
  assert.ok(!host.brawl && !raider.brawl);
  assert.ok(s.ground[`30:${s.room}`].length);
});

test('backing a side makes it your fight, and winning it counts for your faction', () => {
  const { game, s, host } = scene();
  s.member = 'council';
  maybeBrawl(game, 1);
  const raider = peopleHere(s).find((p) => p.role === 'raider');
  game.deal(host.id, 'back');
  run(game, 0.2);
  assert.equal(s.fight?.npc, raider.id);
  raider.body.health = 1;
  s.body.health = 100;
  raider.state = 'yield';
  raider.yieldFor = 20;
  s.fight = null;
  run(game, 0.2);
  assert.equal(s.deeds, 1);
});

test('deeds raise your rank and the rations with it', () => {
  const { game, s, host, events } = scene();
  s.member = 'council';
  assert.equal(rankOf(s), 0);
  for (let i = 0; i < 2; i++) deed(game, 'council');
  assert.equal(rankOf(s), 1);
  deed(game, 'cult');
  assert.equal(s.deeds, 2);
  assert.ok(events.some((e) => e.data === 'promoted'));
  dole(game, host);
  assert.deepEqual(events.find((e) => e.type === 'found').data, ['bread', 'water', 'biscuit']);
});

test('thieves take from an unwatched chest; a trap or a loyal cellmate stops them', () => {
  const { game, s, host } = scene();
  s.chest[0] = { id: 'can', qty: 3, fresh: 1 };
  s.mate.trust = 80;
  thieves(game, 1);
  assert.equal(s.chest[0].qty, 3);
  s.mate.trust = 0;
  host.pocket = [];
  thieves(game, 1);
  assert.equal(s.chest[0].qty, 2);
  assert.deepEqual(host.pocket.map((i) => i.id), ['can']);
  assert.equal(s.raid.caught, false);
  s.chest[1] = { id: 'trap', qty: 1, fresh: null };
  thieves(game, 1);
  assert.equal(s.chest[0].qty, 2);
  assert.equal(s.chest[1], null);
  assert.equal(s.raid.caught, true);
});

test('the new words exist in both languages and a brawl survives saving', () => {
  for (const lang of ['vi', 'en']) {
    for (const key of ['brawl', 'won', 'backed']) assert.ok(FACTION_LINES[lang].any[key]);
    for (const key of ['promoted', 'raided', 'raidCaught']) assert.ok(STRINGS[lang].msg[key]);
    assert.equal(STRINGS[lang].ui.ranks.length, 3);
    assert.ok(STRINGS[lang].action.back);
  }
  const { game, s } = scene();
  maybeBrawl(game, 1);
  const m = new Map();
  const store = createSaveStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) });
  store.saveRun(s);
  assert.deepEqual(store.loadRun().people, JSON.parse(JSON.stringify(s.people)));
});

test('a fight that runs past midnight keeps the same opponent', () => {
  for (let day = 3; day < 40; day++) {
    for (const how of ['back', 'attack']) {
      const { game, s, host } = scene();
      s.clock.day = day;
      if (how === 'back') maybeBrawl(game, 1);
      game.deal(host.id, how);
      const id = s.fight.npc;
      const faction = peopleHere(s).find((p) => p.id === id).faction;
      for (const f in s.factions) s.factions[f].power = f === 'cult' ? 6 : 1;
      s.clock.hour = 23.999;
      s.body.health = 100;
      run(game, 0.3);
      assert.equal(s.clock.day, day + 1);
      assert.equal(s.fight?.npc, id, `${how} day ${day}`);
      assert.equal(peopleOn(s).find((p) => p.id === id)?.faction, faction);
    }
  }
});
