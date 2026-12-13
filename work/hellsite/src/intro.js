(() => {
  'use strict';

  const {introShots,outroShots,restoredShots,encore,spellTiming,titleFade}=window.HellMoonStory;
  let shots=introShots, fadeStart=null;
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

  function drift(frame) {
    const drift = el('div','ci-atmos');
    for (let i=0; i<16; i++) {
      const spark = el('i');
      spark.style.setProperty('--x', ((i*67+9)%99)+'%');
      spark.style.setProperty('--y', ((i*43+13)%89+7)+'%');
      spark.style.setProperty('--delay', (-i*.377).toFixed(2)+'s');
      spark.style.setProperty('--travel', (11+(i%5)*5)+'px');
      drift.append(spark);
    }
    frame.append(drift);
  }

  function reveal(frame) {
    const duo = el('div','ci-duo');
    for (const [id,name,number] of [['sword','검','1P'],['wand','지팡이','2P']]) {
      const actor=el('div','ci-item ci-item-'+id);
      const tag=el('div','ci-tag');
      tag.append(el('small','',number),el('b','',name));
      actor.append(tag);
      duo.append(actor);
    }
    frame.append(duo);
  }

  const spellLabels=[
    ['awaken','금빛 검과 민트빛 지팡이가 둥실 떠올라 놀란 눈으로 서로를 바라본다.'],
    ['flight','두 표정이 각각 검과 지팡이로 날아간다.'],
    ['spawn','표정 없는 검과 지팡이가 떠오른다.'],
    ['vanish','두 사람의 표정만 허공에 남았다.'],
    ['impact','마법에 동시에 맞은 두 사람의 몸이 조각조각 흩어져 별빛이 된다.']
  ];
  function animate(frame,canvas,shot){
    const stage=window.HellMoonStage;
    let last=-Infinity,still,faceArt;
    drawModel=time=>{
      const low=reduced(),ms=low?stage.still(shot,elapsed):elapsed;
      if(!low&&time-last<1000/30-.6)return;
      const {width,height}=canvas;
      if(!window.Hell3D.fit(canvas,1280))return;
      const art=window.Hell3D.faceArt();
      if(low&&ms===still&&art===faceArt&&canvas.width===width&&canvas.height===height)return;
      last=time;still=low?ms:undefined;faceArt=art;
      stage.draw(canvas,shot,ms,time,low);
      if(shot.id==='cast'){
        const mark=spellLabels.find(([key])=>ms>=spellTiming[key]);
        if(mark&&frame.dataset.spell!==mark[0]){
          frame.dataset.spell=mark[0];
          frame.setAttribute('aria-label',mark[1]);
          if(mark[0]==='awaken')shell.querySelector('.ci-continue').textContent='다음';
        }
      }
    };
    drawModel(setTime);
  }

  let setTime=0,cues=[];
  const reduced=()=>(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  function scheduleCues(shot){
    window.HellApp?.stopWitchLine?.();
    cues=shot.signals.map(({at,sound})=>[at,sound]);
    if(shot.line)cues.push([shot.beats?.[0]?.at??0,'reading']);
    for(const beat of shot.beats??[])if(shot.role!=='narrator')cues.push([beat.at,'word',beat]);
    cues.sort((a,b)=>a[0]-b[0]);
  }
  function paint(shot,continuation){
    const frame=shell.querySelector('.ci-frame');
    frame.setAttribute('aria-label',shot.alt??shot.title);
    if(continuation)return animate(frame,frame.querySelector('canvas'),shot);
    drawModel=null;
    delete frame.dataset.spell;
    frame.replaceChildren();
    if(shot.title){
      frame.removeAttribute('role');
      const backdrop=el('div','ci-afterglow');
      backdrop.append(picture(shot.collected===10?'true-ending-victory':'outro-witch-flee','ci-memory'));
      const card=el('div','ci-end-card');
      const seal=el('div','ci-seal');
      seal.setAttribute('aria-hidden','true');
      for(let i=0;i<10;i++){
        const jewel=el('i',i<shot.collected?'lit':'');
        jewel.style.setProperty('--step',i);
        seal.append(jewel);
      }
      const back=el('button','ci-end-return','타이틀로');
      back.type='button';back.dataset.introControl='end';
      back.addEventListener('click',event=>{event.stopPropagation();advance();});
      card.append(seal,el('h1','ci-end-title',shot.title),el('p','ci-end-subtitle',shot.subtitle),back);
      frame.append(backdrop);drift(frame);frame.append(card);
      return;
    }
    frame.setAttribute('role','img');
    const canvas=el('canvas','ci-stage');
    canvas.setAttribute('aria-hidden','true');
    frame.append(canvas);
    if(shot.set==='reveal')reveal(frame);
    if(shot.id==='outro-true-victory')frame.append(el('i','ci-restore-rays'),el('i','ci-restore-flash'));
    if(shot.id==='charge')frame.append(el('i','ci-rush'));
    animate(frame,canvas,shot);
  }

  // Reveal short phrases in speech rhythm, leaving a single accessible line. A press still advances.
  function lineFor(shot){
    const node=shell.querySelector('.ci-line'),line=shot.line??'';
    node.setAttribute('aria-label',line);
    node.replaceChildren();
    for(const {word,at} of shot.beats??[]){
      if(node.childElementCount)node.append(' ');
      const part=el('span','ci-word',word);
      part.setAttribute('aria-hidden','true');
      part.style.setProperty('--say',at+'ms');
      node.append(part);
    }
  }

  function render() {
    const shot=shots[page];
    const continuation=!!shot.set&&page>0&&shot.set===shots[page-1].set;
    setTime=continuation?setTime+elapsed:0;
    scheduleCues(shot);
    fadeStart=null;
    delete shell.dataset.fadingOut;
    elapsed=0;
    remaining=shot.dwell;
    lastProgress=-1;
    shell.style.setProperty('--ci-progress','0');
    shell.dataset.shot=shot.id;
    shell.dataset.art=shot.set??(shots===restoredShots&&shot.art?shot.art:shot.id);
    shell.toggleAttribute('data-end',!!shot.title);
    shell.style.setProperty('--ci-fade-time',(shot.fadeOut??titleFade)+'ms');
    shell.dataset.who=shot.role??'narrator';
    shell.querySelector('.ci-place').textContent=shot.scene??'';
    shell.querySelector('.ci-speaker').textContent=shot.who??'';
    lineFor(shot);
    shell.querySelector('.ci-continue').textContent=shot.title?(linked()?'대기실로':'타이틀로'):shot.id==='cast'?'변신 보기':page===shots.length-1?'출발':'다음';
    for (const [i,step] of Array.from(shell.querySelectorAll('.ci-step')).entries()) step.classList.toggle('ci-lit',i<=page);
    const dialogue = shell.querySelector('.ci-dialog');
    dialogue.classList.remove('ci-enter-line');
    void dialogue.offsetWidth;
    dialogue.classList.add('ci-enter-line');
    paint(shot,continuation);
    if(!continuation&&!shot.title) shell.querySelector('.ci-frame').append(el('i','ci-cut-in'));
    lastTime=performance.now();
  }

  const linked=()=>!!window.HellApp?.online;
  function accrue(now) {
    if(linked())return;
    // Do not discard a complete spoken line when a shader first compiles on a slow GPU.
    const delta=Math.min(220,Math.max(0,now-lastTime));
    lastTime=Math.max(now,lastTime);
    if(frozen) return;
    elapsed+=delta;
    if(auto) remaining=Math.max(0,remaining-delta);
  }

  function schedule() {
    if(!linked()&&shell&&!frozen&&!animationFrame)animationFrame=requestAnimationFrame(tick);
  }

  function drive(dt,input,render){
    if(!shell)return;
    if(input.p1.skip){finish('skip');return;}
    if(input.p1.next||input.p2.next||input.p1.action||input.p2.action)advance();
    if(!shell)return;
    elapsed+=dt*1000;
    if(auto)remaining=Math.max(0,remaining-dt*1000);
    tick(lastTime,render);
  }
  function tick(now,renderFrame=true) {
    animationFrame=0;
    if(!shell||frozen&&!linked())return;
    accrue(now);
    if(fadeStart!==null){
      if(elapsed-fadeStart>=(shots[page].fadeOut??titleFade))jump();
    }else if(auto && remaining===0 && !shots[page].title && (linked()||!window.HellSoundMix?.reading)) {
      lastAutoCut=performance.now();
      next('auto');
      if(!shell) return;
    }
    while(cues.length&&elapsed>=cues[0][0]){
      const [at,id,beat]=cues.shift();
      if(id==='reading'){
        if(elapsed-at<300)window.HellApp?.readLine?.(shots[page]);
      }else if(id==='word'){
        if(elapsed-at<118)window.HellApp?.dialogueTone?.(shots[page].role,beat);
      }else if(elapsed-at<440)window.HellApp?.sound?.(id);
    }
    if(renderFrame){
      drawModel?.(setTime+elapsed);
    }
    const progress=shots[page].dwell?Math.round((1-remaining/shots[page].dwell)*100):0;
    if(progress!==lastProgress) {
      shell.style.setProperty('--ci-progress',String(progress/100));
      lastProgress=progress;
    }
    schedule();
  }

  function syncFocus() {
    if(!shell) return;
    const hold=document.hidden||popupOpen||!linked()&&unfocused||lifecyclePaused;
    if(hold===frozen) return;
    accrue(performance.now());
    frozen=hold;
    shell.dataset.frozen=String(frozen);
    if(frozen) {
      window.HellApp?.stopWitchLine?.();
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
    button.title=auto?'자동 넘김 끄기':'자동 넘김 켜기';
    button.querySelector('.ci-auto-state').textContent=auto?'켬':'끔';
  }

  const isOpening=()=>shots===introShots||shots[0]===encore;
  function start(callback,sequence=introShots,firstPage=0) {
    stop();
    const host=document.getElementById('introView');
    if (!host) throw new Error('introView is missing');
    shots=sequence;
    host.setAttribute('aria-label',isOpening()?'인트로':'아웃트로');
    onDone=typeof callback==='function' ? callback : null;
    page=firstPage;
    auto=true;popupOpen=false;unfocused=!document.hasFocus();frozen=document.hidden||!linked()&&unfocused||lifecyclePaused;
    lastAutoCut=-Infinity;
    shell=el('div','ci-shell');
    const matte=el('div','ci-matte');
    matte.setAttribute('aria-hidden','true');
    shell.lang='ko';
    shell.dataset.auto='true';shell.dataset.frozen=String(frozen);
    shell.innerHTML='<div class="ci-header"><div class="ci-heading"><span class="ci-knot" aria-hidden="true">✦</span><span class="ci-place"></span></div><div class="ci-transport"><button class="ci-auto" type="button" data-intro-control="auto" aria-label="자동 넘김" aria-pressed="true" title="자동 넘김 끄기"><span>자동 넘김</span><b class="ci-auto-state">켬</b></button><button class="ci-skip" type="button" data-intro-control="skip" aria-keyshortcuts="Escape">건너뛰기 <kbd>(ESC)</kbd></button></div></div><div class="ci-frame" role="img"></div><div class="ci-dialog" aria-live="polite" aria-atomic="true"><div class="ci-credit"><span class="ci-speaker"></span><i class="ci-rule"></i><span class="ci-steps" aria-hidden="true"></span></div><div class="ci-speech"><p class="ci-line"></p><button class="ci-next" type="button" data-intro-control="next"><span class="ci-continue"></span><span aria-hidden="true">▸</span></button></div></div>';
    if(linked()){
      // Esc is reserved for a shared pause. The host may still skip by tapping.
      const skip=shell.querySelector('.ci-skip');
      skip.removeAttribute('aria-keyshortcuts');skip.querySelector('kbd').remove();
    }
    shell.append(matte);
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
        if(linked()){
          window.HellApp.online.choice(button.dataset.introControl);return;
        }
        if(button.dataset.introControl==='auto') toggleAuto();
        else if(button.dataset.introControl==='skip') finish('skip');
        else advance();
      });
    }
    render();
    schedule();
  }

  function next(reason) {
    if (page<0||fadeStart!==null) return;
    if (page===shots.length-1) { finish(reason); return; }
    if(shots[page+1].title&&(linked()||!(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches))){
      accrue(performance.now());
      fadeStart=elapsed;
      shell.dataset.fadingOut='';
      return;
    }
    jump();
  }
  function jump() {
    page++;
    render();
  }
  function advance() {
    // A press arriving on the same beat as an automatic cut belongs to the
    // departing line. Consecutive deliberate manual presses remain responsive.
    if(linked()?elapsed<170:frozen||performance.now()-lastAutoCut<210)return;
    if(shots[page]?.id==='cast'&&elapsed<spellTiming.awaken){
      elapsed=spellTiming.settled;
      remaining=Math.min(remaining,shots[page].dwell-elapsed);
      lastTime=Math.max(lastTime,performance.now());
      drawModel?.(elapsed);
      return;
    }
    next('manual');
  }
  function stop() {
    if(shell)window.HellApp?.stopWitchLine?.();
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
  function startOutro(callback,options={}){
    const {trueEnding=false,total=10,collected=0}=options;
    if(trueEnding===true){start(callback,restoredShots);return;}
    const count=Math.min(total,Math.max(0,Math.floor(collected)));
    const subtitle=`몸 찾기  ${count} / ${total}  ·  전부 찾으면 진 엔딩`;
    const roster=options.pieces;
    const order=window.HellBodyParts?.ORDER??[];
    const valid=Array.isArray(roster)&&roster.length===2&&roster.every(list=>
      Array.isArray(list)&&list.length<=order.length&&new Set(list).size===list.length&&list.every(id=>order.includes(id)));
    const pieces=valid&&roster[0].length+roster[1].length===count?roster.map(list=>list.slice()):[[],[]];
    const pair=pieces[0].includes('leftArm')&&pieces[1].includes('rightArm');
    const scene=outroShots.slice(0,-1).map(shot=>({...shot,pieces}));
    if(pair){
      const contact=scene.find(shot=>shot.id==='outro-clink');
      contact.signals=contact.signals.map(s=>s.sound==='clink'?{...s,sound:'five'}:s);
      contact.alt='몸을 일부 되찾은 검과 지팡이가 손바닥을 마주치며 웃는다.';
    }
    start(callback,[...scene,{...outroShots.at(-1),subtitle,collected:count}]);
  }
  const introEdition='moon-diorama';
  let storyIntroSeen=false;
  try{storyIntroSeen=localStorage.getItem('hell.story.introSeen')===introEdition;}catch{}
  function startIntro(callback,story=false){
    start(reason=>{
      if(story&&!storyIntroSeen){
        storyIntroSeen=true;
        try{localStorage.setItem('hell.story.introSeen',introEdition);}catch{}
      }
      callback?.(reason);
    },story&&storyIntroSeen?[encore]:introShots);
  }
  window.HellIntro=Object.freeze({start:startIntro,startOutro,advance,skip:finish,stop,suspend,drive,
    get frameId(){return [shots[page]?.id,page,Math.round(elapsed)].join('/');},
    get isOutro(){return page>=0&&!isOpening();}});
})();
