'use strict';
// Install playwright-core outside this repo. Pass --live to exercise the public
// PeerJS and encrypted demonstration relay using disposable browser profiles.
// No deployment, cookies from other profiles, real codes, or camera/mic streams.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const args=process.argv.slice(2),flag=s=>args.includes('--'+s),get=(k,d)=>args.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3)??d;
if(!flag('live'))throw Error('This opt-in browser test needs --live. Offline tests: node work/audit-duet-sync.cjs');
const source=path.resolve(get('html',path.join(__dirname,'hellsite/dist/index.html')));
const guestEngine=get('guest','chromium');
assert(['chromium','webkit','firefox'].includes(guestEngine),'unsupported engine');
const dir=get('out',''),relay=flag('relay'),pair=get('pair','pc-touch'),local=flag('file');
const block=get('block','');
assert(['','host-signal','host-rtc','guest-rtc','guest-ice'].includes(block)&&!(relay&&block),
  '--block=host-signal, host-rtc, guest-rtc or guest-ice tests a normal room');
assert(!flag('switch')||(!relay&&!block&&!flag('drop-host')),'--switch needs a direct room and guest interruption');
if(dir)fs.mkdirSync(dir,{recursive:true});
assert(/^(?:touch|pc)-(?:touch|pc)$/.test(pair),'use --pair=pc-touch, touch-pc, pc-pc or touch-touch');
const phones=pair.split('-').map(s=>s==='touch');
if(phones[1]){
  assert.notEqual(guestEngine,'firefox','Playwright Firefox has no isMobile mode');
  if(flag('boards'))assert.equal(guestEngine,'chromium','continuous multi-touch requires Chromium CDP');
}
assert.equal(phones.length,2);
const chrome=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>fs.existsSync(p));
// Match the public URL length for QR density checks. Both reserved hosts
// are intercepted locally. A live test never fetches or changes the site.
const url=local?pathToFileURL(source).href:flag('long')?'https://coop-hell.preview-0123456789012.invalid/':'https://coop-demo.invalid/gate/';
const errors=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
const safe=s=>String(s).replace(/wss?:\/\/[^\s'"]+/g,'[socket]').replace(/\d{4} ?\d{4}/g,'[room]').slice(0,370);
const shot=(p,name)=>dir?p.screenshot({path:path.join(dir,name+'.png')}):Promise.resolve();
const info=page=>page.evaluate(()=>{
  const n=window.HellApp?.network,c=window.HellDemoCampaign?.inspect();
  return {page:n?.screen,live:n?.joined,paused:n?.paused,seat:n?.seat,relay:n?.relay,ms:n?.latency,
    tick:n?.sync?.played,confirmed:n?.sync?.verified,failed:n?.sync?.failed,phase:c?.phase,stage:c?.stage,
    time:c?.remaining,board:c?.board?.id??c?.single,count:c?.board?.complete,seed:c?.stageSeed,assisted:c?.assisted,
    hero:c?.appearance?.map(x=>x.id),boss:c?.battle?.phase,scene:document.querySelector('.ci-shell')?.dataset.shot,
    note:document.querySelector('#duetNote')?.classList.contains('bad')?document.querySelector('#duetNote').textContent:''};
});
const rects=async(p,query)=>{
  const bad=await p.locator(query).evaluateAll(list=>list.flatMap(el=>{
    if(!el.getClientRects().length)return [];
    const r=el.getBoundingClientRect();
    return r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1||el.scrollWidth>el.clientWidth+2?
      [el.id||el.className]:[];
  }));
  assert.deepEqual(bad,[],query+' clipped '+bad);
};
const check=async(p,name)=>{
  await p.waitForFunction(name=>HellApp.network?.screen===name||!!document.querySelector('#duetNote.bad'),name);
  const state=await info(p);
  assert.equal(state.page,name,safe(state.note||`expected ${name}`));
};
async function open(browser,seat,touch,portrait=false){
  const viewport=touch?(portrait?{width:390,height:844}:{width:844,height:390}):{width:1120,height:630};
  const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,
    reducedMotion:seat?'reduce':'no-preference'});
  page.setDefaultTimeout(40000);
  const sockets=[];
  page.on('websocket',ws=>sockets.push(new URL(ws.url()).hostname));
  page.on('pageerror',e=>{errors.push(safe(e.stack));console.log('browser error',safe(e.stack));});
  page.on('console',e=>{if(flag('trace')&&e.text().startsWith('EVENT:'))console.log('seat',seat,safe(e.text()));if(e.type()==='error')errors.push(safe(e.text()));});
  if(flag('trace'))await page.addInitScript(()=>{
    window.tracePair=true;
    const trace=name=>{
      const n=window.HellApp?.network;
      console.debug('EVENT:',name,Math.round(performance.now()),n?.screen,n?.sync?.played,n?.latency,document.hidden);
    };
    for(const name of ['blur','focus','resize','pagehide','visibilitychange','orientationchange','pointerdown','pointercancel'])
      addEventListener(name,()=>trace(name));
    addEventListener('DOMContentLoaded',()=>{
      new MutationObserver(()=>trace('screen')).observe(document.querySelector('#duet'),{attributeFilter:['data-screen']});
    });
    const stack=()=>new Error().stack.split('\n').slice(3,15).map(x=>x.trim().split(' ')[1]).join(' ');
    for(const ctor of [window.RTCPeerConnection,WebSocket,window.RTCDataChannel].filter(Boolean)){
      const close=ctor.prototype.close;
      ctor.prototype.close=function(...args){
        console.debug('EVENT: close',this.constructor.name,Math.round(performance.now()),stack());
        return close.apply(this,args);
      };
    }
    if(!window.RTCDataChannel)return;
    const dispatch=RTCDataChannel.prototype.send;
    RTCDataChannel.prototype.send=function(value){
      if(typeof value==='string'&&/^\["(?:present|room|seated|load|loaded|play|playing|hold|locked|pause|fault)"/.test(value)){
        console.debug('EVENT:',value,Math.round(performance.now()),new Error().stack.split('\n').slice(7,16).map(x=>x.trim().split(' ')[1]).join(' '));
      }
      return dispatch.apply(this,arguments);
    };
  });
  if(!local)await page.route(url+'**',r=>r.fulfill({path:source,contentType:'text/html'}));
  const fault=block.startsWith(seat===0?'host-':'guest-')?block.split('-')[1]:'';
  if(fault==='signal')await page.routeWebSocket(u=>u.hostname==='0.peerjs.com',ws=>ws.close());
  await page.addInitScript(({quality,fault})=>{
    try{localStorage.setItem('hell.display',JSON.stringify({quality,motion:0}));}catch{}
    window.linksForQA=[];window.socketsForQA=[];
    const Peer=window.RTCPeerConnection,Socket=window.WebSocket;
    if(fault==='rtc')window.RTCPeerConnection=undefined;
    else if(Peer)window.RTCPeerConnection=class extends Peer{constructor(config,...rest){
        super(fault==='ice'?{...config,iceTransportPolicy:'relay',iceServers:[]}:config,...rest);
        window.linksForQA.push(this);
        if(window.tracePair)this.addEventListener('connectionstatechange',()=>console.debug('EVENT: RTC',this.connectionState,Math.round(performance.now())));}};
    window.WebSocket=class extends Socket{constructor(...args){super(...args);window.socketsForQA.push(this);
        if(window.tracePair)this.addEventListener('close',e=>console.debug('EVENT: WS',e.code,Math.round(performance.now())));}};
  },{quality:flag('gpu')?(touch?0:1):2,fault});
  await page.goto(url);
  await page.waitForFunction(()=>window.HellApp?.network);
  await page.evaluate(()=>document.fonts.ready);
  if(flag('gpu')&&browser.browserType().name()==='chromium'){
    const gpu=await page.evaluate(()=>{
      const gl=document.createElement('canvas').getContext('webgl2');
      const driver=gl?.getExtension('WEBGL_debug_renderer_info');
      const available=!!gl&&(!driver||!/swiftshader|llvmpipe|software/i.test(gl.getParameter(driver.UNMASKED_RENDERER_WEBGL)));
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return available;
    });
    assert(gpu,'--gpu requires hardware WebGL 2');
  }
  assert.deepEqual(sockets,[],'offline title made a network connection');
  return Object.assign(page,{mobile:touch,client:touch&&browser.browserType().name()==='chromium'?await page.context().newCDPSession(page):null,sockets});
}
async function touch(page,selector,which=1,x=0,y=0){
  const box=await page.locator(selector).boundingBox();assert(box,'missing touch control '+selector);
  return {x:box.x+box.width*(.5+x),y:box.y+box.height*(.5+y),id:which};
}
const fingers=(page,list,type=list.length?'touchStart':'touchEnd')=>page.client.send('Input.dispatchTouchEvent',{type,touchPoints:list});
// Chromium provides native held multi-touch through CDP. On mobile WebKit
// use a held pointer for the ready gate and native touch taps in gameplay.
const hold=async(page,i)=>{
  if(page.mobile&&!page.client){
    const a=await touch(page,'.unlock-label[data-player="'+(i+1)+'"]');
    await page.mouse.move(a.x,a.y);await page.mouse.down();return;
  }
  return page.mobile?fingers(page,[await touch(page,'.unlock-label[data-player="'+(i+1)+'"]')]):page.keyboard.down(i?'Enter':'Space');
};
const lift=(page,i)=>page.mobile&&!page.client?page.mouse.up():page.mobile?fingers(page,[]):page.keyboard.up(i?'Enter':'Space');
// Small phones, tablets, laptop and portrait join screens. The panel may
// scroll in a portrait software keyboard, never crop either touch column.
async function layouts(p,name,choosePortrait=true){
  if(!flag('sizes'))return;
  const base=p.viewportSize();
  const widths=p.mobile?[[568,320],[667,375],[740,360],[844,390],[915,412],[1024,768],
      ...(choosePortrait?[[320,568],[360,640],[390,844],[412,915]]:[])]:
    [[960,540],[1280,720],[1366,768],[1920,1080],[1024,768]];
  const issues=[];
  for(const [width,height] of widths){
    await p.setViewportSize({width,height});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const metrics=await p.evaluate(()=>{
      const root=document.querySelector('#duet'),panel=root.querySelector('.duet-panel');
      const rect=panel.getBoundingClientRect();
      const controls=[...panel.querySelectorAll('button,input,.duet-pair,.duet-face,.duet-await,#roomDigits,.duet-qr')];
      const clipped=controls.filter(el=>{
        const box=el.getBoundingClientRect();
        if(!box.width||!box.height)return false;
        return box.left<0||box.right>innerWidth+.6||
          (el.tagName==='BUTTON'&&box.height<30)||el.scrollWidth>el.clientWidth+2;
      }).map(x=>x.id||x.className);
      return {clipped,behind:Math.max(0,panel.scrollHeight-panel.clientHeight),
        over:Math.max(0,-rect.left,-rect.top,rect.right-innerWidth,rect.bottom-innerHeight,
          panel.scrollWidth-panel.clientWidth)};
    });
    if(metrics.clipped.length||metrics.over>1||metrics.behind>3)issues.push({width,height,...metrics});
    if(width===568||width===320||metrics.over>1)await shot(p,name+'-'+width);
  }
  await p.setViewportSize(base);await sleep(90);
  if(issues.length)console.log('layout',name,JSON.stringify(issues));
  for(const m of issues){
    assert.deepEqual(m.clipped,[],name+' clipped at '+m.width);
    assert(m.over<=1,name+' over window at '+m.width);
    if(m.width>=640&&m.height>=360)assert(m.behind<=3,name+' scroll '+m.behind+' at '+m.width);
  }
  console.log('PASS layout',name,widths.length,'viewports');
}
async function enter(host,guest,portrait){
  await shot(host,'host-title');
  await host.locator(portrait&&host.mobile?'#phoneOnline':'#onlineBtn').click();
  await sleep(260);await shot(host,'home');await rects(host,'#duet button,#duet input');
  await layouts(host,'home');
  const make=host.locator(relay?'#makeRelay':'#makeRoom');
  assert(await make.isEnabled(),'cannot create a room on this device');
  await make.click();
  await check(host,'waiting');
  const code=(await host.locator('#roomDigits').textContent()).replace(/\s/g,'');
  assert.match(code,/^[1-9]\d{7}$/);
  assert.equal(code.startsWith('9'),relay);
  assert.equal(await host.locator('.duet-qr svg').count(),local?0:1);
  if(flag('qr')&&!local){
    // Optional off-line decoding of the actual painted invitation, without a camera.
    const sharp=require('sharp'),decode=require('jsqr');
    await host.locator('#duet .duet-panel').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
    const qrPicture=await host.locator('.duet-qr').screenshot();
    if(dir)fs.writeFileSync(path.join(dir,'qr.png'),qrPicture);
    // Check the original pixels. Resizing a 185px crop to a fixed 552px
    // square used to split cells at arbitrary points on high-DPI displays.
    const {data,info}=await sharp(qrPicture).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const q=decode(new Uint8ClampedArray(data),info.width,info.height);
    assert(q&&q.data===url+'#join='+code,'QR code did not decode to the exact invitation');
    console.log('PASS QR invitation decoded at native size',info.width,info.height);
  }
  await layouts(host,'waiting');
  await shot(host,'invite');await rects(host,'#duet button,#roomDigits,.duet-qr');
  if(flag('invite')){
    await guest.goto(url+'#join='+code);
    await check(guest,'home');
    assert.equal((await guest.locator('#roomCode').inputValue()).replace(/ /g,''),code);
    assert.equal(await guest.evaluate(()=>location.hash),'');
  }else{
    await guest.locator(portrait&&guest.mobile?'#phoneOnline':'#onlineBtn').click();
    await guest.locator('#roomCode').fill('12 34');await guest.locator('#joinRoom').click();
    assert.equal(await guest.locator('#duetNote.bad').count(),1);
    assert.deepEqual(guest.sockets,[]);
    const input=guest.locator('#roomCode');
    await input.fill(code.slice(0,4)+'-'+code.slice(4));
    assert.equal((await input.inputValue()).replace(' ',''),code);
    if(flag('paste')){
      await input.fill('');
      await input.evaluate((el,text)=>{
        const data=new DataTransfer();data.setData('text/plain',text);
        el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,cancelable:true,bubbles:true}));
      },url+'#join='+code);
      assert.equal((await input.inputValue()).replace(' ',''),code);
    }
  }
  await layouts(guest,'join');
  await shot(guest,'join');
  assert.deepEqual(guest.sockets,[],'an invitation must wait for the guest to join');
  await guest.locator('#joinRoom').click();
  await check(guest,'lobby');await check(host,'lobby');
  await host.waitForSelector('#duet [data-mode=story]');
  if(portrait){
    for(const [i,p] of [host,guest].entries()){
      if(!p.mobile)continue;
      await shot(p,'portrait-'+i);await rects(p,'#duet button,.duet-await');
      assert(await host.locator('[data-mode=story]').isDisabled());
      await p.setViewportSize({width:844,height:390});
    }
  }
  await host.waitForSelector('#duet [data-mode=story]:enabled');
  await layouts(host,'host-lobby');await layouts(guest,'guest-lobby');
  await host.waitForSelector('#duet [data-mode=story]:enabled');
  await Promise.all([shot(host,'lobby'),shot(guest,'guest')]);
  const relayed=relay||!!block;
  for(const [i,p] of [host,guest].entries()){
    const n=await info(p);assert(n.live&&n.seat===i&&n.relay===relayed);
    assert.equal(await p.locator('video,audio[autoplay]').count(),0);
    const services=relay?['broker.emqx.io']:['0.peerjs.com','broker.emqx.io'];
    assert(p.sockets.every(s=>services.includes(s)),'unexpected endpoint '+p.sockets);
    assert(p.sockets.includes(relayed?'broker.emqx.io':'0.peerjs.com'),'missing selected transport');
    if(!relayed)assert(await p.evaluate(()=>linksForQA.some(c=>c.connectionState==='connected')),'missing direct data channel');
    await rects(p,'#duet button,.duet-pair');
  }
  assert.equal(await guest.locator('#duet [data-mode]').count(),0);
  console.log('PASS room, seats, code, invitation and network boundary',pair,block?'automatic relay: '+block:relay?'relay':'direct');
  return code;
}
async function select(host,id){
  if(['story','endless','witch'].includes(id))await host.locator('[data-mode='+id+']').click();
  else{
    await host.locator('[data-mode=single]').click();
    await host.waitForSelector('[data-play]');assert.equal(await host.locator('[data-play]').count(),30);
    if(!host.sized&&flag('sizes')){
      for(const key of ['duo','original','paired']){
        await host.locator('[data-board-page='+key+']').click();
        assert.equal(await host.locator('[data-play]:visible').count(),10);
        await layouts(host,'boards-'+key,false);
      }
      host.sized=true;
    }
    const group=await host.locator('[data-play='+id+']').evaluate(b=>b.parentElement.id);
    await host.locator('[aria-controls="'+group+'"]').click();
    await shot(host,'boards');
    await host.locator('[data-play='+id+']').click();
  }
}
async function gate(pages,id,solo=false){
  await Promise.all(pages.map(p=>p.waitForFunction(()=>!HellApp.network.paused&&HellDemoCampaign.inspect()?.phase==='brief')));
  const state=await Promise.all(pages.map(info));
  assert.equal(state[0].seed,state[1].seed);
  if(!['story','endless','witch'].includes(id))assert.deepEqual(state.map(s=>s.board),[id,id]);
  if(solo){
    const i=pages[0].mobile?0:1,j=1-i;
    await hold(pages[i],i);
    await pages[j].waitForFunction(player=>HellApp.network.paused||
      !!document.querySelector('.unlock-label.full[data-player="'+player+'"]'),i+1);
    assert(!(await info(pages[j])).paused,'unexpected pause before both players were ready');
    assert.equal((await info(pages[0])).phase,'brief');
    await Promise.all(pages.map((p,k)=>shot(p,'ready-'+k)));
    await hold(pages[j],j);
  }else await Promise.all(pages.map(hold));
  await Promise.all(pages.map(async p=>{
    await p.waitForFunction(()=>HellApp.network.paused||HellDemoCampaign.inspect()?.phase==='play');
    assert(!(await info(p)).paused,'unexpected pause while opening the gate');
  }));
  await Promise.all(pages.map(lift));
  return state.map(s=>s.time);
}
async function pause(pages,seat=1,command=true){
  if(command)await pages[seat].locator('#optionsBtn').click();
  await pages[0].waitForSelector('#resumePair:enabled');await check(pages[1],'pause');
  const snap=await Promise.all(pages.map(info));
  assert.equal(snap[0].tick,snap[1].tick);
  assert.equal(snap[0].phase,snap[1].phase);
  assert.equal(snap[0].time,snap[1].time);
  assert(!snap.some(s=>s.failed));
  await sleep(260);assert.equal((await info(pages[0])).tick,snap[0].tick);
  return snap[0].tick;
}
async function resume(pages){
  await pages[0].locator('#resumePair').click();
  await Promise.all(pages.map(p=>p.waitForFunction(()=>!HellApp.network.paused&&!HellApp.network.sync?.failed)));
}
async function lobby(pages){
  const host=pages[0];
  if((await info(host)).page==='pause'){
    await host.getByRole('button',{name:'대기실로'}).click();await check(host,'confirm');
  }
  await host.getByRole('button',{name:'대기실로'}).click();
  await Promise.all(pages.map(p=>check(p,'lobby')));
  await host.waitForSelector('[data-mode=story]:enabled');
}
async function cutLink(end){
  await end.evaluate(()=>{
    if(HellApp.network.relay)window.socketsForQA.filter(s=>s.readyState===1&&s.url.includes('broker.emqx.io')).forEach(s=>s.close());
    else window.linksForQA.filter(c=>c.connectionState!=='closed').forEach(c=>c.close());
  });
  await end.waitForFunction(()=>['lost','reconnect','retry'].includes(HellApp.network.screen));
}

