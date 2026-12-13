import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';

function renderWeek(current, previous) {
  const elements = new Map();
  class Element {
    value = '';
    style = {};
    textContent = '';
    append(...items) { this.textContent += items.map(item => item.textContent ?? item).join(''); }
    replaceChildren(...items) { this.textContent = ''; this.append(...items); }
    setAttribute() {}
  }
  const document = {
    documentElement:{hasAttribute:() => false},
    createElement:() => new Element(),
    createElementNS:() => new Element(),
    querySelectorAll:() => [],
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new Element());
      return elements.get(id);
    }
  };
  const context = createContext({
    document, Option:Element, URLSearchParams, location:{protocol:'https:', search:''},
    Date:class extends Date { static now() { return Date.parse('2026-01-06T00:00:00Z'); } },
    fetch(path) {
      const week = path.split('week=')[1];
      const [count, fun] = week === '2026-01-05' ? current : previous;
      const entries = Array.from({length:count}, (_, i) => ({
        gameId:'witch', mode:'single', outcome:'win', online:false, captions:[],
        createdAt:`${week}T00:00:00Z`, votes:{fun:i < fun, balance:true, stable:true}
      }));
      return {ok:true, json:() => ({week, entries, decisions:[]})};
    }
  }, {microtaskMode:'afterEvaluate'});
  for (const file of ['policy.js','analysis.js','studio.js']) {
    runInContext(readFileSync(new URL(`./feedback/${file}`, import.meta.url), 'utf8'), context, {filename:file});
  }
  assert.equal(elements.get('report').hidden, false);
  return {metrics:elements.get('metrics').textContent, evidence:elements.get('recommend').textContent};
}

test('weekly evidence and changes do not round up to an unmet review threshold', () => {
  const low = renderWeek([403,161], [100,30]);
  assert.match(low.evidence, /제외 검토.*39\.95%/);
  assert.match(low.metrics, /\+9\.95%p/);
  const nearGrowth = renderWeek([100,81], [469,333]);
  assert.match(nearGrowth.evidence, /기능 확장/);
  assert.match(nearGrowth.metrics, /\+9\.998%p/);
});
