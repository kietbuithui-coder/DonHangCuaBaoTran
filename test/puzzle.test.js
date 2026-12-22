import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, Game } from '../src/systems/game.js';
import { makePuzzle, judge, codes, pressCell, arrangements, PUZZLE_KINDS } from '../src/systems/puzzle.js';
import { generateFloor, actionsOf } from '../src/systems/floorgen.js';

test('every code lock has exactly one answer that fits all its clues', () => {
  for (let n = 0; n < 120; n++) {
    const p = makePuzzle('code', 's', `k${n}`, 0, n % 100);
    const fits = codes(p.length).filter((c) => p.clues.every((k) => judge(c, k.guess).join() === `${k.exact},${k.near}`));
    assert.deepEqual(fits, [p.answer]);
    assert.ok(p.clues.length <= 9, `${p.clues.length} clues`);
  }
});

test('number locks are whole numbers and breaker boards can be solved within the limit', () => {
  for (let n = 0; n < 200; n++) {
    const q = makePuzzle('sequence', 's', `k${n}`, 0, 50);
    assert.equal(q.terms.length, 6);
    assert.ok([...q.terms, Number(q.answer)].every(Number.isInteger));
    const l = makePuzzle('lights', 's', `k${n}`, 0, n % 100);
    assert.ok(!l.start.every(Boolean));
    assert.ok(l.answer.reduce(pressCell, l.start).every(Boolean));
    assert.ok(l.answer.length < l.limit);
  }
});

test('every mark lock has exactly one arrangement', () => {
  for (let n = 0; n < 200; n++) {
    const p = makePuzzle('order', 's', `k${n}`, 0, n % 100);
    assert.deepEqual(arrangements(p.marks, p.clues), [p.answer]);
  }
});

test('coded locks guard the shaft, the power, a far room and a near room', () => {
  for (let n = 0; n < 100; n++) {
    const plan = generateFloor(`g${n}`, 1 + n, 100);
    const locked = Object.values(plan).flatMap((r) => Object.values(r.objects).filter((o) => o.puzzle));
    assert.equal(locked.length, 4);
    assert.deepEqual(locked.map((o) => o.puzzle).sort(), [...PUZZLE_KINDS].sort());
    assert.ok(locked.some((o) => o.to === 'technical'));
    assert.equal(locked.filter((o) => plan[o.to].vault).length, 2);
  }
});

// Stand at the first door with a lock of the wanted kind.
function atLock(kind) {
  for (let n = 0; ; n++) {
    const game = new Game(createRun({ seed: `lock${n}`, floor: 30 }));
    const s = game.state;
    s.kills = 0;
    for (const room of ['corridor', 'common', 'gallery']) {
      s.room = room;
      const found = Object.entries(generateFloor(s.seed, 30, 100)[room].objects).find(([, o]) => o.puzzle === kind);
      if (!found) continue;
      const [id, door] = found;
      Object.assign(s.player, door.stand);
      return { game, s, id };
    }
  }
}

for (const kind of PUZZLE_KINDS) {
  test(`solving a ${kind} lock opens the door for good`, () => {
    const { game, s, id } = atLock(kind);
    assert.deepEqual(actionsOf(s, id), ['unlock']);
    const puzzle = game.puzzleFor(id);
    if (kind === 'lights') {
      const results = puzzle.answer.map((cell) => game.pressLight(id, cell));
      assert.equal(results.at(-1), 'open');
    } else assert.equal(game.answerPuzzle(id, puzzle.answer), 'open');
    assert.deepEqual(actionsOf(s, id), ['enter']);
  });
}

test('mistakes hurt, and the third one changes the code', () => {
  const { game, s, id } = atLock('code');
  const first = game.puzzleFor(id);
  const { hour } = s.clock;
  assert.equal(game.answerPuzzle(id, 'x'), 'wrong');
  assert.ok(s.body.health < 100 && s.clock.hour > hour);
  assert.equal(game.puzzleFor(id).answer, first.answer);
  game.answerPuzzle(id, 'x');
  game.answerPuzzle(id, 'x');
  assert.notDeepEqual(game.puzzleFor(id).clues, first.clues);
  s.body.health = 2;
  game.answerPuzzle(id, 'x');
  assert.equal(s.body.health >= 1, true);
});

test('breaker progress is kept, and running out of presses is a mistake', () => {
  const { game, s, id } = atLock('lights');
  const p = game.puzzleFor(id);
  const useless = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((c) => !p.answer.includes(c));
  assert.equal(game.pressLight(id, useless), 'pressed');
  assert.equal(game.puzzleFor(id).used, 1);
  let result;
  for (let i = 1; i < p.limit; i++) result = game.pressLight(id, useless);
  assert.equal(result, 'wrong');
  assert.equal(game.puzzleFor(id).used, 0);
  assert.equal(s.puzzles[p.key].tries, 1);
});

test('a lock cannot be answered from across the room', () => {
  const { game, s, id } = atLock('sequence');
  const { answer } = game.puzzleFor(id);
  s.player.x += 300;
  assert.equal(game.answerPuzzle(id, answer), null);
});
