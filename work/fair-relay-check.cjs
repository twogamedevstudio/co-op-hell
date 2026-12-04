const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=name=>fs.readFileSync('work/hellsite/src/'+name+'.js','utf8').replaceAll('\r\n','\n');
const win={structuredClone};win.window=win;
win.HellMiniStage={register:()=>{}};
const context=vm.createContext(win);
for(const name of ['minis','arcade-sun','arcade-moon','arcade-carnival','arcade-oddities','arcade-vault','fusion-fair','lessons'])vm.runInContext(read(name),context);
const source=read('fusion-boss').replace('    wave(s);\n    function react(result)','    wave(s);window.observe=s;\n    function react(result)');
vm.runInContext(source,context);
const games=win.HellMinis.games;assert.equal(games.length,30);
const counts=Array.from({length:3},()=>new Set());
const pick=read('run').split('  function shuffle(items)')[1].split('  function start()')[0];
const calc=new Function('window','random','function shuffle(items)'+pick+';return chapterRoute()');
let full=0,previews=0,maxSeconds=0,word=123456;
function random(){word^=word<<13;word^=word>>>17;word^=word<<5;return (word>>>0)/4294967296;}
for(let i=0;i<4000;i++){
  const route=calc(win,random);assert.equal(new Set(route.map(g=>g.layout)).size,3);
  const ids=route.map(g=>g.id);ids.forEach((id,j)=>counts[j].add(id));
  if(i>=145)continue;
  const lesson=win.HellFusionBoss.preview(route);
  for(let n=0;n<500&&!lesson.done;n++){lesson.tick(.04);assert.equal(lesson.cues().length,2);}
  assert(lesson.done,ids.join());previews++;
  const boss=win.HellFusionBoss.create(route),s=win.observe;
  assert.deepEqual([...s.route],ids);
  let status,layers=[],frame=0;
  while(!status&&frame<1100){
    const inp=win.HellBossLessonInput(s,frame++);
    if(s.phase==='return'&&layers.length===s.wave)layers.push([...s.ball.layers]);
    status=boss.tick(.04,inp);
  }
  assert.equal(status,'win',ids.join());assert.deepEqual(layers,[ids.slice(0,1),ids.slice(0,2),ids]);
  full++;maxSeconds=Math.max(maxSeconds,frame/25);
}
assert.deepEqual(counts.map(x=>x.size),[30,30,30]);
console.log(JSON.stringify({randomChapters:4000,uniqueDrawsPerGate:counts.map(x=>x.size),bossPreviews:previews,fullBossWins:full,longestBossSeconds:maxSeconds}));
