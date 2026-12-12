const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const site=path.join(__dirname,'hellsite');
function binder(name,context={}){
  const filename=path.join(site,`src/${name}-skin.js`);
  return vm.runInNewContext('('+fs.readFileSync(filename,'utf8')+')',context,{filename});
}
const bindCharacterSkin=binder('character'),bindHeroSkin=binder('hero');
function load(hero){
  const id=`${hero}-web`,glb=fs.readFileSync(path.join(site,`art/models/${id}.glb`));
  const end=20+glb.readUInt32LE(12),model=JSON.parse(glb.toString('utf8',20,end));
  const start=glb.byteOffset+end+8,length=model.bufferViews[model.images[0].bufferView].byteOffset;
  return binder(hero,{bindHeroSkin})(bindCharacterSkin(model,glb.buffer.slice(start,start+length),id));
}
module.exports=Object.freeze({...load('witch'),load});
