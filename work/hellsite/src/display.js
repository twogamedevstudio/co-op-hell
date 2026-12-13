(() => {
  'use strict';
  // Presentation quality never changes the input samples, camera, or HUD resolution.
  const key='hell.display';
  const system=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const touch=window.matchMedia?.('(pointer: coarse)');
  const levels=[1,.87,.76,.68];
  let quality=0,motion=0,level=0,slow=0,stable=0,wasFast=false,seenFast=false;
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if([0,1,2].includes(saved?.quality))quality=saved.quality;
    if(saved?.motion===1)motion=1;
  }catch{}
  const reduced=()=>!!motion||!!system?.matches;
  function apply(){document.documentElement.toggleAttribute('data-low-motion',reduced());}
  system?.addEventListener?.('change',apply);
  apply();
  function observe(seconds,active){
    if(quality||!active||seconds<=0||seconds>1.5){
      slow=stable=0;wasFast=false;return;
    }
    // Once a higher refresh rate is known, steady 30 Hz is not spare capacity.
    const fast=seconds<1/48;
    seenFast||=fast;
    if(seconds>1/27||wasFast&&seconds>1/40){slow++;stable=0;}
    else{slow=Math.max(0,slow-.5);stable=fast||!seenFast?stable+1:0;}
    wasFast=fast;
    if(slow>=11){level=Math.min(level+1,levels.length-1);stable=slow=0;}
    if(stable>=210){level=Math.max(0,level-1);stable=slow=0;}
  }
  const highDetail=()=>quality!==2&&!touch?.matches;
  function density(width,height,posterLimit,requested=window.devicePixelRatio||1){
    if(!highDetail())return Math.min(requested,posterLimit??Math.min(1920/width,1080/height));
    return Math.min(requested,Math.sqrt(3840*2160/(width*height)));
  }
  function scale(width,height){
    let target=quality===1?1:quality===2? .62:levels[level];
    if(!quality&&level===levels.length-1)target=Math.min(target,Math.sqrt(1920*1080/(width*height)));
    const largest=Math.max(width,height,1);
    return Math.max(target,Math.min(1,640/largest));
  }
  function set(id,value){
    if(id==='quality'&&[0,1,2].includes(value)){quality=value;level=slow=stable=0;wasFast=false;}
    else if(id==='motion'&&(value===0||value===1))motion=value;
    else return;
    try{localStorage.setItem(key,JSON.stringify({quality,motion}));}catch{}
    apply();
  }
  function mount(container,onSelect){
    const panel=document.createElement('div');
    panel.className='moon-mix display-mix';
    for(const [id,label,labels,selected] of [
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
  window.HellDisplay=Object.freeze({observe,density,scale,mount,get lowMotion(){return reduced();},
    get highDetail(){return highDetail();},
    get economy(){return quality===2||!quality&&level===levels.length-1;}});
})();
