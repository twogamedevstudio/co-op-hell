(() => {
  'use strict';
  const modes={story:'스토리',endless:'무한'};
  const key=mode=>'hell.duo.v1.'+mode;
  const token=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
  const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  const points=n=>n.toLocaleString('ko-KR')+'점';
  const clock=ms=>{
    const s=Math.floor(ms/1000);
    return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  };
  function nickname(value){
    if(typeof value!=='string')return '';
    const name=value.normalize('NFKC').trim();
    return /^[\p{L}\p{N}_-]{1,8}$/u.test(name)&&/\p{L}/u.test(name)?name:'';
  }
  function team(names){
    return names.map(name=>Array.from(name.replace(/[_-]/g,'')).slice(0,2).join('')).join('')+'단';
  }
  function pace(row){
    return (row.ms/1000+30*row.losses)/row.wins;
  }
  function score(row){
    if(!row.wins)return 0;
    // A pace bonus never buys a win, and even unlimited wins stay within one streak tier.
    const credit=row.wins+30/(30+pace(row));
    return row.best*10000+Math.floor(10000*credit/(10+credit));
  }
  function compare(a,b){
    return b.best-a.best||b.wins-a.wins||pace(a)-pace(b)||a.losses-b.losses;
  }
  function valid(row,mode){
    return validId(row?.id)&&Array.isArray(row.names)&&row.names.length===2&&
      row.names.every(name=>name&&nickname(name)===name)&&
      count(row.best)&&row.best>0&&count(row.wins)&&row.wins>=row.best&&
      (mode!=='story'||row.wins<=4)&&count(row.losses)&&row.wins<=row.best*(row.losses+1)&&
      count(row.ms)&&row.ms>0&&Number.isSafeInteger(score(row));
  }
  function load(mode){
    try{
      const rows=JSON.parse(localStorage.getItem(key(mode))??'[]');
      if(!Array.isArray(rows))return null;
      const ids=new Set();
      return rows.filter(row=>valid(row,mode)&&!ids.has(row.id)&&ids.add(row.id));
    }catch{return null;}
  }
  function place(rows,row){
    const next=rows.slice(),i=next.findIndex(item=>item.id===row.id);
    if(i<0)next.push(row);
    else next[i]=row;
    const rank=next.slice().sort(compare).indexOf(row)+1;
    return {next,rank};
  }

  let adapter,run,dialog,onClose,pair;
  function begin(mode){
    reset();
    if(mode!=='story'&&mode!=='endless')return;
    run={mode,id:token(),seconds:0,wins:0,losses:0,best:0,streak:0,shown:0,assisted:false};
  }
  function tick(dt){
    if(run&&!dialog&&!run.finished&&Number.isFinite(dt)&&dt>0)run.seconds+=dt;
  }
  function round(win,assisted=false){
    if(!run||dialog||run.finished)return;
    if(assisted)run.assisted=true;
    if(typeof win!=='boolean')return;
    if(win){
      run.wins++;
      run.best=Math.max(run.best,++run.streak);
    }else{
      run.losses++;
      run.streak=0;
    }
    run.lastWin=win;
  }

  function node(tag,cls,text){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    return el;
  }
  function button(label,click,cls){
    const el=node('button',cls,label);
    el.type='button';el.onclick=click;
    return el;
  }
  function frame(title,callback){
    adapter?.clearInput();
    onClose=callback;
    dialog=node('dialog');
    dialog.id='duoRecords';
    const heading=node('h2','',title),exit=button('×',close,'dr-close');
    heading.id='duoRecordsTitle';
    exit.setAttribute('aria-label','닫기');
    dialog.setAttribute('aria-labelledby',heading.id);
    const head=node('header');
    head.append(heading,exit);
    dialog.append(head);
    dialog.oncancel=e=>{e.preventDefault();close();};
    dialog.onkeydown=e=>{
      if(window.HellPlayerFeedback?.visible||e.isComposing||e.keyCode===229||e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.code==='Escape'){
        e.preventDefault();e.stopPropagation();
        if(!e.repeat)close();
        return;
      }
      if(e.target.tagName==='INPUT')return;
      if((e.repeat||e.target.tabIndex===-1)&&['Enter','NumpadEnter','Space'].includes(e.code))e.preventDefault();
      const step={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1}[e.code]||
        (e.target.tabIndex===-1&&{ArrowUp:-1,KeyW:-1,ArrowDown:1,KeyS:1}[e.code]);
      if(!step)return;
      e.preventDefault();
      if(e.repeat)return;
      const list=[...dialog.querySelectorAll('button:enabled,input:enabled')];
      const at=list.indexOf(document.activeElement);
      list[at<0?1:(at+step+list.length)%list.length]?.focus();
    };
    document.body.append(dialog);
  }
  function close(){
    if(!dialog||window.HellPlayerFeedback?.visible)return;
    const done=onClose,active=pair;
    onClose=null;pair=null;
    dialog.close();dialog.remove();dialog=null;
    adapter?.clearInput();
    if(active?.peer&&!active.done)send(active,'skip');
    done?.();
  }
  function reset(){
    if(dialog&&window.HellPlayerFeedback?.visible)window.HellPlayerFeedback.close();
    onClose=null;run=null;
    close();
  }
  function stats(row){
    return `${row.best}연승 · ${row.wins}승 ${row.losses}패 · ${clock(row.ms)}`;
  }
  function identity(names){
    const el=node('div','dr-team');
    el.append(node('strong','',team(names)),node('small','',names.join(' × ')));
    return el;
  }
  const unavailable='이 브라우저에서 기록을 열 수 없어요.';
  const rule='최고 연승 × 1만 점 + 승수·속도 보너스 (1패당 30초 추가)';
  function open(){
    if(dialog)return;
    frame('둘만의 기록실');
    const tabs=node('div','dr-tabs'),content=node('div','dr-board');
    const buttons=[];
    function select(mode){
      buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===(mode==='story'?0:1))));
      const rows=load(mode);
      content.replaceChildren();
      if(!rows?.length){
        content.append(node('p','dr-empty',rows?'첫 번째 자리는 누구의 차지일까요?':unavailable));
      }else{
        const list=node('ol');
        rows.sort(compare).forEach((row,i)=>{
          const entry=node('li'),record=node('div','dr-mark');
          record.append(node('strong','',points(score(row))),node('small','',stats(row)));
          entry.append(node('b','dr-index',i+1+'위'),identity(row.names),record);
          list.append(entry);
        });
        content.append(list);
      }
      const legacy=mode==='endless'&&window.HellEndless?.bestWins();
      if(legacy)content.append(node('p','dr-note','무한 최고 기록 · '+legacy+'승'));
    }
    for(const [mode,name] of Object.entries(modes)){
      const tab=button(name,()=>select(mode));
      tabs.append(tab);buttons.push(tab);
    }
    dialog.append(tabs,node('p','dr-note','이 브라우저 · '+rule),content);
    select('story');
    dialog.showModal();buttons[0].focus();
  }

  function link(){
    return {mode:run.mode,round:run.shown,seat:adapter.seat(),id:token()};
  }
  function send(p,kind){
    if(!adapter.online()||adapter.seat()!==p.seat)return false;
    const data={mode:p.mode,round:p.round,seat:p.seat,id:p.id,kind};
    if(kind!=='hello')data.to=p.peer;
    if(kind==='name')data.name=p.own;
    return adapter.send(data);
  }
  function fail(p,message){
    p.done=true;
    p.own=p.other=null;
    p.notice.textContent=message;
    p.submit.disabled=p.input.disabled=true;
    p.skip.textContent='계속';
  }
  function partnerClosed(round){
    if(!pair||pair.done||pair.round!==round)return false;
    fail(pair,'파트너가 등록을 건너뛰었어요.');
    return true;
  }
  const waiting='파트너의 등록을 기다리고 있어요.';
  const disconnected='연결이 돌아오면 이어서 등록해요.';
  const partnerUnavailable='파트너의 브라우저에 기록을 저장할 수 없어요.';
  function reconnect(){
    const p=pair;
    if(!p)return false;
    if(p.unavailable)return send(p,p.peer?'unavailable':'hello');
    if(p.done)return false;
    if(adapter.peerClosed?.(p.round)){
      partnerClosed(p.round);
      return false;
    }
    if(!send(p,'hello')){
      p.notice.textContent=disconnected;
      return false;
    }
    if(!p.done&&p.notice.textContent===disconnected)p.notice.textContent=p.own?waiting:'';
    exchange(p,true);
    return true;
  }
  function exchange(p,replay=false){
    if(p.done||!p.own||!p.peer)return;
    if(!p.sent||replay){
      p.sent=true;
      if(!send(p,'name')){
        p.sent=false;
        p.notice.textContent=disconnected;
        return;
      }
    }
    if(p.done)return;
    p.notice.textContent=waiting;
    if(!p.other)return;
    // A name can be in flight when its sender cancels. Require proof they saw ours.
    if(!p.ack||replay){
      p.ack=true;
      if(!send(p,'confirm')){
        p.ack=false;
        p.notice.textContent=disconnected;
        return;
      }
    }
    if(!p.confirmed||p.done)return;
    p.done=true;
    const names=p.seat===0?[p.own,p.other]:[p.other,p.own];
    p.complete=p.save(names);
    if(!p.complete){
      run.registered=names;
      p.unavailable=true;
      p.skip.textContent='계속';
      send(p,'unavailable');
    }
  }
  function receive(data){
    const p=pair;
    if(!p||!adapter.online()||adapter.seat()!==p.seat||
      data?.mode!==p.mode||data.round!==p.round||data.seat!==1-p.seat||
      !validId(data.id)||data.id===p.id||p.peer&&data.id!==p.peer)return false;
    if(p.unavailable){
      if(data.kind!=='hello'&&!(data.kind==='ready'&&data.to===p.id))return false;
      return send({...p,peer:data.id},'unavailable');
    }
    if(data.kind==='unavailable'&&data.to===p.id){
      if(!p.done)fail(p,partnerUnavailable);
      else if(p.complete&&!p.peerUnavailable){
        p.peerUnavailable=true;
        p.notice.textContent='여기에만 저장했어요. '+partnerUnavailable;
      }else return false;
      return true;
    }
    if(p.done)return !!p.complete&&data.kind==='hello'&&send(p,'confirm');
    if(data.kind==='hello'){
      if(!send({...p,peer:data.id},'ready'))return false;
      exchange(p,true);
      return true;
    }
    if(data.to!==p.id)return false;
    if(data.kind==='ready'){
      if(p.peer)return false;
      p.peer=data.id;
      send(p,'ready');
      exchange(p);
      return true;
    }
    if(!p.peer)return false;
    if(data.kind==='skip')return partnerClosed(p.round);
    if(data.kind==='confirm'){
      if(!p.sent||p.confirmed)return false;
      p.confirmed=true;
      exchange(p);
      return true;
    }
    if(p.other||data.kind!=='name'||!data.name||nickname(data.name)!==data.name)return false;
    p.other=data.name;
    if(!p.own)p.notice.textContent='파트너가 등록을 눌렀어요.';
    exchange(p);
    return true;
  }

  function registration(row,rank,online,extra){
    const seat=online?adapter.seat():0;
    const form=node('div','dr-form'),fields=node('div','dr-fields'),actions=node('div','dr-actions');
    const notice=node('p','dr-note'),skip=button('건너뛰기',close),submit=button('기록 등록',register,'dr-primary');
    notice.tabIndex=-1;
    notice.setAttribute('role','status');
    const inputs=(online?[seat]:[0,1]).map((n,i)=>{
      const label=node('label'),input=node('input');
      input.type='text';input.placeholder='닉네임';input.autocomplete='off';input.spellcheck=false;
      input.autocapitalize='off';input.enterKeyHint='next';
      input.onkeydown=e=>{
        if(e.isComposing||e.keyCode===229||e.key!=='Enter')return;
        e.preventDefault();
        if(!e.repeat)(inputs[i+1]??submit).focus();
      };
      label.append(node('span','',`${n+1}P`),input);fields.append(label);
      return input;
    });
    function save(names){
      const rows=load(run.mode);
      if(rows){
        const entry={...row,names};
        const update=place(rows,entry);
        try{
          localStorage.setItem(key(run.mode),JSON.stringify(update.next));
          rank.textContent=update.rank+'위';
          notice.textContent=run.registered?'재도전 결과를 반영했어요.':'기록을 남겼어요!';
          run.registered=names;
          const next=button('계속',close,'dr-primary');
          actions.replaceChildren(next,...extra);
          form.replaceChildren(identity(names),notice,actions);next.focus();
          return true;
        }catch{}
      }
      notice.textContent='저장할 수 없어요. 브라우저 저장 공간을 확인해 주세요.';
      return false;
    }
    function register(){
      if(submit.disabled||dialog===null||run.registered)return;
      const names=inputs.map(el=>nickname(el.value)),bad=names.indexOf('');
      if(bad>=0){
        notice.textContent='글자를 포함해 1~8자로 적어 주세요. 숫자, - 와 _ 도 쓸 수 있어요.';
        inputs[bad].focus();return;
      }
      if(!online){save(names);return;}
      const p=pair;
      p.own=names[0];
      inputs[0].disabled=submit.disabled=true;
      skip.textContent='등록 취소';
      notice.textContent=waiting;notice.focus();
      exchange(p);
    }
    const disclosure=online?'등록하면 내 닉네임이 파트너에게 전송되고, 둘 다 동의하면 각 브라우저에 저장돼요.':'등록하면 두 닉네임이 이 브라우저에 저장돼요.';
    actions.append(skip,submit,...extra);
    form.append(fields,node('small','',disclosure+(run.mode==='story'&&!run.finished?' 재도전 시 기록이 갱신돼요.':'')),notice,actions);
    dialog.append(form);
    if(run.registered){
      fields.hidden=submit.hidden=true;
      skip.textContent='계속';save(run.registered);
    }else if(online){
      pair={...link(),save,submit,notice,skip,input:inputs[0]};
      reconnect();
    }
  }
  function result(callback,feedback){
    if(!run||dialog||run.finished||run.shown===run.wins+run.losses)return false;
    run.shown=run.wins+run.losses;
    run.finished=run.mode==='endless'||run.lastWin;
    const {id,best,wins,losses,mode}=run;
    const row={id,best,wins,losses,ms:Math.round(run.seconds*1000)};
    const eligible=!run.assisted&&wins>0&&count(row.ms)&&row.ms>0;
    const rows=eligible?load(mode):null;
    const rank=node('strong','dr-rank',rows?place(rows,row).rank+'위':'순위 없음');
    const ribbon=node('div','dr-ribbon'),goal=node('p','dr-goal');
    const goalText=mode==='story'&&!run.finished?'최종 결계 돌파':
      mode==='story'&&best===4?clock(row.ms)+'보다 빠르게':`${best+1}연승`;
    const online=!!adapter?.online(),round=run.shown;
    const done=online&&adapter.closed?()=>adapter.closed(round,callback):callback;
    frame(modes[mode]+' · 둘의 기록',done);
    ribbon.tabIndex=-1;
    ribbon.autofocus=true;
    ribbon.append(rank,node('strong','dr-score',points(score(row))));
    goal.textContent='다음 목표 · '+goalText+(eligible?`  /  보정 ${pace(row).toFixed(1)}초당 1승`:'');
    dialog.append(ribbon,node('p','dr-stats',stats(row)),goal,node('p','dr-note','이 브라우저 · '+rule));
    const extra=feedback?[button('피드백',feedback)]:[];
    if(rows)registration(row,rank,online,extra);
    else{
      const message=run.assisted?'테스트 기록은 순위에서 제외돼요.':!eligible?'첫 승부터 등록할 수 있어요.':unavailable;
      const actions=node('div','dr-actions');
      actions.append(button('계속',close,'dr-primary'),...extra);
      dialog.append(node('p','dr-note',message),actions);
      if(eligible&&online&&!run.registered){
        pair={...link(),done:true,unavailable:true};
        reconnect();
      }
    }
    dialog.showModal();
    ribbon.focus({preventScroll:true});
    return true;
  }
  window.HellRecords=Object.freeze({
    begin,tick,round,result,open,close,reset,receive,partnerClosed,reconnect,
    connect(value){adapter=value;},
    get visible(){return !!dialog;},
    get root(){return dialog;}
  });
})();
