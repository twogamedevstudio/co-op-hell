(() => {
  'use strict';

  const spellTiming = Object.freeze({charge:200,fire:700,impact:995,spawn:1095,settled:1730});
  const clearedThrone = 'intro-witch-cast-cleared';
  const introShots = [
    { id:'swordsman', dwell:4800, scene:'성문 앞', who:'검사', role:'sword', art:'intro-swordsman', line:'드디어 마지막 보스만 남았군...', alt:'붉은 목도리를 두른 검사가 검을 어깨에 걸친다.' },
    { id:'mage', dwell:5150, scene:'성문 앞', who:'마법사', role:'wand', art:'intro-mage', line:'이 앞에 마녀는 내가 마무리하겠어!', alt:'금발 마법사가 청록색 보석 지팡이를 들고 웃는다.' },
    { id:'throne', dwell:4150, scene:'왕좌의 방', who:'마녀', role:'witch', art:'intro-witch-throne', line:'반가워 용사 듀오! 검사와 마법사라... 강해보이는 조합이네', alt:'은발 마녀가 왕좌에 앉아 한 손을 내민다.' },
    { id:'charge', dwell:2000, scene:'왕좌의 방', who:'검사 & 마법사', role:'both', art:'intro-witch-charge', line:'닥쳐라 바로 죽여주지!!!', alt:'검사와 마법사가 마녀를 향해 계단을 뛰어오른다.' },
    { id:'cast', dwell:3300, scene:'왕좌의 방', who:'마녀', role:'witch', art:'intro-witch-cast', line:'리버스 인외!', alt:'마녀가 양손에서 두 사람에게 마법을 쏜다.' },
    { id:'witch-taunt', dwell:5150, scene:'왕좌의 방', who:'마녀', role:'witch', art:'intro-witch-taunt', line:'후훗 재밌는 모습이 되었네?\n다시 원래 모습으로 돌아오고싶다면 내 미니게임들을 통과해봐.', alt:'마녀가 모자챙을 들어 올리며 웃는다.' },
    { id:'reveal', dwell:4400, scene:'왕좌 아래', who:'검 & 지팡이', role:'both', art:'intro-landing', line:'이런 모습으로 어디까지 통과할 수 있을까...', alt:'눈과 입이 달린 검과 지팡이가 서로를 바라본다.' }
  ];
  const outroShots = [
    {id:'outro-witch-shock',dwell:6200,scene:'왕좌의 방',who:'마녀',role:'witch',art:'outro-witch-shock',line:'이..이럴수가 어떻게 그 모습으로 여기까지 오다니... 이게 협동의 힘...?',alt:'은발 마녀가 당황한 얼굴로 두 용사를 바라본다.'},
    {id:'outro-witch-flee',dwell:5300,scene:'왕좌의 방',who:'마녀',role:'witch',art:'outro-witch-flee',line:'다음에는 더 어려운 게임들과 다양한 마법들을 준비해주지...!',alt:'마녀가 왕좌의 방에서 달아난다.'},
    {id:'outro-title',title:'TO BE CONTINUED...',dwell:0}
  ];
  const restoredShots=[
    {id:'outro-true-victory',art:'true-ending-victory',scene:'왕좌의 방',who:'검사 & 마법사',role:'both',dwell:4200,
      line:'해냈다! 원래 몸과 머리까지 전부 되찾았어!',alt:'쓰러진 마녀 앞에서 원래 모습을 되찾은 검사와 마법사가 승리의 포즈를 취한다.'},
    {id:'outro-true-ambush',art:'true-ending-ambush',scene:'그들의 등 뒤',who:'???',role:'narrator',dwell:5600,fadeOut:1150,
      line:'…아직 끝나지 않았다.',alt:'기뻐하는 두 용사의 등 뒤에서 사물 머리를 한 두 보스가 조용히 그들을 노려본다.'},
    {id:'outro-true-end',title:'END',dwell:0}
  ];
  const titleFade=280;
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

  function backdrop(frame, shot) {
    const image = shot.id === 'swordsman' || shot.id === 'mage' ? 'intro-doors' : shot.art;
    const background = el('div','ci-scenery');
    background.append(picture(image,'ci-scenery-art'));
    frame.append(background);
    return background;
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

  function ambushMist(plate){
    const mist=el('div','ci-ambush-mist');
    mist.setAttribute('aria-hidden','true');
    mist.append(el('i','ci-mist-bank'),el('i','ci-mist-bank'));
    for(const [x,y,angle,color] of [[34.5,17.9,33,'#ffbd4f'],[36.9,19,-30,'#ffbd4f'],[66.4,15.4,30,'#55faff'],[69.2,14.7,-42,'#55faff']]){
      const eye=el('i','ci-mist-eye');
      eye.style.left=x+'%';eye.style.top=y+'%';eye.style.color=color;eye.style.setProperty('--angle',angle+'deg');
      mist.append(eye);
    }
    plate.append(mist);
  }

  function reveal(frame) {
    const duo = el('div','ci-duo');
    const canvas = el('canvas','ci-reveal-models');
    canvas.setAttribute('aria-hidden','true');
    duo.append(canvas);
    for (const [id,name,number] of [['sword','검','1P'],['wand','지팡이','2P']]) {
      const actor=el('div','ci-item ci-item-'+id);
      const tag=el('div','ci-tag');
      tag.append(el('small','',number),el('b','',name));
      actor.append(tag);
      duo.append(actor);
    }
    frame.append(duo);
    animateModel(canvas,time=>window.Hell3D.poster(canvas,'reveal',time));
  }

  function castSpell(frame,plate,scenery) {
    // Both layers use the same composition, including the pixels behind each visitor.
    const replaceLayers=[[plate,'ci-film'],[scenery,'ci-scenery-art']].map(([holder,cls])=>{
      const original=holder.firstElementChild;
      const empty=picture(clearedThrone,cls+' ci-cast-standby');
      holder.append(empty);
      return ()=>{original.remove();empty.classList.remove('ci-cast-standby');};
    });
    const artWidth=1672,artHeight=941;
    const beams=[
      {from:[527,417],bend:[418,455],to:[285,621],color:'255,117,228',tilt:-.23,
        shadow:new Path2D('M0-161 28-96 22 35 Q47 28 58 15 L70 26 Q69 53 48 59 L19 55 14 120 25 129 25 146 0 158-25 146-25 129-14 120-19 55-48 59 Q-69 53-70 26 L-58 15 Q-47 28-22 35 L-28-96Z')},
      {from:[1123,415],bend:[1245,455],to:[1381,622],color:'194,143,255',tilt:.22,
        shadow:new Path2D('M0-167 29-145 30-117 0-93-30-117-29-145Z M-57-130 Q-66-108-50-80 Q-36-63-13-61 L-15 116-23 130-15 147 0 160 15 147 23 130 15 116 13-61 Q36-63 50-80 Q66-108 57-130 Q51-103 30-91 L0-76-30-91 Q-51-103-57-130Z')}
    ];
    const canvas=el('canvas','ci-spell');
    canvas.width=1280;
    canvas.height=720;
    canvas.setAttribute('aria-hidden','true');
    plate.append(canvas);
    const ctx=canvas.getContext('2d');
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const progress=(time,start,end)=>Math.min(1,Math.max(0,(time-start)/(end-start)));
    const {charge:chargeAt,fire,impact:contact,spawn,settled}=spellTiming;
    let fired=false,hit=false,revealed=false;

    function glow(x,y,radius,color,alpha) {
      const light=ctx.createRadialGradient(x,y,0,x,y,radius);
      light.addColorStop(0,`rgba(255,245,255,${alpha})`);
      light.addColorStop(.19,`rgba(${color},${alpha*.9})`);
      light.addColorStop(.48,`rgba(${color},${alpha*.28})`);
      light.addColorStop(1,`rgba(${color},0)`);
      ctx.fillStyle=light;
      ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }

    function drawBeam(beam,length,alpha,time) {
      const {from,bend,to,color}=beam;
      ctx.beginPath();
      ctx.moveTo(...from);
      for(let i=1;i<=24;i++) {
        const t=length*i/24,inv=1-t;
        const ripple=reduced?0:Math.sin(43*t-time/36)*Math.sin(Math.PI*t)*7;
        ctx.lineTo(inv*inv*from[0]+2*inv*t*bend[0]+t*t*to[0]+ripple,
                   inv*inv*from[1]+2*inv*t*bend[1]+t*t*to[1]-ripple*.6);
      }
      ctx.lineCap='round';
      ctx.lineJoin='round';
      for(const [width,ink,opacity] of [[58,color,.08],[34,color,.17],[18,color,.42],[10,color,.95],[3.5,'255,244,255',1]]) {
        ctx.lineWidth=width;
        ctx.strokeStyle=`rgba(${ink},${alpha*opacity})`;
        ctx.stroke();
      }
    }

    function impact(beam,age,alpha) {
      const [x,y]=beam.to;
      glow(x,y,118+96*age,beam.color,alpha);
      if(reduced) return;
      ctx.beginPath();
      ctx.ellipse(x,y,12+69*age,9+48*age,-.24,0,Math.PI*2);
      ctx.lineWidth=4*(1-age)+1;
      ctx.strokeStyle=`rgba(${beam.color},${alpha*.84})`;
      ctx.stroke();
      for(let i=0;i<13;i++) {
        const angle=i*Math.PI*2/13, distance=15+(60+i%4*22)*age;
        const dx=Math.cos(angle),dy=Math.sin(angle);
        ctx.beginPath();
        ctx.moveTo(x+distance*dx,y+distance*dy+26*age*age);
        ctx.lineTo(x+(distance+19*(1-age))*dx,y+(distance+19*(1-age))*dy+26*age*age);
        ctx.lineWidth=2.5;
        ctx.strokeStyle=`rgba(255,226,255,${alpha*.92})`;
        ctx.stroke();
      }
    }

    function silhouette(beam,time) {
      const leave=progress(time,spawn,spawn+365);
      const ease=1-(1-leave)**3;
      const size=reduced?1:.63+.37*ease+.11*Math.sin(leave*Math.PI);
      glow(...beam.to,176,beam.color,.18+.16*(1-leave));
      ctx.save();
      ctx.translate(beam.to[0],beam.to[1]-(reduced?0:17*ease));
      ctx.rotate(beam.tilt+(reduced?0:.18*(1-ease)*Math.sign(beam.tilt)));
      ctx.scale(size,size);
      ctx.globalAlpha=reduced?1:.78+.22*ease;
      ctx.lineJoin='round';
      ctx.shadowColor=`rgba(${beam.color},.64)`;
      ctx.shadowBlur=reduced?6:17;
      ctx.strokeStyle=`rgba(${beam.color},.74)`;
      ctx.lineWidth=4.8;
      ctx.stroke(beam.shadow);
      ctx.shadowBlur=0;
      ctx.fillStyle='#050309';
      ctx.fill(beam.shadow);
      ctx.restore();
    }

    drawModel=time=>{
      if(time>=fire && !fired) { fired=true; window.HellApp?.sound('spell'); }
      if(time>=contact && !hit) {
        hit=true;
        replaceLayers.forEach(replace=>replace());
        frame.dataset.spell='impact';
        frame.setAttribute('aria-label','빔이 닿자 왕좌 앞에서 두 모험가가 사라진다.');
        window.HellApp?.sound('hit');
      }
      if(time>=spawn && !revealed) {
        revealed=true;
        frame.dataset.spell='transformed';
        frame.setAttribute('aria-label','두 사람이 사라진 자리에서 왼쪽엔 검, 오른쪽엔 지팡이의 검은 실루엣이 떠오른다. 마녀는 같은 왕좌에 앉아 있다.');
        shell.querySelector('.ci-continue').textContent='다음';
      }
      if(!ctx) return;
      ctx.setTransform(canvas.width/artWidth,0,0,canvas.height/artHeight,0,0);
      ctx.clearRect(0,0,artWidth,artHeight);
      const charge=progress(time,chargeAt,fire);
      const darkness=.26*charge*(1-progress(time,fire,spawn))+(reduced?.06:.13)*progress(time,spawn,settled);
      if(darkness) {
        ctx.fillStyle=`rgba(12,4,25,${darkness})`;
        ctx.fillRect(0,0,artWidth,artHeight);
      }

      const travel=reduced?Number(hit):progress(time,fire,contact);
      const beamAlpha=1-progress(time,contact+35,spawn+280);
      const chargeAlpha=charge*(1-progress(time,contact-30,spawn+215));
      const age=progress(time,contact,settled-35);
      for(const beam of beams) {
        if(travel && beamAlpha) drawBeam(beam,travel,beamAlpha,time);
        if(chargeAlpha) glow(...beam.from,36+42*charge,beam.color,chargeAlpha*.96);
        if(hit && age<1) impact(beam,age,(1-age)*(reduced?.45:.94));
      }
      const flash=reduced?0:progress(time,contact-30,contact+32)*(1-progress(time,contact+32,spawn+160));
      if(flash) {
        ctx.fillStyle=`rgba(255,218,254,${flash*.31})`;
        ctx.fillRect(0,0,artWidth,artHeight);
      }
      if(revealed)beams.forEach(beam=>silhouette(beam,time));
      if(time>=settled)drawModel=null;
    };
  }

  function paint(shot) {
    drawModel=null;
    const frame = shell.querySelector('.ci-frame');
    delete frame.dataset.spell;
    frame.replaceChildren();
    if(shot.title){
      frame.removeAttribute('role');
      frame.removeAttribute('aria-label');
      const title=el('h1','ci-end-title',shot.title);
      title.lang='en';
      const card=el('div','ci-end-card');
      card.append(title);
      if(shot.subtitle)card.append(el('p','ci-end-subtitle',shot.subtitle));
      else{
        const back=el('button','ci-end-return',shot.title);
        back.type='button';back.setAttribute('aria-label','END · 타이틀로');
        back.onclick=advance;
        title.replaceChildren(back);
      }
      frame.append(card);
      return;
    }
    frame.setAttribute('aria-label',shot.alt);
    const scenery=backdrop(frame,shot);
    if (shot.id === 'reveal') {
      reveal(frame);
      drift(frame,shot);
      return;
    }
    const plate=el('div','ci-plate');
    plate.append(picture(shot.art,'ci-film'));
    if(shot.id==='outro-true-ambush')ambushMist(plate);
    frame.append(plate);
    if(shot.id.startsWith('outro-witch')){
      const canvas=el('canvas','ci-outro-models');
      canvas.setAttribute('aria-hidden','true');
      plate.append(canvas);
      frame.setAttribute('aria-label',shot.alt+' 검과 지팡이가 양쪽 아래에서 마녀를 바라본다.');
      animateModel(canvas,time=>window.Hell3D.poster(canvas,'outro',time));
    }
    if (shot.id === 'cast') castSpell(frame,plate,scenery);
    drift(frame,shot);
  }

  function render() {
    const shot=shots[page];
    fadeStart=null;
    delete shell.dataset.fadingOut;
    elapsed=0;
    remaining=shot.dwell;
    lastProgress=-1;
    shell.style.setProperty('--ci-progress','0');
    shell.dataset.shot=shot.id;
    shell.dataset.art=shots===restoredShots&&shot.art?shot.art:shot.id;
    shell.style.setProperty('--ci-fade-time',(shot.fadeOut??titleFade)+'ms');
    shell.dataset.who=shot.role??'narrator';
    shell.querySelector('.ci-place').textContent=shot.scene??'';
    shell.querySelector('.ci-speaker').textContent=shot.who??'';
    shell.querySelector('.ci-line').textContent=shot.line??'';
    shell.querySelector('.ci-continue').textContent=shot.title?'타이틀로':shot.id==='cast'?'변신 보기':page===shots.length-1?'출발':'다음';
    for (const [i,step] of Array.from(shell.querySelectorAll('.ci-step')).entries()) step.classList.toggle('ci-lit',i<=page);
    const dialogue = shell.querySelector('.ci-dialog');
    dialogue.classList.remove('ci-enter-line');
    void dialogue.offsetWidth;
    dialogue.classList.add('ci-enter-line');
    paint(shot);
    if(page>0&&!shot.title) shell.querySelector('.ci-frame').append(el('i','ci-cut-in'));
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
    if(fadeStart!==null){
      if(elapsed-fadeStart>=(shots[page].fadeOut??titleFade))jump();
    }else if(auto && remaining===0 && !shots[page].title) {
      lastAutoCut=performance.now();
      next('auto');
      if(!shell) return;
    }
    drawModel?.(elapsed);
    const progress=shots[page].dwell?Math.round((1-remaining/shots[page].dwell)*100):0;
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
    button.title=auto?'자동 넘김 끄기':'자동 넘김 켜기';
    button.querySelector('.ci-auto-state').textContent=auto?'켬':'끔';
  }

  function start(callback,sequence=introShots) {
    stop();
    const host=document.getElementById('introView');
    if (!host) throw new Error('introView is missing');
    shots=sequence;
    host.setAttribute('aria-label',sequence===introShots?'인트로':'아웃트로');
    onDone=typeof callback==='function' ? callback : null;
    page=0;
    auto=true;popupOpen=false;unfocused=!document.hasFocus();frozen=document.hidden||unfocused||lifecyclePaused;
    lastAutoCut=-Infinity;
    shell=el('div','ci-shell');
    shell.lang='ko';
    shell.dataset.auto='true';shell.dataset.frozen=String(frozen);
    shell.innerHTML='<div class="ci-header"><div class="ci-heading"><span class="ci-knot" aria-hidden="true">✦</span><span class="ci-place"></span></div><div class="ci-transport"><button class="ci-auto" type="button" data-intro-control="auto" aria-label="자동 넘김" aria-pressed="true" title="자동 넘김 끄기"><span>자동 넘김</span><b class="ci-auto-state">켬</b></button><button class="ci-skip" type="button" data-intro-control="skip" aria-keyshortcuts="Escape">건너뛰기 <kbd>(ESC)</kbd></button></div></div><div class="ci-frame" role="img"></div><div class="ci-dialog" aria-live="polite" aria-atomic="true"><div class="ci-credit"><span class="ci-speaker"></span><i class="ci-rule"></i><span class="ci-steps" aria-hidden="true"></span></div><div class="ci-speech"><p class="ci-line"></p><button class="ci-next" type="button" data-intro-control="next"><span class="ci-continue"></span><span aria-hidden="true">▸</span></button></div></div>';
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
    render();
    schedule();
  }

  function next(reason) {
    if (page<0||fadeStart!==null) return;
    if (page===shots.length-1) { finish(reason); return; }
    if(shots[page+1].title&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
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
    if(frozen || performance.now()-lastAutoCut<210) return;
    if(shots[page]?.id==='cast'&&elapsed<spellTiming.spawn){
      elapsed=spellTiming.settled;
      remaining=Math.min(remaining,shots[page].dwell-elapsed);
      lastTime=Math.max(lastTime,performance.now());
      drawModel?.(elapsed);
      return;
    }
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
  function startOutro(callback,options={}){
    const {trueEnding=false,total=10,collected=0}=options;
    if(trueEnding===true){start(callback,restoredShots);return;}
    const count=Math.min(total,Math.max(0,Math.floor(collected)));
    const subtitle=`신체 부위 ${count} / ${total} 회수 · 머리를 되찾지 못했다!`;
    start(callback,[...outroShots.slice(0,-1),{...outroShots.at(-1),subtitle}]);
  }
  window.HellIntro=Object.freeze({start,startOutro,advance,skip:finish,stop,suspend,
    get isOutro(){return page>=0&&shots!==introShots;}});
})();
