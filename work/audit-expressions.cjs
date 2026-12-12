'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const root=path.join(__dirname,'hellsite');
const chrome=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>fs.existsSync(p));

async function audit(browser,backend){
  const page=await browser.newPage();
  const image=fs.readFileSync(path.join(root,'art/v3/reactions.webp')).toString('base64');
  const sources={reactions:'data:image/webp;base64,'+image};
  const art=fs.readFileSync(path.join(root,'src/art.js'),'utf8');
  await page.addScriptTag({content:art.replace('/* EMBEDDED_PAINTINGS */ {}',JSON.stringify(sources))});
  const meshes={};
  for(const name of ['demo-meshes','hero-upgrades-meshes','moon-cast']){
    Object.assign(meshes,JSON.parse(fs.readFileSync(path.join(root,'art/models',name+'.json'))));
  }
  await page.evaluate(data=>{window.HellDemoMeshes=data;},meshes);
  for(const name of ['render3d','models3d','weapon-craft','model-finish','world3d','theatre3d','demo-art','body-parts','demo-models-3d']){
    await page.addScriptTag({path:path.join(root,'src',name+'.js')});
  }
  const report=await page.evaluate(async ({backend,capture})=>{
    await HellArt.preload();
    const forms=['sword','wand',...Object.keys(HellBodyParts.MUTATIONS),
      'cart','crystal','pickaxe','hammer','anvil','tongs','key','torch','chain'];
    const moods=['idle','action','win','lose','blink','shock','hurt','cheer'],models=HellDemoModels3D;
    const side=128;
    const canvas=(width=side,height=side)=>Object.assign(document.createElement('canvas'),{width,height});
    if(backend==='Canvas 3D'){
      const context=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        return kind==='webgl'?null:context.call(this,kind,...args);
      };
    }
    const surface=canvas(),ctx=canvas().getContext('2d',{willReadFrequently:true});
    const scene=Hell3D.view(surface);
    if(scene.backend!==backend)throw Error(backend+' unavailable');
    const columns=moods.length+1;
    const failures=[],firstPlayer=new Map();
    const crop=canvas(256,256).getContext('2d');
    const source=canvas(256,256).getContext('2d',{willReadFrequently:true});
    const sample=canvas(256,256).getContext('2d',{willReadFrequently:true});
    function originalFeatures(player){
      ctx.clearRect(0,0,side,side);
      HellDemoArt.face(ctx,player,64,64,side,'idle');
      const pixels=ctx.getImageData(0,0,side,side).data;
      // Sample the supplied front views, allowing for filtering at HUD resolution.
      const features=player?
        [[37,80,187,134,200],[120,80,199,149,214],[79,115,252,131,116]]:
        [[45,81,253,197,110],[115,81,254,194,94]];
      for(const [n,[u,v,r,g,b]] of features.entries()){
        const x=Math.floor(side*u/160),y=Math.floor(side*v/160);
        let present=false;
        for(let j=y-2;j<=y+2;j++)for(let k=x-2;k<=x+2;k++){
          const i=(j*side+k)*4;
          if(pixels[i+3]>200&&Math.max(Math.abs(pixels[i]-r),Math.abs(pixels[i+1]-g),Math.abs(pixels[i+2]-b))<18)present=true;
        }
        if(!present)failures.push(`P${player+1} missing original ${['left iris','right iris','smile'][n]}`);
      }
    }
    function expressionShape(player,mood,pixels){
      const alpha=(x,y)=>pixels[(Math.floor(y*256/160)*256+Math.floor(x*256/160))*4+3];
      const cheeks=player?[36,122]:[39,121];
      // The widened lower lid reaches y=94 on the 160px sheet, before resampling.
      if(cheeks.some(x=>alpha(x-3,99)||alpha(x,99)||alpha(x+3,99)))
        failures.push(`P${player+1} ${mood} paints over the cheeks`);
      if(!player&&(mood==='idle'||mood==='blink')){
        const lip=x=>{
          for(let y=132;y>92;y--)if(alpha(x,y)>128)return y;
          return null;
        };
        const [left,middle,right]=[67,79,91].map(lip);
        if(middle===null||!(left>middle&&right>middle))failures.push(`P1 ${mood} mouth does not frown`);
      }
    }
    function comparePlayers(player,label,frame){
      if(!player)firstPlayer.set(label,frame);
      else if(frame.every((v,i)=>v===firstPlayer.get(label)[i]))
        failures.push(label+' gives both players the same expression');
    }
    function playerSheet(player,sheet){
      const atlas=HellArt.get('reactions'),weapon=player?'wand':'sword';
      if(Hell3D.icon(`token-${weapon}-idle`)===Hell3D.icon(`token-${weapon}-ready`))
        failures.push(weapon+' token does not react when ready');
      originalFeatures(player);
      for(const [col,mood] of moods.entries()){
        // Match the canvas compositing pass so translucent edges round the same way.
        crop.clearRect(0,0,256,256);
        crop.drawImage(atlas,col*256,player*256,256,256,0,0,256,256);
        source.clearRect(0,0,256,256);
        source.drawImage(crop.canvas,0,0);
        sample.clearRect(0,0,256,256);
        HellDemoArt.face(sample,player,128,128,256,mood);
        const expected=source.getImageData(0,0,256,256).data;
        const actual=sample.getImageData(0,0,256,256).data;
        expressionShape(player,mood,actual);
        if(!actual.every((v,i)=>v===expected[i]))failures.push(`P${player+1} ${mood} uses wrong Canvas tile`);
      }
      for(const [row,id] of forms.entries())for(const [column,mood] of moods.entries()){
        const form={id,level:column%4};
        const pose={player,mood,time:1.23,parts:[],shadow:false,billboard:false,anchored:mood==='idle',
          moving:column===1?1:0,action:column===1?.95:0,ry:column===1?.3:0,rz:column===1?-.25:0};
        const camera={eye:[0,.55,3],target:[0,.55,0],fov:34};
        scene.begin('transparent',camera);
        camera.target=models.facePoint(scene,form,pose);
        camera.fov=2*Math.atan(models.faceSize(form)*.86/scene.project(camera.target).depth)*180/Math.PI;
        const draw=face=>{
          scene.begin('transparent',camera);
          models.hero(scene,form,{...pose,face});
          scene.end();
          ctx.clearRect(0,0,side,side);
          ctx.drawImage(surface,0,0);
          return ctx.getImageData(0,0,side,side).data;
        };
        const base=draw(false),painted=draw(true);
        const halves=[0,0];
        let detached=false;
        for(let i=0;i<painted.length;i+=4){
          if(painted[i+3]&& !base[i+3])detached=true;
          if(Math.abs(painted[i]-base[i])+Math.abs(painted[i+1]-base[i+1])+Math.abs(painted[i+2]-base[i+2])>90)
            halves[Number((i/4)%side>=side/2)]++;
        }
        const label=`${id} P${player+1} ${mood}`;
        comparePlayers(player,id+' '+mood,painted);
        if(detached)failures.push(label+' spills off its mesh');
        if(!halves.every(Boolean))failures.push(label+' loses half its face');
        if(capture)sheet.drawImage(ctx.canvas,(columns*player+column)*side,row*side);
        if(mood!=='idle')continue;
        pose.time=player?1.8:3;
        const blink=draw(true);
        pose.mood='blink';
        if(!draw(true).every((v,i)=>v===blink[i]))failures.push(label+' timed blink uses a different expression');
        pose.mood='idle';
        pose.lowMotion=true;
        const still=draw(true);
        if(!blink.some((v,i)=>v!==still[i]))failures.push(label+' has no blink');
        pose.time+=1;
        if(!draw(true).every((v,i)=>v===still[i]))failures.push(label+' moves with low motion enabled');
        pose.ry=Math.PI;
        const back=draw(false);
        if(!draw(true).every((v,i)=>v===back[i]))failures.push(label+' bleeds through the back');
        ctx.clearRect(0,0,side,side);
        HellDemoArt.portrait(ctx,form,player);
        const hud=ctx.getImageData(0,0,side,side).data;
        if(!hud.some(v=>v))failures.push(label+' missing HUD portrait');
        comparePlayers(player,id+' HUD',hud);
        if(capture)sheet.drawImage(ctx.canvas,(columns*player+moods.length)*side,row*side);
      }
    }
    const sheet=capture?canvas(side*columns*2,side*forms.length).getContext('2d'):null;
    for(const player of [0,1])playerSheet(player,sheet);
    return {failures,count:forms.length*2*moods.length,capture:sheet?.canvas.toDataURL()};
  },{backend,capture:!!process.argv[2]});
  await page.close();
  if(report.capture)
    fs.writeFileSync(path.join(process.argv[2],`${backend}-reactions.png`),Buffer.from(report.capture.split(',')[1],'base64'));
  console.log(backend,report.count,'face attachments');
  return report.failures.map(f=>backend+': '+f);
}

(async()=>{
  const browser=await chromium.launch({executablePath:chrome,headless:true});
  try{
    const failures=[];
    for(const backend of ['WebGL','Canvas 3D'])failures.push(...await audit(browser,backend));
    assert.deepEqual(failures,[]);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
