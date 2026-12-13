'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {test}=require('node:test');
const fs=require('node:fs'),vm=require('node:vm');
const sources=['body-parts','demo-form-tools','branch-minigames','success-minigames','duo-vistas',
  'charm-vistas','carnival-vistas','demo-campaign','minis','qa-lab'];

function loadLab(){
  const window={addEventListener(){}};
  const context=vm.createContext({window,document:{querySelectorAll:()=>[]},localStorage:{getItem:()=>null}});
  for(const file of sources){
    const filename=path.join(__dirname,'hellsite','src',file+'.js');
    vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename});
  }
  return window;
}

function saved(entry){
  const {id,key,forms,stage,branch,state:{cycle,parts,failures},seed,bossBranches}=entry;
  return JSON.parse(JSON.stringify({gameId:id,key,legacy:false,forms,stage,branch,cycle,parts,failures,seed,bossBranches}));
}

test('QA replay covers each board and seat pair, including native openings and mixed endless boss histories',()=>{
  const {HellQALab:lab,HellBranchGames:games,HellBodyParts:body,HellMinis:minis}=loadLab();
  const lists=lab.catalog(),{current,legacy}=lists;
  assert.equal(legacy.length,minis.games.length);
  assert.equal(current.length,44);
  assert.equal(new Set(current.map(item=>item.key)).size,44);
  assert.equal(new Set(current.filter(item=>item.branch).map(item=>item.id)).size,30);
  const check=entry=>{
    const replay=lab.replayTarget(saved(entry),lists);
    assert.ok(replay,`${entry.key} at stage ${entry.stage}`);
    assert.deepEqual(saved(replay),saved(entry));
  };
  for(const entry of current){
    if(entry.branch)assert.equal(games.matchForms(entry.branch,entry.forms),null);
    check({...entry,seed:0});
  }
  assert.equal(lab.next(current.at(-1)).key,'gate-1');
  const state=body.createState(3);
  for(const {id} of games.SUCCESS_LIST)for(const stage of [0,1,2]){
    check(lab.fromMap('map',stage,id,state,Array(stage).fill(null),0));
  }
  body.applyMutation(state,0,'magnet');
  body.grant(state,1,'leftArm');
  check(lab.fromMap('boss',3,null,state,['bellSwing','poleRail','booEcho'],0xffffffff));
  check(lab.fromMap('boss',3,null,body.createState(),['bladePrism','cakeRally','magnetCrane'],0));
});

test('QA replay rejects malformed feedback and misplaced branches',()=>{
  const {HellQALab:lab,HellBodyParts:body}=loadLab();
  const lists=lab.catalog();
  const note=saved(lab.fromMap('cart',0,'bellSwing',body.createState(),[],0));
  for(const change of [{seed:-1},{forms:['magnet','wand']},{stage:3},{stage:'0'},{branch:'bladePrism'},
    {bossBranches:['poleRail']},{bossBranches:[null,'unknown']},{bossBranches:[null,null,null,null]}]){
    assert.equal(lab.replayTarget({...note,...change},lists),null,JSON.stringify(change));
  }
  const curse=saved({...lists.current.find(item=>item.id==='poleRail'),seed:2});
  for(const change of [{stage:2},{cycle:1},{bossBranches:[null,'booEcho']}]){
    assert.equal(lab.replayTarget({...curse,...change},lists),null,JSON.stringify(change));
  }
});

async function openPage(t){
  const {chromium}=require('playwright-core');
  const executablePath=process.env.CHROME_PATH;
  const browser=await chromium.launch({...(executablePath?{executablePath}:{channel:'chrome'}),
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1280,height:720}});
  return context.newPage();
}

async function loadSources(page){
  const src=path.join(__dirname,'hellsite','src');
  await page.goto(pathToFileURL(path.join(src,'shell.html')).href);
  for(const file of sources){
    await page.addScriptTag({path:path.join(src,file+'.js')});
  }
  await page.evaluate(()=>document.body.replaceChildren());
}

