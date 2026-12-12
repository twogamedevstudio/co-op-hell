'use strict';
// Usage: node work/export-unity.cjs <new export folder> [--core]
// --core creates the same rule and mesh payload for CI without media transcoders.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {execFileSync}=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),src=path.join(__dirname,'hellsite','src'),art=path.join(src,'..','art');
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
const mkdir=f=>fs.mkdirSync(f,{recursive:true});
const w={matchMedia:()=>({matches:true})},ctx=vm.createContext({window:w,console});
for(const [key,files] of Object.entries({
  HellDemoMeshes:['demo-meshes','hero-upgrades-meshes','body-parts-meshes','moon-cast'],
  HellRunawayCartMeshes:['runaway-cart-meshes']
}))w[key]=Object.assign({},...files.map(f=>JSON.parse(read(path.join(art,'models',f+'.json')))));
for(const file of ['render3d','models3d','weapon-craft','model-finish','world3d','body-parts','demo-models-3d',
  'demo-transform-3d','demo-combine-3d','demo-form-tools','cart-crossfire','runaway-cart','cart-hud','witch-dialogue','branch-minigames-3d',
  'branch-minigames','endless','demo-b','demo-campaign','witch-failure','moon-story','moon-score']){
  vm.runInContext(read(path.join(src,file+'.js')),ctx,{filename:file+'.js'});
}
const body=w.HellBodyParts,games=w.HellBranchGames;
const forms=[['sword',0],['wand',1],...Object.values(body.MUTATIONS).map(m=>[m.id,m.seat])];
// Use the web renderer's actual sockets. The four stances cover every subset
// of the five parts. Export seated poses separately for bent knees and lower hips.
function bodyPoses(){
  const poses=[],cast=w.HellDemoModels3D;
  w.Hell3D.capture(scene=>{
    for(const [form,player] of forms)for(const torso of [false,true])for(const boots of [false,true])for(const boarded of [false,true]){
      const parts=[...(torso?['torso']:[]),...(boots?['leftLeg']:[])];
      const opt={player,parts,boarded,anchored:true,billboard:false,lowMotion:true,size:1};
      const sockets=[];
      for(const id of ['head',...body.ORDER]){
        cast.withPartSocket(scene,form,opt,id,()=>{
          // Reflect both local and parent axes, preserving the orientation of
          // the already-reflected part meshes. Row-major 3 x 4, translation last.
          const m=scene.ink.mat.map((v,i)=>+([2,6,8,9,11].includes(i)?-v:v).toFixed(8));
          sockets.push({id,m});
        });
      }
      const [x,y,z]=form==='sword'||form==='wand'?cast.clinkPoint(scene,form,opt):[0,0,0];
      poses.push({form,torso,boots,boarded,player,sockets,tip:[x,y,-z]});
    }
  });
  return poses;
}
function catalogue(){
  const t=body.createState();body.grant(t,0,'leftArm');body.grant(t,0,'rightLeg');body.grant(t,0,'torso');
  const buffs=body.buffs(t,0);
  return {
    schema:2,poses:bodyPoses(),cycles:body.CYCLES.map((label,i)=>({label,first:body.stageForms[i][0],second:body.stageForms[i][1]})),
    mutations:Object.values(body.MUTATIONS),parts:Object.values(body.PARTS).map(({short,...item})=>({...item,shortName:short})),
    actionBonus:+(buffs.actionSpeed-1).toFixed(4),walkBonus:+(buffs.speedScale-1).toFixed(4),
    dodgeBonus:+(buffs.dodgeScale-1).toFixed(4),freeze:buffs.timeFreezeDuration,
    boards:games.LIST.map(b=>({id:b.id,stage:b.stage,cycle:b.cycle,title:b.title,route:b.routeName,objective:b.objective,
      left:b.seats[0],right:b.seats[1],primary:games.matchForms(b.id,['','']).player,
      roles:b.seats[0].flatMap(left=>b.seats[1].map(right=>({left,right,keys:b.rolesFor([left,right])})))
    })),
    gateTiming:w.HellDemoCampaign.gateTiming,storyboard:w.HellMoonStory,trueFinale:w.HellDemoB.trueFinale,
    victory:w.HellDemoTransform3D.victoryTimeline,fixTiming:w.HellDemoB.fixTiming,intrusion:w.HellDemoB.intrusion,
    chatter:{...w.HellWitchDialogue.lines,taunts:Object.entries(w.HellWitchDialogue.taunts).map(([id,line])=>({id,line}))},
    tuning:games.carnival,transform:w.HellDemoTransform3D.timeline,combine:w.HellDemoCombine3D.timeline,
    tear:w.HellDemoCombine3D.loss,failure:w.HellWitchFailure.bounds(),classic:w.HellDemoCampaign.stages,
    coordinates:{originX:480,originY:315,pixelsPerUnit:50},expressions:['idle','action','win','lose']
  };
}

