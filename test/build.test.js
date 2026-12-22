import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildHtml, OUTPUT } from '../scripts/build-html.mjs';

test('the single-file game is up to date and needs nothing beside it', () => {
  const html = readFileSync(OUTPUT, 'utf8');
  assert.ok(html === buildHtml(), 'stale: run `npm run build`');
  assert.ok(!/(src|href)="(src\/|styles\.css)/.test(html));
  const { imports } = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]);
  for (const url of Object.values(imports)) {
    const code = Buffer.from(url.split(',')[1], 'base64').toString();
    assert.ok(!/(from|^import)\s+'\./m.test(code), 'a relative import slipped through');
    for (const [, name] of code.matchAll(/from\s+'(horong\/[^']+)'/g)) assert.ok(imports[name], name);
  }
});