test('Saved QA history reopens only valid original combinations after reload; keep does not queue work',async t=>{
  const page=await openPage(t);
  const load=async()=>{
    await loadSources(page);
    await page.evaluate(()=>{
      window.picker=()=>{
        document.body.replaceChildren();
        HellQALab.picker(document.body,null,{play:item=>{window.picked=item;}});
      };
    });
  };
  await load();
  await page.evaluate(()=>{
    const state=HellBodyParts.createState(4);
    HellBodyParts.applyMutation(state,1,'umbrella');
    HellBodyParts.grant(state,0,'leftArm');HellBodyParts.grant(state,1,'rightLeg');
    const entry=HellQALab.fromMap('second',2,'cakeFlight',state,[null,'duckParade'],0);
    HellQALab.feedback(document.body,entry,{remaining:28,stats:{progress:.5}},null,false);
  });
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  await click('유지');await click('저장');
  await page.getByText('피드백을 저장했습니다.',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'미처리 복사 · 0'}).isDisabled(),true);
  await click('버그');await page.getByLabel('한 줄 피드백').fill('<b>다른 조합</b>');await click('저장');
  await page.getByText('<b>다른 조합</b>',{exact:true}).waitFor();
  await load();
  await page.evaluate(()=>picker());
  assert.match(await page.locator('[data-key="cakeFlight:sword:umbrella"]').innerText(),/미처리/);
  assert.doesNotMatch(await page.locator('[data-key="cakeFlight:pan:umbrella"]').innerText(),/미처리/);
  await click('피드백');
  await page.getByText('<b>다른 조합</b>',{exact:true}).waitFor();
  await page.getByRole('button',{name:'재검수'}).first().click();
  const item=await page.evaluate(()=>window.picked);
  assert.deepEqual(item.forms,['sword','umbrella']);
  assert.equal(item.seed,0);
  assert.deepEqual(item.state.parts,[['leftArm'],['rightLeg']]);
  assert.deepEqual(item.bossBranches,[null,'duckParade']);
  await page.evaluate(()=>{
    const invalid=HellQALab.getReport().feedback;
    invalid[0].forms=['pan','umbrella'];invalid[1].bossBranches=[null,'missing'];
    localStorage.clear();
    localStorage.setItem('hell.qa.feedback.v1',JSON.stringify(invalid));
  });
  await load();await page.evaluate(()=>picker());await click('피드백');
  assert.equal(await page.getByRole('button',{name:'재검수'}).count(),0);
});

test('Saved QA history preserves independent notes and statuses across two windows without restoring cleared history',async t=>{
  const first=await openPage(t),second=await first.context().newPage();
  await loadSources(first);
  await first.evaluate(()=>{
    const entry=HellQALab.catalog().current[0];
    const old=['왼쪽','오른쪽'].map(text=>({text,key:entry.key,gameId:entry.id,gameName:entry.name,legacy:false,
      category:'bug',status:'open',seed:12,createdAt:'2026-05-01T05:00:00Z',device:{faceArt:'faces'}}));
    localStorage.setItem('hell.qa.feedback.v1',JSON.stringify(old));
  });
  async function editor(page){
    await loadSources(page);
    await page.evaluate(()=>HellQALab.feedback(document.body,{...HellQALab.catalog().current[0],seed:12},
      {remaining:15,stats:{progress:0}},null,false));
  }
  async function status(page,text,value){
    await page.getByRole('article').filter({hasText:text}).getByRole('combobox').selectOption(value);
    await page.getByText('상태를 저장했습니다.',{exact:true}).waitFor();
  }
  async function add(page,text){
    await page.getByLabel('한 줄 피드백').fill(text);
    await page.getByRole('button',{name:'저장',exact:true}).click();
    await page.getByRole('article').getByText(text,{exact:true}).waitFor();
  }
  const report=page=>page.evaluate(()=>HellQALab.getReport().feedback.map(n=>[n.text,n.status]).sort());
  await Promise.all([editor(first),editor(second)]);
  // A renderer can acquire the lock before the other window's storage update arrives.
  await Promise.all([first,second].map(page=>page.evaluate(()=>{
    const disk=localStorage,view={...disk};
    Object.defineProperties(view,{
      getItem:{value:key=>view[key]??null},
      setItem:{value:(key,value)=>{disk.setItem(key,value);view[key]=value;}}
    });
    Object.defineProperty(window,'localStorage',{value:view});
  })));
  await Promise.all([status(first,'왼쪽','done'),status(second,'오른쪽','retest')]);
  await Promise.all([add(first,'1P 이동'),add(second,'2P 점프')]);
  await Promise.all([editor(first),editor(second)]);
  assert.deepEqual(await report(first),[['왼쪽','done'],['오른쪽','retest'],['1P 이동','open'],['2P 점프','open']].sort());
  const note=text=>first.getByRole('article').filter({hasText:text}).innerText();
  assert.match(await note('왼쪽'),/얼굴 전체/);
  assert.match(await note('1P 이동'),/표정만/);
  await first.evaluate(()=>localStorage.clear());
  await second.getByText('아직 저장한 피드백이 없어요.',{exact:true}).waitFor();
  await add(second,'새 검수');
  await editor(first);
  assert.deepEqual(await report(first),[['새 검수','open']]);
  await first.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('denied','SecurityError');};});
  await add(first,'창에만 보관');
  assert.deepEqual(await report(first),[['새 검수','open'],['창에만 보관','open']].sort());
  await editor(second);
  assert.deepEqual(await report(second),[['새 검수','open']]);
});

