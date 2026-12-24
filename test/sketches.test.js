import test from 'node:test';
import assert from 'node:assert/strict';
import { sketch, SKETCHES } from '../src/ui/sketches.js';
import { FRAGMENTS } from '../src/data/story.js';

test('every scrap has its own drawing', () => {
  assert.equal(SKETCHES, FRAGMENTS);
  const all = Array.from({ length: FRAGMENTS }, (_, i) => sketch(i));
  assert.equal(new Set(all).size, FRAGMENTS);
  for (const svg of all) assert.ok(svg.includes('<') && !svg.includes('NaN') && !svg.includes('undefined'), svg.slice(0, 80));
});
