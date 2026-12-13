function bindWitchSkin(skin) {
  'use strict';
  const {byName:b,clips,play,turn,beat,update,point,draw}=skin;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  // Both eyes share one joint, and the upturned lip corners are painted into the mesh.
  const features=[];
  update();
  draw({textured(vertices){
    for(let i=0;i<vertices.length;i+=3){
      const x=vertices[i],y=vertices[i+1],z=vertices[i+2],u=Math.abs(x);
      if(z<.08||z>.15||u>.09)continue;
      const mouth=beat(y,.579,.595,.619,.634)*clamp((.039-u)/.012);
      const eyes=beat(y,.619,.639,.676,.7)*beat(u,.003,.02,.068,.09);
      if(mouth||eyes)features.push({i,mouth,eyes,x,u,y});
    }
  }});
  function reshape(scowl,shock,hurt){
    if(!(scowl||shock||hurt))return draw;
    return d=>draw({textured(vertices,...rest){
      const m=b.Head.matrix;
      for(const {i,mouth,eyes,x,u,y} of features){
        const dx=-shock*mouth*x*.44;
        const dy=mouth*(.002-18*u*u)*(scowl+1.15*hurt+.69*shock)+
          eyes*((u-.047)*(.14*scowl-.30*shock-.29*hurt)+shock*(.005+.26*(y-.655)));
        vertices[i]+=dx*m[0]+dy*m[1];
        vertices[i+1]+=dx*m[4]+dy*m[5];
        vertices[i+2]+=dx*m[8]+dy*m[9];
      }
      d.textured(vertices,...rest);
    }});
  }
  function drift(t,bank,flight){
    const cycle=t*(2*Math.PI/clips.Hover.duration);
    const sway=Math.sin(cycle),rise=Math.cos(2*cycle),trail=Math.sin(cycle-.76);
    b.Hips.translation[0]+=.013*sway+.019*bank;
    b.Hips.translation[2]+=.008*trail;
    turn(b.Hips,.05*rise+.23*flight,.08*sway,-.07*trail-.16*bank);
    turn(b.Chest,-.04*rise,-.14*trail,.08*sway);
    turn(b.Head,-.03*rise-.13*flight,.09*sway,-.046*sway+.095*bank);
    turn(b.LeftUpperLeg,-.21-.17*rise+.14*bank);
    turn(b.LeftLowerLeg,.36+.16*rise+.29*flight);
    turn(b.RightUpperLeg,.08*rise-.16*bank);
    turn(b.RightLowerLeg,.13-.08*rise+.43*flight);
    turn(b.LeftLowerArm,0,-.12*rise,.08*sway);
    turn(b.RightLowerArm,0,-.1*rise,.11*sway);
    turn(b.Hem,.12*Math.sin(2*cycle-.62),0,-.12*trail-.22*bank);
    turn(b.Cape,.12*Math.sin(2*cycle-.92)+.48*flight,.16*trail,-.31*bank);
    turn(b.Locks,.07*rise+.24*flight,0,-.12*trail-.14*bank);
    turn(b.HatTip,.11*Math.cos(2*cycle-.58)-.21*flight,0,.18*trail+.36*bank);
  }
  function castSpell(gather,throwing,trail){
    b.Hips.translation[0]+=.017*gather-.026*throwing+.009*trail;
    b.Hips.translation[1]+=-.026*gather+.022*throwing-.009*trail;
    b.Hips.translation[2]+=-.025*gather+.052*throwing;
    turn(b.Chest,-.14*gather+.21*throwing,-.28*gather+.17*throwing,.08*gather-.13*throwing);
    turn(b.Head,.23*gather-.18*throwing,.20*gather-.13*throwing,-.09*gather);
    turn(b.LeftUpperArm,0,.28*gather-.36*throwing,-.22*gather+.26*throwing);
    turn(b.RightUpperArm,0,-.13*gather+.23*throwing,.09*gather-.14*throwing);
    turn(b.LeftLowerArm,0,-.56*gather,-.29*gather);
    turn(b.RightLowerArm,0,.41*gather,.27*gather-.25*throwing);
    turn(b.LeftHand,0,.27*gather-.22*throwing,.28*throwing);
    turn(b.RightHand,0,-.19*gather+.31*throwing,-.24*throwing);
    turn(b.LeftFingers,0,0,-.84*gather+.31*throwing);
    turn(b.RightFingers,0,0,.76*gather-.28*throwing);
    turn(b.RightLowerLeg,.38*gather+.17*trail);
    turn(b.Cape,-.12*gather+.39*trail,.29*trail,-.12*throwing+.09*trail);
    turn(b.Hem,.23*trail,-.18*trail);
    turn(b.HatTip,.23*gather-.44*throwing+.19*trail,0,.28*trail);
    turn(b.Locks,-.09*gather+.3*trail);
  }
  function gesture(motion,p){
    const lift=beat(p,0,.34,.64,1);
    if(motion==='laugh'){
      const laugh=lift*Math.sin(4*Math.PI*p)**2;
      turn(b.Chest,-.17*lift+.09*laugh,0,.12*lift);
      turn(b.Head,-.21*lift+.15*laugh,0,-.13*lift);
      turn(b.LeftUpperArm,0,-.66*lift,.68*lift);
      turn(b.LeftLowerArm,0,-.52*lift,.77*lift);
      turn(b.RightUpperArm,0,0,-.52*lift);
      turn(b.HatTip,.19*laugh,0,-.32*lift);
    }else if(motion==='summon'){
      const rise=beat(p,.15,.56,.67,.95);
      turn(b.Chest,.16*lift-.27*rise);
      turn(b.Head,.17*lift-.31*rise);
      turn(b.LeftUpperArm,0,.21*lift,1.32*rise);
      turn(b.RightUpperArm,0,-.21*lift,-1.46*rise);
      turn(b.LeftHand,-.77*lift,0,.45*rise);
      turn(b.RightHand,.77*lift,0,-.45*rise);
      turn(b.Cape,.36*rise);
      turn(b.Hem,0,.3*rise);
      turn(b.Locks,.26*beat(p,.3,.6,.76,1));
    }else if(motion==='stagger'){
      play(clips.Recoil,p*clips.Recoil.duration,beat(p,0,.12,.56,1));
      const settle=beat(p,.42,.69,.72,1);
      turn(b.Chest,.085*settle,0,-.09*settle);
      turn(b.Cape,-.19*lift+.22*settle);
      turn(b.RightUpperArm,0,0,-.52*lift);
      turn(b.HatTip,.28*lift-.27*settle,0,.43*lift-.18*settle);
    }
  }

  function expression(o,p,smug,gather,release,voice){
    const {motion,expression:mood,panic,pain}=o;
    const laugh=motion==='laugh'?beat(p,0,.34,.64,1):0;
    const summon=motion==='summon';
    const fire=Math.max(release,summon?beat(p,.41,.56,.67,.93):0);
    const focus=Math.max(gather,summon?beat(p,.05,.24,.35,.52):0,
      mood==='rage'?1:mood==='cast'&&o.castProgress==null?.82:o.strain??0)*(1-fire);
    const shock=panic??Number(mood==='shock');
    const hurt=pain!=null?shock*pain:o.hit??Number(mood==='hurt');
    const smile=mood==='smirk'?1:smug;
    const lids=b.Lids.scale,jaw=b.Jaw.scale;
    lids[1]*=1-.42*smile;
    jaw[0]+=smile*.24;
    jaw[1]=mix(jaw[1],.47,smile)+.47*voice;
    // The clips only key jaw scale. Set the tilt absolutely for repeatable FX samples.
    b.Jaw.rotation[2]=Math.sin(.14*smile);
    b.Jaw.rotation[3]=Math.cos(.14*smile);
    lids[1]=mix(lids[1],summon?.12:.52,focus);
    jaw[0]=mix(jaw[0],.95,focus);
    jaw[1]=mix(jaw[1],.15+.25*voice,focus);
    lids[1]=mix(lids[1],1.13,fire);
    jaw[0]=mix(jaw[0],.89,fire);
    jaw[1]=mix(jaw[1],1.36,fire);
    lids[1]=mix(lids[1],.08,laugh);
    jaw[0]=mix(jaw[0],1.17,laugh);
    jaw[1]=mix(jaw[1],.9+.51*Math.sin(4*Math.PI*p)**2,laugh);
    lids[1]=mix(mix(lids[1],1.09,shock),.09,hurt);
    jaw[0]=mix(mix(jaw[0],.95,shock),1.05,hurt);
    jaw[1]=mix(mix(jaw[1],1.21,shock),.39,hurt);
    return reshape((focus-.20*smug)*(1-laugh)*(1-shock)*(1-hurt),shock*(1-hurt),hurt);
  }

  function pose(o,t,cast,low){
    const {Hover,Cast,Taunt,Recoil}=clips;
    if(low)t=0;
    play(Hover,t%Hover.duration,1);
    const phase=Number.isFinite(o.actionPhase)?clamp(o.actionPhase):null;
    const taunt=o.motion==='taunt'?phase:low?null:o.taunt;
    const lift=taunt==null?0:beat(taunt,0,.39,.61,1);
    if(taunt!=null){
      const p=clamp(taunt);
      play(Taunt,p*Taunt.duration,lift);
      const coil=beat(p,0,.16,.19,.39),flick=beat(p,.23,.42,.49,.75);
      turn(b.Chest,.08*coil-.05*flick,.11*coil-.09*flick);
      turn(b.Cape,.10*beat(p,.27,.58,.68,1),0,-.13*flick);
      b.Lids.scale[1]*=1-.14*coil;
      b.Jaw.scale[1]+=.12*flick;
      turn(b.LeftUpperArm,0,-.37*lift,.55*lift);
      turn(b.LeftHand,0,0,.42*lift);
      turn(b.LeftFingers,0,0,-.48*lift);
      turn(b.Head,.11*lift,0,-.14*lift);
      turn(b.HatTip,0,0,.34*beat(p,.18,.5,.71,1));
    }
    let gather=beat(cast,.38,.57,.64,.89),release=clamp((cast-.56)/.36),trail=release;
    if(o.castProgress!=null&&!low){
      const p=clamp(o.castProgress);
      play(Cast,p*Cast.duration,beat(p,0,.21,.76,1));
      gather=beat(p,0,.27,.36,.53);
      release=beat(p,.37,.54,.63,.88);
      trail=beat(p,.49,.69,.75,1);
    }else if(cast>0){
      play(Cast,cast,clamp(cast*2));
    }
    if(!low){
      drift(t,o.bank??0,o.flight??0);
      if(gather||release||trail)castSpell(gather,release,trail);
    }
    if(phase!=null)gesture(o.motion,phase);
    if(o.hit>0&&!low)play(Recoil,(1-o.hit)*Recoil.duration,clamp(4*o.hit));
    const reaction=o.recoil??(o.hit==null&&o.expression==='hurt'?1:0);
    if(reaction>0)play(Recoil,.17,reaction);
    else if(o.expression==='shock'&&!o.panic)play(Recoil,.08,.57);
    const gaze=o.gaze??(o.expression==='scan'?Math.sin(t*3.6):0);
    turn(b.Head,0,.22*gaze);
    if(o.expression==='smirk'){
      turn(b.Head,-.08,0,.14);
    }else if(o.expression==='rage'){
      turn(b.Head,.17);
      turn(b.LeftFingers,0,0,-.73);
      turn(b.RightFingers,0,0,.73);
    }else if(o.expression==='scan'){
      turn(b.Chest,0,.13*gaze);
      turn(b.HatTip,0,0,-.18*gaze);
    }
    const voice=o.speaking&&!low?o.voice??Math.sin(t*12)**2:0;
    turn(b.Head,-.05*voice);
    const paint=expression(o,phase??0,lift,gather,release,voice);
    const {panic=0,pain=0}=o;
    if(panic){
      const fling=panic*(1-pain);
      turn(b.Head,.12*fling,0,-.08*fling);
      turn(b.HatTip,-.26*fling,0,.38*fling);
      turn(b.LeftShoulder,0,0,.42*fling);
      turn(b.RightShoulder,0,0,-.42*fling);
      turn(b.LeftUpperArm,0,-.15*fling,1.04*fling);
      turn(b.RightUpperArm,0,.15*fling,-1.16*fling);
      turn(b.LeftLowerArm,0,-.26*fling,.4*fling);
      turn(b.RightLowerArm,0,.26*fling,-.44*fling);
      turn(b.LeftHand,-.67*fling,0,.38*fling);
      turn(b.RightHand,.67*fling,0,-.38*fling);
    }
    update();
    const head=b.Head;
    return {draw:paint,hands:[point(b.LeftHand,.333,.505,.055),point(b.RightHand,-.333,.505,.055)],
      eyes:point(head,0,.655,.135),head:point(b.Jaw,0,.607,.14),
      face:[point(head,-.105,.57,.10),point(head,.105,.57,.10),point(head,-.12,.74,.10),point(head,.12,.74,.10)]};
  }
  return Object.freeze({pose,castDuration:clips.Cast.duration,tauntDuration:clips.Taunt.duration,recoilDuration:clips.Recoil.duration});
}
