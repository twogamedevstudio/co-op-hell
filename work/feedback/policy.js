(() => {
  'use strict';
  const titles=Object.freeze({
    'gate-1':'미친 폭주 광차','gate-2':'대장간','gate-3':'지하 감옥',witch:'마녀의 회전 결계',
    bladePrism:'마력 거울 베기',runeAnvil:'룬 검기 단조',blinkSlash:'공간 도약 참격',
    meteorParry:'유성 반사 협공',twinSeal:'검·마 쌍인 결계',bellSwing:'종탑 그네 구출',
    melodyRelay:'꼬리 음표 합주',shadowPuppet:'달빛 그림자극',candySpan:'별사탕 징검다리',breezeKite:'바람개비 비행',
    barrelBlast:'화약통 볼링',lanternLabyrinth:'반짝 보석 베기',shieldVolley:'방패 뒤에서 쏘기',
    ghostTether:'한 줄에 유령 꿰기',steamSluice:'용암 빗장 풀기',sledGale:'방패 썰매',
    magnetCrane:'병아리 뽑기',ghostDrum:'쿵! 유령 깨우기',duckParade:'우산 속 오리 행진',cakeFlight:'날아라 팬케이크',
    barrelBalance:'병아리 시소',shadowStage:'달토끼 그림자',shieldSpring:'방패 통통별',ropeRescue:'유령 낚시',
    steamGarden:'온천 꽃밭',starLift:'둥실! 방패 승강기',poleRail:'칙칙폭폭 자석 레일',
    booEcho:'유령 메아리 합창단',duckDive:'오리 낙하산 구조대',cakeRally:'통통! 팬케이크 랠리'
  });
  const formNames={sword:'검',wand:'지팡이',barrel:'나무통',rope:'밧줄',shield:'방패',magnet:'자석',pan:'프라이팬',
    lantern:'랜턴',bucket:'양동이',bellows:'풀무',drum:'큰북',umbrella:'우산'};
  const formsBySeat=[['sword','barrel','rope','shield','magnet','pan'],['wand','lantern','bucket','bellows','drum','umbrella']];
  const modes={single:'한 판',story:'스토리',endless:'무한'};
  const targets={screen:'화면',rule:'규칙',p1:'1P',p2:'2P',win:'승리 조건',lose:'패배 조건'};
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const prohibited=[
    /시발(?!점|사|동|판|견)|시[빨벌펄팔]|[씨쉬슈썅씹][발빨벌펄팔]|병[신쉰씬]|빙신|개새[끼키]|개자식|지랄|꺼져|좆|존나|엿먹|닥쳐|느금|새끼야|죽어라|뒤져라|멍청이|저능아|한남충|한녀충|한심한놈|대가리|미친[놈년]|쓰레기같은[놈년]|너(는|희)?(바보|쓰레기|한심)|개발자(는|가)?(무능|바보|쓰레기)/u,
    /ᄉᄇ|ᄊᄇ|ᄇᄉ|ᄌᄅ|ᄌᄁ|fuck|bitch|asshole|bullshit|idiot|retard|dumbass/u,
    /섹[스쓰]|성관계|성행위|성기노출|자위행위|야동|음란물|성매매|포르노|나체사진|누드사진|강간|야한사진|porn|hentai|nudes|sexual|sexvideo|^sex$/u,
    /(?<!판|조|설)정치|정당(가입|지지|홍보)|선거|대통령|국회의원|탄핵|좌파|우파|극좌|극우|보수당|민주당|국민의힘|공화당|빨갱이|수구꼴통|대선후보|votefor|politics/u
  ];
  function requireValue(condition,code='invalid'){
    if(!condition)throw Object.assign(new Error(code),{code});
  }
  function exact(value,keys){
    requireValue(value!==null&&typeof value==='object'&&!Array.isArray(value)&&
      Object.keys(value).length===keys.length&&keys.every(key=>Object.prototype.hasOwnProperty.call(value,key)));
  }
  const listed=(list,value)=>typeof value==='string'&&Object.prototype.hasOwnProperty.call(list,value);
  function checkText(value){
    requireValue(typeof value==='string');
    const text=value.normalize('NFKC').replace(/\p{Cf}/gu,'').replace(/\s+/gu,' ').trim();
    requireValue(text.length>0&&Array.from(text).length<=240&&!/[\p{Cc}\p{Cs}]/u.test(text));
    const joined=text.toLowerCase().replace(/[^\p{L}]/gu,'');
    const contact=/@|https?:|www\.|(?:\d[\s.()+-]*){8}|카톡아이디|카카오톡아이디|오픈채팅|전화번호는/i;
    requireValue(!contact.test(text)&&!prohibited.some(rule=>rule.test(joined)),'blocked');
    return text;
  }
  function normalize(row){
    exact(row,['id','gameId','mode','outcome','online','seconds','forms','build','votes','captions']);
    const {id,gameId,mode,outcome,online,seconds,forms,build,votes,captions}=row;
    requireValue(typeof id==='string'&&uuid.test(id)&&typeof build==='string'&&/^[a-f0-9]{16}$/.test(build));
    requireValue(listed(titles,gameId)&&listed(modes,mode)&&['win','lose'].includes(outcome)&&typeof online==='boolean');
    requireValue(Number.isSafeInteger(seconds)&&seconds>=0&&seconds<=3600);
    requireValue(Array.isArray(forms)&&forms.length===2&&formsBySeat.every((allowed,i)=>allowed.includes(forms[i])));
    exact(votes,['fun','balance','stable']);
    requireValue(Object.values(votes).every(v=>typeof v==='boolean'));
    const seen=new Set();
    requireValue(Array.isArray(captions)&&captions.length<=Object.keys(targets).length);
    const notes=captions.map(note=>{
      const target=note?.target;
      requireValue(listed(targets,target)&&!seen.has(target));
      seen.add(target);
      const point=target==='screen';
      exact(note,point?['target','text','x','y']:['target','text']);
      const text=checkText(note.text);
      if(!point)return {target,text};
      const {x,y}=note;
      requireValue([x,y].every(n=>Number.isInteger(n)&&n>=0&&n<=100));
      return {target,text,x,y};
    });
    return {id,gameId,mode,outcome,online,seconds,forms:[...forms],build,
      votes:{fun:votes.fun,balance:votes.balance,stable:votes.stable},captions:notes};
  }
  function asText(row){
    const {gameId,mode,outcome,online,seconds,forms,build,votes,captions}=row;
    const label=value=>value?'긍정':'부정';
    const role=i=>`${i+1}P ${formNames[forms[i]]}`;
    return [
      `${titles[gameId]} · ${modes[mode]} · ${online?'온라인':'한 기기'} · ${outcome==='win'?'승리':'패배'} · ${seconds}초`,
      `${role(0)} / ${role(1)} · 빌드 ${build}`,
      `재미 ${label(votes.fun)} · 밸런스 ${label(votes.balance)} · 버그 ${votes.stable?'없음':'있음'}`,
      ...captions.map(({target,text,x,y})=>{
        const name=target==='screen'?`화면 ${x}%, ${y}%`:target==='p1'?role(0):target==='p2'?role(1):targets[target];
        return `[${name}] ${text}`;
      })
    ].join('\n');
  }
  function weekOf(epochMs){
    const date=new Date(epochMs+9*3600000);
    date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
    return date.toISOString().slice(0,10);
  }
  globalThis.HellLoopPolicy=Object.freeze({titles,weekOf,normalize,checkText,asText});
})();
