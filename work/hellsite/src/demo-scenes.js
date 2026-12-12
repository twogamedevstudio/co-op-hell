(() => {
  'use strict';

  const W = 960, H = 540;
  const accents = ['#ffae8e', '#8fece0'];
  const clamp = t => Math.max(0, Math.min(1, t));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - (1 - clamp(t)) ** 3;
  const fastForward = window.matchMedia('(prefers-reduced-motion: reduce)');
  const label = (ctx, text, x, y, fontSize, color, weight = 700) => {
    ctx.font = weight + ' ' + fontSize + 'px Noto Sans KR, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  };

  function glow(ctx, x, y, radius, color) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function sigil(ctx, x, y, radius, color, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, .32);
    ctx.rotate(time);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const a = i / 7 * 2 * Math.PI - Math.PI / 2;
      const r = i % 2 ? radius * .55 : radius * .96;
      if (i > 0) ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
      else ctx.moveTo(r * Math.cos(a), r * Math.sin(a));
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function sparks(ctx, x, y, t, color, count = 12) {
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < count; i += 1) {
      const life = (i / count + t * .72) % 1;
      const theta = i * 2.4 + t * .2;
      const px = x + Math.cos(theta) * (18 + life * 49);
      const py = y + Math.sin(theta) * (9 + life * 35) - life * 19;
      const r = (1 - life) * 3.1 + .6;
      ctx.globalAlpha = (1 - life) * .85;
      ctx.beginPath();
      ctx.moveTo(px, py - r * 1.5);
      ctx.lineTo(px + r, py);
      ctx.lineTo(px, py + r * 1.5);
      ctx.lineTo(px - r, py);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function makeScene(host, kind, title, initialStatus, length, paint, describe, onDone) {
    const scene = document.createElement('section');
    scene.className = 'demo-cutscene demo-scene demo-scene-' + kind;
    const header = document.createElement('header');
    header.className = 'demo-scene-header';
    const heading = document.createElement('h2');
    heading.textContent = title;
    const status = document.createElement('p');
    status.className = 'demo-scene-status';
    status.setAttribute('role', 'status');
    status.textContent = initialStatus;
    header.append(heading, status);
    const canvas = document.createElement('canvas');
    canvas.className = 'demo-scene-canvas';
    canvas.width = W;
    canvas.height = H;
    canvas.setAttribute('aria-hidden', 'true');
    const footer = document.createElement('footer');
    footer.className = 'demo-scene-footer';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pop-action';
    button.dataset.demoNext = '';
    footer.append(button);
    scene.append(canvas, header, footer);
    host.replaceChildren(scene);

    const ctx = canvas.getContext('2d');
    let elapsed = 0;
    let previous = null;
    let frame = 0;
    let closed = false;
    let paused = false;
    let completed = false;

    function cleanup() {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(frame);
      scene.remove();
    }
    cleanup.suspend = flag => {paused = flag;};

    function redraw() {
      if (ctx) {
        ctx.clearRect(0, 0, W, H);
        paint(ctx, elapsed);
      }
      const copy = describe(elapsed);
      if (status.textContent !== copy) status.textContent = copy;
      if (elapsed >= length && !completed) {
        completed = true;
        scene.dataset.complete = '';
        button.textContent = '처음부터 다시';
        cancelAnimationFrame(frame);
      }
    }

    function advance(now) {
      if (closed) return;
      const delta = previous === null ? 0 : Math.min(.04, (now - previous) / 1000);
      previous = now;
      if (!paused && !host.hasAttribute('data-demo-paused') && !document.hidden) {
        elapsed = Math.min(length, elapsed + delta);
        redraw();
      }
      if (elapsed < length) frame = requestAnimationFrame(advance);
    }

    button.addEventListener('click', () => {
      if (closed || paused || host.hasAttribute('data-demo-paused')) return;
      if (elapsed < length) {
        elapsed = length;
        redraw();
        return;
      }
      cleanup();
      onDone();
    });

    elapsed = (window.HellDisplay?.lowMotion??fastForward.matches) ? length : 0;
    button.textContent = '건너뛰기';
    redraw();
    if (elapsed < length) frame = requestAnimationFrame(advance);
    HellArt.preload(['demo-witch-defeat']).then(() => {
      if (!closed && completed) redraw();
    }).catch(() => {});
    return cleanup;
  }

  function defeat(host, onDone) {
    const length = 2.9;
    const describe = t => t >= length ? '광산부터 다시 시작해요.'
      : '마녀가 시간을 되감아요.';
    return makeScene(host, 'defeat', '마녀의 승리', describe(0), length, (ctx, t) => {
      ctx.fillStyle = '#1b1026';
      ctx.fillRect(0, 0, W, H);
      HellArt.cover(ctx, 'demo-witch-defeat', 0, 0, W, H);
      ctx.fillStyle = '#1b1026a6';
      ctx.fillRect(0, 0, W, H);
      const spent = ease(t / length);
      const x = 711, y = 278;
      glow(ctx, x, y, 191 - 55 * spent, '#b98aff8a');
      for (let ring = 0; ring < 3; ring += 1) {
        const radius = (132 - 29 * ring) * (1 - .36 * spent);
        sigil(ctx, x, y + 42, radius, ring % 2 ? '#e5b4ffc9' : '#bd84f7cb', -4 * spent + ring);
      }
      sparks(ctx, x, y, t, '#ffe8ff', 22);
      if (spent < .96) {
        for (let player = 0; player < 2; player += 1) {
          const offset = player ? 1 : -1;
          const sx = x + offset * mix(119, 10, spent);
          const sy = y + 30 - Math.sin(spent * Math.PI) * (player ? 23 : 44);
          const size = mix(42, 8, spent);
          glow(ctx, sx, sy, size * 1.4, accents[player] + 'a8');
          HellDemoArt.face(ctx, player, sx, sy, size, 'lose');
        }
      }
      label(ctx, '원정 종료', x, y - 86, 30, '#ffe7ff');
      label(ctx, '광산 입구로', x, y + 107, 19, '#e6c8f7');
    }, describe, onDone);
  }

  function chamberGlow(ctx,scene,lights){
    ctx.save();
    ctx.globalCompositeOperation='screen';
    for(const [point,radius,color,gain] of lights){
      const at=scene.project(point);
      if(!at.visible||gain<=0)continue;
      const edge=scene.project([point[0]+radius,point[1],point[2]]);
      const r=Math.abs(edge.x-at.x);
      const haze=ctx.createRadialGradient(at.x,at.y,0,at.x,at.y,r);
      haze.addColorStop(0,color+'b8');
      haze.addColorStop(.19,color+'70');
      haze.addColorStop(.48,color+'24');
      haze.addColorStop(1,color+'00');
      ctx.globalAlpha=gain;
      ctx.fillStyle=haze;
      ctx.fillRect(at.x-r,at.y-r,r*2,r*2);
    }
    ctx.restore();
  }

  function keyChip(ctx,x,y,i,prompt){
    if(!prompt?.key)return;
    const tint=i?'#92f5df':'#ffce8a';
    const label=prompt.key==='방향키'?'↑ ← ↓ →':prompt.key;
    const key=(window.HellTouchControls?.cue(label)??label)+(prompt.hold?' 꾹':'');
    ctx.save();
    ctx.font='800 14px "Noto Sans KR", "Malgun Gothic", sans-serif';
    const width=Math.max(48,ctx.measureText(key).width+20);
    ctx.beginPath();ctx.roundRect(x-width/2,y-13,width,26,6);
    ctx.fillStyle=prompt.held?tint:'#14141df2';ctx.fill();
    ctx.lineWidth=1;ctx.strokeStyle=tint;ctx.stroke();
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=prompt.held?'#14141d':tint;ctx.fillText(key,x,y);
    ctx.restore();
  }

  function chamberHUD(ctx,{complete,needed,flash,keyholes},prompts,accent){
    const {left,right,bottom}=window.Hell3D.playfieldBounds(ctx);
    const cx=(left+right)/2, y=bottom-41;
    ctx.save();
    ctx.textBaseline='middle';
    prompts.forEach((prompt,i)=>keyChip(ctx,cx+(i?1:-1)*128,y+4,i,prompt));
    const wide=Math.max(33,13*needed+7),center=y+6;
    ctx.beginPath();ctx.roundRect(cx-wide,center-16,wide*2,32,12);
    ctx.fillStyle='#191126f4';ctx.fill();
    ctx.strokeStyle=accent+'99';ctx.lineWidth=1;ctx.stroke();
    for(let i=0;i<needed;i++){
      const x=cx+(i-(needed-1)/2)*25,just=flash&&i===complete-1,done=i<complete;
      ctx.beginPath();
      if(keyholes){
        ctx.arc(x,center-3,5.7,.69*Math.PI,2.31*Math.PI);
        ctx.lineTo(x+3.5,center+8);ctx.lineTo(x-3.5,center+8);ctx.closePath();
      }else{
        for(let j=0;j<10;j++){
          const r=j%2?4.8:just?11.5:9.5,a=j*Math.PI/5;
          const u=x+Math.sin(a)*r,v=center-Math.cos(a)*r;
          if(j)ctx.lineTo(u,v);else ctx.moveTo(u,v);
        }
        ctx.closePath();
      }
      ctx.fillStyle=done?(just?'#fff6cf':accent):'#332843';ctx.fill();
      ctx.strokeStyle=done?'#fff7db':'#a193b2';ctx.lineWidth=1.45;ctx.stroke();
    }
    ctx.restore();
  }

  window.HellDemoScenes = Object.freeze({defeat,chamberGlow,chamberHUD,keyChip});
})();
