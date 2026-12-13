(() => {
  'use strict';
  const faces=[
    {id:'swordsman',name:'검사',art:'intro-swordsman',icon:'sword',line:'검이 된 뒤로는 고개만 끄덕여도 칼바람이 불어요.',caption:'1P · 붉은 망토의 검사'},
    {id:'mage',name:'마법사',art:'intro-mage',icon:'wand',line:'손가락 대신 지팡이 끝을 까딱. 주문은 아직 잘 나가요!',caption:'2P · 별빛을 다루는 마법사'},
    {id:'witch',name:'마녀',art:'intro-witch-taunt',icon:'ward',line:'“둘이 정말 잘 맞는지, 한 번 볼까?”',caption:'마지막 관문 · 리버스 인외'}
  ];
  const stories={
    magnet:'삐약! 둥지가 빛나면 자석을 꺼도 안심이에요.',
    drum:'조금만 늦어도 유령들이 다시 코를 골아요.',
    umbrella:'오리가 비에 젖기 전에 둘이서 데리러 가요.',
    pan:'바삭한 모서리, 노릇한 앞면. 단짝에게 높이 던져요!',
    barrel:'짝이 불을 붙이면 문을 향해 데굴데굴!',
    rope:'빨간 유령은 간지럼을 타요. 줄을 놓아 털어 내세요.',
    lantern:'그림자 보석에 빛을 비추면 얌전히 멈춰요.',
    bucket:'펄펄 끓던 빗장도 찬물 한 바가지면 해결!',
    shield:'눈이 열리는 순간, 등 뒤의 친구가 반격해요.',
    bellows:'힘껏 불면 방패도 썰매가 돼요.'
  };
  function mount(container,{svg,sound,play,replay,memories=[]}){
    const parts=window.HellBodyParts,book=window.HellBranchGames;
    const entries=faces.slice();
    for(const cycle of [3,4,0,1,2]){
      parts.stageForms[cycle].forEach((id,k)=>{
        const info=parts.MUTATIONS[id],boards=book.LIST.filter(b=>!b.success&&b.cycle===cycle&&b.stage===k+1);
        entries.push({id,name:info.name,icon:id,line:stories[id],caption:(info.seat+1)+'P · 협동 두 가지',
          seat:info.seat,boards,action:info.keyCue+' · '+info.action});
      });
    }
    container.innerHTML='<div class="moon-book"><div class="model-window">'+
      '<canvas aria-label="인물과 변신 도구 3D 모형" role="img"></canvas>'+
      '<div class="turn-controls"><button type="button" aria-label="왼쪽 회전">↶</button><button type="button" class="act">동작 보기</button><button type="button" aria-label="오른쪽 회전">↷</button></div>'+
      '</div><div class="book-right"><div class="book-story" aria-live="polite"><img alt=""><div><small></small><strong></strong><p></p></div></div>'+
      '<div class="book-faces" role="group" aria-label="등장인물"></div><div class="book-items" role="group" aria-label="물건 열 가지"></div>'+
      '<div class="book-scenes"><button class="book-play pop-action" type="button"></button><button class="book-play pop-action secondary" type="button" hidden></button></div></div></div>';
    const $=s=>container.querySelector(s),c=$('canvas'),ctx=c.getContext('2d');
    const list=[],info=$('.book-story'),playButton=$('.book-play'),other=playButton.nextElementSibling;
    const clips=memories.map(clip=>{
      const b=document.createElement('button');b.type='button';b.className='book-play pop-action secondary';
      b.innerHTML=svg('play')+clip.label;b.onclick=()=>replay(clip);$('.book-scenes').append(b);
      return b;
    });
    const low=(window.HellDisplay?.lowMotion??window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const witch=window.HellWitchSkin;
    const repertoire=[
      [['rally','검을 높이',window.HellSwordsmanSkin.spellDuration],['salute','경례',1.5],['brace','방어 자세',1.4],['cheer','승리의 함성',1.68],['bow','정중한 인사',1.8]],
      [['spell','별빛 주문',window.HellMageSkin.spellDuration],['wave','손 흔들기',1.85],['conjure','마력 모으기',1.95],['cheer','만세',1.48],['bow','감사 인사',1.68]],
      [['cast','저주 걸기',witch.castDuration],['taunt','모자챙 들기',witch.tauntDuration],['laugh','깔깔 웃기',1.88],['summon','소환 의식',2.1],['stagger','휘청이기',witch.recoilDuration]],
      [['skill','특기 발동',1.24],['ready','힘 모으기',1.5],['win','승리의 춤',1.65],['lose','시무룩',1.48],
        ['shock','화들짝',1.18],['hurt','아야!',1.16],['cheer','둘이서 해냈다!',1.65]]
    ];
    let which=-1,rotation=0,inertia=0,grip=null,gesture=0,clock=0,last=-10,dirty=true;
    let moves,move=-1;
    const spin=theta=>{rotation+=theta;inertia=0;dirty=true;};
    function chooseMove(index){
      move=index;
      gesture=move<0?0:1;
      dirty=true;
      const current=moves[move],next=moves[move+1]??(low?null:moves[0]);
      controls[1].textContent=current?(next?'다음 동작 ':'기본 자세 ')+(move+1)+'/'+moves.length:'동작 보기';
      controls[1].title=next?'동작 보기 · '+next[1]:'기본 자세로 돌아가기';
      info.querySelector('small').textContent=entries[which].caption+(current?' · '+current[1]:'');
    }
    function select(i){
      if(i===which)return;
      if(which>=0){list[which].setAttribute('aria-pressed','false');sound('dialTick');}
      which=i;rotation=inertia=0;
      moves=repertoire[Math.min(which,3)];
      chooseMove(-1);
      list[which].setAttribute('aria-pressed','true');
      const item=entries[which],art=item.art??'intro-landing';
      const role=item.seat??which;
      $('.moon-book').style.setProperty('--tint',['#ffd592','#8cf4df','#e8b8ff'][role]);
      info.querySelector('img').src=window.HellArt.url(art);
      info.querySelector('strong').textContent=item.name;
      info.querySelector('p').textContent=item.line;
      playButton.innerHTML=svg('play')+(item.boards?item.boards[0].title:clips.length?'인트로':'인트로 다시 보기');
      other.hidden=!item.boards;
      if(item.boards)other.innerHTML=svg('play')+item.boards[1].title;
      clips.forEach(b=>b.hidden=!!item.boards);
      c.setAttribute('aria-label',item.name+' 모형 · 드래그로 회전');
      c.dataset.figure=item.id;
      if(!low)info.animate([{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:220});
    }
    entries.forEach((e,i)=>{
      const button=document.createElement('button');button.type='button';button.title=e.name;
      button.dataset.entry=e.id;button.setAttribute('aria-pressed','false');
      button.innerHTML=svg(e.icon)+'<span>'+e.name+'</span>';
      button.onclick=()=>select(i);
      $(i<3?'.book-faces':'.book-items').append(button);list.push(button);
    });
    const controls=$('.turn-controls').children;
    controls[0].onclick=()=>spin(-Math.PI/4);
    controls[2].onclick=()=>spin(Math.PI/4);
    controls[1].onclick=()=>{
      chooseMove(move+1<moves.length?move+1:low?-1:0);
      sound(which===0?'formSword':which===1?'formWand':which===2?'spell':entries[which].id==='drum'?'drumBeat':'chick');
    };
    playButton.onclick=()=>{const e=entries[which];if(e.boards)play(e.boards[0].id);else replay();};
    other.onclick=()=>play(entries[which].boards[1].id);
    c.onpointerdown=e=>{
      if(grip||e.button!==0)return;
      grip={x:e.clientX,id:e.pointerId};inertia=0;c.setPointerCapture(e.pointerId);
    };
    c.onpointermove=e=>{
      if(!grip||grip.id!==e.pointerId)return;
      const v=(e.clientX-grip.x)*.014;
      grip.x=e.clientX;rotation+=v;inertia=low?0:Math.max(-.11,Math.min(.11,v));dirty=true;
    };
    c.onpointercancel=c.onlostpointercapture=c.onpointerup=e=>{if(grip?.id===e.pointerId)grip=null;};
    container.onkeydown=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      const dir={ArrowRight:1,ArrowLeft:-1,ArrowDown:5,ArrowUp:-5,KeyD:1,KeyA:-1}[e.code];
      if(!dir)return;
      e.preventDefault();
      if(e.shiftKey){spin(Math.sign(dir)*Math.PI/6);return;}
      select((which+dir+list.length)%list.length);list[which].focus({preventScroll:true});
    };
    function tick(dt){
      clock+=dt;
      if(!dirty&&(low||clock-last<1/30))return;
      if(!c.clientWidth||!c.clientHeight)return;
      const delta=Math.min(.1,clock-last);last=clock;dirty=false;
      if(!grip){rotation+=inertia*delta*60;inertia*=Math.exp(-delta*7);}
      if(gesture&&!low)gesture=Math.max(0,gesture-delta/moves[move][2]);
      const motion=gesture?moves[move][0]:'idle';
      const u=low?(motion==='stagger'?.3:.56):1-gesture,power=gesture?Math.sin(Math.PI*u):0;
      const t=low?0:clock;
      const width=Math.max(280,Math.round(c.clientWidth)),height=Math.max(215,Math.round(c.clientHeight));
      const scale=Math.min(2,Math.max(1.15,window.devicePixelRatio||1),990/Math.max(width,height));
      const {canvas,scene}=window.Hell3D.buffer(width,height,scale),models=window.HellDemoModels3D;
      if(c.width!==canvas.width||c.height!==canvas.height){c.width=canvas.width;c.height=canvas.height;}
      const item=entries[which],isRole=which<3;
      const fov=Math.min(56,which<2?36*Math.max(1,.9*height/width):33*Math.max(1,.86*height/width));
      scene.begin('transparent',{eye:[0,2.07,6.65],target:[0,1.39,0],fov},t);
      scene.lightCampaign('witch',[0,1.1,0],.65);
      const tint=['#ffbe71','#74e6db','#dca3ff'][item.seat??which],d=scene.ink;
      d.tube([0,-.13,0],[0,.023,0],1.32,1.26,'#44304a',32);
      d.ring(0,.027,0,1.206,.025,{color:tint,emissive:.73},'xz',32);
      d.ring(0,.029,0,.992,.016,{color:'#be8d57',emissive:.44},'xz',32);
      for(let k=0;k<10;k++){
        const a=k*.628+t*.28;
        d.box(Math.cos(a)*1.105,.033,Math.sin(a)*1.105,.08,.02,.08,{color:tint,emissive:.55},0,.78-a);
      }
      const burst=['rally','spell','cast','summon','skill','win','cheer'].includes(motion);
      const ry=rotation+.15*Math.sin(t*1.57)+power*(which===1?-.28:.24),shift=low||!burst?0:power*.14;
      const shared={time:t,lowMotion:low,ry,y:.05+shift,shadow:false,billboard:false,rx:-.035,motion,actionPhase:gesture?u:undefined};
      if(which===2)models.witch(scene,{...shared,size:2.81,gaze:.61*Math.cos(t*2.63),speaking:motion==='cast',
        panic:motion==='stagger'?power:0,pain:motion==='stagger'?Math.min(1,Math.max(0,(u-.27)/.22)):0,
        action:motion==='cast'?power*.82:0,castProgress:motion==='cast'?u:undefined});
      else if(isRole){
        const id=which?'wand':'sword';
        const spring=!low&&motion==='cheer'?Math.sin(Math.PI*Math.min(1,Math.max(0,(u-.17)/.48))):0;
        const wind=low?0:Math.sin(Math.PI*2*u)*power;
        models.hero(scene,id,{...shared,player:which,size:which?2.56:2.77,parts:parts.ORDER,humanHead:true,heldWeapon:id,
          action:burst?power*.82:0,gaze:.65*Math.sin(t*2.22),mood:motion==='cheer'?'cheer':burst?'action':motion==='wave'?'win':'idle',
          speaking:burst&&power>.04,voice:power,anchored:true,y:.05+.25*spring,jump:spring,
          rx:motion==='bow'?.28*power:motion==='brace'?.11*power:.09*wind,
          rz:low?0:.018*Math.sin(t*3.5+which)+(which?-.06:.06)*wind});
      }else{
        const dims=models.bounds(item.id),size=Math.min(2.55,2.18/Math.max(.05,dims.span));
        const dance=motion==='win'||motion==='cheer'?power:0,droop=motion==='lose'||motion==='hurt'?power:0;
        const jump=motion==='shock'?power:0;
        const y=1.39-dims.midY*size+.065*Math.sin(t*3.8)+shift*.46-.17*droop+.18*jump;
        models.hero(scene,item.id,{...shared,player:item.seat,size,parts:[],y,showcase:true,
          rx:shared.rx+.36*droop-.14*jump,rz:.44*dance*Math.sin(4*Math.PI*u)-.26*droop,squash:.16*droop-.08*dance,
          mood:motion==='skill'||motion==='ready'?'action':motion,action:power*.82,
          actionPhase:motion==='skill'?u:motion==='ready'?.32*power:0});
      }
      if(!low&&burst&&power>0)for(let i=0;i<11;i++){
        const a=i*2.399+u*1.06,r=1.05+.48*power;
        const y=.11+((i*.567+u*2.38)%2.74);
        d.box(Math.cos(a)*r,y,Math.sin(a)*r*.36,.063*power,.117*power,.054*power,{color:tint,emissive:1},t*6,a,t*4+.66);
      }
      scene.end();ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(canvas,0,0);
    }
    select(0);tick(0);
    return {tick,close(){container.onkeydown=null;}};
  }
  window.HellAlbum=Object.freeze({mount});
})();
