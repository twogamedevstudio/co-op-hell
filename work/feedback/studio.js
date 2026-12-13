;(() => {
  'use strict';

  const {titles, weekOf, asText} = globalThis.HellLoopPolicy;
  const {summarize, analyze, signals, rules, shift} = globalThis.HellLoopAnalysis;
  const actions = {keep:'유지', balance:'밸런스 조정', feature:'기능 추가', fix:'버그 수정', remove:'편성 제외', defer:'보류'};
  const modes = {story:'스토리', endless:'무한', single:'한 판'};
  const targets = {screen:'화면', rule:'규칙', p1:'1P', p2:'2P', win:'승리 조건', lose:'패배 조건'};
  const $ = id => document.getElementById(id);
  const text = (id, value) => { $(id).textContent = value; };
  const pressed = (id, value) => $(id).setAttribute('aria-pressed', String(value));
  function el(tag, cls, ...children) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.append(...children);
    return node;
  }
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
  }
  const badge = key => el('span', `badge ${key}`, signals[key][0]);
  function displayPercent(ratio, cutoffs) {
    const rounded = Math.round(ratio * 1000) / 10;
    const exact = ratio * 100;
    // Match the growth rule's tolerance for an exact 10-point difference.
    if (!cutoffs.includes(rounded) || Math.abs(exact - rounded) <= 1e-12) return rounded;
    let digits = 2;
    while (Number(exact.toFixed(digits)) === rounded) digits++;
    return Number(exact.toFixed(digits));
  }
  function percent(ratio) {
    return ratio == null ? '—' : `${displayPercent(ratio, [10, 40, 60, 70, 80])}%`;
  }
  const rate = (n, total) => total ? percent(n / total) : '—';
  function change(n, p, ratio = false, invert = false) {
    if (n == null || p == null) return {label:'비교 없음', tone:''};
    const d = ratio ? displayPercent(n - p, [10]) : n - p;
    if (d === 0) return {label:'변동 없음', tone:''};
    return {
      label:`${d > 0 ? '+' : '−'}${Math.abs(d)}${ratio ? '%p' : '건'}`,
      tone:(d > 0) !== invert ? 'positive' : 'negative'
    };
  }
  function stamp(iso) {
    return new Date(Date.parse(iso) + 9 * 3600000).toISOString().slice(5, 16).replace('T', ' ').replace('-', '.');
  }
  const start = week => Date.parse(week + 'T00:00:00+09:00');
  const currentWeek = () => weekOf(Date.now());
  const offline = location.protocol === 'file:' || document.documentElement.hasAttribute('data-demo-only');
  let demo = offline || new URLSearchParams(location.search).get('demo') === '1';
  let week = currentWeek();
  let selected, data, previous, games, loading, pending;
  let plan = false, deciding = false, saving = false;
  const drafts = new Map();
  const draftKey = () => `${demo}:${week}:${selected}`;
  const sourceName = () => demo ? '데모 데이터' : '실제 응답';
  const latest = (list, id) => list.filter(d => d.gameId === id).at(-1);
  const localKey = date => `hell-loop.studio.demo.v1:${date}`;

  // Each week: responses, fun approvals, balance approvals, bug reports, wins.
  const samples = [
    ['bellSwing', [46,41,36,1,30], [32,23,21,2,17], ['sword','wand'], [
      ['p2','별이 켜지는 순간에 그물을 펼치니까 처음인데도 손이 딱 맞았어요.'],
      ['screen','작은 화면에서는 저 별이 그네 줄에 가려져요. 별에 테두리를 둘러 주세요.',72,37],
      ['rule','그네를 놓는 타이밍이랑 받는 타이밍이 달라서 둘이 구호를 정했어요.'],
      ['win','연속으로 받았을 때 둘이 같이 볼 수 있는 콤보 숫자가 있으면 좋겠어요.'],
      ['p1','처음엔 끝까지 누르는 줄 알았어요. 금빛일 때 손을 떼라는 표시가 필요해요.'],
      ['lose','한 마리만 더 받으면 됐는데! 마지막에 몇 마리 놓쳤는지도 궁금해요.'],
      ['screen','다시 시작하니 첫 별이 사라지지 않고 남아 있었어요.',64,29]
    ]],
    ['sledGale', [41,28,25,8,19], [36,25,26,2,20], ['shield','bellows'], [
      ['screen','고리 한가운데를 지났는데 숫자가 그대로예요. 두 번째 고리에서만 이랬어요.',68,42],
      ['p2','제동이 끝나도 풀무 소리가 계속 나요. 키에서 손을 떼도 다음 고리까지 들려요.'],
      ['rule','앞사람이 브레이크를 밟는 동안은 뒤에서 쉬어도 되는 건가요?'],
      ['p1','얼음에서 미끄러지는 느낌은 좋은데 다음 고리를 더 일찍 보고 싶어요.'],
      ['win','마지막 고리에서 동시에 눌렀더니 성공음만 두 번 났어요.']
    ]],
    ['duckParade', [37,34,31,0,29], [34,30,25,1,25], ['sword','umbrella'], [
      ['p1','마지막 오리 부를 때 앞에 모여 있던 애들도 돌아봐서 웃었어요.'],
      ['p2','우산을 두 명 다 쓸 수 있게 조금씩 멈춰 가는 게 제일 재밌었어요.'],
      ['rule','구한 오리가 길게 줄을 서서 따라오는 긴 코스도 해 보고 싶어요.'],
      ['screen','비가 옅어지는 지점에서 우산 밖으로 나가도 되는지 헷갈려요.',40,50]
    ]],
    ['witch', [33,25,13,2,9], [27,21,15,1,10], ['sword','wand'], [
      ['lose','세 번째 결계로 넘어갔을 때 남은 시간이 너무 적어요.'],
      ['screen','판이 바뀔 때 초시계가 어디로 갔는지 찾다가 첫 동작을 놓쳤어요.',90,8],
      ['rule','앞에서 실패한 판이 다시 나오니까 연습할 때보다 긴장돼요.'],
      ['win','마지막 봉인을 같이 풀었다는 느낌이 좋아요. 둘 다 성공한 표시도 보고 싶어요.']
    ]],
    ['runeAnvil', [29,9,20,1,20], [25,8,18,1,17], ['sword','wand'], [
      ['p2','룬 위에 한 번 자리 잡고 나면 계속 누르고 기다리기만 해요.'],
      ['p1','고리 맞추기는 처음엔 좋은데 세 번쯤 하면 같은 동작이라 지루해져요.'],
      ['rule','두 사람이 번갈아 치는 판으로 바꾸면 어떨까요? 지금은 혼자 하는 것 같아요.'],
      ['win','성공해도 다음에는 다른 판을 고를 것 같아요.']
    ]],
    ['cakeRally', [24,18,18,0,16], [22,16,15,1,13], ['pan','umbrella'], [
      ['p2','우산으로 받아서 넘길 때 손을 놓는 맛이 있어요.'],
      ['screen','천장까지 올라가면 팬케이크가 배경이랑 섞여요.',43,12]
    ]],
    ['meteorParry', [21,18,11,1,9], [18,14,11,2,8], ['sword','wand'], [
      ['p1','금빛으로 보이자마자 눌러도 늦을 때가 있어요.'],
      ['p2','유성을 붙잡고 있을 때 검사가 준비됐는지도 알 수 있으면 좋겠어요.']
    ]],
    ['gate-1', [18,16,13,1,12], [16,14,11,1,10], ['sword','wand'], [
      ['screen','광차 체력과 남은 시간 숫자가 붙어 있어서 급할 때 바꿔 읽었어요.',89,14],
      ['lose','실패한 구간부터 다시 달리는 연습 모드가 필요해요.']
    ]],
    ['ropeRescue', [14,10,12,0,11], [13,8,10,0,9], ['rope','wand'], [
      ['rule','잡고 놓으라고 말해 주는 쪽이 매번 달라서 좋았어요.'],
      ['p1','줄을 내려서 어디까지 닿을 수 있는지 표시해 주세요.']
    ]],
    ['melodyRelay', [8,7,6,0,5], [3,2,2,0,2], ['sword','wand'], [
      ['p2','긴 음 끝에서 바로 다음 음이 나올 때 박자를 놓쳐요.'],
      ['p1','짧은 음을 칠 때 소리만 듣고도 맞출 수 있었어요.']
    ]],
    ['barrelBalance', [6,4,4,0,4], [4,3,2,0,1], ['barrel','wand'], [
      ['p2','연타가 아니라 한 번만 누르는 거라는 걸 두 번째 판에 알았어요.']
    ]],
    ['blinkSlash', [4,3,3,0,2], [7,4,5,0,4], ['sword','wand'], [
      ['screen','원 뒤에 포털이 열렸는지 이쪽에서 잘 안 보여요.',35,57]
    ]]
  ];

  function sampleWeek(date, index) {
    const entries = [];
    const from = start(date);
    const elapsed = Math.min(Date.now(), start(shift(date, 7)) - 1) - from;
    const created = fraction => new Date(from + Math.floor(elapsed * fraction)).toISOString();
    samples.forEach(([gameId, now, before, forms, captions], g) => {
      const [n, fun, balance, bugs, wins] = index ? before : now;
      for (let i = 0; i < n; i++) {
        // The prime stride exceeds every sample size so each slot occurs once.
        const slot = (i * 53 + g) % n;
        const mode = ['story','single','endless','story','single','story','single'][(i + g) % 7];
        const entry = {
          id:`${date.replaceAll('-', '')}-0000-4000-8000-${String(entries.length + 1).padStart(12, '0')}`,
          gameId, forms, mode:gameId === 'gate-1' && mode === 'single' ? 'story' : mode,
          seconds:14 + (i * 7 + g) % 15, outcome:slot < wins ? 'win' : 'lose',
          online:(i + g) % 3 === 1, build:index ? 'de00000000000001' : 'de00000000000002',
          createdAt:created(1 - (i + (g + 1) / 16) / n),
          votes:{fun:(i * 19 + g) % n < fun, balance:(slot + 2) % n < balance, stable:i >= bugs},
          captions:[]
        };
        if (i < captions.length) {
          const [target, body, x, y] = captions[(i + index) % captions.length];
          entry.captions.push(target === 'screen' ? {target, text:body, x, y} : {target, text:body});
        }
        entry.text = asText(entry);
        entries.push(entry);
      }
    });
    entries.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    let decisions = [
      {week:date, gameId:'witch', action:'defer', revision:1, createdAt:created(.35), note:'결계 진입 때 남은 시간과 실패 구간을 나눠 확인한다.'},
      {week:date, gameId:'duckParade', action:'feature', revision:1, createdAt:created(.55), note:'오리 행렬이 길어지는 보너스 코스를 한 판 모드에서 시범 제작한다.'},
      {week:date, gameId:'witch', action:'balance', revision:2, createdAt:created(.8), note:'세 번째 결계 전환 시간을 제외한 시안을 만들고 첫 도전 팀으로 다시 확인한다.'}
    ];
    try {
      const stored = localStorage.getItem(localKey(date));
      if (stored) decisions = JSON.parse(stored);
    } catch {
      return {week:date, entries, decisions, readOnly:true};
    }
    return {week:date, entries, decisions};
  }

  async function request(path, payload) {
    const headers = {'X-Loop-Studio':'1'};
    if (payload) headers['Content-Type'] = 'application/json';
    const response = await fetch(path, {headers, method:payload ? 'POST' : 'GET',
      body:JSON.stringify(payload), mode:'same-origin', cache:'no-store', redirect:'error'});
    if (!response.ok) throw response.status;
    return response.json();
  }

  function showState(title, body, login = false) {
    $('report').hidden = $('plan').hidden = true;
    $('state').hidden = false;
    text('state-title', title);
    text('state-body', body);
    $('login').hidden = !login;
    $('sample').hidden = demo;
    $('retry').hidden = !body;
  }

  function notice(message = '') {
    $('notice').hidden = !message;
    text('notice', message);
  }

  function failure(code) {
    data = previous = games = null;
    $('export').disabled = true;
    text('plan-total', '');
    if (code === 401) showState('스튜디오 로그인이 필요합니다', '실제 응답과 결정 기록은 개발자만 열람할 수 있습니다.', true);
    else if (code === 403) showState('열람 권한이 없습니다', '스튜디오 관리자에게 계정 권한을 확인해 주세요.');
    else showState('자료를 불러오지 못했습니다', '연결과 데이터 상태를 확인한 뒤 다시 시도해 주세요.');
  }

  function heading() {
    pressed('report-tab', !plan);
    pressed('plan-tab', plan);
    pressed('demo', demo);
    pressed('live', !demo);
    text('title', plan ? '업데이트 계획' : '주간 리포트');
    text('source', sourceName());
    $('source').className = demo ? 'sample' : 'actual';
    text('caption', demo ? '예시 응답과 결정입니다. 변경은 이 브라우저의 데모에만 저장됩니다.'
      : '제출된 응답 기준입니다. 전체 플레이 기록과는 다릅니다.');
    text('dates', `${week.replaceAll('-', '.')} – ${shift(week, 6).slice(5).replace('-', '.')}`);
    $('prev').disabled = demo && week < currentWeek();
    $('next').disabled = week >= currentWeek();
    $('today').disabled = week === currentWeek();
  }

  async function load(conflict = false) {
    const token = loading = {};
    data = previous = games = null;
    notice();
    heading();
    text('plan-total', '');
    $('export').disabled = true;
    showState('주간 자료를 불러오는 중…', '');
    const prior = shift(week, -7);
    try {
      const offset = week === currentWeek() ? 0 : 1;
      const [current, last] = demo
        ? [sampleWeek(week, offset), offset ? {entries:[]} : sampleWeek(prior, 1)]
        : await Promise.all([week, prior].map(w => request(`/api/review?week=${w}`)));
      if (loading !== token) return;
      data = current;
      previous = last;
      games = Object.keys(titles).map(id => {
        const entries = data.entries.filter(e => e.gameId === id);
        return {id, entries, ...analyze(entries, previous.entries.filter(e => e.gameId === id))};
      });
      selected ??= games.reduce((a, b) => a.stats.count >= b.stats.count ? a : b).id;
      $('export').disabled = !data.entries.length && !data.decisions.length;
      render();
      if (conflict) {
        notice('다른 결정이 먼저 등록되어 최신 기록을 불러왔습니다. 초안과 이력을 비교한 뒤 다시 확정하세요.');
        $('notice').scrollIntoView({block:'nearest'});
      } else if (data.readOnly) notice('브라우저 저장소를 읽을 수 없어 데모 결정은 열람만 가능합니다.');
    } catch (error) {
      if (token === loading) failure(error);
    }
  }

  function navigate(date, source = demo) {
    week = date;
    demo = source;
    selected = null;
    deciding = plan = false;
    $('query').value = $('filter').value = '';
    $('sort').value = 'count';
    resetInbox();
    load();
  }

  function render() {
    heading();
    const n = new Set(data.decisions.map(d => d.gameId)).size;
    text('plan-total', n);
    $('state').hidden = true;
    $('report').hidden = plan;
    $('plan').hidden = !plan;
    if (plan) return renderPlan(n);
    if (!data.entries.length) {
      showState('아직 제출된 응답이 없습니다', '다른 주를 선택하거나 새 응답이 들어온 뒤 다시 불러오세요.');
      return;
    }
    metrics();
    ranking();
    detail();
  }

  function metrics() {
    const stats = summarize(data.entries), prior = summarize(previous.entries);
    if (week === currentWeek() && prior.count) {
      $('caption').append(el('br'), '이번 주는 현재까지의 응답·제보를 전주 전체와 비교합니다.');
    }
    const tiles = [
      ['count','messages','응답 수'], ['fun','fun','재미 긍정'],
      ['balance','balance','밸런스 긍정'], ['bugs','bug','버그 제보']
    ];
    $('metrics').replaceChildren(...tiles.map(([key, symbol, label]) => {
      const n = stats[key], p = prior[key], ratio = key === 'fun' || key === 'balance';
      const delta = change(n, prior.count ? p : null, ratio, key === 'bugs');
      const diff = el('span', `delta ${delta.tone}`, delta.label);
      const value = ratio ? percent(n) : n;
      const strong = el('strong', '', ratio ? value.slice(0, -1) : value, el('small', '', ratio ? '%' : '건'));
      const tile = el('article', 'metric ' + key, el('div', 'row', icon(symbol), label),
        el('div', 'value', strong, diff));
      if (key === 'count') {
        const days = Array(7).fill(0);
        for (const e of data.entries) days[Math.floor((Date.parse(e.createdAt) - start(week)) / 86400000)]++;
        const chart = el('div', 'daily');
        const max = Math.max(...days);
        days.forEach((count, i) => {
          const bar = el('i');
          bar.style.height = `${100 * count / max}%`;
          const col = el('span', '', bar);
          col.title = `${'월화수목금토일'[i]}요일 ${count}건`;
          col.setAttribute('aria-label', col.title);
          chart.append(col);
        });
        tile.append(chart, el('p', '', `응답 게임 ${games.filter(g => g.stats.count).length}종 · 캡션 ${stats.captions}개`));
      } else {
        const track = el('div', 'track'), fill = el('i');
        fill.style.width = percent(ratio ? n : n / stats.count);
        track.append(fill);
        if (prior.count) {
          const marker = el('b');
          marker.style.left = percent(ratio ? p : p / prior.count);
          track.append(marker);
        }
        tile.append(track, el('p', '', ratio ? `전주 ${percent(p)}` : `응답의 ${rate(n, stats.count)} · 전주 ${prior.count ? p + '건' : '—'}`));
      }
      return tile;
    }));
  }

  function ranking() {
    const search = $('query').value.trim().toLowerCase();
    const key = $('sort').value, filter = $('filter').value;
    const score = ({stats:s, prior:p}) => {
      if (key === 'growth') return s.fun != null && p.fun != null ? s.fun - p.fun : -2;
      return key === 'fun' || key === 'balance' ? -(s[key] ?? 2) : s[key];
    };
    const rows = games.filter(g => (!filter || g.signal === filter) && titles[g.id].toLowerCase().includes(search))
      .sort((a, b) => score(b) - score(a) || b.stats.count - a.stats.count);
    text('game-count', rows.length);
    $('no-match').hidden = rows.length > 0;
    $('ranking-body').replaceChildren(...rows.map(({id, stats:s, prior:p, signal}, i) => {
      const button = el('button', 'game', titles[id]);
      if (latest(data.decisions, id)) button.append(el('b', '', ' ✓'));
      button.setAttribute('aria-pressed', String(selected === id));
      const name = el('td', '', button, badge(signal));
      const fun = el('td', '', percent(s.fun));
      if (p.count && s.count) {
        const delta = change(s.fun, p.fun, true);
        fun.append(el('small', delta.tone, delta.label));
      }
      const row = el('tr', selected === id ? 'selected' : '',
        el('td', '', i + 1), name, el('td', '', s.count), fun,
        el('td', '', percent(s.balance)), el('td', s.bugs ? 'negative' : '', s.count ? s.bugs : '—'), el('td', '', badge(signal)));
      row.onclick = () => choose(id, false);
      return row;
    }));
  }

  function resetInbox() {
    $('target').value = '';
    $('bugs-only').checked = false;
  }

  function choose(id, edit) {
    selected = id;
    deciding = edit;
    resetInbox();
    if (plan) {
      plan = false;
      $('query').value = $('filter').value = '';
      render();
    } else {
      ranking();
      detail();
    }
    $('detail').focus({preventScroll:true});
    $('detail').scrollIntoView({block:'nearest'});
  }

  function distribution(segments, total) {
    const bar = el('div', 'stack'), legend = el('div', 'legend');
    for (const [i, [label, n]] of segments.entries()) {
      const piece = el('i', `segment s${i}`);
      piece.style.width = rate(n, total);
      bar.append(piece);
      legend.append(el('span', `s${i}`, `${label} ${n}`));
    }
    return el('div', '', bar, legend);
  }

  function tendencies({stats:s, entries}) {
    $('tendencies').replaceChildren();
    if (!s.count) return;
    const groups = [
      ...Object.entries(modes).map(([mode, label]) => [label, summarize(entries.filter(e => e.mode === mode))]),
      ['승리', summarize(entries.filter(e => e.outcome === 'win'))],
      ['패배', summarize(entries.filter(e => e.outcome === 'lose'))]
    ];
    const charts = el('div', 'charts',
      distribution(groups.slice(0, 3).map(([label, g]) => [label, g.count]), s.count),
      distribution([['승리', s.wins], ['패배', s.count - s.wins]], s.count));
    const grid = el('div', 'cross', ...['구분','응답','재미','밸런스','버그'].map(t => el('b', '', t)));
    for (const [label, g] of groups) {
      grid.append(...[label, g.count, percent(g.fun), percent(g.balance), g.count ? g.bugs : '—'].map(t => el('span', '', t)));
    }
    $('tendencies').append(charts, el('details', '', el('summary', '', `응답자 경향 · 온라인 ${s.online}건 / 한 기기 ${s.count - s.online}건`),
      grid, el('p', '', '제출한 응답만 집계합니다. 전체 이용자의 모드 선호나 승률이 아닙니다.')));
  }

  function detail() {
    const game = games.find(g => g.id === selected);
    const {stats:s, prior:p, signal, sparse} = game;
    text('game-title', titles[selected]);
    text('position', `응답 ${s.count}건`);
    const reason = el('div', 'row', badge(signal));
    if (sparse && signal !== 'sparse') reason.append(badge('sparse'));
    if (s.count) {
      const evidence = {
        fix:`제보 ${s.bugs}건 · 응답의 ${rate(s.bugs, s.count)}`,
        balance:`밸런스 긍정 ${percent(s.balance)}`,
        sparse:`응답 ${s.count}건 / 기준 10건`,
        remove:`재미 긍정 ${percent(p.fun)} → ${percent(s.fun)}`,
        growth:`재미 긍정 ${percent(s.fun)} · ${change(s.fun, p.fun, true).label}`
      };
      reason.append(el('strong', '', evidence[signal] || `재미 긍정 ${percent(s.fun)}`));
    }
    $('recommend').replaceChildren(reason, el('p', '', signals[signal][1]));
    tendencies(game);
    text('inbox-count', s.captions);
    const decision = latest(data.decisions, selected);
    text('chosen', decision ? actions[decision.action] : '');
    pressed('inbox-tab', !deciding);
    pressed('decision-tab', deciding);
    $('inbox').hidden = deciding;
    $('decisions').hidden = !deciding;
    if (deciding) editor();
    else inbox();
  }

  function inbox() {
    const chosen = $('target').value;
    const entries = games.find(g => g.id === selected).entries.slice().reverse();
    const results = entries.filter(e => !$('bugs-only').checked || !e.votes.stable);
    const notes = results.flatMap(e => e.captions);
    const options = Object.entries(targets).map(([key, label]) =>
      new Option(`${label} · ${notes.filter(c => c.target === key).length}`, key));
    $('target').replaceChildren(new Option(`모든 캡션 · ${notes.length}`, ''), ...options,
      new Option(`응답 원문 · ${results.length}`, 'raw'));
    $('target').value = chosen;
    const messages = [];
    for (const entry of results) {
      const {votes, captions, createdAt, mode, outcome} = entry;
      const visible = chosen ? captions.filter(c => c.target === chosen) : captions;
      if (chosen !== 'raw' && !visible.length && !($('bugs-only').checked && !chosen)) continue;
      const meta = el('div', 'meta', `${modes[mode]} · ${outcome === 'win' ? '승리' : '패배'} · ${entry.online ? '온라인' : '한 기기'}`);
      if (!votes.stable) meta.append(el('b', 'negative', '버그 제보'));
      meta.append(el('time', '', stamp(createdAt)));
      const card = el('article', 'message', meta);
      const raw = el('p', 'raw', entry.text);
      if (chosen === 'raw') card.append(raw);
      else {
        for (const c of visible) {
          const tag = el('span', 'tag ' + c.target, targets[c.target]);
          if (c.target === 'screen') tag.append(el('small', '', `${c.x}%, ${c.y}%`));
          card.append(el('div', 'comment', tag, el('p', '', c.text)));
        }
        if (!visible.length) card.append(el('p', '', '캡션 없이 제보한 응답입니다.'));
        card.append(el('details', '', el('summary', '', `응답 원문 · 재미 ${votes.fun ? '긍정' : '부정'} / 밸런스 ${votes.balance ? '긍정' : '부정'}`), raw));
      }
      messages.push(card);
    }
    $('messages').replaceChildren(...(messages.length ? messages : [el('p', 'empty', '해당하는 캡션이나 응답이 없습니다.')]));
  }

  function record(d) {
    return el('article', 'record', el('div', 'row', el('b', '', actions[d.action]),
      el('time', '', `${stamp(d.createdAt)} · v${d.revision}`)), el('p', '', d.note));
  }

  function editor() {
    const history = data.decisions.filter(d => d.gameId === selected).reverse();
    $('history').replaceChildren();
    if (history.length) $('history').append(el('h3', '', '현재 결정'), record(history[0]));
    if (history.length > 1) $('history').append(el('details', '',
      el('summary', '', `이전 결정 ${history.length - 1}건`), ...history.slice(1).map(record)));
    const draft = drafts.get(draftKey());
    $('editor').reset();
    if (draft?.action) $('editor').elements.action.value = draft.action;
    $('note').value = draft?.note || '';
    validate();
  }

  function validate() {
    const action = $('editor').elements.action.value;
    const note = $('note').value;
    text('length', `${note.length} / 300`);
    $('review').disabled = !action || !note.trim() || data.readOnly;
    drafts.set(draftKey(), {note, action});
  }

  function review(event) {
    event.preventDefault();
    const current = latest(data.decisions, selected);
    const {action, note} = drafts.get(draftKey());
    pending = {week, gameId:selected, action, note:note.trim(), revision:current?.revision ?? 0};
    text('confirm-context', `${sourceName()} · ${$('dates').textContent} · ${titles[selected]}`);
    text('confirm-action', `${current ? actions[current.action] : '미결정'} → ${actions[action]}`);
    text('confirm-note', pending.note);
    text('confirm-info', (demo ? '이 브라우저의 데모에만 기록합니다.' : '스튜디오의 실제 업데이트 계획에 기록합니다.') + ' 게임은 자동으로 변경되지 않습니다.');
    $('save-error').hidden = true;
    $('confirm').showModal();
  }

  async function commit() {
    saving = true;
    $('commit').disabled = true;
    try {
      if (demo) {
        const fresh = sampleWeek(week, week === currentWeek() ? 0 : 1);
        if (fresh.readOnly) throw new Error();
        if ((latest(fresh.decisions, selected)?.revision ?? 0) !== pending.revision) throw 409;
        fresh.decisions.push({...pending, revision:pending.revision + 1, createdAt:new Date().toISOString()});
        localStorage.setItem(localKey(week), JSON.stringify(fresh.decisions));
        data.decisions = fresh.decisions;
      } else {
        const {decision} = await request('/api/decision', pending);
        data.decisions.push(decision);
      }
      drafts.delete(draftKey());
      $('confirm').close();
      render();
      notice(`${titles[selected]} · ${actions[pending.action]} 결정을 ${demo ? '데모 ' : ''}업데이트 계획에 기록했습니다.`);
      $('history').scrollIntoView({block:'nearest'});
    } catch (error) {
      if (error === 409) {
        $('confirm').close();
        await load(true);
      } else if (error === 401 || error === 403) {
        $('confirm').close();
        failure(error);
      } else {
        text('save-error', demo ? '브라우저 저장소에 기록하지 못했습니다. 저장 권한과 여유 공간을 확인하세요.'
          : '기록 여부를 확인할 수 없습니다. 취소한 뒤 새로고침하여 이력을 확인하세요.');
        $('save-error').hidden = false;
      }
    } finally {
      $('commit').disabled = saving = false;
    }
  }

  function renderPlan(n) {
    text('plan-count', n);
    const rows = [];
    const seen = new Set();
    for (const d of data.decisions.slice().reverse()) {
      if (seen.has(d.gameId)) continue;
      seen.add(d.gameId);
      const edit = el('button', '', '이력 · 수정', icon('next'));
      edit.onclick = () => choose(d.gameId, true);
      rows.push(el('div', 'plan-row', el('h3', '', titles[d.gameId]), record(d), edit));
    }
    $('plan-list').replaceChildren(...(rows.length ? rows : [el('p', 'empty', '아직 결정이 없습니다. 게임을 선택하고 개발자 결정에서 기록하세요.')]));
  }

  function download(format) {
    const one = $('scope').value === 'one';
    const include = item => !one || item.gameId === selected;
    const entries = data.entries.filter(include);
    const decisions = data.decisions.filter(include);
    const summary = games.filter(g => !one || selected === g.id).map(({id, signal, sparse, stats, prior}) =>
      ({gameId:id, title:titles[id], signal:signals[signal][0], sparse, stats, prior}));
    const source = demo ? 'demo' : 'live';
    const header = `${sourceName()} · ${$('dates').textContent} (KST) · ${one ? titles[selected] : '전체 게임'}\n결정·응답 시각은 UTC(Z) 기준입니다.`;
    const body = format === 'json' ? JSON.stringify({source, week, summary, decisions, entries}, null, 2)
      : [header, '게임별 분석 · 제출 응답 기준',
        ...summary.map(({title, signal, stats:s, prior:p}) =>
          `${title} [${signal}] 응답 ${s.count}건 / 재미 ${percent(s.fun)} (${change(s.fun, p.fun, true).label}) / 밸런스 ${percent(s.balance)} / 버그 ${s.bugs}건`),
        `결정 이력 ${decisions.length}건`,
        ...decisions.map(d => `${d.createdAt} · ${titles[d.gameId]} · v${d.revision} ${actions[d.action]}\n${d.note}`),
        `응답 원문 ${entries.length}건`, ...entries.map(e => `${e.createdAt}\n${e.text}`)].join('\n\n');
    const link = el('a');
    link.href = URL.createObjectURL(new Blob([body], {type:format === 'json' ? 'application/json' : 'text/plain;charset=utf-8'}));
    link.download = `feedback-${source}-${week}-${one ? selected : 'all'}.${format}`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
    $('download').close();
  }

  for (const [key, [label]] of Object.entries(signals)) $('filter').append(new Option(label, key));
  for (const [key, description] of rules) $('rule-list').append(el('li', '', badge(key), description));
  for (const [key, label] of Object.entries(actions)) {
    const radio = el('input');
    Object.assign(radio, {type:'radio', name:'action', value:key, required:true});
    $('actions').append(el('label', '', radio, label));
  }
  for (const button of document.querySelectorAll('.close')) button.onclick = () => {
    if (!saving) button.closest('dialog').close();
  };
  $('live').hidden = $('sample').hidden = offline;
  $('demo').disabled = offline;
  $('live').onclick = () => navigate(currentWeek(), false);
  $('demo').onclick = $('sample').onclick = () => navigate(currentWeek(), true);
  $('prev').onclick = () => navigate(shift(week, -7));
  $('next').onclick = () => navigate(shift(week, 7));
  $('today').onclick = () => navigate(currentWeek());
  $('refresh').onclick = $('retry').onclick = () => load();
  $('report-tab').onclick = $('go-report').onclick = () => { plan = false; data ? render() : heading(); };
  $('plan-tab').onclick = () => { plan = true; data ? render() : heading(); };
  $('criteria').onclick = () => $('rules').showModal();
  $('query').oninput = $('filter').onchange = $('sort').onchange = ranking;
  $('back').onclick = () => { $('query').focus(); $('ranking').scrollIntoView(); };
  $('inbox-tab').onclick = () => { deciding = false; detail(); };
  $('decision-tab').onclick = () => { deciding = true; detail(); };
  $('target').onchange = $('bugs-only').onchange = inbox;
  $('editor').oninput = validate;
  $('editor').onsubmit = review;
  $('confirm').oncancel = event => { if (saving) event.preventDefault(); };
  $('commit').onclick = commit;
  $('export').onclick = () => {
    text('download-info', `${sourceName()} · ${$('dates').textContent} · 총 ${data.entries.length}건`);
    text('selected-option', titles[selected]);
    $('scope').value = 'all';
    $('download').showModal();
  };
  $('json').onclick = () => download('json');
  $('txt').onclick = () => download('txt');
  load();
})();
