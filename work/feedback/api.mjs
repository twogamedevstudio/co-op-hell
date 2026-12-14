import './policy.js';
import './ranking.js';

const { titles, normalize, asText, weekOf, checkText } = globalThis.HellLoopPolicy;
const { compare, validStats } = globalThis.HellRanking;
const runFields = ['id', 'mode', 'team', 'best', 'wins', 'losses', 'ms'];
const gameMode = mode => mode === 'story' || mode === 'endless';
const actions = new Set(['keep', 'balance', 'feature', 'fix', 'remove', 'defer']);
const maxBytes = 16384;

function validWeek(week) {
  if (typeof week !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(week)) return false;
  const date = new Date(`${week}T00:00:00Z`);
  return date.getUTCDay() === 1 && date.toISOString().startsWith(week);
}

function exactKeys(obj, names) {
  return obj && typeof obj === 'object' && Object.keys(obj).length === names.length &&
    names.every(name => Object.hasOwn(obj, name));
}

function finishedRun(body) {
  if (!exactKeys(body, runFields)) return false;
  const { mode, team, best, wins, losses, ms } = body;
  if (!gameMode(mode) || !validStats(body, mode) ||
      typeof team !== 'string' || !/^[\p{L}\p{N}]{2,4}단$/u.test(team)) return false;
  const rounds = wins + losses;
  if (rounds < 4 || ms < rounds * 1000 || ms > 86400000) return false;
  // Only the final story gate can be retried; a retry breaks the initial streak.
  if (mode === 'story') return wins !== 4 || !losses || best === 3;
  // The last round costs a life. Only every fifth round can restore one.
  return losses >= 3 && losses <= 3 + Math.floor((rounds - 1) / 5) && wins <= best * losses;
}

async function readJson(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    throw 415;
  if (!request.body) throw 400;
  if (Number(request.headers.get('content-length')) > maxBytes) throw 413;
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.length > maxBytes) {
      await reader.cancel();
      throw 413;
    }
    bytes.set(value, size);
    size += value.length;
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)));
}

function sameOrigin(request, origin) {
  const from = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  if (from !== null) return from === origin;
  // Same-origin browser GETs normally omit Origin.
  return request.method === 'GET' && (site === 'same-origin' ||
    request.headers.get('referer')?.startsWith(origin + '/'));
}

