// Optional demo path for networks where ICE cannot find a path. One exact,
// short-lived MQTT 3.1.1 topic per code. No retained data, topic discovery,
// wildcard subscriptions, chat, account information or browser storage.
(() => {
  'use strict';
  const url='wss://broker.emqx.io:8084/mqtt',enc=new TextEncoder(),dec=new TextDecoder();
  const maxCipher=12600,maxPlain=maxCipher/4*3-12-16,backlog=64,probeGrace=6500;
  const bytes=value=>enc.encode(value),b64=a=>btoa(String.fromCharCode(...a));
  const from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const join=(...chunks)=>{
    const a=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));
    let at=0;for(const c of chunks){a.set(c,at);at+=c.length;}
    return a;
  };
  const short=n=>[n>>8,n&255];
  const field=value=>{const a=bytes(value);return join(short(a.length),a);};

  // Binary MQTT framing over a single TLS WebSocket. Respect partial and
  // coalesced frames. Both directions use QoS 1, with replay filtering below.
  function broker(client,topic,ready,receive,fail){
    const ws=new WebSocket(url,'mqtt');
    ws.binaryType='arraybuffer';
    let closed=false,connected=false,subscribed=false,id=1,tail=new Uint8Array(),last=Date.now();
    const pending=new Set();
    let grace;
    function ping(probe){
      if(closed)return;
      if(ws.readyState!==1)return fail('network');
      if(!connected)return;
      if(!send(192,[]))return fail('network');
      if(probe){
        clearTimeout(grace);
        grace=setTimeout(()=>fail('network'),probeGrace);
      }
    }
    const pulse=setInterval(()=>ping(Date.now()-last>35000),14000);
    function send(type,data){
      if(closed||ws.readyState!==1||data.length>16000||ws.bufferedAmount>65536)return false;
      const n=data.length;
      ws.send(join(n<128?[type,n]:[type,(n&127)|128,n>>7],data));
      return true;
    }
    function close(){
      if(closed)return;
      clearInterval(pulse);clearTimeout(grace);
      if(connected)send(224,[]);
      closed=true;ws.close();
    }
    const name=field(topic);
    ws.onopen=()=>send(16,join(field('MQTT'),[4,2,0,40],field(client)));
    ws.onclose=ws.onerror=()=>{if(!closed)fail('network');};
    function handle(type,d){
      last=Date.now();clearTimeout(grace);
      if(type===32){
        if(connected||d.length!==2||d[1])return fail('network');
        connected=true;send(130,join([0,1],name,[1]));
      }else if(type===144){
        if(subscribed||d.length!==3||d[0]||d[1]!==1||d[2]!==1)return fail('network');
        subscribed=true;ready();
      }else if(type===64&&d.length===2){
        pending.delete((d[0]<<8)+d[1]);
      }else if(type>>4===3&&subscribed){
        const len=((d[0]<<8)+d[1])+2,qos=(type>>1)&3;
        if(qos===1&&d.length>=len+2)send(64,d.subarray(len,len+2));
        if(qos>1||type&1||len!==name.length||!name.every((v,i)=>d[i]===v))return;
        const start=len+2*qos;
        if(d.length>start&&d.length-start<13500)receive(dec.decode(d.subarray(start)));
      }
    }
    ws.onmessage=({data})=>{
      if(closed||!(data instanceof ArrayBuffer))return;
      if(tail.length+data.byteLength>131072)return fail('network');
      const buf=join(tail,new Uint8Array(data));
      let at=0;
      while(at+1<buf.length){
        const flags=buf[at],more=buf[at+1]&128;
        if(more&&at+2>=buf.length)break;
        const n=(buf[at+1]&127)+(more?buf[at+2]*128:0);
        if(n>16383)return fail('network');
        const start=at+(more?3:2);
        if(start+n>buf.length)break;
        handle(flags,buf.subarray(start,start+n));at=start+n;
      }
      tail=buf.slice(at);
    };
    return {close,wake:()=>ping(true),publish(text){
      if(!subscribed||closed)return false;
      if(pending.size>=72)return false;
      id=id%65535+1;
      pending.add(id);
      return send(50,join(name,short(id),bytes(text)));
    }};
  }

  const ec={name:'ECDH',namedCurve:'P-256'};
  async function credentials(code){
    const secret=await crypto.subtle.importKey('raw',bytes(code),'PBKDF2',false,['deriveBits']);
    const raw=await crypto.subtle.deriveBits({name:'PBKDF2',iterations:210000,
      hash:'SHA-256',salt:bytes('coop-hell-demo-v1')},secret,512);
    const topic='coop-hell/demo/'+Array.from(new Uint8Array(raw,0,18),b=>b.toString(16).padStart(2,'0')).join('');
    const greeting=await crypto.subtle.importKey('raw',raw.slice(32),'AES-GCM',false,['encrypt','decrypt']);
    const pair=await crypto.subtle.generateKey(ec,false,['deriveKey']);
    const pub=b64(new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)));
    async function channelKey(key){
      const remote=await crypto.subtle.importKey('raw',from64(key),ec,false,[]);
      return crypto.subtle.deriveKey({name:'ECDH',public:remote},pair.privateKey,
        {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    }
    return {topic,greeting,pub,channelKey};
  }

  function start({code,host,waiting,listen,fail,token}){
    if(!globalThis.crypto?.subtle||!window.WebSocket)throw new Error('HTTPS required');
    let closed=false,hub,keys,timer,intro,wsReady=false,events=0,last=performance.now();
    let incoming=Promise.resolve(),outgoing=Promise.resolve(),busy=0,queued=0;
    const me=token(10),peers=new Map();
    const idPattern=/^[0-9a-f]{20}$/;
    function transmit(kind,to,key,payload,previous){
      if(!wsReady||closed||queued>backlog)return false;
      const meta=[me,to,kind];
      let data=bytes(JSON.stringify(previous===undefined?payload:[...payload,previous]));
      if(data.length>maxPlain&&previous!==undefined)data=bytes(JSON.stringify(payload));
      if(data.length>maxPlain)return false;
      queued++;
      outgoing=outgoing.then(async()=>{
        const iv=crypto.getRandomValues(new Uint8Array(12));
        const block=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(JSON.stringify(meta))},key,data);
        const sent=hub.publish(JSON.stringify([...meta,b64(join(iv,new Uint8Array(block)))]));
        if(!sent&&!closed)fail('network');
      }).catch(()=>{if(!closed)fail('network');}).finally(()=>queued--);
      return true;
    }
    const greet=(kind,to='')=>transmit(kind,to,keys.greeting,[keys.pub]);
    async function admit(id,publicKey){
      const existing=peers.get(id);
      if(existing){
        if(host&&existing.publicKey===publicKey)greet('seat',id);
        return;
      }
      if(peers.size>=(host?5:1)||typeof publicKey!=='string'||publicKey.length!==88)return;
      const key=await keys.channelKey(publicKey);
      if(closed)return;
      let done=false,onData,onEnd,outNumber=0,inNumber=0;
      const sent=new Map(),pending=new Map();
      let requested=0,answered=0,deadline;
      // Carry the previous input so a single gap costs no extra round trip.
      function send(text){
        if(done||!transmit('play',id,key,[outNumber+1,text],sent.get(outNumber)))return false;
        sent.set(++outNumber,text);
        sent.delete(outNumber-backlog);
        return true;
      }
      function close(silent=false){
        if(done)return;
        if(!silent)send(null);
        done=true;clearTimeout(deadline);
        sent.clear();pending.clear();peers.delete(id);onEnd?.();
      }
      const link={
        key,publicKey,close,send,listen(data,end){onData=data;onEnd=end;},
        receive(packet){
          if(done)return;
          const [n,text,previous]=packet;
          // A large pair may not fit. Only the authenticated peer can ask
          // for a cached sequence, once; older clients ignore non-integer IDs.
          if(n==='resend'){
            if(packet.length===2&&sent.has(text)&&text>answered){
              answered=text;
              transmit('play',id,key,[text,sent.get(text)]);
            }
            return;
          }
          if(!Number.isSafeInteger(n)||n<=inNumber||pending.has(n))return;
          if(n-inNumber>backlog||packet.length>3||text!==null&&typeof text!=='string'||
            previous!==undefined&&typeof previous!=='string')return close(true);
          if(previous!==undefined&&n>inNumber+1&&!pending.has(n-1))pending.set(n-1,previous);
          pending.set(n,text);
          while(!done&&pending.has(inNumber+1)){
            const next=pending.get(++inNumber);
            pending.delete(inNumber);
            if(next===null)return close(true);
            onData?.(next);
          }
          if(done)return;
          if(text===null)return close(true);
          if(!pending.size){clearTimeout(deadline);deadline=undefined;return;}
          if(requested===inNumber+1)return;
          requested=inNumber+1;
          transmit('play',id,key,['resend',requested]);
          deadline??=setTimeout(()=>close(true),probeGrace);
        }
      };
      peers.set(id,link);
      if(host)greet('seat',id);
      else clearInterval(intro);
      listen(link);
    }
    async function receive([from,to,kind,cipher]){
      if(closed||typeof from!=='string'||!idPattern.test(from)||from===me||
        (to!==me&&to!=='')||typeof cipher!=='string'||cipher.length>maxCipher)return;
      const link=peers.get(from);
      const key=kind==='play'?link?.key:keys.greeting;
      if(!key)return;
      const d=from64(cipher);
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:d.subarray(0,12),
        additionalData:bytes(JSON.stringify([from,to,kind]))},key,d.subarray(12));
      if(closed)return;
      const list=JSON.parse(dec.decode(plain));
      if(!Array.isArray(list))return;
      if(kind==='play'&&to===me)link.receive(list);
      else if(host&&kind==='probe')greet('taken',from);
      else if(host&&kind==='taken'&&to===me)fail('taken');
      else if(host&&kind==='knock'||!host&&kind==='seat'&&to===me)await admit(from,list[0]);
    }
    function input(raw){
      if(closed||busy>72)return;
      const now=performance.now();
      if(now-last>1000){events=0;last=now;}
      if(++events>180)return;
      let packet;
      try{packet=JSON.parse(raw);}catch{return;}
      if(!Array.isArray(packet)||packet.length!==4||packet[0]===me)return;
      busy++;
      incoming=incoming.then(()=>receive(packet)).catch(()=>{}).finally(()=>busy--);
    }
    function begin(){
      wsReady=true;
      if(host){
        greet('probe');
        timer=setTimeout(()=>{if(!closed)waiting();},780);
      }else{
        greet('knock');intro=setInterval(()=>greet('knock'),1600);
      }
    }
    credentials(code).then(data=>{
      if(closed)return;
      keys=data;
      hub=broker('ch'+me,keys.topic,begin,input,fail);
    }).catch(()=>{if(!closed)fail('unavailable');});
    return {wake(){if(!closed)hub?.wake();},close(){
      if(closed)return;
      clearTimeout(timer);clearInterval(intro);
      for(const peer of peers.values())peer.close();
      closed=true;
      outgoing.finally(()=>hub?.close());
    }};
  }
  window.HellDuetRelay=Object.freeze({start});
})();