function meshes(){
  const output=[],index=[],names=new Set();
  const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;};
  const byte=v=>Math.max(0,Math.min(255,Math.round(255*v)));
  function save(name,draw){
    if(names.has(name)||!/^[a-zA-Z0-9_-]+$/.test(name))throw Error('Invalid or duplicate id '+name);
    names.add(name);
    const {vertices,faces}=w.Hell3D.capture(draw),stride=12,n=vertices.length/stride;
    if(!n||n%3||!vertices.every(Number.isFinite))throw Error('Invalid mesh '+name);
    const bytes=Buffer.alloc(n*28);
    // Raw meshes are right-handed. Reflect Z and reverse each triangle once for Unity.
    for(let i=0;i<n;i++){
      const a=(i+(i%3===1?1:i%3===2?-1:0))*stride;
      for(let j=0;j<6;j++)bytes.writeFloatLE(vertices[a+j]*(j%3===2?-1:1),i*28+j*4);
      for(let j=0;j<4;j++)bytes[i*28+24+j]=byte(vertices[a+6+j]);
    }
    const decal=faces.findIndex(batch=>batch.length>0),patch=faces[decal]??[],size=patch.length/5;
    if(size%3||!patch.every(Number.isFinite)||faces.filter(batch=>batch.length).length>1)throw Error('Bad face '+name);
    const uv=Buffer.alloc(size*20);
    for(let i=0;i<size;i++){
      const a=(i+(i%3===1?1:i%3===2?-1:0))*5;
      for(let j=0;j<5;j++)uv.writeFloatLE(j===2?-patch[a+2]:j===4?1-patch[a+4]:patch[a+j],i*20+j*4);
    }
    const id=Buffer.from(name);
    output.push(u32(id.length),id,u32(n),bytes,u32(decal+1),u32(size),uv);
    index.push({id:name,triangles:n/3,faceTriangles:size/3,expression:decal});
  }
  for(const [id,mesh] of Object.entries({...w.HellDemoMeshes,...w.HellRunawayCartMeshes})){
    save(id,scene=>scene.ink.asset(mesh));
  }
  for(const [id,player] of forms){
    save('hero_'+id,scene=>w.HellDemoModels3D.hero(scene,id,{player,size:1,lowMotion:true,anchored:true,billboard:false,shadow:false,parts:[]}));
  }
  // Handheld objects use the same palm offset as bodyParts on the web.
  // Export separately from the heads, with no expression texture baked in.
  for(const [id,mage] of [['sword',false],['wand',true]])save('held_'+id,scene=>{
    const d=scene.ink;
    d.group({x:mage?-.151:-.143,y:-.257,z:mage?.043:.079,rx:.28,rz:.37,sx:.46,sy:.46,sz:.46},()=>
      d.group({y:-.32},()=>w.HellModels.draw(d,id,{time:0,inkFace:false})));
  });
  for(const id of ['moon-chapel','forge','crypt','vault','hall','rift'])save('room_'+id,scene=>w.HellWorld.build(scene.ink,id));
  w.HellBranchGames3D.collectProps(save);
  return {index,buffer:Buffer.concat([Buffer.from('CHM2'),u32(index.length),...output])};
}

