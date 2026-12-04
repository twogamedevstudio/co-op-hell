(() => {
  'use strict';

  const lines = {
    fail: ['둘이 손발이 영 안 맞는군.', '어디, 누굴 벌줄까?', '리버스 인외!'],
    turn: ['너무 쉬운가?', '다른 게임으로!'],
    curse: ['제법인데? 그럼 이건 어때?', '리버스 인외!'],
  };
  const anchors = new WeakMap();
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  const svg = 'http://www.w3.org/2000/svg';

  function line(cue) {
    if (!cue || !Number.isInteger(cue.step) || !Object.hasOwn(lines, cue.kind)) return '';
    return lines[cue.kind][cue.step] ?? '';
  }

  function mount(room) {
    const bubble = document.createElement('aside');
    bubble.className = 'witch-dialogue';
    bubble.hidden = true;
    bubble.setAttribute('aria-hidden', 'true');

    const quote = document.createElement('p');
    bubble.append(quote);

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
      bubble.hidden = false;
      status.textContent = '마녀. ' + words;
    }

    anchors.set(room, (canvas, bounds, head) => {
      if (bubble.hidden) return;
      bubble.toggleAttribute('data-anchored', Boolean(head?.visible));
      if (!head?.visible) {
        tip.removeAttribute('d');
        return;
      }
      const rect = room.getBoundingClientRect(), field = canvas.getBoundingClientRect();
      const left = Math.max(8, field.left - rect.left);
      const top = Math.max(8, field.top - rect.top);
      const right = Math.min(rect.width - 8, field.right - rect.left, window.innerWidth - rect.left - 8);
      const bottom = Math.min(rect.height - 8, field.bottom - rect.top, window.innerHeight - rect.top - 8);
      const x = clamp(field.left - rect.left + field.width * (head.x - bounds.left) / (bounds.right - bounds.left), left, right);
      const y = clamp(field.top - rect.top + field.height * (head.y - bounds.top) / (bounds.bottom - bounds.top), top, bottom);
      const width = bubble.offsetWidth, height = bubble.offsetHeight, gap = 25;
      const freeLeft = x - left, freeRight = right - x;
      const side = freeRight >= width + gap || freeRight >= freeLeft ? 1 : -1;
      const beside = Math.max(freeLeft, freeRight) >= width + gap;
      const above = y - top >= height + gap || y - top > bottom - y;
      const bx = clamp(beside ? x + (side === 1 ? gap : -width - gap) : x - width / 2, left, right - width);
      const by = clamp(beside ? y - height / 2 : y + (above ? -height - gap : gap), top, bottom - height);
      bubble.style.transform = `translate(${bx}px,${by}px)`;
      const ax = beside ? bx + (side === 1 ? 0 : width) : clamp(x, bx + 15, bx + width - 15);
      const ay = beside ? clamp(y, by + 12, by + height - 12) : by + (above ? height : 0);
      const dx = x - ax, dy = y - ay, length = Math.hypot(dx, dy);
      if (length <= 5) {
        tip.removeAttribute('d');
        return;
      }
      const px = x - dx * 8 / length, py = y - dy * 8 / length;
      const tx = beside ? 0 : 7, ty = beside ? 7 : 0;
      tail.dataset.kind = bubble.dataset.kind;
      tip.setAttribute('d', `M${ax - tx} ${ay - ty}L${px} ${py}L${ax + tx} ${ay + ty}Z`);
    });
    return {draw, clear};
  }

  function anchor(ctx, head) {
    const canvas = ctx.canvas;
    const update = anchors.get(canvas.closest('.demo-room'));
    update?.(canvas, window.Hell3D.playfieldBounds(ctx), head);
  }

  window.HellWitchDialogue = Object.freeze({line, mount, anchor});
})();
