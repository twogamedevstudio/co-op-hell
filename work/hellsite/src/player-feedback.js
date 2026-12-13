(() => {
  'use strict';

  const questions=[
    ['fun','재미','재밌어요','아쉬워요'],
    ['balance','밸런스','알맞아요','안 맞아요'],
    ['stable','안정성','버그 없어요','버그 있어요'],
  ];
  const modes={story:'스토리',endless:'무한 도전',single:'한 판'};
  const targets=['screen','p1','p2','rule','win','lose'];
  const labels={screen:'게임 화면',p1:'1P',p2:'2P',rule:'게임 규칙',win:'성공 조건',lose:'실패 조건'};
  const policy=()=>globalThis.HellLoopPolicy;
  const filterMessage=code=>code==='blocked'?'보낼 수 없는 표현이 있어요. 내용을 고쳐 주세요.':'내용을 확인해 주세요. 한 곳에 240자까지 쓸 수 있어요.';
  const node=(tag,cls='',text='')=>{
    const el=document.createElement(tag);
    el.className=cls;el.textContent=text;
    return el;
  };
  function button(label,click,cls=''){
    const el=node('button',cls,label);
    el.type='button';el.onclick=click;
    return el;
  }

  function thumb(up){
    const art=node('span','pf-thumb');
    art.setAttribute('aria-hidden','true');
    art.innerHTML=`<svg viewBox="0 0 48 48">
      <g transform="${up?'rotate(-8 24 24)':'translate(0 48) scale(1 -1) rotate(-8 24 24)'}" stroke="#351e38" stroke-width="2.3">
        <path fill="#e4a664" d="M12 21c10-6 9-17 14-17 6 0 6 7 4 13h9c5 0 6 5 3 8 2 3 1 6-1 7 1 3-1 5-3 6-1 6-13 5-26 1Z"/>
        <path fill="#ffedbe" stroke="none" d="M15 22c7-5 9-14 11-16 5 0 3 8 1 13h12q4 1 1 5l-4 10q-3 5-21 1Z"/>
        <path d="M29 18c-1 4-4 7-8 8m20-1h-6m5 6h-6m3 6h-5" stroke="#a56750" stroke-width="1.8"/>
        <path d="M18 23q5-4 8-13" stroke="#fffdf0" stroke-width="3"/>
        <rect x="4" y="19" width="12" height="23" rx="3" fill="${up?'#45bcac':'#e87488'}"/>
        <path d="M6 22h7m-7 17h7" stroke="#ffdb87"/>
        <path d="m10 25 4 6-4 5-4-5Z" fill="#fff3ac" stroke-width="1.7"/>
        <path d="m38 2 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="${up?'#aeffef':'#ffb1af'}" stroke-width="1.5"/>
      </g></svg>`;
    return art;
  }

  function portrait(id,i){
    if(id==='sword'||id==='wand'){
      const img=node('img','pf-portrait');
      img.alt='';img.draggable=false;img.src=window.Hell3D.icon(id);
      return img;
    }
    const canvas=node('canvas','pf-portrait');
    canvas.width=canvas.height=112;
    window.HellDemoArt.portrait(canvas.getContext('2d'),{id,level:0},i);
    return canvas;
  }

  function describe({gameId,forms,mode,needed}){
    const board=window.HellBranchGames.get(gameId);
    const timed='시간 안에 목표를 채우지 못하면 실패';
    if(board){
      const roles=board.rolesFor(forms).map((role,i)=>{
        const prefix=window.HellFormTools.nameOf(forms[i])+' · ';
        const action=role.startsWith(prefix)?role.slice(prefix.length):role;
        return window.HellTouchControls.cue(action);
      });
      return {rule:board.objective,roles,win:`제한 시간 안에 ${needed}라운드 완료`,lose:timed};
    }
    if(gameId==='gate-1'){
      const trial=mode==='endless';
      return {rule:'같은 방향으로 광차를 몰고 틈에서 함께 점프해요.',
        roles:forms.map((id,i)=>window.HellCartCrossfire.profile(id,i).label+' · 함께 점프'),
        win:trial?`점프 후 종점 도착 ${needed}회`:'광차가 부서지기 전에 종점 도착',
        lose:trial?timed:'광차 체력 소진 또는 정차 준비 전 시간 초과'};
    }
    if(gameId==='gate-2')return {
      rule:'손잡이를 함께 돌려 표식에서 놓고, 각자 원 안에서 두드려요.',
      roles:forms.map((id,i)=>(i?'오른쪽':'왼쪽')+' 손잡이 · '+window.HellFormTools.label(id,'forgeHit').split(' · ').slice(1).join(' · ')),
      win:`두 사람 모두 단조 완료 ${needed}회`,lose:timed};
    if(gameId==='gate-3'){
      const warden=needed===3;
      return {rule:warden?'룬 사다리 → 쇠사슬 길 → 간수 야바위':'룬 사다리 → 쇠사슬 길',
        roles:warden?['숫자 발판 · 금빛 간수 잡기','글자 발판 · 간수 밝히고 추적하기']:['숫자 발판 · 왼쪽 길 건너기','글자 발판 · 오른쪽 길 건너기'],
        win:`열쇠 ${needed}개를 모아 감옥 문 열기`,lose:timed};
    }
    return {rule:'결계가 돌아갈 때마다 바뀐 관문의 임무를 함께 풀어요.',
      roles:['금빛 신호에 맞춰 1P 임무 수행','민트 신호에 맞춰 2P 임무 수행'],
      win:'세 결계의 임무를 모두 완료',lose:'결계를 다 깨기 전에 시간 초과'};
  }

  function uuid(){
    if(crypto.randomUUID)return crypto.randomUUID();
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
    const hex=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
    return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
  }
  function endpoint(){
    if(!['http:','https:'].includes(location.protocol))return null;
    const value=document.querySelector('meta[name="feedback-endpoint"]')?.content.trim();
    if(value==='/api/feedback')return location.origin+value;
    if(value?.startsWith('https://'))return value;
    return null;
  }
  function download(data,extension){
    const link=node('a');
    link.href=URL.createObjectURL(new Blob([data],{type:extension==='txt'?'text/plain;charset=utf-8':'application/json'}));
    link.download='플레이-피드백.'+extension;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  let dialog=null,opener=null;
  function close(){
    if(!dialog)return;
    dialog.close();dialog.remove();dialog=null;
    window.HellApp?.clearInput();
    opener?.focus({preventScroll:true});opener=null;
  }
  function open(items){
    if(dialog||!items.length)return;
    window.HellApp?.clearInput();
    opener=document.activeElement;
    const root=dialog=node('dialog');
    root.id='playerFeedback';root.setAttribute('aria-labelledby','pfTitle');
    const head=node('header'),heading=node('h2','','플레이 피드백'),step=node('span','pf-step');
    const exit=button('×',close,'pf-close');
    exit.setAttribute('aria-label','피드백 닫기');
    heading.id='pfTitle';
    head.append(heading,step,exit);
    const page=node('div','pf-page');
    root.append(head,page);
    for(const event of ['keyup','keypress','pointerdown','pointerup','click'])root.addEventListener(event,e=>e.stopPropagation());
    root.onkeydown=e=>{
      e.stopPropagation();
      if(e.isComposing||e.keyCode===229)return;
      if(e.repeat&&e.target.tagName==='BUTTON'&&['Enter',' ','Escape'].includes(e.key))e.preventDefault();
    };
    root.oncancel=e=>{e.preventDefault();close();};
    document.body.append(root);

    const drafts=items.map(()=>({votes:{},notes:{},pin:{x:50,y:50}}));
    let index=0;
    function show(stage,focus){
      root.dataset.step=stage;
      step.textContent=stage==='vote'?'1 / 2　평가':stage==='notes'?'2 / 2　의견':'접수 완료';
      if(!root.open)root.showModal();
      root.scrollTop=0;
      focus.focus({preventScroll:true});
    }
    function vote(){
      const pick=node('label','pf-pick','플레이한 게임'),select=node('select');
      items.forEach(({gameId,mode,outcome,seconds},i)=>{
        select.add(new Option(`${i+1}. ${policy().titles[gameId]} · ${modes[mode]} · ${outcome==='win'?'성공':'실패'} ${seconds}초`,String(i)));
      });
      select.selectedIndex=index;
      pick.append(select);
      const progress=node('span','pf-progress'),next=button('다음 · 의견 남기기',notes,'pf-primary');
      progress.setAttribute('aria-live','polite');
      const actions=node('div','pf-next');
      actions.append(progress,next);
      const rows=questions.map(([key,title,positive,negative])=>{
        const row=node('div','pf-row');
        row.setAttribute('role','group');row.setAttribute('aria-label',title);
        row.append(node('strong','',title));
        for(const value of [true,false]){
          const choice=button(value?positive:negative,()=>{
            drafts[index].votes[key]=value;refresh();
          },'pf-choice');
          choice.dataset.vote=key;choice.dataset.value=String(value);
          choice.prepend(thumb(value));
          row.append(choice);
        }
        return row;
      });
      function refresh(){
        const {votes}=drafts[index];
        for(const el of page.querySelectorAll('[data-vote]')){
          el.setAttribute('aria-pressed',String(votes[el.dataset.vote])===el.dataset.value);
        }
        const count=Object.keys(votes).length;
        next.disabled=count<questions.length;
        progress.textContent=`${count} / 3 선택`;
      }
      select.onchange=()=>{index=select.selectedIndex;refresh();};
      page.replaceChildren(pick,...rows,actions);
      refresh();show('vote',select);
    }

    function notes(){
      const item=items[index],draft=drafts[index],url=endpoint();
      const {gameId,mode,outcome,online,seconds,forms}=item;
      const info=describe(item);
      const title=node('h3','',policy().titles[gameId]);
      title.tabIndex=-1;
      const hint=node('p','pf-hint','화면이나 항목을 눌러 짧은 의견을 남겨 주세요. (선택)');
      const contents=node('fieldset'),grid=node('div','pf-grid'),scene=node('div','pf-scene'),cards=node('div','pf-cards');
      const status=node('p','pf-status');
      status.setAttribute('role','status');status.tabIndex=-1;
      const manual=node('textarea','pf-copy');
      manual.readOnly=true;manual.hidden=true;manual.setAttribute('aria-label','복사할 피드백');
      const editors={};
      const pin=node('span','pf-pin'),shot=button('',placePin,'pf-shot');
      const picture=node('img');
      picture.alt='';picture.draggable=false;
      pin.hidden=!draft.notes.screen;
      shot.append(picture,pin);
      function updatePin(){
        const {x,y}=draft.pin;
        pin.style.left=x+'%';pin.style.top=y+'%';
        const position=`가로 ${x}% · 세로 ${y}%`;
        shot.setAttribute('aria-label',`예시 화면에 핀 놓기 · ${position} · 방향키로 이동`);
        editors.screen.detail.textContent=pin.hidden?'예시 화면을 눌러 위치 표시':position;
      }
      function placePin(e){
        if(e.detail){
          const rect=picture.getBoundingClientRect();
          const pct=n=>Math.max(0,Math.min(100,Math.round(n*100)));
          draft.pin={x:pct((e.clientX-rect.left)/rect.width),y:pct((e.clientY-rect.top)/rect.height)};
          changed();
        }
        edit('screen');
      }
      shot.onkeydown=e=>{
        const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(!delta)return;
        e.preventDefault();
        const move=(n,d)=>Math.min(100,Math.max(0,n+d*(e.shiftKey?10:1)));
        draft.pin={x:move(draft.pin.x,delta[0]),y:move(draft.pin.y,delta[1])};
        pin.hidden=false;updatePin();changed();
      };
      function changed(){
        manual.hidden=true;manual.value='';status.textContent='';
      }
      function edit(target){
        for(const [key,{control,box}] of Object.entries(editors)){
          box.hidden=key!==target;
          control.setAttribute('aria-expanded',key===target);
        }
        if(target==='screen'){pin.hidden=false;updatePin();}
        const editor=editors[target];
        editor.input.focus({preventScroll:true});
        editor.box.scrollIntoView({block:'nearest'});
      }
      function card(target,description,player){
        const section=node('div','pf-card'),control=button('',()=>edit(target),'pf-target');
        section.dataset.target=target;control.setAttribute('aria-expanded','false');
        const label=labels[target]+(player===undefined?'':' · '+window.HellFormTools.nameOf(forms[player]));
        if(player!==undefined)control.append(portrait(forms[player],player));
        const copy=node('span'),detail=node('span','pf-detail',description),mark=node('span','pf-mark');
        copy.append(node('strong','',label),detail);
        control.append(copy,mark);
        const box=node('div','pf-editor'),input=node('textarea'),count=node('small'),warn=node('span','pf-warn');
        warn.setAttribute('role','alert');
        input.setAttribute('aria-label',label+' 의견');input.rows=2;input.maxLength=240;
        input.placeholder='어떤 점이 기억에 남았나요?';input.value=draft.notes[target]??'';
        box.hidden=true;box.id='pf-'+target;control.setAttribute('aria-controls',box.id);
        const done=button('완료',()=>{
          box.hidden=true;control.setAttribute('aria-expanded','false');control.focus();
        },'pf-done');
        box.append(input,warn,count,done);
        section.append(control,box);
        const validate=()=>{
          draft.notes[target]=input.value;
          count.textContent=`${input.value.length} / 240`;
          let text='';
          try{
            if(input.value.trim())text=policy().checkText(input.value);
            warn.textContent='';
          }catch(error){warn.textContent=filterMessage(error.code);}
          input.setAttribute('aria-invalid',!!warn.textContent);
          mark.textContent=warn.textContent?'수정':text?'작성됨':'＋';
          section.dataset.state=warn.textContent?'error':text?'filled':'empty';
          return text;
        };
        input.oninput=e=>{changed();if(!e.isComposing)validate();};
        input.oncompositionend=validate;
        editors[target]={control,box,input,detail,warn,validate};
        validate();
        return section;
      }
      scene.append(shot,card('screen',''));
      updatePin();
      function unavailable(){
        shot.hidden=true;editors.screen.control.disabled=true;
        editors.screen.detail.textContent='예시 화면을 불러오지 못했어요.';
      }
      picture.onerror=unavailable;
      try{
        const src=item.preview();
        if(src?.startsWith('data:image/'))picture.src=src;
        else unavailable();
      }catch{unavailable();}
      cards.append(card('p1',info.roles[0],0),card('p2',info.roles[1],1));
      for(const key of ['rule','win','lose'])cards.append(card(key,info[key]));
      grid.append(scene,cards);

      function prepare(){
        const captions=[];
        for(const target of targets){
          const editor=editors[target],text=editor.validate();
          if(editor.warn.textContent){edit(target);return;}
          if(text)captions.push({target,text,...(target==='screen'?draft.pin:{})});
        }
        const clean=policy().normalize({id:draft.id??uuid(),gameId,mode,outcome,online,seconds,
          forms:forms.slice(),build:window.HellBuildId,votes:{...draft.votes},captions});
        const signature=JSON.stringify({...clean,id:undefined});
        const entry=draft.id&&draft.signature!==signature?{...clean,id:uuid()}:clean;
        draft.id=entry.id;draft.signature=signature;
        draft.captionText=JSON.stringify(entry.captions.map(c=>c.text));
        if(draft.captionText===draft.blocked)throw Object.assign(new Error(),{code:'blocked'});
        return {entry,text:policy().asText(entry)};
      }
      function notice(message){
        status.textContent=message;
        status.scrollIntoView({block:'nearest'});
      }
      async function deliver(kind){
        changed();
        let payload;
        try{payload=prepare();}catch(error){notice(filterMessage(error.code));return;}
        if(!payload)return;
        const {entry,text}=payload;
        if(kind==='copy'){
          try{await navigator.clipboard.writeText(text);notice('의견을 복사했어요.');}
          catch{
            manual.value=text;manual.hidden=false;
            notice('아래 내용을 직접 복사해 주세요.');
            manual.focus();manual.select();
          }
          return;
        }
        if(kind!=='send'){
          download(kind==='txt'?text:JSON.stringify(entry,null,2),kind);
          notice('파일 저장을 요청했어요.');return;
        }
        if(!url)return;
        notice('의견을 보내는 중이에요…');status.focus({preventScroll:true});contents.disabled=true;
        try{
          const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
          if(dialog!==root)return;
          if(response.status===429){notice('요청이 많아요. 잠시 후 다시 보내 주세요.');return;}
          const data=await response.json();
          if(dialog!==root)return;
          if(response.ok&&data?.ok===true&&data.id===entry.id){
            const finish=button('닫기',close,'pf-primary');
            page.replaceChildren(node('h3','','의견이 도착했어요!'),node('p','',policy().titles[gameId]+' · 함께해 주셔서 고마워요.'),
              node('p','pf-id','접수 번호　'+data.id),finish);
            show('sent',finish);return;
          }
          if(data?.error==='blocked'||data?.error==='invalid'){
            if(data.error==='blocked')draft.blocked=draft.captionText;
            notice(filterMessage(data.error));return;
          }
          notice('접수를 확인하지 못했어요. 다시 보내거나 파일로 저장해 주세요.');
        }catch{
          if(dialog===root)notice('접수를 확인하지 못했어요. 다시 보내거나 파일로 저장해 주세요.');
        }finally{contents.disabled=false;}
      }
      const disclosure=node('p','pf-disclosure',url?
        '평가·의견·핀 위치와 게임 정보(모드, 결과, 시간, 온라인 여부, 두 형태, 버전)를 익명으로 보내요. 화면 이미지는 보내지 않아요. 개인정보는 적지 마세요.':
        '여기서는 전송할 수 없어요. 의견을 복사하거나 파일로 저장해 주세요. 화면 이미지는 포함되지 않아요.');
      const actions=node('div','pf-actions');
      actions.append(button('이전',vote));
      if(url)actions.append(button('익명으로 보내기',()=>deliver('send'),'pf-primary'));
      actions.append(button('복사',()=>deliver('copy'),url?'':'pf-primary'),
        button('TXT 저장',()=>deliver('txt')),button('JSON 저장',()=>deliver('json')));
      contents.append(grid,disclosure,actions);
      page.replaceChildren(title,hint,contents,status,manual);
      show('notes',title);
    }
    vote();
  }

  window.HellPlayerFeedback={open,close,get visible(){return !!dialog?.open;},get root(){return dialog;}};
})();
