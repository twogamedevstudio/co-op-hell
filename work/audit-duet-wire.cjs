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
            s.deliver([...bytes,...duplicate]);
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
for(const name of ['duet-relay','duet-wire']){
  const file=path.join(__dirname,'hellsite/src',name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
}
const wire=window.HellDuetWire;
function endpoint(host,code,ticket=''){
  const log={open:false,code,ticket,joins:0,lost:0,packets:[],error:''};
  log.room=wire.open({host,code,ticket,
    ready:()=>log.open=true,connected:key=>{log.joins++;log.ticket=key;},
    received:m=>log.packets.push(JSON.stringify(m)),error:r=>log.error=r,lost:()=>log.lost++});
  return log;
}
async function oldTimeline(){
  const code=wire.newCode(false),host=endpoint(true,code);
  const guest=new Peer('previous-story');
  try{
    await until(()=>host.open,'new story host');
    const channel=guest.connect('coophell-room-'+code,{label:'coophell-play',serialization:'raw'});
    const response=new Promise(resolve=>channel.once('data',message=>resolve(JSON.parse(message))));
    channel.once('open',()=>channel.send(JSON.stringify(['hello',5,''])));
    const [reply,reason]=await response;
    assert.equal(reply,'no','a guest with the shorter illustrated intro cannot share the new story clock');
    assert.equal(reason,'version');
    assert.equal(host.joins,0);
  }finally{guest.destroy();host.room.close();}
}
async function session(relay){
  const code=wire.newCode(relay);
  assert.equal(wire.relay(code),relay);
  const all=[],spawn=(...args)=>{const c=endpoint(...args);all.push(c);return c;};
  try{
    const a=spawn(true,code);
    await until(()=>a.open,'host');
    const taken=spawn(true,code);
    await until(()=>taken.error==='taken','duplicate code');
    const b=spawn(false,code);
    await until(()=>a.joins&&b.joins,'join');
    assert.equal(a.ticket,b.ticket);
    assert.match(a.ticket,/^[a-f0-9]{32}$/);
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
    assert.notEqual(next.ticket,b.ticket);
    assert.equal(a.error,'');assert.equal(a.lost,1);
    assert(!traffic.some(t=>t.includes('ghostDrum')||t.includes(b.ticket)));
  }finally{
    for(const p of all)p.room.close();
    await until(()=>!nodes.size&&!sockets.size&&!negotiations.size,'socket cleanup');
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
async function mobile(){
  const events=new EventEmitter(),ids=new Map(),shares=[];
  let time=0,beat,clipboard='방 코드: 1234 5678';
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
  const sandbox={window:win,document,crypto:webcrypto,performance:{now:()=>time},
    location:{protocol:'https:',hostname:'example.org',origin:'https://example.org',pathname:'/game'},
    navigator:{clipboard:{readText:async()=>clipboard},share:async payload=>shares.push(payload)},
    setInterval(fn){beat=fn;return fn;},clearInterval(){},setTimeout,clearTimeout};
  for(const name of ['duet-sync','duet'])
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
  get('makeRoom').onclick();
  await until(()=>ui.info.screen==='waiting','mobile host');
  const code=get('roomDigits').textContent.replace(' ','');
  const node=nodes.get('coophell-room-'+code);
  let guest;
  try{
    await get('shareCode').onclick();
    assert.equal(shares[0].url,'https://example.org/game#join='+code);
    assert(shares[0].text.includes(code));
    assert.equal(ui.info.screen,'waiting');
    guest=endpoint(false,code);
    await until(()=>guest.joins,'shared room join');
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
  }finally{guest?.room.close();events.emit('pagehide',{persisted:false});}
}
async function main(){
  for(const bad of [null,0,'','00001234','100000000','nine','1111 2222','10010010 ']){
    assert(!wire.valid(bad));assert.throws(()=>wire.open({code:bad}),/room code/);
  }
  for(let i=0;i<240;i++){
    const c=wire.newCode(!!(i%2));
    assert(wire.valid(c));assert.equal(wire.relay(c),!!(i%2));
  }
  const absent=endpoint(false,wire.newCode());
  await until(()=>absent.error==='missing','missing room');
  await oldTimeline();
  await session(false);
  await session(true);
  assert.equal(topics.size,1);
  await mobile();
  await relaySleep();
  console.log('PASS mobile invite, background preservation, direct wake and relay ping grace');
  console.log('PASS both transports: occupied room, repeated open, third seat, resume, expired ticket, replacement and cleanup');
  console.log('PASS relay: encrypted Web Crypto packets, exact topic, QoS duplicate filtering, split/coalesced frames');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
