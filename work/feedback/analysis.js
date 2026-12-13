;(() => {
  'use strict';

  function summarize(entries) {
    const count = entries.length;
    const positive = key => count ? entries.filter(e => e.votes[key]).length / count : null;
    return {
      count, fun: positive('fun'), balance: positive('balance'),
      bugs: entries.filter(e => !e.votes.stable).length,
      wins: entries.filter(e => e.outcome === 'win').length,
      online: entries.filter(e => e.online).length,
      captions: entries.reduce((n, e) => n + e.captions.length, 0)
    };
  }

  const signals = {
    fix: ['버그 조사', '같은 빌드와 조작 조건에서 먼저 재현해 보세요.'],
    sparse: ['표본 부족', '두 자리의 의견을 더 모은 뒤 경향을 판단하세요.'],
    balance: ['밸런스 검토', '실패 응답과 역할별 캡션을 대조해 난이도와 안내 문제를 구분하세요.'],
    remove: ['제외 검토', '두 주 모두 재미 긍정이 낮습니다. 개선 실험과 편성 제외의 비용을 함께 비교하세요.'],
    growth: ['성장 가능성', '재미 긍정이 올랐습니다. 모드 구성의 변화인지, 다른 판에도 적용할 요소가 있는지 살펴보세요.'],
    feature: ['기능 확장', '기존 플레이는 유지하고 반복해서 요청된 변형을 작은 실험으로 검토하세요.'],
    watch: ['경과 관찰', '역할별 불편을 기록하고 다음 주에도 같은 의견이 이어지는지 확인하세요.'],
    empty: ['응답 없음', '이 주의 응답이 없어 제안하지 않습니다.']
  };

  const rules = [
    ['fix', '버그 제보 3건 이상, 응답의 10% 이상', s => s.bugs >= 3 && s.bugs * 10 >= s.count],
    ['sparse', '응답 10건 미만', s => s.count < 10],
    ['balance', '밸런스 긍정 60% 미만', s => s.balance < .6],
    ['remove', '2주 연속 각 20건 이상, 재미 긍정 모두 40% 미만',
      (s, p) => s.count >= 20 && p.count >= 20 && s.fun < .4 && p.fun < .4],
    ['growth', '전주 10건 이상, 재미 긍정 70% 이상이며 10%p 이상 상승',
      (s, p) => p.count >= 10 && s.fun >= .7 && (s.fun - p.fun) * 100 + 1e-12 >= 10],
    ['feature', '재미 긍정 80% 이상', s => s.fun >= .8],
    ['watch', '그 외 응답이 있는 게임', () => true]
  ];

  function analyze(entries, previous) {
    const stats = summarize(entries);
    const prior = summarize(previous);
    const signal = stats.count ? rules.find(([, , match]) => match(stats, prior))[0] : 'empty';
    return {stats, prior, signal, sparse: stats.count > 0 && stats.count < 10};
  }

  function shift(week, days) {
    const date = new Date(`${week}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  const api = {summarize, analyze, signals, rules, shift};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.HellLoopAnalysis = api;
})();
