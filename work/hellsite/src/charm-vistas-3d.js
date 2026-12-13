(() => {
  'use strict';
  window.HellBranchGames3D.registerSuccess(({W,c,glow,unit,smooth,reduced,poseFor,stamp,arc,spark,shards})=>{
    const circle=Math.PI*2,X=x=>(x-480)/50;
    const pulse=(t,phase=0)=>Math.sin(t*3+phase);
    function star(d,[x,y,z],size,color,spin=0){
      d.group({x,y,z,rz:spin},()=>{
        for(let i=0;i<5;i++){
          const a=i*circle/5;
          d.tube([0,0,0],[size*Math.sin(a),size*Math.cos(a),0],size*.44,.014,glow(color),5);
        }
      });
    }
    function face(d,x,y,z,size,happy){
      for(const k of [-1,1]){
        const u=x+k*size*.36;
        if(happy)d.line([[u-.1*size,y,z],[u,y+.12*size,z],[u+.1*size,y,z]],.032,c.ink,4);
        else{
          d.ball(u,y,z,.073*size,.14*size,.052*size,c.ink,1);
          spark(d,[u-.021,y+.041,z+.022],.019,c.cream);
        }
        d.ball(x+k*.57*size,y-.18*size,z-.045,.12*size,.056*size,.038,'#ff8593',0);
      }
      d.line([[x-.065,y-.08,z],[x,y-.13,z],[x+.065,y-.08,z]],.017,c.ink,4);
    }
    function bank(d,x,y,z,r,color){
      for(let j=-1;j<=1;j++)d.ball(x+r*j*.82,y,z,r*.87,r*(j?.46:.77),r*.66,color,0);
    }
    function platform(d,id,colors,t){
      const [base,trim,rim,lit]=colors;
      stamp(d,id+'/vista',p=>{
        p.box(0,-.49,0,14.5,.86,5.8,base);
        for(let i=-8;i<=8;i++)p.box(i*.84,-.07,0,.822,.132,5.84,i%2?trim:base);
        for(const k of [-1,1]){
          p.box(0,-.14,k*2.9,14.6,.27,.15,trim);
          p.box(0,-.065,k*2.97,14.6,.046,.045,rim);
          p.box(k*7.22,-.2,0,.15,.45,6,trim);
        }
        for(let i=-6;i<=6;i++)p.box(i*1.1,-.52,2.93,.22,.22,.08,rim,0,0,.785);
        for(let i=-4;i<=4;i++){
          p.ball(i*3.8,-1.6,-9,3.42,3.28+Math.cos(i*3),2.3,base,1);
          p.ball(i*3.8+1.2,-1.7,-6.8,2.86,2.42+Math.sin(i*3),1.8,trim,1);
        }
      });
      if(id!=='steamGarden')return;
      stamp(d,'steamGarden/glasshouse',p=>{
        p.box(0,1,-16,112,36,.25,'#214c61');
        p.box(0,-2.6,-4,66,.28,34,'#285565');
        for(let j=-4;j<=4;j++){
          const x=j*3.4;
          p.line([[x-1.7,0,-8.5],[x-1.7,4.5,-8.5],[x,6,-8.5],[x+1.7,4.5,-8.5]],.09,'#79a998',6);
          p.box(x,3.9,-8.45,3.4,.1,.11,c.brass);
          p.ring(x,4.77,-8.41,.41,.063,c.brass,'xy',10);
          p.ball(x,4.77,-8.4,.22,.3,.2,glow('#ffe2a3'),0);
        }
        for(const k of [-1,1]){
          const x=k*6.6;
          p.tube([x,.06,-1.9],[x,.86,-1.9],.53,.69,'#a76942',9);
          p.ring(x,.86,-1.9,.68,.08,c.brass,'xz',10);
          for(let j=-2;j<=2;j++){
            const h=2.1-.31*Math.abs(j);
            p.tube([x,.77,-1.9],[x+.43*j,h,-1.87],.16,.06,j%2?'#50ae83':'#8ad493',6);
            p.ball(x+.43*j,h,-1.87,.2,.18,.21,j%2?c.rose:c.gold,0);
          }
        }
      });
      for(const k of [-1,1])for(let j=0;j<4;j++){
        const f=(t*.31+j*.25)%1;
        d.ring(k*(5.6+.25*pulse(t,j)),.36+f*2.48,-3.85,.13+.32*f,.027*(1-f),c.ice,'xz',10);
      }
      for(let i=-7;i<=7;i++){
        const h=3.6+1.65*Math.cos(i*5.5)+.16*pulse(t,i);
        star(d,[i*1.78,h,-7.2],.11+.046*Math.sin(i*2.44),i%2?rim:lit,.35*pulse(t,i));
      }
    }
    function room(theme,light,colors,camera,draw,focus,line){
      return {theme,room:light,colors,accent:colors[3],camera,focus,line,
        scene(scene,data,live,add,sector=false){
          const d=scene.ink,s=data.state,low=reduced(),t=low?0:s.elapsed;
          if(!sector&&s.branchId!=='shadowStage'&&s.branchId!=='ropeRescue')platform(d,s.branchId,colors,t);
          const poses=s.actors.map((a,i)=>poseFor(data,i,{y:.06,held:a.motion==='charge',lowMotion:low,
            rz:low?0:(i?1:-1)*.044*pulse(t,i),action:Math.max(a.action,data.tools?.[i]?.fired??0)}));
          if(!sector)for(const pose of poses)pose.size*=1.15;
          draw(d,s,t,poses,data.forms,sector);
          if(s.flash&&!low)shards(d,focus(s),unit((s.elapsed-s.scoredAt)/1.1),colors[3],12,1.86,.12);
          return poses;
        }};
    }

    const slope=s=>Math.max(-.108,Math.min(.108,(480-s.actors[0].x-s.lever)*.0012));
    function chick(s){
      const last=s.hops===2,u=unit(last?(s.elapsed-s.scoredAt)/.94:1-s.jump/.94);
      const f=last?smooth(u):1-smooth(u);
      const x=s.lever/50*(1-f)+X(s.landing)*f;
      return [x,1.52+x*slope(s)+6*u*(1-u),-.16];
    }
    const hoop=s=>[X(s.landing),2.83,-.16];
    function orchard(d,t){
      stamp(d,'barrelBalance/orchard',p=>{
        p.box(0,1,-16,110,38,.3,glow('#af6874',.48));
        p.ball(6,5.4,-14,2,2,.25,glow('#ffc579'),1);
        p.tube([-5.8,.05,-5.1],[-5.8,4,-5.1],1.15,.69,'#ffcd93',8);
        p.tube([-5.8,3.89,-5.1],[-5.8,5.23,-5.1],1.02,.06,'#b44147',8);
        for(const k of [-1,1])p.box(-5.8+k*.36,2.28,-4.22,.32,.64,.14,'#794446');
        for(let i=-3;i<=3;i++){
          const x=i*2.18;
          bank(p,x,.36,-3.91,1.38,i%2?'#bd643c':'#ca8837');
          p.box(x,.51,-2.58,.17,1.14,.2,c.oak);
          p.box(x,1.08,-2.58,.22,.16,.24,c.brass);
        }
        for(const y of [.32,.82])p.box(0,y,-2.64,14,.13,.14,'#ddb172');
        for(const k of [-1,1]){
          const x=k*6.1;
          for(let j=0;j<2;j++){
            const u=x+k*.46*j;
            p.box(u,.27+.44*j,2.34,1.49,.53,.86,j?'#f9ba56':'#db8c32');
            for(const i of [-1,1])p.box(u+i*.43,.27+.44*j,2.34,.09,.56,.91,'#a55734');
          }
          for(let i=0;i<4;i++){
            const u=x-k*(.58+i*.29);
            p.ball(u,.19,2.65,.26,.25,.23,i%2?'#ed6840':'#df3e46',0);
            p.box(u,.44,2.65,.08,.21,.1,c.oak,0,0,-.37);
          }
        }
      });
      bank(d,4.9+.43*pulse(t*.15),4.65,-7.9,1.23,'#ffddb5');
      d.group({x:-5.8,y:3.87,z:-3.85,rz:t*.43+.38},()=>{
        for(let i=0;i<4;i++)d.group({rz:i*Math.PI/2},()=>{
          d.box(0,1.09,0,.11,2.17,.13,c.oak);
          d.box(.21,1.44,0,.39,1.27,.095,c.cream);
          d.box(.21,1.79,.055,.39,.18,.04,'#e66041');
        });
        d.ball(0,0,.08,.24,.24,.23,c.amber,1);
      });
    }
    function seesaw(d,s,t,[a,b],forms,sector){
      const tilt=slope(s),accent=s.ready?c.mint:c.gold;
      a.y=1.04+a.x*tilt;a.rz=-tilt;
      if(!sector){
        orchard(d,t);
        d.tube([0,.78,.51],[0,.78,.74],.78,.74,c.oak,16);
        d.ring(0,.78,.74,.68,.068,c.brass,'xy',20);
        for(const k of [-1,1]){
          d.line([[k*1.23,.05,.67],[0,.85,.59],[k*1.23,.05,-.68]],.118,c.brass,6);
          d.box(k*1.21,.12,0,.41,.24,1.68,'#9d3839');
        }
      }
      d.tube([0,.02,-.16],[0,.91,-.16],.81,.19,'#bc5753',8);
      d.group({y:.86,z:-.16,rz:tilt},()=>{
        d.box(0,0,0,12.3,.28,1.27,'#b66846');
        d.box(0,.118,0,12.4,.08,1.35,c.brass);
        for(let i=-5;i<=5;i++)d.box(i,0,.648,.06,.16,.03,c.gold);
        d.box(-s.lever/50,.17,0,1.36,.07,1.38,glow(accent));
        d.box(X(s.landing),.17,0,1.36,.07,1.38,glow(c.mint));
        if(!sector)for(const k of [-1,1]){
          d.box(k*5.95,0,0,.4,.34,1.39,'#ec6745');
          d.box(k*3.28,-.18,0,5.41,.09,1.26,'#613438');
          const slot=k<0?-s.lever/50:X(s.landing);
          d.box(slot,0,.68,1.35,.28,.102,glow(k<0?accent:c.mint));
          for(const j of [-1,1])d.box(slot+j*.45,.26,.66,.15,.36,.14,c.brass);
        }
      });
      const front=sector?.56:.81;
      d.ring(0,.83,front,.44,.08,c.ink,'xy',18);
      if(s.charge)arc(d,[0,.83,front+.03],.44,Math.PI/2,Math.PI/2-circle*s.charge,.08,glow(accent),'xy');
      d.box(0,.83,front+.08,.52,.076,.062,glow(accent),0,0,tilt*5);
      const [gx,gy,gz]=hoop(s),ring=sector?.62:.76;
      d.ring(gx,gy,gz,ring,.12,'#194e56','xy',22);
      d.ring(gx,gy,gz+.07,ring,s.aimed?.096:.059,glow(c.mint,1),'xy',22);
      for(const k of [-1,1]){
        const u=gx+k*(ring+.24+.06*pulse(t));
        d.line([[u+k*.17,gy+.16,gz],[u,gy,gz],[u+k*.17,gy-.16,gz]],.05,glow(c.mint),4);
      }
      if(!s.flash){
        const tip=[s.aimed?gx:b.x,gy,gz+.18];
        d.line([[b.x,1.27,b.z],tip],.035,glow(c.mint),5);
        star(d,tip,s.aimed?.29:.19,s.ready?c.cream:c.mint,t*.62);
      }
      const [x,y,z]=chick(s);
      const size=sector?1:1.22,stretch=sector||!t?0:(s.jump?.09:-s.charge*.11);
      d.group({x,y:y+.036*pulse(t)+(size-1+stretch)*.5,z,rz:.08*pulse(t),sx:size-stretch,sy:size+stretch,sz:size},()=>{
        d.ball(0,0,0,.53,.53,.51,'#ffcb54',1);
        for(const k of [-1,1]){
          d.ball(k*.51,.06+.12*pulse(t*2),0,.19,.14,.21,c.gold,0);
          d.ball(k*.175,.09,.465,.045,.071,.053,c.ink,0);
          d.ball(k*.29,-.024,.402,.066,.036,.052,c.rose,0);
          d.ball(.062*k,.54,0,.066,.13,.069,c.amber,0);
        }
        d.ball(0,-.02,.52,.125,.057,.123,'#ea7635',0);
      });
      if(s.jump||s.flash){
        d.line([[b.x,1.25,b.z],[x,y,z]],.025,glow(c.mint),4);
        star(d,[x,y+(sector?.89:1.17),z],.24,c.gold,t);
      }else if(!sector&&s.ready){
        const h=y+1.14+.08*pulse(t*2);
        for(const side of [-1,1])d.line([[x+side*.26,h,z],[x,h+.24,z]],.067,glow(c.mint),5);
      }
    }

    const bunny=s=>[(s.lamp-613)/50,2.45,-1.98];
    function rabbit(d,x,z,ears,tint,faceOn){
      const y=2.45,angle=(ears-1)*.65;
      d.group({x,y,z,rz:angle},()=>{
        for(const k of [-1,1]){
          d.tube([k*.18,.31,0],[k*.31,1.24,0],.161,.2,tint,8);
          d.ball(k*.31,1.24,0,.195,.23,.17,tint,1);
        }
      });
      d.ball(x,y,z,.71,.58,.24,tint,1);
      if(faceOn)for(const k of [-1,1])spark(d,[x+.22*k,y+.05,z+.23],.052,c.gold);
    }
    function observatory(d,t,goal,lit){
      stamp(d,'shadowStage/orrery',p=>{
        p.tube([0,-.84,.45],[0,-.22,.45],6.41,6.86,'#49346d',24);
        p.tube([0,-.22,.45],[0,-.02,.45],6.94,6.92,'#39335a',24);
        for(const r of [3.6,5.65,6.72])p.ring(0,0,.45,r,.044,c.brass,'xz',32);
        for(let i=0;i<16;i++){
          const theta=i*circle/16;
          p.box(6.2*Math.cos(theta),0,.45+6.2*Math.sin(theta),.22,.06,.22,c.gold,0,theta+.785);
        }
        for(const k of [-1,1]){
          bank(p,k*6.37,.35,-4.6,2.24,'#715993');
          bank(p,k*2.4,.06,-4.1,1.68,'#a585b5');
          p.tube([k*4.62,0,-1.84],[k*4.62,3.46,-1.84],.34,.11,c.brass,8);
          p.ball(k*4.62,3.46,-1.84,.23,.23,.23,glow(c.gold),1);
        }
        p.line([[-4.62,3.46,-1.84],[-2.31,4.82,-2.43],[0,5.23,-2.69],[2.31,4.82,-2.43],[4.62,3.46,-1.84]],.073,c.brass,7);
      });
      d.tube([goal,2.45,-2.93],[goal,2.45,-2.5],1.99,1.96,glow(lit?'#fff1b2':'#f6c887',.55),36);
      d.ring(goal,2.45,-2.53,2.04,.077,c.brass,'xy',32);
      for(const k of [-1,1]){
        const x=6.23*k,y=3.85+.3*pulse(t*.42,k);
        d.ball(x,y,-2.76,.53,.69,.51,glow('#ff916d',.48),1);
        for(const side of [-1,1])d.tube([x,y+side*.57,-2.76],[x,y+side*.72,-2.76],.31,.31,c.brass,8);
        d.line([[x,y-.71,-2.76],[x+.14*pulse(t,k),y-1.18,-2.76]],.055,c.rose,5);
        const angle=t*.54+k*Math.PI/2;
        star(d,[goal+2.05*Math.cos(angle),2.45+2.05*Math.sin(angle),-2.44],.2,c.cream,angle);
      }
    }
    function theater(d,s,t,[a,b],forms,sector){
      const [goal,y,z]=bunny(s),x=(s.actors[1].x-613)/50;
      if(!sector){
        observatory(d,t,goal,s.lit);
        const tint=s.ready?c.mint:c.gold;
        d.tube([x,y,z-.19],[x,y,z-.13],1.39,1.39,glow(s.lit?'#fff4cd':'#dab5da',.42),28);
        d.ring(x,y,z-.09,1.42,.044,glow(tint),'xy',28);
        for(const k of [-1,1]){
          const u=x+k*1.26,v=2.02+k*.51;
          d.line([[b.x,1.26,b.z],[u,v,z-.12]],s.lit?.046:.018,glow(tint,s.lit?1:.36),5);
          if(s.lit)for(let j=0;j<3;j++){
            const f=(t*1.23+j/3)%1;
            spark(d,[b.x+(u-b.x)*f,1.26+(v-1.26)*f,b.z+(z-b.z)*f],.082,c.cream);
          }
        }
      }
      rabbit(d,goal,sector?z-.27:z-.07,s.outline,glow(s.ready?c.mint:'#e07859',.78),false);
      rabbit(d,x,sector?z+.04:z+.23,s.ears,s.lit?'#442344':'#7e586b',true);
      d.ring(goal,y,z+.48,1.58,.036,c.brass,'xy',36);
      if(s.charge)arc(d,[goal,y,z+.51],1.58,Math.PI/2,Math.PI/2-circle*s.charge,.057,glow(c.mint),'xy');
      d.line([[a.x,1.26,a.z],[x,1.92,z]],.021,glow(c.gold,.6),4);
      if(sector&&s.lit)for(const k of [-1,1]){
        d.line([[b.x,1.21,b.z],[x+k*1.38,2.52,z]],.028,glow(c.cream),4);
        star(d,[x+k,.98+.069*pulse(t,k),z+.29],.18,c.cream,t);
      }
    }

    const mochi=s=>[X(s.from+(s.pad-s.from)*smooth(s.air)),1.96+(s.lift?2.47:1.05)*s.charge,.18];
    const springGoal=s=>s.snag?mochi(s):[X(s.pad),4.28,-.1];
    function skyFair(d,t){
      stamp(d,'shieldSpring/circus',p=>{
        for(const k of [-1,1]){
          bank(p,k*5.42,1.18,-5.72,1.68,'#80abba');
          bank(p,k*2.36,.43,-5.42,1.28,'#aacbd9');
          for(let i=0;i<4;i++){
            const x=k*(3.79+i*.81);
            p.box(x,.15,2.72,.78,.39,.61,i%2?'#d85d81':'#fabb79');
            p.ball(x,.15,3.04,.27,.26,.09,i%2?'#fabb79':'#d85d81',0);
          }
        }
        p.line([[-6.42,3.26,-1.91],[-3.2,2.06,-3.6],[0,1.69,-4.12],[3.2,2.06,-3.6],[6.42,3.26,-1.91]],.032,c.brass,5);
        for(let j=-6;j<=6;j++){
          const f=j/7,u=Math.abs(f);
          p.tube([6.42*f,1.69+(u<.5?.74*u:2.4*u-.83),-4.12+(u<.5?1.04*u:3.38*u-1.17)],
            [6.42*f,1.21+(u<.5?.74*u:2.4*u-.83),-4.05+(u<.5?1.04*u:3.38*u-1.17)],.24,.016,[c.rose,c.gold,c.mint][(j+6)%3],4);
        }
      });
      const x=4.36+.57*pulse(t*.18),y=4.82+.19*pulse(t*.41);
      d.group({x,y,z:-6.33,rz:.08*pulse(t*.31)},()=>{
        for(let j=0;j<8;j++){
          const a=j*circle/8;
          d.ball(.72*Math.cos(a),0,.72*Math.sin(a),.47,1.39,.47,j%2?'#ee747a':'#ffdf92',1);
        }
        for(const k of [-1,1])d.line([[k*.67,-.87,0],[k*.31,-1.8,0]],.035,c.oak,4);
        d.tube([0,-2.08,0],[0,-1.66,0],.34,.46,c.brass,8);
      });
    }
    function spring(d,s,t,[a,b],forms,sector){
      const x=X(s.pad),[u,h,z]=mochi(s);
      if(!sector)skyFair(d,t);
      for(const k of [-1,1]){
        d.tube([k*6.41,0,-1.82],[k*6.41,3.7,-1.82],.11,.074,c.brass,8);
        for(let i=0;i<3;i++){
          const y=3.72+.4*i+.091*pulse(t,k*i);
          d.line([[k*6.41,3.13,-1.82],[k*(5.85+i*.45),y,-1.82]],.018,c.silver,4);
          d.ball(k*(5.85+i*.45),y,-1.82,.31,.42,.32,[c.rose,c.lilac,c.mint][i],1);
        }
      }
      d.ring(x,.12,z,1,.065,glow(c.gold),'xz',24);
      if(!sector){
        d.tube([x,0,z],[x,.096,z],1.19,1.18,'#de607c',18);
        d.tube([x,.092,z],[x,.104,z],.94,.94,'#503565',18);
        for(const k of [-1,1]){
          const w=1.15+.52*(1-s.air);
          d.line([[x+k*(w+.27),.22,z-.28],[x+k*w,.22,z],[x+k*(w+.27),.22,z+.28]],.062,glow(s.braced?c.mint:c.gold),4);
        }
      }
      if(s.braced){
        const lift=1.64+.09*pulse(t*2);
        d.tube([a.x,lift-.095,z],[a.x,lift,z],1,.94,'#4b8dba',16);
        d.ring(a.x,lift,z,.94,.084,glow(c.mint),'xz',16);
      }
      const top=s.ready?c.mint:c.gold;
      if(sector||!s.snag)d.ring(x,4.28,z-.28,sector?.88:.7,sector?.056:.073,glow(top),'xy',24);
      if(!s.snag){
        star(d,[x,4.28,z-.23],.48,top,t*.3);
        if(!sector&&s.lift&&s.air<.5)arc(d,[x,4.28,z-.19],.71,Math.PI/2,Math.PI/2-circle*s.charge,.082,glow(c.mint),'xy');
      }
      else{
        d.line([[u,h,z],[b.x,1.4,b.z]],.046,glow(c.mint),5);
        for(let j=0;j<4;j++){
          const k=(t*1.6+j/4)%1;
          star(d,[u+(b.x-u)*k,h+(1.4-h)*k,z],.15,c.gold,t);
        }
      }
      if(!sector&&s.lift&&t)for(const k of [-1,1])for(let i=1;i<4;i++){
        spark(d,[u+k*(.36+i*.076),h-(1-2*s.air)*i*.35,z],.114-.023*i,c.gold);
      }
      d.ball(u,h,z,.54,.39+s.charge*.15,.49,s.ready?c.gold:'#ffe7ec',1);
      face(d,u,h+.04,z+.46,.52,s.snag);
    }

    function float(s){
      return [X((s.caught?s.actors[1].x:s.goal)-182),4.16-3.16*(s.caught?s.charge:s.depth),-.57];
    }
    function lagoon(d,t){
      stamp(d,'ropeRescue/lagoon',p=>{
        p.box(0,-.54,-1,38,.61,26,'#354580');
        p.tube([5.41,4.09,-8.8],[5.41,4.09,-8.52],1.71,1.71,glow('#ffd2c0',.71),28);
        for(let j=-3;j<=3;j++){
          const x=j*3.57;
          p.tube([x,-.25,-8.41],[x+.72,1.79+1.28*Math.cos(j*2),-8.41],3.21,.12,'#5b4b87',7);
          bank(p,x,.51,-6.92,1.67,'#8c70b1');
        }
        for(const side of [-1,1]){
          const x=side*3.68,z=side===1?1.78:.47;
          for(let i=-4;i<=4;i++)p.box(x+.76*i,-.11,z,.733,.21,side===1?1.69:2.07,i%2?'#805673':'#664462');
          for(const k of [-1,1]){
            const u=x+k*3.04;
            p.tube([u,-.46,z+.79],[u,.47,z+.79],.16,.16,c.oak,9);
            p.ring(u,.28,z+.79,.168,.052,c.brass,'xz',9);
            p.ball(u,.54,z+.79,.12,.14,.12,glow(c.ice),0);
          }
        }
      });
      for(let i=-6;i<=6;i++){
        const x=i*1.72+.41*pulse(t*.28,i),z=-3.98+1.05*Math.cos(i*2.53);
        d.box(x,-.21,z,.92+.45*pulse(t*.41,i),.03,.108,i%3?c.lilac:c.ice);
      }
      for(let i=-2;i<=2;i++){
        const x=i*2.18+.16*pulse(t*.38,i),z=3.94+.47*Math.sin(i*2.63);
        d.tube([x,-.23,z],[x,-.17,z],.58,.66,'#328c9b',9);
        if(i%2)continue;
        d.group({x,y:-.076+.038*pulse(t,i),z,ry:i},()=>{
          for(let j=0;j<5;j++){
            const a=j*circle/5;
            d.tube([0,0,0],[.34*Math.cos(a),.24,.34*Math.sin(a)],.19,.04,c.rose,6);
          }
          spark(d,[0,.21,0],.12,c.gold);
        });
      }
    }
    function rescue(d,s,t,[a,b],forms,sector){
      const x=b.x-3.64,h=4.16-s.charge*3.16;
      if(!sector){
        lagoon(d,t);
        d.line([[-5.25,2.71,-1.21],[-3.1,4.86,-1.21]],.103,c.brass,6);
        d.box(-.94,5.06,-1.21,9.5,.19,.43,'#d56565');
        for(const u of [-5.25,x]){
          d.tube([u,4.86,-1.29],[u,4.86,-.51],.45,.45,'#c75c66',10);
          d.ring(u,4.86,-.49,.41,.063,c.gold,'xy',14);
        }
      }
      d.tube([-5.25,0,-1.21],[-5.25,4.98,-1.21],.16,.11,c.oak,8);
      d.box(-.94,4.86,-1.21,9.33,.23,.23,c.brass);
      d.line([[a.x,1.2,a.z],[-5.25,4.86,-.42],[x,4.86,-.42],[x,h+.63,-.42]],.051,c.gold,6);
      for(const u of [-5.25,x]){
        d.tube([u,4.86,-1.23],[u,4.86,-.39],.29,.29,c.iron,10);
        d.ring(u,4.86,-.37,.25,.045,c.brass,'xy',12);
        d.box(u,4.86,-.33,.34,.07,.08,c.gold,0,0,s.charge*12);
      }
      const [gx,gy,gz]=float(s),size=sector?1:1.38,r=sector?.71:.98;
      if(!sector){
        for(let i=0;i<2;i++){
          const f=(t*.64+i*.5)%1;
          d.ring(gx,-.19,gz,.59+.81*f,.047*(1-f)+.009,glow(c.lilac,.52),'xz',20);
        }
        d.line([[x,h+.62,-.42],[x,h+r,.28]],.078,c.gold,6);
      }
      d.group({x:gx,y:gy+(sector||s.caught?0:.075*pulse(t)),z:gz,sx:size,sy:size,sz:size},()=>{
        d.ball(0,0,0,.53,.58,.51,'#dedbff',1);
        for(let k=-1;k<=1;k++)d.ball(k*.29,-.38+.056*pulse(t,k),0,.214,.24,.31,c.lilac,1);
        face(d,0,.06,.46,.49,s.caught);
        d.ring(0,.67,0,.31,.039,glow(c.gold),'xz',16);
        if(!sector)for(const k of [-1,1])d.ball(k*.5,.03+.13*pulse(t,k),.1,.16,.12,.14,c.cream,0);
      });
      d.ring(x,h,sector?.035:.28,r,sector?.066:.092,glow(s.caught||!sector&&s.ready?c.mint:c.gold),'xy',24);
      if(s.casting){
        const tip=[x+r,h,sector?.035:.28];
        d.line([[b.x,1.22,b.z],tip],.036,glow(c.mint),5);
        star(d,tip,.19,c.cream,t);
      }
    }

    const bud=s=>[X(s.pot),1.98,-1.25];
    function garden(d,s,t,poses,forms){
      const heat=forms[1].id==='lantern',color=heat?c.amber:c.ice;
      d.line([[5.95,.12,-1.49],[5.95,3.98,-1.49],[-5.28,3.98,-1.49]],.16,c.brass,10);
      const other=860-s.pot;
      for(const pot of [s.pot,other]){
        const x=X(pot),active=s.pot===pot,open=active&&s.open,done=pot===s.bloom||active&&s.flash;
        d.tube([x,.03,-1.25],[x,.89,-1.25],.58,.78,'#b2544e',10);
        d.ring(x,.85,-1.25,.75,.11,c.brass,'xz',12);
        d.tube([x,.81,-1.25],[x,1.92,-1.25],.088,.059,'#6abb82',6);
        for(const k of [-1,1]){
          d.ball(x+k*.25,1.22,-1.25,.32,.13,.16,'#77cc86',0);
          if(!done&&!open)d.line([[x-.54,1.52+k*.36,-.81],[x+.54,1.52-k*.36,-.81]],.083,'#548455',6);
        }
        d.tube([x,4,-1.47],[x,3.53,-1.31],.17,.24,c.brass,9);
        d.ring(x,3.53,-1.31,.22,.073,active?glow(color):c.slate,'xz',10);
        if(open&&s.pouring)for(let j=0;j<4;j++){
          const f=(j/4+t*1.44)%1;
          d.ball(x+.081*pulse(t,j),3.4-f*1.35,-1.23,.08,.16,.08,glow(color),0);
        }
        const y=1.94+.048*pulse(t,x);
        if(done)for(let j=0;j<7;j++){
          const angle=j*circle/7+t*.44;
          d.ball(x+.48*Math.cos(angle),y+.48*Math.sin(angle),-1.22,.284,.284,.164,c.rose,1);
        }
        d.ball(x,y,-1.22,.414,.411,.343,done||active?c.gold:'#92c877',1);
        face(d,x,y+.06,-.898,.42,done);
        if(open&&!done){
          d.box(x+1.08,2.1,-1.25,.34,2,.22,c.ink);
          d.box(x+1.08,2.72,-1.11,.36,.76,.05,glow(c.gold));
          d.box(x+1.08,1.1+s.charge,-1.04,.19,s.charge*2+.02,.08,glow(s.ready?c.mint:color));
          d.box(x+1.08,3.15,-1.1,.41,.082,.12,c.rose);
        }
      }
    }

    return {
      barrelBalance:room('rail-side','forge',['#854139','#ad5942','#ee9d62',c.gold],
        ({state:s},low,tall)=>({eye:[-1.7,4.3,16],target:[0,1.33+(low?0:.14*s.jump)+.16*tall,0],fov:29}),
        seesaw,s=>s.flash?chick(s):hoop(s),s=>s.ready?'수평! 병아리 띄우기':s.aimed?'시소 수평 맞추기':'민트 고리 아래로'),
      shadowStage:room('rail-side','prison',['#362447','#734166','#e39599',c.gold],
        (data,low,tall)=>({eye:[0,4.5,16.5],target:[0,1.75+.14*tall,-.6],fov:28}),
        theater,bunny,s=>s.ready?'랜턴으로 찍기!':'토끼 귀와 위치 맞추기'),
      shieldSpring:room('rift','prison',['#303b61','#486498','#91f2e7',c.mint],
        ({state:s},low,tall)=>({eye:[3.85,3.3,16.2],target:[low?0:.32*s.side,1.87+.15*tall,0],fov:30}),
        spring,springGoal,s=>s.ready?'지금 별 줍기!':'방패로 높이 통통!'),
      ropeRescue:room('rail-side','witch',['#362558','#574481','#d99be6',c.lilac],
        ({state:s},low,tall)=>({eye:[-4.8,5.3,16.6],target:[0,1.86+.22*tall-(low?0:.24*s.charge),-.32],fov:28}),
        rescue,float,s=>s.caught?'줄 감기! 2P는 계속 꾹':'고리로 유령 잡기'),
      steamGarden:room('rail-side','forge',['#264857','#3d7d77','#eca96a',c.mint],
        ({state:s},low,tall)=>({eye:[5.9,6.35,15.6],target:[low?0:X(s.pot)*.08,1.32+.16*tall,-.18],fov:30}),
        garden,bud,s=>s.ready?'지금 놓기!':s.open?'금빛까지 꾹':'덩굴 자르기'),
    };
  });
})();
