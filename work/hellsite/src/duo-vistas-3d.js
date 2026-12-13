(() => {
  'use strict';
  const tau=2*Math.PI,coral='#ff746b',violet='#906dd9';
  window.HellBranchGames3D.registerSuccess(({W,c,roles,glow,unit,breathe,reduced,poseFor,arc,gem,spark,shards,luckyStar,stamp})=>{
    const X=x=>(x-480)/50;
    const metallic=glow(c.gold,.63);
    const front=(eye,height,fov)=>(data,low,tall)=>({eye,target:[0,height+.23*tall,0],fov});
    function animal(d,x,y,z,r,tint,shape,t,happy,outline=false){
      d.group({x,y,z,sx:r,sy:r,sz:r},()=>{
        d.ball(0,0,0,.74,.61,.46,tint,1);
        for(const i of [-1,1]){
          if(shape===0)d.ball(.32*i,.59,0,.19,.56,.14,tint,1);
          if(shape===1)d.tube([.41*i,.27,0],[.59*i,.88,0],.31,.02,tint,6);
          if(shape===2)d.ball(.49*i,.42,0,.28,.27,.21,tint,1);
          if(shape===3)d.ball(.7*i,.04+.13*Math.sin(t*9),0,.24,.13,.12,tint,0);
          if(outline)continue;
          d.ball(.25*i,.045,.435,.052,happy?.023:.097,.042,c.ink,1);
          d.ball(.4*i,-.1,.38,.104,.051,.06,coral,0);
        }
        if(!outline)d.ball(0,-.082,.472,.109,.066,.06,shape===3?c.amber:c.ink,0);
      });
    }
    function lantern(d,x,y,z,tint){
      d.tube([x,y-.48,z],[x,y+.48,z],.22,.32,tint,8);
      for(const sign of [-1,1])d.box(x,y+sign*.49,z,.56,.075,.48,c.brass);
      d.box(x,y,z+.28,.19,.19,.08,glow(c.cream),0,0,.785);
    }
    function cloud(d,x,y,z,r,color){
      d.ball(x,y,z,r*1.65,r*.49,r*.62,color,0);
      d.ball(x-r*.37,y+r*.32,z,r*.77,r*.76,r*.57,color,0);
      d.ball(x+r*.57,y+r*.19,z,r*.63,r*.52,r*.41,color,0);
    }
    function skyway(d,s,t){
      stamp(d,'vista/skyway',p=>{
        p.box(0,0,-37,192,66,.4,glow('#569dd3',.82));
        p.box(0,-6,-36,192,23,.4,glow('#87cfdb',.72));
        p.tube([-14,9,-35],[-14,9,-34],4.2,4.2,glow('#fff3bf',.91),18);
        p.ring(-14,9,-34,5.2,.14,glow('#ffdec2',.7),'xy',24);
        for(let j=-3;j<=3;j++){
          const x=j*8.65,y=1.5+Math.cos(j*4)*1.6;
          p.tube([x,-13,-29],[x,y,-29],7,.38,glow(j%2?'#6183b7':'#739bbc',.38),6);
          cloud(p,x+2.4,y+3.64,-28,3.1,glow('#c7e5ed',.58));
        }
        p.box(0,-4.7,-10,192,.32,46,glow('#478fa8',.69));
        for(const k of [-1,1]){
          const x=k*11.8;
          p.tube([x,-6,-14],[x,1.3,-14],.24,3.25,'#575678',7);
          p.tube([x,1.3,-14],[x,1.72,-14],3.25,3.42,'#5ec4ad',7);
          p.tube([x,1.72,-14],[x,4.73,-14],1.12,.86,c.cream,8);
          p.tube([x,4.73,-14],[x,7.08,-14],1.46,.07,coral,8);
          p.box(x,3.43,-13.12,.42,.86,.18,c.ink);
          p.line([[x-k*2.16,1.62,-12.31],[x-k*2.16,-3.9,-12.31]],.22,glow(c.ice,.7),5);
          for(let j=0;j<2;j++){
            const rail=k*(5.16+j*.26);
            p.line([[rail,-1.64,-28],[rail,-1.64,7]],j?.03:.086,glow(j?c.ice:'#3f6297',.69),4);
          }
        }
      });
      for(const k of [-1,1]){
        for(let j=0;j<5;j++){
          const z=(t*7.4+j*5.6+(k+1)*1.4)%28-23;
          const x=k*(8.4+1.35*Math.cos(j));
          cloud(d,x,-2.74+.58*Math.cos(j*4),z,1.54+j%2*.52,glow('#d6edff',.47));
          d.box(k*5.16,-1.64,z,.39,.35,.68,glow(c.ice,.86));
          d.line([[k*3.01,-2.9,z],[k*3.01,-2.9,z+2.7]],.04,glow('#93f0e7'),4);
          if(z<0){
            const y=1+j%3*1.72;
            d.line([[k*7.56,y,z-2.7],[k*7.56,y,z]],.034,glow(c.cream,.88),4);
          }
        }
        const x=k*5.3;
        d.group({x,y:-.08,z:1.2,rz:.036*breathe(t*.48)},()=>{
          d.tube([0,-.65,0],[0,-.09,0],.69,1.26,'#314674',8);
          d.tube([0,-.09,0],[0,.12,0],1.26,1.22,'#b26d50',8);
          d.ring(0,.11,0,1.21,.06,glow(k>0?c.mint:c.gold),'xz',12);
          for(const j of [-1,1]){
            d.box(j*1.07,-.18,.07,.71,.17,1.49,c.cream,.14,0,j*.17);
            d.tube([j*.84,-.43,.5],[j*.84,-.43,1.37+.24*breathe(t*3+j)],.18,.035,glow(c.ice),6);
          }
        });
      }
    }
    function sweetHills(d,s,t,low){
      stamp(d,'vista/sugarValley',p=>{
        p.box(0,0,-25,160,52,.4,glow('#cca3e5',.78));
        p.tube([9,7,-23],[9,7,-22],3.6,3.6,glow('#ffe0a3'),20);
        for(let j=-3;j<=3;j++){
          const x=j*6.59,h=4.5+2.35*Math.cos(j*3);
          cloud(p,x-3.28,7.3-j%3,-21,2.26,'#ffe2d7');
          p.ball(x,-3,-18,6.3,h+3,5,j%2?'#917ebc':'#ad84ac',1);
          p.ball(x,h-.54,-18,3.1,1.33,3.3,'#fff3e5',0);
        }
        p.box(0,-2.74,-5,160,.64,36,'#613d5e');
        for(const k of [-1,1]){
          const x=k*9.27;
          p.box(x,1.08,-6.7,3.23,5.38,2.27,'#ad5f44');
          for(const j of [-1,1]){
            p.box(x+j*.98,4.36,-6.7,2.93,.52,3.03,'#fff1de',0,0,-j*.72);
            p.box(x+j*.8,2.64,-5.53,.66,.86,.09,glow('#ffbf63'));
            p.box(x+j*.8,2.64,-5.45,.063,.91,.05,c.oak);
            p.box(x+j*.8,2.64,-5.45,.72,.068,.05,c.oak);
          }
          for(let j=0;j<6;j++)p.ball(x-1.34+j*.53,3.57,-5.42,.35,.28,.24,j%2?coral:c.mint,0);
          p.tube([x,4.28,-5.61],[x,4.28,-5.46],.43,.43,'#ffde98',10);
          p.box(x,4.28,-5.41,.61,.12,.08,coral,0,0,.77);
        }
      });
      const scroll=low?0:X(s.actors[0].x);
      for(let j=-2;j<=2;j++){
        const x=j*5.84+1.73-scroll*.19,y=j%2?4.7:3.94;
        d.box(x,y/2-1,-10,.29,y+2,.31,c.cream);
        d.tube([x,y,-10],[x,y,-9.61],1.49,1.51,j%2?'#df647d':'#38bfbb',14);
        for(let k=0;k<6;k++){
          const a=k*tau/6+t*.26;
          d.line([[x,y,-9.53],[x+.78*Math.cos(a),y+.78*Math.sin(a),-9.53],
            [x+1.43*Math.cos(a+.38),y+1.43*Math.sin(a+.38),-9.53]],.15,c.cream,5);
        }
      }
      for(let j=-5;j<=5;j++){
        const x=j*2.35-scroll*.41,h=1.47+.35*Math.cos(j*7);
        d.ball(x,-.61,-3.94,1.56,h,1.25,j%2?'#67b6b5':'#c6759e',0);
        d.box(x,h*.77-.46,-3.52,.48,.13,.19,j%2?c.cream:c.gold,0,0,j);
      }
      for(const k of [-1,1]){
        const x=k*8.31-scroll*.17;
        for(let j=0;j<9;j++)d.box(x,j*.52-1.1,-1.37,.48,.54,.53,j%2?'#ed546a':c.cream);
        for(let j=0;j<7;j++){
          const a=j*Math.PI/7;
          arc(d,[x+k*.78,3.32,-1.37],.78,a,a+.46,.26,j%2?c.cream:'#ed546a','xy');
        }
      }
    }
    function cog(d,x,y,z,r,angle){
      d.group({x,y,z,sx:r,sy:r,sz:r,rz:angle},()=>{
        stamp(d,'vista/cog',p=>{
          p.ring(0,0,0,.81,.13,'#a0673c','xy',16);
          p.ring(0,0,.08,.72,.042,'#e3a85b','xy',16);
          for(let i=0;i<12;i++){
            const a=i*tau/12;
            p.box(.96*Math.cos(a),.96*Math.sin(a),0,.29,.19,.2,'#b57c44',0,0,a);
            if(i%4===0)p.box(0,0,0,1.47,.11,.11,'#935631',0,0,a);
          }
          p.tube([0,0,-.12],[0,0,.18],.23,.21,'#ce9955',8);
        });
      });
    }
    function tower(d,s,t){
      stamp(d,'vista/tower',p=>{
        p.box(0,2.2,-10,48,28,.37,'#231b30');
        p.tube([0,3.3,-8.26],[0,3.3,-7.97],5.59,5.59,'#703f3e',32);
        p.tube([0,3.3,-7.94],[0,3.3,-7.72],4.73,4.73,'#35253e',32);
        for(const r of [3.92,4.81,5.49])p.ring(0,3.3,-7.61,r,.068,'#ca8848','xy',32);
        for(let j=0;j<24;j++){
          const a=j*tau/24;
          p.box(4.37*Math.cos(a),3.3+4.37*Math.sin(a),-7.56,j%2?.27:.64,.15,.13,glow('#ffa95b',.51),0,0,a);
        }
        for(const k of [-1,1]){
          for(let j=0;j<4;j++){
            const x=k*(6+j*1.67);
            p.box(x,3.03,-8,.93,12,.34,'#693b35');
            p.box(x,3.03,-7.7,.22,12,.18,glow('#fc844d',.54));
          }
          p.box(k*7.43,3.5,-1.95,.51,9,.58,c.oak);
          p.box(k*7.43,3.5,-1.63,.16,9,.08,c.brass);
          p.box(k*6.44,6,-1.96,.32,3.35,.32,c.brass,0,0,k*.73);
          lantern(p,k*6.54,4.65,-1.31,glow('#ffa449'));
        }
        for(let j=-8;j<=8;j++)p.box(j*1.01,-.12,0,1,.33,6.91,j%2?'#603b39':'#523238');
        p.box(0,-.02,3.45,17.12,.18,.13,metallic);
      });
      for(const k of [-1,1]){
        cog(d,k*7.02,1.74,-5.64,2.16,k*t*.32);
        cog(d,k*5.67,5.17,-5.68,1.34,-k*t*.52);
        const h=2.93+.86*breathe(t*.23+k*.24);
        d.line([[k*8.5,8,-4],[k*8.5,h,-4]],.049,c.brass,4);
        d.tube([k*8.5,h-.91,-4],[k*8.5,h,-4],.34,.26,c.brass,8);
      }
      for(const [a,r] of [[1.12-t*.29,3.46],[2.81-t*.024,2.28]]){
        d.tube([0,3.3,-7.36],[r*Math.cos(a),3.3+r*Math.sin(a),-7.36],.16,.033,'#bd7d48',5);
      }
      gem(d,[0,3.3,-7.32],.24,metallic);
    }
    function concert(d,s,t){
      stamp(d,'vista/concert',p=>{
        p.box(0,3,-8,40,25,.54,'#17152e');
        p.box(0,-.16,0,19,.36,6,'#382750');
        for(let j=-14;j<=14;j++){
          const x=j*.6;
          p.box(x,.03,2.39,.57,.09,1.16,j%2?'#d4bfee':'#fff0df');
          if(j%7!==0&&Math.abs(j)%7!==3)p.box(x+.28,.117,2.09,.33,.1,.65,c.ink);
        }
        for(const k of [-1,1]){
          const x=k*7.03;
          p.box(x,2.62,-2.82,1.96,5.38,1.32,'#562b71');
          for(const y of [1.47,3.73]){
            p.tube([x,y,-2.22],[x,y,-2.02],.87,.73,c.ink,12);
            p.ring(x,y,-1.97,.81,.054,glow(k>0?c.mint:c.rose),'xy',16);
          }
        }
      });
      const pulse=.5+.5*Math.cos(t*tau*2);
      for(const k of [-1,1]){
        for(const y of [1.47,3.73])d.ball(k*7.03,y,-2,.42,.42,.18+.24*pulse,violet,0);
        for(let j=0;j<3;j++){
          const start=[k*(8.2-j*.46),.13,-4.1],x=k*(1.46+j*2.65+breathe(t*.32+j*.14)*1.34);
          d.line([start,[x,9.65,-5]],.047,glow(j%2?c.mint:'#ff8bd0',.65),4);
        }
      }
      for(let j=0;j<3;j++)arc(d,[0,2.61,-6],4.85-j*.5,.17,2.97,.089,glow(j%2?'#c75bdc':'#7548be',.55+pulse*.29),'xy');
    }
    function theater(d,s,t){
      stamp(d,'vista/theater',p=>{
        p.box(0,2.77,-6.48,39,22,.42,'#2f1834');
        p.box(0,-.16,0,19,.39,6.3,'#68223a');
        p.box(0,.05,2.83,19,.06,.11,metallic);
        for(const k of [-1,1]){
          for(let j=0;j<6;j++){
            const x=k*(5.52+j*.93);
            p.box(x,2.37,-3.87,.95,11,1.07,j%2?'#722448':'#942e52',0,.29*k);
            p.box(x,2.37,-3.17,.1,11,.11,'#c46b50');
          }
          p.box(k*5.05,2.94,-1.78,.32,5.94,.58,'#6e3634');
          p.box(k*5.05,2.94,-1.47,.088,5.94,.08,metallic);
          for(let j=0;j<3;j++)p.box(k*5.05,.61+j*2.32,-1.74,.52,.18,.71,c.brass);
        }
        p.box(0,5.67,-1.6,11.23,.41,.41,c.oak);
        for(let j=-4;j<=4;j++)p.ball(j*1.18,5.89,-1.51,.78,.53,.44,'#ad3953',0);
      });
      for(const k of [-1,1]){
        for(let j=0;j<3;j++){
          const x=k*(6.15+j*1.26),y=4.23-j*.66+.097*breathe(t*.31+j*.12);
          d.box(x,y+2.46,-1.94,.033,4.87,.03,c.brass);
          lantern(d,x,y,-1.94,glow(j%2?c.rose:'#ffb252',.69));
          gem(d,[x,y-.83,-1.94],.139,metallic);
        }
      }
    }
    function stage(d,s,t,[,trim,light,accent],backdrop,low){
      backdrop(d,s,t,low);
      for(let j=0;j<s.total;j++){
        const x=(j-(s.total-1)*.5)*.72;
        d.ring(x,.45,2.74,.23,.042,glow(light),'xy',12);
        gem(d,[x,.45,2.74],.128,j<s.count?glow(accent,1):trim);
      }
    }
    const bobHeight=x=>5.08-Math.sqrt(16-X(x)**2)*.46;
    function chick(s){
      const y=bobHeight(s.bob),caught=s.casting&&s.ready;
      return [X(s.bob)+(caught?X(s.actors[1].x)-X(s.bob):0)*s.air,y+((caught?2.43:.45)-y)*s.air*s.air,0];
    }
    function swing(d,s,t,sector,low){
      const [x,y,z]=chick(s),net=X(s.actors[1].x),goal=X(s.goal);
      for(const side of [-1,1]){
        d.box(side*4.64,2.52,-.77,.23,5,.25,c.brass);
        d.box(side*4.18,4.53,-.77,.17,1.55,.18,c.oak,0,0,-side*.81);
        for(let k=0;k<3;k++)d.box(side*4.64,.41+k*1.76,-.77,.33,.22,.34,metallic);
      }
      d.box(0,5.07,-.77,9.9,.31,.37,c.oak);
      d.ring(0,5.07,-.33,.41,.085,metallic,'xy',16);
      for(let j=0;j<8;j++){
        const a=j*tau/8+t*.71;
        d.box(.46*Math.cos(a),5.07+.46*Math.sin(a),-.33,.17,.17,.2,metallic,0,0,a);
      }
      if(!s.falling){
        for(const i of [-1,1])d.line([[0,5.07,-.27],[x+i*.47,y-.32,z]],.043,glow(c.cream),5);
        d.box(x,y-.37,z,1.31,.12,.67,metallic);
        if(!sector&&!low&&s.swing)for(let j=1;j<5;j++){
          const tail=480-s.side*s.reach*Math.cos((s.swing-j*.064)*Math.PI/(3.45-.21*s.level));
          spark(d,[X(tail),bobHeight(tail)-.39,-.16],.104-j*.017,c.gold);
        }
      }
      const targetY=bobHeight(s.goal);
      d.ring(goal,targetY,-.35,.8,.064,glow(s.casting?c.gold:c.ice),'xy',24);
      if(!sector)for(const k of [-1,1]){
        const offset=k*(s.ready?.89:1.01+.07*breathe(t*1.4));
        gem(d,[goal+offset,targetY,-.22],.1,glow(s.ready?c.cream:c.gold));
      }
      const color=s.casting?c.mint:c.silver;
      d.ring(net,2.19,0,.91,.064,glow(color),'xz',18);
      for(let k=0;k<8;k++){
        const a=k*tau/8;
        d.line([[net+.91*Math.cos(a),2.19,.91*Math.sin(a)],[net,1.89,0]],.024,glow(color),4);
      }
      luckyStar(d,goal,.09,1.25,.76,c.gold,t*.47);
      animal(d,x,y,z,.63,s.ready?glow(c.gold):'#ffe973',3,t,!!s.sparkle||!!s.flash);
    }
    function note(d,x,y,z,col){
      d.ball(x,y,z,.3,.23,.21,col,1);
      d.box(x+.22,y+.38,z,.113,.81,.123,col);
      d.box(x+.36,y+.77,z,.4,.16,.15,col,0,0,-.41);
    }
    function melody(d,s,t,sector,low){
      for(let j=-10;j<=10;j++){
        const height=.54+.4*breathe(.69*t+j*.21);
        d.box(j*.56,height/2,-2.73,.44,height,.54,glow(j%2?c.lilac:violet,.54));
      }
      for(const i of [0,1]){
        const dir=i?1:-1,x=dir*2.4,y=i?2.57:3.65;
        const active=i?s.beat>=.48:s.ready,color=glow(roles[i],active?1:.56);
        for(const h of [-.2,0,.2])d.box(0,y+h,-.7,11.6,.02,.026,glow('#a49dcb',.46));
        d.ring(x,y,0,.72,.085,active?color:c.silver,'xy',24);
        if(!i&&!s.struck)note(d,x+(s.beat-.43)*4.8,y,.14,color);
        if(i){
          const head=x-(s.beat-.48)*6,end=x+(1-s.beat)*6;
          d.line([[head,y,.08],[end,y,.08]],.098,color,6);
          note(d,head,y,.15,color);spark(d,[end,y,.08],.18,c.ice);
          if(s.casting)arc(d,[x,y,.16],.89,0,tau*unit(s.sustain/.53),.06,glow(c.cream),'xy');
        }
        if(!i&&s.struck)shards(d,[x,y,.17],unit((s.beat-.28)*1.36),roles[i],8,1.18,.11);
      }
      const bob=low?0:.12*breathe(s.beat*2);
      animal(d,0,1.13+bob,-.4,1.03,'#faafbc',2,t,s.struck);
      if(!sector){
        arc(d,[0,1.26+bob,-.38],.76,.04,3.1,.066,c.ink,'xy');
        for(const k of [-1,1]){
          d.box(k*.76,1.22+bob,-.38,.23,.46,.42,c.ink);
          d.box(k*.76,1.22+bob,-.14,.16,.28,.08,glow(k>0?c.mint:c.gold));
        }
      }
    }
    function shadow(d,s,t,sector){
      d.box(0,2.74,-1.66,9.28,5.4,.18,glow('#ebb169',.36));
      if(!sector){
        d.tube([0,2.85,-1.56],[0,2.85,-1.49],2.37,2.37,glow('#ffe3a9',.54),30);
        for(const k of [-1,1]){
          d.line([[k*4.48,.29,-1.47],[k*4.48,5.29,-1.47],[k*3.58,5.29,-1.47]],.048,c.oak,4);
          for(let j=0;j<4;j++){
            const y=.61+(j*1.28+t*.31)%4.25;
            d.box(k*(3.92+.19*breathe(t*.31+j)),y,-1.46,.18,.09,.04,'#d36f53',0,0,y);
          }
        }
      }
      for(const side of [-1,1]){
        d.box(side*4.69,2.74,-1.49,.18,5.56,.31,c.oak);
        for(let j=0;j<3;j++)d.ball(side*(4.64+.38*j),4.28,-1.23,.46,1.48-j*.22,.31,j%2?'#882a67':'#b13e6e',1);
      }
      const x=X(s.shadowX),y=s.shadowH/50,tx=X(s.goal),ty=s.height/50;
      animal(d,tx,ty,-1.3,1.16,c.ink,s.shape,0,false,true);
      d.line([[tx,.17,-1.36],[tx,5.22,-1.36]],.027,glow(c.gold,1),4);
      d.line([[-4.49,ty,-1.32],[4.49,ty,-1.32]],.027,glow(c.mint,1),4);
      animal(d,x,y,-.65,1,s.ready?glow(c.mint):s.cut?c.gold:violet,s.shape,t,s.ready);
      gem(d,[x,.49,-.46],.18,glow(c.gold));
      gem(d,[4.18,y,-.45],.18,glow(c.mint));
      if(s.cut)arc(d,[x,y,-.38],1.22,.55,2.59,.064,glow(c.gold),'xy');
    }
    function bridge(d,s,t,sector,low){
      if(!sector){
        for(const k of [-1,1])d.box(0,2.07,-2.17+k*.18,12.16,.063,.075,'#79394e');
        for(let j=-11;j<=11;j++)d.box(j*.53,2.11,-2.17,.34,.093,.57,j%2?coral:c.cream);
      }
      for(const [j,x] of s.stones.entries()){
        const at=X(x);
        if(!sector)for(let n=0;n<5;n++)d.box(at,-.19-n*.49,.69,1.62,.5,1.57,n%2?'#ffe9b1':'#a6504a');
        d.box(at,.11,.69,1.61,.22,1.58,'#aa5454');
        d.box(at,.25,.69,1.67,.09,1.66,c.cream);
        if(!sector)for(let k=-2;k<=2;k++)d.ball(at+k*.32,.19,1.48,.21,k%2?.28:.16,.13,c.cream,0);
        for(let k=-1;k<=1;k++)d.box(at+k*.51,.33,.69,.48,.09,1.6,j%2?coral:'#f5af76');
        if(j===3){
          animal(d,at,1.18+.13*breathe(t*.72),-.39,.67,'#ffcd83',0,t,!!s.flash);
          continue;
        }
        for(let k=0;k<5;k++){
          const px=at+1.06+k*.37;
          d.tube([px,sector?.08:-.32,.69],[px,.54,.69],.2,.01,'#c94265',6);
          if(j<s.count||j===s.count&&s.casting){
            const arc=low||j<s.count?0:Math.sin(s.jump*Math.PI)*Math.sin(k*.73)*.19;
            d.box(px,.62+arc,.69,.35,.12,1.59,glow(c.mint,.73));
            if(!sector)d.box(px,.5+arc,1.39,.33,.17,.16,'#4d9aae');
          }
        }
      }
      const x=X(s.actors[1].x);
      d.box(x,2.25,-2.16,1.48,.17,1.21,glow(c.mint,.65));
      if(!sector)for(const k of [-1,1]){
        d.tube([x+k*.53,2.11,-1.68],[x+k*.53,2.11,-1.47],.19,.19,coral,10);
        d.box(x+k*.53,2.11,-1.43,.31,.079,.054,c.cream,0,0,x*2);
      }
      for(const i of [-1,1]){
        d.line([[x+i*.59,2.3,-1.64],[x+i*.59,1.62,.65]],.037,glow(c.ice),4);
        spark(d,[x+i*.59,1.62,.65],.101,c.mint);
      }
      gem(d,[X(s.goal),1.2,.69],.23,glow(s.ready?c.gold:c.mint));
    }
    const kite=s=>[X(s.kiteX),s.lift/50,1.03];
    function wind(d,s,t,sector,low){
      const [x,y,z]=kite(s),gx=X(s.goal),gy=s.height/50;
      const depth=sector||low?3.91:14.75;
      const gz=z-(1-s.approach)*depth;
      for(const side of [-1,1]){
        d.line([[side*5.3,1.02,1.2],[x,y,z]],.023,glow(side>0?c.mint:c.gold),4);
        if(!sector){
          const a=side>0?0:Math.PI;
          arc(d,[gx,gy,gz-.25],1.53,a-.96,a+.96,.09,'#364375','xy');
          for(let j=0;j<3;j++)d.box(gx+side*(1.71+j*.22),gy+.13*j,gz,.51,.22,.19,metallic,0,0,side*.56);
          if(!low){
            const wake=(t*2+side*.25)%1;
            d.line([[x+side*.44,y-.21,z],[x+side*.58,y-.36,z+.57],[x+side*.71,y-.5-wake*.17,z+1.48]],.042,glow(c.ice),4);
          }
        }
      }
      d.ring(gx,gy,gz,1.31,.113,glow(s.cut?c.mint:s.ready?c.gold:'#ab7bfb'),'xy',22);
      if(s.cut&&!sector&&!low){
        for(const k of [-1,1]){
          const a=t*3+k*Math.PI/2;
          arc(d,[gx,gy,gz+.13],1.64,a,a+1.45,.048,glow(c.cream),'xy');
        }
      }
      for(let j=0;j<8;j++){
        const a=j*tau/8+t*.52;
        spark(d,[gx+1.31*Math.cos(a),gy+1.31*Math.sin(a),gz],.11,c.cream);
      }
      if(!s.cut)for(const side of [-1,1]){
        d.line([[gx-side*.94,gy-.91,gz],[gx+side*.94,gy+.91,gz]],.084,coral,5);
        gem(d,[gx+side*.69,gy+.69,gz],.14,glow(c.rose));
      }
      d.group({x,y,z,rz:-.08*breathe(t*.6)},()=>{
        for(let i=0;i<4;i++){
          const a=t*3+i*tau/4;
          d.box(.46*Math.cos(a),.46*Math.sin(a),-.31,.84,.34,.12,i%2?c.mint:c.gold,0,0,a+.26);
        }
        animal(d,0,0,0,.56,c.cream,1,t,s.cut);
        if(s.casting)for(let j=0;j<3;j++){
          const h=-.58-(j*.41+t*2)%1.23;
          d.line([[-.28,h,0],[0,h+.19,0],[.28,h,0]],.038,glow(c.mint),4);
        }
      });
    }
    function room(theme,light,colors,camera,backdrop,paint,focus,line){
      return {theme,room:light,colors,accent:colors[3],camera,focus,
        line:s=>s.retry?'다시 한 번!':s.sparkle?'좋았어!':line(s),
        sign(d,ink,lit){
          d.ring(0,0,0,.32,.052,ink,'xy',12);
          d.box(0,0,0,.29,.29,.09,lit,0,0,.785);
          d.box(0,.35,0,.055,.29,.05,ink);
        },
        scene(scene,data,live,add,sector=false){
          const d=scene.ink,s=data.state,low=reduced(),t=low?0:s.elapsed;
          if(!sector)stage(d,s,t,colors,backdrop,low);
          paint(d,s,t,sector,low);
          if(s.flash||s.sparkle){
            const f=s.sparkle?1-s.sparkle/.48:unit((s.elapsed-s.scoredAt)/.79);
            if(!low&&f<1){
              const point=focus(s);
              shards(d,point,f,c.gold,12,1.47,.13);
              if(!sector)d.ring(...point,.47+2.22*f,.092*(1-f),glow(colors[3]),'xy',20);
            }
          }
          return s.actors.map((a,i)=>{
            const lift=paint===bridge?(i?2.35:.39+Math.sin(s.jump*Math.PI)*(low?.49:1.38)):.09;
            const pose=poseFor(data,i,{y:lift,held:a.held,lowMotion:low,
              rz:low?0:a.moving?-.082*a.facing[0]:a.held?.046*breathe(t*.8):0});
            if(!sector)pose.size*=1.24;
            return pose;
          });
        }};
    }
    return {
      bellSwing:room('rail-side','forge',['#392945','#684144','#db9863',c.gold],front([1.12,4.58,17.1],2.51,31),tower,swing,chick,
        s=>s.falling?'그물 유지!':s.ready?'지금 놓기!':s.casting?'그네 밀기':'별 아래 그물'),
      melodyRelay:room('rift','witch',['#252249','#3f376e','#da82c5',c.lilac],front([-2.23,2.34,15.83],2,31),concert,melody,
        s=>s.struck?[2.4,2.57,0]:[-2.4,3.65,0],s=>s.struck?'꼬리 끝까지 꾹!':s.ready?'짧은 음 베기!':'박자 듣기'),
      shadowPuppet:room('crypt','prison',['#38254b','#663861','#cf9a89',c.mint],front([0,2.72,16],2.36,32),theater,shadow,
        s=>[X(s.shadowX),s.shadowH/50,-.6],s=>s.ready?'도장 찍기!':s.cut?'높이 맞추기':'그림자 겹치기'),
      candySpan:room('rail-side','mine',['#283d61','#315173','#bd8166',c.gold],
        ({state:s},low,tall)=>({eye:[low?0:X(s.actors[0].x)*.58,5.16,15.6],target:[low?0:X(s.actors[0].x)*.12,1.83+.22*tall,-.13],fov:32}),
        sweetHills,bridge,s=>W([s.goal,350],1.2),s=>s.jumping?'착지까지 꾹!':s.ready?'점프!':'다리 들어 줘'),
      breezeKite:room('rail-side','prison',['#243655','#32537a','#8fcde1',c.ice],
        ({state:s},low,tall)=>({eye:[low?0:X(s.kiteX)*.66,low?3.86:3.18+s.lift*.004,11.97],
          target:[low?0:X(s.kiteX)*.18,2.41+.18*tall,-.57],fov:41}),
        skyway,wind,kite,s=>s.cut?'높이 유지!':s.ready?'덩굴 베기!':'고리 조준'),
    };
  });
})();
