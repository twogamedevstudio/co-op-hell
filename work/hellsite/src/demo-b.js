(() => {
  'use strict';

  const cream = '#ffeeda', purple = '#bc8af1';
  const mint = '#91f0cb', gold = '#ffc985', rose = '#ff9ebc';
  const empty = Object.freeze({});
  const weapons = [{id:'sword', name:'검'}, {id:'wand', name:'지팡이'}];
  const rooms = ['광산', '대장간', '지하 감옥'];
  const requirements = [3, 3, 2];
  const bounds = (value, lower, upper) => Math.max(lower, Math.min(upper, value));
  const tools = ['SPACE', 'ENTER'];
  const strength = form => bounds(Number(form.level) || 0, 0, 3);

  function fill(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function panel(ctx, x, y, w, h, color, border, radius = 13) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = color;
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function line(ctx, points, color, width = 2) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function text(ctx, value, x, y, color = cream, size = 21, align = 'center') {
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.font = '700 ' + size + 'px "Malgun Gothic", "Noto Sans KR", sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }

  function gem(ctx, x, y, size, color) {
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size * .72, y - size * .10);
    ctx.lineTo(x + size * .52, y + size * .69);
    ctx.lineTo(x - size * .52, y + size * .69);
    ctx.lineTo(x - size * .72, y - size * .10);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    line(ctx, [[x, y - size * .86], [x - size * .25, y + size * .46], [x + size * .50, y + size * .49]], '#fff6d7aa');
  }

  function scenery(ctx, stage, elapsed, boss) {
    const tones = [
      ['#392553', '#221c40', '#3b2c59'],
      ['#58314a', '#2e1d38', '#65414b'],
      ['#352956', '#211b3b', '#4a375d']
    ][stage];
    const background = ctx.createLinearGradient(0, 0, 0, 540);
    background.addColorStop(0, tones[0]);
    background.addColorStop(.7, tones[1]);
    background.addColorStop(1, '#171528');
    fill(ctx, 0, 0, 960, 540, background);

    for (let i = 0; i < 9; i++) {
      const x = i * 129 - 46, y = 72 + i % 3 * 15;
      ctx.beginPath();
      ctx.moveTo(x, 460);
      ctx.lineTo(x, y + 95);
      ctx.quadraticCurveTo(x + 27, y + 25, x + 56, y);
      ctx.quadraticCurveTo(x + 88, y + 29, x + 111, y + 95);
      ctx.lineTo(x + 111, 460);
      ctx.fillStyle = tones[2];
      ctx.fill();
      ctx.strokeStyle = '#ab83c235';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    for (let y = 339; y < 489; y += 33) {
      line(ctx, [[0, y], [960, y]], '#67577837');
      for (let x = (y % 2 ? 40 : -30); x < 995; x += 99) {
        line(ctx, [[x, y], [x - 14, y + 31]], '#67577837');
      }
    }
    for (let i = 0; i < 24; i++) {
      const x = 13 + (i * 83) % 939;
      const y = 22 + (i * 47) % 471 + Math.sin(elapsed * 1.6 + i) * 8;
      gem(ctx, x, y, i % 5 === 0 ? 3 : 1.6, '#dcc5fb66');
    }
    if (stage === 0) {
      for (let i = 0; i < 3; i++) {
        gem(ctx, 61 + i * 24, 339 - i * 6, 18 + i * 5, '#9d70d5');
        gem(ctx, 900 - i * 23, 375 + i * 5, 13 + i * 6, '#ae83e9');
      }
    }
    if (stage === 1) {
      for (const x of [95, 865]) {
        panel(ctx, x - 32, 226, 64, 138, '#5f3a55', '#b76c75');
        panel(ctx, x - 23, 255, 46, 90, '#2d2036', '#d0948b');
        gem(ctx, x, 295 + Math.sin(elapsed * 7) * 4, 15, gold);
      }
    }
    if (stage === 2) {
      for (const x of [35, 112, 848, 924]) {
        line(ctx, [[x, 205], [x, 382]], '#9877b77d', 12);
      }
    }
    if (boss) {
      const glow = ctx.createRadialGradient(480, 141, 10, 480, 141, 169);
      glow.addColorStop(0, '#ce89f899');
      glow.addColorStop(1, '#ce89f800');
      fill(ctx, 295, 0, 370, 299, glow);
    }
  }

  function model(ctx, id, x, y, size, params = {}) {
    if (window.HellDemoArt?.draw) {
      window.HellDemoArt.draw(ctx, id, x, y, size, params);
      return;
    }
    gem(ctx, x, y - size * .38, size * .30, params.player === 1 ? mint : gold);
  }

  function laneMove(input) {
    return input.up || input.left ? -1 : input.down || input.right ? 1 : 0;
  }

  function track(state, input) {
    state.lane = bounds(state.lane + laneMove(input), 0, 2);
    return state.lane === state.target;
  }

  function meters(ctx, complete, needed, y = 408) {
    for (let i = 0; i < needed; i++) {
      gem(ctx, 480 + (i - (needed - 1) / 2) * 32, y,
        i < complete ? 12 : 8, i < complete ? gold : '#8263a4');
    }
  }

  function nextTarget(state) {
    const previous = state.target;
    state.target = (previous + (state.random() < .50 ? 1 : 2)) % 3;
  }

  function buildMine(mode, forms, random, needed, boss) {
    const payloads = [
      {rule:'수정 선로', target:'수정', description:'2P가 선로를 고정하면 1P가 수정을 쳐서 수레에 실어라.'},
      {rule:'제동 봉인', target:'봉인함', description:'1P가 제동을 걸고 2P가 표시된 선로의 상자를 봉인하라.'},
      {rule:'견인 운송', target:'광석 통', description:'2P가 선로를 먼저 맞추면 1P가 힘을 모아 광석 통을 견인하라.'}
    ];
    const mission = payloads[mode];
    const state = {random, target:Math.floor(random() * 3), lane:1, complete:0, phase:'aim', lockAge:0, charge:0, flash:0, elapsed:0};
    const lanes = [238, 288, 338];

    function finishLoad() {
      state.complete++;
      state.phase = 'aim';
      state.lockAge = 0;
      state.charge = 0;
      state.flash = .38;
      nextTarget(state);
    }

    return {
      rule:mission.rule,
      verb:mission.description,
      duration:29,
      progress:() => state.complete / needed,
      cues() {
        if (mode === 1) return ['SPACE 유지 · 광차 제동', '↑↓ · 빛나는 분기 선택 / ENTER 봉인'];
        if (state.phase === 'aim') return ['선로가 잠길 때까지 대기', '↑↓ · 빛나는 분기 선택 / ENTER 고정'];
        if (state.lockAge < .42) return ['광차가 작업 위치로 이동 중', '선로 고정 완료'];
        return [mode === 2 ? 'SPACE 유지 · 견인' : 'SPACE · 수정 채굴', '잠긴 선로에서 운송 대기'];
      },
      tick(dt, {p1=empty,p2=empty} = {}) {
        if (state.complete >= needed) return 'win';
        state.elapsed += dt;
        state.flash = Math.max(0, state.flash - dt);
        const aligned = state.phase === 'aim' ? track(state,p2) : true;
        if (state.flash) return;
        if (mode === 1) {
          state.charge = p1.held ? Math.min(1, state.charge + dt * (2.8 + strength(forms[0]) * .25)) : 0;
          if (aligned && state.charge >= 1 && p2.action) finishLoad();
        } else if (state.phase === 'aim') {
          if (aligned && p2.action) state.phase = 'load';
        } else {
          state.lockAge += dt;
          if (state.lockAge < .42) return;
          if (mode === 2) {
            state.charge = p1.held ? Math.min(1, state.charge + dt * (1.65 + strength(forms[0]) * .22)) : Math.max(0, state.charge - dt * 2);
            if (state.charge >= 1) finishLoad();
          } else if (p1.action) {
            finishLoad();
          }
        }
        return state.complete === needed ? 'win' : undefined;
      },
      draw(ctx) {
        scenery(ctx, 0, state.elapsed, boss);
        const lift = boss ? 23 : 0;
        panel(ctx, 239, 198 + lift, 480, 166, '#2b203eea', '#785ba6');
        lanes.forEach((laneY, i) => {
          const y = laneY - 12 + lift;
          const active = i === state.lane, destination = i === state.target;
          line(ctx, [[282, y - 7], [674, y - 7]], active ? mint : '#7d719e', 4);
          line(ctx, [[282, y + 7], [674, y + 7]], active ? mint : '#7d719e', 4);
          for (let x = 307; x < 625; x += 31) line(ctx, [[x, y - 10], [x, y + 10]], '#d3af8775', 3);
          text(ctx, ['상', '중', '하'][i], 266, y, destination ? gold : '#c5b5d1', 14);
          if (destination) {
            gem(ctx, 653, y - 2, 16, gold);
            text(ctx, mission.target, 612, y - 16, gold, 13);
          }
        });
        const cartY = lanes[state.lane] - 13 + lift;
        const cartX = 350 + 205 * Math.min(1, mode === 1 ? state.charge : state.lockAge / .42);
        panel(ctx, cartX - 30, cartY - 22, 61, 21, '#845b91', '#d8abc4', 5);
        for (const offset of [-18,18]) panel(ctx, cartX + offset - 6, cartY - 3, 12, 12, '#342b45', '#a392ad', 6);
        if (state.charge) {
          panel(ctx, 392, 378 + lift, 176, 12, '#271c31', '#a785a2', 6);
          panel(ctx, 394, 380 + lift, 172 * state.charge, 8, gold, null, 4);
        }
        if (state.flash) text(ctx, '수송 완료!', 480, 174 + lift, gold, 25);
        model(ctx, forms[0].id, 151, 379, 93, {player:0,time:state.elapsed,action:state.charge || state.flash * 2});
        model(ctx, forms[1].id, 810, 379, 93, {player:1,time:state.elapsed,moving:state.phase==='aim',action:state.phase==='load'});
        meters(ctx, state.complete, needed, boss ? 435 : 475);
      }
    };
  }

  function buildForge(mode, forms, random, needed, boss) {
    const patterns = [
      {rule:'열기 단조', description:'2P가 알맞은 화로를 달구면 1P가 뜨거운 금속을 두드려라.'},
      {rule:'역순 담금질', description:'1P가 금속을 고정한 다음 2P가 알맞은 물통에 담금질하라.'},
      {rule:'공명 세공', description:'같은 금속에 1P가 먼저 각인하고 2P가 공명을 새겨라.'}
    ];
    const mission = patterns[mode];
    const state = {random,target:Math.floor(random()*3),lane:1,heat:0,hot:0,complete:0,phase:'ready',flash:0,elapsed:0};
    const stations = ['달', '별', '왕관'];
    const benchX = [315,480,645];

    function readyStrike() {
      state.complete++;
      state.heat = 0;
      state.hot = 0;
      state.phase = 'ready';
      state.flash = .38;
      nextTarget(state);
    }

    return {
      rule:mission.rule,
      verb:mission.description,
      duration:32,
      progress:() => state.complete / needed,
      cues() {
        if (mode === 1) return ['SPACE 유지 · 금속 고정', '←→ · 표시된 물통 / ENTER 담금질'];
        if (mode === 2) return state.phase === 'ready'
          ? ['같은 문장이 선택되면 SPACE로 각인', '←→ · 도면과 같은 받침대 선택']
          : ['각인 전달 · 2P 대기', 'ENTER · 두 번째 각인'];
        return [state.heat >= 1 ? '지금 SPACE · 단조' : '금빛 열기가 차면 SPACE', '←→ · 표시된 화로 / ENTER 유지'];
      },
      tick(dt, {p1=empty,p2=empty} = {}) {
        if (state.complete >= needed) return 'win';
        state.elapsed += dt;
        state.flash = Math.max(0, state.flash - dt);
        if (state.flash) return;
        const aligned = state.phase === 'ready' ? track(state,p2) : true;
        if (mode === 0) {
          state.heat = aligned && p2.held ? Math.min(1, state.heat + dt * (1.8 + strength(forms[1]) * .25)) : Math.max(0, state.heat - dt * 1.15);
          state.hot = state.heat >= 1 ? state.hot + dt : 0;
          if (state.hot > 1.15 + strength(forms[0]) * .2) {
            state.heat = .42;
            state.hot = 0;
          } else if (state.heat >= 1 && p1.action) {
            readyStrike();
          }
        }
        if (mode === 1) {
          state.heat = p1.held ? Math.min(1, state.heat + dt * (2.55 + strength(forms[0]) * .24)) : 0;
          if (aligned && state.heat >= 1 && p2.action) readyStrike();
        }
        if (mode === 2) {
          if (state.phase === 'ready') {
            if (aligned && p1.action) state.phase = 'resonate';
          } else if (p2.action) readyStrike();
        }
        return state.complete === needed ? 'win' : undefined;
      },
      draw(ctx) {
        scenery(ctx, 1, state.elapsed, boss);
        const lift = boss ? 19 : 0;
        const target = state.target;
        panel(ctx, 267, 208 + lift, 426, 165, '#352448', '#b888a5');
        text(ctx, stations[target] + (mode === 1 ? ' 물통' : ' 도면'), 480, 228 + lift, gold, 20);
        benchX.forEach((x, i) => {
          const color = i === target ? gold : '#aa8dae';
          panel(ctx, x - 30, 264 + lift, 60, 66, '#21182f', i === state.lane ? mint : '#8d6485', 8);
          if (mode === 1) {
            panel(ctx, x - 22, 285 + lift, 44, 33, '#755579', '#bb9cbb', 6);
            line(ctx, [[x - 18, 293 + lift], [x + 18, 293 + lift]], mint, 3);
          } else {
            line(ctx, [[x - 22, 296 + lift], [x + 22, 296 + lift]], '#b48eaa', 10);
            line(ctx, [[x - 11, 313 + lift], [x + 14, 313 + lift]], '#b48eaa', 12);
          }
          gem(ctx, x, 280 + lift, i === target ? 11 : 7, color);
          text(ctx, stations[i], x, 345 + lift, color, 15);
        });
        if (mode !== 2) {
          panel(ctx, 374, 382 + lift, 212, 14, '#2c1d36', '#b489aa', 6);
          if (state.heat) panel(ctx, 376, 384 + lift, 208 * state.heat, 10, state.heat >= 1 ? gold : rose, null, 5);
        } else {
          text(ctx, state.phase === 'ready' ? '각인 준비' : '공명 입력!', 480, 386 + lift, gold, 16);
        }
        if (state.flash) text(ctx, '제작 완료!', 480, 177 + lift, gold, 25);
        model(ctx, forms[0].id, 170, 388, 101, {player:0,time:state.elapsed,action:state.phase!=='ready'||state.flash>0});
        model(ctx, forms[1].id, 792, 388, 101, {player:1,time:state.elapsed,action:state.heat || state.flash * 2});
        meters(ctx, state.complete, needed, boss ? 437 : 475);
      }
    };
  }

  function buildPrison(mode, forms, random, needed, boss) {
    const missions = [
      {rule:'발판과 자물쇠', description:'1P가 발판을 누르는 동안 2P가 반대편 자물쇠를 열어라.'},
      {rule:'등불과 쇠사슬', description:'2P가 등불을 지키는 동안 1P가 드러난 쇠사슬을 끊어라.'},
      {rule:'쌍문장 봉인', description:'두 사람이 각자의 문장에 올라 차례로 입력해 봉인을 풀어라.'}
    ];
    const mission = missions[mode];
    const state = {
      random, target:Math.floor(random()*3), complete:0, flash:0, elapsed:0,
      actors:[{x:202,y:303,moving:false,action:false},{x:756,y:303,moving:false,action:false}],
      latch:[0,0]
    };
    const positions = [[312,254,309],[648,705,653]];
    const rows = [225,302,372].map(y=>boss ? y+21 : y);
    const pads = () => positions.map((xs,i)=>[xs[state.target],rows[(state.target+i)%3]]);
    const near = (actor,[x,y]) => Math.hypot(actor.x-x,actor.y-y) <= 33;

    function openDoor() {
      state.complete++;
      state.flash = .40;
      state.latch = [0,0];
      nextTarget(state);
    }

    return {
      rule:mission.rule,
      verb:mission.description,
      duration:37,
      progress:() => state.complete / needed,
      cues() {
        if(mode===1) return ['WASD · 빛나는 쇠사슬로 / SPACE 절단', '방향키 · 등불로 / ENTER 유지'];
        if(mode===2) return ['WASD · 금빛 문장 / SPACE 확정', '방향키 · 민트 문장 / ENTER 확정'];
        return ['WASD · 발판으로 / SPACE 유지', '방향키 · 자물쇠로 / ENTER 해제'];
      },
      tick(dt, {p1=empty,p2=empty} = {}) {
        if (state.complete >= needed) return 'win';
        state.elapsed += dt;
        state.flash = Math.max(0,state.flash-dt);
        const inputs = [p1,p2];
        const speed = forms.map(form=>227+strength(form)*10);
        state.actors.forEach((actor,i)=>{
          const input=inputs[i];
          actor.x = bounds(actor.x + (input.x || 0) * speed[i] * dt, i ? 549 : 153, i ? 807 : 411);
          actor.y = bounds(actor.y + (input.y || 0) * speed[i] * dt, boss ? 218 : 199, boss ? 405 : 390);
          actor.moving = !!(input.x || input.y);
          actor.action = input.held ? .7 : Math.max(0, (actor.action||0)-dt*4);
        });
        if (state.flash) return;
        const close = pads().map((point,i)=>near(state.actors[i],point));
        if (mode===2) {
          state.latch = state.latch.map((time,i)=>close[i] ? (inputs[i].action ? 2.5 : Math.max(0,time-dt)) : 0);
          if (state.latch.every(Boolean)) openDoor();
        } else {
          const holder = mode===1 ? 1 : 0, actor = 1-holder;
          if (close[holder] && close[actor] && inputs[holder].held && inputs[actor].action) openDoor();
        }
        return state.complete === needed ? 'win' : undefined;
      },
      draw(ctx) {
        scenery(ctx, 2, state.elapsed, boss);
        const lift = boss ? 25 : 0;
        const spots = pads();
        panel(ctx, 142, 185 + lift, 676, 218, '#2b2045ed', '#876da7', 18);
        panel(ctx, 447, 210 + lift, 66, 167, '#492e5e', '#c49cca', 10);
        for (let x = 457; x <= 503; x += 15) line(ctx, [[x, 227 + lift], [x, 364 + lift]], '#a88cb9', 5);
        line(ctx, [[455, 276 + lift], [505, 276 + lift]], '#b5a4c7', 8);
        gem(ctx, 480, 297 + lift, 12, state.flash ? mint : gold);
        const labels = mode===2 ? ['금빛 문장','민트 문장'] : mode===1 ? ['쇠사슬','등불'] : ['발판','자물쇠'];
        spots.forEach(([x,y],i)=>{
          const color = i ? mint : gold, active = near(state.actors[i],[x,y]);
          panel(ctx, x - 35, y - 20, 70, 40, active ? '#83678e' : '#4b3b64', color, 10);
          text(ctx, labels[i], x, y + 24, color, 15);
          if (state.latch[i]) gem(ctx, x, y, 12, color);
        });
        state.actors.forEach((actor,i)=>model(ctx, forms[i].id, actor.x, actor.y, 80, {
          player:i,time:state.elapsed,moving:actor.moving,action:actor.action
        }));
        if (state.flash) text(ctx, '문이 열린다!', 480, 174 + lift, gold, 23);
        meters(ctx, state.complete, needed, boss ? 439 : 475);
      }
    };
  }

  const builders = [buildMine,buildForge,buildPrison];

  const alternateSkills = [
    new Set(['pull','carry','break','charge']),
    new Set(['charge','light','wind','break','unlock']),
    new Set(['pull','guard','grab','carry','unlock','charge'])
  ];

  function formRules(forms, stage, salt = 0) {
    const changed = forms.filter((form,i)=>form.id!==weapons[i].id);
    if (!changed.length) return salt % 3;
    const votes = changed.filter(form=>alternateSkills[stage].has(form.ability)).length;
    return votes > changed.length / 2 ? 2 : 1;
  }

  function seeded(seed) {
    let word = (Number(seed) >>> 0) || 0x83a17;
    return () => {
      word ^= word << 13;
      word ^= word >>> 17;
      word ^= word << 5;
      return (word >>> 0) / 4294967296;
    };
  }

  function caption(ctx, message, forms) {
    panel(ctx, 208, 104, 544, 53, '#2a1b3de8', '#a87dc2', 8);
    text(ctx, message, 480, 122, cream, 18);
    text(ctx, forms.map(form=>form.name).join('   ×   '), 480, 143, '#e0bbfc', 13);
  }

  function bossBattle(forms, random) {
    // A spell hands control of the battlefield to one room at a time.
    const order = [1,0,2];
    let turn = 0, elapsed = 0, stall = 0, counter = [0,0];
    let trial = makeTrial();

    function makeTrial() {
      const stage = order[turn];
      return builders[stage](formRules(forms,stage,turn+1), forms, random, 2, true);
    }

    return {
      name:'마녀의 주문 회랑',
      verb:'마녀가 펼치는 세 전장을 깨고 함께 주문을 되돌려라.',
      duration:54,
      sword:'전장이 바뀌면 왼쪽 조작 힌트를 따라 장치를 깨기',
      wand:'전장이 바뀌면 오른쪽 조작 힌트를 따라 장치를 깨기',
      cues:()=>turn<order.length ? trial.cues() : ['SPACE · 반격 문장', 'ENTER · 반격 문장'],
      progress:()=>turn<order.length ? (turn + trial.progress()) / 4 : (3 + counter.filter(Boolean).length/2) / 4,
      tick(dt, input = {}) {
        if(counter.every(Boolean))return 'win';
        elapsed += dt;
        stall = Math.max(0, stall - dt);
        if (stall) return;
        if (turn < order.length) {
          if (trial.tick(dt,input)==='win') {
            turn++;
            stall = .78;
            if (turn < order.length) trial = makeTrial();
          }
        } else {
          counter = counter.map((value,i)=>input['p'+(i+1)]?.action ? 2.6 : Math.max(0,value-dt));
          if (counter.every(Boolean)) return 'win';
        }
      },
      draw(ctx) {
        if (turn < order.length) {
          trial.draw(ctx);
          panel(ctx, 18, 104, 209, 60, '#2b1d43ec', '#936fb4', 10);
          text(ctx, '마녀의 전장', 122, 123, purple, 14);
          text(ctx, rooms[order[turn]] + ' · ' + trial.rule, 122, 144, cream, 15);
          model(ctx, 'witch', 480, 197, 142, {time:elapsed,action:stall > 0});
        } else {
          scenery(ctx, 2, elapsed, true);
          model(ctx, 'witch', 480, 275, 194, {time:elapsed, action:true});
          for (const i of [0,1]) {
            const x = i ? 649 : 311;
            panel(ctx, x-79, 315, 158, 65, '#483664', counter[i] ? gold : purple, 14);
            text(ctx, counter[i] ? '문장 활성화' : tools[i], x, 359, counter[i] ? gold : cream, 21);
            model(ctx, forms[i].id, x, 333, 96, {player:i,time:elapsed,action:counter[i]>0});
          }
          text(ctx, '두 문장을 열어 주문을 되돌려!', 480, 419, gold, 25);
        }
        if (stall > 0) {
          panel(ctx, 310, 267, 340, 51, '#321d4df1', purple);
          text(ctx, turn<order.length ? '마녀가 전장을 바꾼다!' : '반격할 시간!', 480, 293, cream, 22);
        }
      }
    };
  }

  function create(stage, incoming, seed) {
    const forms = weapons.map((weapon,i)=>({...weapon,...incoming?.[i]}));
    const random = seeded(seed);
    if (stage===3) return bossBattle(forms,random);
    const mode = formRules(forms,stage);
    const challenge = builders[stage](mode,forms,random,requirements[stage],false);
    const [sword,wand] = challenge.cues();
    return {
      ...challenge,
      name: rooms[stage] + ' · ' + challenge.rule,
      sword,wand,
      draw(ctx) {
        challenge.draw(ctx);
        window.HellDemoArt?.props?.(ctx,stage);
        caption(ctx, challenge.rule, forms);
      }
    };
  }

  window.HellDemoB = {create};
})();
