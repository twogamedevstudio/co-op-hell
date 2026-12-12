(() => {
  'use strict';
  // Speech is opt-in. Accept only installed Korean voices. The beat track is
  // always available, including on offline kiosks with no speech engine.
  const choices=[
    ['music','배경음',['끄기','작게','기본']],
    ['effects','효과음',['끄기','작게','기본']],
    ['voice','대사',['끄기','캐릭터음','읽어주기']],
  ];
  const data={music:2,effects:2,voice:1};
  const levels=[0,.42,1];
  const prefs='hell.sound.mix';
  try{
    const saved=JSON.parse(localStorage.getItem(prefs)??'{}');
    for(const [id] of choices)if([0,1,2].includes(saved?.[id]))data[id]=saved[id];
  }catch{}
  const diction={
    sword:{rate:1.10,pitch:.89},wand:{rate:1.12,pitch:1.16},
    witch:{rate:1.04,pitch:1.03},both:{rate:1.09,pitch:1.12},narrator:{rate:.91,pitch:.75},
  };
  let current=null;
  function stop(){
    const handle=current;
    if(!handle)return;
    current=null;clearTimeout(handle.timer);
    handle.utterance.onstart=handle.utterance.onerror=handle.utterance.onend=null;
    try{if(handle.synth.speaking||handle.synth.pending)handle.synth.cancel();}catch{}
    if(handle.started)window.HellMusic?.refresh();
  }
  // Prefer distinct installed voices when available. Always keep a device-only
  // fallback for installations that have a single Korean voice.
  const voiceOrder={sword:0,wand:1,witch:2,narrator:3,both:1};
  function korean(role='sword'){
    try{
      const list=window.speechSynthesis?.getVoices?.().filter(v=>v.localService===true&&/^ko(?:[-_]|$)/i.test(v.lang))??[];
      if(!list.length)return null;
      const local=list.filter(v=>/^ko[-_]kr$/i.test(v.lang)),bank=local.length?local:list;
      return bank[(voiceOrder[role]??0)%bank.length];
    }catch{return null;}
  }
  function speak(line,role,duration,onError,tail=0){
    stop();
    if(!line||data.voice!==2||document.hidden||duration<400)return false;
    const voice=korean(role);
    if(!voice)return false;
    let utterance,synth;
    try{
      synth=window.speechSynthesis;
      if(!synth||synth.pending||synth.speaking||synth.paused)return false;
      utterance=new window.SpeechSynthesisUtterance(line);
      const cfg=diction[role]??diction.witch;
      utterance.lang=voice.lang;utterance.voice=voice;
      utterance.pitch=cfg.pitch;utterance.volume=.86;
      utterance.rate=Math.min(1.4,Math.max(cfg.rate,line.replace(/\s/g,'').length*140/Math.max(600,duration-160)));
    }catch{return false;}
    const handle=current={utterance,synth,timer:0,started:false};
    const deadline=performance.now()+duration+tail;
    const failed=()=>{
      if(current!==handle)return;
      stop();
      if(!handle.started)onError?.();
    };
    utterance.onerror=failed;
    utterance.onend=()=>{
      if(current!==handle)return;
      clearTimeout(handle.timer);current=null;window.HellMusic?.refresh();
    };
    utterance.onstart=()=>{
      if(current!==handle)return;
      handle.started=true;window.HellMusic?.refresh();
      clearTimeout(handle.timer);
      handle.timer=setTimeout(()=>{if(current===handle)stop();},Math.max(0,deadline-performance.now()));
    };
    handle.timer=setTimeout(failed,490);
    try{synth.speak(utterance);return true;}catch{stop();return false;}
  }
  function settings(root,onChange){
    const panel=document.createElement('div');
    panel.className='moon-mix';
    const note=document.createElement('small');
    note.className='reading-note';
    note.setAttribute('role','status');
    function noteText(){
      note.textContent=data.voice===2&&!korean()?'기기 한국어 음성이 없으면 캐릭터음으로 재생됩니다.':'';
    }
    for(const [id,label,options] of choices){
      const row=document.createElement('div');
      row.className='mix-row';
      row.setAttribute('role','group');
      row.setAttribute('aria-label',label);
      const caption=document.createElement('b');
      caption.textContent=label;
      row.append(caption);
      const keys=options.map((name,value)=>{
        const key=document.createElement('button');
        key.type='button';key.className='mix-option';key.textContent=name;
        key.dataset.track=id;key.dataset.value=value;
        key.setAttribute('aria-pressed',String(data[id]===value));
        key.addEventListener('click',()=>{
          data[id]=value;
          try{localStorage.setItem(prefs,JSON.stringify(data));}catch{}
          for(const [j,el] of keys.entries())el.setAttribute('aria-pressed',String(value===j));
          noteText();onChange(id);
        });
        row.append(key);return key;
      });
      panel.append(row);
    }
    noteText();panel.append(note);root.replaceChildren(panel);
    panel.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  window.addEventListener('pagehide',stop);
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.HellSoundMix=Object.freeze({
    settings,speak,stop,get reading(){return !!current?.started;},get voice(){return data.voice;},get music(){return levels[data.music];},get effects(){return levels[data.effects];},
  });
})();
