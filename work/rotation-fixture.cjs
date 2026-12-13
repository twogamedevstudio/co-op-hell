'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

module.exports=function expand(window,render=false){
  const context=vm.createContext({window});
  for(const name of ['success-minigames','duo-vistas','charm-vistas','carnival-vistas']){
    for(const suffix of render?['','-3d']:['']){
      const file=path.join(__dirname,'hellsite','src',name+suffix+'.js');
      vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
    }
  }
};
