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
    pickaxe:'<path d="m4 21 12-13M3 7q6-6 12-3 6 3 7 11-5-6-10-7-4-2-9-1Z"/>',
    hammer:'<path d="m3 19 9-9 3 3-9 9Zm5-13 4-4 9 9-4 4Zm2-2 9 9M3 10h3m-1-1v2"/>',
    rope:'<path d="M4 21c0-6 16-4 16-12 0-7-14-8-14 0 0 5 9 6 9 1"/>',
    barrel:'<path d="M6 3h12c4 5 4 13 0 18H6C2 16 2 8 6 3Zm3 0c-2 5-2 13 0 18m6-18c2 5 2 13 0 18M4 8h16M4 16h16"/>',
    torch:'<path d="M12 2c2.5 2.5 5 4.8 5 8a5 5 0 0 1-10 0c0-2.6 1.7-4.5 3-6 .2 1.6 1 2.4 2 2.4V2Z"/><path d="M10 15h4l-1 7h-2Z"/>',
    bucket:'<path d="m4 9 3 12h10l3-12Zm2 0a6 6 0 1 1 12 0m-9 5h6"/>',
    lantern:'<path d="M9 6V5a3 3 0 0 1 6 0v1M7 6h10l2 3-2 10H7L5 9Zm-2 3h14m-9 10 1-10m3 10-1-10M7 22h10"/>',
    crystal:'<path d="m12 2 7 5 2 8-9 7-9-7 2-8Zm0 0 4 8-4 12-4-12Zm-7 5 3 3h8l3-3M3 15l5-5m8 0 5 5"/>',
    key:'<path d="M12 8a5 5 0 1 0-5 5l-4 4v4h4v-3h3v-3l3-3a5 5 0 0 0-1-4Z"/><circle cx="8" cy="8" r="1.4"/><path d="M17 3h4v4m-1 7v4m-2-2h4"/>',
    bolt:'<path d="m14 2-9 12h6l-1 8 9-12h-6Z"/>',
    shield:'<path d="m12 3 8 3v5c0 5-4 8-8 11-4-3-8-6-8-11V6Z"/>'
  };
  const picture=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="cart-glyph" fill="none" stroke="currentColor" stroke-width="1.6">'+shapes[id]+'</svg>';
  const heart='<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#ic-heart"/></svg>';
  const depot='<svg viewBox="0 0 18 20" aria-hidden="true"><path d="M2 17V8l7-5 7 5v9M5 17V9h8v8M1 18h16" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
  const finish='<svg viewBox="0 0 18 20" aria-hidden="true"><path d="M3 18V2m0 1h12v9H3" stroke="currentColor" fill="none" stroke-width="1.5"/><path fill="currentColor" d="M4 4h3v3H4zm6 0h3v3h-3zM7 7h3v3H7zm6 0h1v3h-1z"/></svg>';
  const wheel=x=>'<circle cx="'+x+'" cy="17" r="3" fill="#33283c" stroke="#f0c484"/><path class="cart-spokes" style="transform-origin:'+x+'px 17px" d="M'+(x-1.8)+' 17h3.6m-1.8-1.8v3.6" stroke="#ffdeb0" stroke-width="1"/>';
  const wagon='<svg viewBox="0 0 34 22" aria-hidden="true"><path d="m4 5 4 10h17l5-10-6 2H9Z" fill="#df976d" stroke="#ffe3ae" stroke-width="1.3"/><path d="m8 8 2 5h12m-6-5v5" fill="none" stroke="#784b58" stroke-width="1.4"/>'+wheel(11)+wheel(23)+'</svg>';
  const cap=key=>'<kbd>'+key+'</kbd>';
  const combos={shatter:'해골 분쇄',tether:'올가미 당기기',ignition:'점화 폭발',quenchSteam:'증기 폭발',critical:'조명 치명타'};
  const boosts={defeat:'격파 · 가속!',dodge:'회피 · 가속!',jump:'도약 성공 · 가속!',loss:'충돌 · 부스트 해제',
    rock:'바위 분쇄 · 가속!',ram:'통 돌진 · 가속!',shockwave:'망치 충격파 · 가속!',unlock:'봉인 해제 · 가속!'};
  const formName=(label,i)=>Object.keys(shapes).find(id=>window.HellCartCrossfire.profile(id,i).label===label&&
    window.HellCartCrossfire.formId(id,i)===id)??(i?'wand':'sword');
  const guardText=guard=>guard?.pulse>.08?'이지스 · 방어 성공!':guard?.ready?'이지스 · 준비':guard?'이지스 · '+Math.ceil(guard.cooldown)+'초':'';
  const comboText=cue=>cue?'협동 콤보 · '+combos[cue.kind]+'!':'';
  const profiles={
    rock:{icon:'lane',owner:0,label:'바위를 피해 선로 변경',keys:['A/D']},
    pit:{icon:'gap',owner:0,label:'표지가 밝아지면 뛰세요!',keys:['SPACE']},
    monster:{owner:0,keys:['SPACE']},
    ward:{owner:1,keys:['ENTER']},
    bolt:{icon:'bolt',owner:1,label:'날아오는 마법탄 요격',keys:['ENTER']},
    aimedStrike:{owner:0,keys:['W/S','SPACE']},
    intercept:{icon:'bolt',owner:1,label:'날아오는 마법탄을 조준해 요격',keys:['방향키','ENTER']},
    skeleton:{icon:'skeleton',owner:2,label:'2P가 방패를 깨면 1P가 공격',keys:[]},
    brake:{icon:'brake',owner:0,label:'정차선으로 이동해 감속',keys:['A/D','S']}
  };
  const rideLabels={boarding:'탑승',rails:'폭주',ambush:'매복',climax:'터널 전투',braking:'정차',
    resolving:'도착',won:'도착',lost:'운행 종료'};
  const finished=h=>['hit','broken','passing','passed'].includes(h.status);
  function guide(){
    const seen=new Set();
    let cue=null,rest=0;
    return {
      get current(){return cue;},
      advance(state,input,wall){
        const phase=state.phase;
        if(!['rails','ambush','climax','braking'].includes(phase)){cue=null;return 1;}
        if(cue?.phase!==phase)cue=null;
        rest=Math.max(0,rest-wall);
        if(!cue&&!rest){
          const hazard=state.hazards.find(h=>h.warning&&!finished(h));
          let kind,aimTarget;
          if(phase==='braking')kind='brake';
          else if(state.crossfire?.active){
            for(const target of state.crossfire.targets){
              if(['hit','defeated','passing'].includes(target.status))continue;
              const lesson=target.type==='bolt'?'intercept':target.type==='skeleton'?'skeleton':
                target.type==='goblin'&&target.ahead<=state.crossfire.aim[0].reach+3?'aimedStrike':null;
              if(lesson&&!seen.has(lesson)){kind=lesson;aimTarget=target.id;break;}
            }
          }
          else if(hazard&&!seen.has(hazard.type)){
            const attack=Number.isInteger(hazard.role);
            if(!attack||hazard.armed)kind=hazard.type;
          }
          if(kind&&!seen.has(kind)&&profiles[kind]){
            seen.add(kind);
            const shatter=kind==='rock'&&window.HellCartCrossfire.breaksRock(state.formIds?.[0]);
            const grapple=kind==='pit'&&state.formIds?.[0]==='rope';
            const info=shatter?{owner:0,keys:['SPACE']}:profiles[kind];
            const action=state.actionLabels?.[info.owner];
            const icon=info.icon??state.formIds[info.owner];
            const label=grapple?'밧줄로 틈 건너기':info.label??(info.owner+1)+'P · '+action;
            cue={...info,icon:grapple?'rope':icon,label,kind,phase,elapsed:0,scale:1,answered:false,lane:state.targetLane,hazardId:hazard?.id,aimTarget};
          }
        }
        if(!cue)return 1;
        cue.elapsed+=wall;
        const h=state.hazards.find(h=>h.id===cue.hazardId),p=input?.p1??{};
        if(cue.kind==='rock')cue.answered||=h?.status==='broken'||state.targetLane!==cue.lane;
        if(cue.kind==='pit')cue.answered||=state.jumpAge>0||h?.status==='passed';
        if(cue.kind==='brake')cue.answered||=state.brake.hold>0||p.y>0;
        if(['monster','ward','skeleton','bolt'].includes(cue.kind))cue.answered||=!!(h&&(finished(h)||h.chained&&!h.shielded));
        if(cue.aimTarget){
          const target=state.crossfire?.targets.find(t=>t.id===cue.aimTarget);
          cue.answered||=!target||target.status==='defeated'||(cue.kind==='skeleton'&&!target.shielded);
        }
        const duration=cue.answered?1.02:cue.kind==='skeleton'?1.72:1.50;
        const ease=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
        const ramp=ease(cue.elapsed/.20)*ease((duration-cue.elapsed)/.36);
        cue.scale=1-ramp*(state.crossfire?.active?.12:.34);
        if(cue.elapsed>=duration){cue=null;rest=1.70;return 1;}
        return cue.scale;
      }
    };
  }
  function mount(room){
    const dash=document.createElement('div'), hint=document.createElement('div');
    dash.className='cart-dashboard';
    dash.innerHTML='<div class="cart-vitals"><b class="cart-ride"></b><span class="cart-clock" role="timer">'+picture('timer')+
      '<span>남은 시간</span><b>0:00</b></span><span class="cart-hearts" role="img"></span></div>'+
      '<div class="cart-itinerary" role="progressbar" aria-label="출발역에서 도착역까지 주행 거리" aria-valuemin="0" aria-valuemax="100">'+
      '<span class="cart-station">'+depot+'</span><div class="cart-route-bed"><div class="cart-journey"><i></i></div>'+
      '<div class="cart-route-train">'+wagon+'</div></div><span class="cart-station cart-terminal">'+finish+'</span><b class="cart-percent">0%</b></div>'+
      '<div class="cart-pace"><span>'+picture('speed')+'<b aria-label="현재 속도">0.0</b></span>'+
      '<span class="cart-lanes" role="img"><i></i><i></i><i></i></span><span class="cart-forms"></span></div>'+
      '<div class="cart-feedback"><strong role="status"></strong><small class="cart-guard" role="status"></small></div>';
    hint.className='cart-lesson';hint.hidden=true;hint.setAttribute('role','status');
    room.append(dash,hint);
    const clock=dash.querySelector('.cart-clock b'), rideLabel=dash.querySelector('.cart-ride');
    const hearts=dash.querySelector('.cart-hearts'),route=dash.querySelector('.cart-journey i');
    const meter=dash.querySelector('.cart-itinerary'),train=dash.querySelector('.cart-route-train');
    const percentLabel=meter.querySelector('.cart-percent');
    const speed=dash.querySelector('.cart-pace b'), boost=dash.querySelector('.cart-feedback strong');
    const lanes=dash.querySelector('.cart-lanes');
    const guard=dash.querySelector('.cart-guard'), equipped=dash.querySelector('.cart-forms');
    const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const playerKeys=[...document.querySelectorAll('.player-hud [data-key]')];
    let previousHp=null,lastHint='',previousRide='',previousForms='',previousLanes='';
    return {
      clear(){for(const k of playerKeys)k.classList.remove('key-demo');},
      brief(panel,actions){
        const role=document.createElement('div');
        role.className='cart-brief';
        role.innerHTML='<div><b>1P</b>'+picture('speed')+cap('W/S')+picture('lane')+cap('A/D')+'</div>'+
          '<div><b>2P</b>'+cap('방향키')+'</div>';
        (actions??['베기','마법 발사']).forEach((action,i)=>{
          const form=formName(action,i), jump=form==='rope'?'밧줄 도약':'도약';
          role.children[i].insertAdjacentHTML('beforeend',picture(form)+cap(i?'ENTER':'SPACE'));
          const detail=document.createElement('span');
          detail.textContent=i?action:action+' · '+jump;
          role.children[i].append(detail);
          role.children[i].setAttribute('aria-label',i?'2P 방향키로 조준, 엔터로 '+action:
            '1P W/S로 속도 또는 공격 높이, A/D로 선로 변경, 스페이스로 '+action+' 또는 '+jump);
        });
        panel.querySelector('.demo-actions').before(role);
      },
      draw(state,lesson,phase){
        const live=phase==='play',ride=state.phase;
        dash.hidden=!live&&phase!=='upgrade';
        const forms=state.formIds.join('/');
        if(forms!==previousForms){
          previousForms=forms;
          equipped.innerHTML=state.formIds.map((id,i)=>'<span class="cart-p'+(i+1)+'">'+picture(id)+'</span>').join('');
          equipped.setAttribute('role','img');
          equipped.setAttribute('aria-label',state.actionLabels.map((label,i)=>(i+1)+'P '+label).join(', '));
        }
        if(state.autopilot&&state.controls){
          const [a,b]=state.controls;
          const pressed={KeyA:a.x<0,KeyD:a.x>0,KeyW:a.y<0,KeyS:a.y>0,Space:a.held||a.action||state.attack[0]>.67,
            ArrowLeft:b.x<0,ArrowRight:b.x>0,ArrowUp:b.y<0,ArrowDown:b.y>0,Enter:b.held||b.action||state.attack[1]>.67};
          for(const k of playerKeys)k.classList.toggle('key-demo',live&&!!pressed[k.dataset.key]);
        }
        if(ride!==previousRide){
          room.dataset.ride=ride;previousRide=ride;
          rideLabel.textContent=state.result==='lose'?'운행 종료':rideLabels[ride]??'';
        }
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
        const combo=live?comboText(state.comboCue):'';
        const current=Math.round(state.lane), stop=ride==='braking'?state.brake.targetLane:-1;
        const warnings=live&&!state.result&&state.crossfire?.active?state.crossfire.laneWarnings:[];
        const warning=warnings[current], danger=warning?.role===1&&window.HellCartCrossfire.urgent(warning);
        const message=(danger?(current+1)+'번 선로 위험 · A/D로 회피':'')||combo||(cue&&boosts[cue])||(active?'부스트 +'+state.boost.toFixed(1):
          live&&state.hit>.03?'충돌 · 공유 체력 감소':state.crossfire?.active?'자동 주행':'');
        const guardMessage=live&&state.formIds?.includes('shield')?guardText(state.shieldGuard):'';
        if(speed.textContent!==pace)speed.textContent=pace;
        if(boost.textContent!==message)boost.textContent=message;
        if(guard.textContent!==guardMessage)guard.textContent=guardMessage;
        guard.style.color=state.shieldGuard?.ready||state.shieldGuard?.pulse>.08?'#ffe087':'#ebd7c3';
        dash.classList.toggle('boosted',active||Boolean(combo)||cue==='ram');
        dash.classList.toggle('combo',Boolean(combo));
        dash.classList.toggle('lane-danger',Boolean(danger));
        dash.classList.toggle('damaged',live&&state.hit>.03);
        dash.style.setProperty('--impact',state.hit);
        dash.classList.toggle('boost-lost',cue==='loss');
        const threatened=warnings.flatMap((warning,i)=>warning?[i+1]:[]).join(', ');
        const junction=current+':'+stop+':'+threatened;
        if(previousLanes!==junction){
          previousLanes=junction;
          lanes.setAttribute('aria-label','현재 선로 '+(current+1)+(stop<0?'':', 정차 선로 '+(stop+1))+
            (threatened?', 위험 선로 '+threatened:''));
          [...lanes.children].forEach((node,i)=>{
            node.toggleAttribute('data-current',i===current);
            node.toggleAttribute('data-stop',i===stop);
            node.toggleAttribute('data-threat',Boolean(warnings[i]));
          });
        }
        const fraction=state.progress,percent=Math.floor(fraction*100);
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
        if(live&&state.boardingCues?.some(Boolean)){
          const pending=state.boardingCues.map((label,i)=>label?[label,i]:null).filter(Boolean);
          const boarding='boarding:'+pending.map(([,i])=>i).join('');
          hint.hidden=false;
          if(lastHint!==boarding){
            lastHint=boarding;
            hint.dataset.player='2';
            hint.setAttribute('aria-label',pending.map(([label,i])=>(i+1)+'P '+label).join(', '));
            hint.innerHTML=picture('cart')+pending.map(([label,i])=>'<b class="cart-p'+(i+1)+'">'+(i+1)+'P · '+label+'</b>').join('');
          }
          return;
        }
        hint.hidden=!live||!lesson;
        if(hint.hidden){lastHint='';return;}
        if(lastHint!==lesson.kind){
          lastHint=lesson.kind;
          hint.dataset.player=lesson.owner;
          hint.setAttribute('aria-label',lesson.label);
          if(lesson.owner===2){
            const chain=lesson.kind==='skeleton';
            hint.innerHTML=picture(lesson.icon)+'<span class="cart-p2">2P '+cap('ENTER')+'</span><span aria-hidden="true">'+(chain?'›':'＋')+'</span><span class="cart-p1">1P '+cap('SPACE')+'</span>';
          }else hint.innerHTML=picture(lesson.icon)+'<b>'+(lesson.owner+1)+'P</b>'+lesson.keys.map(cap).join('')+
            '<span>'+lesson.label.replace(/^[12]P\s*·\s*/,'')+'</span>';
        }
      }
    };
  }
  const formSounds={sword:'formSword',wand:'formWand',pickaxe:'formPickaxe',rope:'formRope',torch:'formTorch',bucket:'formBucket',
    shield:'formShield',barrel:'formBarrel'};
  function sound(view,last,play){
    const events=view.events??[];
    const newest=events.at(-1)?.serial??0;
    if(last===null)return newest;
    const names={switch:'cartSwitch',land:'cartLand',jump:'cartJump',shot:'cartBolt',shield:'cartShield',break:'cartBreak',hit:'cartHit',block:'cartHit',
      aimSwing:'cartSwing',aimShot:'cartBolt',aimShield:'cartShield',aimBreak:'cartBreak',intercept:'cartParry',dodge:'cartParry',hostileShot:'cartHostileShot',
      overrun:'cartHit',ambush:'cartAmbush',climax:'cartClimax',braking:'cartBrake',rails:'cartDepart',
      rockBreak:'rockBreak',shieldBlock:'shieldBlock',coopCombo:'coopCombo',quenchSteam:'quenchSteam',grapple:'formRope',
      formHammer:'formHammer',formLantern:'formLantern',formCrystal:'formCrystal',formKey:'formKey',prismBounce:'prismBounce',lanternBeam:'lanternBeam'};
    for(const e of events){
      if(e.serial<=last)continue;
      const action=['swing','shot','aimSwing','aimShot'].includes(e.type);
      if(action&&window.HellCartCrossfire.formEvents[e.form])continue;
      const effect=(action&&formSounds[e.form])||(e.type==='swing'?(e.player===0?'cartSwing':'cartBolt'):names[e.type]);
      if(effect)play?.(effect);
    }
    return newest;
  }
  window.HellCartHUD=Object.freeze({mount,guide,sound,shapes,guardText,comboText});
})();
