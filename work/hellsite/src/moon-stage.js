(() => {
  'use strict';
  const {spellTiming:cue}=window.HellMoonStory;
  const {cos,sin,PI}=Math,turn=2*PI;
  const pair=['sword','wand'],sides=[-1,1];
  const trim='#b17a51',gilt='#f4be77',ink='#17162e',slate='#373455',marble='#63597a',wine='#622449';
  const light=(color,emissive=.68)=>({color,emissive});
  const ice=light('#8dc5fd'),amber=light('#ffd18a',.95),lilac=light('#ca98ff');
  const clamp=u=>Math.min(1,Math.max(0,u));
  const mix=(a,b,u)=>a+(b-a)*u;
  const ramp=(x,a,b)=>clamp((x-a)/(b-a));
  const ease=(x,a,b)=>{const u=ramp(x,a,b);return u*u*(3-2*u);};
  const between=(x,a,b,c,d)=>ease(x,a,b)-ease(x,c,d);
  const orbit=(count,draw)=>{for(let i=0;i<count;i++)draw(i*turn/count,i);};
  const diamond=(d,x,y,z,r,c)=>d.box(x,y,z,r,r,.055,c,0,0,PI/4);
  const plinth=(d,x,y,z,a,b,h,c,n=8)=>d.tube([x,y,z],[x,y+h,z],a,b,c,n);
  const disc=(d,x,y,z,r,c)=>d.tube([x,y,z-.07],[x,y,z],r,r,c,32);
  const lamps=[[-3.34,1.24,-.82],[3.34,1.24,-.82],[-2.23,2.19,-3.54],[2.23,2.19,-3.54],
    [-3.34,1.24,2.9],[3.34,1.24,2.9],[-3.34,1.24,6.62],[3.34,1.24,6.62]];

  function lantern(d,x,y,z){
    plinth(d,x,y-1.25,z,.43,.35,.14,slate);
    plinth(d,x,y-1.11,z,.34,.24,.12,trim);
    plinth(d,x,y-.99,z,.205,.13,.62,ink);
    plinth(d,x,y-.37,z,.15,.34,.13,trim);
    plinth(d,x,y-.24,z,.29,.28,.07,gilt);
    plinth(d,x,y-.17,z,.16,.21,.39,amber);
    orbit(6,a=>plinth(d,x+.205*cos(a),y-.21,z+.205*sin(a),.023,.023,.48,ink,4));
    plinth(d,x,y+.22,z,.31,.08,.22,trim);
    plinth(d,x,y+.44,z,.08,0,.21,gilt);
    for(const side of sides){
      const h=side<0?.35:.51,a=x+side*.39;
      plinth(d,a,y-1.25,z+.23,.073,.073,h,'#d3a779');
      d.ball(a,y-1.18+h,z+.23,.042,.10,.042,amber,0);
    }
  }
  function tower(d,x,y,z,r){
    plinth(d,x,-5,z,r,r,y+5,slate);
    plinth(d,x,y,z,r*1.18,r*1.22,.28,marble);
    plinth(d,x,y+.28,z,r*1.31,.02,r*3.3,ink);
    plinth(d,x,y+r*3.49,z,.08,0,.85,trim);
    for(const s of sides)for(const k of [1,2,3])
      d.box(x+s*r*.35,y-k*1.15,z+r*.94,.16,.55,.05,k===2?ice:amber);
  }
  function rose(d,x,y,z,r){
    d.group({x,y,z,sx:r,sy:r},()=>{
      disc(d,0,0,0,1.055,slate);
      disc(d,0,0,.05,.98,light('#394379',.34));
      orbit(16,(a,i)=>d.group({rz:a},()=>{
        const glass=light(i%2?'#817acf':'#578bd4',.47);
        d.mesh([[0,.41,.09],[-.124,.66,.09],[0,.92,.09],[.124,.66,.09]],[[0,1,2,3]],glass);
        diamond(d,0,.69,.13,.089,i%2?ice:lilac);
        d.box(0,.86,.11,.017,.18,.04,trim);
      }));
      for(const r of [.4,.955,1])d.ring(0,0,.17,r,.014,trim,'xy',40);
      disc(d,0,0,.18,.37,ice);
      disc(d,.082,.058,.24,.30,'#423869');
      diamond(d,.11,.03,.29,.089,amber);
    });
  }
  function arch(d,x,z,r,y){
    for(const side of sides){
      const a=x+r*side;
      plinth(d,a,0,z,.43,.38,y,slate);
      for(const k of [0,.24,y-.3,y-.1])plinth(d,a,k,z,.57,.51,.14,k===0?marble:trim);
      for(const k of [-1,0,1])plinth(d,a+.17*k,.42,z+.36,.065,.065,y-.74,k?marble:trim);
      const path=[[a,y,z]];
      for(let i=1;i<=7;i++){
        const u=i/7;
        path.push([x+side*r*(1-u*u),y+1.45*r*u,z]);
      }
      d.line(path,.32,slate);
      d.line(path.map(([a,b,c])=>[a,b,c+.3]),.045,trim);
      d.line(path.map(([a,b,c])=>[a-side*.24,b-.13,c+.22]),.075,marble);
      d.box(a,y-1,z+.49,.54,2.28,.07,side<0?wine:'#155269');
      diamond(d,a,y-2.11,z+.49,.38,side<0?wine:'#155269');
      diamond(d,a,y-1.5,z+.55,.25,gilt);
    }
  }
  function hall(d,gate){
    d.box(0,-.24,1,38,.39,28,ink);
    for(let i=-6;i<=6;i++)for(let k=-5;k<=7;k++)
      d.box(i*1.36,-.06,k*1.36,1.345,.105,1.345,(i+k)%2?'#3b3957':'#494461');
    d.box(0,.002,1,4.2,.018,20,gate?'#304057':'#542240');
    for(const side of sides){
      for(const w of [1.86,2.02])d.box(side*w,.014,1,w===2.02?.065:.019,.014,20,trim);
      for(let k=-7;k<14;k++){
        d.box(side*1.86,.019,k*.72,.115,.014,.115,trim,0,.785);
        d.box(side*1.72,.018,k*.72,.15,.014,.15,gate?'#51638c':'#863957',0,.785);
      }
      for(let i=0;i<8;i++)tower(d,side*(2.8+i*2.37),1.7+sin(4*i)*2.7,-16-i%3*2,1.04);
      for(let k=-2;k<=2;k++){
        const z=k*4.4;
        d.box(side*6,.55,z,1,1.1,4.4,slate);
        d.box(side*6,1.11,z,1.13,.14,4.4,trim);
        d.group({x:side*6,z,ry:-side*PI/2},()=>arch(d,0,0,2.2,5.1));
      }
      d.box(side*6.56,4.1,-7.68,7.44,9,.59,ink);
      arch(d,side*4.78,-7.14,1.78,4.7);
      rose(d,side*4.78,4.55,-7,1.23);
      for(let i=0;i<3;i++){
        d.box(side*(4.79+(i-1)*.64),2.06,-7.12,.42,2.7,.17,light(i===1?'#665092':'#475687',.35));
        for(let k=0;k<4;k++)diamond(d,side*(4.79+(i-1)*.64),1.28+k*.5,-6.99,.15,ice);
      }
    }
    for(const r of [1.44,1.36,1.11])d.ring(0,.016,.28,r,.011,'#92674e','xz',48);
    orbit(12,(a,i)=>d.group({y:.017,z:.28,ry:a},()=>{
      d.mesh([[0,0,.35],[.1,0,.84],[0,0,1.18],[-.1,0,.84]],[[0,1,2,3]],gate?'#46537a':'#752f52');
      d.box(0,0,1.25,.096,.013,.096,i%3?trim:gilt,0,.785);
    }));
    arch(d,0,-6.6,3.04,4.78);
    for(const p of lamps)lantern(d,...p);
    if(gate){
      disc(d,.5,4.68,-21,2.6,ice);
      d.ring(.5,4.68,-21,2.85,.03,ice,'xy',48);
      return;
    }
    d.box(0,4,-8.1,6,10,.4,'#1a1837');
    rose(d,0,4.76,-7.24,2.66);
    for(let i=0;i<6;i++){
      const y=.16*(i+1),z=-1.38-.41*i,w=6.3-.27*i;
      d.box(0,y-.1,z-.99,w,.2,2.4,slate);
      d.box(0,y-.046,z+.22,w+.04,.052,.064,trim);
      d.box(0,y+.008,z,3.5,.025,.47,wine);
      for(const s of sides)d.box(s*1.61,y+.025,z,.061,.028,.45,trim);
    }
    d.box(0,.38,-5.21,8.53,1.12,3.7,slate);
    d.box(0,1.16,-4.36,2.68,.46,1.66,ink);
    d.box(0,1.38,-4.35,2.46,.19,1.43,wine);
    d.box(0,2.43,-5.08,2.34,2.89,.31,wine);
    for(const s of sides){
      d.box(s*1.08,1.68,-4.21,.36,.71,1.48,slate);
      d.box(s*1.08,2.06,-4.21,.41,.105,1.58,trim);
      diamond(d,s*1.08,1.8,-3.45,.18,lilac);
      for(let i=0;i<3;i++){
        const x=s*(1.03+i*.24),y=4.08-.25*i;
        plinth(d,x,1,-4.96,.19,.13,y-1,trim);
        plinth(d,x,y,-4.96,.17,0,.57,gilt);
      }
      for(let i=0;i<13;i++){
        const a=i*2.41/13,b=(i+1)*2.41/13;
        const point=u=>[s*1.92*sin(u),4.37-1.92*cos(u),-5.19];
        d.tube(point(a),point(b),.26*(1-i/13),.26*(1-(i+1)/13),gilt,6);
      }
    }
    diamond(d,0,3.78,-4.86,.91,trim);
    diamond(d,0,3.78,-4.79,.62,lilac);
    for(let i=0;i<5;i++)for(let k=0;k<4;k++)
      diamond(d,(i-2)*.41,1.88+k*.43,-4.891,.261,(i+k)%2?'#8e4265':'#762f55');
  }
  function doors(d,u){
    for(const s of sides)d.group({x:s*2.97,z:-6.48,ry:-s*u*1.27},()=>{
      const x=-s*1.49;
      d.box(x,3.3,0,2.98,6.6,.36,'#28213a');
      for(let k=-2;k<=2;k++)d.box(x+k*.55,3.15,.21,.5,6.25,.1,'#503046');
      for(const k of [-1,1])d.box(x+k*1.39,3.3,.33,.15,6.61,.12,trim);
      for(const y of [.3,1.12,4.56,5.41,6.35])d.box(x,y,.31,2.87,.146,.14,trim);
      diamond(d,x,2.8,.31,1.8,trim);
      diamond(d,x,2.8,.4,1.61,slate);
      d.ring(x,2.84,.51,.72,.045,gilt,'xy');
      diamond(d,x,2.84,.55,.53,ice);
      d.ring(x-s*1.08,2.22,.52,.21,.053,gilt,'xy',16);
    });
  }

  const revealFall=(ms,i)=>ramp(ms-(i?610:468),-470,0);
  function camera(shot,ms,aspect){
    const u=ease(ms,0,shot.dwell),id=shot.id;
    let eye,target,fov;
    if(shot.set==='gate'){
      const reply=id==='mage',arc=reply?u:0,arrival=reply?1:u;
      eye=[-1.25-.88*arrival+4.26*arc,1.48+.26*arrival-.41*sin(PI*arc),6.45-1.46*arrival+.95*arc];
      target=[-.16-.30*arrival+.62*arc,.97+.15*arrival-.15*arc,0];
      fov=32-arc;
    }else if(id==='charge'){
      const z=6.5-7.19*mix(ramp(ms,0,shot.dwell),u,.42);
      eye=[-1.38+1.95*u,1.28+.96*u,z+4.36];target=[0,1.22+.34*u,z-1.18];fov=42;
    }else if(id==='cast'){
      const push=ease(ms,cue.split,cue.vanish+380),pull=ease(ms,cue.spawn,cue.awaken);
      const strike=between(ms,cue.fire,cue.impact,cue.split,1590);
      const bind=between(ms,cue.flight,cue.awaken,cue.settled,shot.dwell);
      eye=[-.48+.72*u+.52*sin(turn*u),2.16-.67*push+.37*strike-.42*bind,7.76-2.55*push+.76*pull-.65*strike-.54*bind];
      target=[0,1.57-.43*push,-.69+.94*push];
      fov=36+2.2*between(ms,cue.impact,cue.split,1410,1980)-1.6*bind;
    }else if(shot.set==='reveal'){
      const reply=id==='reveal-reply';
      const drop=reply?0:1-(revealFall(ms,0)**2+revealFall(ms,1)**2)*.5;
      eye=[reply?-.6+1.56*u:-.95+.35*u,reply?1.59-.62*u:1.28+.31*u+1.46*drop,reply?4.69+.38*u:4.93-.24*u+.86*drop];
      target=[reply?-.1+.27*u:-.1,1.04+1.86*drop,0];fov=32;
    }else if(id==='outro-true-victory'){
      eye=[1.13-1.68*u,1.03+.6*u,6.78-1.36*u];target=[0,1.01,-.39];fov=33;
    }else if(id==='outro-true-ambush'){
      const rise=ease(ms,720,2860);
      eye=[-.35+.72*u,1.47+.24*u,5.12+2.11*rise];target=[0,1.33+.86*rise,-.26];fov=33+5*rise;
    }else if(id==='outro-witch-flee'){
      eye=[-.69+.96*u,1.88+.14*u,6.49+1.55*u];target=[.49*u,1.73+.49*u,-2.69];fov=31;
    }else if(id==='outro-witch-shock'){
      eye=[1.21-1.55*u,2.19,5.96-1.51*u];target=[0,1.94,-3.31];fov=28;
    }else if(id==='throne'){
      eye=[-1.49+1.86*u,1.93-.58*sin(PI*u)-.34*u,6.14-3.82*u];target=[0,2.17+.23*u,-3.86];fov=31;
    }else{
      eye=[1.46-2.33*u,2.56+.42*u,.81-.33*u];target=[0,2.69,-3.14];fov=29;
    }
    const width=id==='outro-witch-shock'?1.68:shot.set==='gate'?1.35:id==='cast'?1.52:1.24;
    return {eye,target,fov:360/PI*Math.atan(Math.tan(fov*PI/360)*Math.max(1,width/aspect))};
  }

  function voice(shot,ms,role,low){
    if(low||shot.role!==role)return {voice:0,speaking:false};
    const beat=shot.beats.find(b=>ms>=b.at&&ms<b.at+b.hold);
    if(!beat)return {voice:0,speaking:false};
    const p=(ms-beat.at)/beat.hold,v=sin(PI*p)*(.68+.32*cos(4*PI*p));
    return {voice:v,speaking:true};
  }
  function broom(d){
    d.tube([-1.9,.78,0],[1.48,.98,0],.072,.046,'#a46238');
    d.tube([-2.16,.75,0],[-1.21,.82,0],.35,.12,'#b4683b');
    for(let i=0;i<11;i++){
      const a=turn*i/11;
      d.tube([-2.19+.12*sin(a*3),.75+.32*cos(a),.32*sin(a)],[-1.16,.82,0],.098,.046,i%2?trim:gilt,5);
    }
    d.tube([-1.44,.79,0],[-1.28,.8,0],.23,.19,wine);
    d.ball(1.47,.98,0,.108,.108,.108,amber);
  }
  function witch(s,shot,ms,t,low){
    const id=shot.id,u=ease(ms,0,shot.dwell),speech=voice(shot,ms,'witch',low);
    const pose={...speech,time:t,lowMotion:low,billboard:false,x:0,y:1.31+.07*sin(t*3),z:-3.72,
      size:2.56,gaze:sin(4*t)*.7,rz:.032*sin(t*3),rx:.056*speech.voice,ry:.14*sin(2*t)};
    if(id==='cast'){
      const fold=ease(ms,cue.split,cue.vanish);
      pose.castProgress=.54*ramp(ms,0,cue.fire)+.46*ramp(ms,cue.fire,cue.split+285);
      pose.action=between(ms,cue.charge,cue.fire,cue.split,1700);
      pose.y+=.36*pose.action;pose.z+=.52*pose.action;pose.ry=0;pose.size*=1-.26*fold;
    }else if(id==='throne'){
      pose.y-=.57*(1-ease(ms,0,1240));pose.motion='summon';pose.actionPhase=ramp(ms,0,2320);
    }else if(id==='witch-taunt'){
      pose.motion=ms<1630?'laugh':'taunt';pose.actionPhase=ms<1630?ramp(ms,0,1630):ramp(ms,1630,3400);
      pose.ry=.29-.56*u;pose.rz=.1*sin(t*2.6);
      pose.z+=.56;pose.gaze=cos(t*2.72);pose.rx+=.12*sin(PI*u);
    }else if(id==='outro-witch-shock'){
      pose.motion='stagger';pose.actionPhase=ramp(ms,0,1450);pose.gaze=sin(t*5.7);
      pose.panic=1-ease(ms,1650,2370);
      pose.rz=.08*sin(t*8);pose.y+=.3*(1-pose.actionPhase);pose.ry=.24*cos(t*4);
    }else if(id==='outro-witch-flee'){
      const away=ramp(ms,970,2490),dash=away*away;
      pose.flight=ease(ms,760,1900);
      pose.motion='taunt';pose.actionPhase=ramp(ms,0,1030);pose.ry=.13+1.17*ease(ms,540,1370);
      pose.x=-.76*sin(PI*away)+12*dash;pose.z+=1.03-.62*away;
      pose.y+=3.15*dash-.39*sin(PI*away);pose.rz=.17-.38*away;
      s.ink.group({x:pose.x,y:pose.y,z:pose.z+.06,rz:pose.rz},()=>broom(s.ink));
    }else if(id==='outro-true-victory'){
      pose.recoil=.86;pose.expression='hurt';pose.size=1.82;pose.y=.84;pose.z=-2.87;pose.rz=-.41;
      pose.panic=1;pose.pain=1;
    }
    const cast=window.HellDemoModels3D;
    if(id==='throne'||id==='witch-taunt'||id==='cast'&&ms<cue.vanish){
      const strength=id==='cast'?1-ease(ms,cue.split,cue.vanish):1;
      const y=pose.y+1.54,z=pose.z-.67,r=1.39+.23*(pose.action??0);
      for(const k of [1,1.08])s.ring(0,y,z,r*k,.012*strength,k===1?lilac:amber,'xy',48);
      orbit(12,(a,i)=>{
        const b=a+t*.21;
        diamond(s.ink,r*cos(b),y+r*sin(b),z+.03,(i%3?.064:.133)*strength,i%3?ice:amber);
      });
    }
    cast.witch(s,pose);
    return cast.witchAnchors(s,pose);
  }

  function human(i,t,low){
    return {player:i,parts:window.HellBodyParts.ORDER,humanHead:true,heldWeapon:pair[i],size:2.18,
      time:t+i*.17,lowMotion:low,billboard:false,anchored:true,shadow:false};
  }
  function travel(pose,phase,strength){
    if(pose.lowMotion)return;
    pose.stridePhase=phase;
    pose.moving=strength;
    pose.y+=.074*sin(phase)**2*strength;
    pose.ry+=.075*sin(phase)*strength;
    pose.rz+=.041*cos(phase)*strength;
    pose.rx+=.095*strength;
  }
  function leads(s,shot,ms,t,low){
    const cast=window.HellDemoModels3D,id=shot.id;
    for(const [i,form] of pair.entries()){
      const side=sides[i],own=shot.role===form,speech=voice(shot,ms,form,low);
      let pose={...human(i,t,low),...speech,x:side*1.04,y:.036,z:0,ry:-side*.33,gaze:-side*.66};
      if(shot.set==='gate'){
        const reply=id==='mage',step=ease(ms,0,reply?740:930);
        const arrive=own?step:1,turn=ease(ms,1310,2350);
        pose.x+=side*((1-arrive)*.72+(own?0:.15));pose.z=own?.26-(1-arrive)*1.24:-.37;
        pose.ry=-side*(own?.17+.48*turn:.65-.26*turn);
        pose.motion=i?(own?'wave':'conjure'):(own?'salute':'brace');
        if(reply)pose.mood=i?(ms<740?'action':ms<2190?'win':'action'):(ms<650?'shock':ms<1450?'idle':'action');
        else pose.mood=i?(ms<1210?'idle':'action'):(ms<930?'action':'win');
        pose.actionPhase=ramp(ms,own?(reply?740:930):1210,own?2190:2870);
        pose.gaze=-side*(own?turn:.94);pose.rx=.049*speech.voice;
        pose.rz=side*(own?.05*sin(3*t):.057*turn);
        if(own)travel(pose,arrive*2*PI,.82*sin(arrive*PI));
        if(reply){
          pose.ry-=side*1.85*ease(ms,2330,2890);
          pose.carryLow=ease(ms,2240,2550);
        }
      }else if(id==='charge'){
        const run=ramp(ms,0,shot.dwell);
        pose.z=6.5-7.19*run+.42*i;
        pose.x=side*(.96+.18*run);pose.ry=-side*(PI-.105);
        pose.rx=.075;pose.rz=0;pose.mood='action';
        travel(pose,run*8*PI+i*1.65,1);
      }else if(shot.set==='reveal'){
        const reply=id==='reveal-reply',age=ms-(i?610:468),fall=reply?1:revealFall(ms,i);
        const bounce=reply||low||age<0?0:sin(age*.01)**2*.34*Math.exp(-age*.004);
        const look=ease(ms,780,1710),hop=own?.145*speech.voice:0;
        let mood=speech.voice>.26?'action':'idle';
        if(!reply&&age<690)mood=age>=0&&age<220?'hurt':'shock';
        else if(reply&&look>.73)mood=own?'cheer':'win';
        pose={player:i,parts:[],time:t,lowMotion:low,anchored:true,billboard:false,shadow:false,size:1.79,
          x:side*.94,y:.21+hop+1.92*(1-fall*fall)+bounce,z:0,
          ry:-side*(.1+.32*look),rz:side*(.12+hop+.42*(1-fall)+.05*sin(t*4+i)),mood};
      }else if(id==='outro-true-victory'||id==='outro-true-ambush'){
        const ambush=id==='outro-true-ambush',age=ms-i*170;
        const jump=low||ambush?0:sin(PI*ease(age,290,920));
        const land=low||ambush?0:sin(PI*ease(age,920,1190));
        pose.x=side*(ambush?.99:1.12);pose.z=ambush?.72:0;
        pose.ry=side*(ambush?.19+.23*ease(ms,1800,3650):.23-.71*ease(ms,1010,2200));
        pose.gaze=ambush?side:-side*.94;
        if(ambush){
          const heard=ms-shot.delay-i*170;
          pose.mood=heard<0?'win':heard<580?'shock':'action';
        }else pose.mood=ms<290+i*170?'shock':jump>.4?'cheer':'win';
        pose.rz=side*.055*sin(t*3+i);pose.y+=.29*jump-.065*land;pose.jump=jump;
        pose.rx=.12*land-.06*jump;
        pose.motion=ambush?(i?'spell':'rally'):'cheer';
        pose.actionPhase=ambush?.55*ease(age,shot.delay,shot.delay+890):.56*ease(age,0,870)+.44*ease(age,1120,2510);
      }else{
        const shock=id==='outro-witch-shock';
        pose={player:i,parts:shot.pieces[i],anchored:true,time:t,lowMotion:low,billboard:false,
          shadow:false,x:side*(shock?1.3:1.62),y:.19,z:-.61,size:shot.pieces[i].length?1.96:2.34,
          mood:shock?'action':ms<1240?'idle':'shock',ry:-side*(2.61-.12*sin(t*3))-.68*ease(ms,1240,2250)*Number(!shock),rx:-.26};
      }
      cast.hero(s,form,pose);
      if(!s.dynamicShadows)s.shadow(pose.x,pose.z,.49,.28);
    }
  }

  function splinter(s,i,pose,ms){
    const cast=window.HellDemoModels3D,d=s.ink,side=sides[i];
    const travel=ramp(ms,cue.split,cue.vanish),burst=1-(1-travel)**3;
    const offsets={head:[side*.48,.64],torso:[-side*.21,-.04],leftArm:[.78,.19],
      rightArm:[-.78,.19],leftLeg:[.51,-.26],rightLeg:[-.51,-.26]};
    for(const [idx,id] of ['head',...pose.parts].entries()){
      const [x,y]=offsets[id],spin=(idx%2?1:-1)*burst;
      const decay=ease(travel,.22+.03*idx,.68+.034*idx),size=1-decay;
      cast.withPartSocket(s,pair[i],pose,id,()=>{
        d.group({x:x*burst*.69,y:(y*burst+.43*sin(PI*travel))*.69,z:sin(idx*3.7)*burst*.28},()=>{
          if(size>0)d.group({rz:spin*.73,ry:spin*1.03,sx:size,sy:size,sz:size},()=>{
            if(id==='head')cast.humanHead(s,i,{...pose,size:1,x:0,y:0,z:0,face:false,ry:0,rx:0,rz:0});
            else cast.bodyPart(d,id,i,{time:pose.time,player:i,restored:true,motion:pose.motion,actionPhase:pose.actionPhase,lowMotion:pose.lowMotion});
          });
          const crumble=sin(PI*ease(travel,.18,1));
          if(crumble>0)orbit(15,(a,k)=>{
            const r=(.12+.54*decay)*(.62+sin(idx*7+k)*.34),w=(.018+k%4*.011)*crumble;
            d.group({x:r*cos(a),y:r*sin(a),z:.11*cos(k*7),ry:spin*3,rz:a+spin},()=>{
              const crystal=k%3?i?ice:amber:lilac;
              plinth(d,0,0,0,w*.68,0,1.63*w,crystal,4);
              plinth(d,0,0,0,w*.68,0,-1.44*w,crystal,4);
            });
          });
        });
      });
    }
  }

  const recognize=cue.vanish+120;
  function vortex(s,pose,side,ms,t,low){
    const strength=between(ms,cue.charge,cue.impact,cue.split,cue.vanish);
    if(!strength)return;
    const {x,z}=pose,r=.25+.86*ease(ms,cue.charge,cue.split);
    for(const k of [.73,1])s.ring(x,.049,z,r*k,.016*strength,k===1?lilac:amber,'xz',36);
    orbit(8,a=>{
      const b=a+side*t;
      s.box(x+.86*r*cos(b),.05,z+.86*r*sin(b),.09*strength,.018,.09*strength,amber,0,.785-b);
    });
    if(ms<cue.impact||low)return;
    const rise=ease(ms,cue.impact,cue.vanish),height=.4+2.9*ease(ms,cue.impact,cue.split+400);
    orbit(3,(a,i)=>{
      const points=[],faces=[];
      for(let j=0;j<=28;j++){
        const v=j/28,b=a+side*(v*7.2-t*5),w=.066*sin(PI*v)*strength;
        const radius=r*(.63+.41*sin(v*PI)+rise*.26);
        const px=x+cos(b)*radius,py=.08+v*height+rise*.55,pz=z+sin(b)*radius;
        points.push([px,py-w,pz],[px,py+w,pz]);
        if(j)faces.push([2*j-2,2*j-1,2*j+1,2*j]);
      }
      s.ink.mesh(points,faces,i?light('#d087ff',1):amber);
    });
  }
  function reverse(s,ms,t,low,witch,fx){
    const cast=window.HellDemoModels3D,charge=between(ms,cue.charge,cue.fire,cue.impact,cue.split+90);
    const wave=ramp(ms,cue.fire,cue.impact),shock=ramp(ms,cue.impact,cue.split);
    const hands=witch.hands.slice().sort((a,b)=>a[0]-b[0]);
    for(const [i,form] of pair.entries()){
      const side=sides[i],color=i?'#69ffea':'#ffcb67';
      const pose={...human(i,Math.min(t,cue.split*.001),low),x:side*1.42,y:.06+.18*shock,z:-.14,
        ry:-side*(2.73-2.49*ease(ms,75,cue.impact)),rz:side*.08*shock,rx:-.16*shock,
        motion:i?'conjure':'brace',actionPhase:.36+.34*shock,gaze:-side*.78,
        carryLow:1-ease(ms,cue.impact*.66,cue.impact),
        mood:ms<cue.fire?'action':ms<cue.impact?'shock':'hurt'};
      const chest=[pose.x,pose.y+1.21,pose.z+.16];
      vortex(s,pose,side,ms,t,low);
      if(ms<cue.split)cast.hero(s,form,pose);
      else if(ms<cue.vanish)splinter(s,i,pose,ms);
      if(charge>0){
        fx.glows.push([hands[i],.71*charge,'#ff77f7',.77]);
        if(wave)fx.beams.push([hands[i],chest,wave,charge]);
      }
      if(ms>=cue.impact&&ms<cue.vanish){
        const fade=1-ease(ms,cue.split,cue.vanish);
        fx.glows.push([chest,1.42,'#ffbdff',fade*.62]);
        s.ring(...chest,.17+1.16*(1-fade),.025*fade,lilac,'xy');
      }
      const emerge=ease(ms,cue.spawn,cue.flight-75),fly=ease(ms,cue.flight,cue.awaken);
      const settled=ms>=cue.awaken,stagger=(ms-cue.awaken-i*110)*.001;
      const reaction=stagger>0?sin(stagger*15)*Math.exp(-stagger*3.1):0;
      const alert=stagger>.41;
      const gear={player:i,parts:[],anchored:true,billboard:false,shadow:false,
        time:alert?stagger+(i?1.16:2.36):t,lowMotion:low,
        x:side*mix(.54,.9,fly),y:.19+.09*sin(3*t+i)+.18*reaction,z:.41,size:1.98*emerge,
        ry:-side*(.16+1.55*(1-emerge)+.48*reaction),rz:side*(.075+.14*reaction),
        face:settled,mood:alert?'idle':'lose'};
      if(emerge>0)cast.hero(s,form,gear);
      if(ms>cue.split&&!settled){
        const src=cast.facePoint(s,form,pose),lift=ease(ms,cue.split,cue.vanish);
        const home=emerge?cast.facePoint(s,form,gear):src;
        const origin=[mix(src[0],side*mix(1.18,1.65,emerge),lift),mix(src[1],1.52+.038*sin(3*t+i),lift),mix(src[2],.85,lift)];
        const arc=sin(PI*fly);
        const [x,y,z]=home.map((v,k)=>mix(origin[k],v,fly)+[.09*side,.26,.51][k]*arc);
        const size=mix(mix(1.38,1.19,emerge)*lift,cast.faceSize(form,gear.size),fly);
        const soul=lift*(1-fly);
        fx.glows.push([[x,y,z],size,color,.21*soul]);
        if(soul>0)orbit(5,(a,k)=>{
          const b=a+side*t*1.12,r=size*(.39+.04*cos(3*t+k));
          diamond(s.ink,x+r*cos(b),y+.82*r*sin(b),z-.06,(k%2?.049:.027)*soul,light(color,1));
        });
        const mood=ms>=recognize&&ms<cue.flight?'idle':'lose';
        cast.face(s,{player:i,x,y,z,size,mood,rz:side*(.05*sin(t*4)*(1-fly)+.28*arc)});
      }else if(settled){
        const eyes=cast.facePoint(s,form,gear);
        const lock=ease(ms,cue.awaken,cue.settled+330);
        if(lock<1&&!low){
          fx.glows.push([eyes,1.1,color,.56*(1-ease(lock,.03,.78))]);
          for(const k of [.72,1])s.ring(...eyes,(.39+.62*lock)*k,.019*(1-lock),light(k===1?color:'#fffbc9',1),'xy',36);
        }
      }
    }
  }

  function ambush(s,ms,t,fx){
    const d=s.ink;
    for(const [i,form] of pair.entries()){
      const side=sides[i],rise=ease(ms,710+i*220,2410+i*220),hue=i?'#57ffff':'#ffbc48';
      const x=side*(1.62+.46*rise),y=4.41*rise-3.26+.08*sin(t*2+i),z=-2.48+.56*rise;
      d.group({x,y,z,ry:-side*.21},()=>{
        const cape=i?'#2f2250':'#481933';
        plinth(d,0,-2,0,1.5,.69,2.8,cape);
        d.ball(0,.66,0,1.11,.76,.64,ink);
        for(const a of sides){
          for(let k=0;k<3;k++){
            d.group({x:a*(.54+.26*k),y:1.31-k*.19,rz:-a*.45},()=>{
              plinth(d,0,-.55,0,.43,0,1.2,k===0?trim:cape,6);
              plinth(d,0,-.53,0,.45,.43,.068,trim,6);
            });
          }
          for(let k=0;k<9;k++)d.ball(a*k*.11,.29+.51*(k/8)**2,.88-.005*k*k,.075,.061,.052,gilt,0);
          const g=a*(1.32+.18*rise);
          d.tube([a*1.14,.82,0],[g,.26,.64],.41,.26,cape,7);
          d.tube([g,.26,.64],[g,.62,.98],.26,.32,ink,7);
          d.tube([g,.58,.96],[g,.64,.99],.34,.34,trim,7);
          for(let k=-1;k<3;k++){
            const px=g+.115*k;
            d.tube([px,.61,1],[px,.85,1.23],.091,.056,slate,5);
            d.tube([px,.85,1.23],[px,.69,1.45],.078,0,gilt,5);
          }
        }
        diamond(d,0,.24,.78,.4,gilt);diamond(d,0,.24,.85,.29,light(hue));
        d.ball(0,1.42,.02,.45,.23,.45,trim);
        s.hero(form,{size:2.46,billboard:false,shadow:false,rz:i?0:PI,y:i?.37:3.94,inkFace:false,time:t});
        for(const a of sides){
          d.box(.11*a,2.37,.23,.226,.096,.053,ink,0,0,.41*a);
          d.box(.107*a,2.37,.26,.164,.048,.059,light(hue,1),0,0,.41*a);
          const wake=ease(ms,1390,1630);
          if(wake)fx.glows.push([d.point([.107*a,2.37,.26]),.22,hue,wake*.43]);
        }
      });
    }
  }

  function stage(s,shot,ms,t,low,aspect){
    const id=shot.id,gate=shot.set==='gate',haunted=id==='outro-true-ambush';
    s.begin('transparent',camera(shot,low&&id==='cast'?cue.split:ms,aspect),t);
    s.palette={...s.palette,transparent:false};
    s.lightCampaign('witch',[0,2,1],.44);
    const look=s.roomLight;
    look.sky='#1a193a';look.mist=gate?'#91719b':'#513660';
    look.tint=[.78,.81,1.11];look.lift=[.012,.015,.052];
    look.origins.set([-3.34,1.34,-.82,12,3.34,1.34,-.82,12,0,4,-3,26,0,1.86,1.56,8]);
    look.colors.set([1,.42,.12,2.32,1,.52,.23,2.27,.36,.62,1,1.62,1,.78,.62,.38]);
    const hush=id==='cast'?between(ms,cue.fire,cue.vanish,cue.awaken,cue.settled+460):0;
    if(hush)s.spotlight({x:0,y:.18,z:.54,size:2.38},.84*hush);
    else if(haunted){
      s.spotlight({x:0,y:.6,z:.49,size:1.94},.49);
      look.origins.set([-2.12,3.42,-.95,6,2.12,3.42,-.95,6],0);
      look.colors.set([1,.21,.18,.83,.18,.68,1,.76],0);
    }
    const d=s.ink,fx={beams:[],glows:[]};
    d.stamp(gate?'moon-gate':'moon-court',shape=>hall(shape,gate));
    if(id==='cast'){
      fx.isolate=between(ms,cue.split+450,cue.vanish,cue.flight,cue.awaken);
      if(fx.isolate){
        // Fade only the stamped court, including emissive lantern glass, before adding actors.
        const v=d.data;
        for(let k=0;k<v.length;k+=12){
          const dim=fx.isolate*ease(v[k+1],.08,1.05);
          v[k+6]=mix(v[k+6],.052,dim);
          v[k+7]=mix(v[k+7],.035,dim);
          v[k+8]=mix(v[k+8],.102,dim);
          v[k+9]=mix(v[k+9],.95,dim);
        }
      }
    }
    if(gate)doors(d,id==='mage'?.18+.82*ease(ms,0,2140):.18*ease(ms,720,2400));
    if(!haunted)for(const [x,y,z] of lamps){
      const heat=(.55+.06*sin(t*6+x))*(1-hush);
      fx.glows.push([[x,y,z],1.27,'#ff923c',heat],[[x,y-1.15,z],1.02,'#ffaf55',heat*.53]);
    }
    if(haunted)ambush(s,ms,t,fx);
    else if(!gate&&shot.set!=='reveal'){
      const anchors=witch(s,shot,ms,t,low);
      if(id==='cast')reverse(s,ms,t,low,anchors,fx);
      if(id==='witch-taunt')fx.glows.push([anchors.hands[0],.65,'#ff97fe',.58]);
    }
    if(!['cast','throne','witch-taunt'].includes(id))leads(s,shot,ms,t,low);
    return fx;
  }

  function glow(c,x,y,r,hue,alpha){
    if(r<=0||alpha<=0)return;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,hue);g.addColorStop(.34,hue+'6b');g.addColorStop(1,hue+'00');
    c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=1;
  }
  function finish(canvas,s,shot,ms,t,low,fx){
    const c=canvas.getContext('2d'),{width:w,height:h}=canvas;
    c.save();c.globalCompositeOperation='screen';
    for(const [point,r,hue,a] of fx.glows){
      const p=s.project(point);
      if(p.visible&&p.depth>1)glow(c,p.x,p.y,h*s.lens*r/(2*p.depth),hue,a);
    }
    for(const [start,end,u,a] of fx.beams){
      const p=s.project(start),q=s.project(end);
      c.beginPath();c.moveTo(p.x,p.y);
      for(let i=1;i<=28;i++){
        const v=u*i/28;
        c.lineTo(mix(p.x,q.x,v),mix(p.y,q.y,v)-h*sin(v*PI)*(.104+.012*sin(39*v-31*t)));
      }
      c.lineCap='round';
      for(const [width,color] of [[.091,'#da35ff32'],[.041,'#ff77ffaa'],[.016,'#ffdafd'],[.006,'#ffffff']]){
        c.lineWidth=h*width;c.strokeStyle=color;c.globalAlpha=a;c.stroke();
      }
      c.globalAlpha=1;
    }
    const haunted=shot.id==='outro-true-ambush';
    for(let i=0;i<36;i++){
      const x=w*((.12*sin(t*.41+i)+i*.618+1)%1),y=h*(1-(i*.394+t*.065)%1);
      const r=h*(.0014+.001*sin(i+t*3));
      c.fillStyle=i%3?'#ffca84bc':'#b6e5ffcf';c.fillRect(x-r,y-r,r*2,r*2);
      if(i%5===0)glow(c,x,y,r*8,'#ffc791',.52);
    }
    for(let i=0;i<14;i++){
      const v=(i*.394+t*.058)%1,x=w*(.5+(i%2?1:-1)*(.34+.14*sin(i*3.1+t*.52)));
      const y=h*v,r=h*(.004+i%4*.0016),a=t*1.48+i*2.1;
      c.save();c.translate(x,y);c.transform(cos(a),sin(a),-sin(a),cos(a),0,0);
      c.fillStyle=i%3?'#ffd895b0':'#aabfffa6';
      c.beginPath();c.moveTo(-r,0);c.lineTo(0,-.47*r);c.lineTo(r,0);c.lineTo(.24*r,.21*r);c.fill();c.restore();
    }
    for(const side of sides){
      const x=w*(side>0?.92:.08)+h*.09*sin(t*.46+side);
      c.save();c.globalAlpha=1-(fx.isolate??0);c.translate(x,0);c.transform(1,0,-.37,1,0,0);
      const sun=c.createLinearGradient(0,0,0,h*.93);
      sun.addColorStop(0,'#80b4ff51');sun.addColorStop(1,'#7a92fd00');c.fillStyle=sun;
      for(const [l,r] of [[-.24,-.22],[-.19,-.047],[0,.04],[.068,.076]]){
        c.beginPath();c.moveTo(l*h,0);c.lineTo(r*h,0);c.lineTo(r*h*1.57,h);c.lineTo(l*h*1.57,h);c.fill();
      }
      c.restore();
      if(w>h)for(let k=0;k<4;k++){
        const x=side>0?w:0,y=h*(.33+k*.18+.052*sin(t*.74+k+side));
        glow(c,x+h*side*(-.045+.087*cos(t*.44+k)),y,h*(.05+.07*(k%3)),'#ff9a49',.56);
      }
    }
    if(shot.id==='cast'&&!low){
      c.globalAlpha=.24*between(ms,cue.impact-20,cue.impact+50,cue.impact+60,cue.split+160);
      c.fillStyle='#ffd4ff';c.fillRect(0,0,w,h);
    }
    if(haunted){
      const part=ease(ms,1230,2860);
      c.globalCompositeOperation='source-over';
      for(const side of sides)glow(c,w*(.5+side*(.24+.52*part)),h*.24,h*1.23,'#0c0619',1-part);
    }
    c.restore();
  }

  function draw(canvas,shot,ms,setTime,low){
    const {width:w,height:h}=canvas,engine=window.Hell3D;
    const {scene:s}=engine.buffer(w,h,window.HellDisplay?.scale(w,h)??1);
    const t=low?0:setTime*.001;
    let fx;
    if(shot.set==='five'||shot.set==='clink'){
      engine.poster(canvas,shot.set,t,{pieces:shot.pieces,low,speaker:shot.role==='sword'?0:1,beat:shot.hit?(ms-shot.hit)*.001:-3});
      fx={beams:[],glows:sides.map(side=>[[side*4.75,1.16,-3.8],1.98,'#ff9b42',.7])};
    }else{
      fx=stage(s,shot,ms,t,low,w/h);
      s.end();
      canvas.getContext('2d').drawImage(s.canvas,0,0,w,h);
    }
    finish(canvas,s,shot,ms,t,low,fx);
  }
  function still(shot,ms){
    if(shot.id==='cast'){
      if(ms<cue.fire)return cue.fire-1;
      if(ms<cue.split)return cue.impact;
      if(ms<cue.vanish)return cue.split+445;
      if(ms<recognize)return cue.vanish;
      if(ms<cue.spawn)return recognize;
      if(ms<cue.flight)return cue.flight-75;
      if(ms<cue.awaken)return cue.flight;
      return cue.settled;
    }
    if(shot.id==='outro-true-ambush')return 3300;
    if(shot.id==='outro-witch-flee')return 1690;
    return shot.hit??shot.dwell*.54;
  }
  window.HellMoonStage=Object.freeze({draw,still});
})();
