// Ephemeral two-seat transport. Starting the local game never calls open().
(() => {
  'use strict';

  const valid=code=>typeof code==='string'&&/^[1-9][0-9]{7}$/.test(code);
  const relay=code=>code.startsWith('9');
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
  function open({host,code,ticket='',ready,connected,received,lost,error}){
    if(!valid(code))throw new TypeError('room code');
    const protocol=6,links=new Set();
    let stopped=false,transport,seat=null,admitted=false,reserved=!!ticket;
    const timeout=setTimeout(()=>fail('timeout'),relay(code)?16000:19000);
    function close(){
      if(stopped)return;
      stopped=true;clearTimeout(timeout);
      for(const link of links)link.close();
      seat=null;links.clear();transport?.close();
    }
    function fail(reason){
      if(stopped)return;
      close();error(reason);
    }
    function listen(link){
      if(links.has(link))return;
      if(stopped||links.size>=5){link.close();return;}
      links.add(link);
      // An RTC implementation may report "open" more than once during ICE
      // negotiation. No pending handshake timer may close a seated player.
      const timer=setTimeout(()=>{if(seat!==link||!admitted)link.close();},7800);
      let count=0,at=performance.now(),done=false;
      function reject(why){
        done=true;
        link.send(JSON.stringify(['no',why]));
        setTimeout(()=>link.close(),350);
      }
      link.listen(raw=>{
        if(stopped||done)return;
        const now=performance.now();
        if(now-at>1000){count=0;at=now;}
        if(++count>200)return link.close();
        const msg=parse(raw);
        if(!msg)return link.close();
        const [type,v,key]=msg;
        if(seat===link&&admitted){
          if(type==='hello'||type==='ok'||type==='joined'||type==='ready')return;
          received(msg);return;
        }
        if(type==='no'&&!host){
          fail(['version','full','expired'].includes(v)?v:'closed');
          return;
        }
        if(host&&type==='hello'){
          if(v!==protocol)return reject('version');
          if(typeof key!=='string'||(key!==''&&!/^[a-f0-9]{32}$/.test(key)))return reject('expired');
          if(ticket&&ticket!==key)return reject('full');
          if(!ticket&&key)return reject('expired');
          if(seat&&seat!==link){
            if(!key||key!==ticket)return reject('full');
            const old=seat;seat=null;admitted=false;old.close();
          }
          seat=link;
          ticket||=token();
          link.send(JSON.stringify(['ok',protocol,ticket]));
        }else if(!host&&type==='ok'){
          if(v!==protocol||typeof key!=='string'||!/^[a-f0-9]{32}$/.test(key))return fail('version');
          if(ticket&&ticket!==key)return fail('expired');
          ticket=key;seat=link;
          link.send(JSON.stringify(['ready',protocol,ticket]));
        }else if(seat===link&&type===(host?'ready':'joined')&&key===ticket&&v===protocol){
          clearTimeout(timer);clearTimeout(timeout);
          admitted=reserved=true;
          if(host)link.send(JSON.stringify(['joined',protocol,ticket]));
          connected(ticket);
        }else link.close();
      },()=>{
        clearTimeout(timer);links.delete(link);
        if(stopped)return;
        if(seat===link){
          const wasIn=admitted;
          seat=null;admitted=false;
          if(wasIn||(host&&reserved))lost();
          else if(host)ticket='';
          else fail('closed');
        }else if(!host)fail('closed');
      });
      if(!host)link.send(JSON.stringify(['hello',protocol,ticket]));
    }
    const api={
      close,send(packet){
        if(!admitted||stopped||!seat)return false;
        const text=JSON.stringify(packet);
        return text.length<=8192&&seat.send(text);
      },
      disconnect(){seat?.close();},
      wake(){if(!stopped)transport?.wake();},
      forget(){
        if(!host)return;
        const old=seat;
        seat=null;ticket='';admitted=reserved=false;
        old?.close();
      },
      get connected(){return admitted;},
      get relay(){return relay(code);}
    };
    const start=relay(code)?window.HellDuetRelay.start:direct;
    function waiting(){if(!stopped&&host){clearTimeout(timeout);ready();}}
    try{transport=start({code,host,waiting,listen,fail,token,parse});}
    catch{queueMicrotask(()=>fail('unavailable'));}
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
        onEnd?.();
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
      else accept(node.connect(id,{label:'coophell-play',serialization:'raw',reliable:true}));
    });
    node.on('error',e=>{
      if(closed)return;
      if(e.type==='unavailable-id')fail('taken');
      else if(e.type==='peer-unavailable'){if(!host)fail('missing');}
      else if(e.type==='network'&&joined)return;
      else if(e.type!=='webrtc')fail('network');
    });
    function reconnect(){
      if(closed||!node.disconnected)return;
      try{node.reconnect();}catch{fail('network');}
    }
    node.on('disconnected',()=>{
      if(closed)return;
      clearTimeout(restart);
      if(!joined||retry>=8){fail('network');return;}
      restart=setTimeout(reconnect,Math.min(8000,800*(2**retry++)));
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
