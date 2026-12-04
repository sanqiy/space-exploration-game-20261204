// serve.ts — a tiny static server for playing Starlight Cartographer locally.
//
// Serves game/ at http://localhost:8080 (or $PORT). Plain Node standard
// library only, no dependencies: it maps a request path to a file under
// game/, refuses anything that climbs out of it, and answers with the right
// content type for the game's own files.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GAME_DIR = resolve(join(fileURLToPath(new URL('.', import.meta.url)), 'game'));
const PORT = Number(process.env.PORT ?? 8080);

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    const file = resolve(join(GAME_DIR, normalize(path).replace(/^(\.\.[/\\])+/, '')));
    if (!file.startsWith(GAME_DIR + sep)) {
      res.writeHead(403, { 'content-type': 'text/plain' });
      res.end('Forbidden\n');
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found\n');
  }
});

server.listen(PORT, () => {
  console.log(`Starlight Cartographer at http://localhost:${PORT}/`);
});
