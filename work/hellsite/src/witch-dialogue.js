(() => {
  'use strict';

  const lines = {
    fail: ['정말 협동심이 없는 녀석들이군...', '둘 중 하나는 벌을 받아야겠지?', '리버스 인외'],
    turn: ['흐음...너무 쉬운가?', '다른 게임으로!'],
    curse: ['생각보다 잘하는군... 그렇다면...', '리버스 인외!'],
  };

  function line(cue) {
    if (!cue || !Number.isInteger(cue.step) || !Object.hasOwn(lines, cue.kind)) return '';
    return lines[cue.kind][cue.step] ?? '';
  }

  function mount(room) {
    const bubble = document.createElement('aside');
    bubble.className = 'witch-dialogue';
    bubble.hidden = true;
    bubble.setAttribute('aria-hidden', 'true');

    const portrait = document.createElement('span');
    portrait.className = 'witch-dialogue-portrait';
    const image = document.createElement('img');
    image.alt = '';
    image.draggable = false;
    image.src = window.HellArt.url('intro-witch-taunt');
    portrait.append(image);

    const speech = document.createElement('div');
    const name = document.createElement('b');
    name.className = 'witch-dialogue-name';
    name.textContent = '마녀';
    const quote = document.createElement('p');
    speech.append(name, quote);
    bubble.append(portrait, speech);

    const status = document.createElement('span');
    status.className = 'witch-dialogue-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('aria-atomic', 'true');
    room.append(bubble, status);

    let shown;
    const spoken = new Set();

    function clear() {
      if (bubble.hidden) return;
      shown = undefined;
      bubble.hidden = true;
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
      if (!spoken.has(key)) {
        spoken.add(key);
        status.textContent = '마녀. ' + words;
      }
    }

    return {draw, clear};
  }

  window.HellWitchDialogue = Object.freeze({line, mount});
})();
