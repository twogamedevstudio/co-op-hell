(() => {
  'use strict';

  const shapes={
    timer:'<circle cx="12" cy="13" r="7.5"/><path d="M12 13V8m-3-6h6m-3 0v3m6 2 2-2"/>',
    lane:'<path d="M3 19h5c4 0 5-5 8-5h5M3 5h5c4 0 5 5 8 5h5M3 12h6m7-5 3 3-3 3"/>',
    gap:'<path d="M2 19h6m8 0h6M3 15q8-16 16-3m-4-1 5 2 1-5"/>',
    speed:'<path d="M3 17a9 9 0 0 1 18 0M12 16l5-7"/><circle cx="12" cy="16" r="1.2"/>',
    goblin:'<path d="m2 7 5 2 3-3h5l3 3 4-2-2 8-3 4-5 2-6-3-3-5Z"/><path d="m7 12 3 1m4 0 3-1m-8 5 1-2m5 2-1-2"/>',
    ghost:'<path d="M4 18c0-8 1-14 8-14 6 0 8 6 8 13l-3-2-2 4-3-2-4 3-1-3-3 1Z"/><path d="M9 10v2m6-2v2"/>',
    skeleton:'<path d="M6 13C2 11 4 3 12 3s10 8 6 10l-1 2v4l-3-1-2 2-2-2-3 1v-4Z"/><path d="m7 10 3 1m4 0 3-1m-5 2-1 2h2"/>',
    brake:'<path d="M3 19h17M7 17l8-11m-1-2 4 3m-9 5 3 2M4 21v-2m13 2v-2"/>',
    cart:'<path d="m3 5 2 11h13l3-11-4 2H7L3 5Z"/><circle cx="8" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    sword:'<path d="m5 20 4-5m-4-2 7 5m-4-6L18 3l3-1-1 5L10 16"/>',
    wand:'<path d="m4 21 11-12m-3-5 5-3 5 4-3 5-5-1Z"/>',
    shield:'<path d="m12 3 8 3v5c0 5-4 8-8 11-4-3-8-6-8-11V6Z"/>'
  };
  const picture=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="cart-glyph">'+shapes[id]+'</svg>';
  const heart='<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ic-heart"/></svg>';
  const depot='<svg viewBox="0 0 18 20" aria-hidden="true"><path d="M2 17V8l7-5 7 5v9M5 17V9h8v8M1 18h16" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
  const finish='<svg viewBox="0 0 18 20" aria-hidden="true"><path d="M3 18V2m0 1h12v9H3" stroke="currentColor" fill="none" stroke-width="1.5"/><path fill="currentColor" d="M4 4h3v3H4zm6 0h3v3h-3zM7 7h3v3H7zm6 0h1v3h-1z"/></svg>';
  const wheel=x=>'<circle cx="'+x+'" cy="17" r="3" fill="#33283c" stroke="#f0c484"/><path class="cart-spokes" style="transform-origin:'+x+'px 17px" d="M'+(x-1.8)+' 17h3.6m-1.8-1.8v3.6" stroke="#ffdeb0" stroke-width="1"/>';
  const wagon='<svg viewBox="0 0 34 22" aria-hidden="true"><path d="m4 5 4 10h17l5-10-6 2H9Z" fill="#df976d" stroke="#ffe3ae" stroke-width="1.3"/><path d="m8 8 2 5h12m-6-5v5" fill="none" stroke="#784b58" stroke-width="1.4"/>'+wheel(11)+wheel(23)+'</svg>';
  const cap=key=>'<kbd>'+key+'</kbd>';
  const boosts={defeat:'격파 · 가속!',dodge:'회피 · 가속!',jump:'도약 성공 · 가속!',loss:'충돌 · 부스트 해제'};
  const profiles={
    rock:{icon:'lane',owner:1,label:'2P · 바위를 피해 선로 변경',keys:['←','→']},
    pit:{icon:'gap',owner:0,label:'표지가 밝아지면 뛰세요!',keys:['SPACE']},
    monster:{icon:'sword',owner:0,label:'1P · 고블린 베기',keys:['SPACE']},
    ward:{icon:'wand',owner:1,label:'2P · 유령 쏘기',keys:['ENTER']},
    climax:{icon:'cart',owner:2,label:'1인칭 조작',keys:[]},
    aimedSword:{icon:'sword',owner:0,label:'금빛 띠에 적이 닿으면 베기',keys:['W/S','SPACE']},
    intercept:{icon:'shield',owner:1,label:'날아오는 마법탄을 조준해 요격',keys:['↑↓←→','ENTER']},
    skeleton:{icon:'skeleton',owner:2,label:'2P가 방패를 깨면 1P가 공격',keys:[]},
    brake:{icon:'brake',owner:0,label:'정차선에서 감속',keys:['S']}
  };
  const finished=h=>['hit','broken','passing','passed'].includes(h.status);
  function guide(){
    const seen=new Set();
    let cue=null,rest=0;
    return {
      get current(){return cue;},
      advance(state,input,wall){
        const phase=state.phase;
        if(!['rails','ambush','climax','braking'].includes(phase)){cue=null;return 1;}
        rest=Math.max(0,rest-wall);
        if(!cue&&!rest){
          const hazard=state.hazards.find(h=>h.warning&&!finished(h));
          let kind,aimTarget;
          if(phase==='braking')kind='brake';
          else if(phase==='climax'&&state.phaseTime>.25&&!seen.has('climax'))kind='climax';
          else if(state.crossfire?.active){
            for(const target of state.crossfire.targets){
              if(target.status==='hit'||target.status==='defeated')continue;
              const lesson=target.type==='bolt'?'intercept':target.type==='skeleton'?'skeleton':
                target.type==='goblin'&&target.ahead<=state.crossfire.aim[0].reach+3?'aimedSword':null;
              if(lesson&&!seen.has(lesson)){kind=lesson;aimTarget=target.id;break;}
            }
          }
          else if(hazard&&!seen.has(hazard.type)){
            const attack=Number.isInteger(hazard.role);
            if(!attack||hazard.armed)kind=hazard.type;
          }
          if(kind&&!seen.has(kind)&&profiles[kind]){
            seen.add(kind);
            const info=profiles[kind];
            const action=state.actionLabels?.[info.owner];
            const label=action&&['monster','ward','aimedSword'].includes(kind)?(info.owner+1)+'P · '+action:info.label;
            cue={...info,label,kind,elapsed:0,scale:1,answered:false,lane:state.targetLane,hazardId:hazard?.id,aimTarget};
          }
        }
        if(!cue)return 1;
        cue.elapsed+=wall;
        const h=state.hazards.find(h=>h.id===cue.hazardId),p=input?.p1??{},q=input?.p2??{};
        if(cue.kind==='rock')cue.answered||=state.targetLane!==cue.lane||!!(q.left||q.right);
        if(cue.kind==='pit')cue.answered||=state.jumpAge>0||h?.status==='passed';
        if(cue.kind==='brake')cue.answered||=state.brake.hold>0||p.y>0;
        if(['monster','ward','skeleton'].includes(cue.kind))cue.answered||=!!(h&&(finished(h)||h.chained&&!h.shielded));
        if(cue.aimTarget){
          const target=state.crossfire?.targets.find(t=>t.id===cue.aimTarget);
          cue.answered||=!target||target.status==='defeated'||(cue.kind==='skeleton'&&!target.shielded);
        }
        const duration=cue.answered?1.02:cue.kind==='skeleton'?1.72:1.50;
        const ease=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
        const ramp=ease(cue.elapsed/.20)*ease((duration-cue.elapsed)/.36);
        cue.scale=1-ramp*(cue.kind==='climax'?.48:.61);
        if(cue.elapsed>=duration){cue=null;rest=1.70;return 1;}
        return cue.scale;
      }
    };
  }
  function mount(room){
    const dash=document.createElement('div'), hint=document.createElement('div');
    dash.className='cart-dashboard';
    dash.innerHTML='<div class="cart-vitals"><span class="cart-clock" role="timer">'+picture('timer')+
      '<span>남은 시간</span><b>0:00</b></span><span class="cart-hearts" role="img"></span></div>'+
      '<div class="cart-itinerary" role="progressbar" aria-label="출발역에서 도착역까지 주행 거리" aria-valuemin="0" aria-valuemax="100">'+
      '<span class="cart-station">'+depot+'</span><div class="cart-route-bed"><div class="cart-journey"><i></i></div>'+
      '<div class="cart-route-train">'+wagon+'</div></div><span class="cart-station cart-terminal">'+finish+'</span><b class="cart-percent">0%</b></div>'+
      '<div class="cart-pace"><span>'+picture('speed')+'<b aria-label="현재 속도">0.0</b></span><strong role="status"></strong></div>';
    hint.className='cart-lesson';hint.hidden=true;hint.setAttribute('role','status');
    room.append(dash,hint);
    const clock=dash.querySelector('b'),hearts=dash.querySelector('.cart-hearts'),route=dash.querySelector('.cart-journey i');
    const meter=dash.querySelector('.cart-itinerary'),train=dash.querySelector('.cart-route-train');
    const percentLabel=meter.querySelector('.cart-percent');
    const speed=dash.querySelector('.cart-pace b'), boost=dash.querySelector('.cart-pace strong');
    const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const playerKeys=[...document.querySelectorAll('.player-hud [data-key]')];
    let previousHp=null,lastHint='',previousRide='';
    return {
      clear(){for(const k of playerKeys)k.classList.remove('key-demo');},
      brief(panel,actions){
        const role=document.createElement('div');
        role.className='cart-brief';
        role.innerHTML='<div aria-label="1P W 가속, S 감속, 스페이스로 베기와 도약"><b>1P</b>'+picture('speed')+cap('W')+cap('S')+picture('sword')+cap('SPACE')+'</div>'+
          '<div aria-label="2P 좌우로 선로 변경, 엔터로 발사"><b>2P</b>'+picture('lane')+cap('←')+cap('→')+picture('wand')+cap('ENTER')+'</div>';
        actions?.forEach((action,i)=>{
          const detail=document.createElement('span');
          detail.textContent=i?action:action+' · 도약';
          role.children[i].append(detail);
          role.children[i].setAttribute('aria-label',i?'2P 좌우로 선로 변경, 엔터로 '+action:
            '1P W 가속, S 감속, 스페이스로 '+action+' 또는 도약');
        });
        panel.querySelector('.demo-actions').before(role);
      },
      draw(state,lesson,phase){
        const live=phase==='play',ride=state.phase;
        dash.hidden=!live&&phase!=='upgrade';
        if(state.autopilot&&state.controls){
          const [a,b]=state.controls;
          const pressed={KeyA:a.x<0,KeyD:a.x>0,KeyW:a.y<0,KeyS:a.y>0,Space:a.held||a.action||state.attack[0]>.67,
            ArrowLeft:b.x<0,ArrowRight:b.x>0,ArrowUp:b.y<0,ArrowDown:b.y>0,Enter:b.held||b.action||state.attack[1]>.67};
          for(const k of playerKeys)k.classList.toggle('key-demo',live&&!!pressed[k.dataset.key]);
        }
        if(ride!==previousRide){room.dataset.ride=ride;previousRide=ride;}
        const sec=Math.max(0,Math.ceil(state.timeLeft));
        const time=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
        if(clock.textContent!==time)clock.textContent=time;
        dash.classList.toggle('low',sec<=10);
        if(previousHp!==state.hp){
          const loss=previousHp===null?0:Math.max(0,previousHp-state.hp);
          hearts.innerHTML=Array.from({length:state.maxHp},(_,i)=>
            '<i'+(i>=state.hp?(i<state.hp+loss?' class="empty lost"':' class="empty"'):'')+'>'+heart+'</i>').join('')+
            '<b class="cart-hp-loss" aria-hidden="true">'+(loss?'−'+loss:'')+'</b>';
          hearts.setAttribute('aria-label','공유 체력 '+state.hp+' / '+state.maxHp);
          previousHp=state.hp;
        }
        hearts.classList.toggle('damaged',live&&state.hit>.03);
        const pace=state.speed.toFixed(1)+' m/s', cue=live?state.boostCue?.kind:null;
        const active=live&&ride!=='braking'&&!state.result&&state.boost>0;
        const message=cue?boosts[cue]:active?'부스트 +'+state.boost.toFixed(1):'';
        if(speed.textContent!==pace)speed.textContent=pace;
        if(boost.textContent!==message)boost.textContent=message;
        dash.classList.toggle('boosted',active);
        dash.classList.toggle('boost-lost',cue==='loss');
        const fraction=Math.min(1,Math.max(0,state.distance/state.length)),percent=Math.floor(fraction*100);
        route.style.transform='scaleX('+fraction+')';
        train.style.left=(fraction*100)+'%';
        if(!reduceMotion){
          train.style.setProperty('--roll',(state.distance*38%360)+'deg');
          train.style.setProperty('--lift',(-3*(state.laneHop||0)-4*(state.jump||0)-.42*Math.sin(state.distance*3))+'px');
        }
        if(meter.getAttribute('aria-valuenow')!==String(percent)){
          meter.setAttribute('aria-valuenow',String(percent));
          percentLabel.textContent=percent+'%';
        }
        meter.classList.toggle('arrived',fraction>=1&&state.result==='win');
        hint.hidden=!live||!lesson||!!state.crossfire?.active;
        if(hint.hidden){lastHint='';return;}
        if(lastHint!==lesson.kind){
          lastHint=lesson.kind;
          hint.dataset.player=lesson.owner;
          hint.setAttribute('aria-label',lesson.label);
          if(lesson.owner===2){
            const chain=lesson.kind==='skeleton';
            hint.innerHTML=picture(lesson.icon)+'<span class="cart-p2">2P '+cap('ENTER')+'</span><span aria-hidden="true">'+(chain?'›':'＋')+'</span><span class="cart-p1">1P '+cap('SPACE')+'</span>';
          }else hint.innerHTML=picture(lesson.icon)+'<b>'+(lesson.owner+1)+'P</b>'+lesson.keys.map(cap).join('')+
            (lesson.kind==='pit'?'<span>'+lesson.label+'</span>':'');
        }
      }
    };
  }
  function sound(view,last,play){
    const events=view.events??[];
    const newest=events.at(-1)?.serial??0;
    if(last===null)return newest;
    const names={switch:'cartSwitch',land:'cartLand',jump:'cartJump',shot:'cartBolt',shield:'cartShield',break:'cartBreak',hit:'cartHit',block:'cartHit',
      aimSwing:'cartSwing',aimShot:'cartBolt',aimShield:'cartShield',aimBreak:'cartBreak',intercept:'cartParry',hostileShot:'cartHostileShot',
      overrun:'cartHit',ambush:'cartAmbush',climax:'cartClimax',braking:'cartBrake',rails:'cartDepart'};
    for(const e of events){
      if(e.serial<=last)continue;
      const effect=e.type==='swing'?(e.player===0?'cartSwing':'cartBolt'):names[e.type];
      if(effect)play?.(effect);
    }
    return newest;
  }
  window.HellCartHUD=Object.freeze({mount,guide,sound});
})();
