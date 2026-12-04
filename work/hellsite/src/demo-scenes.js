(() => {
  'use strict';

  const W = 960, H = 540;
  const rooms = ['광산', '대장간', '지하 감옥'];
  const accents = ['#ffae8e', '#8fece0'];
  const clamp = t => Math.max(0, Math.min(1, t));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - (1 - clamp(t)) ** 3;
  const fastForward = window.matchMedia('(prefers-reduced-motion: reduce)');
  const roleLabel = role => role === '공용' ? role : role + ' 전용';
  const available = (prop, player) => prop.role === '공용' || prop.role === (player + 1) + 'P';
  const label = (ctx, text, x, y, fontSize, color, weight = 700) => {
    ctx.font = weight + ' ' + fontSize + 'px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  };

  function plate(ctx, x, y, w, h, fill, stroke, radius = 16) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function glow(ctx, x, y, radius, color) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function shot(ctx, t, target) {
    const power = Math.sin(Math.PI * clamp((t - .56) / .87));
    if (power <= .02) return;
    const [x0, y0] = [548, 242];
    const [x1, y1] = target;
    ctx.save();
    ctx.globalAlpha = power;
    ctx.lineCap = 'round';
    const stream = ctx.createLinearGradient(x0, y0, x1, y1);
    stream.addColorStop(0, '#a760f2a0');
    stream.addColorStop(.27, '#fa69ed');
    stream.addColorStop(.82, '#f9c0ff');
    stream.addColorStop(1, '#fff6ca');
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 - 80, x1, y1);
    ctx.strokeStyle = '#bc56fc88';
    ctx.lineWidth = 26 * power;
    ctx.stroke();
    ctx.strokeStyle = stream;
    ctx.lineWidth = 8 + 5 * power;
    ctx.shadowColor = '#ff97fa';
    ctx.shadowBlur = 21 * power;
    ctx.stroke();
    ctx.shadowBlur = 0;
    glow(ctx, x0, y0, 55 * power, '#f8b6fcbd');
    glow(ctx, x1, y1, 84 * power, '#fff8cece');
    ctx.restore();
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
        button.textContent = kind === 'defeat' ? '처음부터 다시' : '계속하기';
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

    elapsed = fastForward.matches ? length : 0;
    button.textContent = '연출 건너뛰기';
    redraw();
    if (elapsed < length) frame = requestAnimationFrame(advance);
    HellArt.preload([kind === 'defeat' ? 'demo-witch-defeat' : 'demo-witch']).then(() => {
      if (!closed && completed) redraw();
    }).catch(() => {});
    return cleanup;
  }

  function transform(host, {stage, player, forms, props, result}, onDone) {
    const length = 4.12;
    const names = ['1P', '2P'];
    const which = names[player];
    const current = forms[player].name;
    const winner = props.findIndex(prop => prop.id === result.id);
    const eligible = props.map((prop, i) => available(prop, player) || i === winner ? i : -1).filter(i => i >= 0);
    const actorX = [672, 825];
    const soulFrom = [actorX[player], 239];
    const soulTo = [412 + 104 * winner + 48, 446];
    const accent = accents[player];
    const describe = t => t >= length
      ? which + ' ' + current + '의 영혼이 ' + result.name + '에 깃들었어요.'
      : t >= 3.04 ? result.name + '에 영혼이 깃드는 중'
      : t >= 2.0 ? rooms[stage] + '의 물건 중 ' + which + '이 변신할 대상을 고르는 중'
      : t >= .8 ? '마녀의 빔 명중 · ' + which + ' ' + current
      : '마녀가 두 오브젝트 중 하나를 조준해요.';

    return makeScene(host, 'transform', '리버스 인외', describe(0), length, (ctx, t) => {
      ctx.fillStyle = '#211533';
      ctx.fillRect(0, 0, W, H);
      HellArt.cover(ctx, 'demo-witch', 0, 0, W, H);
      const filter = ctx.createLinearGradient(410, 0, W, H);
      filter.addColorStop(0, '#1a0f2900');
      filter.addColorStop(.61, '#110d2499');
      filter.addColorStop(1, '#110d24b8');
      ctx.fillStyle = filter;
      ctx.fillRect(0, 0, W, H);

      const focus = t < .62 ? (t < .18 ? -1 : Math.floor(t / .12) % 2) : player;
      for (let i = 0; i < 2; i += 1) {
        const highlighted = i === focus;
        ctx.save();
        const extracted = i === player && t >= 1.35;
        ctx.globalAlpha = highlighted ? 1 : .71;
        plate(ctx, actorX[i] - 66, 158, 132, 169, '#1c132cd9', highlighted ? accents[i] : '#624573');
        glow(ctx, actorX[i], 248, 61, highlighted ? accents[i] + '56' : '#bc9efb1f');
        HellDemoArt.draw(ctx, forms[i].id, actorX[i], 283, 90, {
          player: i, time: t, action: highlighted && t < 1.38, face: !extracted, maxWidth: 112,
        });
        if (extracted) {
          ctx.fillStyle = '#190f2f84';
          ctx.fillRect(actorX[i] - 45, 191, 90, 96);
        }
        label(ctx, names[i] + ' · ' + forms[i].name, actorX[i], 306, 15, highlighted ? accents[i] : '#ddd0f1');
        ctx.restore();
      }
      shot(ctx, t, soulFrom);

      const selection = t >= 3.04 ? winner : t >= 2 && eligible.length
        ? eligible[Math.floor((t - 2) * 10) % eligible.length] : -1;
      plate(ctx, 402, 342, 531, 164, '#100c24e8', '#b47dde91');
      label(ctx, rooms[stage] + ' · 변신 후보', 668, 366, 15, '#f0d6ff');
      props.forEach((prop, i) => {
        const x = 412 + 104 * i;
        const focused = selection === i;
        const bound = winner === i && t >= 3.75;
        ctx.save();
        ctx.globalAlpha = focused ? 1 : .6;
        plate(ctx, x, 382, 96, 111, focused ? '#703c91' : '#2e2244', focused ? accent : '#594364', 10);
        if (bound) glow(ctx, x + 48, 430, 41, accent + '6f');
        HellDemoArt.draw(ctx, prop.id, x + 48, 452, 60, {
          player: bound ? player : undefined, face: bound, time: t, action: focused, maxWidth: 80,
        });
        label(ctx, prop.name, x + 48, 464, prop.name.length > 6 ? 12 : 14, '#fff2ff');
        label(ctx, roleLabel(prop.role), x + 48, 483, 11, focused ? '#fff1c8' : '#c9afd9');
        ctx.restore();
      });

      if (t >= 1.35 && t < 3.75 && winner >= 0) {
        const leaving = ease((t - 1.35) / .65);
        const travel = ease((t - 3.02) / .73);
        const x = mix(soulFrom[0] - 17 * leaving, soulTo[0], travel);
        const y = mix(soulFrom[1] - 77 * leaving, soulTo[1] - 15, travel) - Math.sin(travel * Math.PI) * 16;
        glow(ctx, x, y, 62, accent + 'a5');
        sparks(ctx, x, y, t, accent);
        HellDemoArt.face(ctx, player, x, y, 28);
      }
    }, describe, onDone);
  }

  function defeat(host, onDone) {
    const length = 2.9;
    const describe = t => t >= length ? '광산부터 새 원정을 시작할 수 있어요.'
      : '마녀의 마법이 원정을 되감고 있어요.';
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

  window.HellDemoScenes = Object.freeze({transform, defeat});
})();
