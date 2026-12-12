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

  function stage(spell){
    const {impact}=bounds(),t=Math.min(impact,spell.storyTime??spell.elapsed);
    const phase=(a,b)=>Math.min(1,Math.max(0,(t-a)/(b-a)));
    const ease=(a,b)=>{const p=phase(a,b);return p*p*(3-2*p);};
    const arc=(a,b)=>Math.sin(Math.PI*phase(a,b));
    const side=spell.player?1:-1;
    let gaze,motion,actionPhase;
    function act(name,a,b){
      if(t<a||t>b)return;
      motion=name;actionPhase=phase(a,b);
    }
    switch(spell.vignette){
      case 0:
        gaze=-arc(.65,2.4)+ease(2.2,3.54);
        act('laugh',.6,2.36);act('summon',2.38,4.07);act('taunt',4.07,5);
        break;
      case 1:
        gaze=-arc(.8,2.8)+ease(2.75,3.6);
        act('summon',.6,2.4);act('taunt',2.42,3.7);act('laugh',3.7,5);
        break;
      case 2:
        gaze=-ease(.65,1.5)+2*ease(1.82,2.55)-2*ease(2.86,3.39)+2*ease(3.58,4.06);
        act('taunt',.6,1.85);act('laugh',2.5,4.94);
        break;
      case 3:
        gaze=-ease(.6,1.24)+2*ease(1.45,2.28)-arc(2.56,4.07);
        act('taunt',.6,2.65);act('stagger',3.2,3.82);act('summon',3.82,5);
        break;
      case 4:
        gaze=-ease(.6,1.6)+2*ease(1.97,3.24);
        act('summon',.6,2);act('taunt',2.06,3.68);act('summon',3.7,5);
        break;
    }
    return {t,side,phase,ease,arc,motion,actionPhase,gaze:side*gaze,lock:ease(4.68,command+.36)};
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

  window.HellWitchFailure=Object.freeze({sample,bounds,duration,skipElapsed,stage});
})();