// Lose the guest in the forced turn and the host while the new props are
// appearing. Record state but don't use it to solve any of the challenges.
async function cutSpell(pages,players,spell){
  const end=pages[spell==='turn'?1:0];
  const before=await end.evaluate(()=>HellDemoCampaign.inspect().battle);
  assert.equal(before.phase,spell);
  await Promise.all(players.map(p=>p.controls(null)));
  await cutLink(end);
  const at=await pause(pages,0,false);
  const state=await Promise.all(pages.map(p=>p.evaluate(()=>{
    const {battle,appearance}=HellDemoCampaign.inspect();
    return {battle,forms:appearance.map(f=>f.id)};
  })));
  assert.deepEqual(state[0],state[1],'room resumed into different boards or objects');
  const recovered=state[0].battle;
  assert.equal(recovered.clock,before.clock,'timer advanced during interruption');
  assert.deepEqual(recovered.complete,before.complete,'points changed during interruption');
  assert.equal(recovered.interference.rotations,1);
  if(spell==='turn')assert.equal(recovered.interference.parked,0);
  else assert.equal(recovered.interference.rewrites,1);
  await resume(pages);
  console.log('PASS recovered during',spell,'tick',at,'points',recovered.complete,'clock',recovered.clock.toFixed(2));
  return at;
}
async function smoke(pages,id){
  const [host,guest]=pages;
  await select(host,id);
  if(id==='story'){
    await Promise.all(pages.map(p=>p.waitForSelector('.ci-shell')));
    await host.waitForFunction(()=>HellApp.network.sync?.verified>=60);
    await shot(host,'intro');
    await host.locator('.ci-skip').click();
  }
  const startRem=await gate(pages,id,true);
  await Promise.all(pages.map((p,i)=>p.waitForFunction(initial=>HellDemoCampaign.inspect()?.remaining<initial-0.1||
    HellDemoCampaign.inspect()?.cart?.phase==='boarding',startRem[i])));
  for(const [i,p] of pages.entries()){
    if(!p.mobile)continue;
    const stick='#touchStick'+(i+1),action='#touchAction'+(i+1);
    assert.equal(await p.locator('.touch-action:visible').count(),1);
    assert.equal(await p.locator('.touch-stick:visible').count(),1);
    await rects(p,stick+','+action);
    const a=await touch(p,stick,1,.32,0),b=await touch(p,action,2);
    assert(a.x<300&&b.x>500);
    if(p.client){await fingers(p,[a,b]);await sleep(180);await fingers(p,[]);}
    else{await p.touchscreen.tap(a.x,a.y);await p.touchscreen.tap(b.x,b.y);}
  }
  await Promise.all(pages.map((p,i)=>shot(p,id+'-play-'+i)));
  if(flag('rotate'))for(const [i,p] of pages.entries()){
    if(!p.mobile)continue;
    await p.setViewportSize({width:390,height:844});
    await check(host,'pause');await check(guest,'pause');
    await host.waitForSelector('#resumePair:disabled');
    await shot(p,'turned-'+i);
    await p.setViewportSize({width:844,height:390});
    const frozen=await pause(pages,i,false);
    await resume(pages);
    await host.waitForFunction(t=>HellApp.network.sync?.played>t+30,frozen);
    console.log('PASS portrait mid-round, resume locked until both returned',id,i+1+'P',frozen);
  }
  const tick=await pause(pages);await shot(host,'pause');await resume(pages);
  await Promise.all(pages.map(p=>p.waitForFunction(t=>HellApp.network.sync?.verified>=t,tick+60)));
  if(flag('drop')||flag('drop-host')||flag('switch')){
    const end=flag('drop-host')?host:guest;
    if(flag('switch'))await guest.evaluate(()=>{window.RTCPeerConnection=undefined;});
    await cutLink(end);
    const rejoined=await pause(pages,0,false);
    if(flag('switch')){
      for(const p of pages)assert((await info(p)).relay,'reconnected without switching to relay');
      console.log('PASS direct to encrypted relay in the same game');
    }
    assert(rejoined>tick);await resume(pages);
    await Promise.all(pages.map(p=>p.waitForFunction(t=>HellApp.network.sync?.verified>=t,tick+120)));
    console.log('PASS genuine channel loss, ticket recovery and shared resume',rejoined);
  }
  const last=await pause(pages,0);assert(last>tick);
  await lobby(pages);
  console.log('PASS joint ready, mixed input, pause, resume, shared checkpoint',id,tick,last);
}
// Follow only key icons painted by each real browser on its own screen. The
// campaign is consulted solely to check phase and score. No model/solver calls.
async function watchPrompts(p,i){
  await p.evaluate(seat=>{
    const draw=CanvasRenderingContext2D.prototype.fillText;
    let mark=null,latest=null;
    const allowed=new Set(['A','S','D','W','→','←','↓','↑','SPACE','ENTER','①','②','↖','↗','↙','↘','✥']);
    const verbs=new Set(['연타','꾹','떼기','제동','멈춤','한 번 더','톡','유지']);
    CanvasRenderingContext2D.prototype.fillText=function(value,x,y,width){
      value=String(value);
      if(this.canvas?.classList?.contains('demo-canvas')){
        if(value==='1P'||value==='2P'){
          mark=value===(seat?'2P':'1P')?{y,keys:[],verb:'',lit:false,count:0}:null;
        }else if(mark&&Math.abs(y-mark.y)<6){
          if(width>0&&allowed.has(value)){
            mark.keys.push(value);
            mark.lit=this.fillStyle==='#1a1926';mark.count++;
            latest=mark;
          }else if(verbs.has(value))mark.verb=value;
        }
      }
      return draw.apply(this,arguments);
    };
    window.capQA=()=>{const v=latest;mark=latest=null;return v;};
  },i);
}
async function driver(p,i){
  const key=p.keyboard,held=new Set(),aliases={'←':'ArrowLeft','→':'ArrowRight','↑':'ArrowUp','↓':'ArrowDown',
    SPACE:'Space',ENTER:'Enter',A:'KeyA',D:'KeyD',S:'KeyS',W:'KeyW'};
  const move=async(next,pulse)=>{
    for(const code of [...held])if(!next.has(code)){await key.up(code);held.delete(code);}
    for(const code of next)if(!held.has(code)){await key.down(code);held.add(code);}
    for(const code of pulse)await key.press(code);
  };
  const stick=p.mobile?await touch(p,'#touchStick'+(i+1)):null;
  const action=p.mobile?await touch(p,'#touchAction'+(i+1),2):null;
  let previous='',active=false,cues=0;
  async function controls(cap){
    const next=new Set(),pulse=[];
    let x=0,y=0,press=false,tap=false;
    if(cap?.lit&&cap.keys.length&&cap.verb!=='떼기'){
      cues++;
      const hold=['제동','꾹','유지','멈춤'].includes(cap.verb);
      for(const k of cap.keys){
        if(p.mobile){
          if('①②'.includes(k)){press=hold;tap=!hold;}
          if('←↖↙'.includes(k))x=-1;
          if('→↗↘'.includes(k))x=1;
          if('↑↗↖'.includes(k))y=-1;
          if('↓↘↙'.includes(k))y=1;
        }else{
          const code=aliases[k];if(!code)continue;
          if(['Space','Enter'].includes(code)&&!hold)pulse.push(code);else next.add(code);
        }
      }
    }
    if(!p.mobile)return move(next,pulse);
    const id=x+','+y+','+press;
    if(previous===id&&!tap)return;
    const sameAction=previous.endsWith(','+press);
    const direction={...stick,x:stick.x+22*x,y:stick.y+22*y};
    previous=id;
    if(active&&!tap&&sameAction&&(press||x||y)){
      // Leave a held action engaged while crossing a directional change.
      await fingers(p,press?[direction,action]:[direction],'touchMove');return;
    }
    if(active){await fingers(p,[]);active=false;}
    const points=x||y||press?[direction]:[];
    if(press||tap)points.push(action);
    if(points.length){
      await fingers(p,points);active=true;
      if(tap){
        await fingers(p,[]);active=false;
        if(x||y){await fingers(p,points.slice(0,1));active=true;}
      }
    }
  }
  return {controls,read:async()=>p.evaluate(()=>{
    const c=HellDemoCampaign.inspect(),b=c?.battle;
    return {keys:window.capQA(),phase:c?.phase,count:c?.board?.complete,screen:HellApp.network.screen,
      spell:b?.phase==='turn'&&b.stage===0&&b.interference?.parked===0?'turn':b?.phase==='rewrite'?'rewrite':''};
  }),get cues(){return cues;}};
}
async function checkFeedback(pages,expectedCount){
  for(const p of pages){
    const phase=(await info(p)).phase;
    const recordDialog=p.getByRole('dialog',{name:/둘의 기록/});
    const records=await recordDialog.isVisible();
    const dialog=p.getByRole('dialog',{name:'플레이 피드백'});
    await (records?recordDialog:p).getByRole('button',{name:'피드백',exact:true}).click();
    await dialog.waitFor();
    if(!records){
      await check(pages[1],'pause');
      await pages[0].waitForSelector('#resumePair:disabled');
    }
    assert.equal(await dialog.getByRole('option').count(),expectedCount);
    await dialog.getByRole('button',{name:'재밌어요'}).click();
    await dialog.getByRole('button',{name:'알맞아요'}).click();
    await dialog.getByRole('button',{name:'버그 없어요'}).click();
    await dialog.getByRole('button',{name:/의견 남기기/}).click();
    const pin=dialog.getByRole('button',{name:/예시 화면에 핀/});
    await pin.click();
    await dialog.getByRole('textbox',{name:'게임 화면 의견'}).fill('제어 키를 누를 때 안내가 잘 보여요.');
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    if(!records)await resume(pages);
    const state=await info(p);
    assert.equal(state.phase,phase);
    assert.ok(state.live&&!state.failed&&!state.paused);
  }
  console.log('PASS both seats could annotate without leaving results or losing sync');
}
async function boards(pages){
  const [host,guest]=pages;
  for(const [seat,p] of pages.entries()){
    const buttons=await p.evaluate(()=>[HellApp.network.seat,HellTouchControls.cue('SPACE+ENTER')]);
    assert.deepEqual(buttons,[seat,p.mobile?'①+②':'SPACE+ENTER'],'wrong player controls on this device');
    if(flag('trace'))console.log('device',seat,p.mobile?'touch':'keyboard',buttons[1]);
  }
  await Promise.all(pages.map(watchPrompts));
  const ids=await host.evaluate(()=>HellBranchGames.LIST.map(g=>g.id));
  assert.equal(new Set(ids).size,30);
  const selected=get('only','all')==='all'?ids:get('only','').split(',');
  const failed=[];
  for(const id of selected){
    assert(ids.includes(id)||id==='witch');await select(host,id);await gate(pages,id);
    const players=await Promise.all(pages.map(driver)),start=Date.now();
    const cuts=new Map();
    let count=0,last=0,trace=[],over=false,nextLog=0;
    while(Date.now()-start<405000){
      const before=Date.now(),state=await Promise.all(players.map(p=>p.read()));
      if(state.some(v=>v.screen))throw Error('interrupted '+id+' '+JSON.stringify(state));
      if(state.some(v=>v.phase==='summary')){over=true;break;}
      if(flag('drop-spells')&&id==='witch'){
        const spell=state[0].spell;
        if(spell&&state[1].spell===spell&&!cuts.has(spell)){
          cuts.set(spell,await cutSpell(pages,players,spell));
          continue;
        }
      }
      if(count!==state[0].count){
        count=state[0].count;last=0;trace=[];
      }
      const line=state.map(v=>v.keys?.lit?v.keys.keys.join('+')+v.keys.verb:'-').join('/');
      if(flag('trace')&&Date.now()>=nextLog){
        const stats=await info(host);
        console.log('cues',id,stats.tick,stats.count,stats.time?.toFixed(1),players.map(d=>d.cues),line);nextLog=Date.now()+4200;
      }
      if(trace.at(-1)!==line){trace.push(line);if(trace.length>14)trace.shift();}
      await Promise.all(players.map((p,i)=>state[i].keys?p.controls(state[i].keys):null));
      if(flag('trace')&&last===80&&count===0){
        for(const [seat,p] of pages.entries()){
          console.log('keys',seat,await p.evaluate(()=>[HellApp.network.seat,HellTouchControls.cue('SPACE+ENTER')]),state[seat].keys);
          await shot(p,id+'-keys-'+seat);
        }
      }
      if(++last>(id==='witch'?3400:1120))break;
      await sleep(Math.max(20,110-(Date.now()-before)));
    }
    await Promise.all(players.map(p=>p.controls(null)));
    if(!over)throw Error('no outcome '+id+' '+trace.join(' > '));
    await Promise.all(pages.map(p=>p.waitForFunction(()=>HellDemoCampaign.inspect()?.phase==='summary'&&HellDemoCampaign.cardReadable)));
    const result=await Promise.all(pages.map(p=>p.locator('.finish-stamp svg.earned').count()));
    const ok=result.every(n=>n===3)&&players.every(d=>d.cues>0);
    console.log(ok?'PASS':'FAIL',id,'stars',result,'prompt frames',players.map(p=>p.cues),Math.round((Date.now()-start)/1000)+'s');
    if(!ok){failed.push(id);console.log('transitions',trace.join(' > '));}
    for(const p of pages){
      const n=await info(p);assert(!n.assisted&&!n.failed&&n.confirmed>=60);
    }
    if(id==='witch'&&flag('drop-spells')){
      assert.deepEqual([...cuts.keys()],['turn','rewrite']);
      for(const p of pages)assert((await info(p)).confirmed>cuts.get('rewrite'));
    }
    if(id==='witch'&&ok){
      const state=await Promise.all(pages.map(p=>p.evaluate(()=>{
        const b=HellDemoCampaign.inspect().battle;
        return [b.complete,b.interference.rotations,b.interference.rewrites,b.boards];
      })));
      assert.deepEqual(...state);
      assert.deepEqual(state[0].slice(0,3),[[2,2,2],1,1]);
      console.log('PASS witch fight from visible cues only, frozen cart and new board',state[0][3]);
    }
    if(flag('feedback'))await checkFeedback(pages,1);
    await shot(host,id+'-1');await shot(guest,id+'-2');await lobby(pages);
  }
  assert.deepEqual(failed,[]);
}
// This separate test enables the existing presentation solver on each device
// at a confirmed pause boundary. It exercises real transitions, choices and
// fault checks, without crediting assisted victories to the record book.
const both=(pages,fn)=>Promise.all(pages.map(fn));
const untilPair=async(pages,predicate,arg=null,timeout=170000)=>{
  await both(pages,p=>p.waitForFunction(predicate,arg,{timeout}));
  for(const p of pages){
    const n=await info(p);
    assert(n.live&&!n.failed&&!n.page,'unexpected screen '+n.page);
  }
};
async function startFixture(pages,action,phase='brief'){
  await untilPair(pages,phase=>!HellApp.network.paused&&!HellGateIntro.active&&
    HellDemoCampaign.inspect()?.phase===phase,phase);
  await pause(pages);
  const states=await both(pages,p=>p.evaluate(()=>{
    const i=HellDemoCampaign.inspect();
    return [i.stageSeed,i.stage,i.single,i.cycle,i.round?.id,i.forms.map(f=>f.id),
      i.boards,i.remaining,HellBodyParts.activeState.get().parts,i.endless?.state.lives];
  }));
  assert.deepEqual(...states);
  await both(pages,p=>p.evaluate(action=>{
    const c=HellDemoCampaign;
    if(!(action==='win'?c.startAutoplay('win'):c.forceOutcome(action.slice(6))))throw Error('fixture start');
  },action));
  await resume(pages);
  return states[0];
}
async function gather(pages,name){
  await untilPair(pages,()=>HellDemoCampaign.inspect()?.phase==='parts');
  if(name)await both(pages,(p,i)=>shot(p,name+'-'+i));
  const values=await both(pages,async(p,i)=>{
    const own=p.locator('.part-seats section[data-player="'+(i+1)+'"]');
    const partner=p.locator('.part-seats section[data-player="'+(2-i)+'"]');
    assert.equal(await partner.locator('button:enabled').count(),0);
    const options=own.locator('button:enabled');
    const n=await options.count();
    if(!n)return;
    const choice=options.nth(i?n-1:0),v=await choice.getAttribute('data-part');
    if(p.mobile)await choice.tap();else await choice.click();
    return v;
  });
  await untilPair(pages,()=>HellDemoCampaign.inspect()?.phase!=='parts');
  return values;
}
async function dismissTestRecords(pages,returnToLobby=false){
  for(const p of pages){
    const dialog=p.getByRole('dialog',{name:/둘의 기록/});
    await dialog.getByText(/테스트 기록은 순위에서 제외/).waitFor();
    assert.equal(await dialog.getByRole('textbox').count(),0);
    await dialog.getByRole('button',{name:'계속'}).click();
  }
  if(returnToLobby)await both(pages,p=>check(p,'lobby'));
  else await untilPair(pages,()=>HellApp.network.screen!=='records');
}
async function castTest(pages,id){
  const [host,guest]=pages;
  await select(host,id);
  if(id==='story'){
    await both(pages,p=>p.waitForSelector('.ci-shell'));
    await host.waitForFunction(()=>HellApp.network.sync?.verified>=60);
    await guest.locator('.ci-next').click();
    await host.locator('.ci-skip').click();
    const path=get('path','LLW');
    assert.match(path,/^[LW]{3}$/);
    for(let i=0;i<3;i++){
      const win=path[i]==='W';
      const entry=await startFixture(pages,win?'win':'force-lose');
      assert.equal(entry[1],i);
      if(win)await gather(pages,'choice-'+i);
      else{
        await untilPair(pages,()=>['transform','failure'].includes(HellDemoCampaign.inspect()?.phase));
        if(i===0)await host.locator('.spell-skip:visible').click();
      }
      console.log('PASS stage fixture',i,entry[5].join('/'),win?'recovered':'transformed');
    }
  }
  const entry=await startFixture(pages,'win');
  assert.equal(entry[1],3);
  const encounters=new Set();
  let choices=0,retry=false,finished=false;
  const limit=Date.now()+300000;
  while(Date.now()<limit){
    const state=await host.evaluate(()=>{
      const c=HellDemoCampaign.inspect();
      return {phase:c?.phase,mode:HellApp.network.screen,shot:HellIntro.isOutro,
        tick:HellApp.network.sync?.played,turn:c?.battle?.phase,stage:c?.battle?.stage,
        pause:c?.battle?.interference?.parked,omen:c?.battle?.interference?.warning};
    });
    if(state.mode)throw Error('unexpected '+JSON.stringify(state));
    if(state.shot||state.phase==='summary'&&id==='witch'){finished=true;break;}
    if(state.phase==='defeat')throw Error('unexpected boss defeat '+state.tick);
    if(state.phase==='parts'){
      choices++;await gather(pages,choices===1?'seal-reward':'');
      if(flag('retry')&&!retry){
        retry=true;choices=0;
        await startFixture(pages,'force-lose','play');
        await untilPair(pages,()=>HellDemoCampaign.inspect()?.phase==='defeat'&&HellDemoCampaign.cardReadable);
        await dismissTestRecords(pages);
        await host.locator('.demo-actions [data-demo-next]').click();
        const back=await startFixture(pages,'win','play');
        assert.equal(back[0],entry[0]);assert.deepEqual(back[8],entry[8]);
        console.log('PASS retry restores boss seed and pre-fight body parts');
      }
      continue;
    }
    const moment=state.omen||((state.pause===0&&state.turn==='active')?'parked':state.turn);
    if(['turn','parked','rewrite','finishing'].includes(moment)&&!encounters.has(moment)){
      encounters.add(moment);
      await both(pages,(p,i)=>shot(p,id+'-'+moment+'-'+i));
    }
    await sleep(110);
  }
  assert(finished,'no final seal');
  await untilPair(pages,id=>id==='story'?HellIntro.isOutro:HellDemoCampaign.inspect()?.phase==='summary'&&HellDemoCampaign.cardReadable,id);
  const results=await both(pages,p=>p.evaluate(()=>{
    const n=HellApp.network.sync,c=HellDemoCampaign.inspect(),i=c.battle.interference;
    return {turns:i.rotations,changes:i.rewrites,seals:c.battle.complete,verified:n.verified,
      reward:HellBodyParts.count(),final:c.battle.boards,route:c.boards,assisted:c.assisted};
  }));
  for(const s of results){
    assert(s.assisted&&s.verified>600);
    assert.deepEqual([s.turns,s.changes],[1,1]);
    assert.deepEqual(s.seals,[2,2,2]);
    assert.equal(s.final.filter((m,i)=>m!==s.route[i]).length,1);
  }
  assert.deepEqual(results[0].final,results[1].final);assert.equal(results[0].reward,results[1].reward);
  console.log('PASS assisted',id,'3 seals + diversion and rewrite, paired steps',results.map(r=>r.verified),'parts',results[0].reward);
  if(id==='story'){
    assert.equal(results[0].reward,Math.min(10,6+get('path','LLW').split('W').length*2-2));
    await shot(host,'outro');await host.locator('.ci-skip').click();
    await dismissTestRecords(pages,true);
  }else{
    assert.deepEqual(await both(pages,p=>p.locator('.finish-stamp svg.earned').count()),[3,3]);
    await lobby(pages);
  }
}
async function endlessTest(pages){
  const [host]=pages;
  await select(host,'endless');
  const record=p=>p.evaluate(()=>['hell.endless.bestWins','hell.endless.best'].map(k=>localStorage.getItem(k)));
  const before=await both(pages,record);
  const expected=[3,3,2,1];
  for(const [round,lives] of expected.entries()){
    const entry=await startFixture(pages,round?'force-lose':'force-win');
    assert.equal(entry[9],lives);
    if(!round)await gather(pages,'endless-parts');
  }
  await untilPair(pages,()=>HellDemoCampaign.inspect()?.phase==='summary'&&HellDemoCampaign.cardReadable);
  await both(pages,(p,i)=>shot(p,'endless-result-'+i));
  for(const p of pages){
    const score=await p.evaluate(()=>{
      const e=HellDemoCampaign.inspect().endless.state;return [e.lives,e.cleared,e.over];
    });
    assert.deepEqual(score,[0,1,true]);
  }
  assert.deepEqual(await both(pages,record),before);
  await dismissTestRecords(pages);
  console.log('PASS assisted endless win, 3 losses, independent records unchanged');
  await lobby(pages);
}

