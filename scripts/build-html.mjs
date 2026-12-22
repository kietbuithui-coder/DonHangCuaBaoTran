// Packs the game into one HTML file that runs by double-clicking it (no server).
// Every module goes into an import map as a data: URL under a fixed name.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUTPUT = join(root, 'HoRong.html');

export function buildHtml() {
  const read = (path) => readFileSync(join(root, path), 'utf8');
  const files = readdirSync(join(root, 'src'), { recursive: true })
    .map((f) => posix.join('src', f.replaceAll('\\', '/')))
    .filter((f) => f.endsWith('.js'))
    .sort();
  const imports = {};
  for (const file of files) {
    // A data: URL has no folder, so relative paths become the mapped names.
    const code = read(file).replace(/(\bfrom\s+|^import\s+)'(\.{1,2}\/[^']+)'/gm, (_, lead, to) => `${lead}'horong/${posix.join(posix.dirname(file), to)}'`);
    imports[`horong/${file}`] = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
  }
  return read('index.html')
    .replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${read('styles.css')}</style>`)
    .replace('<script type="module" src="src/main.js"></script>', () => `<script type="importmap">${JSON.stringify({ imports })}</script>\n  <script type="module">import 'horong/src/main.js';</script>`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUTPUT, buildHtml());
  console.log(OUTPUT);
}
