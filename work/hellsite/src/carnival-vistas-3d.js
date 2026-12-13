(() => {
  'use strict';
  const rooms=window.HellBranchGames3D,props={};
  rooms.collectProps((name,draw)=>{props[name]=draw;});
  rooms.registerSuccess(({W,c,roles,glow,unit,smooth,breathe,contact,reduced,poseFor,stamp,arc,
    floorRing,gem,spark,shards,luckyStar})=>{
    const TAU=Math.PI*2;
    const mix=(a,b,k)=>a+(b-a)*k;
    const star=(d,[x,y,z],r,tint,spin=0)=>d.group({x,y,z,rx:Math.PI/2},()=>luckyStar(d,0,0,0,r,tint,spin));
    function prop(d,name,[x,y,z],scale,rz=0,ry=0,rx=0){
      d.group({x,y,z,rx,ry,rz,sx:scale,sy:scale,sz:scale},()=>props[name]({ink:d}));
    }
    function stream(d,a,b,t,color){
      d.line([a,b],.027,glow(color),5);
      for(let j=0;j<5;j++){
        const k=(t*1.32+j/5)%1;
        spark(d,a.map((v,i)=>mix(v,b[i],k)),.032+.046*Math.sin(Math.PI*k),c.cream);
      }
    }
    const sides=[-1,1];
    function podium(d,x,z,r,base,trim){
      d.tube([x,-.72,z],[x,-.11,z],r*.74,r,base,12);
      d.tube([x,-.11,z],[x,.02,z],r,r,trim,12);
      d.tube([x,.02,z],[x,.047,z],r*.92,r*.92,base,12);
    }
    function cloud(d,x,y,z,r,tint){
      for(const k of [-1,0,1])d.ball(x+k*r*.69,y+(k?0:r*.23),z,r*.79,r*(k?.41:.65),r*.73,tint,0);
    }
    function sky(d){
      d.box(0,3,-19,66,36,.28,glow('#386999',.45));
      d.ball(-10,8.2,-18,2.48,2.48,.31,glow('#ffeec7'),1);
      for(let j=-4;j<=4;j++){
        const x=j*4.31;
        d.tube([x,-8,-15],[x+1.6,2.4+2.77*Math.cos(j*2.1),-15],5.1,.21,'#547db1',6);
        cloud(d,x,1.6+Math.sin(4*j)*1.84,-11,1.85,'#82b9d7');
      }
      for(const sign of sides){
        const x=sign*8.12,z=-6.34;
        d.tube([x,-6,z],[x,1,z],.53,1.73,'#345783',7);
        for(let j=-1;j<=1;j++){
          const h=j?2.6:4.12,u=x+j*1.03;
          d.tube([u,.88,z],[u,h,z],.47,.51,'#9aaaec',8);
          d.tube([u,h,z],[u,h+1.21,z],.72,.04,'#794993',8);
          d.box(u,h-.53,z+.51,.16,.35,.035,glow(c.gold));
          spark(d,[u,h+1.23,z],.094,c.gold);
        }
      }
      podium(d,4.36,.7,1.64,'#3a6297',c.gold);
      for(let j=-4;j<=4;j++)cloud(d,j*1.82,-1.51+.33*Math.cos(j*3),1,1.38,'#8ac9e9');
      for(const sign of sides)cloud(d,sign*5.83,-.78,3.31,1.29,'#c2edff');
    }
    const liftFocus=s=>W([s.starX,350],s.starH+.53);
    function lift(d,s,t,low,sector){
      const [x,,z]=W([s.actors[0].x,350]),h=s.height+.12;
      const goal=liftFocus(s),[gx,gy]=goal;
      const color=s.ready?c.mint:c.gold;
      if(!sector){
        const climb=low?0:s.height;
        for(const k of sides){
          const bx=k*5.18+.32*breathe(t*.09),by=4.35-.73*climb+.33*breathe(t*.24+k*.17);
          d.ball(bx,by,-4.21,.93,1.09,.91,k===1?'#fa9880':'#a994fc',1);
          d.tube([bx,by-.58,-4.21],[bx,by+.06,-4.21],.83,.99,'#ffcb83',10);
          for(const side of sides)d.box(bx+side*.23,by-1.15,-4.21,.033,.59,.033,c.brass,0,0,-side*.21);
          d.box(bx,by-1.5,-4.21,.56,.42,.43,c.oak);
        }
        for(let j=0;j<5;j++)cloud(d,-8.5+j*4.21,2.78*(j%2)-climb*1.14+.17*breathe(t*.16+j*.22),
          -3.01,1.16,'#6194ba');
      }
      const deckY=gy-.4;
      d.box(gx,deckY,z,2.44,.125,.22,c.ink);
      d.box(gx,deckY,z+.13,2.34,.058,.041,glow(color));
      if(!s.ready){
        star(d,[gx,gy,z-.3],.74,c.ink);
        star(d,[gx,gy,z-.19],.58,c.gold);
        for(const k of sides)d.ball(gx+.086*k,gy+.035,z-.09,.038,.068,.04,c.ink,0);
      }
      for(const k of sides)star(d,[gx+1.18*k,deckY,z+.19],s.ready?.35:.19,color,.1*breathe(t));
      if(s.wind)stream(d,[4.36,.86,z],[x,0,z],t,c.ice);
      for(let i=0;i<4;i++){
        const k=(i/4+t*.83)%1;
        if(s.wind||s.locked)d.ring(x,.09+k*h,z,.48+.39*k,.028,glow(c.ice,1-k*.6),'xz',18);
      }
      d.tube([x,h-.26,z],[x,h,z],.64,.98,'#365895',12);
      d.ring(x,h,z,.96,.064,glow(s.locked?c.gold:c.ice),'xz',12);
      for(const k of sides)for(let j=0;j<3;j++)
        d.ball(x+k*(.84+.17*j),h-.11+j*.095,z,.34-.041*j,.093,.22,'#cfedff',0);
      if(s.charge){
        d.box(x,h-.22,z+.92,1.78,.19,.09,c.ink);
        d.box(x-.84*(1-s.charge),h-.22,z+1,1.68*s.charge,.104,.05,glow(c.mint));
      }
      if(!low&&s.wind)for(let j=0;j<7;j++){
        const k=(.71*t+j*.38)%1;
        gem(d,[x+Math.cos(j*2.4)*1.27,(h+1.48)*k-.75,z+Math.sin(j*2.4)*.79],.075,glow(c.cream));
      }
    }

    const poleTint=sign=>sign===1?'#ff7e82':'#80d9ff';
    function polarity(d,x,y,z,sign,r,lit){
      d.tube([x,y,z-.07],[x,y,z],r,r,c.ink,12);
      const tint=glow(poleTint(sign),lit?1:.45);
      d.ring(x,y,z,r,.047,tint,'xy',12);
      d.box(x,y,z+.03,r*1.31,r*.31,.05,tint);
      if(sign>0)d.box(x,y,z+.04,r*.31,r*1.31,.05,tint);
    }
    const trackX=z=>1.32*Math.sin(z*.48);
    const trackYaw=z=>Math.atan(1.32*.48*Math.cos(z*.48));
    const trackZ=k=>-2.1+4.12*k;
    function station(d){
      d.box(0,-1.54,-3,108,.32,36,'#24283d');
      d.box(0,3.22,-12,108,16,.51,'#3b4768');
      d.tube([0,0,-11.69],[0,0,-11.53],4.62,4.62,c.ink,16);
      d.ring(0,0,-11.46,4.54,.16,c.brass,'xy',18);
      for(let j=0;j<=10;j++)spark(d,[4.54*Math.cos(j*.314),4.54*Math.sin(j*.314),-11.25],.139,c.gold);
      for(const sign of sides){
        const x=sign*4.56;
        podium(d,x,1.66,1.91,'#424879',roles[Number(sign>0)]);
        for(let i=0;i<5;i++){
          const z=4.21-3.2*i,u=sign*7.46;
          d.box(u,1.22,z,.49,5.4,.53,'#844945');
          d.box(u,3.41,z,.93,.24,.81,c.brass);
          d.box(u-sign*.58,2.04,z,.22,2.14,.3,'#9b6261',0,0,-sign*.57);
          d.box(u,1.14,z+.3,.115,1.81,.08,glow(c.amber));
          d.ball(u,3.94,z,.31,.42,.31,glow(c.gold),0);
        }
        d.box(sign*7.53,3.44,-3,.63,.39,16.61,'#913e57');
      }
      const rail=[[],[]];
      for(let j=0;j<=24;j++){
        const z=j*.74-11.3,x=trackX(z),yaw=trackYaw(z);
        d.box(x,-.64,z,2.63,1.05,.99,'#414365',0,yaw);
        d.box(x,-.029,z,2.5,.165,.31,c.oak,0,yaw);
        sides.forEach((sign,i)=>rail[i].push([x+sign*.79,.15,z]));
      }
      for(const path of rail){
        d.line(path,.14,c.iron,5);
        d.line(path.map(([x,y,z])=>[x,y+.12,z]),.056,glow(c.ice),4);
      }
    }
    function railFocus(s){
      const z=trackZ(s.charge);
      return [trackX(z),1.26,z];
    }
    function rail(d,s,t,low,sector){
      const [x,h,z]=railFocus(s);
      if(sector){
        for(const sign of sides){
          const line=Array.from({length:10},(_,j)=>[trackX(j*.6-2.7)+sign*.79,.15,j*.6-2.7]);
          d.line(line,.11,c.silver,5);
        }
      }
      s.gates.forEach((sign,j)=>{
        const gz=trackZ((j+1)/s.gates.length),gx=trackX(gz);
        const current=j===s.index,tint=j<s.index?c.mint:poleTint(sign);
        for(const k of sides){
          const u=gx+k*(sector?1.14:1.56);
          d.tube([u,.04,gz],[u,current?1.69:.5,gz],.165,.115,tint,8);
          if(current&&k===(gx<0?1:-1))polarity(d,u,1.75,gz,sign,.472,true);
          else spark(d,[u,current?1.69:.5,gz],.151,tint);
        }
        d.box(gx,.22,gz,3.11,.073,.154,glow(tint,current?1:.42));
      });
      const bob=low?0:breathe(t*1.43)*.053;
      d.group({x,z,ry:trackYaw(z)},()=>{
        d.box(0,.55,0,1.81,.52,1.33,'#a53852');
        d.box(0,.839,0,1.94,.12,1.43,c.amber);
        for(const k of sides)for(const side of sides)
          d.tube([k*.72,.41,side*.42],[k*.99,.41,side*.42],.22,.22,c.iron,8);
        prop(d,'chick',[0,.9+bob,0],1.64,bob*2);
        polarity(d,0,.59,.82,s.pole,.383,true);
        for(const k of sides)spark(d,[k*.69,.57,.71],.099,s.ready&&s.wandHeld?c.mint:c.gold);
        if(s.ready){
          d.ring(0,.59,.9,.486,.047,c.ink,'xy',20);
          if(s.travel)arc(d,[0,.59,.93],.486,Math.PI/2,Math.PI/2-TAU*s.travel,.055,glow(c.mint),'xy');
        }
      });
      if(s.ready&&s.pull)stream(d,[sector?-2.53:-4.56,1.04,1.71],[x-.48,.83,z],t,poleTint(s.pole));
      if(s.ready&&s.wandHeld)stream(d,[sector?2.72:4.56,1.04,1.72],[x+.69,.83,z],t,c.mint);
      const change=s.elapsed-(s.switchedAt??-9);
      if(!low&&change<.46)shards(d,[x,h,z],change/.46,poleTint(s.pole));
    }

    function opera(d){
      d.tube([0,-.5,0],[0,.02,0],6.92,6.92,'#312343',28);
      d.ring(0,.05,0,6.6,.059,c.brass,'xz',28);
      for(const sign of sides){
        podium(d,sign*4.59,1.46,1.77,'#7e365b',roles[Number(sign>0)]);
        for(let i=0;i<7;i++){
          const x=sign*(2.78+i*.62),h=3.15+Math.sin(i*.53)*2.19,z=-4.83+i*.29;
          d.tube([x,.02,z],[x,h,z],.272,.256,i%2?'#b4857d':'#7e609d',8);
          d.tube([x,h-.23,z],[x,h,z],.28,.33,c.brass,8);
          d.box(x,h-.61,z+.25,.23,.23,.051,c.ink);
        }
      }
      d.ring(0,1.55,-5.34,2.68,.11,c.brass,'xy',24);
      for(let j=0;j<13;j++){
        const a=j*TAU/24;
        spark(d,[2.68*Math.cos(a),1.55+2.68*Math.sin(a),-5.21],.093,c.gold);
      }
      for(let i=-4;i<=4;i++)d.box(i*.87,.092,3.23-i*i*.043,.829,.16,1.21,'#ead5c6');
      for(let i=-4;i<4;i++)if(i%3)d.box((i+.5)*.87,.234,2.93-i*i*.043,.34,.18,.78,c.ink);
    }
    const noteX=(s,j)=>(j-(s.notes.length-1)/2)*1.38;
    const currentNote=s=>s.preview<s.notes.length?Math.max(0,s.preview):Math.min(s.notes.length-1,s.note);
    const echoFocus=s=>[noteX(s,currentNote(s)),2.05,-.4];
    function choir(d,s,t,low,sector){
      const now=currentNote(s);
      if(!sector)for(let j=-8;j<=8;j++){
        const amp=.17+.39*(.5+.5*breathe(t*1.14+j*.17))*(s.ready?1:.53);
        d.box(j*.54,.11+amp*.5,4.24-j*j*.013,.38,amp,.32,glow(roles[Number(j>0)],.58));
      }
      s.notes.forEach((seat,j)=>{
        const x=noteX(s,j),color=roles[seat],lit=j===now&&(s.ready||s.preview<s.notes.length);
        const played=j<s.note;
        const bounce=low?0:.084*breathe(t*.8+j*.21);
        const h=1.46+bounce+(lit?.61:0);
        const r=lit?.615:.462;
        contact(d,x,-.4,.41);
        d.tube([x,.04,-.4],[x,.34,-.4],.58,.54,played?c.mint:'#68588c',10);
        d.ring(x,.36,-.4,.54,.062,glow(color),'xz',12);
        d.tube([x,h,-.62],[x,h,-.51],r+.092,r+.092,c.ink,16);
        d.ring(x,h,-.4,r+.085,lit?.067:.031,glow(color,lit?1:.57),'xy',20);
        prop(d,'prop_ghost',[x,h,-.4],r*2.51,bounce);
        for(const k of seat?sides:[0])d.box(x+.124*k,h+r+.074,-.26,.142,.345,.11,glow(color));
        if(played)star(d,[x,.66,.02],.21,c.gold);
        if(lit){
          star(d,[x,h+1.14,-.4],.322,color,.22*bounce);
          if(s.ready)arc(d,[x,h,-.4],.814,Math.PI/2,Math.PI/2+TAU*unit((s.clock-s.beatAt)/.67),.049,glow(c.cream),'xy');
        }
      });
      if(s.note){
        const seat=s.notes[s.note-1],a=s.actors[seat],age=s.elapsed-(a.firedAt??-9);
        if(age<.42){
          const p=[noteX(s,s.note-1),1.48,-.4];
          stream(d,sector?W([a.x,a.y],1.1):[seat?4.59:-4.59,1.12,1.46],p,t,roles[seat]);
          shards(d,p,age/.42,roles[seat]);
        }
      }
    }

    function falls(d){
      d.box(0,1,-12.4,128,38,.9,'#143345');
      d.box(0,-6.5,0,128,.5,46,'#289599');
      for(const side of sides){
        for(let j=0;j<6;j++){
          const x=side*(7.69+.67*Math.cos(j*2.34)),z=3.7-j*2.61,h=1.21+j*.93;
          d.tube([x,-7,z],[x,h,z],2.31,1.67,j%2?'#255261':'#244256',7);
          d.tube([x,h-.26,z],[x,h+.16,z],1.79,1.62,'#3d946a',7);
          for(const k of sides)d.ball(x+side*k*.92,h+.19,z,.82,.44,.73,'#68b976',0);
        }
        for(let j=0;j<4;j++){
          const x=side*(1.15+j*1.46),z=-9.32+Math.cos(j*2)*.69;
          d.box(x,0,z,1.58,23,.5,j%2?'#276a85':'#317b91');
          d.box(x+.51,0,z+.31,.18,23,.08,'#63abaf');
        }
      }
      podium(d,-4.25,1.27,1.61,'#265759','#89c86c');
      for(let i=0;i<6;i++){
        const x=-4.25+1.27*Math.cos(i*1.05),z=1.27+Math.sin(i*1.05);
        d.ball(x,0,z,.46,.21,.34,'#70af57',0);
        d.ball(x,.18,z,.144,.14,.144,i%2?c.rose:c.gold,0);
      }
    }
    const duckPoint=(x,k)=>W([x-65,277],4.16-4.04*k);
    const diveFocus=s=>duckPoint(s.actors[1].x,s.descent);
    const glideX=s=>4.93+(s.actors[1].x-554)/209;
    function dive(d,s,t,low,sector){
      if(!sector){
        cloud(d,glideX(s),-.43,1.14,1.05,'#93dfda');
        for(let j=0;j<16;j++){
          const k=(t*.57+j*.331)%1;
          d.box(-6.21+j*.82,8.2-14*k,-7.96,.062,.77+j%3,.08,'#6ebec8');
        }
        for(const sign of sides)for(let j=0;j<4;j++){
          const x=sign*(5.86+.46*Math.cos(j*2)),y=-6.86+j*3.61+(low?0:s.descent*5.7),z=j%2?-.96:2.83;
          d.tube([x+sign*2,y-.73,z],[x,y,z],.32,.107,'#3d6350',6);
          for(const k of sides)d.ball(x+k*.36,y+.21,z,.7,.45,.58,k>0?'#459e7b':'#68bd78',0);
        }
      }
      for(let j=s.cuts;j<s.vines.length;j++){
        const [x,h,z]=duckPoint(s.vines[j],.36+.45*j),color=s.ready?c.mint:c.gold;
        const bright=j===s.cuts;
        for(const side of [-1,1]){
          const edge=side===1?5.5:-3.55;
          d.line([[edge,h+.13,z],[x+side*1.72,h-.1,z],[x+side*.97,h,z]],.069,'#419a85',6);
          for(let i=0;i<3;i++){
            const u=mix(x+side*.94,edge,(i+.5)/3);
            d.ball(u,h-.098,z,.187,.155,.079,i%2?'#72cf92':'#3e9988',0);
          }
        }
        d.ring(x,h,z,.97,bright?.081:.031,glow(bright?color:'#67a2a1'),'xy',20);
        if(bright)star(d,[x,h,z-.1],.47,color,.1*breathe(t*.65));
      }
      const [x,h,z]=diveFocus(s),fall=s.flash?smooth((s.elapsed-s.scoredAt)/.67):0;
      const y=mix(h,.37,fall);
      const sway=low?0:.127*breathe(t*.74);
      prop(d,'duck',[x,y-.46,z+.36],1.36,sway);
      const span=s.open?1.26:.59,peak=y+(s.open?1.48:1.13);
      for(const sign of sides)d.line([[x+sign*.38,y+.01,z+.3],[x+sign*span,peak-.41,z+.2]],.027,c.cream,5);
      d.group({x,y:peak,z:z+.2,rz:sway*.47,sx:span,sz:span},()=>{
        for(let i=0;i<10;i++){
          const point=(j,r,h)=>[r*Math.cos(TAU*j/10),h,r*Math.sin(TAU*j/10)];
          d.mesh([[0,.13,0],point(i,.67,0),point(i+1,.67,0),point(i,1,-.42),point(i+1,1,-.42)],
            [[0,2,1],[1,2,4,3]],i%2?c.cream:s.open?'#ff6469':'#cf7149');
          d.ball(...point(i+.5,.94,-.414),.29,.119,.21,i%2?c.cream:c.rose,0);
        }
        spark(d,[0,.16,0],.114,c.gold);
      });
      if(s.open&&!sector)stream(d,[glideX(s),1.22,1.14],[x+span,peak-.4,z+.2],t,c.mint);
      const age=s.elapsed-(s.actors[0].firedAt??-9);
      if(age<.44){
        stream(d,[-4.13,1.01,1.12],[x,y,z],t,c.gold);
        shards(d,[x,y,z],age/.44,c.mint,12,1.57);
      }
      if(!low&&!s.open)for(let i=0;i<10;i++){
        const u=(t*1.7+i*.61)%1;
        d.box(x+(i%2?1:-1)*(.87+.15*(i%4)),y-.67+u*2.53,z+.23,.035,.31,.027,glow(c.ice,.67));
      }
    }

    function bakery(d){
      d.box(0,1,-9,144,23,.33,'#723d61');
      d.box(0,-2.42,0,144,.3,30,'#56334c');
      for(let j=-10;j<=10;j++){
        const x=1.21*j,icing=j%2?'#ff7b87':'#ffdda8';
        d.box(x,5.46,-5.58,1.216,.22,3.38,icing,.38);
        d.tube([x,4.82,-4.16],[x,4.82,-3.97],.606,.606,icing,10);
        d.box(x,5.29,-4.13,1.21,.82,.26,icing);
      }
      for(let j=-2;j<=1;j++){
        const x=j*4.51;
        d.box(x,1.97,-7.83,4.42,4.21,.31,'#422b49');
        for(let k=0;k<2;k++){
          const h=.61+k*1.75;
          d.box(x,h,-7.11,4.42,.18,1.29,'#c3776b');
          for(const i of sides){
            const u=x+i*.94,shade=[c.lilac,c.mint,c.rose][(i+k+1)%3];
            d.ball(u,h+.45,-6.95,.79,.43,.78,shade,0);
            d.tube([u,h+.43,-6.95],[u,h+.57,-6.95],.76,.76,c.cream,8);
            d.ball(u,h+.58,-6.95,.79,.45,.78,shade,0);
          }
        }
      }
      d.group({sz:.51},()=>{
        const layers=['#723c45','#e19762','#ffe6b6','#ee7b83','#ac5850','#ffdeb3'];
        layers.forEach((tint,i)=>d.tube([0,-2.09+i*.35,0],[0,-1.74+i*.35,0],7.33,7.33,tint,32));
        d.tube([0,.012,0],[0,.036,0],6.94,6.94,'#ad6665',32);
        d.ring(0,.042,0,6.82,.081,c.cream,'xz',32);
      });
      for(let j=0;j<20;j++){
        const a=TAU*j/20,x=Math.cos(a)*7.19,z=Math.sin(a)*3.7;
        d.ball(x,-.21,z,1.23,.48,.62,'#ffe3c9',0);
        if(!(j%2)){
          d.ball(x,.18,z,.33,.36,.34,'#f24563',0);
          d.tube([x,.44,z],[x+.13,.77,z],.057,.031,'#468637',5);
        }
      }
    }
    function rallyFocus(s,air=s.air){
      const out=s.pass==='out',back=s.pass==='back',k=unit(air);
      const x=s.pass==='serve'?s.actors[0].x:out?mix(s.start,s.lanes[1],k):
        back?mix(s.lanes[1],s.lanes[0],k):s.lanes[1];
      const h=2.47+1.69*Math.sin(k*Math.PI)-2.8*Math.max(0,air-1);
      return W([x,362],h);
    }
    function rally(d,s,t,low){
      const p=rallyFocus(s),[x,y,z]=p,flight=s.pass==='out'||s.pass==='back';
      const spin=low||!flight?0:s.air*TAU*(s.pass==='back'?-1:1);
      prop(d,'prop_pancake',p,1.26,spin,t*.53,.38);
      if(flight){
        contact(d,x,z,.48);
        const seat=s.pass==='out'?1:0,point=[s.lanes[seat],350];
        const [tx,,tz]=W(point);
        floorRing(d,point,1.04,.057,roles[seat]);
        luckyStar(d,tx,.097,tz,.91,roles[seat],t*.6);
        if(!low)for(let i=1;i<=5;i++){
          const k=s.air-i*.019;
          if(k<=0)continue;
          spark(d,rallyFocus(s,k),.173-i*.024,i%2?c.gold:c.cream);
        }
      }
      if(s.pass==='catch'){
        d.ring(...p,.79,.04,c.ink,'xy',24);
        arc(d,p,.79,Math.PI/2,Math.PI/2-TAU*s.catchTime,.062,glow(c.mint),'xy');
      }
      for(const side of [-1,1]){
        d.box(0,.64,side*2.11,.161,1.23,.161,c.rose);
        for(let j=0;j<4;j++)d.box(0,.19+j*.27,side*2.11,.18,.094,.175,c.cream,0,0,.27);
        d.ball(0,1.36,side*2.11,.23,.24,.22,'#ff465c',0);
      }
      for(let i=1;i<=4;i++)d.box(0,.24*i,0,.033,.053,4.2,c.cream);
    }

    function room(stage,light,colors,draw,focus,line,camera){
      return {theme:stage===opera?'stage':'rail-side',room:light,colors,accent:colors[3],focus,line,camera,
        sign(d){star(d,[0,0,.04],.39,colors[3]);},
        scene(scene,data,live,add,sector=false){
          const {state:s}=data,d=scene.ink,low=reduced(),t=low?0:s.elapsed;
          if(!sector)stamp(d,s.branchId+'/vista',stage);
          draw(d,s,t,low,sector);
          if(s.flash){
            const u=unit((s.elapsed-s.scoredAt)/.86),[x,y,z]=focus(s);
            if(u<1)for(let i=0;i<8;i++){
              const a=i*TAU/8+u,r=low?.96:.59+1.51*smooth(u);
              star(d,[x+r*Math.cos(a),y+.39+r*.75*Math.sin(a),z+.45],.24*(1-u),i%2?c.gold:c.mint,a);
            }
          }
          return s.actors.map((a,i)=>{
            const riding=!i&&draw===lift;
            const fired=data.tools?.[i]?.fired??0;
            const lean=(i?1:-1)*(low?0:.139*fired+.04*breathe(t*.72+i));
            const pose=poseFor(data,i,{y:riding?s.height+.14:.071,ground:!riding,rz:lean,lowMotion:low,
              held:a.motion==='charge',action:Math.max(a.action,fired),squash:low?0:.069*fired});
            if(!sector){
              pose.size*=draw===rally||riding?1.21:1.39;
              if(draw===rail){pose.x=i?4.56:-4.56;pose.z=1.66;}
              if(draw===choir){pose.x=i?4.59:-4.59;pose.z=1.46;}
              if(draw===dive&&i){pose.x=glideX(s);pose.z=1.14;}
            }
            return pose;
          });
        }};
    }
    return {
      starLift:room(sky,'mine',['#294763','#4c85aa',c.ice,c.gold],lift,liftFocus,
        s=>s.locked?'고정 '+Math.floor(s.charge*100)+'%':s.ready?'방패 고정!':'별 높이에 맞춰요',
        ({state:s},low,tall)=>{
          const pan=low?0:(s.actors[0].x-410)/234,rise=low?0:s.height;
          return {eye:[pan,1.04+.34*rise,17.4],target:[.42*pan,1.58+.31*rise+.17*tall,0],fov:28};
        }),
      poleRail:room(station,'mine',['#362f55','#76547f','#ffac83',c.ice],rail,railFocus,
        s=>s.ready?(s.wandHeld?'같은 극! 함께 꾹!':'지팡이로 전력 유지!'):
          s.pull||s.wandHeld?'둘 다 놓아요!':'지팡이로 극 전환!',
        ({state:s},low,tall)=>{
          const travel=low?.5:s.charge,pan=trackX(trackZ(travel));
          return {eye:[-.86*pan,7.92-1.71*travel,11.63+2.52*travel],
            target:[.32*pan,.94+.15*tall,-1.53+1.98*travel],fov:32};
        }),
      booEcho:room(opera,'witch',['#372343','#704973',c.lilac,c.mint],choir,echoFocus,
        s=>s.preview<s.notes.length?'순서를 들어요':s.ready?(s.notes[s.note]?'2P 쿵!':'1P 쿵!'):'다음 박자 준비',
        ({state:s},low,tall)=>({eye:[0,4.21,18.7],target:[0,1.38+.18*tall,0],fov:low?27:27-1.3*s.charge})),
      duckDive:room(falls,'prison',['#214863','#317f91','#85d2cb',c.mint],dive,diveFocus,
        s=>s.ready?'덩굴을 베요!':s.open?'별 안으로 이동':'덩굴 앞에서 펴요',
        ({state:s},low,tall)=>{
          const drop=low?0:.5-s.descent;
          return {eye:[-4.21,8.65+3.22*drop,14.86],target:[0,1.92+1.96*drop+.18*tall,0],fov:32};
        }),
      cakeRally:room(bakery,'forge',['#62354b','#b85a6a','#ffe0ab',c.amber],rally,rallyFocus,
        s=>s.pass==='serve'?'톡! 서브':s.pass==='out'?'우산으로 받아요':s.pass==='back'?'한 번 더 쳐요!':s.ready?'놓아서 반사!':'반동 모으기',
        ({state:s},low,tall)=>{
          const pan=low?0:rallyFocus(s)[0]*.13;
          return {eye:[7.91+pan,6.88,15.3],target:[pan,1.63+.17*tall,0],fov:30};
        }),
    };
  });
})();
