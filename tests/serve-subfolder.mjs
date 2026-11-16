import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';

// Development validation utility: serve the production files at a nested URL.
const root = resolve('dist');
const prefix = '/shadow-strike/';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.md': 'text/plain' };
const server = http.createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
  if (!pathname.startsWith(prefix)) { response.writeHead(404); response.end('Not found'); return; }
  const file = resolve(root, pathname.slice(prefix.length) || 'index.html');
  if (!file.startsWith(root + sep)) { response.writeHead(403); response.end('Forbidden'); return; }
  try {
    const data = await readFile(file);
    response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    response.end(data);
  } catch { response.writeHead(404); response.end('Not found'); }
});
server.listen(0, '127.0.0.1', () => console.log(`Subfolder validation: http://127.0.0.1:${server.address().port}/shadow-strike/`));
