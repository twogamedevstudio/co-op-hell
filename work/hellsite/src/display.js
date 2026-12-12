(() => {
  'use strict';
  // Presentation quality never changes the input samples, camera, or HUD resolution.
  const key='hell.display';
  const system=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const levels=[1,.87,.76,.68];
  const faceArt=['faces','reactions'];
  let quality=0,motion=0,face=0,level=0,slow=0,fast=0;
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if([0,1,2].includes(saved?.quality))quality=saved.quality;
    if(saved?.motion===1)motion=1;
    if(saved?.face===1)face=1;
  }catch{}
  const reduced=()=>!!motion||!!system?.matches;
  function apply(){document.documentElement.toggleAttribute('data-low-motion',reduced());}
  system?.addEventListener?.('change',apply);
  apply();
  function observe(seconds,active){
    if(quality||!active||seconds<=0||seconds>1.5){
      slow=fast=0;return;
    }
    // Use a short sustained slowdown to step down. A long run of spare frames
    // is needed before stepping back up. One shader compilation cannot cause a jump.
    if(seconds>1/27){slow++;fast=0;}
    else if(seconds<1/48){fast++;slow=Math.max(0,slow-2);}
    else{slow=Math.max(0,slow-1);fast=0;}
    if(slow>=11){level=Math.min(level+1,levels.length-1);fast=slow=0;}
    if(fast>=210){level=Math.max(0,level-1);fast=slow=0;}
  }
  function scale(width,height){
    const target=quality===1?1:quality===2? .62:levels[level];
    const largest=Math.max(width,height,1);
    return Math.max(target,Math.min(1,640/largest));
  }
  function set(id,value){
    if(id==='quality'&&[0,1,2].includes(value)){quality=value;level=slow=fast=0;}
    else if(id==='motion'&&(value===0||value===1))motion=value;
    else if(id==='face'&&faceArt[value])face=value;
    else return;
    try{localStorage.setItem(key,JSON.stringify({quality,motion,face}));}catch{}
    apply();
  }
  function mount(container,onSelect){
    const panel=document.createElement('div');
    panel.className='moon-mix display-mix';
    for(const [id,label,labels,selected] of [
      ['face','변신 얼굴',['얼굴 전체','표정만'],face],
      ['quality','화질',['자동','선명','가볍게'],quality],
      ['motion','움직임',['기기 설정','줄이기'],motion],
    ]){
      const row=document.createElement('div');
      row.className='mix-row display-'+id;
      row.setAttribute('role','group');row.setAttribute('aria-label',label);
      const caption=document.createElement('b');caption.textContent=label;row.append(caption);
      const items=labels.map((name,i)=>{
        const b=document.createElement('button');
        b.type='button';b.className='mix-option';b.textContent=name;
        b.dataset.display=id;b.dataset.value=i;
        if(id==='face')b.dataset.faceArt=faceArt[i];
        b.setAttribute('aria-pressed',String(selected===i));
        b.addEventListener('click',()=>{
          set(id,i);
          for(let k=0;k<items.length;k++)items[k].setAttribute('aria-pressed',String(k===i));
          onSelect(id);
        });
        row.append(b);return b;
      });
      panel.append(row);
    }
    container.prepend(panel);
  }
  window.HellDisplay=Object.freeze({observe,scale,mount,get lowMotion(){return reduced();},
    get faceArt(){return faceArt[face];},
    get economy(){return quality===2||!quality&&level===levels.length-1;}});
})();
