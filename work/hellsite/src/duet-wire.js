// Ephemeral two-seat transport. Starting the local game never calls open().
(() => {
  'use strict';

  const valid=code=>typeof code==='string'&&/^[1-9][0-9]{7}$/.test(code);
  const relay=code=>code.startsWith('9');
  const retryLimit=8,backoff=n=>Math.min(8000,800*(2**n));
  function token(bytes=16){
    const data=crypto.getRandomValues(new Uint8Array(bytes));
    return Array.from(data,n=>n.toString(16).padStart(2,'0')).join('');
  }
  function newCode(useRelay=false){
    const range=useRelay?10000000:80000000;
    let n;
    do{n=crypto.getRandomValues(new Uint32Array(1))[0];}while(n>=Math.floor(4294967296/range)*range);
    return String((useRelay?90000000:10000000)+n%range);
  }
  function parse(text){
    if(typeof text!=='string'||text.length>8192)return null;
    try{
      const value=JSON.parse(text);
      return Array.isArray(value)&&value.length<=128?value:null;
    }catch{return null;}
  }

  // A single shared handshake for direct and relay links. After the first
  // successful join, only the same in-memory ticket may reconnect to a match.
  function open({host,code,ticket='',resumeRelay=false,ready,route,connected,received,lost,error}){
    if(!valid(code))throw new TypeError('room code');
    const protocol=7,links=new Set(),paths=new Map(),retries=new Map();
    const forced=relay(code)||(!host&&!!ticket&&resumeRelay);
    const backup=!forced&&!!globalThis.crypto?.subtle&&!!window.WebSocket;
    const attempt=!host&&backup&&!ticket?token():'';
    const handshake=7800;
    let stopped=false,shown=false,seat=null,admitted=false,reserved=!!ticket,pending='',missing=false;
    const timeout=host?null:setTimeout(()=>fail(missing?'missing':'timeout'),forced?16000:19000);
    function drop(path){
      paths.delete(path.relay);clearTimeout(path.timer);
      path.transport?.close();
    }
    function close(){
      if(stopped)return;
      stopped=true;clearTimeout(timeout);
      for(const retry of retries.values())clearTimeout(retry.timer);
      for(const link of links)link.close();
      seat=null;admitted=false;links.clear();
      for(const path of paths.values())drop(path);
    }
    function fail(reason){
      if(stopped)return;
      close();error(reason);
    }
    function retry(viaRelay){
      const count=retries.get(viaRelay)?.count??0;
      if(count>=retryLimit)return false;
      const timer=setTimeout(()=>{
        if(stopped||paths.has(viaRelay)||(viaRelay?admitted:!reserved))return;
        start(viaRelay);
      },backoff(count));
      retries.set(viaRelay,{count:count+1,timer});
      return true;
    }
    function start(viaRelay){
      clearTimeout(retries.get(viaRelay)?.timer);
      const reclaim=host&&!viaRelay&&reserved;
      const path={relay:viaRelay,ready:false};
      paths.set(viaRelay,path);
      const active=()=>!stopped&&paths.get(viaRelay)===path;
      function failed(reason){
        if(!active())return;
        // A prior host socket may still own this ID during a ticketed redial.
        if(reason==='taken'&&reclaim&&reserved&&!path.ready){
          drop(path);
          if(!retry(false)&&!paths.size)return fail('network');
          route?.();return;
        }
        // Losing the active seat rearms its listener below. If that fails too,
        // a remaining PeerJS registration cannot recover a relay-only guest.
        const required=host?paths.size===1||viaRelay&&reserved&&resumeRelay&&!seat:admitted||viaRelay||!backup;
        if(reason==='taken'||required)return fail(reason);
        drop(path);
        if(!host){
          missing=reason==='missing';
          start(true);
        }else if(viaRelay&&!admitted&&!paths.has(true))retry(true);
        route?.();
      }
      function waiting(){
        if(!active()||!host)return;
        clearTimeout(path.timer);path.ready=true;
        if(!shown&&(!reserved||!resumeRelay||viaRelay)){shown=true;ready();}
        else route?.();
      }
      if(host)path.timer=setTimeout(()=>failed('timeout'),viaRelay?16000:19000);
      else if(!viaRelay&&backup)path.timer=setTimeout(()=>{if(!admitted)failed('timeout');},handshake);
      const begin=viaRelay?window.HellDuetRelay.start:direct;
      try{
        path.transport=begin({host,code,token,waiting,fail:failed,
          listen:link=>active()?listen(link,path,failed):link.close()});
      }catch{queueMicrotask(()=>failed('unavailable'));}
    }
    // Only the host listens on both paths. A guest unable to signal at all
    // has no way to ask a direct-only host to start listening elsewhere.
    function standby(){
      if(!stopped&&host&&backup&&!paths.has(true))start(true);
    }
    function listen(link,path,failed){
      if(links.has(link))return;
      if(stopped||links.size>=5){link.close();return;}
      link.relay=path.relay;
      links.add(link);
      // An RTC implementation may report "open" more than once during ICE
      // negotiation. No pending handshake timer may close a seated player.
      const timer=setTimeout(()=>{if(seat!==link||!admitted)link.close();},handshake);
      let count=0,at=performance.now(),done=false,closing;
      function reject(why){
        done=true;
        link.send(JSON.stringify(['no',why]));
        closing=setTimeout(()=>link.close(),350);
      }
      link.listen(raw=>{
        if(stopped||done)return;
        const now=performance.now();
        if(now-at>1000){count=0;at=now;}
        const msg=++count<=200&&parse(raw);
        if(!msg){
          if(seat===link&&admitted)return link.close();
          return host?reject('invalid'):fail('invalid');
        }
        const [type,v,key]=msg;
        if(seat===link&&admitted){
          if(type==='hello'||type==='ok'||type==='joined'||type==='ready')return;
          received(msg);return;
        }
        if(type==='no'&&!host){
          fail(['version','full','expired','invalid'].includes(v)?v:'closed');
          return;
        }
        if(host&&type==='hello'){
          if(v!==protocol)return reject('version');
          if(typeof key!=='string'||(key!==''&&!/^[a-f0-9]{32}$/.test(key)))return reject('expired');
          // A stalled first hello may have reached only one side. Until ready,
          // the same attempt can recover a lost ok; thereafter only the ticket.
          if(!reserved&&!seat&&ticket!==key){
            if(key)return reject('expired');
            ticket='';
          }
          if(ticket&&ticket!==key&&(reserved||key||!pending||pending!==msg[3]))return reject('full');
          if(seat&&seat!==link){
            const old=seat;seat=null;admitted=false;old.close();
          }
          seat=link;
          pending=typeof msg[3]==='string'&&/^[a-f0-9]{32}$/.test(msg[3])?msg[3]:'';
          ticket||=token();
          link.send(JSON.stringify(['ok',protocol,ticket]));
        }else if(!host&&type==='ok'){
          if(v!==protocol||typeof key!=='string'||!/^[a-f0-9]{32}$/.test(key))return fail('version');
          if(ticket&&ticket!==key)return fail('expired');
          ticket=key;seat=link;missing=false;
          link.send(JSON.stringify(['ready',protocol,ticket]));
        }else if(seat===link&&type===(host?'ready':'joined')&&key===ticket&&v===protocol){
          clearTimeout(timer);clearTimeout(timeout);clearTimeout(path.timer);
          // Reset the standby budget on a real admission, not a flapping socket.
          clearTimeout(retries.get(true)?.timer);retries.delete(true);
          admitted=reserved=true;resumeRelay=path.relay;pending='';
          if(host)link.send(JSON.stringify(['joined',protocol,ticket]));
          if(admitted)connected(ticket);
        }else if(host)reject('invalid');
        else fail('invalid');
      },()=>{
        done=true;clearTimeout(timer);clearTimeout(closing);links.delete(link);
        if(stopped)return;
        if(seat===link){
          const wasIn=admitted;
          seat=null;admitted=false;
          if(wasIn||(host&&reserved)){standby();lost();return;}
          if(host&&!pending)ticket='';
        }
        if(!host)failed('closed');
      });
      if(!host)link.send(JSON.stringify(attempt?['hello',protocol,ticket,attempt]:['hello',protocol,ticket]));
    }
    const api={
      close,send(packet){
        if(!admitted||stopped||!seat)return false;
        const text=JSON.stringify(packet);
        return text.length<=8192&&seat.send(text);
      },
      disconnect(){seat?.close();},
      wake(){
        for(const path of paths.values())if(path.ready||!host)path.transport?.wake();
        standby();
      },
      forget(){
        if(!host)return;
        const old=seat;
        seat=null;ticket=pending='';admitted=reserved=resumeRelay=false;
        old?.close();standby();
      },
      get connected(){return admitted;},
      get relay(){
        if(seat)return seat.relay;
        return forced||reserved&&resumeRelay||!paths.has(false)&&paths.has(true);
      }
    };
    start(forced);standby();
    return api;
  }

  function direct({host,code,waiting,listen,fail,token}){
    if(!window.RTCPeerConnection)throw new Error('WebRTC');
    let closed=false,retry=0,restart;
    const Peer=window.HellPeerFactory();
    const id='coophell-room-'+code;
    const node=new Peer(host?id:'coophell-guest-'+token(12),{secure:true,debug:0});
    const links=new Set(),known=new WeakSet();
    function accept(conn){
      if(known.has(conn))return;
      known.add(conn);
      if(closed||links.size>=6||conn.label!=='coophell-play'||conn.serialization!=='raw'){
        conn.close();return;
      }
      let ended=false,opened=false,onData,onEnd;
      const timer=setTimeout(close,13500);
      function close(){
        if(ended)return;
        ended=true;
        clearTimeout(timer);
        links.delete(link);
        try{conn.close();}catch{}
        if(!host&&!opened&&!closed)fail('network');
        else onEnd?.();
      }
      const link={
        close,listen(data,end){onData=data;onEnd=end;},
        send(text){
          if(ended||!conn.open)return false;
          try{
            if(conn.dataChannel?.bufferedAmount>98304){close();return false;}
            conn.send(text);return true;
          }catch{close();return false;}
        }
      };
      links.add(link);
      conn.on('error',close);
      conn.on('close',close);
      conn.on('open',()=>{
        if(ended||closed){conn.close();return;}
        if(opened)return;
        opened=true;
        clearTimeout(timer);
        listen(link);
      });
      conn.on('data',data=>onData?.(data));
    }
    node.on('call',call=>call.close());
    node.on('connection',conn=>{
      if(host)accept(conn);else conn.close();
    });
    let joined=false;
    node.on('open',()=>{
      if(closed)return;
      retry=0;
      if(joined)return;
      joined=true;
      if(host)waiting();
      else try{accept(node.connect(id,{label:'coophell-play',serialization:'raw',reliable:true}));}
      catch{fail('network');}
    });
    node.on('error',e=>{
      if(closed)return;
      if(e.type==='unavailable-id')fail('taken');
      else if(e.type==='peer-unavailable'){if(!host)fail('missing');}
      else if(e.type==='network'&&joined)return;
      else if(e.type!=='webrtc'||!host||!joined)fail('network');
    });
    function reconnect(){
      if(closed||!node.disconnected)return;
      try{node.reconnect();}catch{fail('network');}
    }
    node.on('disconnected',()=>{
      if(closed)return;
      clearTimeout(restart);
      if(!joined||retry>=retryLimit){fail('network');return;}
      restart=setTimeout(reconnect,backoff(retry++));
    });
    node.on('close',()=>{if(!closed)fail('network');});
    return {wake(){
      if(closed||!node.disconnected)return;
      clearTimeout(restart);retry=0;reconnect();
    },close(){
      if(closed)return;
      closed=true;clearTimeout(restart);
      for(const link of links)link.close();
      node.destroy();
    }};
  }
  window.HellDuetWire=Object.freeze({open,newCode,valid,relay,token});
})();
