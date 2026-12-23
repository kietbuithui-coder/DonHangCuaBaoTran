import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun } from '../src/systems/game.js';
import { addItem } from '../src/systems/inventory.js';
import { nextGoal } from '../src/systems/guide.js';
import { STRINGS } from '../src/data/strings.js';
import { readFileSync } from 'node:fs';

test('every suggestion is written in both languages', () => {
  const code = readFileSync(new URL('../src/systems/guide.js', import.meta.url), 'utf8');
  const keys = [...code.matchAll(/(?:return|\?|:) '([a-zA-Z]+)'/g)].map((m) => m[1]);
  assert.ok(keys.length > 20);
  for (const lang of ['vi', 'en']) for (const key of keys) assert.ok(STRINGS[lang].goal[key], `${lang} ${key}`);
});

test('the suggestion follows what matters most', () => {
  const s = createRun({ seed: 'g', floor: 90 });
  assert.equal(nextGoal(s), 'search');
  s.body.thirst = 10;
  assert.equal(nextGoal(s), 'fill');
  addItem(s.inventory, 'water');
  assert.equal(nextGoal(s), 'drink');
  s.body.thirst = 90;
  s.body.hunger = 10;
  assert.equal(nextGoal(s), 'wire');
  addItem(s.inventory, 'wire');
  addItem(s.inventory, 'wire');
  assert.equal(nextGoal(s), 'makeTrap');
  s.body.hunger = 90;
  s.clock.hour = 14;
  s.clock.day = 3;
  assert.equal(nextGoal(s), 'makePick');
  s.inspection = true;
  assert.equal(nextGoal(s), 'hideNow');
});
