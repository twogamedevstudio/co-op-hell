'use strict';
// Ordinary in-memory loopback peers. No third party receives traffic during CI.
// Relay fixtures use the actual Web Crypto / MQTT framing used by the HTML.
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {webcrypto}=require('node:crypto');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(ok,label){
  const limit=Date.now()+7000;
  while(!ok()){
    if(Date.now()>limit)throw Error('waiting for '+label);
    await pause(8);
  }
}
const nodes=new Map(),sockets=new Set(),negotiations=new Set(),topics=new Set(),traffic=[];
let sequence=0;
class Channel extends EventEmitter{
  constructor(config){super();Object.assign(this,config);this.open=false;this.dataChannel={bufferedAmount:0};}
  send(value){
    assert(this.open);
    const other=this.other;
    queueMicrotask(()=>{if(other.open)other.emit('data',value);});
  }
  close(){
    if(this.ended)return;
    this.ended=true;this.open=false;this.emit('close');
    queueMicrotask(()=>this.other.close());
  }
}
class Peer extends EventEmitter{
  constructor(id){
    super();this.id=id;
    if(nodes.has(id)){queueMicrotask(()=>this.emit('error',{type:'unavailable-id'}));return;}
    nodes.set(id,this);queueMicrotask(()=>this.emit('open'));
  }
  connect(id,opts){
    const a=new Channel(opts),b=new Channel(opts);
    const peer=nodes.get(id);
    a.other=b;b.other=a;
    queueMicrotask(()=>{
      if(!peer)return this.emit('error',{type:'peer-unavailable'});
      peer.emit('connection',b);peer.emit('connection',b);
      a.open=b.open=true;
      b.emit('open');a.emit('open');
      // Browsers can interleave another ready notification with the hello.
      b.emit('open');a.emit('open');
    });
    return a;
  }
  destroy(){if(nodes.get(this.id)===this)nodes.delete(this.id);}
}
class BrokerSocket{
  constructor(url,protocol){
    assert.equal(url,'wss://broker.emqx.io:8084/mqtt');assert.equal(protocol,'mqtt');
    this.bufferedAmount=0;this.readyState=0;
    sockets.add(this);
    queueMicrotask(()=>{if(this.readyState===0){this.readyState=1;this.onopen();}});
  }
  deliver(bytes){
    if(this.readyState!==1)return;
    const data=new Uint8Array(bytes);
    // Alternate fragmentation at the length byte and coalescing of two messages.
    const size=(sequence++%3)+1;
    this.onmessage({data:data.slice(0,size).buffer});
    if(data.length>size)this.onmessage({data:data.slice(size).buffer});
  }
  send(bytes){
    const head=bytes[0],data=Buffer.from(bytes.subarray(bytes[1]&128?3:2));
    assert.equal(data.length,(bytes[1]&127)+(bytes[1]&128?bytes[2]*128:0));
    if(head===16){
      assert.equal(data[7],2,'clean session, no credentials');
      queueMicrotask(()=>this.deliver([32,2,0,0]));
    }else if(head===130){
      const n=data.readUInt16BE(2);
      this.topic=data.toString('utf8',4,4+n);
      assert.match(this.topic,/^coop-hell\/demo\/[a-f0-9]{36}$/);
      topics.add(this.topic);
      assert.equal(data.at(-1),1);
      queueMicrotask(()=>this.deliver([144,3,0,1,1]));
    }else if(head===50){
      const n=data.readUInt16BE();
      assert.equal(data.toString('utf8',2,2+n),this.topic);
      const json=data.toString('utf8',4+n),meta=JSON.parse(json);
      assert.equal(meta.length,4);
      assert.match(meta[2],/^(probe|seat|taken|play|knock)$/);
      traffic.push(json);
      const ack=[64,2,data[2+n],data[3+n]];
      queueMicrotask(()=>{
        this.deliver(ack);
        for(const s of sockets)if(s.topic===this.topic){
          if(meta[2]==='play'){
            // A QoS 1 retransmission must not double a tap.
            const duplicate=bytes.slice();duplicate[0]|=8;
            const deliver=()=>s.deliver([...bytes,...duplicate]);
            if(s!==this&&s.intercept)s.intercept(deliver,bytes);
            else deliver();
          }else s.deliver(bytes);
        }
      });
    }else if(head===192){
      this.pings=(this.pings||0)+1;
      if(!this.holdPing)queueMicrotask(()=>this.deliver([208,0]));
    }
    else if(head===64)assert.equal(data.length,2);
    else assert.equal(head,224);
  }
  close(){sockets.delete(this);this.readyState=3;this.onclose?.();}
}
const window={RTCPeerConnection:class{},HellPeerFactory:()=>Peer,WebSocket:BrokerSocket};
const context=vm.createContext({window,WebSocket:BrokerSocket,crypto:webcrypto,
  performance,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer,atob,btoa,
  setInterval,clearInterval,queueMicrotask,
  setTimeout(fn,ms){
    if(ms===7800){const timer={fn};negotiations.add(timer);return timer;}
    return setTimeout(fn,ms===350?10:ms===780?55:ms);
  },
  clearTimeout(t){if(!negotiations.delete(t))clearTimeout(t);}
});
function loadWire(sandbox){
  for(const name of ['duet-relay','duet-wire']){
    const file=path.join(__dirname,'hellsite/src',name+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
  }
  return sandbox.window.HellDuetWire;
}
const wire=loadWire(context);
const phone=loadWire(vm.createContext({...context,window:{...window,RTCPeerConnection:undefined}}));
function device(PeerType){
  const timers=new Map();
  const client=loadWire(vm.createContext({...context,window:{...window,HellPeerFactory:()=>PeerType},
    setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);}}));
  return {client,advance(ms){
    for(const [fn,due] of [...timers])if(timers.has(fn)){
      if(due<=ms){timers.delete(fn);fn();}else timers.set(fn,due-ms);
    }
  }};
}
function endpoint(host,code,ticket='',client=wire,resumeRelay=false){
  const log={open:0,code,ticket,joins:0,lost:0,packets:[],error:''};
  log.room=client.open({host,code,ticket,resumeRelay,
    ready:()=>log.open++,connected:key=>{log.joins++;log.ticket=key;},
    received:m=>log.packets.push(JSON.stringify(m)),error:r=>log.error=r,lost:()=>log.lost++});
  return log;
}
const cleanup=()=>until(()=>!nodes.size&&!sockets.size&&!negotiations.size,'room cleanup');
async function phoneJoin(){
  const code=wire.newCode(),host=endpoint(true,code);
  let guest,third,again;
  try{
    await until(()=>host.open,'desktop invitation');
    guest=endpoint(false,code,'',phone);
    await until(()=>guest.error||host.error||guest.joins&&host.joins,'phone joining the original invitation');
    assert.equal(guest.error,'','a guest without WebRTC must join a normal desktop room');
    assert.equal(host.error,'');
    assert(host.room.relay&&guest.room.relay);
    assert(guest.ticket&&guest.ticket===host.ticket);
    assert(guest.room.send(['seated',0,true]));
    await until(()=>host.packets.length,'phone input');
    assert.deepEqual(host.packets,['["seated",0,true]']);
    assert(!traffic.some(t=>t.includes('seated')||t.includes(guest.ticket)));
    third=endpoint(false,code);
    await until(()=>third.error||third.joins,'direct attempt at relay seat');
    assert.equal(third.error,'full');
    assert(host.room.connected&&guest.room.connected);
    guest.room.disconnect();
    await until(()=>guest.lost&&host.lost,'relay drop');
    guest.room.close();
    again=endpoint(false,code,guest.ticket,wire,true);
    await until(()=>again.joins||again.error,'automatic relay re-entry');
    assert(again.room.connected&&again.room.relay&&host.room.relay);
    assert(again.ticket===host.ticket&&again.ticket===guest.ticket);
    assert.equal(host.open,1);
  }finally{
    for(const p of [third,guest,again,host])p?.room.close();
    await cleanup();
  }
}
async function hostSignalLoss(){
  const code=wire.newCode(),host=endpoint(true,code);
  let guest;
  try{
    await until(()=>host.open,'normal invitation');
    const node=nodes.get('coophell-room-'+code);
    node.emit('close');
    guest=endpoint(false,code);
    await until(()=>guest.error||host.error||guest.joins&&host.joins,'same invitation after signalling closed');
    node.emit('open');node.emit('error',{type:'unavailable-id'});
    assert.equal(host.open,1);
    assert.equal(host.error,'');assert.equal(guest.error,'');
    assert(host.room.relay&&guest.room.relay);
  }finally{
    guest?.room.close();host.room.close();await cleanup();
  }
}
async function reservedRegistration(){
  const code=wire.newCode(),ticket=wire.token(),{client,advance}=device(Peer);
  const previous=new Peer('coophell-room-'+code),host=endpoint(true,code,ticket,client);
  let stranger,partner;
  try{
    await Promise.resolve();
    assert.equal(host.error,'','a previous PeerJS registration must not destroy the reserved room');
    stranger=endpoint(false,code,'',phone);
    await until(()=>stranger.error||stranger.joins,'relay available while the direct ID is held');
    assert.equal(stranger.error,'full');
    assert.equal(host.joins,0);
    previous.destroy();
    advance(800);
    partner=endpoint(false,code,ticket);
    await until(()=>partner.error||partner.joins,'reclaimed direct registration');
    assert(host.room.connected&&partner.room.connected&&!host.room.relay&&!partner.room.relay);
    assert(host.ticket===ticket&&partner.ticket===ticket);
    assert.equal(host.open,1);
  }finally{
    previous.destroy();stranger?.room.close();partner?.room.close();host.room.close();await cleanup();
  }
}
async function lostStandby(reserved){
  const {client,advance}=device(Peer),code=wire.newCode(),before=traffic.length;
  const host=endpoint(true,code,'',client);
  let direct,guest;
  try{
    await until(()=>host.open&&traffic.length>before,'normal host listening on both routes');
    advance(780);
    if(reserved){
      direct=endpoint(false,code);
      await until(()=>direct.joins,'original direct seat');
      direct.room.disconnect();
      await until(()=>host.lost,'reserved direct seat');
      direct.room.close();
    }
    const [standby]=sockets,registered=traffic.length;
    standby.close();
    advance(800);
    await until(()=>traffic.length>registered,'restored relay listener without waking the host');
    guest=endpoint(false,code,direct?.ticket,phone);
    await until(()=>guest.error||guest.joins,'same invitation after idle relay loss');
    assert(guest.room.connected&&host.room.connected&&host.room.relay);
    assert(host.ticket===guest.ticket&&(!reserved||direct.ticket===guest.ticket));
    assert.equal(host.open,1);
    assert.equal(host.lost,reserved?1:0);
  }finally{
    direct?.room.close();guest?.room.close();host.room.close();await cleanup();
  }
}
async function stalled(stage){
  let delayed;
  const {client,advance}=device(class extends Peer{
    connect(id,opts){
      const channel=super.connect(id,opts);
      const sender=stage==='ready'?channel:channel.other;
      if(stage==='ice'){
        const emit=channel.emit.bind(channel);
        channel.emit=(name,...args)=>{
          if(name==='open')delayed=()=>emit(name);
          else emit(name,...args);
        };
      }else{
        const send=sender.send.bind(sender);
        sender.send=value=>{
          if(JSON.parse(value)[0]===stage)delayed=()=>sender.other.emit('data',value);
          else send(value);
        };
        if(stage==='ok')channel.close=()=>{};
      }
      return channel;
    }
  });
  const code=wire.newCode(),host=endpoint(true,code);
  let guest;
  try{
    await until(()=>host.open,'desktop room');
    guest=endpoint(false,code,'',client);
    await until(()=>delayed,'one-sided stall at '+stage);
    const ticket=host.ticket;
    advance(7800);
    await until(()=>guest.error||guest.joins,'encrypted recovery from '+stage);
    delayed();
    assert.equal(guest.error,'');
    assert.equal(guest.joins,1);
    assert.equal(host.joins,stage==='joined'?2:1);
    assert(host.room.relay&&guest.room.relay);
    assert(host.ticket===guest.ticket&&(!ticket||ticket===host.ticket));
    assert(guest.room.send(['seated',0,true]));
    await until(()=>host.packets.length,'one surviving seat');
    assert.deepEqual(host.packets,['["seated",0,true]']);
  }finally{
    guest?.room.close();host.room.close();await cleanup();
  }
}
async function missing(){
  const {client,advance}=device(Peer),before=traffic.length;
  const absent=endpoint(false,wire.newCode(),'',client);
  try{
    await until(()=>traffic.length>before||absent.error,'look for a relay-only host');
    advance(19000);
    assert.equal(absent.error,'missing');
  }finally{
    absent.room.close();await cleanup();
  }
}
async function oldTimeline(){
  const code=wire.newCode(false),host=endpoint(true,code);
  const guest=new Peer('previous-story');
  try{
    await until(()=>host.open,'new story host');
    for(const previous of [5,6]){
      const channel=guest.connect('coophell-room-'+code,{label:'coophell-play',serialization:'raw'});
      const response=new Promise(resolve=>channel.once('data',message=>resolve(JSON.parse(message))));
      channel.once('open',()=>channel.send(JSON.stringify(['hello',previous,''])));
      const [reply,reason]=await response;
      assert.equal(reply,'no',`v${previous} cannot share the new story draw and timers`);
      assert.equal(reason,'version');
      assert.equal(host.joins,0);
    }
  }finally{guest.destroy();host.room.close();await cleanup();}
}
async function session(relay){
  const code=wire.newCode(relay),before=traffic.length,rooms=topics.size;
  assert.equal(wire.relay(code),relay);
  const all=[],spawn=(...args)=>{const c=endpoint(...args);all.push(c);return c;};
  try{
    const a=spawn(true,code);
    await until(()=>a.open,'host');
    const taken=spawn(true,code);
    await until(()=>taken.error==='taken','duplicate code');
    const b=spawn(false,code);
    await until(()=>a.joins&&b.joins,'join');
    assert.equal(a.room.relay,relay);assert.equal(b.room.relay,relay);
    if(!relay){
      for(const node of nodes.values())node.emit('error',{type:'network'});
      assert(a.room.connected&&b.room.connected,'a signalling interruption must not drop working data channels');
      await until(()=>sockets.size===1,'host standby');
      const [standby]=sockets;
      standby.onerror();
      assert(a.room.connected&&b.room.connected,'a standby failure must not drop direct play');
    }
    assert(a.ticket===b.ticket&&/^[a-f0-9]{32}$/.test(a.ticket));
    assert.equal(negotiations.size,0,'seated player still has an admission timeout');
    const packet=['f',2,3,5,[0,2,514],60,7];
    assert(b.room.send(packet));assert(a.room.send(['load',2,'ghostDrum',42]));
    assert(!a.room.send(['x','z'.repeat(8500)]));
    await until(()=>a.packets.length&&b.packets.length,'play');
    assert.deepEqual(a.packets,[JSON.stringify(packet)]);
    assert.deepEqual(b.packets,[JSON.stringify(['load',2,'ghostDrum',42])]);
    const c=spawn(false,code);
    await until(()=>c.error==='full','third player refused');
    assert(a.room.connected&&b.room.connected);
    b.room.disconnect();
    await until(()=>a.lost===1&&b.lost===1,'drop');
    b.room.close();
    const wrong=spawn(false,code);
    await until(()=>wrong.error==='full','reserved slot');
    const again=spawn(false,code,b.ticket);
    await until(()=>a.joins===2&&again.joins,'rejoin');
    assert(a.room.send(['room',4]));
    await until(()=>again.packets.length===1,'ticket recovery');
    a.room.forget();
    await until(()=>again.lost===1,'clean leave');
    again.room.close();
    const expired=spawn(false,code,b.ticket);
    await until(()=>expired.error==='expired','expired ticket');
    const next=spawn(false,code);
    await until(()=>a.joins===3&&next.joins,'new partner');
    assert(next.ticket!==b.ticket);
    assert.equal(a.error,'');assert.equal(a.lost,1);
    assert(!traffic.some(t=>t.includes('ghostDrum')||t.includes(b.ticket)));
    if(relay)assert.equal(topics.size,rooms+1);
    else assert(!traffic.slice(before).some(t=>JSON.parse(t)[2]==='knock'),'no fallback on a healthy path or an explicit refusal');
  }finally{
    for(const p of all)p.room.close();
    await cleanup();
  }
}
async function relayGaps(){
  const code=wire.newCode(true),host=endpoint(true,code),{client,advance}=device(Peer);
  let guest;
  try{
    await until(()=>host.open,'relay loss fixture');
    guest=endpoint(false,code,'',client);
    await until(()=>guest.joins&&host.joins,'encrypted loss fixture joined');
    const [up,down]=sockets,expected=[];
    function send(packet){
      assert(host.room.send(packet));
      expected.push(JSON.stringify(packet));
    }
    async function delivered(label){
      await until(()=>guest.lost||guest.packets.length>=expected.length,label);
      assert.equal(guest.lost,0,label+' must not disconnect the seat');
      assert.deepEqual(guest.packets,expected,label+' must be ordered and exactly once');
    }

    let late;
    down.intercept=(deliver,bytes)=>{
      down.intercept=null;late=deliver;
      const corrupt=bytes.slice(),i=corrupt.length-8;
      corrupt[i]=corrupt[i]===65?66:65;
      down.deliver(corrupt);
    };
    const start=traffic.length;
    send(['f',1,36,30,[512,0,0,0,0,0],0,0]);
    send(['hold',1,42]);
    await delivered('a missing authenticated input before pause');
    assert.equal(traffic.length-start,2,'an isolated input loss must not add broker publishes');
    late();

    down.intercept=()=>{down.intercept=null;};
    const large=traffic.length;
    send(['a','X'.repeat(5500)]);send(['b','Y'.repeat(5500)]);
    await delivered('a skipped packet too large to share the next MQTT frame');
    assert(traffic.length-large<=4,'duplicate delivery must not amplify repair requests');

    const held=[];
    down.intercept=deliver=>{
      if(held.length<2){held.push(deliver);return;}
      down.intercept=null;
      deliver();held[1]();held[0]();
    };
    send(['play',1,42]);send(['f',1,42,36,[0,0,512],0,0]);send(['hold',1,45]);
    await delivered('reverse delivery with QoS duplicates');
    assert(guest.room.send(['locked',1,45]));
    await until(()=>host.packets.length,'opposite direction after reordering');
    send(['resume',1,45]);await delivered('late duplicates after the gap was filled');

    let count=0,requested=false;
    up.intercept=()=>{requested=true;};
    down.intercept=deliver=>{if(++count===3)deliver();};
    for(let i=0;i<3;i++)assert(host.room.send(['f',1,45+i,39,[i],0,0]));
    await until(()=>requested||guest.lost,'unrecoverable relay gap');
    assert.equal(guest.lost,0);
    assert.deepEqual(guest.packets,expected,'later input cannot cross an unresolved gap');
    advance(6500);
    assert.equal(guest.lost,1,'permanent loss must still enter reconnection');
    assert(!guest.room.connected);
  }finally{
    guest?.room.close();host.room.close();await cleanup();
  }
}
async function relaySleep(){
  let time=0,pulse;
  const timers=new Map();
  const sandbox={...context,window:{WebSocket:BrokerSocket},Date:{now:()=>time},
    setInterval(fn){pulse=fn;return fn;},clearInterval(){},
    setTimeout(fn,ms){timers.set(fn,time+ms);return fn;},clearTimeout(fn){timers.delete(fn);}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'hellsite/src/duet-relay.js'),'utf8'),sandbox);
  const errors=[];
  const relay=sandbox.window.HellDuetRelay.start({host:true,code:wire.newCode(true),token:wire.token,
    waiting(){},fail:r=>errors.push(r)});
  function advance(ms){
    time+=ms;
    for(const [fn,due] of timers)if(due<=time){timers.delete(fn);fn();}
  }
  try{
    const before=traffic.length;
    await until(()=>traffic.length>before,'relay probe');
    const [socket]=sockets;
    socket.holdPing=true;
    advance(40000);pulse();
    assert.deepEqual(errors,[],'sleep is not a dead socket');
    assert.equal(socket.pings,1);
    advance(6400);socket.deliver([208,0]);advance(200);
    assert.deepEqual(errors,[]);
    relay.wake();assert.equal(socket.pings,2);
    advance(6500);assert.deepEqual(errors,['network']);
  }finally{relay.close();await until(()=>!sockets.size,'sleep socket cleanup');}
}
async function mobile(noRTC=false,guestClient=wire){
  const events=new EventEmitter(),ids=new Map(),shares=[];
  let time=0,beat,signalHost,clipboard='방 코드: 1234 5678';
  class Element{
    children=[];dataset={};classList={contains:()=>false,toggle(){},remove(){}};
    insertAdjacentHTML(){}
    set id(value){ids.set(value,this);}
    append(...els){this.children.push(...els);}
    prepend(...els){this.children.unshift(...els);}
    replaceChildren(){this.children=[];}
    setAttribute(){} focus(){} setSelectionRange(){} querySelectorAll(){return [];}
    querySelector(){return new Element();}
  }
  const get=id=>{if(!ids.has(id))ids.set(id,new Element());return ids.get(id);};
  const addEventListener=events.on.bind(events);
  const document={hidden:false,body:new Element(),documentElement:new Element(),createElement:()=>new Element(),
    getElementById:get,querySelector:get,addEventListener};
  const win={...window,HellArt:{url:x=>x},HellBodyParts:{randomSeed:()=>42},HellApp:{},addEventListener};
  if(noRTC){delete win.RTCPeerConnection;win.HellDuetWire=phone;}
  else{
    class SlowSignal extends Peer{
      emit(event,...args){
        if(event==='open'&&!signalHost)signalHost=()=>super.emit(event,...args);
        else return super.emit(event,...args);
      }
    }
    win.HellDuetWire=loadWire(vm.createContext({...context,window:{...window,HellPeerFactory:()=>SlowSignal}}));
  }
  const sandbox={window:win,document,crypto:webcrypto,performance:{now:()=>time},
    location:{protocol:'https:',hostname:'example.org',origin:'https://example.org',pathname:'/game'},
    navigator:{clipboard:{readText:async()=>clipboard},share:async payload=>shares.push(payload)},
    setInterval(fn){beat=fn;return fn;},clearInterval(){},setTimeout,clearTimeout};
  for(const name of ['duo-records','duet-sync','duet'])
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'hellsite/src',name+'.js'),'utf8'),sandbox);
  get('duet').hidden=true;
  const ui=win.HellDuet.mount({activateAudio(){},sound(){},clearInput(){},svg:()=>'',
    launch(){},pause(){},reset(){},read:()=>0,apply(){}});
  get('onlineBtn').onclick();
  const field=get('roomCode');
  function paste(value){
    field.onpaste({clipboardData:{getData:()=>value},preventDefault(){}});
    return field.value;
  }
  assert.equal(paste('카카오톡 초대 · 방 코드: 1234-5678!'),'1234 5678');
  assert.equal(paste('12345678 https://example.org/game#join=87654321 같이 하자'),'8765 4321');
  await get('pasteCode').onclick();assert.equal(field.value,'1234 5678');
  assert(!nodes.size&&!sockets.size,'opening or pasting must not start networking');
  assert(!get('makeRoom').disabled);
  get('makeRoom').onclick();
  await until(()=>ui.info.screen==='waiting','mobile host');
  const code=get('roomDigits').textContent.replace(' ','');
  const node=nodes.get('coophell-room-'+code);
  const [standby]=sockets,waitingRelay=ui.info.relay;
  signalHost?.();
  let guest;
  try{
    await get('shareCode').onclick();
    assert(shares[0].url==='https://example.org/game#join='+code);
    assert(shares[0].text.includes(code));
    assert.equal(ui.info.screen,'waiting');
    guest=endpoint(false,code,'',guestClient);
    await until(()=>guest.joins,'shared room join');
    assert.equal(ui.info.relay,noRTC);assert.equal(guest.room.relay,noRTC);
    if(noRTC){
      assert(!code.startsWith('9'));
      assert.match(get('duetLink').textContent,/자동 중계/);
      return;
    }
    document.hidden=true;events.emit('visibilitychange');events.emit('pagehide',{persisted:true});
    time+=40000;beat();
    assert(ui.info.joined&&guest.room.connected);
    node.disconnected=true;node.reconnect=()=>{node.disconnected=false;};
    document.hidden=false;events.emit('visibilitychange');beat();
    assert(!node.disconnected&&ui.info.joined);
    await until(()=>guest.packets.includes('["present",true]')&&guest.packets.includes('["ping",40000,0]'),'wake probes');
    guest.room.send(['seated',0,true]);
    await Promise.resolve();
    get('duetBody').children.flatMap(el=>el.children).find(el=>el.dataset.mode==='story').onclick();
    guest.room.send(['loaded',1,0,true]);
    guest.room.send(['playing',1,0]);
    guest.room.send(['f',1,0,0,[0],0,0]);
    await Promise.resolve();
    ui.frame(1/60);
    assert.equal(ui.info.sync.played,1);
    time+=3801;beat();
    assert(ui.info.joined&&ui.info.paused,'silent partner auto-pauses the match');
    time+=5200;beat();
    assert.equal(ui.info.screen,'lost','auto-pause must not extend the foreground timeout beyond 9s');

    document.hidden=true;events.emit('visibilitychange');
    node.disconnected=true;
    document.hidden=false;events.emit('visibilitychange');
    assert.equal(nodes.get(node.id),node,'lost host must retain its room registration');
    assert(!node.disconnected,'lost host must wake the existing room');
    guest.room.close();
    const {client}=device(class extends EventEmitter{
      constructor(){super();queueMicrotask(()=>this.emit('error',{type:'network'}));}
      destroy(){}
    });
    const ticket=guest.ticket;
    guest=endpoint(false,code,ticket,client);
    await until(()=>guest.error||guest.packets.some(m=>JSON.parse(m)[0]==='load'),'resume after guest signalling failed');
    assert.equal(guest.error,'');
    assert(guest.ticket===ticket&&guest.room.relay&&ui.info.relay);
    assert(ui.info.paused&&ui.info.sync.played===1,'route change must retain the paused timeline');
    guest.room.send(['loaded',1,1,true]);
    await until(()=>guest.packets.includes('["hold",1,1]'),'resume checkpoint');
    guest.room.send(['locked',1,1]);
    await until(()=>get('resumePair').disabled===false,'resume enabled');
    get('resumePair').onclick();
    await until(()=>guest.packets.includes('["play",1,1]'),'host resume');
    guest.room.send(['playing',1,1]);
    await until(()=>!ui.info.paused,'playing on relay');
    for(let i=0;i<6;i++)ui.frame(1/60);
    let packet;
    await until(()=>packet=guest.packets.map(JSON.parse).find(m=>m[0]==='f'),'first relayed input batch');
    assert.deepEqual({waitingRelay,firstTick:packet[2],ticks:packet[4].length},
      {waitingRelay:false,firstTick:1,ticks:6},'standby is not the selected route until handover');

    const active=new Set(sockets);
    standby.close();guest.room.close();
    let replacement;
    await until(()=>replacement=[...sockets].find(s=>!active.has(s)),'replace a lost active relay');
    replacement.close();
    assert.equal(ui.info.screen,'reconnect','a failed replacement cannot be ignored just because signalling is still up');
    await until(()=>ui.info.screen==='lost','same ticket listening again');
    guest=endpoint(false,code,ticket,wire,true);
    await until(()=>guest.error||guest.packets.includes('["load",1,"story",42,1]'),'resume after broker outage');
    assert.equal(guest.error,'');
    assert(guest.ticket===ticket&&ui.info.relay&&ui.info.paused);
  }finally{guest?.room.close();events.emit('pagehide',{persisted:false});await cleanup();}
}
async function main(){
  await phoneJoin();
  for(const bad of [null,0,'','00001234','100000000','nine','1111 2222','10010010 ']){
    assert(!wire.valid(bad));assert.throws(()=>wire.open({code:bad}),/room code/);
  }
  for(let i=0;i<240;i++){
    const c=wire.newCode(!!(i%2));
    assert(wire.valid(c));assert.equal(wire.relay(c),!!(i%2));
  }
  await missing();
  await hostSignalLoss();
  await reservedRegistration();
  await lostStandby(false);
  await lostStandby(true);
  for(const stage of ['ice','ok','ready','joined'])await stalled(stage);
  await oldTimeline();
  await session(false);
  await session(true);
  await relayGaps();
  await mobile();
  await mobile(true);
  await mobile(true,phone);
  await relaySleep();
  console.log('PASS idle relay restoration before and after direct play, ticket-only recovery during PeerJS ID release');
  console.log('PASS normal invitation: missing WebRTC on either side, lost signalling, stalled ICE or handshake, late events and one shared seat');
  console.log('PASS mobile invite, background preservation, direct wake and relay ping grace');
  console.log('PASS both transports: occupied room, repeated open, third seat, resume, expired ticket, replacement and cleanup');
  console.log('PASS relay: encrypted Web Crypto packets, exact topic, QoS duplicate filtering, split/coalesced frames');
  console.log('PASS relay gaps: skipped inputs, large packets, reverse delivery, late duplicates and terminal loss');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