// Keep independent records in two clean browser profiles. Accept the first
// randomly drawn branch and follow painted icons for one win. Three later
// rooms play out to a genuine loss without injected results or acceleration.
const scores=p=>p.evaluate(()=>['hell.endless.bestWins','hell.endless.best'].map(k=>localStorage.getItem(k)));
async function playForScore(pages){
  const [host,guest]=pages;
  await both(pages,watchPrompts);
  await guest.evaluate(()=>{
    localStorage.setItem('hell.endless.bestWins','6');
    localStorage.setItem('hell.endless.best','8');
  });
  const initial=[[null,null],['6','8']];
  assert.deepEqual(await both(pages,scores),initial);
  let first;
  for(let n=0;n<10;n++){
    await select(host,'endless');
    await untilPair(pages,()=>!HellGateIntro.active&&HellDemoCampaign.inspect()?.phase==='brief');
    first=await host.evaluate(()=>HellDemoCampaign.inspect().round.branch);
    if(first)break;
    await pause(pages);await lobby(pages);
  }
  assert(first,'did not draw a branch');
  await gate(pages,'endless');
  const players=await both(pages,driver),begin=Date.now();
  while(Date.now()-begin<300000){
    const t=Date.now(),s=await Promise.all(players.map(d=>d.read()));
    if(s.some(v=>v.screen))throw Error('scoring interrupted');
    if(s.some(v=>v.phase==='parts'))break;
    for(const v of s)assert(!['brief','partLoss','summary'].includes(v.phase),'did not win '+first);
    await Promise.all(players.map((d,i)=>s[i].keys?d.controls(s[i].keys):null));
    await sleep(Math.max(20,104+t-Date.now()));
  }
  await Promise.all(players.map(p=>p.controls(null)));
  assert(players.every(d=>d.cues>0));
  await gather(pages,'scoring');
  assert.deepEqual(await both(pages,scores),initial);
  console.log('PASS first unassisted round',first,players.map(d=>d.cues));
  for(let lost=0;lost<3;lost++){
    await untilPair(pages,()=>!HellGateIntro.active&&HellDemoCampaign.inspect()?.phase==='brief');
    const rounds=await both(pages,p=>p.evaluate(()=>{
      const c=HellDemoCampaign.inspect(),s=c.endless.state;
      return [s.cleared,s.lives,s.round,c.assisted,c.round.branch,c.stage];
    }));
    assert.deepEqual(...rounds);
    assert.deepEqual(rounds[0].slice(0,4),[1,3-lost,lost+2,false]);
    assert.deepEqual(await both(pages,scores),initial);
    console.log('PASS briefing, lives and unsaved streak',rounds[0]);
    await gate(pages,'endless');
    await untilPair(pages,lost=>HellDemoCampaign.inspect()?.endless?.state?.lives===2-lost,lost,280000);
  }
  await untilPair(pages,()=>HellDemoCampaign.inspect()?.phase==='summary'&&HellDemoCampaign.cardReadable);
  for(const p of pages){
    const summary=await p.evaluate(()=>{
      const c=HellDemoCampaign.inspect(),s=c.endless.state;
      return [s.over,s.cleared,s.lives,c.assisted,s.score,c.phase];
    });
    assert.deepEqual(summary,[true,1,0,false,1,'summary']);
  }
  await both(pages,(p,i)=>shot(p,'record-'+i));
  assert.deepEqual(await both(pages,scores),[['1','1'],['6','8']]);
  if(flag('feedback'))await checkFeedback(pages,4);
  for(const [i,p] of pages.entries()){
    const dialog=p.getByRole('dialog',{name:/무한 · 둘의 기록/});
    await dialog.getByRole('textbox').fill(i?'구름':'달빛');
    await dialog.getByRole('button',{name:'기록 등록'}).click();
    if(!i&&flag('drop')){
      await guest.getByText('파트너가 등록을 눌렀어요.',{exact:true}).waitFor();
      await cutLink(guest);
      await pause(pages,0,false);
      assert.ok(await dialog.isVisible());
      assert.ok(await guest.getByRole('textbox').isEditable());
    }
  }
  for(const p of pages){
    const dialog=p.getByRole('dialog',{name:/무한 · 둘의 기록/});
    await dialog.getByText('달빛구름단',{exact:true}).waitFor();
    assert.equal(await dialog.getByText('1위',{exact:true}).count(),1);
    await dialog.getByRole('button',{name:'계속'}).click();
  }
  if(flag('drop')){
    await resume(pages);
    console.log('PASS pending duo registration survived a real channel loss');
  }
  await untilPair(pages,()=>!HellApp.network.screen);
  console.log('PASS three actual losses, verified 1 win and separate previous guest high');
  await lobby(pages);
}

