// Musical instructions shared by Web Audio and the offline Unity clip exporter.
// Durations and offsets are seconds. The storyboard's word timings are milliseconds.
(() => {
  'use strict';
  const timbres={sword:[189,.96,'triangle',-.2],wand:[361,1.17,'sine',.2],witch:[273,.85,'sine',.025]};
  function word(role,{pitch,accent,hold},tone){
    for(const who of role==='both'?['sword','wand']:[role]){
      if(!timbres[who])continue;
      const [base,fall,wave,pan]=timbres[who],f=base*pitch,sec=Math.min(.156,hold*.00062);
      const gain=accent?.074:.045;
      tone(f,0,sec,wave,gain,f*fall,pan);
      tone(f*2.02,.012,sec*.88,'sine',gain*.41,f*fall*1.87,pan);
      if(who==='witch'&&accent)tone(f*3,.024,sec*1.35,'triangle',gain*.16,f*2.1,pan);
    }
  }

  function play(name,tone,scrape) {
    if (name.startsWith('note')) {tone([261.63,329.63,392][Number(name.slice(-1))] || 392,0,.38,'triangle',.34);return}
    switch (name) {
      case 'five':
        scrape(4900,1580,.094,.24);tone(312,0,.088,'triangle',.21,128);
        [659,988,1318,1568].forEach((v,i)=>tone(v,.019+i*.044,.34,'sine',.083,v,i%2?.4:-.4));break;
      case 'clink':
        [659,1306,2693].forEach((v,i)=>tone(v,i*.012,.41,'sine',.113/(i+1),v*.99,i%2?.35:-.35));break;
      case 'twinkle':
        [740,988,1480].forEach((v,i)=>tone(v,.064*i,.326,'sine',.067,v*1.07,(i-1)*.38));break;
      case 'whisper':
        tone(146.83,0,.66,'sine',.082,98);tone(329.63,.11,.73,'sine',.044,220);break;
      case 'formSword':scrape(4400,1050,.13,.15);tone(890,.037,.13,'triangle',.061,520);break;
      case 'formWand':tone(392,0,.16,'sine',.093,880);tone(1175,.087,.23,'sine',.059,1568);break;
      case 'formPickaxe':tone(213,0,.095,'triangle',.14,74);scrape(1500,640,.13,.17);tone(1420,.017,.072,'sine',.05,1160);break;
      case 'formRope':scrape(1500,4300,.105,.12);tone(336,.068,.070,'triangle',.074,108);break;
      case 'formTorch':scrape(390,1660,.23,.14);tone(98,0,.17,'triangle',.11,153);tone(520,.081,.095,'sine',.043,263);break;
      case 'formBucket':scrape(980,530,.20,.11);tone(212,0,.15,'sine',.12,82);
        [306,391,553].forEach((n,i)=>tone(n,.064+i*.045,.071,'sine',.053,n*1.23,(i-1)*.22));break;
      case 'formShield':tone(145,0,.13,'triangle',.13,81);tone(604,.026,.27,'sine',.08,535);tone(909,.047,.17,'sine',.047,872);break;
      case 'formBellows':scrape(420,1480,.28,.12);break;
      case 'formBarrel':[112,95,79].forEach((n,i)=>tone(n,i*.063,.11,'triangle',.12,n*.61));scrape(690,290,.20,.10);break;
      case 'formKey':tone(1350,0,.078,'sine',.071,1000);tone(835,.060,.085,'triangle',.069,1047);
        tone(1568,.101,.17,'sine',.051);break;
      case 'formHammer':tone(112,0,.17,'triangle',.22,43);scrape(1620,530,.18,.20);
        tone(691,.012,.22,'sine',.095,553);break;
      case 'formLantern':tone(391,0,.21,'sine',.093,585);tone(784,.082,.24,'triangle',.048,1050);break;
      case 'formCrystal':[523,784,1319].forEach((n,i)=>tone(n,i*.036,.20,'sine',.081,n*1.26,(i-1)*.30));break;
      case 'formDrum':tone(182,0,.24,'sine',.18,62);tone(303,.009,.12,'triangle',.082,117);scrape(820,250,.07,.055);break;
      case 'formPan':tone(633,0,.21,'sine',.096,564);tone(1147,.007,.18,'sine',.069,930);scrape(3680,1350,.08,.055);break;
      case 'formMagnet':
        tone(212,0,.177,'sine',.10,515,-.31);tone(842,.097,.113,'triangle',.085,913,-.31);
        tone(1364,.109,.168,'sine',.044,1117,-.31);break;
      case 'magnetRelease':
        tone(733,0,.106,'triangle',.096,213,-.12);tone(1184,.041,.118,'sine',.035,487);break;
      case 'formUmbrella':
        scrape(522,2160,.134,.076);tone(413,.033,.125,'sine',.08,627,.27);
        tone(795,.06,.135,'triangle',.034,913,.27);break;
      case 'drumPull':
        scrape(398,1216,.091,.096);tone(176,0,.216,'triangle',.073,528,-.32);
        tone(263,.027,.261,'sine',.062,684,.25);break;
      case 'duck':
        for(const offset of [0,.137]){
          tone(483,offset,.094,'triangle',.074,273,.15);
          tone(1076,offset,.094,'sine',.032,722,-.12);
        }break;
      case 'chick':tone(975,0,.09,'sine',.066,1420);tone(1174,.095,.102,'sine',.053,1640);break;
      case 'beatCue':tone(658,0,.063,'sine',.055,780);tone(884,.18,.082,'sine',.042);break;
      case 'drumBeat':tone(144,0,.43,'sine',.22,48);tone(241,.01,.19,'triangle',.143,103);tone(739,.11,.25,'sine',.06,987);break;
      case 'flipCake':tone(267,0,.18,'sine',.09,1090);tone(480,.042,.12,'triangle',.044,1350);break;
      case 'rhythmHit':tone(205,0,.073,'triangle',.14,107);tone(1047,.014,.125,'sine',.087,1175);break;
      case 'prismBounce':[698,932,1245,1661].forEach((n,i)=>tone(n,i*.046,.125,'sine',.070,n*.94,i%2?.48:-.48));break;
      case 'lanternBeam':scrape(550,2820,.29,.064);tone(262,0,.27,'sine',.079,523);
        tone(1047,.111,.23,'sine',.052,880);break;
      case 'witchLook':tone(437,0,.16,'sine',.065,347,-.65);
        tone(462,.148,.18,'triangle',.056,554,.65);break;
      case 'ghostTag':tone(655,0,.087,'triangle',.11,378);tone(520,.052,.17,'sine',.084,218);break;
      case 'dialTick':tone(950,0,.034,'triangle',.087,480);break;
      case 'pinLock':tone(148,0,.079,'triangle',.14,76);tone(725,.047,.066,'triangle',.070,612);tone(1047,.070,.17,'sine',.071);break;
      case 'soulLatch':tone(261,0,.16,'sine',.12,520);tone(523,.085,.26,'triangle',.075,784);tone(784,.115,.23,'sine',.064);break;
      case 'boltWarn':tone(370,0,.13,'triangle',.111,492);tone(493,.161,.144,'triangle',.107,690);break;
      case 'coopCombo':[330,440,554,660].forEach((n,i)=>tone(n,i*.047,.23,'triangle',.087,n,i%2?.24:-.24));break;
      case 'shieldBlock':scrape(2260,780,.086,.14);tone(115,0,.14,'triangle',.16,56);tone(760,.025,.28,'sine',.074,590);break;
      case 'rockBreak':scrape(880,280,.19,.21);tone(105,0,.18,'triangle',.15,48);tone(198,.069,.12,'triangle',.076,71);break;
      case 'quenchSteam':scrape(3200,990,.38,.17);tone(200,0,.17,'sine',.090,72);tone(650,.066,.22,'sine',.043,258);break;
      case 'relaySword':tone(392,0,.09,'triangle',.075,430,-.55);tone(587,.065,.17,'sine',.08,587,-.4);break;
      case 'relayWand':tone(494,0,.09,'sine',.08,530,.55);tone(740,.065,.17,'triangle',.07,740,.4);break;
      case 'cartDepart':tone(146,0,.35,'triangle',.14,294);tone(440,.14,.32,'sine',.13,660);break;
      case 'cartSwitch':scrape(2800,720,.14,.22);tone(185,0,.052,'triangle',.12,115);break;
      case 'cartLand':tone(115,0,.105,'triangle',.13,47);scrape(920,310,.10,.15);break;
      case 'cartSwing':scrape(4400,610,.19,.30);tone(145,.08,.07,'triangle',.04,66,-.45);break;
      case 'cartBolt':tone(460,0,.13,'sine',.13,990,.40);tone(920,.065,.18,'triangle',.07,760,.50);break;
      case 'cartParry':tone(740,0,.11,'sine',.105,1047,.30);tone(1320,.055,.18,'triangle',.075,1650,.42);break;
      case 'cartHostileShot':tone(330,0,.21,'triangle',.072,146,-.16);break;
      case 'cartJump':tone(230,0,.24,'triangle',.13,680);break;
      case 'cartShield':tone(735,0,.21,'sine',.14,390,.44);tone(980,.06,.29,'triangle',.07,550);break;
      case 'cartBreak':tone(160,0,.095,'sawtooth',.09,72,-.4);tone(530,.05,.16,'triangle',.11,680);break;
      case 'cartHit':tone(104,0,.20,'sawtooth',.14,41);tone(144,.08,.10,'triangle',.1,58);break;
      case 'cartAmbush':tone(196,0,.23,'triangle',.11);tone(261,.17,.24,'triangle',.11);break;
      case 'cartBrake':tone(620,0,.32,'sine',.10,330);tone(440,.26,.26,'triangle',.10,220);break;
      case 'cartShut':tone(82,0,.38,'triangle',.16,42);tone(370,.20,.24,'sine',.10,554);break;
      case 'cartUpgrade':[392,494,587,784,988].forEach((v,i)=>tone(v,i*.07,.46,'sine',.13));break;
      case 'count':tone(330,0,.12,'triangle',.19);break;
      case 'go':tone(523,0,.13,'triangle',.21);tone(784,.075,.20,'triangle',.18);break;
      case 'door':tone(95,0,.42,'sawtooth',.12,36);tone(158,.28,.13,'triangle',.13,66);break;
      case 'coin':tone(790,0,.10,'square',.055);tone(1184,.09,.26,'square',.045);break;
      case 'win':[392,494,587,784].forEach((n,i)=>tone(n,i*.065,.22,'triangle',.21));break;
      case 'lose':[294,233,175].forEach((n,i)=>tone(n,i*.12,.28,'triangle',.16));break;
      case 'spell':tone(390,0,.18,'triangle',.12,960);break;
      case 'hit':tone(190,0,.10,'sawtooth',.10,48);break;
      case 'forgeClang':scrape(3100,1150,.14,.24);tone(176,0,.10,'triangle',.21,65);
        tone(797,0,.31,'sine',.16);tone(1319,.013,.22,'sine',.10);break;
      case 'forgeMiss':tone(135,0,.10,'triangle',.15,58);scrape(900,310,.09,.10);break;
      case 'boss':tone(155,0,.55,'sawtooth',.11,58);break;
      case 'turnLeft':
      case 'turnRight': {
        const side=name==='turnLeft'?-1:1;
        tone(84,0,.50,'triangle',.17,47,side*-.45);
        [0,.13,.28].forEach((delay,i)=>tone(190+i*58,delay,.12,'triangle',.082,94+i*20,(i-1)*side*.65));
        break;
      }
      case 'witchCurse':tone(262,0,.49,'sine',.18,466);tone(311,.15,.46,'triangle',.12,698);break;
      case 'wardBreak':[196,294,392,494,587].forEach((n,i)=>tone(n,i*.1,.74,'triangle',.18,n*1.12));break;
      case 'confirm':tone(523,0,.111,'triangle',.122,659);tone(784,.049,.173,'sine',.087,988);break;
      case 'menu':tone(416,0,.077,'sine',.104,494);tone(659,.044,.13,'triangle',.067);break;
      case 'flip':tone(310,0,.065,'square',.038,425);break;
      default:tone(480,0,.08,'triangle',.15,700);break;
    }
  }

  window.HellScore=Object.freeze({play,word});
})();