export async function api(request, db, { gameOrigin, adminStatus }) {
  const { pathname, origin, searchParams } = new URL(request.url);
  const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin' });
  const json = (body, status = 200) => Response.json(body, { status, headers });
  const error = (status, code) => json({ error: code }, status);
  const invalid = () => error(400, 'invalid');
  const feedback = pathname === '/api/feedback';
  const leaderboard = pathname === '/api/leaderboard';
  const review = pathname === '/api/review';
  const readBoard = leaderboard && request.method === 'GET';
  if (feedback || leaderboard) {
    const fromGame = gameOrigin && request.headers.get('origin') === gameOrigin;
    if (!fromGame && !(readBoard && sameOrigin(request, origin))) return error(403, 'forbidden');
    if (fromGame && (request.method === 'OPTIONS' || request.method === 'POST' || readBoard)) {
      headers.set('Access-Control-Allow-Origin', gameOrigin);
      if (request.method === 'OPTIONS') {
        const methods = leaderboard ? ['GET', 'POST'] : ['POST'];
        if (!methods.includes(request.headers.get('access-control-request-method'))) return error(403, 'forbidden');
        headers.set('Access-Control-Allow-Methods', methods.join(', '));
        headers.set('Access-Control-Allow-Headers', 'Content-Type');
        return new Response(null, { status: 204, headers });
      }
    }
  } else {
    if (!review && pathname !== '/api/decision') return error(404, 'not_found');
    if (adminStatus === 401) return error(401, 'unauthorized');
    if (adminStatus !== 200 || request.headers.get('x-loop-studio') !== '1' || !sameOrigin(request, origin))
      return error(403, 'forbidden');
  }
  if (request.method !== (review || readBoard ? 'GET' : 'POST')) return error(405, 'method');

  let body;
  if (!review && !readBoard) {
    try {
      body = await readJson(request);
    } catch (e) {
      return error(e === 413 || e === 415 ? e : 400, 'invalid');
    }
  }
  async function rows(sql, ...params) {
    const { results } = await db.prepare(sql).bind(...params).all();
    return results;
  }
  try {
    const now = Date.now();
    if (leaderboard) {
      const start = Date.parse(`${weekOf(now)}T00:00:00+09:00`);
      const weekStart = new Date(start).toISOString();
      const weekEnd = new Date(start + 7 * 86400000).toISOString();
      if (readBoard) {
        const mode = searchParams.get('mode');
        if (searchParams.size !== 1 || !gameMode(mode)) return invalid();
        const runs = await rows(`SELECT id, team, best, wins, losses, ms FROM leaderboard
          WHERE mode = ? AND createdAt >= ? AND createdAt < ? ORDER BY rowid`, mode, weekStart, weekEnd);
        return json({ mode, rows: runs.sort(compare) });
      }
      if (searchParams.size || !finishedRun(body)) return invalid();
      const { id, mode, team, best, wins, losses, ms } = body;
      try {
        checkText(team.slice(0, -1));
      } catch (e) {
        return e.code === 'blocked' ? error(400, 'blocked') : invalid();
      }
      const saved = await rows(`INSERT INTO leaderboard(id, mode, team, best, wins, losses, ms, createdAt)
        SELECT ?, ?, ?, ?, ?, ?, ?, ?
        WHERE (SELECT COUNT(*) FROM leaderboard WHERE createdAt > ?) < 60
          AND (SELECT COUNT(*) FROM leaderboard WHERE mode = ? AND createdAt >= ? AND createdAt < ?) < 500
        ON CONFLICT(id) DO NOTHING RETURNING id`,
        id, mode, team, best, wins, losses, ms, new Date(now).toISOString(),
        new Date(now - 60000).toISOString(), mode, weekStart, weekEnd);
      if (!saved.length) {
        const [prior] = await rows('SELECT * FROM leaderboard WHERE id = ?', id);
        if (!prior) return error(429, 'rate_limit');
        if (runFields.some(field => prior[field] !== body[field])) return error(409, 'conflict');
      }
      return json({ ok: true, id });
    }
    if (review) {
      const week = searchParams.get('week');
      if (!validWeek(week)) return invalid();
      const entries = (await rows(`SELECT entry, text, createdAt FROM feedback
        WHERE week = ? ORDER BY createdAt, rowid`, week))
        .map(({ entry, text, createdAt }) => ({ ...JSON.parse(entry), text, createdAt }));
      const decisions = await rows(`SELECT * FROM decisions WHERE week = ? ORDER BY createdAt, rowid`, week);
      return json({ week, entries, decisions });
    }
    const createdAt = new Date(now).toISOString();
    if (feedback) {
      if (!exactKeys(body, ['entry', 'text'])) return invalid();
      let entry;
      try {
        entry = normalize(body.entry);
      } catch (e) {
        return e.code === 'blocked' ? error(400, 'blocked') : invalid();
      }
      const { id } = entry;
      const { text } = body;
      if (text !== asText(entry)) return invalid();
      const encoded = JSON.stringify(entry);
      const week = weekOf(now);
      // Enforce shared anonymous quotas in the insert, without recording senders.
      const saved = await rows(`INSERT INTO feedback(id, week, createdAt, entry, text)
        SELECT ?, ?, ?, ?, ?
        WHERE (SELECT COUNT(*) FROM feedback WHERE createdAt > ?) < 60
          AND (SELECT COUNT(*) FROM feedback WHERE week = ?) < 500
        ON CONFLICT(id) DO NOTHING RETURNING id`,
        id, week, createdAt, encoded, text, new Date(now - 60000).toISOString(), week);
      if (!saved.length) {
        const [prior] = await rows('SELECT entry FROM feedback WHERE id = ?', id);
        if (!prior) return error(429, 'rate_limit');
        if (prior.entry !== encoded) return error(409, 'conflict');
      }
      return json({ ok: true, id });
    }
    if (!exactKeys(body, ['week', 'gameId', 'action', 'note', 'revision'])) return invalid();
    const { week, gameId, action, note, revision } = body;
    if (!validWeek(week) || typeof gameId !== 'string' || !Object.hasOwn(titles, gameId) ||
        !actions.has(action) || !Number.isSafeInteger(revision) || revision < 0 ||
        typeof note !== 'string' || !note.trim() || note.length > 300 || note.includes('\0'))
      return invalid();
    const [decision] = await rows(`INSERT INTO decisions(week, gameId, action, note, revision, createdAt)
      SELECT ?, ?, ?, ?, ?, ?
      WHERE COALESCE((SELECT MAX(revision) FROM decisions WHERE week = ? AND gameId = ?), 0) = ?
      RETURNING *`, week, gameId, action, note.trim(), revision + 1, createdAt, week, gameId, revision);
    return decision ? json({ decision }) : error(409, 'conflict');
  } catch {
    return error(503, 'unavailable');
  }
}
