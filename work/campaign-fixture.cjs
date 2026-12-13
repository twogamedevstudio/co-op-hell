const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto:crypto}=require('node:crypto');

module.exports=function campaignFixture(){
  const noop=()=>{},nodes=new Map(),storage=new Map([['hell.run.cycle','1'],['hell.endless.best','1']]),writes=[];
  function element(){
    const attrs=new Map();
    return {children:[],dataset:{},style:{setProperty(key,value){this[key]=value;}},classList:{add:noop,toggle:noop,remove:noop},
      append(...items){this.children.push(...items);},prepend(...items){this.children.unshift(...items);},
      replaceChildren(...items){this.children=items;},get firstElementChild(){return this.children[0];},
      querySelector:get,querySelectorAll:()=>[],closest:get,
      setAttribute:(key,value)=>attrs.set(key,String(value)),getAttribute:key=>attrs.get(key)??null,
      toggleAttribute:(key,on)=>on?attrs.set(key,''):attrs.delete(key),hasAttribute:key=>attrs.has(key),
      showModal(){this.open=true;},close(){this.open=false;},remove(){document.body.children=document.body.children.filter(el=>el!==this);},
      addEventListener:noop,focus:noop,blur:noop,getContext(){return {canvas:this};},click(){this.onclick();}};
  }
  function get(id){
    if(!nodes.has(id)){
      const node=element();node.parentElement=element();node.append(element());nodes.set(id,node);
    }
    return nodes.get(id);
  }
  const document={body:element(),documentElement:element(),querySelector:get,querySelectorAll:()=>[],getElementById:get,addEventListener:noop,
    createElement:element,createElementNS:element};
  const w={matchMedia:()=>({matches:true}),addEventListener:noop,HellTouchControls:{connect:()=>({clear:noop})},
    Hell3D:{withPlayfield:noop},HellGateIntro:{still:noop,play:(_,direction,covered,done)=>{covered?.();done?.();}},
    HellWitchDialogue:{mount:()=>({clear:noop,draw:noop}),line:()=>''},HellArt:{preload:()=>Promise.resolve()},
    HellRun:{preview:()=>({}),suspend:noop}};
  const ctx=vm.createContext({window:w,document,crypto,performance:{now:()=>0},requestAnimationFrame:noop,
    Math:Object.assign(Object.create(Math),{random:()=>.99}),localStorage:{getItem:k=>storage.get(k)??null,
      setItem(k,v){storage.set(k,v);writes.push(k);}}});
  for(const name of ['display','body-parts','demo-form-tools','demo-transform-3d','witch-failure','demo-combine-3d','cart-crossfire',
    'runaway-cart','cart-hud','branch-minigames','endless','demo-b','demo-campaign','sound-mix','duo-records','app']){
    const file=path.join(__dirname,'hellsite','src',name+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
  }
  const campaign=w.HellDemoCampaign,body=w.HellBodyParts;
  const step=(dt=.05)=>campaign.update(dt,{p1:{held:true},p2:{held:true}},dt,false);
  const until=predicate=>{
    for(let i=0;i<3000;i++){if(predicate(campaign.inspect()))return;step();}
    assert.fail('campaign did not reach the expected state: '+campaign.inspect().phase);
  };
  const contents=node=>[node,...node.children.flatMap(contents)];
  const card=()=>contents(get('.demo-card'));
  return {w,body,campaign,get,storage,writes,step,until,card};
};
