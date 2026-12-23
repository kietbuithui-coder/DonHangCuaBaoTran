// Zero-dependency static server. PORT env overrides the default 5173.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT) || 5173;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
// Only the game itself is public; repo internals (.git, tests, docs) are not.
const PUBLIC = [/^index\.html$/, /^styles\.css$/, /^src\//];

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
    path = normalize(path).split(sep).join('/');
    if (!PUBLIC.some((re) => re.test(path))) throw new Error('not public');
    const body = await readFile(join(ROOT, path));
    res.writeHead(200, { 'content-type': `${TYPES[extname(path)] || 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  }
}).listen(PORT, '0.0.0.0', () => console.log(`Hố Rỗng: http://0.0.0.0:${PORT}`));
