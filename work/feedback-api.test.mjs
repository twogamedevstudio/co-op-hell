import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { start } from './feedback/server.mjs';
import worker from './feedback/worker.mjs';

const gamePath = new URL('./feedback/schema.sql', import.meta.url);
const studioPath = new URL('./feedback/policy.js', import.meta.url);
const week = '2026-12-07';
const gameId = 'barrelBlast';
const studio = { 'X-Loop-Studio': '1' };
const site = 'https://studio.example';
const game = 'https://game.example';
const admin = { ...studio, Origin: site, 'oai-authenticated-user-email': 'owner@example.org' };
const review = `/api/review?week=${week}`;
const decision = { week, gameId, action: 'balance', note: '시간을 늘려요', revision: 0 };

function feedback() {
  const entry = {
    id: crypto.randomUUID(), gameId, mode: 'story', outcome: 'win', online: false,
    seconds: 21, forms: ['sword', 'wand'], build: '0123456789abcdef',
    votes: { fun: true, balance: false, stable: true },
    captions: [{ target: 'rule', text: '시간이 부족해요' }]
  };
  return { entry, text: globalThis.HellLoopPolicy.asText(entry) };
}

function post(body, headers) {
  return { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) };
}

function adapter(t) {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec(readFileSync(gamePath, 'utf8'));
  const DB = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return { bind: (...args) => ({ all: async () => ({ results: statement.all(...args) }) }) };
    }
  };
  return (path, options, overrides) => worker.fetch(new Request(site + path, options), {
    GAME_ORIGIN: game, ADMIN_EMAIL: 'owner@example.org', DB, ...overrides
  });
}

test('local submissions and decisions survive restart, with one entry per retry ID', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-06T15:00:00Z') });
  const temp = mkdtempSync(join(tmpdir(), 'loop-'));
  const run = () => start({ port: 0, dbPath: join(temp, 'store.sqlite'), gamePath, studioPath });
  let server;
  t.after(async () => {
    await server?.close();
    rmSync(temp, { recursive: true });
  });
  server = await run();
  const body = feedback();
  const submit = () => fetch(server.url + '/api/feedback', post(body, { Origin: server.url }));
  assert.deepEqual(await (await submit()).json(), { ok: true, id: body.entry.id });
  assert.equal((await fetch(server.url + '/api/decision', post(decision, { ...studio, Origin: server.url }))).status, 200);
  await server.close();
  server = await run();
  assert.equal((await submit()).status, 200);
  const response = await fetch(server.url + review, { headers: { ...studio, Referer: server.url + '/studio' } });
  const createdAt = '2026-12-06T15:00:00.000Z';
  assert.deepEqual(await response.json(), {
    week, entries: [{ ...body.entry, text: body.text, createdAt }],
    decisions: [{ ...decision, revision: 1, createdAt }]
  });
});

test('loopback routes serve only the two pages and reject foreign hosts, origins and identity shortcuts', async t => {
  const server = await start({ port: 0, dbPath: ':memory:', gamePath, studioPath });
  t.after(() => server.close());
  const { url } = server;
  for (const [path, file] of [['/', gamePath], ['/studio', studioPath]])
    assert.equal(await (await fetch(url + path)).text(), readFileSync(file, 'utf8'));
  assert.equal((await fetch(url + '/schema.sql')).status, 404);
  assert.equal((await fetch(url + review, { headers: { ...admin, Origin: game } })).status, 403);
  assert.equal((await fetch(url + review, { headers: { Origin: url, 'oai-authenticated-user-email': 'owner@example.org' } })).status, 403);
  const status = await new Promise((resolve, reject) => {
    httpRequest(url + review, { headers: { ...studio, Origin: url, Host: 'other.example' } }, response => {
      response.resume();
      resolve(response.statusCode);
    }).on('error', reject).end();
  });
  assert.equal(status, 403);
});

test('worker denies studio framing without replacing platform security policies', async t => {
  const send = adapter(t);
  const platform = "default-src 'none'; frame-ancestors 'self'";
  for (const method of ['GET', 'HEAD']) {
    const ASSETS = { fetch: async () => new Response(method === 'GET' ? 'studio' : null, {
      headers: { 'Content-Security-Policy': platform }
    }) };
    const response = await send('/', { method }, { ASSETS });
    assert.equal(response.headers.get('X-Frame-Options'), 'DENY');
    const policies = response.headers.get('Content-Security-Policy').split(/,\s*/);
    assert.ok(policies.includes(platform));
    assert.ok(policies.includes("frame-ancestors 'none'"));
  }
});

