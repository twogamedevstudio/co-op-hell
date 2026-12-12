(() => {
  'use strict';

  const lines = {
    fail: ['어머, 벌써 지쳤니?', '너한텐 이게 더 어울리겠다.', '리버스 인외!'],
    turn: ['제법인데?', '자, 다음은 여기!'],
    forced: ['거기, 잠깐 멈춰!', '이쪽부터 해 볼까?'],
    resuming: ['아직 한 바퀴 남았지?', '다시, 출발!'],
    rewrite: ['어디, 판까지 바꿔 볼까?', '리버스 인외!'],
    curse: ['어라? 벌써 돌아왔어?', '리버스 인외!'],
    restore: ['잠깐, 그게 왜 붙어?!', '내 저주가 풀리고 있어!'],
  };
  const taunts = Object.freeze({
    barrel:'그럼 데굴데굴 굴러 봐!', rope:'둘이 꼬여도 괜찮지?',
    lantern:'네가 직접 빛을 내 봐!', bucket:'물벼락은 어때?',
    shield:'친구 뒤에만 숨지 말고!', bellows:'한번 힘껏 불어 봐!',
    magnet:'얼마나 찰싹 붙나 볼까?', drum:'네가 박자를 맞춰 봐!',
    umbrella:'비가 올 것 같지 않니?', pan:'뒤집는 건 잘하겠지?',
  });
  const vignettes=[
    ['둘 다 꽁지 빠지게 뛰네?', '꼬리가 없으면 묶어 줄게!', '딱 걸렸어!'],
    ['우승자에겐 왕관을!', '꼴찌도 1등은 1등이지.', '폐하, 변신!'],
    ['선물이야. 받아!', '마지막에 든 애가 임자야!', '깜짝이야!'],
    ['둘이서 마법도 쓰니?', '반사는 반칙이랬나?', '도로 가져가!'],
    ['한 번에 하나만 뽑아야지.', '오, 이건 발버둥도 치네?', '당첨!'],
  ];
  const portraits = Object.freeze({
    smirk:['intro-witch-taunt',2.94,50,54],
    scan:['demo-witch-defeat',3.86,26,49],
    shock:['outro-witch-shock',3.80,49,35],
    cast:['demo-witch',4.12,28,35],
  });
  const anchors = new WeakMap();
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  const svg = 'http://www.w3.org/2000/svg';
  function line(cue) {
    if (!cue || !Number.isInteger(cue.step) || !Object.hasOwn(lines, cue.kind)) return '';
    if(cue.forced)return lines.forced[cue.step]??'';
    if(cue.resuming)return lines.resuming[cue.step]??'';
    if(cue.rewrite)return lines.rewrite[cue.step]??'';
    if(cue.adjust&&cue.both)return '둘 다, 갈아입을 시간!';
    if(cue.adjust)return taunts[cue.form?.id]??'이번엔 이걸 써 봐!';
    if(cue.kind==='fail'&&vignettes[cue.vignette])return vignettes[cue.vignette][cue.step]??'';
    if(cue.kind==='fail'&&cue.step===1&&Object.hasOwn(taunts,cue.mutationId))return taunts[cue.mutationId];
    return lines[cue.kind][cue.step] ?? '';
  }

  function expression(cue) {
    if (cue.kind === 'restore') return 'shock';
    if (cue.kind === 'fail'){
      if(cue.step===1&&cue.vignette===3)return 'shock';
      if(cue.step===1&&(cue.vignette===1||cue.vignette===2))return 'smirk';
      return ['smirk', 'scan', 'cast'][cue.step] ?? 'smirk';
    }
    if (cue.step === 1) return 'cast';
    return cue.kind === 'curse' ? 'shock' : 'smirk';
  }

  // Reuse the same portraits as the prologue and finale. Only change the crop
  // on a new line. No additional 3D pass in the middle of the witch arena.
  function portrait(badge,mood) {
    if(!window.HellArt?.url)return;
    const [id,scale,x,y]=portraits[mood];
    const image=document.createElement('img');
    image.alt='';image.draggable=false;
    image.src=window.HellArt.url(id);
    image.style.width=(100*scale)+'%';
    image.style.transform='translate(-'+x+'%,-'+y+'%)';
    badge.replaceChildren(image);
  }

  function mount(room) {
    const bubble = document.createElement('aside');
    bubble.className = 'witch-dialogue';
    bubble.hidden = true;
    bubble.setAttribute('aria-hidden', 'true');

    const name = document.createElement('span');
    name.className = 'witch-dialogue-name';
    name.textContent = '마녀';
    const copy = document.createElement('div');
    const quote = document.createElement('p');
    copy.append(name, quote);
    const badge=document.createElement('span');
    badge.className='witch-dialogue-portrait';
    bubble.append(badge, copy);

    const tail = document.createElementNS(svg, 'svg');
    tail.setAttribute('class', 'witch-dialogue-tail');
    tail.setAttribute('aria-hidden', 'true');
    const tip = document.createElementNS(svg, 'path');
    tail.append(tip);

    const status = document.createElement('span');
    status.className = 'witch-dialogue-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('aria-atomic', 'true');
    room.append(tail, bubble, status);

    let shown;
    function clear() {
      if (bubble.hidden) return;
      shown = undefined;
      bubble.hidden = true;
      bubble.removeAttribute('data-anchored');
      tip.removeAttribute('d');
      status.textContent = '';
    }

    function draw(cue) {
      const words = line(cue);
      if (!words) {
        clear();
        return;
      }
      const key = JSON.stringify([cue.kind, cue.serial, cue.step, cue.vignette]);
      if (shown === key) return;
      shown = key;

      quote.textContent = words;
      bubble.dataset.kind = cue.kind;
      bubble.dataset.expression = expression(cue);
      portrait(badge,bubble.dataset.expression);
      bubble.hidden = false;
      status.textContent = '마녀. ' + words;
    }

    function place(ctx, bounds, head, faces, header) {
      if (bubble.hidden) return;
      bubble.toggleAttribute('data-anchored', Boolean(head?.visible));
      if (!head?.visible) {
        tip.removeAttribute('d');
        return;
      }
      const rect = room.getBoundingClientRect(), field = ctx.canvas.getBoundingClientRect();
      const left = Math.max(8, field.left - rect.left);
      const top = Math.max(8, field.top - rect.top);
      const right = Math.min(rect.width - 8, field.right - rect.left, window.innerWidth - rect.left - 8);
      const bottom = Math.min(rect.height - 8, field.bottom - rect.top, window.innerHeight - rect.top - 8);
      const sx=field.width/(bounds.right-bounds.left), sy=field.height/(bounds.bottom-bounds.top);
      const mapX=x=>field.left-rect.left+(x-bounds.left)*sx;
      const mapY=y=>field.top-rect.top+(y-bounds.top)*sy;
      const x=mapX(head.x), y=mapY(head.y);
      const width=bubble.offsetWidth, height=bubble.offsetHeight, gap=12;
      const hud=header&&{left:mapX(header.left)-gap,right:mapX(header.right)+gap,
        top:mapY(header.top)-gap,bottom:mapY(header.bottom)+gap};
      const blocks=faces.map(f=>({left:mapX(f.left)-gap,right:mapX(f.right)+gap,top:mapY(f.top)-gap,bottom:mapY(f.bottom)+gap}));
      const speaker=blocks[0]??{left:x-25,right:x+25,top:y-25,bottom:y+25};
      const candidates=[];
      for(const bx of [speaker.right,speaker.left-width,left,right-width,clamp(x-width/2,left,right-width)]){
        if(bx<left||bx+width>right)continue;
        const bars=mapY(window.Hell3D.hudFloor(ctx,bounds.left+(bx-mapX(bounds.left))/sx,
          bounds.left+(bx+width-mapX(bounds.left))/sx))+5;
        const floor=Math.max(top,bars,hud&&bx<hud.right&&bx+width>hud.left?hud.bottom:top);
        if(floor+height>bottom)continue;
        for(const by of [clamp(y-height*.56,floor,bottom-height),speaker.top-height,speaker.bottom,floor,bottom-height]){
          if(by<floor||by+height>bottom||
            blocks.some(f=>bx<f.right&&bx+width>f.left&&by<f.bottom&&by+height>f.top))continue;
          const ax=clamp(x,bx,bx+width),ay=clamp(y,by,by+height);
          const adjacent=bx>=speaker.right||bx+width<=speaker.left;
          candidates.push({bx,by,score:Math.hypot(x-ax,(y-ay)*1.6)+(adjacent?0:height)});
        }
      }
      const position=candidates.reduce((best,p)=>!best||p.score<best.score?p:best,null);
      if(!position){
        bubble.removeAttribute('data-anchored');
        tip.removeAttribute('d');
        return;
      }
      const {bx,by}=position;
      bubble.style.transform = `translate(${bx}px,${by}px)`;
      const beside=bx>=speaker.right||bx+width<=speaker.left;
      const ax=beside?(bx>x?bx:bx+width):clamp(x,bx+15,bx+width-15);
      const ay=beside?clamp(y,by+12,by+height-12):(by>y?by:by+height);
      const dx = x - ax, dy = y - ay, length = Math.hypot(dx, dy);
      if (length <= 5) {
        tip.removeAttribute('d');
        return;
      }
      const marginX=dx>0?x-speaker.left:speaker.right-x;
      const marginY=dy>0?y-speaker.top:speaker.bottom-y;
      const stop=clamp(Math.min(marginX/Math.abs(dx||.01),marginY/Math.abs(dy||.01)),0,1);
      const px=x-dx*stop,py=y-dy*stop;
      const tx = beside ? 0 : 7, ty = beside ? 7 : 0;
      if(hud&&Math.min(ax-tx,px)<hud.right&&Math.max(ax+tx,px)>hud.left&&
        Math.min(ay-ty,py)<hud.bottom&&Math.max(ay+ty,py)>hud.top){
        tip.removeAttribute('d');
        return;
      }
      tail.dataset.kind = bubble.dataset.kind;
      tip.setAttribute('d', `M${ax - tx} ${ay - ty}L${px} ${py}L${ax + tx} ${ay + ty}Z`);
    }
    anchors.set(room, place);
    return {draw, clear};
  }

  function faceBounds(scene, points) {
    const view=points.map(point=>scene.project(point)).filter(point=>point.visible);
    if(!view.length)return null;
    return {left:Math.min(...view.map(p=>p.x)),right:Math.max(...view.map(p=>p.x)),
      top:Math.min(...view.map(p=>p.y)),bottom:Math.max(...view.map(p=>p.y))};
  }

  function anchor(ctx, head, faces=[], header) {
    anchors.get(ctx.canvas.closest('.demo-room'))?.(ctx,window.Hell3D.playfieldBounds(ctx),head,faces.filter(Boolean),header);
  }

  window.HellWitchDialogue = Object.freeze({line, mount, anchor, faceBounds, expression,taunts,lines});
})();
