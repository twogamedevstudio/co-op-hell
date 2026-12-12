'use strict';
// Read the control hints in the same way as two players using an eight-way keyboard.
// The warden's identity is learned only while it is lit, then tracked across the shuffle.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const {window:w}=require('./export-unity.cjs');
for(const file of ['demo-mine-forge-3d','demo-prison-3d']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'hellsite','src',file+'.js'),'utf8'),{window:w});
}
function pressKey(prompt){
  if(!prompt?.key||prompt.wait||prompt.release||prompt.key.includes('놓기'))return {};
  const key=prompt.key;
  if(key==='SPACE'||key==='ENTER')return {held:true,tap:!prompt.hold};
  assert.ok(!['WASD','방향키'].includes(key),'a visible destination needs a direction');
  const x=Number(/[D→]/.test(key))-Number(/[A←]/.test(key));
  const y=Number(/[S↓]/.test(key))-Number(/[W↑]/.test(key));
  const norm=x&&y?Math.SQRT2:1;
  return {x:x/norm,y:y/norm};
}
function follow(stage,seed,delay,rate,buff){
  const body=w.HellBodyParts,parts=body.createState(2);
  if(buff)parts.parts=[['leftLeg','rightLeg'],['rightLeg']];
  body.activeState.set(parts);
  const game=w.HellDemoB.create(stage,['sword','wand'],seed);
  let result,seen=-1;
  const next=[.28,.39],hold=[false,false],controls=[{},{}];
  for(let frame=0;frame<rate*80&&!result;frame++){
    const time=frame/rate,view=game.view(),s=view.state;
    const guides=(stage===1?w.HellDemoMineForge3D:w.HellDemoPrison3D).guidePrompts(view);
    if(view.mission.active?.id==='warden'){
      const lit=s.ghosts.find(o=>o.lit);
      if(lit)seen=lit.id;
      let aim=null;
      if(s.warden.phase==='guess')aim=s.ghosts.find(o=>o.id===seen);
      if(s.warden.phase==='reveal')aim=s.ghosts.at(-1);
      if(aim&&view.selected[1]?.id!==aim.id)
        guides[1]=w.HellBranchGames3D.directKey({key:'방향키'},1,s.actors[1],[aim.x,aim.y],14);
    }
    const input={};
    for(let i=0;i<2;i++){
      if(time+1e-8>=next[i]){
        next[i]+=delay*(i?.91:1);
        controls[i]=pressKey(guides[i]);
      }
      const control=controls[i],held=!!control.held;
      input[i?'p2':'p1']={x:control.x||0,y:control.y||0,action:held&&!hold[i],held};
      hold[i]=held;
      if(control.tap)control.held=false;
    }
    result=game.tick(1/rate,input);
  }
  const view=game.view();
  assert.equal(result,'win',JSON.stringify({stage,seed,delay,rate,buff,completed:view.state.complete,
    phase:view.state.phase??view.mission.active?.id}));
  return view.state.elapsed;
}
let total=0,worst=0;
for(const stage of [1,2])for(const delay of [.14,.18,.21,.24,.26,.3,.36]){
  for(const seed of [13,71,5,45,12891,3063,19284,828,3,912,31]){
    worst=Math.max(worst,follow(stage,seed,delay,60,false));total++;
  }
}
for(const stage of [1,2])for(const hz of [30,60,144])for(const delay of [.16,.23,.30]){
  worst=Math.max(worst,follow(stage,83+hz,delay,hz,true));total++;
}
console.log('PASS  '+total+' forge/prison games, longest '+worst.toFixed(2)+' s');
