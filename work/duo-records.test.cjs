'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto:crypto}=require('node:crypto');
const script=new vm.Script(fs.readFileSync(path.join(__dirname,'hellsite/src/duo-records.js'),'utf8'));

function game(store=new Map()){
  const timers=new Set();
  const document={createElement:tag=>new Element(tag)};
  class Element {
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.value='';}
    append(...items){this.children.push(...items);}
    replaceChildren(...items){this.children=items;}
    setAttribute(name,value){this[name]=value;}
    focus(){
      if(!this.disabled&&(['BUTTON','INPUT'].includes(this.tagName)||this.tabIndex!==undefined))document.activeElement=this;
    }
    click(){if(!this.disabled)this.onclick?.();}
    querySelectorAll(){
      if(this.hidden||this.disabled)return [];
      return ['BUTTON','INPUT'].includes(this.tagName)?[this]:this.children.flatMap(el=>el.querySelectorAll());
    }
    showModal(){this.open=true;this.querySelectorAll()[0]?.focus();}
    close(){this.open=false;}
    remove(){document.body.children=document.body.children.filter(item=>item!==this);}
    set textContent(value){this.text=String(value);}
    get textContent(){return [this.text,...this.children.filter(el=>!el.hidden).map(el=>el.textContent)].join(' ');}
    find(tag){
      if(this.hidden)return [];
      return [...(this.tagName===tag?[this]:[]),...this.children.flatMap(el=>el.find(tag))];
    }
  }
  document.body=new Element('body');
  const localStorage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
  const window={};
  script.runInNewContext({document,window,localStorage,crypto,
    setTimeout(fn){timers.add(fn);return fn;},clearTimeout(fn){timers.delete(fn);}});
  const api=window.HellRecords;
  function click(label){
    const button=document.body.find('BUTTON').find(el=>el.textContent.trim()===label);
    assert.ok(button&&!button.disabled,`expected an enabled ${label} button`);
    button.onclick();
  }
  function play(mode,rounds,seconds=30,onClose){
    api.begin(mode);
    for(const win of rounds){
      api.tick(seconds);
      api.round(win==='W',win==='T');
    }
    api.result(onClose);
  }
  return {api,click,play,store,
    press(code){
      const target=document.activeElement;
      if(code==='PadA'){target.click();return;}
      const e={code,key:code,target,preventDefault(){this.defaultPrevented=true;}};
      target.onkeydown?.(e);
      api.root.onkeydown(e);
      if(!e.defaultPrevented&&['Enter','Space'].includes(code))target.click();
    },
    enter(...names){
      const fields=document.body.find('INPUT');
      assert.equal(fields.length,names.length);
      fields.forEach((el,i)=>{el.value=names[i];});
    },
    get text(){return document.body.textContent;},
    get rows(){return document.body.find('LI').map(el=>el.textContent);},
    get fields(){return document.body.find('INPUT');},
    get focus(){return document.activeElement;},
    get points(){return Number(this.text.match(/([\d,]+)점/)[1].replaceAll(',',''));},
    expire(){for(const timer of timers)timer();}
  };
}

test('best streak outranks total wins, then normalized pace; losses and idle active time cost points',()=>{
  const g=game();
  const score=(rounds,seconds)=>{
    g.play('endless',rounds,seconds);
    return g.points;
  };
  assert.ok(score('WWWLLL',40)>score('WWLWWLWWL',1));
  assert.ok(score('WWLWLL',60)>score('WWLLL',1));
  assert.ok(score('WWLLL',15)>score('WWLLL',30));
  assert.ok(score('WWL',30)>score('WWLL',22.5));
  g.api.begin('endless');
  for(const dt of [NaN,Infinity,-1,15.2,14.8])g.api.tick(dt);
  g.api.round(true);
  g.api.result();
  assert.match(g.text,/00:30/);
  assert.match(g.text,/목표.*2연승/);
  assert.match(g.text,/1위/);
});