async function rotateSeat(pages,code){
  const [host,guest]=pages;
  await select(host,'ghostDrum');
  await gate(pages,'ghostDrum');
  await pause(pages);
  await guest.getByRole('button',{name:'방 나가기'}).click();
  await guest.getByRole('button',{name:'나가기',exact:true}).click();
  await check(host,'waiting');
  assert.equal((await host.locator('#roomDigits').textContent()).replace(/\s/g,''),code);
  await guest.waitForFunction(()=>!HellApp.network.joined&&!HellApp.network.screen&&window.socketsForQA.every(s=>s.readyState===3));
  await guest.reload();
  await guest.waitForFunction(()=>window.HellApp?.network);
  await guest.locator('#onlineBtn').click();
  await guest.locator('#roomCode').fill(code);
  await guest.locator('#joinRoom').click();
  await check(guest,'lobby');await check(host,'lobby');
  await host.waitForSelector('#duet [data-mode=story]:enabled');
  assert.equal((await info(guest)).seat,1);assert.equal((await info(host)).tick,undefined);
  console.log('PASS guest quit mid-game and fresh tab entered freed seat with original code');
}
async function main(){
  const browser=await chromium.launch({executablePath:chrome,headless:true,args:[...(flag('canvas')?['--disable-webgl','--disable-gpu']:
    flag('gpu')?['--enable-gpu','--enable-webgl']:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']),'--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  const pages=[];
  let secondary;
  try{
    if(guestEngine!=='chromium')secondary=await require('playwright-core')[guestEngine].launch({headless:true});
    const portrait=flag('portrait')&&phones.some(Boolean);
    const [host,guest]=await Promise.all(phones.map((mobile,i)=>open(i&&secondary||browser,i,mobile,mobile&&portrait)));
    pages.push(host,guest);
    const builds=await Promise.all(pages.map(p=>p.evaluate(()=>window.HellBuildId)));
    assert.equal(builds[0],builds[1]);
    console.log('Build',builds[0],pair,'guest',guestEngine);
    const code=await enter(host,guest,portrait);
    if(flag('third')){
      const third=await open(browser,2,false);
      await third.locator('#onlineBtn').click();await third.locator('#roomCode').fill(code);
      await third.locator('#joinRoom').click();await third.waitForSelector('#duetNote.bad');
      assert.match(await third.locator('#duetNote').textContent(),/이미 두 명/);
      await third.close();console.log('PASS 3rd player refused');
    }
    if(flag('reseat'))await rotateSeat(pages,code);
    if(flag('score'))await playForScore(pages);
    else if(flag('journey')){
      for(const id of get('games','witch,story,endless').split(',')){
        if(id==='endless')await endlessTest(pages);
        else await castTest(pages,id);
      }
    }else if(flag('boards'))await boards(pages);
    else for(const id of get('games','witch').split(','))await smoke(pages,id);
    await host.getByRole('button',{name:'방 나가기'}).click();
    await host.getByRole('button',{name:'나가기',exact:true}).click();
    await check(guest,'home');
    await guest.locator('#duetClose').click();
    await Promise.all(pages.map(p=>p.waitForFunction(()=>document.body.dataset.view==='title'&&!HellApp.network.joined&&!HellApp.network.screen)));
    for(const p of pages){
      await p.waitForFunction(()=>!window.linksForQA.some(c=>c.connectionState==='connected')&&
        window.socketsForQA.every(s=>s.readyState===3),null,{timeout:6000});
    }
    if(flag('score')){
      await both(pages,p=>p.reload());
      assert.deepEqual(await both(pages,scores),[['1','1'],['6','8']]);
      for(const p of pages){
        await p.locator('#recordsBtn').click();
        const book=p.getByRole('dialog',{name:'둘만의 기록실'});
        assert.equal(await book.getByText('달빛구름단').count(),0);
        await book.getByRole('button',{name:'무한',exact:true}).click();
        await book.getByText('달빛구름단',{exact:true}).waitFor();
      }
      console.log('PASS both records persisted across reload');
    }
    assert.deepEqual(errors,[]);console.log('PASS both back at local title, network sockets closed');
  }catch(e){
    for(const [i,page] of pages.entries()){
      console.error('seat',i,JSON.stringify(await info(page).catch(()=>null)));
      await shot(page,'error-'+i).catch(()=>{});
    }
    throw e;
  }finally{await secondary?.close();await browser.close();}
}
main().catch(e=>{console.error(String(e.stack).replace(/\d{4} ?\d{4}/g,'[room]').slice(0,1450));process.exitCode=1;});
