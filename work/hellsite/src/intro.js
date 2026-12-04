(() => {
  'use strict';

  const legacyShots = [
    { id:'swordsman', dwell:4800, scene:'마왕성 정문', who:'검사', role:'sword', art:'intro-swordsman', line:'드디어... 마지막 보스야. 내 검이 울부짖는군 바로 처치해주지...!', alt:'붉은 목도리의 검사가 검을 어깨에 걸친다. 치켜올린 짙은 눈썹 아래 금빛 눈을 반짝이며 한쪽 입꼬리를 올린다.' },
    { id:'mage', dwell:5150, scene:'마왕성 정문', who:'마법사', role:'wand', art:'intro-mage', line:'내 지팡이도 마찬가지야... 내 마법은 절대 빗나가지 않지! 각오해라!', alt:'보랏빛 모자를 쓴 금발 마법사가 수정 지팡이를 들고 활짝 웃는다. 둥근 청록색 눈에서 별빛이 반짝이고 두 볼에 홍조가 돈다.' },
    { id:'throne', dwell:3800, scene:'검은 왕좌', who:'마왕성', role:'narrator', art:'intro-throne', line:'문이 열리자, 대마왕이 왕좌에서 두 사람을 내려다보았다.', alt:'육중한 성문이 양옆으로 열리며 왕좌에 앉은 거대한 뿔의 대마왕과 계단 아래 선 두 주인공이 드러난다.' },
    { id:'charge', dwell:1800, scene:'왕좌의 계단', who:'검사와 마법사', role:'both', art:'intro-charge', line:'죽어라아앗!!!', alt:'두 사람이 함께 왕좌의 계단을 뛰어오른다. 검사 뒤로 붉은 목도리가, 마법사 뒤로 모자 리본이 휘날린다.' },
    { id:'cast', dwell:2850, scene:'리버스 인외', who:'대마왕', role:'king', art:'intro-cast', line:'리버스 인외', alt:'왕좌에 앉은 대마왕이 양손을 펼친다. 왼쪽 손바닥에서 발사된 빛이 검사를, 오른쪽 빛이 마법사를 관통한다. 섬광이 걷히자 계단만 남는다.' },
    { id:'dark', dwell:7250, scene:'암전', who:'대마왕', role:'king', line:'인간은 너무나도 약하구나... 더 강해지고 더 변한 모습으로 나를 찾아와라... 그 때 상대해주지...', alt:'암전. 대마왕의 두 눈만 어둠에 희미하게 떠오른다.' },
    { id:'reveal', dwell:4400, scene:'왕좌 아래', who:'검과 지팡이', role:'both', art:'intro-landing', line:'검사는 한 자루의 검이, 마법사는 한 자루의 지팡이가 되었다.', alt:'두 사람이 사라진 자리에 얼굴 표정이 새겨진 검과 수정 지팡이가 데굴데굴 떨어진다.' }
  ];

  const witchShots = legacyShots.map(shot=>({
    ...shot,
    scene:shot.scene.replace('마왕성','마녀의 성').replace('검은 왕좌','달빛 왕좌'),
    ...(shot.id==='throne'?{art:'demo-witch',who:'마녀',role:'wand',line:'오랜만에 손님이 왔네. 어디, 너희에게 딱 맞는 모습을 찾아줄까?',alt:'달빛 아래 은빛 머리의 마녀가 보랏빛 마법을 피워 올린다.'}:{}),
    ...(shot.id==='cast'?{art:'demo-witch',who:'마녀',role:'wand',line:'리버스 인외!',alt:'마녀의 손끝에서 퍼진 빛이 검사와 마법사를 집어삼킨다.'}:{}),
    ...(shot.id==='dark'?{id:'witch-taunt',art:'demo-witch',who:'마녀',role:'wand',scene:'달빛 왕좌',dwell:4700,line:'내 성의 세 관문을 지나오렴. 그때도 지금과 같은 모습일지는 모르겠지만!',alt:'작은 미소를 지은 마녀가 두 모험가를 성 안으로 보낸다.'}:{}),
  }));
  let shots=legacyShots;
  let shell = null, page = -1, onDone = null, animationFrame = 0, drawModel = null;
  let auto = true, frozen = false, popupOpen = false, unfocused = false, lifecyclePaused = false;
  let elapsed = 0, remaining = 0, lastTime = 0, lastProgress = -1, lastAutoCut = -Infinity;
  const asset = id => window.HellArt.url(id);

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function picture(id, cls) {
    const img = el('img',cls);
    img.alt = '';
    img.draggable = false;
    img.src = asset(id);
    return img;
  }

  function backdrop(frame, shot) {
    const image = shot.id === 'reveal' || shot.art==='demo-witch' ? shot.art :
      shot.id === 'swordsman' || shot.id === 'mage' ? 'intro-doors' : 'intro-landing';
    const background = el('div','ci-scenery');
    background.append(picture(image,'ci-scenery-art'));
    frame.append(background);
  }

  function animateModel(canvas, draw) {
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastDraw=-Infinity;
    drawModel=time=>{
      if(time-lastDraw<1000/30-.6) return;
      lastDraw=time;
      const oldWidth=canvas.width,oldHeight=canvas.height;
      if(window.Hell3D.fit(canvas,1120)) {
        const resized=canvas.width!==oldWidth||canvas.height!==oldHeight;
        if(!reducedMotion || resized || !canvas.dataset.painted) {
          const keep=draw(reducedMotion?2.4:time/1000);
          canvas.dataset.painted='true';
          if(keep===false) drawModel=null;
        }
      }
    };
    drawModel(0);
  }

  function doorFrame(frame) {
    const portal=el('canvas','ci-portal');
    portal.setAttribute('aria-hidden','true');
    frame.append(portal);
    window.HellApp?.sound('door');
    animateModel(portal,time=>{
      if(time>=1.38) { portal.remove(); return false; }
      const t=Math.max(0,Math.min(1,(time-.13)/1.06));
      window.Hell3D.poster(portal,'portal',time,{open:t*t*(3-2*t)});
      portal.style.opacity=String(Math.min(1,Math.max(0,(1.38-time)/.24)));
    });
  }

  function drift(frame, shot) {
    const drift = el('div','ci-atmos');
    const count = shot.id === 'reveal' ? 9 : 16;
    for (let i=0; i<count; i++) {
      const spark = el('i');
      spark.style.setProperty('--x', ((i*67+9)%99)+'%');
      spark.style.setProperty('--y', ((i*43+13)%89+7)+'%');
      spark.style.setProperty('--delay', (-i*.377).toFixed(2)+'s');
      spark.style.setProperty('--travel', (11+(i%5)*5)+'px');
      drift.append(spark);
    }
    frame.append(drift);
  }

  // Coordinates refer to visible palms and human figures in the exact 3:2 cast cel.
  function addRay(plate, from, hit, isFirst) {
    const dx=hit[0]-from[0], dy=(hit[1]-from[1])*2/3;
    const ray = el('div','ci-ray');
    ray.style.left = from[0]+'%';
    ray.style.top = from[1]+'%';
    ray.style.width = Math.hypot(dx,dy)*1.2+'%';
    ray.style.transform = 'rotate('+Math.atan2(dy,dx)+'rad)';
    const beam = el('i','ci-ray-core');
    if (isFirst) beam.dataset.cue = 'spell';
    ray.append(beam);
    const palm = el('div','ci-palm');
    palm.style.left = from[0]+'%';
    palm.style.top = from[1]+'%';
    palm.append(el('i'));
    const burst=el('div','ci-impact');
    burst.style.left = hit[0]+'%';
    burst.style.top = hit[1]+'%';
    const star=el('i','ci-burst'), ring=el('i','ci-impact-ring');
    if(isFirst) star.dataset.cue = 'hit';
    burst.append(star,ring);
    plate.append(palm,ray,burst);
  }

  function cast(plate, frame) {
    plate.append(picture('intro-afterflash','ci-afterflash'));
    addRay(plate,[18.1,34.4],[20.7,81.8],true);
    addRay(plate,[83.3,34.6],[80.2,84.4],false);
    frame.append(el('div','ci-flash'));
  }

  function dark(frame) {
    const eyes = el('div','ci-dark-eyes');
    eyes.append(picture('intro-gaze',''));
    frame.append(eyes);
  }

  function reveal(frame) {
    const duo = el('div','ci-duo');
    const canvas = el('canvas','ci-reveal-models');
    canvas.setAttribute('aria-hidden','true');
    duo.append(canvas);
    for (const [id,name,number,reaction] of [['sword','검','1P','…?!'],['wand','지팡이','2P','어라?']]) {
      const actor=el('div','ci-item ci-item-'+id);
      const tag=el('div','ci-tag');
      tag.append(el('small','',number),el('b','',name));
      actor.append(el('span','ci-react',reaction),tag);
      duo.append(actor);
    }
    frame.append(duo);
    animateModel(canvas,time=>window.Hell3D.poster(canvas,'reveal',time));
  }

  function paint(shot) {
    drawModel=null;
    const frame = shell.querySelector('.ci-frame');
    frame.replaceChildren();
    frame.setAttribute('aria-label',shot.alt);
    if (shot.id === 'dark') { dark(frame); return; }
    backdrop(frame,shot);
    if (shot.id === 'reveal') {
      reveal(frame);
      drift(frame,shot);
      return;
    }
    const plate=el('div','ci-plate');
    plate.append(picture(shot.art,'ci-film'));
    frame.append(plate);
    if(shot.id==='cast'){
      if(shot.art==='demo-witch'){
        addRay(plate,[55,48],[86,32],true);
        addRay(plate,[55,48],[91,72],false);
        frame.append(el('div','ci-flash'));
      }else cast(plate,frame);
    }
    if (shot.id === 'charge') frame.append(el('div','ci-speed'));
    if(shot.id==='throne'&&shot.art!=='demo-witch')doorFrame(frame);
    drift(frame,shot);
  }

  function render() {
    const shot=shots[page];
    elapsed=0;
    remaining=shot.dwell;
    lastProgress=-1;
    shell.style.setProperty('--ci-progress','0');
    shell.dataset.art=shot.id;
    shell.dataset.who=shot.role;
    shell.querySelector('.ci-place').textContent=shot.scene;
    shell.querySelector('.ci-speaker').textContent=shot.who;
    shell.querySelector('.ci-counter').textContent=String(page+1).padStart(2,'0')+' / '+String(shots.length).padStart(2,'0');
    shell.querySelector('.ci-line').textContent=shot.line;
    shell.querySelector('.ci-continue').textContent=page === shots.length-1 ? '던전 입장' : '다음';
    for (const [i,step] of Array.from(shell.querySelectorAll('.ci-step')).entries()) step.classList.toggle('ci-lit',i<=page);
    const dialogue = shell.querySelector('.ci-dialog');
    dialogue.classList.remove('ci-enter-line');
    void dialogue.offsetWidth;
    dialogue.classList.add('ci-enter-line');
    paint(shot);
    if(page>0) shell.querySelector('.ci-frame').append(el('i','ci-cut-in'));
    lastTime=performance.now();
  }

  function accrue(now) {
    const delta=Math.max(0,now-lastTime);
    lastTime=Math.max(now,lastTime);
    if(frozen) return;
    elapsed+=delta;
    if(auto) remaining=Math.max(0,remaining-delta);
  }

  function schedule() {
    if(shell && !frozen && !animationFrame) animationFrame=requestAnimationFrame(tick);
  }

  function tick(now) {
    animationFrame=0;
    if(!shell || frozen) return;
    accrue(now);
    if(auto && remaining===0) {
      lastAutoCut=performance.now();
      next('auto');
      if(!shell) return;
    }
    drawModel?.(elapsed);
    const progress=Math.round((1-remaining/shots[page].dwell)*100);
    if(progress!==lastProgress) {
      shell.style.setProperty('--ci-progress',String(progress/100));
      lastProgress=progress;
    }
    schedule();
  }

  function syncFocus() {
    if(!shell) return;
    const hold=document.hidden||popupOpen||unfocused||lifecyclePaused;
    if(hold===frozen) return;
    accrue(performance.now());
    frozen=hold;
    shell.dataset.frozen=String(frozen);
    if(frozen) {
      cancelAnimationFrame(animationFrame);
      animationFrame=0;
    } else schedule();
  }

  function suspend(value) {
    popupOpen=!!value;
    syncFocus();
  }

  function toggleAuto() {
    if(!shell || frozen) return;
    accrue(performance.now());
    auto=!auto;
    shell.dataset.auto=String(auto);
    const button=shell.querySelector('.ci-auto');
    button.setAttribute('aria-pressed',String(auto));
    button.title=auto?'자동 넘김 멈추기':'자동 넘김 이어서 재생';
    button.querySelector('.ci-auto-state').textContent=auto?'켬':'끔';
  }

  function start(callback,{witch=false}={}) {
    stop();
    shots=witch?witchShots:legacyShots;
    const host=document.getElementById('introView');
    if (!host) throw new Error('introView is missing');
    onDone=typeof callback==='function' ? callback : null;
    page=0;
    auto=true;popupOpen=false;unfocused=!document.hasFocus();frozen=document.hidden||unfocused||lifecyclePaused;
    lastAutoCut=-Infinity;
    shell=el('div','ci-shell');
    shell.lang='ko';
    shell.dataset.auto='true';shell.dataset.frozen=String(frozen);
    shell.innerHTML='<div class="ci-header"><div class="ci-heading"><span class="ci-knot" aria-hidden="true">✦</span><b>서막</b><i></i><span class="ci-place"></span></div><div class="ci-transport"><button class="ci-auto" type="button" data-intro-control="auto" aria-label="자동 넘김" aria-pressed="true" title="자동 넘김 멈추기"><span>자동 넘김</span><b class="ci-auto-state">켬</b></button><button class="ci-skip" type="button" data-intro-control="skip">건너뛰기 <span aria-hidden="true">»</span></button></div></div><div class="ci-frame" role="img"></div><div class="ci-dialog" aria-live="polite" aria-atomic="true"><div class="ci-credit"><span class="ci-speaker"></span><i class="ci-rule"></i><span class="ci-steps" aria-hidden="true"></span><span class="ci-counter"></span></div><div class="ci-speech"><p class="ci-line"></p><button class="ci-next" type="button" data-intro-control="next"><span class="ci-continue"></span><span aria-hidden="true">▸</span></button></div></div>';
    const steps=shell.querySelector('.ci-steps');
    shots.forEach(()=>steps.append(el('i','ci-step')));
    host.replaceChildren(shell);
    shell.addEventListener('pointerdown',event=>{
      if(!event.target.closest('[data-intro-control]')) document.activeElement?.blur?.();
    });
    for (const button of shell.querySelectorAll('[data-intro-control]')) {
      for (const type of ['pointerdown','mousedown','pointerup','mouseup']) button.addEventListener(type,e=>e.stopPropagation());
      button.addEventListener('click',event=>{
        event.stopPropagation();
        if(event.detail>0) button.blur();
        if(button.dataset.introControl==='auto') toggleAuto();
        else if(button.dataset.introControl==='skip') finish('skip');
        else advance();
      });
    }
    shell.addEventListener('animationstart',e=>{
      const cue=e.target.dataset.cue;
      if(cue && !frozen) window.HellApp?.sound(cue);
    });
    render();
    schedule();
  }

  function next(reason) {
    if (page<0) return;
    if (page===shots.length-1) { finish(reason); return; }
    page++;
    render();
  }
  function advance() {
    // A press arriving on the same beat as an automatic cut belongs to the
    // departing line. Consecutive deliberate manual presses remain responsive.
    if(frozen || performance.now()-lastAutoCut<210) return;
    next('manual');
  }
  function stop() {
    cancelAnimationFrame(animationFrame);
    animationFrame=0;drawModel=null;
    shell?.remove();
    page=-1;
    shell=null;
    onDone=null;
  }
  function finish(reason='skip') {
    if(page<0) return;
    const callback=onDone;
    stop();
    callback?.(reason);
  }
  window.addEventListener('blur',()=>{unfocused=true;syncFocus()});
  window.addEventListener('focus',()=>{unfocused=false;syncFocus()});
  document.addEventListener('visibilitychange',syncFocus);
  document.addEventListener('freeze',()=>{lifecyclePaused=true;syncFocus()});
  document.addEventListener('resume',()=>{lifecyclePaused=false;syncFocus()});
  window.HellIntro=Object.freeze({start,advance,skip:finish,stop,suspend});
})();
