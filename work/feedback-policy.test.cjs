'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
require('./feedback/policy.js');
const {normalize,asText,checkText,weekOf}=globalThis.HellLoopPolicy;

function response(){
  return {id:randomUUID(),gameId:'magnetCrane',mode:'single',outcome:'lose',online:true,
    seconds:31,forms:['magnet','wand'],build:'0123456789abcdef',
    votes:{fun:true,balance:false,stable:false},
    captions:[{target:'p2',text:'  둥지가 반짝일 때 놓아도 실패해요.  '},
      {target:'screen',x:0,y:100,text:'이쪽에 가려져요'}]};
}

test('a developer sees the right board, actual role, bug polarity and screen position in plain text',()=>{
  const row=normalize(response()),text=asText(row);
  assert.equal(row.captions[0].text,'둥지가 반짝일 때 놓아도 실패해요.');
  for(const expected of ['병아리 뽑기','지팡이','버그 있음','0%, 100%','이쪽에 가려져요'])assert.ok(text.includes(expected),expected);
  assert.doesNotMatch(text,/버그 없음/);
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(row))),row);
});

test('every playable board and compatible pair has a named feedback destination',()=>{
  const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
  const window={};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'hellsite/src/branch-minigames.js'),'utf8'),{window});
  require('./rotation-fixture.cjs')(window);
  for(const board of window.HellBranchGames.LIST){
    for(const a of board.seats[0])for(const b of board.seats[1]){
      const row=normalize({...response(),gameId:board.id,forms:[a,b],captions:[]});
      assert.ok(asText(row).includes(board.title),board.id);
    }
  }
  for(const gameId of ['gate-1','gate-2','gate-3','witch']){
    const row=normalize({...response(),mode:'endless',gameId,forms:['sword','wand']});
    assert.equal(row.gameId,gameId);
  }
});

test('negative game critique is allowed; abuse, sexual content, political campaigning and contact data are not',()=>{
  const critique='2P 방패가 너무 어려워요. 시간과 판정을 조정해 주세요!';
  assert.equal(checkText(critique),critique);
  assert.equal(checkText('조작이 불편해요.  １초만 늘려 주세요.'),'조작이 불편해요. 1초만 늘려 주세요.');
  const controls='다시 발사할 때 판정치가 달라요. 시발점에 표식을 달아 주세요.';
  assert.equal(checkText(controls),controls);
  for(const text of ['시.발','ㅅ ㅂ','ㅂㅅ','병\u200b신','너는 멍청이','성관계','야 동 링크','선거 후보 지지','정당 가입','ｆｕｃｋ','sex','연락: 010 0000 0000','a@example.invalid','https://example.invalid']){
    assert.throws(()=>normalize({...response(),captions:[{target:'rule',text}]}),{code:'blocked'});
  }
});

test('reject personal fields, invalid metrics, forged routes and ambiguous annotations',()=>{
  const row=response(),pin=row.captions[1],note=row.captions[0];
  for(const change of [{name:'이름'},{room:'초대'},{source:'demo'},{gameId:'constructor'},{mode:'qa'},
    {build:'other'},{forms:['magnet','name']},{online:0},{seconds:-1},{seconds:0.5},
    {votes:{...row.votes,stable:1}},{captions:[{...pin,x:101}]},{captions:[{...pin,y:null}]},
    {captions:[note,note]},{captions:[{...note,photo:'image'}]},{captions:[{...note,text:' '}]},
    {captions:[{...note,text:'글'.repeat(241)}]}]){
    assert.throws(()=>normalize({...row,...change}),{code:'invalid'});
  }
});

test('Korean Sunday night and Monday morning belong to separate review weeks, even over New Year',()=>{
  assert.equal(weekOf(Date.parse('2023-12-31T14:59:59.999Z')),'2023-12-25');
  assert.equal(weekOf(Date.parse('2023-12-31T15:00:00Z')),'2024-01-01');
});
