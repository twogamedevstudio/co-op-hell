(() => {
  'use strict';
  const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  function nickname(value){
    if(typeof value!=='string')return '';
    const name=value.normalize('NFKC').trim();
    return /^[\p{L}\p{N}_-]{1,8}$/u.test(name)&&/\p{L}/u.test(name)?name:'';
  }
  function team(names){
    return names.map(name=>Array.from(name.replace(/[_-]/g,'')).slice(0,2).join('')).join('')+'단';
  }
  function pace(row){
    return (row.ms/1000+30*row.losses)/row.wins;
  }
  function score(row){
    if(!row.wins)return 0;
    // A pace bonus never buys a win, and even unlimited wins stay within one streak tier.
    const credit=row.wins+30/(30+pace(row));
    return row.best*10000+Math.floor(10000*credit/(10+credit));
  }
  function compare(a,b){
    return b.best-a.best||b.wins-a.wins||pace(a)-pace(b)||a.losses-b.losses;
  }
  function validStats(row,mode){
    return validId(row?.id)&&count(row.best)&&row.best>0&&count(row.wins)&&row.wins>=row.best&&
      (mode!=='story'||row.wins<=4)&&count(row.losses)&&row.wins<=row.best*(row.losses+1)&&
      count(row.ms)&&row.ms>0&&Number.isSafeInteger(score(row));
  }
  function valid(row,mode){
    return validStats(row,mode)&&Array.isArray(row.names)&&row.names.length===2&&
      row.names.every(name=>name&&nickname(name)===name);
  }
  globalThis.HellRanking=Object.freeze({nickname,team,score,compare,valid,validId,count,pace,validStats});
})();
