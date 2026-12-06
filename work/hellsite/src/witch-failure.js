(() => {
  'use strict';

  const appearance=.60;
  const firstLine=appearance;
  const secondLine=2.78;
  const command=5;
  const cast=command+.78;
  const sceneTiming=()=>window.HellDemoTransform3D.timeline;

  function bounds(){
    const physical=sceneTiming();
    const impact=cast+(physical.impact-physical.cast);
    return {
      lines:[firstLine,secondLine,command,impact+.02],
      cast,impact,duration:impact+(physical.duration-physical.impact)
    };
  }

  function duration(){return bounds().duration;}

  function skipElapsed(){
    const physical=sceneTiming();
    return bounds().impact+(physical.duration-.50-physical.impact);
  }

  function sample(elapsed,serial=0){
    const physical=sceneTiming();
    const timing=bounds();
    const wall=Math.max(0,Number(elapsed)||0);
    const done=wall>=timing.duration;
    let spellTime;
    // The witch stays fully present during the conversation. Only the
    // command advances the physical windup, so the face cannot detach early.
    if(done)spellTime=physical.duration;
    else if(wall>=timing.impact)spellTime=physical.impact+(wall-timing.impact);
    else if(wall>=timing.cast)spellTime=physical.cast+(wall-timing.cast);
    else if(wall>=command)spellTime=appearance+(physical.cast-appearance)*((wall-command)/(cast-command));
    else spellTime=Math.min(appearance,wall);

    const step=timing.lines.findIndex((time,i)=>i>0&&wall<time)-1;
    let witchTalk=null;
    if(wall>=firstLine&&step>=0){
      const duration=timing.lines[step+1]-timing.lines[step];
      const age=wall-timing.lines[step];
      const progress=age/duration;
      witchTalk={kind:'fail',step,serial:serial+'/'+step,age,duration,progress};
      if(step===1){
        const p=Math.min(1,progress/.86),phase=1.3*p+4.7*p*p;
        const turn=Math.max(0,Math.min(1,(phase%1-.28)/.44));
        witchTalk.gaze={
          scan:(Math.floor(phase)%2?1:-1)*(1-2*turn*turn*(3-2*turn)),
          lock:Math.max(0,Math.min(1,(progress-.84)/.10))
        };
      }
    }
    return {witchTalk,spellTime,done};
  }

  window.HellWitchFailure=Object.freeze({sample,bounds,duration,skipElapsed});
})();