test('a boss retry updates one entry, keeping all losses and time without extending a broken streak',()=>{
  const g=game();
  g.play('story','WWWL');
  const first=g.points;
  g.enter('검','마법');g.click('기록 등록');
  g.api.close();
  assert.equal(g.api.result(),false);
  g.api.tick(20);g.api.round(false);g.api.result();
  assert.ok(g.points<first);
  g.api.close();
  g.api.tick(10);g.api.round(true);g.api.result();
  assert.ok(g.points>first);
  assert.match(g.text,/목표.*4연승.*52\.5초당 1승/);
  g.api.close();
  g.api.round(true);
  assert.equal(g.api.result(),false);
  const reload=game(g.store);
  reload.api.open();
  assert.equal(reload.rows.length,1);
  assert.match(reload.rows[0],/검마법단.*3연승 · 4승 2패 · 02:30/);
});

test('local records preserve both normalized nicknames, stable ties, mode separation and legacy wins',()=>{
  const g=game(new Map([['hell.endless.bestWins','15']]));
  for(const names of [[' 달빛 ','별하'],['바다','하늘']]){
    g.play('story','WWWW');
    g.enter(...names);g.click('기록 등록');g.api.close();
  }
  g.play('endless','WWLLL');
  g.enter('무한','모험');g.click('기록 등록');g.api.close();
  const reload=game(g.store);
  reload.api.open();
  assert.equal(reload.rows.length,2);
  assert.match(reload.rows[0],/1위.*달빛별하단.*달빛 × 별하/);
  assert.match(reload.rows[1],/2위.*바다 × 하늘/);
  reload.click('무한');
  assert.equal(reload.rows.length,1);
  assert.match(reload.rows[0],/무한 × 모험/);
  assert.equal(g.store.get('hell.endless.bestWins'),'15');
});

test('invalid names never persist, and composing Hangul does not advance focus or trigger registration',()=>{
  const g=game();
  g.play('story','WWWW');
  for(const name of ['  ','<img>','01234567','abc@def','12345678A','a\u202Eb']){
    g.enter(name,'별');g.click('기록 등록');
    assert.equal(g.store.size,0);
  }
  g.enter('해','달');
  const [first,second]=g.fields;
  first.focus();
  first.onkeydown({key:'Enter',isComposing:true});
  assert.equal(g.focus,first);
  first.onkeydown({key:'Enter',preventDefault(){}});
  assert.equal(g.focus,second);
  assert.equal(g.store.size,0);
});

test('opening a result neither summons the keyboard nor skips on a fresh action; deliberate navigation works',()=>{
  const g=game();
  g.play('story','WWWW');
  assert.ok(!g.fields.includes(g.focus));
  for(const key of ['Enter','Space','PadA']){
    g.press(key);
    assert.ok(g.api.visible);
    assert.ok(!g.fields.includes(g.focus));
  }
  g.press('ArrowDown');
  assert.equal(g.focus,g.fields[0]);
  g.enter('해','달');
  g.press('Enter');g.press('Enter');g.press('Enter');
  assert.match(g.text,/해 × 달/);
});

test('assisted and winless runs remain unranked; closing fires once, resetting never advances a scene',()=>{
  const g=game();
  for(const rounds of ['WTWLL','LLL']){
    g.play('endless',rounds);
    assert.match(g.text,/순위 없음/);
    assert.equal(g.fields.length,0);
  }
  let calls=0;
  for(const action of ['close','reset']){
    g.api.begin('story');g.api.tick(20);g.api.round(true);
    g.api.result(()=>calls++);
    g.api[action]();g.api.close();
    assert.equal(g.api.visible,false);
    assert.equal(calls,1);
  }
  assert.equal(g.store.size,0);
});

test('corrupt entries cannot displace real scores and unreadable or full storage never claims a save',()=>{
  const g=game();
  g.play('endless','WLLL');g.enter('솜','별');g.click('기록 등록');g.api.close();
  const [[key,value]]=g.store;
  const [row]=JSON.parse(value);
  g.store.set(key,JSON.stringify([null,{...row,names:['<img>','별']},{...row,best:999},row,row]));
  g.api.open();g.click('무한');
  assert.equal(g.rows.length,1);
  assert.match(g.rows[0],/솜 × 별/);
  g.store.set(key,'{');
  g.play('endless','WLLL');
  assert.match(g.text,/열 수 없어요/);
  g.store.clear();
  g.store.set=()=>{throw Error('quota');};
  g.play('story','WWWW');g.enter('솜','별');g.click('기록 등록');
  assert.match(g.text,/저장할 수 없어요/);
  g.api.close();
  g.store.get=()=>{throw Error('blocked');};
  g.api.open();
  assert.match(g.text,/열 수 없어요/);
});