test('Keyboard status edits keep focus and immediately reach both QA copy and JSON export',async t=>{
  const page=await openPage(t);
  await loadSources(page);
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
    HellQALab.feedback(document.body,{...HellQALab.catalog().current[0],seed:12},{remaining:15,stats:{progress:0}},null,false);
  });
  const button=name=>page.getByRole('button',{name,exact:true});
  const copy=button('미처리 복사 · 1'),download=button('JSON 저장');
  await page.getByLabel('한 줄 피드백').fill('재검수 필요');
  await button('저장').click();
  await page.getByText('피드백을 저장했습니다.',{exact:true}).waitFor();
  const status=page.getByRole('combobox');
  await status.focus();
  await status.press('ArrowDown');
  assert.equal(await page.evaluate(()=>HellQALab.getReport().feedback[0].status),'retest');
  assert.ok(await status.evaluate(el=>el===document.activeElement),'saving must not interrupt keyboard status changes');
  await copy.click();
  assert.match(await page.evaluate(()=>window.copied),/"status": "retest"/);
  const file=page.waitForEvent('download');
  await download.click();
  const stream=await (await file).createReadStream();
  assert.equal(JSON.parse(await require('node:stream/consumers').text(stream)).feedback[0].status,'retest');
});

test('QA pauses inputs, preserves a variant across retries and reload, and exports only unresolved notes to AI',async t=>{
  const page=await openPage(t);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
  });
  const input=process.argv[2]||path.join(__dirname,'hellsite','dist','index.html');
  await page.goto(pathToFileURL(path.resolve(input)).href);
  await page.waitForFunction(()=>window.HellApp);
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const openTools=async()=>{
    await page.locator('#optionsBtn').click();
    await page.getByText('QA · 개발자 도구',{exact:true}).click();
  };
  const openCatalog=async()=>{
    await openTools();
    await page.locator('#minigameBtn').click();
  };
  const run=()=>page.evaluate(()=>{
    const {stageSeed,seed,cycle,forms,boards,assisted,qa}=HellDemoCampaign.inspect();
    return {stageSeed,seed,cycle,forms:forms.map(f=>f.id),parts:HellBodyParts.activeState.get().parts,boards,assisted,qa};
  });
  const progress=()=>page.evaluate(()=>Object.entries(localStorage).filter(([k])=>!k.startsWith('hell.qa.')));
  const before=await progress();
  await openCatalog();
  await page.locator('[data-key="cakeFlight:sword:umbrella"]').click();
  const start=await run();
  assert.equal(start.qa,true);
  assert.equal(start.assisted,false);
  assert.deepEqual(start.forms,['sword','umbrella']);
  await page.keyboard.press('F2');
  const timer=()=>page.evaluate(()=>HellDemoCampaign.inspect().remaining);
  const paused=await timer();
  await page.keyboard.type('WASD ');
  await page.keyboard.insertText('두 번째 조합 <img src=x onerror="window.injected=true">');
  await page.getByLabel('화면 첨부').check();
  await click('버그');await click('저장');
  await page.getByText('피드백을 저장했습니다.',{exact:true}).waitFor();
  assert.equal(await timer(),paused);
  await click('같은 조건 재시작');
  assert.deepEqual(await run(),start);
  await page.evaluate(()=>HellDemoCampaign.forceOutcome('win'));
  await page.locator('#qaNote').fill('성공 처리 확인');
  await page.keyboard.press('Enter');
  await page.getByRole('article').filter({hasText:'성공 처리 확인'}).getByRole('combobox').selectOption('done');
  await page.getByText('상태를 저장했습니다.',{exact:true}).waitFor();
  await click('미처리 복사 · 1');
  const copied=await page.evaluate(()=>window.copied);
  assert.match(copied,/WASD 두 번째 조합/);
  assert.match(copied,/reactions/);
  assert.doesNotMatch(copied,/성공 처리 확인|base64/);
  const download=page.waitForEvent('download');
  await click('JSON 저장');
  const stream=await (await download).createReadStream();
  const records=JSON.parse(await require('node:stream/consumers').text(stream)).feedback;
  assert.equal(records.length,2);
  assert.equal(records[0].assisted,true);
  assert.equal(records[0].outcome,'win');
  assert.equal(records[0].status,'done');
  assert.equal(records[1].category,'bug');
  assert.equal(records[1].assisted,false);
  assert.equal(records[1].device.faceArt,'reactions');
  assert.equal(records[1].seed,start.seed);
  assert.match(records[1].screenshot,/^data:image\/jpeg;base64,/);
  await click('다음 판');
  assert.equal(await page.evaluate(()=>HellDemoCampaign.inspect().forcedBranch),'cakeRally');
  await openTools();
  await page.locator('#qaFeedbackBtn').click();
  await click('목록');
  assert.deepEqual(await progress(),before);
  await page.reload();await page.waitForFunction(()=>window.HellApp);
  await openCatalog();await click('피드백');
  await page.getByRole('combobox').last().selectOption('retest');
  await page.getByText('상태를 저장했습니다.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>HellQALab.getReport().feedback[1].status),'retest');
  assert.equal(await page.evaluate(()=>!!window.injected),false);
  await page.getByRole('button',{name:'재검수'}).last().click();
  assert.deepEqual(await run(),start);
  await page.keyboard.press('F2');await click('목록');await click('기존 게임');
  await page.locator('[data-key="legacy:shatter"]').click();
  await page.keyboard.press('F2');
  const oldSeed=await page.evaluate(()=>HellRun.inspect().seed);
  await click('같은 조건 재시작');
  assert.equal(await page.evaluate(()=>HellRun.inspect().seed),oldSeed);
  await page.keyboard.press('F2');await click('목록');
  await page.locator('.legacy-start').waitFor({state:'visible'});
  await page.keyboard.press('Escape');await openTools();
  await click('분기 마인드맵');
  await click('4회차');
  await page.locator('[data-node=cart] select').selectOption('bellSwing');
  await page.locator('[data-node=first] select').selectOption('poleRail');
  await page.locator('[data-node=second] select').selectOption('booEcho');
  await page.locator('[data-node=first] .bm-port.win').click();
  await page.locator('[data-node=second] .bm-port.win').click();
  await click('QA 한 판');
  const boss=await run();
  assert.deepEqual(boss.forms,['magnet','wand']);
  assert.deepEqual(boss.parts,[['leftArm','rightArm'],['leftArm','rightArm']]);
  assert.deepEqual(boss.boards,['bellSwing','poleRail','booEcho']);
  await page.evaluate(()=>HellDemoCampaign.forceOutcome('lose'));
  await click('같은 조건 재시작');
  assert.deepEqual(await run(),boss);
  await page.keyboard.press('F2');await click('마인드맵');await click('QA 한 판');
  const restored=await run();
  assert.deepEqual(restored.parts,boss.parts);
  assert.deepEqual(restored.boards,boss.boards);
  assert.deepEqual(restored.forms,boss.forms);
  assert.deepEqual(errors,[]);
});
