const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function lab(initial = '') {
  let text = initial, note = '두 번째 발판이 안 보여요', delay, writes = 0;
  const file = {
    name:'CoopHell-QA.json',
    async getFile(){ return {size:Buffer.byteLength(text), text:async()=>text}; },
    async createWritable(){
      let data;
      return {
        async write(content){ data=content; },
        async close(){ await delay; text=data; writes++; }
      };
    }
  };
  const window = {showSaveFilePicker:async()=>file};
  const document = {createElement:()=>({setAttribute(){}})};
  const name = path.join(__dirname,'hellsite','src','qa-inbox.js');
  vm.runInNewContext(fs.readFileSync(name,'utf8'),{window,document},{filename:name});
  const ui = {replaceChildren(button, message){this.connect=button;this.status=message;}};
  window.HellQAInbox.mount(ui,()=>({notes:[note]}));
  return {
    ui, file, window,
    update(value){ note=value;return window.HellQAInbox.changed(); },
    delay(value){ delay=value; },
    external(value){text=value;},
    read:()=>text,
    writes:()=>writes
  };
}

test('QA file contains the latest saved feedback even when the first write is delayed',async()=>{
  const session=lab();
  await session.update('첫 메모');
  assert.equal(session.writes(),0);
  await session.ui.connect.onclick();
  assert.deepEqual(JSON.parse(session.read()),{notes:['첫 메모']});
  let release;
  session.delay(new Promise(resolve=>{release=resolve;}));
  const a=session.update('수정 중');
  const b=session.update('재검수 필요 · 방패');
  release();
  await Promise.all([a,b]);
  assert.deepEqual(JSON.parse(session.read()),{notes:['재검수 필요 · 방패']});
  await session.ui.connect.onclick();
  await session.update('기기 안에서만');
  assert.deepEqual(JSON.parse(session.read()),{notes:['재검수 필요 · 방패']});
});

test('linking or syncing never overwrites another reviewer’s nonempty file',async()=>{
  for(const contents of ['이전 검수 자료','']){
    const session=lab(contents);
    await session.ui.connect.onclick();
    if(contents)assert.equal(session.read(),contents);
    session.external('다른 검수자가 저장한 내용');
    await session.update('다른 메모');
    assert.equal(session.read(),'다른 검수자가 저장한 내용');
    assert.ok(session.ui.status.textContent);
  }
});

test('denied write stays local until the tester explicitly reconnects the file',async()=>{
  const session=lab();
  session.file.createWritable=async()=>{throw new Error('permission denied');};
  await session.ui.connect.onclick();
  assert.match(session.ui.status.textContent,/실패/);
  await session.update('다음 메모');
  assert.equal(session.writes(),0);
});