function media(out){
  const copy=(from,to)=>{mkdir(path.dirname(to));fs.copyFileSync(from,to);};
  const invoke=(exe,args)=>execFileSync(exe,args,{stdio:'inherit',windowsHide:true});
  require('./render-audio.cjs').exportAudio(w,path.join(out,'Audio','Effects'));
  const photos=path.join(art,'v3'),png=path.join(out,'Illustrations');mkdir(png);
  for(const file of fs.readdirSync(photos,{recursive:true}).filter(x=>x.endsWith('.webp')).sort()){
    invoke('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',path.join(photos,file),'-frames:v','1',path.join(png,path.basename(file,'.webp')+'.png')]);
  }
  for(const track of ['battle','castle'])copy(path.join(art,'audio',track+'.ogg'),path.join(out,'Audio',track+'.ogg'));
  copy(path.join(src,'music-credits.html'),path.join(out,'Credits','Music.txt'));
  // Ship OFL typefaces in the asset pack. esamanru is embedded only in the web build.
  mkdir(path.join(out,'Fonts'));
  for(const [font,license] of [['NotoSansKR-UI','NotoSansKR'],['CoopHell-Reactions','BMKkubulim']]){
    const terms='OFL-'+license+'.txt';
    copy(path.join(art,'fonts',terms),path.join(out,'Credits',terms));
    invoke(process.env.PYTHON||'python',['-c',[
      'import sys',
      'from fontTools.ttLib import TTFont',
      'from fontTools.varLib.instancer import instantiateVariableFont',
      'f=TTFont(sys.argv[1],recalcTimestamp=False)',
      'if "fvar" in f: instantiateVariableFont(f,{"wght":700},inplace=True,updateFontNames=True)',
      'f.flavor=None',
      'f.save(sys.argv[2])'
    ].join('\n'),path.join(art,'fonts',font+'.woff2'),path.join(out,'Fonts',font+'.ttf')]);
  }
}

// Both recording sets contain input only. The rule inspector can step
// through a particular interrupt without a browser or a video decoder.
const sampleHz=60;
function u32(value){const b=Buffer.alloc(4);b.writeUInt32LE(value);return b;}
function recordInput(packet){
  const data=Buffer.alloc(34);
  [packet.p1,packet.p2].forEach((p,i)=>{
    const n=i*17;
    data.writeDoubleLE(p.x||0,n);data.writeDoubleLE(p.y||0,n+8);
    data[n+16]=Number(!!p.held)|(Number(!!p.action)<<1)|(Number(!!p.freeze)<<2);
  });
  return data;
}
function take(id,left,right,seed,frames){
  const word=value=>{
    const data=Buffer.from(value,'ascii');
    if(!/^[a-zA-Z0-9_]+$/.test(value)||data.length>64)throw Error('Invalid example id');
    return Buffer.concat([Buffer.from([data.length]),data]);
  };
  return Buffer.concat([word(id),word(left),word(right),u32(seed),u32(frames.length),...frames]);
}
function demonstrations(){
  const files=[],seed=71,restore=body.activeState.isolate();
  try{
    for(const item of games.LIST)for(const a of item.seats[0])for(const b of item.seats[1]){
      const pair=[a,b],parts=body.createState(item.cycle);
      parts.mutations=pair.map(id=>body.MUTATIONS[id]?id:null);body.activeState.set(parts);
      const g=games.create(item.id,pair,seed),input=[];
      let result;
      for(let frame=0;frame<75*sampleHz&&!result;frame++){
        const packet=g.autoInput('win');
        input.push(recordInput(packet));result=g.tick(1/sampleHz,packet);
      }
      if(result!=='win')throw Error('Incomplete demonstration for '+item.id+' '+pair);
      files.push(take(item.id,a,b,seed,input));
    }
  }finally{restore();}
  return Buffer.concat([Buffer.from('CHR1'),u32(sampleHz),u32(files.length),...files]);
}