function online(hooks={}){
  const players=[game(),game()],packets=[],wire={connected:true};
  players.forEach((g,seat)=>g.api.connect({
    online:()=>true,seat:()=>seat,clearInput(){},
    send(data){
      if(!wire.connected)return false;
      packets.push(structuredClone(data));return true;
    },
    ...hooks
  }));
  const deliver=data=>players[1-data.seat].api.receive(data);
  function flush(){
    while(packets.length)deliver(packets.shift());
  }
  function start(){
    players[0].play('endless','WWLLL');flush();
    players[1].play('endless','WWLLL');flush();
  }
  return {players,packets,start,flush,deliver,wire};
}

test('online registration exchanges only opted-in nicknames and saves both partners in seat order',()=>{
  const {players:[left,right],packets,start,flush,deliver}=online();
  start();
  left.enter('루나');right.enter('초코');
  assert.equal(packets.length,0);
  right.click('기록 등록');
  const original=packets.shift();
  assert.equal(deliver({...original,seat:0}),false);
  assert.equal(deliver({...original,mode:'story'}),false);
  assert.equal(deliver({...original,round:0}),false);
  assert.equal(deliver({...original,name:'<script>'}),false);
  assert.equal(deliver(original),true);
  assert.equal(deliver({...original,name:'다른이'}),false);
  assert.equal(left.store.size+right.store.size,0);
  assert.doesNotMatch(left.text,/초코/);
  left.click('기록 등록');flush();
  for(const g of [left,right]){
    assert.match(g.text,/루나초코단.*루나 × 초코/);
    g.api.close();
    g.api.open();g.click('무한');
    assert.equal(g.rows.length,1);
  }
  start();
  assert.equal(deliver(original),false);
});

test('either partner can decline or leave while waiting without registering',()=>{
  const {players:[left,right],packets,start,flush}=online();
  start();left.enter('단풍');left.click('건너뛰기');
  assert.doesNotMatch(JSON.stringify(packets),/단풍/);
  flush();
  assert.match(right.text,/건너뛰/);
  right.api.close();
  start();right.enter('새벽');right.click('기록 등록');flush();
  left.api.close();flush();
  assert.match(right.text,/건너뛰/);
  left.api.close();right.api.close();
  assert.equal(left.store.size+right.store.size,0);
});

test('waiting never focuses cancel, but deliberate navigation can cancel and notify the partner',()=>{
  const {players:[left,right],start,flush}=online();
  start();
  left.enter('단풍');left.click('기록 등록');flush();
  for(const key of ['Enter','Space','PadA']){
    left.press(key);
    assert.ok(left.api.visible);
  }
  left.press('ArrowRight');
  assert.match(left.focus.textContent,/취소/);
  left.press('Enter');flush();
  assert.equal(left.api.visible,false);
  assert.match(right.text,/건너뛰/);
});

test('the second player can consent after an arbitrarily long delay without sharing their draft',()=>{
  const {players:[left,right],start,flush,packets}=online();
  start();left.enter('바람');right.enter('초안');left.click('기록 등록');flush();
  left.expire();right.expire();right.api.reconnect();
  assert.doesNotMatch(JSON.stringify(packets),/초안/);
  flush();
  right.enter('푸름');right.click('기록 등록');flush();
  for(const g of [left,right])assert.match(g.text,/바람 × 푸름/);
});

test('blocked storage notifies the partner in either opening order, even after a disconnected start',()=>{
  for(const denied of [0,1]){
    const {players,start,flush,wire,packets}=online();
    const other=players[1-denied];
    players[denied].store.get=()=>{throw Error('blocked');};
    wire.connected=false;start();
    other.enter('초안');
    wire.connected=true;other.api.reconnect();players[denied].api.reconnect();flush();
    assert.match(other.text,/파트너.*저장.*없어요/);
    assert.match(players[denied].text,/열 수 없어요/);
    other.api.reconnect();
    assert.equal(packets.length,0);
    assert.equal(other.store.size,0);
  }
});

