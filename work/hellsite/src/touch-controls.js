(() => {
  'use strict';

  const glyphs = {
    WASD:'✥', '방향키':'✥', '↑ ← ↓ →':'✥', W:'✥↑', A:'✥←', S:'✥↓', D:'✥→',
    '↑':'✥↑', '←':'✥←', '↓':'✥↓', '→':'✥→', 'A/D':'✥←/→', '←/→':'✥←/→',
    SPACE:'①', ENTER:'②'
  };
  const glyph = text => text.replace(/↑ ← ↓ →|←\/→|방향키|\b(?:A\/D|WASD|SPACE|ENTER|[WASD])\b|[↑←↓→]/g, key => glyphs[key]);
  let mobile = false;
  const gamepads=[false,false];
  let networkSeat=-1;
  const padFor=i=>networkSeat<0?gamepads[i]:networkSeat===i&&gamepads.some(Boolean);
  const stick={WASD:'Ⓛ',W:'↑',A:'←',S:'↓',D:'→','A/D':'←/→','방향키':'Ⓛ','↑ ← ↓ →':'Ⓛ',
    SPACE:'Ⓐ',ENTER:'Ⓐ','←/→':'←/→',Q:'Ⓧ','⇧ 우측':'Ⓧ'};
  function cue(text){
    if(!gamepads[0]&&!gamepads[1])return mobile?glyph(text):text;
    return text.replace(/↑ ← ↓ →|←\/→|방향키|⇧ 우측|\b(?:A\/D|WASD|SPACE|ENTER|[WASDQ])\b|[↑←↓→]/g,key=>{
      const seat=/^(ENTER|방향키|⇧ 우측|[←↑↓→])/.test(key)?1:0;
      return padFor(seat)?(stick[key]??key):mobile?(glyphs[key]??key):key;
    });
  }
  function refresh(){
    for(const i of [0,1])document.documentElement.classList.toggle('controller-'+(i+1),padFor(i));
    document.querySelectorAll('[data-input-cue]').forEach(el=>{el.textContent=cue(el.dataset.inputCue);});
  }
  function setPad(i,on){
    if(gamepads[i]===on)return;
    gamepads[i]=on;
    refresh();
  }

  const connect = (setInput, pause) => {
    const root = document.documentElement;
    const device = window.matchMedia('(pointer: coarse) and (hover: none)');
    const portrait = window.matchMedia('(orientation: portrait)');
    const pads = [];
    const menuTaps = new Map(), forwarded = new WeakMap();

    function bind(id, codes, stick) {
      const pad = document.getElementById(id);
      let pointer = null, held = [];
      function update(next, cancelled = false) {
        for (const code of held) if (!next.includes(code)) setInput(code, false, cancelled);
        for (const code of next) if (!held.includes(code)) setInput(code, true);
        held = next;
      }
      function move(event) {
        const {left, top, width, height} = pad.getBoundingClientRect();
        const x = event.clientX - left - width / 2, y = event.clientY - top - height / 2;
        const distance = Math.hypot(x, y), travel = width * .29;
        const next = [];
        if (distance >= travel * .36) {
          const ax = Math.abs(x), ay = Math.abs(y), diagonal = Math.SQRT2 - 1;
          if (ax > ay * diagonal) next.push(codes[x < 0 ? 0 : 1]);
          if (ay > ax * diagonal) next.push(codes[y < 0 ? 2 : 3]);
        }
        const scale = distance > travel ? travel / distance : 1;
        pad.style.setProperty('--stick-x', `${x * scale}px`);
        pad.style.setProperty('--stick-y', `${y * scale}px`);
        update(next);
      }
      function reset(cancelled = true) {
        if (pointer === null) return;
        const released = pointer;
        pointer = null;
        update([], cancelled);
        delete pad.dataset.held;
        if (stick) {
          pad.style.removeProperty('--stick-x');
          pad.style.removeProperty('--stick-y');
        }
        if (pad.hasPointerCapture(released)) pad.releasePointerCapture(released);
      }
      pad.addEventListener('pointerdown', event => {
        if (!mobile || event.pointerType !== 'touch') return;
        event.preventDefault();
        if (pointer !== null) return;
        pointer = event.pointerId;
        pad.setPointerCapture(pointer);
        pad.dataset.held = '';
        if (stick) move(event);
        else update(codes);
      });
      if (stick) pad.addEventListener('pointermove', event => {
        if (event.pointerId === pointer) move(event);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        pad.addEventListener(type, event => {
          if (event.pointerId === pointer) reset(type !== 'pointerup');
        });
      }
      pads.push(reset);
    }

    bind('touchStick1', ['KeyA', 'KeyD', 'KeyW', 'KeyS'], true);
    bind('touchAction1', ['Space'], false);
    bind('touchStick2', ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], true);
    bind('touchAction2', ['Enter'], false);
    bind('touchFreeze1', ['KeyQ'], false);
    bind('touchFreeze2', ['Slash'], false);

    const clear = () => {
      pads.forEach(reset => reset());
      menuTaps.clear();
    };
    // Some desktop browsers report a coarse primary pointer when no mouse
    // is detected. Only show touch prompts if touch is really available.
    let touched = false;
    function sync() {
      const capable = touched || window.navigator?.maxTouchPoints > 0 || 'ontouchstart' in window;
      const next = capable && device.matches;
      const changed = mobile !== next;
      mobile = next;
      root.classList.toggle('touch-game', mobile);
      if(changed)refresh();
    }
    function rotate() {
      clear();
      sync();
      if (mobile && portrait.matches) pause();
    }
    // A private browser may hide the touch-point count. Real contact can
    // confirm it. Physical keys never release somebody else's held finger.
    document.addEventListener('pointerdown', event => {
      if (event.isTrusted && event.pointerType === 'touch' && !touched) {
        touched = true;
        sync();
      }
    }, true);
    const menuButton = node => node.closest('#optionsBtn, #qaBtn, #popup button, .part-choice');
    document.addEventListener('pointerdown', event => {
      if (!mobile || event.pointerType !== 'touch') return;
      const button = menuButton(event.target);
      if (!button || button.disabled) return;
      forwarded.delete(button);
      if (!event.isPrimary) menuTaps.set(event.pointerId, button);
    });
    document.addEventListener('pointerup', event => {
      const button = menuTaps.get(event.pointerId);
      if (!button) return;
      menuTaps.delete(event.pointerId);
      if (button.disabled || !button.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
      // Browsers can omit the native click for a non-primary touch.
      forwarded.set(button, event.pointerId);
      button.click();
    });
    document.addEventListener('pointercancel', event => menuTaps.delete(event.pointerId));
    document.addEventListener('click', event => {
      if (event.pointerType !== 'touch') return;
      const button = menuButton(event.target);
      if (!button || forwarded.get(button) !== event.pointerId) return;
      forwarded.delete(button);
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    window.addEventListener('pagehide', clear);
    document.addEventListener('freeze', clear);
    document.addEventListener('contextmenu', event => {
      if (mobile) event.preventDefault();
    });
    portrait.addEventListener('change', rotate);
    device.addEventListener('change', rotate);
    window.screen.orientation?.addEventListener('change', rotate);
    window.addEventListener('orientationchange', rotate);
    sync();
    return {clear};
  };

  window.HellTouchControls = {connect, cue, glyph, setPad, usesStick:i=>mobile||padFor(i),
    onlineSeat(i){networkSeat=i;refresh();}
  };
})();
