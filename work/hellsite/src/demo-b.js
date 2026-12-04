(() => {
  'use strict';

  const empty = Object.freeze({});
  const weapons = [{id:'sword', name:'검'}, {id:'wand', name:'지팡이'}];
  const rooms = ['광산', '대장간', '지하 감옥'];
  const requirements = [3, 3, 2];
  const bounds = (value, lower, upper) => Math.max(lower, Math.min(upper, value));
  const strength = form => bounds(Number(form.level) || 0, 0, 3);

  function laneMove(input) {
    return input.up || input.left ? -1 : input.down || input.right ? 1 : 0;
  }

  function track(state, input) {
    state.lane = bounds(state.lane + laneMove(input), 0, 2);
    return state.lane === state.target;
  }

  function nextTarget(state) {
    const previous = state.target;
    state.target = (previous + (state.random() < .50 ? 1 : 2)) % 3;
  }

  function buildMine(mode, forms, random, needed) {
    const payloads = [
      {rule:'수정 선로', target:'수정', description:'2P가 금빛 선로를 고정하세요. 광차가 정차선에 닿으면 1P가 수정을 쳐서 실으세요.'},
      {rule:'제동 봉인', target:'봉인함', description:'1P가 제동을 걸고 2P가 표시된 선로의 상자를 봉인하라.'},
      {rule:'견인 운송', target:'광석 통', description:'2P가 선로를 먼저 맞추면 1P가 힘을 모아 광석 통을 견인하라.'}
    ];
    const mission = payloads[mode];
    const state = {random, target:Math.floor(random() * 3), lane:1, complete:0, phase:'aim', miss:0, lockAge:0, charge:0, flash:0, elapsed:0};

    function finishLoad() {
      state.served = state.target;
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
        if (state.miss > 0) return ['정차선을 지났어요 · 다음 광차 대기', 'ENTER · 같은 선로 다시 고정'];
        if (state.phase === 'aim') return ['선로가 잠길 때까지 대기', '↑↓ · 빛나는 분기 선택 / ENTER 고정'];
        if (state.lockAge < .42) return ['광차가 작업 위치로 이동 중', '선로 고정 완료'];
        return [mode === 2 ? 'SPACE 유지 · 견인' : 'SPACE · 수정 채굴', '잠긴 선로에서 운송 대기'];
      },
      tick(dt, {p1=empty,p2=empty} = {}) {
        if (state.complete >= needed) return 'win';
        state.elapsed += dt;
        state.flash = Math.max(0, state.flash - dt);
        state.miss = Math.max(0, state.miss - dt);
        const aligned = state.phase === 'aim' ? track(state,p2) : true;
        if (state.flash) return;
        if (mode === 1) {
          state.charge = p1.held ? Math.min(1, state.charge + dt * (2.8 + strength(forms[0]) * .25)) : 0;
          if (aligned && state.charge >= 1 && p2.action) finishLoad();
        } else if (state.phase === 'aim') {
          if (aligned && p2.action) { state.phase = 'load'; state.miss = 0; }
        } else {
          state.lockAge += dt;
          if (state.lockAge < .42) return;
          if (mode === 2) {
            state.charge = p1.held ? Math.min(1, state.charge + dt * (1.65 + strength(forms[0]) * .22)) : Math.max(0, state.charge - dt * 2);
            if (state.charge >= 1) finishLoad();
          } else if (state.lockAge > 1.47 + strength(forms[0]) * .12) {
            state.phase = 'aim';
            state.lockAge = 0;
            state.miss = .65;
          } else if (p1.action) {
            finishLoad();
          }
        }
        return state.complete === needed ? 'win' : undefined;
      },
      view:() => ({mode,state,needed,mission})
    };
  }

  function buildForge(mode, forms, random, needed) {
    const patterns = [
      {rule:'열기 단조', description:'2P가 알맞은 화로를 달구면 1P가 뜨거운 금속을 두드려라.'},
      {rule:'역순 담금질', description:'1P가 금속을 고정한 다음 2P가 알맞은 물통에 담금질하라.'},
      {rule:'공명 세공', description:'같은 금속에 1P가 먼저 각인하고 2P가 공명을 새겨라.'}
    ];
    const mission = patterns[mode];
    const state = {random,target:Math.floor(random()*3),lane:1,heat:0,hot:0,complete:0,phase:'ready',flash:0,elapsed:0};

    function readyStrike() {
      state.served = state.target;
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
      view:() => ({mode,state,needed,mission})
    };
  }

  function buildPrison(mode, forms, random, needed, boss) {
    const missions = [
      {rule:'발판과 자물쇠', description:'1P가 발판을 누르는 동안 2P가 반대편 자물쇠를 열어라.'},
      {rule:'등불과 쇠사슬', description:'2P가 등불을 지키는 동안 1P가 드러난 쇠사슬을 끊어라.'},
      {rule:'쌍문장 봉인', description:'각자의 문장에 올라서세요. 1P가 금빛 문장을 열면 2P가 민트 문장을 완성합니다.'}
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
        if(mode===2) return ['WASD · 금빛 문장 / SPACE 먼저', state.latch[0] ? '지금 ENTER · 두 번째 문장' : '방향키 · 민트 문장에서 1P 대기'];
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
          const opened = close[0] && state.latch[0] > dt;
          if (opened && close[1] && p2.action) {
            openDoor();
          } else {
            state.latch[0] = close[0] ? (p1.action ? 2.5 : Math.max(0,state.latch[0]-dt)) : 0;
          }
        } else {
          const holder = mode===1 ? 1 : 0, actor = 1-holder;
          if (close[holder] && close[actor] && inputs[holder].held && inputs[actor].action) openDoor();
        }
        return state.complete === needed ? 'win' : undefined;
      },
      view:() => ({mode,state,needed,mission,pads:pads(),near:pads().map((spot,i)=>near(state.actors[i],spot))})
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
      draw(ctx, result) {
        window.HellDemoWitch3D.draw(ctx, {
          forms, turn, stage:order[turn], elapsed, stall, counter, result,
          ...(turn < order.length ? {rule:trial.rule, ...trial.view()} : {})
        });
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
        const view = challenge.view();
        if (stage < 2) {
          window.HellDemoMineForge3D.draw(ctx, stage, {...view, forms});
        } else {
          const {state, mode, pads, near, needed} = view;
          window.HellDemoPrison3D.draw(ctx, {
            ...state, mode, forms, needed, spots:pads, close:near, boss:false
          });
        }
      }
    };
  }

  window.HellDemoB = {create};
})();
