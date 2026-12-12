'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const test=require('node:test');
function fixture(){
  const root={classList:{toggle(){}}},window={},document={documentElement:root,querySelectorAll:()=>[]};
  for(const file of ['touch-controls','pad-input','branch-minigames-3d']){
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'hellsite/src/'+file+'.js'),'utf8'),{window,document});
  }
  const log=[];
  const pads=window.HellPads.create({
    change:(seat,code,on)=>log.push([seat,code,on]),
    display:(i,on)=>window.HellTouchControls.setPad(i,on),
    disconnect:seat=>log.push(['lost',seat]),
  });
  return {pads,log,window,cue:window.HellTouchControls.cue};
}
function port(index,buttons=[],axes=[0,0]){
  return {index,id:'standard-'+index,connected:true,mapping:'standard',axes,
    buttons:Array.from({length:16},(_,i)=>({pressed:buttons.includes(i)}))};
}
test('No claim for an idle pad, slight drift, or a nonstandard device',()=>{
  const {pads,log}=fixture();
  pads.poll([port(0,[],[.38,-.41]),{...port(1,[0]),mapping:''}]);
  assert.deepEqual(log,[]);assert.equal(pads.active(0),false);
});
test('X joins the right side. Sparse slots remain stable after a disconnect.',()=>{
  const {pads,log,cue}=fixture();
  pads.poll([null,null,port(2,[2])]);assert.equal(cue('SPACE + ENTER'),'SPACE + Ⓐ');
  assert.deepEqual(log,[]);
  pads.poll([port(0,[0]),null,port(2,[0])]);
  assert.deepEqual(log,[[0,'Space',true],[1,'Enter',true]]);
  pads.poll([null,null,port(2,[0])]);assert.equal(cue('D+SPACE + ENTER'),'D+SPACE + Ⓐ');
  assert.deepEqual(log.slice(2),[[0,'Space',false],['lost',0]]);
  pads.poll([null,null,port(2,[])]);assert.deepEqual(log.at(-1),[1,'Enter',false]);
  pads.keyboard('Enter');assert.equal(cue('ENTER'),'ENTER');
});
test('Stick hysteresis, diagonals, seat cues, menu and action releases',()=>{
  const {pads,log,cue}=fixture();
  for(const x of [.7,.48,.37,.32,-.71])pads.poll([port(0,[],[x,0])]);
  assert.deepEqual(log,[[0,'KeyD',true],[0,'KeyD',false],[0,'KeyA',true]]);
  assert.equal(cue('W+A+SPACE'),'↑+←+Ⓐ');
  assert.equal(cue('방향키 + ENTER'),'방향키 + ENTER');
  pads.poll([port(0,[0,12,14])]);assert.deepEqual(log.slice(-2),[[0,'KeyW',true],[0,'Space',true]]);
  pads.poll([port(0,[9])]);assert.deepEqual(log.at(-1),[0,'Menu',true]);
  pads.poll([port(0,[4])]);assert.deepEqual(log.at(-1),[0,'KeyQ',true]);
});
test('Inactive windows and held buttons never create an extra confirmation',()=>{
  const {pads,log}=fixture();pads.poll([port(0,[0])]);
  pads.clear();pads.poll([port(0,[0])]);pads.poll([port(0,[])],false);
  pads.poll([port(0,[0])],false);pads.poll([port(0,[0])]);
  assert.deepEqual(log,[[0,'Space',true],[0,'Space',false]]);
});
test('World keycaps split physical keys and show exactly the held subset, including mixed pad and keyboard',()=>{
  const {window,pads}=fixture();
  const down=new Set(['W','A','↑','SPACE']);
  window.HellApp={cueDown:key=>down.has(key)};
  function caps(key,i=0,wait=false){
    const cue=window.HellBranchGames3D.guideCaps({key,wait},i);
    return Array.from(cue.caps,item=>[item.text,item.down]);
  }
  assert.deepEqual(caps('D + SPACE'),[['D',false],['SPACE',true]]);
  assert.deepEqual(caps('↑+→',1),[['↑',true],['→',false]]);
  assert.deepEqual(caps('SPACE',0,true),[['SPACE',false]]);
  pads.poll([port(0,[0])]);
  assert.deepEqual(caps('W+A+SPACE'),[['↖',true],['Ⓐ',true]]);
  assert.deepEqual(caps('W+D'),[['↗',false]]);
  assert.deepEqual(caps('↑+→',1),[['↑',true],['→',false]]);
  pads.poll([port(0,[0]),port(1,[0])]);
  assert.deepEqual(caps('↑+→',1),[['↗',false]]);
});
test('A new modal consumes only one confirmation, even on a simultaneous press',()=>{
  const log=[];
  const window={};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'hellsite/src/pad-input.js'),'utf8'),{window});
  const ctx=window.HellPads.create({change:(i,c,down)=>{if(down){log.push(c);ctx.clear();}},
    disconnect(){},display(){}});
  ctx.poll([port(0,[0]),port(1,[0])]);
  ctx.poll([port(0,[0]),port(1,[0])]);
  assert.deepEqual(log,['Space']);
});
