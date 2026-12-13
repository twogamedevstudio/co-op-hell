(() => {
  'use strict';
  const TAU=Math.PI*2,crimson='#ff536e',curse='#c466ff';
  window.HellBranchGames3D.registerSuccess(({W,c,roles,glow,unit,smooth,breathe,contact,reduced,poseFor,stamp,arc,disc,floorRing,
    gem,spark,shards,luckyStar,guide})=>{
    const at=a=>[a.x,a.y];
    const blend=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
    const out=k=>1-(1-unit(k))**3;
    const spectrum=[c.ice,c.mint,c.gold,c.rose,c.lilac];
    function glint(d,[x,y,z],r,color){
      d.ball(x,y,z,r*.21,r,r*.19,glow(color,1),0);
      d.ball(x,y,z,r*.73,r*.16,r*.19,glow(c.cream,1),0);
    }
    function bolt(d,start,end,color,t,width=.042){
      d.line([start,end],width,glow(color,1),6);
      for(let j=0;j<3;j++)spark(d,blend(start,end,(t*1.75+j/3)%1),width*1.84,c.cream);
    }
    function meter(d,p,k,color,r=.81){
      d.ring(...p,r,.055,c.ink,'xy',28);
      if(k>0)arc(d,p,r,Math.PI/2,Math.PI/2-TAU*k,.051,glow(color,1),'xy');
    }
    function crest(d,point,r,i,t,lit){
      const [x,,z]=W(point),tint=roles[i],ink=glow(tint,lit?1:.64);
      disc(d,point,r,i?'#234456':'#684340');
      floorRing(d,point,r,.04,tint);
      d.group({x,y:.12,z,ry:i?-.65:.65},()=>{
        d.box(0,0,0,.065,.046,r*1.13,ink);
        if(i){
          d.box(0,0,-r*.52,.27,.06,.27,ink,0,.785);
          d.box(0,.04,-r*.52,.13,.05,.13,c.ink,0,.785);
        }else{
          d.box(0,0,r*.23,.57,.05,.08,ink);
          d.box(0,0,-r*.22,.17,.05,r*.75,ink);
          d.box(0,0,-r*.6,.13,.05,.13,ink,0,.785);
        }
      });
      for(let j=0;j<4;j++){
        const a=j*TAU/4+t*(i?1:-1);
        d.box(x+r*Math.cos(a),.13,z+r*Math.sin(a),.155,.07,.155,ink,0,.785-a);
      }
    }
    function portal(d,point,t,r,k){
      const p=W(point,.94);
      d.ring(...p,r,.056,glow(c.mint,1),'xy',24);
      for(let j=0;j<3;j++){
        const a=t*2.2+j*TAU/3;
        arc(d,p,r*.77,a,a+1.48,.037,glow(c.ice),'xy');
        arc(d,[p[0],p[1],p[2]-.13],r*.57,-a,-a+1.21,.052,glow(curse),'xy');
        glint(d,[p[0]+r*Math.cos(a),p[1]+r*Math.sin(a),p[2]],.143,c.cream);
      }
      if(k>0)meter(d,p,k,c.mint,r+.16);
    }
    function floor(d,id,colors){
      const [base,trim,light]=colors;
      stamp(d,id+'/tiles',p=>{
        for(let col=-6;col<=6;col++)for(let row=-2;row<=2;row++){
          const x=col*1.06,z=row*1.18;
          p.box(x,-.035,z,1.046,.096,1.166,(row+col)%2?base:'#292840');
          if((row*col)%3)p.box(x,.02,z,.09,.016,.09,trim,0,.785);
        }
        for(const sign of [-1,1]){
          p.box(0,.026,sign*2.86,13.55,.023,.045,light);
          p.box(sign*6.76,.026,0,.045,.023,5.76,light);
          for(let j=-2;j<=2;j++)p.box(j*2.56,.032,sign*2.86,.16,.025,.16,light,0,.785);
        }
      });
    }
    function setPiece(d,id,t,colors){
      const [base,trim,light,bulb]=colors;
      for(const sign of [-1,1]){
        const x=sign*5.23,z=-3.11;
        if(id==='bladePrism'){
          for(let j=-1;j<=1;j++){
            const y=1.2+j*.22;
            d.box(x+j*.69,y,z,.61,1.84,.11,trim,0,.18*sign);
            d.box(x+j*.69,y,z+.08,.49,1.66,.08,'#557fa0');
            d.box(x+j*.69,y+.13,z+.15,.48,.065,.04,glow(light),0,0,.5);
            gem(d,[x+j*.69,y+1.02,z],.133,glow(bulb));
          }
        }else if(id==='runeAnvil'){
          d.tube([x,0,z],[x,1,z],.54,.33,c.iron,8);
          d.tube([x,1,z],[x,1.36,z],.34,.68,c.brass,8);
          for(let j=-1;j<=1;j++){
            const h=.35+.08*breathe(t*(1.1+j*.14)+sign*.21+j*.37);
            d.tube([x+j*.27,1.34,z],[x+j*.31,1.51+h*(j?1:2),z],.27,.017,glow(j?c.lava:bulb),6);
          }
        }else if(id==='blinkSlash'){
          for(let j=0;j<3;j++)d.ring(x,1.22,z,.52+j*.22,.055,glow(j===1?light:trim),'xy',12);
          d.box(x,1.23,z,.62,.62,.13,glow(bulb),0,t*.7,.785);
        }else if(id==='meteorParry'){
          for(let j=0;j<7;j++){
            const h=.82+(j*5%7)*.22,tx=sign*(2.81+j*.56);
            d.box(tx,h/2,z,.53,h,.24,j%2?trim:base);
            d.box(tx,h-.18,z+.14,.115,.18,.035,glow(c.gold));
            d.tube([tx,h,z],[tx,h+.36,z],.336,.023,c.slate,4);
          }
          if(sign<0){
            d.ball(x,2.37,z,.59,.59,.12,glow(c.cream),1);
            d.ball(x+.2,2.53,z+.08,.53,.52,.14,base,1);
          }
        }else{
          for(let j=-1;j<=1;j++){
            const tx=x+j*.77;
            d.tube([tx,0,z],[tx,2.28,z],.24,.2,trim,8);
            for(const h of [.34,1.85,2.14])d.ring(tx,h,z,.24,.041,light,'xz',8);
            gem(d,[tx,2.5,z],.165,glow(j?bulb:light));
          }
        }
      }
    }
    function crystal(d,s,t,low){
      const p=W(s.target,1.13+(low?0:.072*breathe(t*.42))),color=s.ready?c.gold:s.blocked?crimson:c.mint;
      const [x,y,z]=p,q=s.charge;
      contact(d,x,z,.85);
      d.tube([x,.04,z],[x,.16,z],.68,.53,'#495273',8);
      d.ring(x,.17,z,.51,.029,glow(q>.5?c.gold:c.ice,.42+.58*q),'xz',8);
      if(s.flash){
        const age=unit((s.elapsed-s.scoredAt)/.79),flight=low?.28:out(age),fade=1-smooth(age);
        for(let j=0;j<(low?5:15);j++){
          const a=j*2.4,r=flight*(1.23+j%4*.31);
          d.group({x:x+r*Math.cos(a),y:y+flight*(.48+j%3*.48)-(low?0:age*age*2.3),
            z:z+r*Math.sin(a),rz:a+flight*3,ry:a},()=>gem(d,[0,0,0],(.09+.021*(j%3))*fade,glow(spectrum[j%5],1)));
        }
        return;
      }
      d.group({x,y,z,ry:t*1.15},()=>{
        gem(d,[0,0,0],.47,glow(s.ready?c.gold:'#9675e3',.79));
        for(const k of [-1,1])gem(d,[k*.41,-.19,0],.175,glow(s.ready?c.cream:c.ice));
        for(let j=0;j<4;j++){
          const a=j*TAU/4,dx=Math.cos(a)*.48,dz=Math.sin(a)*.48;
          if(q)d.line([[0,.81,0],[dx,0,dz],[0,-.81,0]],.029*q,glow(c.gold,.55+.45*q),4);
          const h=.54*breathe(t*.58+j*.25),k=1-Math.abs(h)/.81;
          glint(d,[dx*k,h,dz*k],(.115+.08*q)*k,spectrum[j]);
        }
      });
      meter(d,p,s.charge,color,.97);
      if(!s.ready){
        for(const point of s.shadows){
          const orb=W(point,1.11);
          contact(d,orb[0],orb[2],.38);
          d.ball(...orb,.34,.34,.34,c.ink,1);
          d.ring(...orb,s.shadowRadius/50,.04,glow(curse),'xy',16);
          for(const k of [-1,1])d.box(orb[0]+k*.115,orb[1],orb[2]+.32,.13,.061,.07,glow(crimson),0,0,k*.35);
        }
        floorRing(d,s.goals[1],.46,.041,c.mint);
        if(s.casting){
          const source=W(at(s.actors[1]),1.16);
          bolt(d,source,p,color,t,.066);
          d.ring(...source,.32,.035,glow(color),'xz',14);
        }
      }
    }
    function rune(d,s,t,low){
      const p=W(s.target,1.03+s.charge*.86);
      s.goals.forEach((pos,i)=>crest(d,pos,s.pad/50,i,t,i?s.casting:s.ready));
      stamp(d,'runeAnvil/altar',d=>{
        d.tube([0,.03,0],[0,.21,0],1.12,.98,'#4c384b',8);
        d.tube([0,.21,0],[0,.73,0],.69,.91,c.iron,8);
        d.ring(0,.74,0,.9,.05,glow(c.amber),'xz',8);
        for(const r of [1.23,1.59])d.ring(0,.057,0,r,.022,c.brass,'xz',32);
        for(let j=0;j<12;j++)d.group({ry:j*TAU/12},()=>{
          d.line([[-.087,.06,1.36],[0,.06,1.47],[.087,.06,1.36]],.021,glow(c.gold,.53),4);
          if(j%2===0)d.box(0,.06,1.37,.038,.028,.15,c.brass);
        });
        luckyStar(d,0,.77,0,.74,c.gold);
      });
      if(s.flash||s.delay){
        const k=s.delay?unit(1-s.delay):unit((s.elapsed-s.scoredAt)/.73),fade=1-smooth(k);
        if(!s.delay){
          const r=low?1.75:1+out(k)*2.39;
          d.ring(0,.15,0,r,.098*fade,glow(c.gold,1),'xz',36);
          if(!low)for(let j=0;j<8;j++)arc(d,[0,.18,0],r*.83,j*.785,j*.785+.54,.053*fade,glow(c.amber));
        }
        if(!low)shards(d,p,out(k),s.delay?crimson:c.gold,10,1.4,.12);
        return;
      }
      const r=.18+.32*s.charge;
      d.ball(...p,r,r,r,glow(s.ready?c.gold:c.lava),1);
      if(s.charge>0&&!low)for(let j=0;j<8;j++){
        const u=(t*.69+j*.381)%1,a=j*2.4+u*.85,reach=.83-.31*u;
        glint(d,[reach*Math.cos(a),.78+u*(p[1]-.46),reach*Math.sin(a)],
          .124*Math.sin(u*Math.PI)*s.charge,j%2?c.cream:c.gold);
      }
      if(s.casting)bolt(d,W(at(s.actors[1]),1.12),p,c.mint,t);
      if(!s.ready)meter(d,p,s.charge,s.raised?c.gold:c.mint,.71);
      if(s.raised){
        const hit=s.ready&&!low?1-smooth((s.timing-1)*s.converge/.32):0;
        d.ring(...p,.71+1.09*(1-unit(s.timing)),s.ready?.074+.044*hit:.047,glow(hit>.5?c.cream:c.gold,1),'xy',32);
        if(s.ready)for(const k of [-1,1])glint(d,[k*.71,p[1],.06],.17+.16*hit,c.cream);
      }
    }
    function knight(d,s,t,low){
      const [x,,z]=W(s.target);
      for(const o of s.trails){
        disc(d,o.point,s.curse/50,'#532458');
        floorRing(d,o.point,s.curse/50,.052,curse);
        const q=W(o.point,.12);
        luckyStar(d,...q,.51,crimson,t*.88);
      }
      if(s.flash){if(!low)shards(d,[x,.99,z],unit(s.elapsed-s.scoredAt),c.lilac,11,1.72,.13);return;}
      contact(d,x,z,.83);
      d.group({x,y:.12+(low?0:.055*breathe(t*.49)),z},()=>{
        for(let j=-1;j<=1;j++){
          const wind=low?0:breathe(t*.73+j*.14),tail=s.side*(.91+.16*wind);
          d.mesh([[0,1.12,j*.23],[s.side*.57,.89,j*.24],[tail,.11+.13*Math.abs(j)+.07*wind,j*.29-.08],
            [s.side*.18,.25,j*.23]],[[0,1,2,3],[3,2,1,0]],j?'#683783':'#9a4a9a');
        }
        d.tube([0,.04,0],[0,1.05,0],.58,.39,'#473370',8);
        d.ball(0,1.4,0,.54,.57,.52,c.iron,1);
        d.box(0,1.42,.406,.86,.29,.24,c.ink);
        for(const k of [-1,1]){
          d.box(k*.19,1.43,.54,.31,.092,.037,glow(crimson,1),0,0,k*.29);
          d.box(k*.16,1.43,.57,.17,.04,.024,glow('#ffe1ba',1),0,0,k*.29);
          d.tube([k*.32,1.64,0],[k*.66,2.19,0],.166,.01,c.silver,5);
          d.ball(k*.49,.94,.09,.305,.295,.33,c.bevel,0);
        }
        d.box(0,1.86,0,.22,.39,.28,glow(curse),0,0,.35);
        d.group({x:-s.side*.67,y:.88,z:.16,ry:-s.side*1.05},()=>{
          d.tube([0,0,0],[0,0,.18],.867,.854,c.silver,8);
          d.tube([0,0,.18],[0,0,.21],.714,.7,c.iron,8);
          d.ring(0,0,.21,.74,.038,c.brass,'xy',8);
          d.tube([0,0,.21],[0,0,.34],.48,.37,c.silver,4);
          d.tube([0,0,.34],[0,0,.39],.32,.23,glow(s.portal?c.mint:crimson),4);
          for(let j=0;j<4;j++)d.ball(.59*Math.cos(j*TAU/4),.59*Math.sin(j*TAU/4),.22,.065,.065,.05,c.gold,0);
        });
        const beat=low?0:breathe(t*.92);
        d.group({x:s.side*.72,y:1.02,z:.47,rx:-.46},()=>{
          d.box(0,0,0,.46,.46,.053,c.ink,0,0,.785);
          d.ring(0,0,.052,.315,.037,glow(c.gold,1),'xy',4);
          glint(d,[0,0,.095],.21+.05*beat,c.gold);
        });
      });
      const mid=s.side>0?0:Math.PI;
      arc(d,W(s.target,.16),1.78,mid-.64,mid+.64,.084,glow(c.mint));
      if(s.portal){
        portal(d,s.goals[1],t,.88,s.charge);
        crest(d,s.launch,s.pad/50,0,t,true);
        if(!s.flight)guide(d,[s.launch,s.goals[1]],c.gold,t,.18);
      }
      if(s.flight){
        const f=s.flight,from=W(f.k<.4?f.start:f.via,1),to=W(at(s.actors[0]),1);
        const tail=blend(from,to,low?.84:.18);
        d.tube(tail,to,.01,low?.06:.14,glow(c.gold,1),6);
        if(!low)for(const sign of [-1,1]){
          const path=[tail];
          for(let j=1;j<=8;j++){
            const k=j/8,p=blend(tail,to,k);
            p[1]+=.32*sign*Math.sin(k*Math.PI);p[2]+=.13*sign;
            path.push(p);
            if(j%2===0)glint(d,p,.14*k,c.gold);
          }
          d.line(path,.028,glow(sign>0?c.cream:c.amber),4);
        }
        portal(d,s.launch,t,.62,0);
      }
    }
    function meteor(d,s,t,low){
      const eye=W(s.sigil,1.07);
      if(s.flash){if(!low)shards(d,eye,unit(s.elapsed-s.scoredAt),c.gold,12,1.68,.127);return;}
      contact(d,eye[0],eye[2],.59);
      d.ring(...eye,.69,.062,glow(curse),'xy',16);
      d.box(eye[0],eye[1],eye[2],.86,.86,.13,c.obsidian,0,0,.785);
      d.ball(eye[0],eye[1],eye[2]+.16,.49,.23,.16,glow(crimson),1);
      d.ball(eye[0],eye[1],eye[2]+.33,.073,.18,.038,c.ink,0);
      const point=W(s.target,1.31);
      if(s.delay){
        floorRing(d,s.target,s.blast/50,.12,crimson);
        if(!low)shards(d,point,unit(1-s.delay),crimson,13,2,.18);
        return;
      }
      const color=s.ready?c.gold:s.charge>0?c.mint:crimson;
      const p=s.flight?W(s.flight.point,1.3+Math.sin(s.flight.k*Math.PI)*.82):
        W(s.target,1.3+(1-s.fall)*1.85);
      contact(d,p[0],p[2],.54-.075*(p[1]-1.3));
      if(s.flight){
        const k=s.flight.k,fade=1-smooth(k),r=low?1.2:.72+out(k)*1.34;
        d.tube(blend(point,p,.36),p,.012,.13,glow(c.gold),6);
        const a=Math.atan2(eye[2]-point[2],eye[0]-point[0]);
        for(let j=-4;j<=4;j++){
          const angle=a+j*.28;
          arc(d,point,r,angle-.14,angle+.14,(.15-.028*Math.abs(j))*fade,glow(j%2?c.gold:c.cream,1));
        }
        if(!low)arc(d,point,r+.22,a-1,a+1,.041*fade,glow(c.gold));
      }
      else{
        floorRing(d,s.target,s.pad/50,.043,s.charge?color:c.mint);
        if(!s.charge){
          floorRing(d,s.target,s.blast/50,.026,'#a45672');
          arc(d,W(s.target,.11),s.blast/50,-Math.PI/2,-Math.PI/2+TAU*s.fall,.042,glow(crimson,.64));
          for(let j=-1;j<=1;j++){
            const lift=j?.68:1.04;
            d.tube([p[0]+j*.25,p[1]+.2,p[2]],[p[0]+j*.39,p[1]+lift,p[2]-.23],.23,.01,glow(j?c.lava:c.amber),5);
          }
          if(!low)for(let j=0;j<8;j++){
            const u=(t*1.49+j*.381)%1,a=j*2.4;
            spark(d,[p[0]+Math.cos(a)*(.36+u*.27),p[1]+.29+1.14*u,p[2]+Math.sin(a)*.45-.25*u],
              .067*(1-u),j%2?c.gold:c.lava);
          }
        }
        if(s.casting){
          bolt(d,W(at(s.actors[1]),.73),p,c.mint,t);
        }
        if(s.charge>0){
          meter(d,p,s.charge,color);
          const length=Math.hypot(p[0]-eye[0],p[2]-eye[2]);
          for(let j=.94;j<length-.69;j+=.36){
            const k=j/length,v=blend(p,eye,k);
            v[1]+=.82*Math.sin(k*Math.PI);
            spark(d,v,.061+.019*k,c.gold);
          }
        }
      }
      d.ball(...p,.51,.51,.51,glow(color),1);
      d.group({x:p[0],y:p[1],z:p[2],ry:t*2.4},()=>{
        for(let j=0;j<5;j++)gem(d,[.49*Math.cos(j*TAU/5),.03,.49*Math.sin(j*TAU/5)],.18,glow(c.cream));
        d.ring(0,0,0,.58,.044,glow(c.amber),'xy',12);
      });
    }
    function seal(d,s,t,low,scene){
      const core=W(s.target,1.28);
      s.goals.forEach((p,i)=>crest(d,p,s.pad/50,i,t,s.casting));
      d.tube([0,.06,0],[0,.29,0],.78,.66,c.slate,8);
      d.tube([0,.29,0],[0,1,0],.4,.57,c.obsidian,6);
      if(s.flash)return;
      gem(d,core,.385,glow(s.casting?c.cream:curse));
      meter(d,core,s.charge,c.gold,.79);
      for(const end of s.rays){
        const start=[0,.32,0],p=W(end,.32),a=Math.atan2(p[2],p[0]),radius=Math.hypot(p[0],p[2]);
        d.line([start,p],.086,glow('#ffecf7',1),6);
        d.line([[0,.082,0],W(end,.082)],.055,glow('#d74eb1',.66),4);
        const from=scene.project(d.point(start)),to=scene.project(d.point(p));
        scene.overlay(ctx=>{
          const width=scene.viewHeight*scene.lens/to.depth*s.width/50;
          ctx.save();ctx.globalCompositeOperation='screen';ctx.lineCap='round';
          ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);
          for(const [size,color] of [[1,'#ae41ff51'],[.61,'#fa6ace9c']]){
            ctx.strokeStyle=color;ctx.lineWidth=width*size;ctx.stroke();
          }
          ctx.restore();
        });
        arc(d,[0,.089,0],radius*.74,a+.08,a+.47,.023,glow('#a16aab',.46));
        d.ball(p[0],.16,p[2],.16,.23,.16,glow('#ffb2e7',1),0);
        if(!low)for(let j=0;j<6;j++){
          const k=(t*2.32+j*.381)%1,b=a-k*.19;
          spark(d,[radius*Math.cos(b),.11+.38*Math.sin(Math.PI*k),radius*Math.sin(b)],.076*(1-k),j%2?c.cream:c.rose);
        }
      }
      if(s.casting){
        s.actors.forEach((actor,i)=>{
          const start=W(at(actor),.94);
          bolt(d,start,core,roles[i],t,.042+.06*s.charge);
          for(let j=0;j<4;j++){
            const v=blend(start,core,(t+j/4)%1);
            gem(d,[v[0],v[1]+.15*breathe(t*.84+j*.25),v[2]],.087,glow(roles[i]));
          }
        });
      }
    }
    function slash(d,s,t,low){
      const age=s.slash?s.elapsed-s.slash.at:1;
      if(age<.4&&!s.flight)bolt(d,W(s.slash.from,.92),W(s.slash.to,1.21),c.gold,t,.14*(1-smooth(age/.4)));
      if(!s.flash)return;
      const [x,y,z]=W(s.scorePoint,1.09),k=unit((s.elapsed-s.scoredAt)/.7);
      if(k>=1)return;
      const seal=s.branchId==='twinSeal',reach=(seal?4.55:1.75)*(low?.76:.24+.82*out(k*1.75));
      for(const sign of [-1,1]){
        const a=[x-reach,y-.51*sign,z+reach*.49*sign],b=[x+reach,y+.51*sign,z-reach*.49*sign];
        const ink=glow(sign>0?c.gold:c.mint,1),width=(seal?.22:.116)*(1-smooth(k));
        for(const tip of [a,b]){
          d.tube([x,y,z],tip,width,.007,ink,6);
          if(seal&&!low)glint(d,tip,width*1.48,c.cream);
        }
        if(seal)d.line([a,b],width*.24,glow(c.cream,1),4);
      }
    }
    function room(theme,light,colors,draw,line,focus=s=>W(s.target,1.13)){
      return {theme,room:light,colors,accent:colors[3],line,focus,
        sign(d,ink,lit){
          d.box(0,0,0,.058,.66,.08,ink,0,0,-.65);
          d.box(0,0,0,.069,.65,.08,lit,0,0,.65);
          d.box(-.216,.252,0,.142,.142,.08,lit,0,0,.785);
          d.box(-.136,-.174,0,.28,.054,.09,ink,0,0,-.65);
        },
        scene(scene,data,live,add,sector=false){
          const d=scene.ink,s=data.state,low=reduced(),t=low?0:s.elapsed;
          if(!sector){floor(d,s.branchId,colors);setPiece(d,s.branchId,t,colors);}
          draw(d,s,t,low,scene);slash(d,s,t,low);
          return s.actors.map((a,i)=>{
            const casting=a.motion==='charge',impact=a.motion==='recoil';
            const recoil=impact&&!low?Math.min(1,a.stun*4):0;
            const pulse=casting&&!low?.042*breathe(t*.83+i*.38):0;
            if(a.stun&&live)for(let j=0;j<3;j++){
              const [x,y,z]=W(at(a),2.08);
              spark(d,[x+.33*Math.cos(t*5+j*TAU/3),y,z+.33*Math.sin(t*5+j*TAU/3)],.072,c.gold);
            }
            return poseFor(data,i,{held:casting,y:.082+pulse,rz:(i?1:-1)*(.29*recoil+pulse),
              squash:recoil*.12,lowMotion:low,action:Math.max(a.action,data.tools?.[i]?.fired??0)});
          });
        }};
    }
    return {
      bladePrism:room('hall','prison',['#233755','#486796','#88d7ef',c.mint],crystal,
        s=>s.ready?'결정 베기!':s.blocked?'그림자 피해!':'빛 이어 주기'),
      runeAnvil:room('vault','forge',['#412a41','#87484a','#d49864',c.gold],rune,
        s=>s.ready?'지금 베기!':s.raised?'고리 맞추기':'룬 띄우기',s=>W(s.target,1.03+s.charge*.86)),
      blinkSlash:room('rift','witch',['#2d2249','#544580','#ac93df',c.mint],knight,
        s=>s.portal?'금빛 원에서 도약!':'등 뒤에 포탈'),
      meteorParry:room('crypt','witch',['#202949','#43436f','#8c98cc',c.ice],meteor,
        s=>s.ready?'유성 반사!':'유성 받기',s=>W(s.flight?.point??s.target,1.3)),
      twinSeal:room('vault','prison',['#382641','#675078','#da9bc4',c.gold],seal,
        s=>s.casting?'공명 '+Math.floor(s.charge*100)+'%':'두 문양에서 꾹!'),
    };
  });
})();
