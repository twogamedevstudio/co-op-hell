const test = require('node:test');
const assert = require('node:assert/strict');
const {summarize, analyze, shift} = require('./feedback/analysis.js');

function votes(n, fun, balance = n, bugs = 0) {
  return Array.from({length:n}, (_, i) => ({
    votes: {fun:i < fun, balance:i < balance, stable:i >= bugs},
    outcome:'win', online:false, captions:[]
  }));
}

test('two captions on one bug report still count as one responding round', () => {
  const entries = votes(4, 3, 2, 1);
  Object.assign(entries[0], {outcome:'lose', online:true, captions:[{target:'p1'}, {target:'rule'}]});
  assert.deepEqual(summarize(entries),
    {count:4, fun:.75, balance:.5, bugs:1, wins:3, online:1, captions:2});
});

test('no responses are not negative votes and small samples cannot justify removal', () => {
  const empty = analyze([], votes(20, 0));
  assert.equal(empty.stats.fun, null);
  assert.equal(empty.signal, 'empty');
  assert.equal(analyze(votes(9, 0), votes(20, 0)).signal, 'sparse');
});

test('repeated bug reports take priority without hiding sample uncertainty', () => {
  const result = analyze(votes(8, 2, 1, 3), []);
  assert.equal(result.signal, 'fix');
  assert.equal(result.sparse, true);
});

test('removal review needs sustained negative fun and yields to balance issues', () => {
  const poor = votes(20, 4);
  assert.equal(analyze(poor, poor).signal, 'remove');
  assert.equal(analyze(poor, []).signal, 'watch');
  assert.equal(analyze(votes(20, 4, 9), poor).signal, 'balance');
});

test('growth compares proportions, not volume; high fun alone suggests expansion', () => {
  const current = votes(20, 18);
  assert.equal(analyze(current, votes(40, 32)).signal, 'growth');
  assert.equal(analyze(current, votes(10, 9)).signal, 'feature');
});

test('calendar navigation preserves Monday dates across a year boundary', () => {
  assert.equal(shift('2026-01-05', -7), '2025-12-29');
  assert.equal(shift('2025-12-29', 6), '2026-01-04');
});
