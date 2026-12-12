(() => {
  'use strict';

  const {introShots,outroShots,restoredShots,encore,spellTiming,clearedThrone,titleFade}=window.HellMoonStory;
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
    const reducedMotion=(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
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
    animateModel(canvas,time=>window.Hell3D.poster(canvas,'reveal',time,{low:reduced(),speaker:speaker()}));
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
    const reduced=(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const progress=(time,start,end)=>Math.min(1,Math.max(0,(time-start)/(end-start)));
    const {charge:chargeAt,fire,impact:contact,spawn,settled}=spellTiming;
    let hit=false,revealed=false;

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
      ctx.globalAlpha*=reduced?1:.78+.22*ease;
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

    const castLayer=document.createElement('canvas');
    const tile=320;
    castLayer.width=tile*2;castLayer.height=tile;
    const ink=castLayer.getContext('2d');
    let painted=-Infinity;
    function awaken(time){
      // Both figures are lit and posed in 3D. One transparent pass supplies both
      // locations on the throne plate, with the same pivots as the next shot.
      if(time<spellTiming.awaken||!window.Hell3D?.buffer||!ink)return;
      const u=progress(time,spellTiming.awaken,settled+118),clock=reduced?1.82:time*.001;
      const rise=reduced?0:Math.sin(Math.PI*u);
      if(painted<0||(!reduced&&time-painted>1000/32)){
        const {canvas:surface,scene}=window.Hell3D.buffer(tile*2,tile);
        scene.begin('transparent',{eye:[0,1.18,6],target:[0,1.18,0],fov:32},clock);
        const center=6*Math.tan(16*Math.PI/180);
        for(let i=0;i<2;i++){
          const side=i?1:-1,panic=reduced?0:Math.sin(clock*14+i)*Math.exp(-Math.max(0,clock-1.69)*2.8);
          scene.hero(i?'wand':'sword',{x:side*center,y:.008+.078*panic,z:0,size:2.48,
            ry:-side*(.31+.92*(1-u)+panic*.21),rz:side*(.185-.13*rise)+.135*panic,
            rx:-.12*rise,face:'lose',action:0,shadow:false,time:clock+i*.11});
        }
        scene.end();ink.clearRect(0,0,2*tile,tile);ink.drawImage(surface,0,0);
        painted=time;
      }
      for(let i=0;i<2;i++){
        const beam=beams[i],side=i?1:-1;
        const x=beam.to[0],y=beam.to[1]-17-22*rise;
        const color=i?'95,242,255':'255,201,114';
        glow(x,y,219,color,.22+rise*.51);
        ctx.save();ctx.translate(x,y);
        const wind=reduced?0:progress(time,spawn,settled+740);
        const halo=reduced?.18:.76*(1-wind)+.18*rise;
        ctx.strokeStyle='rgba('+color+','+halo+')';ctx.lineWidth=3.1;ctx.lineCap='round';
        ctx.beginPath();ctx.ellipse(0,138,94+19*rise,20+7*rise,0,0,Math.PI*2);ctx.stroke();
        if(!reduced){
          for(let n=0;n<12;n++){
            const a=side*clock*1.91+n*2.4,v=(n*.371+wind*1.4)%1;
            const px=Math.cos(a)*(82+32*v),py=126-291*v+13*Math.sin(a);
            const r=(3+(n%3)*2.25)*Math.sin(v*Math.PI);
            ctx.fillStyle='rgba('+color+','+(.24+u*.55)+')';
            ctx.beginPath();ctx.moveTo(px,py-r*1.55);ctx.lineTo(px+r,py);
            ctx.lineTo(px,py+r*1.55);ctx.lineTo(px-r,py);ctx.closePath();ctx.fill();
          }
        }
        ctx.globalAlpha=reduced?1:u;
        ctx.drawImage(castLayer,i*tile,0,tile,tile,-224,-224,448,448);
        ctx.restore();
      }
    }

    drawModel=time=>{
      if(time>=contact && !hit) {
        hit=true;
        replaceLayers.forEach(replace=>replace());
        frame.dataset.spell='impact';
        frame.setAttribute('aria-label','빔이 닿자 왕좌 앞에서 두 모험가가 사라진다.');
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
      if(revealed){
        const show=1-progress(time,spellTiming.awaken,settled);
        if(show>0){
          ctx.save();ctx.globalAlpha=show;
          beams.forEach(beam=>silhouette(beam,time));ctx.restore();
        }
        awaken(time);
      }
      if(time>=settled&&frame.dataset.spell!=='awake'){
        frame.dataset.spell='awake';
        frame.setAttribute('aria-label','금빛 검과 민트빛 지팡이가 둥실 떠올라 놀란 눈으로 서로를 바라본다.');
      }
      if(time>2680||reduced&&time>=settled)drawModel=null;
    };
  }

  // Dialogue and gameplay share the same articulated cast. The illustration remains the establishing shot.
  let drawSpeaker=null;
  function mountSpeaker(shot){
    const box=shell.querySelector('.ci-dialog');
    box.querySelector('.ci-medallion')?.remove();
    delete box.dataset.portrait;drawSpeaker=null;
    const cast=window.HellDemoModels3D;
    if(shot.title||shot.role==='narrator'||shot.set==='reveal'||shot.set==='five'||shot.set==='clink'||!cast||!window.Hell3D?.buffer)return;
    const duo=shot.role==='both',witch=shot.role==='witch',mage=shot.role==='wand';
    const shock=shot.id==='outro-witch-shock';
    const frame=el('span','ci-medallion'),canvas=el('canvas','ci-actor');
    frame.setAttribute('aria-hidden','true');frame.append(canvas);box.append(frame);
    box.dataset.portrait=duo?'pair':'one';
    const w=duo?344:222,h=222,ctx=canvas.getContext('2d');
    canvas.width=w;canvas.height=h;
    const low=(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    let last=-Infinity;
    const beats=shot.beats??[];
    drawSpeaker=ms=>{
      if(ms-last<1000/20-1||!frame.getClientRects().length)return;
      if(low&&last>=0)return;
      last=ms;
      const t=low?0:ms*.001,word=beats.find(b=>ms>=b.at&&ms<b.at+b.hold);
      const phase=word?(ms-word.at)/word.hold:0;
      const voice=!low&&word?Math.sin(phase*Math.PI)*(.72+.28*Math.cos(phase*Math.PI*4)):0;
      const speaking=voice>.23;
      const {scene,canvas:buffer}=window.Hell3D.buffer(w,h);
      const y=witch?.727:.77;
      scene.begin('transparent',{eye:[0,y+.016,1.6],target:[0,y,0],fov:duo?25.2:witch?24.5:23.1},t);
      scene.lightCampaign('witch',[0,.76,.5],.55);
      const base={time:t,lowMotion:low,billboard:false,shadow:false,voice,speaking,rz:low?0:Math.sin(t*3.1)*.035,rx:-(word?.accent?.045:.018)*voice};
      if(witch)cast.witch(scene,{...base,size:1,ry:-.07,gaze:.39,expression:shock?'shock':'smirk',action:shot.id==='cast'?.64:.1});
      else for(const i of duo?[0,1]:[mage?1:0]){
        const x=duo?(i?.20:-.20):0;
        cast.hero(scene,i?'wand':'sword',{...base,x,player:i,size:1,parts:window.HellBodyParts.ORDER,humanHead:true,
          ry:duo?(i?-.28:.24):.16,gaze:duo&&i?-.63:.48,mood:duo?'win':'idle'});
      }
      scene.end();ctx.clearRect(0,0,w,h);ctx.drawImage(buffer,0,0,w,h);
    };
    drawSpeaker(0);
  }

  let setTime=0,cues=[];
  const reduced=()=>(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const speaker=()=>shots[page].role==='sword'?0:1;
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
    if(continuation){
      // Keep the actual stage and the particles alive while focus moves to the next speaker.
      // Even without motion the next exchange needs its own expression and pose.
      if(reduced()){
        const canvas=frame.querySelector('canvas');
        if(canvas)delete canvas.dataset.painted;
      }
      drawModel?.(setTime);
      return;
    }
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
      frame.append(backdrop);drift(frame,shot);frame.append(card);
      return;
    }
    frame.setAttribute('role','img');
    const scenery=backdrop(frame,shot);
    if(shot.set==='gate'){
      const split=el('div','ci-split');
      for(const id of ['swordsman','mage']){
        const pane=el('div','ci-pane ci-pane-'+id);
        pane.append(picture('intro-'+id,'ci-portrait'));
        split.append(pane);
      }
      split.append(el('i','ci-seam'));
      frame.append(split);drift(frame,shot);
      return;
    }
    if(shot.set==='reveal'){
      reveal(frame);
      drift(frame,shot);
      return;
    }
    if(shot.set==='clink'||shot.set==='five'){
      const canvas=el('canvas','ci-finale');
      canvas.setAttribute('aria-hidden','true');
      frame.append(canvas);
      animateModel(canvas,time=>{
        const current=shots[page];
        window.Hell3D.poster(canvas,current.set,time,{
          low:reduced(),speaker:speaker(),pieces:current.pieces,
          beat:current.hit?(reduced()?0:(elapsed-current.hit)/1000):-3
        });
      });
      return;
    }
    const plate=el('div','ci-plate');
    plate.append(picture(shot.art,'ci-film'));
    if(shot.id==='outro-true-ambush')ambushMist(plate);
    if(shot.id==='outro-true-victory')plate.append(el('i','ci-restore-rays'),el('i','ci-restore-flash'));
    if(shot.id==='charge'||shot.id==='outro-witch-shock')plate.append(el('i','ci-rush'));
    frame.append(plate);
    if(shot.id.startsWith('outro-witch')){
      const canvas=el('canvas','ci-outro-models');
      canvas.setAttribute('aria-hidden','true');
      plate.append(canvas);
      frame.setAttribute('aria-label',shot.alt+' 검과 지팡이가 양쪽 아래에서 마녀를 바라본다.');
      animateModel(canvas,time=>window.Hell3D.poster(canvas,'outro',time,{pieces:shot.pieces}));
    }
    if(shot.id==='cast')castSpell(frame,plate,scenery);
    drift(frame,shot);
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
    mountSpeaker(shot);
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
      drawSpeaker?.(elapsed);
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
    shell.lang='ko';
    shell.dataset.auto='true';shell.dataset.frozen=String(frozen);
    shell.innerHTML='<div class="ci-header"><div class="ci-heading"><span class="ci-knot" aria-hidden="true">✦</span><span class="ci-place"></span></div><div class="ci-transport"><button class="ci-auto" type="button" data-intro-control="auto" aria-label="자동 넘김" aria-pressed="true" title="자동 넘김 끄기"><span>자동 넘김</span><b class="ci-auto-state">켬</b></button><button class="ci-skip" type="button" data-intro-control="skip" aria-keyshortcuts="Escape">건너뛰기 <kbd>(ESC)</kbd></button></div></div><div class="ci-frame" role="img"></div><div class="ci-dialog" aria-live="polite" aria-atomic="true"><div class="ci-credit"><span class="ci-speaker"></span><i class="ci-rule"></i><span class="ci-steps" aria-hidden="true"></span></div><div class="ci-speech"><p class="ci-line"></p><button class="ci-next" type="button" data-intro-control="next"><span class="ci-continue"></span><span aria-hidden="true">▸</span></button></div></div>';
    if(linked()){
      // Esc is reserved for a shared pause. The host may still skip by tapping.
      const skip=shell.querySelector('.ci-skip');
      skip.removeAttribute('aria-keyshortcuts');skip.querySelector('kbd').remove();
    }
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
    if(shell)window.HellApp?.stopWitchLine?.();
    cancelAnimationFrame(animationFrame);
    animationFrame=0;drawModel=null;drawSpeaker=null;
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
  let storyIntroSeen=false;
  try{storyIntroSeen=localStorage.getItem('hell.story.introSeen')==='yes';}catch{}
  function startIntro(callback,story=false){
    start(reason=>{
      if(story&&!storyIntroSeen){
        storyIntroSeen=true;
        try{localStorage.setItem('hell.story.introSeen','yes');}catch{}
      }
      callback?.(reason);
    },story&&storyIntroSeen?[encore]:introShots);
  }
  window.HellIntro=Object.freeze({start:startIntro,startOutro,advance,skip:finish,stop,suspend,drive,
    get frameId(){return [shots[page]?.id,page,Math.round(elapsed)].join('/');},
    get isOutro(){return page>=0&&!isOpening();}});
})();
