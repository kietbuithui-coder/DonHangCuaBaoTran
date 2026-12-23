import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { readNote, endingsAt } from '../src/systems/story.js';
import { generateFloor, actionsOf, roomOf } from '../src/systems/floorgen.js';
import { walkable } from '../src/data/room.js';
import { STORY, FRAGMENTS, TRUTH_NEEDS, ENDING_IDS } from '../src/data/story.js';
import { createSaveStore } from '../src/core/save.js';
import { hashSeed } from '../src/core/rng.js';

const open = (s, where) => endingsAt(s, where).filter((e) => e.open).map((e) => e.id);

test('both languages tell the whole story and every ending', () => {
  for (const lang of ['vi', 'en']) {
    assert.equal(STORY[lang].fragments.length, FRAGMENTS);
    for (const id of ENDING_IDS) assert.equal(STORY[lang].endings[id].length, 2);
  }
});

test('notes lie behind locks, can be reached, and tell the story in order', () => {
  for (let n = 0; n < 100; n++) {
    const rooms = Object.values(generateFloor(`n${n}`, 1 + n, 100)).filter((r) => r.objects.note);
    assert.equal(rooms.length, 4);
    for (const r of rooms) assert.ok(walkable(r.objects.note.stand.x, r.objects.note.stand.y, r), `n${n} ${r.id}`);
  }
  const s = createRun({ seed: 'n' });
  assert.equal(readNote(s, 'a'), 0);
  assert.equal(readNote(s, 'b'), 1);
  assert.equal(readNote(s, 'a'), 0);
  for (let i = 0; i < 20; i++) readNote(s, `k${i}`);
  assert.equal(s.notes.length, FRAGMENTS);
});

test('what you did decides which endings are open', () => {
  const s = createRun({ seed: 'e' });
  assert.deepEqual(open(s, 'top'), ['alone']);
  assert.deepEqual(open(s, 'bottom'), ['swallowed']);
  s.notes = [...Array(TRUTH_NEEDS).keys()];
  Object.assign(s.mate, { pact: true, trust: 40 });
  s.factions.cult.rep = 60;
  assert.deepEqual(open(s, 'top'), ['truth', 'together', 'alone']);
  assert.deepEqual(open(s, 'bottom'), ['shutdown', 'faithful', 'swallowed']);
  s.kills = 3;
  assert.ok(open(s, 'top').includes('beast') && !open(s, 'top').includes('alone'));
});

for (const [where, floor, kind, id] of [['top', 1, 'ladder', 'alone'], ['bottom', 30, 'hatch', 'swallowed']]) {
  test(`the ${where} of the pit ends the run`, () => {
    const game = new Game(createRun({ seed: where, floor, size: 30 }));
    const s = game.state;
    s.room = 'technical';
    const [target, gate] = Object.entries(roomOf(s).objects).find(([, o]) => o.kind === kind);
    assert.equal(game.chooseEnding(where, id), false);
    const seen = [];
    game.on((type) => seen.push(type));
    Object.assign(s.player, gate.stand);
    game.interact(target, actionsOf(s, target)[0]);
    for (let t = 0; t < 2; t += 1 / 60) game.update(1 / 60);
    assert.ok(seen.includes('crossroads'));
    assert.equal(game.chooseEnding(where, where === 'top' ? 'truth' : 'shutdown'), false);
    assert.equal(game.chooseEnding(where, id), true);
    assert.equal(s.ended.id, id);
    const { hour } = s.clock;
    game.update(1);
    assert.equal(s.clock.hour, hour);
  });
}

test('a Phase 6 save migration adds the story', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  const old = createRun({ seed: 'v6', floor: 30 });
  for (const k of ['notes', 'noteSpots', 'ended']) delete old[k];
  const body = JSON.stringify(old);
  data.set('horong.run', JSON.stringify({ v: 6, sum: hashSeed(body), body }));
  assert.deepEqual(createSaveStore(storage).loadRun().notes, []);
});