function witchDemonstrations(){
  const files=[],pair=['sword','wand'],restore=body.activeState.isolate();
  try{
    const cycles=[...new Set(games.LIST.map(g=>g.cycle))].sort((a,b)=>a-b);
    for(const layout of [-1,...cycles]){
      const active=body.activeState.set(body.createState(0));
      const seed=(0x57544348+Math.imul(layout+1,2654435761))>>>0;
      const route=[null,null,null],input=[];
      for(const entry of games.LIST)if(entry.cycle===layout)route[entry.stage]=entry.id;
      const g=w.HellDemoB.create(3,pair,seed,null,{boardRewards:true,interference:true,bossBranches:route});
      let result,grants=0;
      for(let frame=0;frame<180*sampleHz&&!result;frame++){
        if(g.pendingReward){
          // In an F4 practice take both seats start empty. Choose the first
          // missing part at each seal, in the catalogue order used in C#.
          for(const i of [0,1])body.grant(active,i,body.missing(active,i)[0]);
          if(!g.resumeAfterReward({bonusTime:0}))throw Error('Pending seal');
          grants++;
        }
        const packet=g.autoInput('win');
        input.push(recordInput(packet));result=g.tick(1/sampleHz,packet);
      }
      const v=g.view();
      if(result!=='win'||grants!==3||v.interference.rotations!==1||v.interference.rewrites!==1)
        throw Error('Incomplete witch demonstration '+layout+' '+JSON.stringify(v.interference));
      files.push(take('witch'+(layout+1),...pair,seed,input));
    }
  }finally{restore();}
  return Buffer.concat([Buffer.from('CHB1'),u32(sampleHz),u32(files.length),...files]);
}
function write(dest,core=false){
  const out=path.join(dest,'Assets','CoopHell');
  if(path.resolve(out)===path.join(root,'unity','Assets','CoopHell'))throw Error('Choose an export folder separate from the source.');
  mkdir(out);
  fs.cpSync(path.join(root,'unity','Assets','CoopHell'),out,{recursive:true});
  const payload=path.join(out,'Source');mkdir(payload);
  const {index,buffer}=meshes(),c=catalogue();
  fs.writeFileSync(path.join(payload,'lowpoly.bytes'),buffer);
  fs.writeFileSync(path.join(payload,'duets.bytes'),demonstrations());
  fs.writeFileSync(path.join(payload,'witch.bytes'),witchDemonstrations());
  fs.writeFileSync(path.join(payload,'manifest.json'),JSON.stringify({schema:2,meshes:index},null,2)+'\n');
  fs.writeFileSync(path.join(payload,'rules.json'),JSON.stringify(c,null,2)+'\n');
  if(!core)media(out);
  for(const file of ['README.md','UNITY_PORT_CHECKLIST.md']){
    const f=file==='README.md'?path.join(root,'unity',file):path.join(root,file);
    if(fs.existsSync(f)){
      // Package documentation is read outside the checkout.
      const md=read(f).replaceAll('](unity/README.md)','](README.md)')
        .replace(/\[([^\]]+)\]\(AI_HANDOFF\.md(?:#[^)]*)?\)/g,'$1 (저장소 AI_HANDOFF.md)');
      fs.writeFileSync(path.join(dest,file),md);
    }
  }
  const sha=crypto.createHash('sha256').update(buffer).digest('hex');
  console.log(c.cycles.length+' story routes, '+c.boards.length+' branch boards, '+index.length+' meshes, '+index.reduce((n,m)=>n+m.triangles,0)+' triangles; '+sha);
}
if(require.main===module){
  if(!process.argv[2]||process.argv[2].startsWith('--'))throw Error('Use: node work/export-unity.cjs <folder> [--core]');
  write(path.resolve(process.argv[2]),process.argv.includes('--core'));
}
module.exports={window:w,catalogue,meshes,demonstrations,witchDemonstrations,write};