test('a late storage write failure is reported without erasing the consenting partner’s saved record',()=>{
  const {players:[left,right],start,flush}=online();
  start();
  left.store.set=()=>{throw Error('quota');};
  left.enter('단풍');left.click('기록 등록');flush();
  right.enter('은행');right.click('기록 등록');flush();
  assert.match(left.text,/저장할 수 없어요/);
  assert.match(right.text,/파트너.*저장.*없어요/);
  assert.equal(right.store.size,1);
});

test('a submitted name cannot authorize a save if the sender left before the second submission',()=>{
  const {players:[left,right],packets,start,flush,deliver}=online();
  start();left.enter('연꽃');left.click('기록 등록');flush();
  left.api.close();
  const postponed=packets.splice(0);
  right.enter('여울');right.click('기록 등록');flush();
  assert.equal(right.store.size,0);
  postponed.forEach(deliver);
  assert.match(right.text,/건너뛰/);
  assert.equal(right.store.size,0);
});

test('early closure is checked on open and online callbacks are delegated, not fired during reset or browsing',()=>{
  const closed=[];
  const {players:[left,right],packets,flush}=online({
    closed(round,callback){closed.push({round,callback});},
    peerClosed(round){return closed.some(event=>event.round===round);}
  });
  let calls=0;
  left.play('story','WWWW',20,()=>calls++);flush();left.api.close();left.api.close();
  assert.equal(calls,0);
  assert.equal(closed.length,1);
  assert.equal(closed[0].round,4);
  closed[0].callback();
  assert.equal(calls,1);
  right.play('story','WWWW');
  assert.match(right.text,/건너뛰/);
  assert.equal(packets.length,0);
  right.api.reset();right.api.open();right.api.close();
  assert.equal(closed.length,1);
  right.play('endless','WTLLL');right.api.close();
  assert.equal(closed[1].round,5);
  assert.equal(packets.length,0);
});

test('a delayed partner close stops pending submissions only for the active round',()=>{
  const {players:[left,right],start,packets,flush,deliver}=online();
  start();
  left.api.partnerClosed(4);
  left.enter('도깨비');left.click('기록 등록');
  const delayed=packets.splice(0);
  right.enter('여우');right.click('기록 등록');flush();
  right.api.partnerClosed(5);
  assert.match(right.text,/건너뛰/);
  delayed.forEach(deliver);
  right.api.reconnect();
  assert.equal(packets.length,0);
  assert.equal(right.store.size,0);
});

test('reconnect recovers lost hello and submitted names, never transmitting a draft or resaving completed pairs',()=>{
  const {players:[left,right],start,packets,flush,wire}=online();
  wire.connected=false;start();
  left.enter('구름');right.enter('새벽');
  left.click('기록 등록');
  left.expire();
  wire.connected=true;left.api.reconnect();right.api.reconnect();flush();
  assert.match(right.text,/파트너가 등록/);
  assert.doesNotMatch(left.text,/파트너가 등록/);
  assert.equal(left.store.size+right.store.size,0);
  wire.connected=false;right.click('기록 등록');
  assert.equal(right.store.size,0);
  right.expire();
  wire.connected=true;right.api.reconnect();flush();
  for(const g of [left,right]){
    assert.match(g.text,/구름 × 새벽/);
    g.api.partnerClosed(5);g.api.reconnect();
    assert.match(g.text,/기록을 남겼어요/);
    assert.equal(g.store.size,1);
  }
  assert.equal(packets.length,0);
});

test('a dropped final confirmation recovers even if one browser saved before the disconnect',()=>{
  const {players:[left,right],start,packets,flush,deliver}=online();
  start();
  left.enter('녹차');left.click('기록 등록');flush();
  right.enter('모찌');right.click('기록 등록');
  deliver(packets.shift());
  const lost=packets.shift();
  flush();
  assert.equal(left.store.size,0);
  assert.equal(right.store.size,1);
  left.api.reconnect();flush();
  assert.match(left.text,/녹차 × 모찌/);
  assert.equal(deliver(lost),false);
});
