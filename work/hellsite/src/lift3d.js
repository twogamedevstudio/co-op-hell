/* The galley hoist rises through successive storeys of the castle kitchen. */
(() => {
  'use strict';
  const iron='#413b49', copper='#ab7655', gold='#c99159', beam='#60443f', slate='#443a47';
  const lamp={color:'#efad59',emissive:.75};
  function shaft(d) {
    const bottom=-9,height=53;
    d.box(0,bottom+height*.5,-8.2,31,height,1.25,'#433640');
    for(const x of [-9.1,9.1]){
      d.box(x,bottom+height*.5,-3.8,.75,height,1.29,'#51404b');
      d.tube([x,bottom,-3.01],[x,bottom+height,-3.01],.17,.17,copper,8);
      d.tube([x*.8,bottom,.05],[x*.8,bottom+height,.05],.16,.16,iron,8);
      d.box(x*.8,bottom+height*.5,.11,.26,height,.12,'#938885');
    }
    for(let floor=-1;floor<=6;floor++){
      const y=floor*6.5-.65;
      d.box(0,y-1.35,-6.2,23,.45,3.8,'#685049');
      d.box(0,y-1.13,-4.34,23,.1,.18,gold);
      d.box(0,y+4.51,-7.18,23,.34,.52,'#795b55');
      for(const x of [-6.0,0,6.0]){
        d.box(x,y+1.6,-7.15,3.55,3.55,.38,slate);
        d.box(x,y+1.52,-6.93,2.82,2.62,.16,floor%2===0?'#723f3b':'#563746');
        d.box(x,y+1.5,-6.79,.15,2.65,.18,beam);
        d.box(x,y+1.67,-6.76,2.81,.11,.21,beam);
        d.box(x,y+.12,-6.70,3.77,.25,.68,copper);
        d.box(x,y+.45,-5.14,3.8,.14,1.03,'#81604b');
        for(let j=-1;j<=1;j++){
          const px=x+j*.75;
          if((floor+j)%2===0){
            d.tube([px,y+.52,-5.12],[px,y+.99,-5.12],.235,.277,j===0?'#8a765f':'#819190',8);
            d.tube([px,y+.99,-5.12],[px,y+1.10,-5.12],.28,.22,gold,8);
          }else{
            d.ball(px,y+.81,-5.13,.33,.29,.32,'#b86d38',1);
            d.tube([px,y+1.05,-5.13],[px+.05,y+1.2,-5.12],.07,.04,'#775a43',5);
          }
        }
      }
      for(const x of [-3.0,3.0]){
        const panY=y+2.35;
        d.line([[x-.25,y+4.28,-6.34],[x+.75,y+4.28,-6.34]],.07,gold);
        d.line([[x,y+4.26,-6.34],[x,panY+.39,-6.34]],.052,copper);
        d.tube([x,panY,-6.38],[x,panY,-6.20],.45,.49,copper,14);
        d.tube([x,panY,-6.19],[x,panY,-6.15],.40,.37,'#754e46',14);
      }
      for(const x of [-8.82,8.82]){
        d.ball(x,y+2.55,-3.86,.23,.35,.23,lamp,1);
        d.tube([x,y+2.17,-3.86],[x,y+2.24,-3.86],.27,.21,iron,7);
        d.box(x*.825,y+3,.02,.47,.16,.42,copper);
      }
    }
    // Far counterweight and two cables read at a different depth from the carriage.
    for(const x of [-10.4,10.4])d.tube([x,bottom,-5.9],[x,bottom+height,-5.9],.075,.075,gold,7);
  }
  function carriage(scene,s) {
    const d=scene.ink,spin=s.clock*4.7;
    d.box(0,-.29,0,13.46,.47,4.9,iron);
    d.box(0,-.10,0,13.55,.11,4.96,copper);
    for(let i=0;i<15;i++)d.box((i-7)*.87,-.017,0,.84,.08,4.74,i%3?'#7c5544':'#976b4a');
    for(const z of [-2.16,2.16])d.box(0,-.51,z,13.7,.22,.27,iron);
    for(const x of [-6.62,6.62]){
      for(const z of [-1.95,1.95]){
        d.box(x,.26,z,.20,.93,.21,iron);
        d.tube([x,.56,z],[x,5.49,z],.040,.040,gold,7);
        d.ball(x,.54,z,.14,.14,.14,copper,0);
      }
      for(const cy of [-.47,.51]){
        d.group({x:x*1.035,y:cy,z:.06,rz:spin},()=>{
          d.tube([0,0,-.15],[0,0,.15],.32,.32,iron,10);
          d.tube([0,0,.16],[0,0,.20],.25,.23,copper,10);
          for(let j=0;j<3;j++)d.box(0,0,.21,.038,.36,.04,iron,0,0,j*Math.PI/3);
        });
      }
    }
    for(const x of [-4.8,-2.4,0,2.4,4.8])d.ball(x,-.27,2.46,.077,.077,.04,gold,0);
  }
  window.HellLift3D={shaft,carriage};
})();
