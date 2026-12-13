(() => {
  'use strict';
  // Only a standard mapped controller with deliberate input claims a seat.
  // Browser device indices can contain holes and can change after a reconnect.
  const codes=[
    ['KeyA','KeyD','KeyW','KeyS','Space','KeyQ'],
    ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','Slash'],
  ];
  function sample(pad,last=0){
    const hit=i=>!!pad.buttons[i]?.pressed;
    const axis=(n,sign,k)=>sign*(pad.axes[n]||0)>((last&(1<<k)) ? .34 : .58);
    return Number(hit(14)||axis(0,-1,0)) |
      Number(hit(15)||axis(0,1,1))<<1 |
      Number(hit(12)||axis(1,-1,2))<<2 |
      Number(hit(13)||axis(1,1,3))<<3 |
      Number(hit(0))<<4 | Number(hit(2)||hit(4))<<5 |
      Number(hit(1))<<6 | Number(hit(9))<<7;
  }
  function create({change,display,disconnect}){
    const ports=[null,null];
    let epoch=0;
    const set=(i,on)=>{
      const port=ports[i];
      if(!port||port.shown===on)return;
      port.shown=on;display(i,on);
    };
    function poll(pads,active=true){
      const startEpoch=epoch;
      for(const [seat,port] of ports.entries()){
        if(!port)continue;
        const match=pads.find(p=>p&&p.index===port.index&&p.connected!==false&&p.mapping==='standard'&&p.id===port.id);
        if(match)continue;
        for(const [k,code] of codes[seat].entries())if(port.sent&(1<<k))change(seat,code,false,true);
        const used=port.shown;
        set(seat,false);ports[seat]=null;
        if(used)disconnect(seat);
      }
      for(const pad of pads){
        if(!pad||pad.connected===false||pad.mapping!=='standard')continue;
        let seat=ports.findIndex(port=>port&&port.index===pad.index);
        const joined=seat<0;
        if(joined){
          const current=sample(pad);
          if(!current||!active)continue;
          seat=current&32&&!ports[1]?1:ports.indexOf(null);
          if(seat<0)continue;
          ports[seat]={index:pad.index,id:pad.id,mask:0,sent:0,shown:false};
        }
        const port=ports[seat],before=port.mask,now=sample(pad,before),changed=before^now;
        port.mask=now;
        if(!changed)continue;
        if((changed&now)&&active&&epoch===startEpoch)set(seat,true);
        // Release first, then press. Never turn a held action into another tap
        // while switching from the title to a dialogue or another modal.
        const released=port.sent&~now;port.sent&=now;
        for(let i=0;i<6;i++)if(released&(1<<i))change(seat,codes[seat][i],false,!active);
        if(!active||epoch!==startEpoch)continue;
        const down=changed&now;
        if(down&192){
          change(seat,down&128?'Menu':'Back',true,false,joined);
          continue;
        }
        for(let i=0;i<6&&epoch===startEpoch;i++){
          if(!(down&(1<<i))||(joined&&i===5))continue;
          // The two axes of a diagonal can cross the dead zone on different polls.
          const firstDirection=i<4&&!(port.sent&15);
          port.sent|=1<<i;
          change(seat,codes[seat][i],true,false,joined,firstDirection);
        }
      }
    }
    const keyboard=code=>{
      const seat=code==='ShiftLeft'?0:code==='ShiftRight'||code==='NumpadEnter'?1:
        codes.findIndex(row=>row.includes(code));
      if(seat>=0)set(seat,false);
    };
    return {poll,keyboard,clear(){epoch++;},active:i=>!!ports[i]?.shown};
  }
  function connect(handlers){
    const game=create(handlers);
    // A site's iframe policy may disable the API. Keyboard and touch stay live.
    let available=typeof navigator.getGamepads==='function',listening=available;
    const wake=()=>{if(available)listening=true;};
    window.addEventListener('gamepadconnected',wake);
    window.addEventListener('gamepaddisconnected',wake);
    const scan=()=>{
      if(!listening)return;
      let inputs;
      try{ inputs=Array.from(navigator.getGamepads()); }
      catch{available=listening=false;return;}
      game.poll(inputs,!document.hidden&&document.hasFocus());
      listening=inputs.some(port=>port?.connected!==false&&port?.mapping==='standard');
    };
    return {...game,scan};
  }
  window.HellPads=Object.freeze({create,connect});
})();
