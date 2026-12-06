(() => {
  'use strict';

  const lines = {
    fail: ['둘이 손발이 영 안 맞는군.', '어디, 누굴 벌줄까?', '리버스 인외!'],
    turn: ['너무 쉬운가?', '다른 게임으로!'],
    curse: ['제법인데? 그럼 이건 어때?', '리버스 인외!'],
  };
  const anchors = new WeakMap();
  let badgeId = 0;
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  const svg = 'http://www.w3.org/2000/svg';
  const taunts={sword:'칼끝만 믿어 보렴!',wand:'마력만으로 버틸까?',pickaxe:'휘면 찍어서 펴 보렴!',
    rope:'짝의 몫까지 당겨 보렴!',torch:'짝이 볼 불빛은 남겨 두렴!',bucket:'물 한 통으로 둘을 구할까?',
    shield:'이번엔 짝까지 막아 보렴!',barrel:'멈출 자리는 보고 굴러야지!',key:'맞는 홈부터 찾아 보렴!',
    hammer:'그 무게로 모루를 찍어 보렴!',lantern:'어둠 속에서 길을 비춰 보렴!',
    crystal:'빛이 어디로 튈지 맞혀 보렴!'};
  const taunt=form=>taunts[typeof form==='string'?form:form.id]??taunts[window.HellFormTools.family(form)];

  function line(cue) {
    if (!cue || !Number.isInteger(cue.step) || !Object.hasOwn(lines, cue.kind)) return '';
    if(cue.form&&cue.kind==='curse'&&cue.step===1){
      const body=window.HellFormTools.nameOf(cue.form);
      return '리버스 인외! '+body+' 변신! '+taunt(cue.form);
    }
    if(cue.form&&cue.kind==='fail'&&cue.step===2){
      return '리버스 인외! '+(cue.player+1)+'P, '+taunt(cue.form);
    }
    return lines[cue.kind][cue.step] ?? '';
  }

  function expression(cue) {
    if (cue.kind === 'fail') return ['smirk', 'scan', 'cast'][cue.step] ?? 'smirk';
    if (cue.step === 1) return 'cast';
    return cue.kind === 'curse' ? 'shock' : 'smirk';
  }

  function portrait() {
    const badge = document.createElement('span');
    const id = `witch-badge-${++badgeId}`;
    badge.className = 'witch-dialogue-portrait';
    badge.innerHTML = `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="${id}-sky" cx=".55" cy=".47" r=".68">
          <stop stop-color="#625072"/><stop offset="1" stop-color="#202337"/>
        </radialGradient>
        <linearGradient id="${id}-hair" x1="0" y1="0" x2=".72" y2="1">
          <stop stop-color="#fff0d5"/><stop offset=".54" stop-color="#dcc4b3"/><stop offset="1" stop-color="#906579"/>
        </linearGradient>
        <linearGradient id="${id}-hat" x1="0" y1="0" x2=".85" y2="1">
          <stop stop-color="#4e7a83"/><stop offset=".58" stop-color="#244b59"/><stop offset="1" stop-color="#192c3c"/>
        </linearGradient>
      </defs>
      <path fill="url(#${id}-sky)" d="M0 0h96v96H0z"/>
      <g fill="none" stroke="#e7b883" stroke-opacity=".54">
        <circle cx="48" cy="47" r="39"/><circle cx="48" cy="47" r="35" stroke-dasharray="1 4"/>
      </g>
      <path fill="#fadde7" d="m14 22 2 4 4 2-4 1-2 5-1-5-5-1 5-2zm65 23 2 4 4 2-4 1-2 5-1-5-5-1 5-2z"/>
      <path fill="#cba9ef" d="m21 62 2 4 4 1-4 1-2 4-1-4-4-1 4-1zm58-44 1 3 2 1-2 1-1 2-1-2-2-1 2-1z"/>
      <path fill="#2a1b40" d="M13 96c5-10 14-14 25-17l19-2c15 4 24 8 29 19Z"/>
      <path fill="#865978" stroke="#d4a781" stroke-width="1.1" d="m28 96 7-17 13 6 14-6 7 17Z"/>
      <path fill="#936689" d="M42 69h15v15l-8 5-7-5Z"/>
      <path fill="url(#${id}-hair)" stroke="#675280" stroke-width="1.2"
        d="M29 38C16 47 31 68 18 88c6 0 13-4 16-10l-2 13c12-4 17-14 16-29l10 10c3 11 11 15 22 16-10-7-5-14-9-25 3 4 6 5 11 6-8-8-4-25-15-31Z"/>
      <path fill="#d4a2b8" d="M29 47c4-10 29-13 38-4l-1 16c-1 9-7 17-16 20-8-3-15-10-18-18Z"/>
      <path fill="#f3c7cd" d="M34 48c6-6 20-7 29-2 2 13-4 26-13 30-9-5-14-14-16-28Z"/>
      <path fill="#bd809e" d="M44 63c2 0 4 1 4 2s-2 2-4 2-5-1-5-2 2-2 5-2Zm15-2c3 0 5 1 5 2s-2 2-5 2c-2 0-4-1-4-2s2-2 4-2Z"/>
      <g fill="none" stroke="#5a355c" stroke-linecap="round" stroke-width="1.5">
        <path class="witch-brow witch-brow-left" d="M37 52q3-3 8-1"/>
        <path class="witch-brow witch-brow-right" d="M54 51q4-4 8-1"/>
      </g>
      <g class="witch-eyes">
        <path fill="#351d3c" d="m35 54 2 2q3-3 9-1-1 8-9 4Zm18 0q4-4 9 0l4-2-3 6q-7 3-10-4Z"/>
        <path fill="#fff0ed" d="M38 57q3-3 7-1-2 5-7 1Zm16-2q4-3 8 0-4 5-8 0Z"/>
        <g class="witch-irises" fill="#468c82" stroke="#265756" stroke-width=".6">
          <ellipse cx="41.8" cy="56.9" rx="1.55" ry="2.05"/><ellipse cx="57.7" cy="55.5" rx="1.55" ry="2.05"/>
        </g>
        <path fill="#fff5e9" d="M41 56h1v1h-1zm16-1.5h1v1h-1z"/>
      </g>
      <path fill="none" stroke="#bb7e99" stroke-linecap="round" d="m50 57-1 6 2 1"/>
      <path class="witch-mouth witch-mouth-smirk" fill="#753658" d="M45 69q5 1 12-3-3 7-8 6Z"/>
      <path class="witch-mouth witch-mouth-scan" fill="none" stroke="#753658" stroke-linecap="round" stroke-width="1.55" d="M47 69q3-1 7-1"/>
      <path class="witch-mouth witch-mouth-cast" fill="#773054" d="M45 68q4-3 12-1-3 6-7 7-4-1-5-6Z"/>
      <ellipse class="witch-mouth witch-mouth-shock" fill="#773054" cx="51" cy="69" rx="3.3" ry="3.9"/>
      <path fill="url(#${id}-hair)" d="M30 40c3-3 18-5 26 1-3 1-6 4-10 7l2-5c-10 4-9 13-11 18-1 7-3 11-7 15 4-11 2-20 0-25Zm28 1c9-3 12 2 13 7 2 6-2 17 6 22-11-3-8-13-12-16-2-5-4-10-7-13Z"/>
      <path fill="none" stroke="#f1b77a" stroke-width="1.3" d="M68 60c7-3 7 7 2 7-2 0-3-2-2-4"/>
      <path fill="#ecc0ff" d="m71 66 2 4-2 4-2-4Z"/>
      <path fill="url(#${id}-hat)" stroke="#a877a5" stroke-width="1.15"
        d="M27 41C27 21 37 8 47 8c8 0 18 5 23 11-8-2-13-1-15 3-1 3 6 10 9 13Z"/>
      <path fill="#925776" d="M28 33c10 0 23-3 30-8l4 8c-11 6-22 7-35 8Z"/>
      <path fill="url(#${id}-hat)" stroke="#e0ab7d" stroke-width="1.25"
        d="M8 42c4 5 15-3 20-5 10-2 24-4 32-5 12-2 22-9 28-5-1 7-11 12-26 16C35 51 13 54 8 42Z"/>
      <path fill="#f0cb94" d="m24 43 1 2 2 1-2 1-1 2-1-2-2-1 2-1Zm46-8 1 2 2 1-2 1-1 2-1-2-2-1 2-1Zm10-4 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z"/>
      <path fill="#49294e" stroke="#f0c276" stroke-width="1.4" d="m45 29 9-2 3 8-10 3Z"/>
      <path fill="#e4a8ff" d="m50 28 4 4-2 5-4-4Z"/>
      <path fill="none" stroke="#eac18d" stroke-width="1.15" d="M70 19v7"/>
      <path fill="#f1c7ff" d="m70 24 2 4-2 3-2-3Z"/>
    </svg>`;
    return badge;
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
    bubble.append(portrait(), copy);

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
      const key = JSON.stringify([cue.kind, cue.serial, cue.step]);
      if (shown === key) return;
      shown = key;

      quote.textContent = words;
      bubble.dataset.kind = cue.kind;
      bubble.dataset.expression = expression(cue);
      bubble.hidden = false;
      status.textContent = '마녀. ' + words;
    }

    function place(ctx, bounds, head, faces) {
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
      const blocks=faces.map(f=>({left:mapX(f.left)-gap,right:mapX(f.right)+gap,top:mapY(f.top)-gap,bottom:mapY(f.bottom)+gap}));
      const speaker=blocks[0]??{left:x-25,right:x+25,top:y-25,bottom:y+25};
      const candidates=[];
      for(const bx of [speaker.right,speaker.left-width,left,right-width,clamp(x-width/2,left,right-width)]){
        if(bx<left||bx+width>right)continue;
        const floor=Math.max(top,mapY(window.Hell3D.hudFloor(ctx,bounds.left+(bx-mapX(bounds.left))/sx,
          bounds.left+(bx+width-mapX(bounds.left))/sx))+5);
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

  function anchor(ctx, head, faces=[]) {
    anchors.get(ctx.canvas.closest('.demo-room'))?.(ctx,window.Hell3D.playfieldBounds(ctx),head,faces.filter(Boolean));
  }

  window.HellWitchDialogue = Object.freeze({line, mount, anchor, faceBounds, expression});
})();
