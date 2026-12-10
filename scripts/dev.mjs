import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';

const ROOT = process.cwd();
const localVite = path.join(ROOT, 'node_modules', '.bin', 'vite');
if (fs.existsSync(localVite)) {
  execFileSync(localVite, process.argv.slice(2), { stdio: 'inherit' });
  process.exit(0);
}

const PORT = Number(process.env.PORT || 5173);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.ts': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (urlPath === '/sw.js') {
    res.writeHead(200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end(`
      self.addEventListener('install', () => self.skipWaiting());
      self.addEventListener('activate', (event) => {
        event.waitUntil((async () => {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
          await self.registration.unregister();
          const clients = await self.clients.matchAll({ type: 'window' });
          for (const client of clients) {
            client.navigate(client.url);
          }
        })());
      });
    `);
    return;
  }

  const cleanRel = urlPath === '/' ? '/index.html' : urlPath;

  let candidate = path.join(ROOT, cleanRel);
  if (!fs.existsSync(candidate) || fs.statSync(candidate).isDirectory()) {
    const publicCandidate = path.join(ROOT, 'public', cleanRel);
    if (fs.existsSync(publicCandidate) && fs.statSync(publicCandidate).isFile()) {
      candidate = publicCandidate;
    }
  }

  if (!candidate.startsWith(ROOT) || !fs.existsSync(candidate) || fs.statSync(candidate).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(candidate);
  const contentType = MIME[ext] || 'application/octet-stream';

  if (ext === '.ts') {
    const raw = fs.readFileSync(candidate, 'utf8');
    const js = stripTypeScriptTypes(raw, { mode: 'strip' });
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store'
    });
    res.end(js);
    return;
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store'
  });
  fs.createReadStream(candidate).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Amicus dev server listening on http://localhost:${PORT}`);
});
