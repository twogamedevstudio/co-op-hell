(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const wire=window.HellDuetWire;
  const text=(tag,value,cls='')=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    el.textContent=value;return el;
  };
  const action=(title,fn,cls='',id='')=>{
    const b=text('button',title,cls);b.type='button';b.onclick=fn;
    if(id)b.id=id;
    return b;
  };
  const block=(cls,...children)=>{
    const el=text('div','',cls);el.append(...children);return el;
  };
  const image=name=>{
    const art=document.createElement('img');art.alt='';art.draggable=false;art.src=window.HellArt.url(name);return art;
  };
  const group=s=>s.slice(0,4)+' '+s.slice(4);
  function extractCode(value){
    const s=value.normalize('NFKC');
    return /#join=([1-9]\d{7})(?!\d)/.exec(s)?.[1]??
      /(?:^|\D)([1-9]\d{3}[ -]?\d{4})(?!\d)/.exec(s)?.[1].replace(/[ -]/,'');
  }
  const number=n=>Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff;
  const tabs=['story','endless','single','witch'];
  const valid=id=>['story','endless','witch'].includes(id)||window.HellBranchGames.LIST.some(board=>board.id===id);
  const messages={
    network:'연결하지 못했어요. 다른 네트워크에서 다시 시도해 주세요.',missing:'방을 찾지 못했어요. 코드와 1P 연결을 확인해 주세요.',
    timeout:'연결 시간이 지났어요. 코드와 두 기기의 네트워크를 확인해 주세요.',taken:'이미 사용 중인 코드예요. 새 방을 만들어 주세요.',
    full:'이미 두 명이 함께하는 방이에요.',version:'서로 다른 버전이에요. 같은 HTML로 열어 주세요.',
    expired:'방이 닫혔어요. 새 코드를 받아 주세요.',closed:'방이 닫혔어요. 1P에게 코드를 확인해 주세요.',
    unavailable:'이 연결은 지원되지 않아요. 최신 브라우저에서 HTTPS로 열어 주세요.',
    desync:'두 화면의 진행이 달라졌어요.',invalid:'올바른 게임 신호를 받지 못했어요.',behind:'입력 연결이 지연됐어요.'
  };

  function mount(env){
    const root=$('duet'),panel=root.querySelector('.duet-panel'),main=$('duetBody'),note=$('duetNote');
    const cabinet=document.querySelector('.cabinet'),rotate=document.querySelector('.touch-rotate');
    const options=$('optionsBtn'),link=$('duetLink'),signalIcon=$('pairSignal');
    let lastStep=0;
    let seat=0,code='',ticket='',room=null,match=null,epoch=0,sim=null,screen='',back=()=>{};
    let connection=0,peerReady=false,peerPresent=false,latency=0,joined=false,paused=true;
    let watch=null,retryTimer=null,attempts=0,lastHear=0,lastPing=0,starting=false;
    let resumePending=false,homeFocus=null,problem='',locked=false;
    let wakeLock=null,requesting=false,opened=false,resumeRelay=false;
    const host=()=>seat===0;
    const relay=()=>resumeRelay||(room?.relay??(!!code&&wire.relay(code)));
    const now=()=>Math.round(performance.now());
    const portrait=()=>document.documentElement.classList.contains('touch-game')&&matchMedia('(orientation:portrait)').matches;
    const writing=()=>!!match&&!!window.HellPlayerFeedback?.visible;
    // A running record handoff already waits for both dialogs to close.
    const present=()=>!document.hidden&&!portrait()&&(!writing()||!paused&&window.HellRecords.visible);
    const send=msg=>!!room?.send(msg);
    async function keepAwake(){
      if(document.hidden||(!opened&&!joined&&!match)||requesting||wakeLock&&!wakeLock.released)return;
      requesting=true;
      try{
        const lock=await navigator.wakeLock?.request('screen');
        if(document.hidden||(!opened&&!joined&&!match))await lock?.release();
        else wakeLock=lock;
      }catch{}finally{requesting=false;}
    }
    const focus=target=>{
      const el=target??main.querySelector('button:not(:disabled)')??$('duetClose');
      el.focus({preventScroll:true});
    };
    function show(name,title,onBack=leave){
      signalIcon.hidden=true;root.hidden=false;cabinet.inert=true;rotate.inert=true;
      screen=name;root.dataset.screen=name;back=onBack;
      $('duetTitle').textContent=title;main.replaceChildren();panel.scrollTop=0;
      note.textContent='';note.className='';
      $('duetClose').hidden=!onBack;
      $('duetClose').setAttribute('aria-label',name==='boards'?'돌아가기':name==='pause'?'계속하기':'닫기');
      badge();
    }
    function badge(){
      link.textContent=!code?'':(relay()?wire.relay(code)?'중계':'자동 중계':joined?'직접':'직접 우선')+
        (joined&&latency?' · '+latency+' ms':'');
      link.dataset.slow=String(latency>210);
    }
    function hide(){
      root.hidden=true;screen='';root.dataset.screen='';
      cabinet.inert=false;rotate.inert=false;main.replaceChildren();note.textContent='';
    }
    function inform(message,error=false){
      note.textContent=message;note.classList.toggle('bad',error);
    }
    function face(i){
      const name=i?'마법사':'검사';
      const side=block('duet-face side-'+i,image(i?'intro-mage':'intro-swordsman'),
        text('span',(i+1)+'P  '+name),text('b',i?'게스트':'호스트'));
      return side;
    }
    function row(){
      const people=[0,1].map(i=>{
        const label=text('strong',(i+1)+'P  '+(i?'마법사':'검사'));
        const self=i===seat;
        return block('side-'+i,image(i?'intro-mage':'intro-swordsman'),label,text('small',self?'나':i?'게스트':'호스트'));
      });
      return block('duet-pair',people[0],text('i','✦'),people[1]);
    }
    function home(prefill='',issue=''){
      if(room||match)dispose();
      code='';seat=0;
      show('home','온라인 2인',leave);
      const make=action('방 만들기',()=>create(false),'duet-primary','makeRoom');
      const bridge=action('중계 방 만들기',()=>create(true),'duet-alt','makeRelay');
      bridge.disabled=!globalThis.crypto?.subtle||!window.WebSocket;
      make.disabled=!window.RTCPeerConnection&&bridge.disabled;
      const notice=raw=>{
        const manual=wire.relay(raw);
        if(make.disabled||manual&&bridge.disabled)return inform(messages.unavailable,true);
        if(bridge.disabled)return inform('PeerJS 직접 연결만 가능 · 자동 중계는 HTTPS에서 이용해 주세요.');
        const mode=manual?'EMQX 중계':(window.RTCPeerConnection?'PeerJS 직접 우선 · ':'')+'EMQX 자동 중계';
        inform(mode+' · 입력 암호화 · 서비스에 IP 공개');
      };
      const field=document.createElement('input');
      field.id='roomCode';field.type='text';field.inputMode='numeric';field.enterKeyHint='go';
      field.autocomplete='off';field.spellcheck=false;field.maxLength=16;field.placeholder='숫자 8자리';
      field.setAttribute('aria-label','방 코드 8자리');
      const form=document.createElement('form');
      const join=action('입장',null,'duet-primary','joinRoom');join.type='submit';
      const verify=()=>{
        const raw=field.value.replace(/[\s-]/g,'');
        if(!wire.valid(raw)){inform('방 코드 숫자 8자리를 입력해 주세요.',true);field.focus();return;}
        connect(raw,1);
      };
      form.onsubmit=e=>{e.preventDefault();verify();};
      function fill(value){
        const digits=extractCode(value);
        if(!digits)return false;
        field.value=digits;field.oninput();return true;
      }
      const paste=action('붙여넣기',async()=>{
        try{
          const value=await navigator.clipboard.readText();
          if(field===$('roomCode')&&!fill(value))inform('복사한 내용에 8자리 방 코드가 없어요.',true);
        }catch{
          if(field===$('roomCode'))inform('클립보드를 읽을 수 없어요. 입력칸을 길게 눌러 붙여넣어 주세요.',true);
        }
      },'duet-alt','pasteCode');
      field.onpaste=e=>{
        const value=e.clipboardData?.getData('text');
        if(!value)return;
        if(fill(value))e.preventDefault();
        else if(value.replace(/\D/g,'').length>8){
          e.preventDefault();inform('방 코드 숫자 8자리를 확인해 주세요.',true);
        }
      };
      field.oninput=()=>{
        const clean=s=>s.normalize('NFKC').replace(/[^0-9]/g,'').slice(0,8);
        const raw=clean(field.value),before=clean(field.value.slice(0,field.selectionStart??99)).length;
        const caret=before+Number(before>4);
        field.value=raw.length>4?group(raw):raw;
        field.setSelectionRange(caret,caret);
        notice(raw);
      };
      if(wire.valid(prefill))field.value=group(prefill);
      form.append(face(1),block('duet-input',field,paste),join);
      main.append(block('duet-entry',block('duet-create',face(0),make,bridge),form));
      if(issue)inform(issue,true);
      else notice(prefill);
      focus(wire.valid(prefill)?join:!make.disabled?make:!bridge.disabled?bridge:field);
    }
    function create(viaRelay,tries=0){connect(wire.newCode(viaRelay),0,tries);}
    function status(name,title,message){
      show(name,title,match?askLeave:cancel);
      main.append(block('duet-loading',text('i','✦'),text('strong',message)));
      if(match)main.append(action('방 나가기',askLeave,'duet-alt'));
      else main.append(action('취소',cancel,'duet-alt'));
      focus();
    }
    const cancel=()=>{const keep=host()?'':code;dispose();home(keep);};
    function connect(nextCode,index,tries=0){
      env.activateAudio();env.sound('confirm');env.clearInput();
      dispose();code=nextCode;seat=index;
      status('connecting',host()?'방 만들기':'코드로 입장',host()?'방을 열고 있어요':'친구를 찾고 있어요');
      dial(tries);
    }
    async function copy(value){
      try{
        await navigator.clipboard.writeText(value);if(screen==='waiting')inform('복사했어요!');
      }catch{
        if(screen!=='waiting'||!$('roomDigits'))return;
        inform('길게 눌러 복사해 주세요.');
        const field=document.createElement('input');
        field.className='copy-alt';field.readOnly=true;field.value=value;
        field.setAttribute('aria-label',wire.valid(value)?'방 코드':'초대 링크');
        note.append(field);field.focus();field.select();
      }
    }
    function waiting(message=''){
      opened=true;keepAwake();
      show('waiting','친구 초대',cancel);
      const digits=text('strong',group(code));digits.id='roomDigits';digits.setAttribute('aria-label',code.split('').join(' '));
      const canShare=typeof navigator.share==='function';
      const invite=location.protocol==='https:'&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname)
        ?location.origin+location.pathname+'#join='+code:'';
      const buttons=block('duet-buttons');
      if(canShare)buttons.append(action('코드 공유',async()=>{
        const current=code,payload={title:'협동 게임 지옥 · 온라인 2인',text:'협동 게임 지옥 · 방 코드: '+current};
        if(invite){payload.url=invite;payload.text+='\n'+invite;}
        try{await navigator.share(payload);}
        catch(e){if(e?.name!=='AbortError'&&screen==='waiting'&&code===current)await copy(current);}
      },'duet-primary','shareCode'));
      buttons.append(action('코드 복사',()=>copy(code),canShare?'duet-alt':'duet-primary','copyCode'));
      const info=block('duet-code',text('span','방 코드'),digits,buttons,text('small','탭을 바꿔도 방이 유지돼요'));
      if(invite){
        buttons.append(action('링크 복사',()=>copy(invite),'duet-alt','copyInvite'));
        try{
          const qr=window.HellQrFactory()(0,'M');
          qr.addData(invite);qr.make();
          // Keep the four-module quiet zone. At full size each module is
          // an integer number of CSS pixels, including on the longer site URL.
          const box=block('duet-qr'),cells=qr.getModuleCount()+8;
          box.style.setProperty('--qr-size',cells*Math.max(1,Math.floor(185/cells))+'px');
          box.innerHTML=qr.createSvgTag({cellSize:4,margin:16,scalable:true});
          box.setAttribute('role','img');box.setAttribute('aria-label','친구 초대 QR 코드');
          main.append(box);
        }catch{}
      }
      main.prepend(info);
      inform(message||'2P 입장 대기 중…');
      focus();
    }
    function lobby(){
      if(match||!joined)return;
      show('lobby',host()?'함께할 게임 선택':'함께할 게임',askLeave);
      main.append(row());
      const playing=host()&&peerReady;
      if(playing){
        const choices=block('duet-modes');
        for(const [i,id] of tabs.entries()){
          const b=action('',()=>id==='single'?boards():launch(id),'duet-mode');
          b.dataset.mode=id;
          b.append(block('duet-cover',image(['intro-doors','intro-landing','intro-witch-throne','intro-witch-taunt'][i])),
            text('b',['스토리','무한','한 판','마녀전'][i]));
          if(id==='endless')b.insertAdjacentHTML('beforeend',env.svg('eternal'));
          choices.append(b);
        }
        main.append(choices);
      }else{
        const wait=block('duet-await',image('intro-doors'),text('b',host()?'2P 준비 중…':'1P가 게임을 고르고 있어요'));
        wait.tabIndex=-1;main.append(wait);
      }
      main.append(action('방 나가기',askLeave,'duet-exit'));
      orientation();focus(main.querySelector('.duet-await'));
    }
    function orientation(){
      if(!['lobby','boards'].includes(screen))return;
      const ok=peerPresent&&present();
      main.querySelectorAll('button[data-mode],button[data-play]').forEach(el=>{el.disabled=!ok;});
      inform(!present()?'기기를 가로로 돌려 주세요.':!peerPresent?'파트너의 가로 화면을 기다리는 중…':
        '방 코드  '+group(code));
    }
    function boards(){
      if(!host()||!peerReady)return;
      show('boards','둘이서 한 판',lobby);
      const {LIST,SUCCESS_LIST}=window.HellBranchGames;
      const original=[3,4,0,1,2].flatMap(i=>LIST.filter(b=>!b.success&&!b.base&&b.cycle===i));
      const menu=block('duet-pages'),pages=[];
      menu.setAttribute('role','group');menu.setAttribute('aria-label','게임 종류');
      main.append(menu);
      function select(active){
        for(const {tab,grid} of pages){
          tab.setAttribute('aria-pressed',String(tab===active));
          grid.hidden=tab!==active;
        }
      }
      function page(key,label,games){
        if(!games.length)return;
        const grid=block('duet-games'),tab=action(label,()=>select(tab));
        grid.id='duet-'+key;
        grid.setAttribute('role','group');grid.setAttribute('aria-label',label);
        tab.dataset.boardPage=key;tab.setAttribute('aria-controls',grid.id);
        tab.append(text('small',games.length+'종'));
        pages.push({tab,grid});menu.append(tab);
        for(const meta of games){
          const b=action('',()=>launch(meta.id));b.dataset.play=meta.id;
          b.innerHTML=env.svg(meta.icon);b.append(text('strong',meta.title));grid.append(b);
        }
        main.append(grid);
      }
      page('duo','검·지팡이',SUCCESS_LIST);
      page('original','변신 1탄',original);
      page('paired','변신 2탄',original.flatMap(game=>LIST.filter(b=>b.base===game.id)));
      select(pages[0].tab);
      main.append(action('돌아가기',lobby,'duet-exit'));
      orientation();focus();
    }
    function dial(tries=0){
      const generation=++connection;
      const bind=fn=>(...args)=>{if(connection===generation)fn(...args);};
      room=wire.open({host:host(),code,ticket,resumeRelay,route:bind(badge),
        ready:bind(()=>{if(!joined){attempts=0;if(ticket)lostScreen();else waiting();}}),
        connected:bind(key=>{
          ticket=key;joined=true;peerReady=false;peerPresent=true;
          resumeRelay=room.relay;latency=0;sim?.ping(0);badge();
          keepAwake();
          attempts=0;lastHear=now();lastPing=0;
          clearInterval(watch);watch=setInterval(heartbeat,650);
          if(match){
            // The partner may have obtained a new socket before the old one
            // timed out. Freeze both producers before requesting missing frames.
            starting=resumePending=locked=false;
            paused=true;env.pause(true);
            sim.setRelay(relay());
            const checkpoint=sim.recover();
            if(host())send(['load',epoch,match.id,match.seed,checkpoint]);
            pauseScreen();
          }else if(host())send(['room',epoch]);
          else status('connecting','코드로 입장','친구를 만났어요!');
          env.sound('pinLock');
        }),
        lost:bind(disconnected),
        error:bind(reason=>{
          if(ticket||opened){
            if(['expired','version','full','invalid','taken'].includes(reason)){fail(reason);return;}
            reconnect();return;
          }
          if(host()&&reason==='taken'&&tries<3){create(wire.relay(code),tries+1);return;}
          fail(reason);
        }),received:bind(receive)});
    }
    function fail(reason){
      const keep=host()?'':code;
      dispose();home(keep,messages[reason]??messages.network);
    }
    function heartbeat(){
      if(!joined)return;
      const t=now(),age=t-lastHear;
      // Simulation stalls immediately when the partner's confirmed inputs run out.
      // A just-mounted 3D board may still be compiling its first shaders.
      // Its clock is driven exclusively by paired inputs, even during startup.
      const loading=match&&(starting||resumePending||!sim?.state.played);
      const quiet=!present()||!peerPresent;
      if(age>(quiet?60000:loading?16000:9000)){room?.disconnect();return;}
      if(match&&!paused&&age>(loading?8000:3800))pause();
      if(host()&&t-lastPing>2200){
        lastPing=t;send(['ping',t,latency]);
      }
    }
    function halt(){
      if(!match)return;
      paused=true;sim?.stop();env.pause(true);
    }
    function disconnected(){
      joined=peerReady=peerPresent=resumePending=starting=false;
      clearInterval(watch);halt();
      if(host())lostScreen();else reconnect();
    }
    function lostScreen(){
      show('lost','파트너 연결이 끊겼어요',askLeave);
      main.append(block('duet-loading',text('i','✦'),text('strong',match?'진행을 멈추고 기다리는 중…':'재접속 대기 중…')),
        block('duet-buttons',action('방 나가기',askLeave,'duet-alt'),action('새 방 만들기',newRoom,'duet-alt')));
      inform('방 코드  '+group(code));focus();
    }
    function newRoom(){
      const kind=wire.relay(code);
      const go=()=>{dispose();create(kind);};
      if(!match)return go();
      confirm('지금 게임을 끝낼까요?',go,lostScreen,'새 방 만들기');
    }
    function reconnect(){
      joined=peerReady=peerPresent=starting=resumePending=false;
      halt();clearInterval(watch);clearTimeout(retryTimer);
      connection++;room?.close();room=null;
      if(attempts>=5){
        show('retry','다시 연결할까요?',askLeave);
        main.append(block('duet-buttons',action('다시 연결',()=>{attempts=0;reconnect();},'duet-primary'),
          action('방 나가기',askLeave,'duet-alt')));
        inform('두 기기의 네트워크를 확인해 주세요.');focus();return;
      }
      status('reconnect','다시 연결하는 중','친구를 찾고 있어요');
      const wait=[420,1000,2000,3400,5400][attempts++];
      retryTimer=setTimeout(()=>dial(),wait);
    }
    function signal(ready){
      peerPresent=ready;
      if(!ready&&match&&!paused)pause();
      if(screen==='pause')pauseScreen();
      orientation();
    }
    function problemScreen(reason){
      if(!match)return;
      problem=reason;
      halt();starting=resumePending=false;
      show('problem','잠시 멈췄어요',askLeave);
      main.append(row(),block('duet-buttons',action('방 나가기',askLeave,'duet-alt')));
      if(host())main.lastElementChild.prepend(action('대기실로',returnRoom,'duet-primary'));
      inform(messages[reason]??messages.desync,true);focus();
    }
    function invalid(reason='invalid'){
      if(problem)return;
      send(['fault',epoch]);problemScreen(reason);
    }
    function receive(m){
      if(!joined)return;
      lastHear=now();
      const [type,n,a,b]=m;
      if(type==='ping'&&number(n)){
        if(!host()){latency=number(a)?Math.min(a,9999):0;sim?.ping(latency);badge();}
        send(['pong',n]);return;
      }
      if(type==='pong'&&n===lastPing){
        latency=Math.min(9999,Math.max(1,now()-lastPing));sim?.ping(latency);badge();return;
      }
      if(type==='bye'){
        if(!host())return fail('closed');
        clearInterval(watch);joined=peerReady=peerPresent=false;
        ticket='';resumeRelay=false;resetGame();room.forget();waiting('파트너가 나갔어요. 2P 입장 대기 중…');
        return;
      }
      if(type==='present'&&typeof n==='boolean'){signal(n);return;}
      if(!number(n))return;
      if(type==='room'&&!host()&&n>=epoch){
        resetGame();epoch=n;peerReady=true;peerPresent=true;
        send(['seated',epoch,present()]);lobby();return;
      }
      if(type==='seated'&&host()&&!match&&epoch===n&&typeof a==='boolean'){
        peerPresent=a;peerReady=true;lobby();send(['present',present()]);return;
      }
      if(type==='load'&&!host()&&typeof a==='string'&&valid(a)&&number(b)&&n>=epoch){
        if(!match||n!==epoch){
          epoch=n;prepare(a,b);
        }else if(match.seed!==b||match.id!==a)return invalid();
        peerReady=true;
        if(number(m[4]))sim.resend(m[4]);
        send(['loaded',epoch,sim.ack,present()]);
        if(number(m[4]))restoreRecord();
        return;
      }
      if(!match||epoch!==n)return;
      switch(type){
        case 'f':sim.receive(m);break;
        case 'record':
          if(a?.mode===match.id)window.HellRecords.receive(a);
          break;
        case 'recordClosed':
          if(number(a)&&a>match.peerClosed){
            match.peerClosed=a;
            window.HellRecords.partnerClosed(a);
            finishRecord();
          }
          break;
        case 'loaded':
          if(!host()||!number(a)||typeof b!=='boolean')return;
          peerReady=true;peerPresent=b;
          if(!starting)restoreRecord();
          if(problem){send(['fault',epoch]);problemScreen(problem);return;}
          if(starting&&present()&&b){starting=false;locked=true;resume();}
          else{starting=false;sim.resend(a);pause();}
          break;
        case 'play':
          if(host()||problem||!number(a))return;
          if(!present()){
            send(['present',false]);pause();return;
          }
          send(['playing',epoch,sim.state.played]);run(a);
          break;
        case 'playing':
          if(host()&&resumePending&&number(a)){
            if(present()&&peerPresent)run(a);else pause();
          }
          break;
        case 'pause':
          if(host())pause();
          break;
        case 'hold':
          if(!host()&&!problem&&number(a)){
            const frame=Math.max(sim.seal(),a);halt();settle(frame);
            if(!problem){send(['locked',epoch,frame]);pauseScreen();}
          }
          break;
        case 'locked':
          if(host()&&paused&&!problem&&number(a)){
            settle(a);locked=true;
            if(screen==='pause')pauseScreen();
          }
          break;
        case 'fault':problemScreen('desync');break;
      }
    }
    function prepare(id,seed){
      sim?.stop();paused=true;problem='';locked=false;
      resumePending=false;starting=true;
      match={id,seed,closed:0,peerClosed:0};
      document.body.dataset.side=String(seat+1);
      options.classList.remove('test-on');
      options.title='함께 일시정지';options.setAttribute('aria-label',options.title);
      options.querySelector('use').setAttribute('href','#ic-pair-pause');
      status('loading','둘이서 출발','게임을 맞추고 있어요');
      sim=window.HellDuetSync.create({seat,epoch,relay:relay(),send,
        apply:env.apply,digest:env.digest,fault:invalid});
      sim.ping(latency);
      env.launch(id,seed);env.pause(true);
    }
    function launch(id,seed=window.HellBodyParts.randomSeed()){
      if(!host()||!peerReady||!present()||!peerPresent||!valid(id)||!joined)return;
      env.activateAudio();env.sound('confirm');
      epoch++;prepare(id,seed);
      send(['load',epoch,id,seed]);
    }
    function settle(frame){
      if(sim.state.played===frame)return;
      env.pause(false);
      try{sim.align(frame);}finally{env.pause(true);}
    }
    function run(ack){
      if(!match||problem)return;
      paused=resumePending=starting=locked=false;
      hide();env.pause(false);
      lastStep=lastHear=now();
      sim.resume(ack);
      finishRecord();
    }
    function resume(){
      if(!host()||!locked||!paused||resumePending||!joined||!match||!peerReady||!present()||!peerPresent||problem)return;
      resumePending=true;
      send(['play',epoch,sim.state.played]);
    }
    function pauseScreen(){
      if(!joined||!match||problem)return;
      if(writing())announcePresence();
      const ok=present()&&peerPresent&&peerReady&&locked;
      const returnToFeedback=document.activeElement?.id==='feedbackPair';
      show('pause','함께 일시정지',host()&&ok?resume:null);
      main.append(row());
      const buttons=block('duet-buttons');
      if(host()){
        const play=action('계속하기',resume,'duet-primary','resumePair');
        play.disabled=!ok;
        buttons.append(play,action('대기실로',()=>confirm('지금 게임을 끝낼까요?',returnRoom,pauseScreen,'대기실로'),'duet-alt'));
      }
      buttons.append(action('방 나가기',askLeave,'duet-alt'));
      const feedback=window.HellDemoCampaign?.feedback;
      if(feedback)buttons.append(action('피드백',feedback,'duet-alt','feedbackPair'));
      main.append(buttons);
      inform(!present()?'가로 화면으로 돌아와 주세요.':!peerPresent?'파트너를 기다리는 중…':
        host()&&!locked?'두 화면을 맞추는 중…':host()?'방 코드  '+group(code):'1P가 이어서 시작할 수 있어요.');
      focus(returnToFeedback?$('feedbackPair'):null);
    }
    function pause(){
      if(!match||problem||!joined)return;
      starting=false;resumePending=false;locked=false;
      const frame=sim.seal();
      halt();send([host()?'hold':'pause',epoch,frame]);pauseScreen();
    }
    function resetGame(){
      paused=true;starting=resumePending=false;problem='';
      sim?.stop();sim=null;
      if(!match)return;
      match=null;delete document.body.dataset.side;
      options.querySelector('use').setAttribute('href','#ic-options');
      env.reset();env.pause(false);
    }
    function returnRoom(){
      if(!host()||!joined)return;
      resetGame();epoch++;peerReady=false;
      send(['room',epoch]);lobby();
    }
    function confirm(title,yes,no,label){
      show('confirm',title,no);
      const buttons=block('duet-buttons',action('취소',no,'duet-alt'),action(label,yes,'duet-primary'));
      main.append(buttons);focus();
    }
    function askLeave(){
      const previous=screen;
      confirm('방에서 나갈까요?',leave,()=>{
        if(!room&&!match&&!ticket)return home();
        if(problem)return problemScreen(problem);
        if(!joined){if(host()&&room)lostScreen();else reconnect();return;}
        if(match){if(!paused){hide();finishRecord();}else pauseScreen();}
        else if(previous==='boards')boards();else lobby();
      },'나가기');
    }
    function dispose(notify=false){
      clearInterval(watch);clearTimeout(retryTimer);connection++;
      opened=resumeRelay=false;
      try{wakeLock?.release().catch(()=>{});}catch{}
      wakeLock=null;
      const old=room;
      if(notify&&old?.connected){old.send(['bye',epoch]);setTimeout(()=>old.close(),180);}
      else old?.close();
      room=null;ticket='';joined=peerReady=peerPresent=false;
      epoch=latency=attempts=0;code='';
      resetGame();
    }
    function leave(){
      dispose(true);hide();env.clearInput();
      if(homeFocus?.isConnected)homeFocus.focus({preventScroll:true});
    }
    function restoreRecord(){
      if(match.closed)send(['recordClosed',epoch,match.closed]);
      window.HellRecords.reconnect();
    }
    function finishRecord(){
      if(!match?.waiting||paused||!joined||screen==='confirm')return;
      if(match.closed>match.peerClosed){
        status('records','둘의 기록','파트너가 기록을 확인 중이에요.');
        return;
      }
      const {done}=match.waiting;
      match.waiting=null;
      if(screen==='records')hide();
      done?.();
    }
    function results(phase,button){
      if(!host())return [text('strong','1P가 고르고 있어요','duet-result')];
      const again=phase==='defeat'?'결계 재도전':match.id==='witch'?'한 번 더':'다시 하기';
      return [button(again,()=>{
        if(!window.HellDemoCampaign.cardReadable)return;
        if(phase==='defeat')sim?.choice('skip');
        else launch(match.id);
      },{next:true}),button('대기실로',returnRoom,{secondary:true})];
    }
    function open(prefill=''){
      if(!root.hidden||match||!window.HellApp)return;
      env.activateAudio();env.sound('flip');env.clearInput();homeFocus=document.activeElement;
      home(prefill);
    }
    function invite(){
      const found=/^#join=([1-9]\d{7})$/.exec(location.hash);
      if(found){
        try{history.replaceState(history.state,'',location.pathname+location.search);}catch{}
        open(found[1]);
      }
    }
    let available=present();
    function announcePresence(){
      const next=present();
      if(next===available)return false;
      available=next;
      if(joined)send(['present',next]);
      return true;
    }
    function visibility(){
      if(!announcePresence())return;
      if(match&&!available&&!paused)pause();
      else if(screen==='pause'&&!writing())pauseScreen();
      orientation();
    }
    function wake(){
      if(document.hidden||!code)return;
      keepAwake();
      if(!joined&&['retry','reconnect'].includes(screen)){
        attempts=0;reconnect();return;
      }
      if(!joined&&!opened)return;
      room?.wake?.();
      if(joined){
        lastHear=lastPing=now();
        send(['present',present()]);send(['ping',lastPing,latency]);
      }
    }
    function dismiss(){
      if(back)back();
      else if(screen!=='pause')askLeave();
    }
    $('onlineBtn').onclick=()=>open();
    $('phoneOnline').onclick=()=>open();
    $('duetClose').onclick=dismiss;
    window.addEventListener('hashchange',invite);
    document.addEventListener('visibilitychange',()=>{visibility();if(!document.hidden)wake();});
    window.addEventListener('resize',visibility);
    window.addEventListener('pagehide',event=>{
      if(!event.persisted&&code){dispose(true);hide();}
    });
    for(const event of ['focus','pageshow','online'])window.addEventListener(event,wake);
    return Object.freeze({
      invite,back:dismiss,results,pause,choice:(...args)=>sim?.choice(...args),
      feedback(){
        window.HellPlayerFeedback.root.addEventListener('close',visibility,{once:true});
        visibility();
      },
      focusLost(){if(match&&!paused)pause();},
      sendRecord:data=>!!match&&joined&&send(['record',epoch,data]),
      peerClosed:round=>!!match&&match.peerClosed>=round,
      recordClosed(round,done){
        if(!match)return;
        match.closed=round;match.waiting={done};
        send(['recordClosed',epoch,round]);
        finishRecord();
      },
      ended(){
        if(host())queueMicrotask(returnRoom);
      },
      frame(elapsed){
        if(!match||paused||!sim||!joined)return;
        const frame=sim.played;
        sim.advance(elapsed,env.read());
        if(!sim||paused)return;
        const at=now();
        if(sim.played!==frame)lastStep=at;
        const waiting=at-lastStep>1250;
        if(signalIcon.hidden===waiting)signalIcon.hidden=!waiting;
      },
      get seat(){return seat;},
      get playing(){return !!match;},
      get visible(){return !root.hidden;},
      get info(){return {screen,seat,joined,relay:relay(),latency,paused,mode:match?.id??null,sync:sim?.state??null};}
    });
  }
  window.HellDuet=Object.freeze({mount});
})();
