import { once } from 'node:events';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { api } from './api.mjs';

export async function start({
  port = 8787,
  dbPath,
  gamePath = new URL('../hellsite/dist/index.html', import.meta.url),
  studioPath = new URL('./dist/index.html', import.meta.url)
} = {}) {
  const pages = new Map([['/', readFileSync(gamePath)], ['/studio', readFileSync(studioPath)]]);
  if (dbPath === undefined) {
    const dir = join(homedir(), '.hell-loop');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    dbPath = join(dir, 'feedback.sqlite');
  }
  const sqlite = new DatabaseSync(dbPath);
  const db = {
    prepare: sql => ({
      bind: (...params) => ({ all: () => ({ results: sqlite.prepare(sql).all(...params) }) })
    })
  };
  let url, host;
  const server = createServer(async (req, res) => {
    try {
      if (req.headers.host !== host || req.headersDistinct.host?.length !== 1 ||
          (req.headers.origin !== undefined && req.headers.origin !== url) ||
          !req.url.startsWith('/') || new URL(req.url, url).origin !== url)
        return res.writeHead(403).end();
      const pathname = new URL(req.url, url).pathname;
      if (pages.has(pathname) && ['GET', 'HEAD'].includes(req.method)) {
        return res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Frame-Options': 'DENY'
        }).end(pages.get(pathname));
      }
      if (!pathname.startsWith('/api/')) return res.writeHead(404).end();
      const request = new Request(new URL(req.url, url), {
        method: req.method,
        headers: req.headers,
        body: req.method === 'POST' ? req.iterator({ destroyOnReturn: false }) : undefined,
        duplex: 'half'
      });
      const response = await api(request, db, { gameOrigin: url, adminStatus: 200 });
      res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
    } catch {
      res.writeHead(400).end();
    }
  });
  try {
    sqlite.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    server.listen(port, '127.0.0.1');
    await once(server, 'listening');
  } catch (error) {
    sqlite.close();
    throw error;
  }
  host = `127.0.0.1:${server.address().port}`;
  url = `http://${host}`;
  return {
    url,
    async close() {
      await new Promise(resolve => server.close(resolve));
      sqlite.close();
    }
  };
}

if (import.meta.main) {
  const { url } = await start();
  console.log(`Game: ${url}/\nStudio: ${url}/studio`);
}
