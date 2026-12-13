(() => {
  'use strict';
  const key='hell.endless.best',winsKey='hell.endless.bestWins';
  const read=k=>{try{const n=Number(globalThis.localStorage?.getItem(k));return Number.isSafeInteger(n)&&n>0?n:0;}catch{return 0;}};
  const bestWins=()=>read(winsKey);
  const save=(k,n)=>{try{globalThis.localStorage?.setItem(k,String(n));}catch{}};
  function bag(items,random){
    let left=[],last;
    return ()=>{
      if(!left.length)left=items.slice();
      const choices=left.length>1?left.filter(item=>item!==last):left;
      last=choices[Math.floor(random()*choices.length)];
      left.splice(left.indexOf(last),1);
      return last;
    };
  }

  function create(games,body,random=Math.random){
    const {forge,prison,endlessWitch}=window.HellDemoB.clocks;
    const base=[window.HellRunawayCart.compactDuration,forge,prison];
    const native=['sword','wand'], classics=[0,1,2].map(stage=>({stage,branch:null,forms:()=>native.slice()}));
    const branches=games.LIST.map(meta=>{
      const board={stage:meta.stage,branch:meta.id,seconds:meta.duration??games.durationFor?.(meta.id)??27};
      if(meta.success)return {...board,success:true,forms:()=>meta.forms};
      const [left,right]=games.requiredForms(meta.id);
      const forms=bag(left.flatMap(a=>right.map(b=>[a,b])),random);
      return {...board,forms};
    });
    const draw=bag([...classics,...branches],random),recent=[];
    const state={round:0,lives:3,cleared:0,score:0,best:read(key),bestWins:bestWins(),record:false,over:false};
    let assistedRun=false;
    let current=null;
    return {
      state,
      next(){
        if(state.over||current)return null;
        const round=++state.round,boss=round%5===0;
        const entry=boss?{stage:3,branch:null,forms:()=>native.slice()}:draw();
        const opening=recent.length===3&&recent[0].success?recent[0].branch:null;
        const bossBranches=boss?[opening,...recent.slice(-2).map(board=>board.branch)]:null;
        if(entry.branch){
          const i=recent.indexOf(entry);
          if(i>=0)recent.splice(i,1);
          recent.push(entry);
          if(recent.length>3)recent.shift();
        }
        const needed=boss||round<=5?2:3;
        const seconds=entry.seconds??base[entry.stage];
        const duration=boss?endlessWitch:needed===2?seconds*.76-.6*(round-1):
          Math.max(seconds*.93,seconds-.4*(round-5));
        current={stage:entry.stage,branch:entry.branch,forms:entry.forms().slice(),bossBranches,
          duration:Math.round(duration*10)/10,needed};
        return current;
      },
      finish(win,parts,assisted=false){
        if(!current)return;
        assistedRun=assistedRun||assisted;
        const losses=[null,null];
        if(win){
          state.cleared++;
          state.score+=1+parts.parts.filter(list=>list.length===body.ORDER.length).length;
          if(current.bossBranches)state.lives=Math.min(3,state.lives+1);
        }else{
          const [a,b]=parts.parts;
          const take=a.length===b.length?(random()<.5?a:b):a.length>b.length?a:b;
          if(take.length)[losses[take===a?0:1]]=take.splice(Math.floor(random()*take.length),1);
          state.over=--state.lives===0;
          if(state.over&&!assistedRun){
            state.bestWins=Math.max(state.bestWins,bestWins());
            state.best=Math.max(state.best,read(key));
            if(state.cleared>state.bestWins){
              state.record=true;state.bestWins=state.cleared;save(winsKey,state.bestWins);
            }
            if(state.score>state.best){state.best=state.score;save(key,state.best);}
          }
        }
        current=null;
        return losses;
      },
    };
  }
  window.HellEndless=Object.freeze({create,bestWins});
})();
