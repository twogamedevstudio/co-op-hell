'use strict';
// npm install --no-save playwright-core, then CHROME_PATH=... node work/verify-browser.cjs [index.html] [screenshots-dir]
// Only temporary browser contexts. Never submit results to the player's profile.
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const input=process.argv[2]||path.join(__dirname,'hellsite','dist','index.html');
const file=pathToFileURL(path.resolve(input)).href;
const chrome=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>fs.existsSync(p));
const output=process.argv[3];
if(output)fs.mkdirSync(output,{recursive:true});
const errors=[];
async function open(browser,mobile=false){
  const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:720},
    hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
  page.setDefaultTimeout(36000);
  page.on('pageerror',e=>errors.push(String(e.stack).slice(0,620)));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,210));});
  page.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('external request '+r.url());});
  await page.goto(file);await page.waitForFunction(()=>window.HellApp);
  await page.evaluate(()=>document.fonts.ready);
  const font=await page.evaluate(()=>[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family.replace(/["']/g,'')));
  for(const name of ['Noto Sans KR','esamanru','Coop Hell Reactions'])assert.ok(font.includes(name),name+' not ready '+font.join(','));
  return page;
}
const phase=(p,name)=>p.waitForFunction(n=>HellDemoCampaign.inspect()?.phase===n,name);
const shot=async(p,name)=>{if(output)await p.screenshot({path:path.join(output,name+'.png')});};
const checkBounds=async(page,selector)=>{
  const rows=await page.locator(selector).evaluateAll(items=>items.filter(x=>x.getClientRects().length).map(el=>{
    const r=el.getBoundingClientRect();return [el.className,r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
      el.scrollHeight<=el.clientHeight+2,el.scrollWidth<=el.clientWidth+2];
  }));
  assert.ok(rows.length&&rows.every(r=>r.slice(1).every(Boolean)),selector+' overflow '+JSON.stringify(rows));
};
async function preferences(browser){
  const page=await open(browser);
  const q=s=>page.locator(s);
  const expressionsOnly=()=>page.evaluate(async()=>{
    await HellArt.preload();
    const atlas=HellArt.get('reactions'),cell=document.createElement('canvas');
    cell.width=cell.height=atlas.naturalHeight/2;
    const ctx=cell.getContext('2d'),size=cell.width;
    return [0,1].every(player=>{
      ctx.clearRect(0,0,size,size);
      ctx.drawImage(atlas,0,player*size,size,size,0,0,size,size);
      return Hell3D.faceCell(player,'idle').toDataURL()===cell.toDataURL();
    });
  });
  await q('#optionsBtn').click();
  await checkBounds(page,'[data-display],#mixBtn,#creditsBtn,#helpBtn');
  await q('[data-display="quality"][data-value="2"]').click();
  await q('[data-display="motion"][data-value="1"]').click();
  await q('#mixBtn').click();
  await checkBounds(page,'.mix-row,.mix-option');
  await q('[data-track="music"][data-value="1"]').click();
  await q('[data-track="effects"][data-value="0"]').click();
  await q('[data-track="voice"][data-value="2"]').click();
  await shot(page,'12-mix');
  await page.evaluate(()=>{
    const settings=JSON.parse(localStorage.getItem('hell.display'));
    localStorage.setItem('hell.display',JSON.stringify({...settings,face:0}));
  });
  await page.reload();await page.waitForFunction(()=>window.HellApp);
  const levels=await page.evaluate(()=>[HellSoundMix.music,HellSoundMix.effects,HellSoundMix.voice]);
  assert.deepEqual(levels,[.42,0,2]);
  assert.deepEqual(await page.evaluate(()=>[HellDisplay.lowMotion,HellDisplay.scale(1280,720)]),[true,.62]);
  assert.ok(await expressionsOnly(),'legacy portrait setting must show the original expressions on both objects');
  console.log('PASS  both expression decals survive a saved portrait preference and reduced-motion reload');
  await page.evaluate(()=>{
    // Test a browser that lists remote voices first and a late onstart callback.
    window.recorded=[];window.cancels=0;
    window.localKo={lang:'ko-KR',name:'test Korean',localService:true};
    window.localTwo={lang:'ko-KR',name:'second voice',localService:true};
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
      getVoices:()=>[{lang:'ko-KR',localService:false},{lang:'en',localService:true},window.localKo,window.localTwo],
      speak(u){if(!u.voice.localService||u.voice.lang!=='ko-KR')throw Error('unsuitable voice');window.recorded.push([u.text,u.pitch,u.rate,u.voice.name]);this.speaking=true;u.onstart();},
      cancel(){this.speaking=false;window.cancels++;}
    }});
    Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(line){this.text=line;}}});
  });
  await q('#startBtn').click();
  await q('.ci-auto').click();await page.waitForFunction(()=>window.recorded.length>=1);
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>window.recorded.length===2);
  const report=await page.evaluate(()=>({read:recorded,cancels}));
  assert.ok(report.cancels>=1&&report.read[0][1]<report.read[1][1],JSON.stringify(report));
  assert.notEqual(report.read[0][3],report.read[1][3]);
  assert.ok(report.read[0][0].includes('문은')&&report.read[1][0].includes('같이'));
  await page.keyboard.press('Escape');await phase(page,'brief');
  assert.equal(await page.evaluate(()=>speechSynthesis.speaking),false);
  await page.evaluate(()=>HellApp.title());
  await page.setViewportSize({width:667,height:375});
  await q('#optionsBtn').click();await checkBounds(page,'#mixBtn,#helpBtn,#creditsBtn,[data-display]');
  await shot(page,'13-compact-options');
  await q('[data-display="quality"][data-value="1"]').click();
  await q('[data-display="motion"][data-value="0"]').click();
  assert.deepEqual(await page.evaluate(()=>[HellDisplay.lowMotion,HellDisplay.scale(1280,720)]),[false,1]);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.documentElement.hasAttribute('data-low-motion'));
  await q('#mixBtn').click();await checkBounds(page,'.mix-row,.mix-option');
  await page.evaluate(()=>{speechSynthesis.getVoices=()=>[{lang:'ko-KR',localService:false}];});
  await q('[data-track="voice"][data-value="2"]').click();
  assert.ok((await q('.reading-note').textContent()).includes('캐릭터음'));
  assert.equal(await page.evaluate(()=>recorded.length),2);
  await shot(page,'13-compact-sound');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'mixBtn');
  await page.keyboard.press('Escape');
  // Unlock an ordinary ending in this isolated profile to verify wardrobe round trips.
  await page.setViewportSize({width:1280,height:720});
  const roster=[['leftArm','rightArm','rightLeg','torso'],['leftArm','rightArm','leftLeg','torso']];
  const actual=await page.evaluate(parts=>{
    const b=HellBodyParts;
    HellApp.startCampaign();
    b.activeState.set({...b.createState(0),parts});
    HellApp.startOutro();
    const result=JSON.parse(localStorage.getItem('hell.story.normal.parts'));
    HellApp.title();
    const poster=Hell3D.poster;
    window.playback=[];
    Hell3D.poster=(c,mode,t,o)=>{if(mode==='clink')playback.push(o.pieces);return poster(c,mode,t,o);};
    return result;
  },roster);
  assert.deepEqual(actual,roster);
  await q('#albumBtn').click();
  await q('.book-scenes button').filter({hasText:'일반 엔딩'}).click();
  await q('.ci-auto').click();
  await page.keyboard.press('Enter');await page.keyboard.press('Enter');
  await page.waitForFunction(()=>window.playback.length>0);
  assert.deepEqual(await page.evaluate(()=>playback[0]),roster);
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('.ci-shell')?.dataset.shot==='outro-clink');
  await shot(page,'14-remembered-parts');
  await page.keyboard.press('Escape');
  await page.close();
  console.log('PASS  adaptive resolution, reduced motion, recovered parts in ending and replay');
  console.log('PASS  sound mix persisted, local Korean voice selection, speaker change, skip cancellation and offline fallback');
}
async function playDrum(page,targetComplete){
  const key=page.keyboard;
  const progress=()=>page.evaluate(()=>{
    const {phase,board}=HellDemoCampaign.inspect();
    return {phase,complete:board?.complete};
  });
  let {phase,complete}=await progress();
  // Keyboard edges are generated only from visible cues. No automated solver, clock jump or debug outcome.
  for(let i=0;i<targetComplete*4&&phase==='play'&&complete<targetComplete;i++){
    await page.waitForFunction(()=>HellDemoCampaign.inspect().board?.prompts[0]?.hold);
    await key.down('Space');
    await page.waitForFunction(()=>HellDemoCampaign.inspect().board?.prompts[0]?.release);
    if(!i&&targetComplete===3)await shot(page,'03-pull');
    await key.up('Space');
    await page.waitForFunction(()=>HellDemoCampaign.inspect().board?.prompts[1]?.ready);
    await key.press('Enter');
    await page.waitForFunction(before=>{
      const {phase,board}=HellDemoCampaign.inspect();
      return phase!=='play'||board.complete>before||!board.prompts[1]?.ready;
    },complete,{timeout:8900});
    ({phase,complete}=await progress());
  }
  assert.ok(phase!=='play'||complete>=targetComplete);
}
// The empty hearts used to have the right DOM class but were painted full by
// the shared symbol. Sample the three actual icon interiors after compositing.
async function checkLives(page,lives){
  const row=page.locator('.marathon b');
  await page.waitForFunction(()=>!HellGateIntro.active);
  await page.waitForTimeout(440);
  assert.equal(await row.locator('.full').count(),lives);
  assert.equal(await row.locator('.empty').count(),3-lives);
  const png=(await row.screenshot()).toString('base64');
  const visible=await page.evaluate(async b64=>{
    const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();
    const w=img.width,h=img.height,canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
    const data=ctx.getImageData(0,0,w,h).data,red=[0,0,0],outlines=[0,0,0];
    for(let i=0;i<data.length;i+=4){
      const part=Math.floor((i/4%w)*3/w),r=data[i],g=data[i+1],b=data[i+2];
      if(r>210&&g<148&&b<163)red[part]++;
      if(r>100&&g>85&&b>104)outlines[part]++;
    }
    return red.map((n,i)=>n>12?'full':outlines[i]>8?'empty':'invisible');
  },png);
  assert.deepEqual(visible,Array.from({length:3},(_,i)=>i<lives?'full':'empty'));
}
async function marathon(browser){
  const page=await open(browser),q=s=>page.locator(s),key=page.keyboard;
  // Draw fresh bags to start in a particular room. All results and saves come
  // from ordinary play, including the clock and the two keyboard tracks.
  const draw=async id=>{
    await page.evaluate(target=>{
      const c=HellDemoCampaign;
      for(let i=0;i<300;i++){
        const info=c.inspect();
        if(target==='cart'?info.cart:info.forcedBranch===target)return;
        c.startEndless();
      }
      throw Error('Could not draw '+target);
    },id);
    await advance(3,id==='cart');
    const startRem=await page.evaluate(()=>HellDemoCampaign.inspect().remaining);
    await key.down('Space');await key.down('Enter');await phase(page,'play');await key.up('Space');await key.up('Enter');
    await page.waitForFunction(startRem=>HellDemoCampaign.inspect().remaining<startRem-0.08,startRem);
  };
  const advance=async (target,afterReload=false)=>{
    const result=await page.evaluate(goal=>{
      const c=HellDemoCampaign,empty={p1:{x:0,y:0},p2:{x:0,y:0}},hold={p1:{held:true},p2:{held:true}};
      for(let i=0;i<6500;i++){
        if(HellGateIntro.active){HellGateIntro.skip();continue;}
        const info=c.inspect(),state=info.endless.state;
        if(info.assisted)throw Error('Unexpected assisted run');
        if(state.lives===goal&&info.phase===(goal?'brief':'summary')){
          return [state.round,state.lives,state.cleared,localStorage.getItem('hell.endless.bestWins'),localStorage.getItem('hell.endless.best')];
        }
        if(info.phase==='parts'){
          for(const seat of document.querySelectorAll('.part-seats section'))seat.querySelector('[data-part]:not(:disabled)')?.click();
        }
        if(['transform','combine','partLoss'].includes(info.phase))document.querySelector('.spell-skip')?.click();
        if(!HellGateIntro.active)c.update(.05,c.inspect().phase==='brief'?hold:empty,.05,false);
      }
      throw Error('Timed out at '+c.inspect().phase);
    },target);
    const round=target===3?1:Math.min(4,5-target),saved=target===0||afterReload?'1':null;
    assert.deepEqual(result,[round,target,target===3?0:1,saved,saved]);
  };
  await q('#endlessMode').click();await q('#startBtn').click();
  await draw('ghostDrum');await checkLives(page,3);
  await playDrum(page,2);
  await phase(page,'parts');
  assert.equal(await page.evaluate(()=>localStorage.getItem('hell.endless.bestWins')),null);
  for(const lives of [2,1,0]){
    await advance(lives);await checkLives(page,lives);
    assert.equal(await q('#partsStrip .lit').count(),Math.max(0,lives-1));
    await shot(page,'15-endless-'+lives);
  }
  await page.waitForFunction(()=>HellDemoCampaign.cardReadable);
  assert.equal(await q('.finish-stamp b').textContent(),'1승');
  await page.reload();await page.waitForFunction(()=>window.HellApp);
  await q('#endlessMode').click();await shot(page,'16-endless-title');await q('#startBtn').click();
  await draw('cart');
  // Hold the same cart frame while measuring four layouts. A real idle cart can
  // crash before a software renderer has finished four screenshots.
  await page.evaluate(()=>Object.defineProperty(document,'hidden',{configurable:true,value:true}));
  await checkLives(page,3);
  assert.equal(await q('.marathon em').textContent(),'최고 1승');
  await q('.cart-dashboard').waitFor();
  assert.equal(await q('.cart-hull i').count(),await page.evaluate(()=>HellDemoCampaign.inspect().cart.maxHp));
  for(const [width,height] of [[1280,720],[844,390],[667,375],[568,320]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(170);
    const a=await q('.demo-track').boundingBox(),b=await q('.cart-dashboard').boundingBox();
    await shot(page,'17-cart-'+width);
    assert.ok(a.x+a.width+2<=b.x||a.y+a.height<=b.y,'Overlapping cart HUD at '+width);
    // Feedback bubbles deliberately sit below the dashboard.
    assert.ok(b.y>=0&&b.y+b.height<=height&&b.x+b.width<=width);
    await checkBounds(page,'#partsStrip,.marathon,.cart-vitals,.cart-hull i');
  }
  await page.close();
  console.log('PASS  endless keyboard win, three losses, painted hearts, high wins after reload and cart HUD');
}
async function desktop(browser){
  const page=await open(browser),q=sel=>page.locator(sel),key=page.keyboard;
  await checkBounds(page,'#startBtn,.mode-select');await shot(page,'01-title');
  await page.evaluate(()=>localStorage.setItem('hell.story.introSeen','moon-cast'));
  await page.reload();
  await page.waitForFunction(()=>window.HellApp);
  const opening=q('#introView');
  const seeds=[];
  for(let i=0;i<5;i++){
    await q('#startBtn').click();
    await q('.ci-shell').waitFor({state:'visible'});
    if(i===0){
      await q('.ci-auto').click();
      assert.ok(await opening.getByText('성문 앞').isVisible(),'Seeing the previous intro must not skip the new opening');
      await shot(page,'02-intro');
      await key.press('Enter');await opening.getByText('마법사',{exact:true}).waitFor();
    }else assert.ok(await opening.getByRole('button',{name:/출발/}).isVisible(),'A repeat visit should open on the encore');
    await key.press('Escape');await phase(page,'brief');
    const report=await page.evaluate(()=>{
      const {cycle,seed,stageSeed}=HellDemoCampaign.inspect();
      return {cycle,seed,ok:cycle===HellBodyParts.cycleForSeed(seed)&&stageSeed===HellBodyParts.stageSeed(seed,0)};
    });
    assert.ok(report.ok);seeds.push(report.seed);
    await page.evaluate(()=>HellApp.title());
    if(i===0)await page.reload();
  }
  assert.ok(new Set(seeds).size>1);
  console.log('PASS  story starts, full opening + encore, seed and course mapping');
  await q('#singleMode').click();await q('#startBtn').click();
  assert.equal(await q('[data-board]').count(),15);
  await q('[data-board="ghostDrum"]').click();await phase(page,'brief');
  const startRem=await page.evaluate(()=>HellDemoCampaign.inspect().remaining);
  await key.down('Space');await page.waitForFunction(()=>document.querySelector('.unlock-label[data-player="1"]').classList.contains('full'));
  assert.equal(await page.evaluate(()=>HellDemoCampaign.inspect().phase),'brief','one key must not open the gate');
  await key.down('Enter');await phase(page,'play');await key.up('Enter');await key.up('Space');
  await page.waitForFunction(startRem=>HellDemoCampaign.inspect().remaining<startRem-0.08,startRem);
  await key.press('Escape');await page.getByRole('button',{name:'계속하기'}).waitFor();
  const remaining=await page.evaluate(()=>HellDemoCampaign.inspect().remaining);await page.waitForTimeout(350);
  assert.equal(await page.evaluate(()=>HellDemoCampaign.inspect().remaining),remaining);
  await key.press('Escape');
  await playDrum(page,3);
  await phase(page,'summary');await page.waitForFunction(()=>HellDemoCampaign.cardReadable);
  assert.equal(await q('.finish-stamp svg.earned').count(),3);
  assert.equal(await page.evaluate(()=>HellDemoCampaign.inspect().assisted),false);
  await checkBounds(page,'.demo-card,.demo-actions');await shot(page,'04-win');
  await key.press('ArrowRight');await key.press('Enter');
  await q('[data-board="ghostDrum"]').waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.board),'ghostDrum');
  console.log('PASS  two-key gate, freeze/resume, drum win from cues, keyboard result picker');
  for(const id of ['lanternLabyrinth','steamSluice','shieldVolley','sledGale']){
    await q('[data-board="'+id+'"]').click();await phase(page,'brief');
    await checkBounds(page,'.demo-card,.unlock-label');
    assert.equal(await page.evaluate(()=>HellDemoCampaign.inspect().single),id);
    await page.waitForTimeout(360);await shot(page,'05-'+id);
    await key.press('Escape');await page.getByRole('button',{name:'다른 게임'}).click();
    await q('[data-board="'+id+'"]').waitFor();
  }
  await key.press('Escape');await q('#endlessMode').click();await q('#startBtn').click();
  await page.waitForFunction(()=>HellDemoCampaign.endless);
  assert.equal(await q('.marathon .full').count(),3);await shot(page,'06-endless');
  assert.equal(await page.evaluate(()=>localStorage.getItem('hell.endless.bestWins')),null);
  await page.evaluate(()=>HellApp.title());
  console.log('PASS  four revised gates, direct return, endless entry and isolated score');
  await page.close();
}
// Observe the keycaps actually painted this frame, including occlusion and
// waiting colours. The game state is consulted for life cycle and score only.
// No solution paths, target positions, frame skips or debug input are used.
async function keycaps(browser,filter){
  const page=await open(browser),q=sel=>page.locator(sel),key=page.keyboard;
  await page.setViewportSize({width:960,height:540});
  await page.evaluate(()=>{
    const draw=CanvasRenderingContext2D.prototype.fillText;
    const keys=new Set(['A','D','W','S','←','→','↑','↓','SPACE','ENTER']);
    const verbs=new Set(['연타','꾹','떼기','제동','멈춤','한 번 더','톡','유지']);
    let seat=-1,seen=[null,null],frame=0;
    CanvasRenderingContext2D.prototype.fillText=function(text,x,y,maxWidth){
      const value=String(text);
      if(value==='1P'||value==='2P'){
        seat=value==='1P'?0:1;
        seen[seat]={y,keys:[],verb:'',lit:false};
      }else if(seat!==-1&&Math.abs(seen[seat].y-y)<6){
        if(maxWidth>0&&keys.has(value)){
          seen[seat].keys.push(value);
          // A waiting key has coloured lettering instead of dark ink.
          seen[seat].lit=this.fillStyle==='#1a1926';
        }else if(verbs.has(value))seen[seat].verb=value;
      }
      return draw.apply(this,arguments);
    };
    const sample=()=>{
      window.capSample={number:++frame,seats:seen};seen=[null,null];seat=-1;
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  const alias={'←':'ArrowLeft','→':'ArrowRight','↑':'ArrowUp','↓':'ArrowDown',SPACE:'Space',ENTER:'Enter',
    A:'KeyA',D:'KeyD',S:'KeyS',W:'KeyW'};
  const active=new Set(),failed=[];
  async function apply(next,pulses=[]){
    for(const code of Array.from(active))if(!next.has(code)){
      await key.up(code);active.delete(code);
    }
    for(const code of next)if(!active.has(code)){
      await key.down(code);active.add(code);
    }
    for(const code of pulses)await key.press(code);
  }
  await q('#singleMode').click();await q('#startBtn').click();
  const ids=await q('[data-board]').evaluateAll(items=>items.map(item=>item.dataset.board));
  assert.equal(ids.length,15);
  const selected=filter==='all'?ids:filter.split(',');
  for(const id of selected){
    assert.ok(ids.includes(id),'Unknown board '+id);
    await q('[data-board="'+id+'"]').click();await phase(page,'brief');
    await apply(new Set(['Space','Enter']));await phase(page,'play');await apply(new Set());
    let prior=-1,lit=[0,0],last=0,done=0,stale=0,summary=false;
    const trace=[];
    const start=Date.now();
    while(Date.now()-start<180000){
      const state=await page.evaluate(()=>{
        const info=HellDemoCampaign.inspect();
        return {phase:info?.phase,complete:info?.board?.complete,assisted:info?.assisted,...window.capSample};
      });
      assert.equal(state.assisted,false);
      if(state.phase!=='play'){summary=state.phase==='summary';break;}
      if(state.number===prior){await page.waitForTimeout(20);continue;}
      prior=state.number;
      const next=new Set(),pulse=[];
      for(const [i,p] of state.seats.entries()){
        if(!p?.lit||!p.keys.length||p.verb==='떼기')continue;
        lit[i]++;
        for(const input of p.keys){
          const code=alias[input];
          if((code==='Space'||code==='Enter')&&!['제동','꾹','유지','멈춤'].includes(p.verb))pulse.push(code);
          else next.add(code);
        }
      }
      if(state.complete!==done){done=state.complete;stale=0;}
      if(++stale>1200)break;
      const current=done+' '+[...next].join('+')+' / '+pulse.join('+');
      if(trace.at(-1)!==current){trace.push(current);if(trace.length>17)trace.shift();}
      await apply(next,pulse);
      // Cap repeated taps without starving either seat on a slow renderer.
      const t=Date.now();
      await page.waitForTimeout(Math.max(20,125-(t-last)));last=t;
    }
    await apply(new Set());
    if(summary)await page.waitForFunction(()=>HellDemoCampaign.cardReadable);
    const stars=await q('.finish-stamp svg.earned').count();
    const ok=summary&&stars===3&&lit.every(n=>n>0);
    console.log(ok?'PASS':'FAIL','painted keycaps',id,stars+'/3',lit,'frames with actionable keys');
    if(!ok){
      console.log('Last transitions',trace.join(' → '));failed.push(id);
      await shot(page,'keys-failed-'+id);
    }else await shot(page,'keys-win-'+id);
    if(!summary)await key.press('Escape');
    await page.getByRole('button',{name:'다른 게임'}).click();
    await q('[data-board="'+id+'"]').waitFor();
  }
  await page.close();
  assert.deepEqual(failed,[]);
}
async function journeys(browser){
  const page=await open(browser);
  await page.locator('#soundBtn').click();
  const routeIds=[['barrelBlast','ghostTether'],['lanternLabyrinth','steamSluice'],['shieldVolley','sledGale'],
    ['magnetCrane','ghostDrum'],['duckParade','cakeFlight']];
  const samples=[...[0,1,2,3,4].map(c=>[c,'WWW']),...[0,1,2,3,4].map(c=>[c,'LLW']),[3,'LWW'],[4,'WLW']];
  for(const [cycle,script] of samples){
    await page.locator('#startBtn').click();await page.keyboard.press('Escape');
    const result=await page.evaluate(([cycle,script])=>{
      const c=HellDemoCampaign,b=HellBodyParts,seed=Math.floor((cycle+.42)*4294967296/5)>>>0;
      c.start(0,false,null,[0,0,0],b.createState(cycle),{seed});
      const branches=[],empty={p1:{},p2:{}},q=s=>document.querySelector(s);
      const retry=cycle===3&&script==='LLW';
      let info,checkpoint,retried=false,shouldRetry=false;
      for(let i=0;i<20000;i++){
        if(HellGateIntro.active){HellGateIntro.skip();continue;}
        if(HellIntro.isOutro)break;
        info=c.inspect();
        if(info.phase==='brief'){
          branches.push(info.branches[info.stage]?.id??null);
          if(info.stage===3)checkpoint=JSON.stringify([info.stageSeed,b.activeState.get()]);
          // The losses are explicit fixtures. All victories are earned with the room's normal input solver.
          if(script[info.stage]==='L')c.forceOutcome('lose');else c.startAutoplay('win');
        }else if(info.phase==='parts'){
          for(const section of document.querySelectorAll('.part-seats section'))
            section.querySelector('[data-part]:not(:disabled)')?.click();
          if(info.stage===3&&retry&&!retried)shouldRetry=true;
          c.update(.05,empty,.5,false);
        }else if(info.phase==='play'&&shouldRetry){
          shouldRetry=false;
          if(JSON.stringify([info.stageSeed,b.activeState.get()])===checkpoint)throw Error('reward not applied');
          c.forceOutcome('lose');
        }else if(info.phase==='defeat'){
          if(!retry||retried)throw Error('unexpected boss defeat');
          q('.demo-actions button').click();
          if(JSON.stringify([c.inspect().stageSeed,b.activeState.get()])!==checkpoint)throw Error('boss retry drift');
          retried=true;c.startAutoplay('win');
        }else if(['transform','combine','partLoss'].includes(info.phase))q('.spell-skip').click();
        else c.update(1/30,empty,1/30,false);
      }
      return {branches,boards:info.boards,battle:info.battle,ending:q('.ci-shell')?.dataset.shot,total:b.count(),assisted:info.assisted,
        pickedSuccess:[HellBranchGames.pickSuccess(1,seed),HellBranchGames.pickSuccess(2,seed)],
        successIds:HellBranchGames.SUCCESS_LIST.map(g=>g.id),
        retried,unlocked:[localStorage.getItem('hell.story.true'),localStorage.getItem('hell.story.normal')]};
    },[cycle,script]);
    const expected=[null,script[0]==='L'?routeIds[cycle][0]:result.pickedSuccess[0],
      script.slice(0,2).includes('L')?routeIds[cycle][1]:result.pickedSuccess[1]];
    if(script[0]==='W')assert.ok(result.successIds.includes(expected[1]));
    if(!script.slice(0,2).includes('L')){
      assert.ok(result.successIds.includes(expected[2]));
      assert.notEqual(expected[1],expected[2]);
    }
    const total=Math.min(10,6+2*script.split('').filter(x=>x==='W').length);
    assert.deepEqual(result.branches.slice(0,3),expected);
    assert.deepEqual(result.boards,expected);
    assert.equal(result.battle.interference.rotations,1);
    assert.equal(result.battle.interference.rewrites,1);
    assert.equal(result.battle.boards.filter((id,i)=>id!==expected[i]).length,1);
    assert.deepEqual(result.battle.complete,[2,2,2]);
    assert.equal(result.total,total);
    assert.equal(result.ending,total===10?'outro-true-victory':'outro-witch-shock');
    assert.ok(result.assisted);
    assert.equal(result.retried,cycle===3&&script==='LLW');
    assert.deepEqual(result.unlocked,[null,null]);
    await page.waitForTimeout(540);await shot(page,'story-'+cycle+'-'+script);
    await page.evaluate(()=>HellApp.title());
    console.log('PASS  route',cycle+1,script,result.boards.join(' / '),result.total,result.ending,result.retried?'with retry':'');
  }
  await page.close();
}
async function controllers(browser){
  const page=await open(browser),q=sel=>page.locator(sel);
  // No hardware needed. Only the device list is virtual. Polling, frame edges,
  // menu focus, holds, player sampling and disconnection all run in the app.
  await page.evaluate(()=>{
    window.qaPads=[null,null];
    Object.defineProperty(navigator,'getGamepads',{value:()=>window.qaPads});
    window.qaFrame=(inputs)=>new Promise(resolve=>{
      window.qaPads=inputs.map((active,index)=>!active?null:{
        index,id:'QA '+index,mapping:'standard',connected:true,axes:[0,0],
        buttons:Array.from({length:16},(_,button)=>({pressed:active.includes(button)}))
      });
      window.dispatchEvent(new Event('gamepadconnected'));
      requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()));
    });
  });
  const step=(a=[],b=[])=>page.evaluate(arg=>window.qaFrame(arg),[a,b]);
  const tap=async (key)=>{await step([key]);await step();};
  await step([0],[2]);await step();
  await page.waitForFunction(()=>document.querySelector('html.controller-1.controller-2'));
  assert.ok((await q('.title-coop:not(.touch-title)').innerText()).includes('Ⓐ'));
  await tap(14);await tap(0);
  await page.waitForSelector('#popup .quick-grid');
  await tap(15);assert.equal(await page.evaluate(()=>document.activeElement.dataset.board),'runeAnvil');
  await tap(13);await tap(13);await tap(13);await tap(14);
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.board),'ghostDrum');
  await tap(0);await phase(page,'brief');
  const startRem=await page.evaluate(()=>HellDemoCampaign.inspect().remaining);
  assert.deepEqual(await q('.unlock-key-cue').allTextContents(),['Ⓐ 꾹','Ⓐ 꾹']);
  await shot(page,'11-pads');
  await step([0]);await page.waitForTimeout(800);
  assert.equal(await page.evaluate(()=>HellDemoCampaign.inspect().phase),'brief');
  await step([0],[0]);
  await phase(page,'play');await step();
  await page.waitForFunction(startRem=>HellDemoCampaign.inspect().remaining<startRem-0.08,startRem);
  await step([0],[]);await page.waitForFunction(()=>HellDemoCampaign.inspect().board?.prompts[0]?.release);
  await step(null,[]);
  await q('#popup[data-dialog=pause]').waitFor();
  assert.match(await q('#popTitle').innerText(),/1P/);
  assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('controller-2')),true);
  await step(null,[1]);await step(null,[]);
  await page.waitForFunction(()=>document.getElementById('popup').hidden);
  await page.keyboard.down('Space');await page.keyboard.up('Space');
  await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('controller-2')),false);
  console.log('PASS  simulated controllers, mixed input, gate, held action and unplug pause');
  await page.close();
}
async function touch(browser){
  const page=await open(browser,true),q=sel=>page.locator(sel);
  const channel=await page.context().newCDPSession(page);
  async function point(selector,id,dx=0){
    const r=await q(selector).boundingBox();
    assert.ok(r,selector);return {id,x:r.x+r.width*(.5+dx),y:r.y+r.height/2,force:.7};
  }
  const gesture=points=>channel.send('Input.dispatchTouchEvent',{type:points.length?'touchStart':'touchEnd',touchPoints:points});
  await q('#qaBtn').tap();
  await q('[data-key="cakeFlight:sword:umbrella"]').tap();
  await phase(page,'play');
  const stick=await point('#touchStick1',1,.3);
  await gesture([stick]);
  await gesture([stick,await point('#qaBtn',2)]);
  await gesture([]);
  assert.ok(await q('#qaNote').isVisible(),'the second finger must pause QA without releasing the movement stick first');
  await q('#qaNote').fill('우산을 펼칠 때');
  await checkBounds(page,'#qaNote,.qa-save,#popFoot button');
  await shot(page,'qa-touch');
  await page.getByRole('button',{name:'목록',exact:true}).tap();
  await q('#popClose').tap();
  await q('#albumBtn').tap();await q('[data-entry]').first().waitFor();await page.waitForTimeout(530);
  await shot(page,'07-book');await q('#popClose').tap();await q('#singleMode').tap();await q('#startBtn').tap();
  await q('[data-board="magnetCrane"]').tap();await phase(page,'brief');
  const startRem=await page.evaluate(()=>HellDemoCampaign.inspect().remaining);
  await page.waitForTimeout(410);await checkBounds(page,'.demo-card,.unlock-label');await shot(page,'08-gate');
  const keys=await Promise.all([1,2].map(i=>point('.unlock-label[data-player="'+i+'"]',i)));
  await gesture(keys);await page.waitForFunction(()=>['play','opening'].includes(HellDemoCampaign.inspect().phase));await gesture([]);
  await page.waitForFunction(startRem=>HellDemoCampaign.inspect().remaining<startRem-0.1,startRem);
  await gesture(await Promise.all(['#touchStick1','#touchAction1','#touchAction2','#touchStick2'].map((s,i)=>point(s,i+1,i===0?.3:i===3?-.3:0))));
  await page.waitForFunction(()=>document.querySelectorAll('[data-held]').length===4);
  await page.waitForTimeout(160);await shot(page,'09-four-touch');await gesture([]);
  await page.waitForFunction(()=>!document.querySelector('[data-held]'));
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.querySelector('[data-demo-paused]'));
  await page.setViewportSize({width:667,height:375});
  await page.getByRole('button',{name:'다른 게임'}).tap();
  await q('[data-board="cakeFlight"]').tap();await phase(page,'brief');
  await page.waitForTimeout(450);await checkBounds(page,'.demo-card,.unlock-label');await shot(page,'10-compact');
  console.log('PASS  touch gate, four contacts, release, portrait auto-pause, compact landscape');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:chrome,headless:true,args:[
    ...(process.env.USE_DEVICE_GPU?['--enable-gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']),
    '--enable-webgl','--disable-background-timer-throttling']});
  try{
    if(process.env.BOARDS_ONLY){await keycaps(browser,process.env.BOARDS_ONLY);assert.deepEqual(errors,[]);return;}
    if(process.env.ENDLESS_ONLY){await marathon(browser);assert.deepEqual(errors,[]);return;}
    if(process.env.TOUCH_ONLY){await touch(browser);assert.deepEqual(errors,[]);return;}
    if(process.env.SOUND_ONLY){await preferences(browser);assert.deepEqual(errors,[]);return;}
    if(process.env.FULL_STORY!=='only'){
      if(!process.env.PADS_ONLY){await desktop(browser);await touch(browser);await preferences(browser);await marathon(browser);}
      await controllers(browser);
    }
    if(process.env.FULL_STORY)await journeys(browser);
    assert.deepEqual(errors,[]);
    console.log('PASS  offline build, three local fonts and clean console');
  }finally{
    if(errors.length)console.error(errors);
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