test('worker serves studio but requires configured platform identity and same-origin studio requests for data', async t => {
  const send = adapter(t);
  const response = await send('/', {}, { ASSETS: { fetch: () => new Response('studio') } });
  assert.equal(await response.text(), 'studio');
  assert.equal((await send(review, { headers: studio })).status, 401);
  assert.equal((await send(review, { headers: admin }, { ADMIN_EMAIL: undefined })).status, 403);
  for (const headers of [
    { ...admin, Origin: game }, { ...admin, 'X-Loop-Studio': '0' },
    { ...admin, 'oai-authenticated-user-email': 'other@example.org' }
  ]) {
    assert.equal((await send(review, { headers })).status, 403);
    assert.equal((await send('/api/decision', post(decision, headers))).status, 403);
  }
  assert.equal((await send(review, { headers: admin, method: 'DELETE' })).status, 405);
  assert.equal((await send('/api/review?week=2026-12-08', { headers: admin })).status, 400);
});

test('only exact HTTPS game origin gets anonymous feedback CORS, never read access', async t => {
  const send = adapter(t);
  const preflight = { method: 'OPTIONS', headers: { Origin: game, 'Access-Control-Request-Method': 'POST' } };
  const allowed = await send('/api/feedback', preflight);
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get('access-control-allow-origin'), game);
  assert.equal(allowed.headers.get('access-control-allow-credentials'), null);
  assert.equal((await send(review, preflight)).headers.get('access-control-allow-origin'), null);
  for (const origin of [undefined, 'http://game.example', game + '/', game + '.other']) {
    assert.equal((await send('/api/feedback', preflight, { GAME_ORIGIN: origin })).status, 403);
  }
  const body = feedback();
  assert.equal((await send('/api/feedback', post(body, { Origin: site }))).status, 403);
  const response = await send('/api/feedback', post(body, { Origin: game }));
  assert.equal(response.headers.get('access-control-allow-origin'), game);
  assert.deepEqual(await response.json(), { ok: true, id: body.entry.id });
  assert.equal((await send('/api/feedback', { headers: { Origin: game } })).status, 405);
});

test('invalid payloads never enter review, and IDs cannot overwrite accepted feedback', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-09T00:00:00Z') });
  const send = adapter(t);
  const submit = body => send('/api/feedback', post(body, { Origin: game }));
  const body = feedback();
  assert.equal((await submit({ ...body, text: '변경' })).status, 400);
  assert.equal((await submit({ ...body, user: 'guest' })).status, 400);
  assert.equal((await submit({ ...body, entry: { ...body.entry, user: 'guest' } })).status, 400);
  const blocked = feedback();
  blocked.entry.captions[0].text = 'https://example.org';
  blocked.text = globalThis.HellLoopPolicy.asText(blocked.entry);
  assert.deepEqual(await (await submit(blocked)).json(), { error: 'blocked' });
  assert.equal((await submit({ ...body, text: 'a'.repeat(20000) })).status, 413);
  assert.deepEqual((await (await send(review, { headers: admin })).json()).entries, []);
  assert.equal((await submit(body)).status, 200);
  body.entry.seconds++;
  body.text = globalThis.HellLoopPolicy.asText(body.entry);
  assert.equal((await submit(body)).status, 409);
});

test('rate limit rejects new anonymous entries but permits retry and expires', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-09T00:00:00Z') });
  const send = adapter(t);
  const submit = body => send('/api/feedback', post(body, { Origin: game }));
  const first = feedback();
  assert.equal((await submit(first)).status, 200);
  for (let i = 1; i < 60; i++) assert.equal((await submit(feedback())).status, 200);
  assert.equal((await submit(feedback())).status, 429);
  assert.equal((await submit(first)).status, 200);
  t.mock.timers.tick(60001);
  assert.equal((await submit(feedback())).status, 200);
});

test('competing revisions append a single decision, preserving chronological history', async t => {
  const send = adapter(t);
  const decide = edits => send('/api/decision', post({ ...decision, ...edits }, admin));
  for (const edits of [{ note: '  ' }, { note: '가'.repeat(301) }, { action: 'delete' }, { revision: -1 }])
    assert.equal((await decide(edits)).status, 400);
  const attempts = await Promise.all([decide({}), decide({ action: 'keep' })]);
  assert.deepEqual(attempts.map(r => r.status).sort(), [200, 409]);
  const first = (await attempts.find(r => r.ok).json()).decision;
  assert.equal(first.revision, 1);
  const second = (await (await decide({ revision: 1, action: 'fix' })).json()).decision;
  assert.equal(second.revision, 2);
  assert.equal(second.action, 'fix');
  assert.deepEqual((await (await send(review, { headers: admin })).json()).decisions, [first, second]);
});
