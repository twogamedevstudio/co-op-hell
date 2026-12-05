(() => {
  'use strict';

  const wandReticle = 'm24 6 6 6m-12 0 6-6m18 18-6-6m0 12 6-6M24 42l6-6m-12 0 6 6M6 24l6 6m0-12-6 6';
  const targetIcons = {
    sword: 'm7 11 3-3m-1-5 3-1-1 3-4 4m-1-2 3 3',
    wand: 'm4 12 5-5m-2-3 2-2 2 2-2 2z',
    bolt: 'M7 1 6 5h4l-4 7 1-5H4Z',
    shield: 'M7 2l4 2v3c0 2-2 4-4 5-2-1-4-3-4-5V4Z',
  };
  const aimStates = ['idle', 'acquired', 'ready', 'hit', 'miss'];

  const inView = point => point && Number.isFinite(point.x) && Number.isFinite(point.y)
    && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
  const percent = value => `${(value * 100).toFixed(4)}%`;

  function position(node, point) {
    node.style.left = percent(point.x);
    node.style.top = percent(point.y);
  }

  function makeReticle(layer) {
    const aim = document.createElement('span');
    aim.className = 'cart-aim-reticle';
    aim.dataset.player = '2';
    aim.dataset.state = 'idle';
    aim.innerHTML = '<svg viewBox="0 0 48 48" focusable="false">' +
      '<circle class="cart-aim-meter-track" cx="24" cy="24" r="21"/>' +
      '<circle class="cart-aim-meter" cx="24" cy="24" r="21" pathLength="1" transform="rotate(-90 24 24)"/>' +
      '<path class="cart-aim-shape" d="' + wandReticle + '"/>' +
      '<circle class="cart-aim-center" cx="24" cy="24" r="2.25"/>' +
      '<path class="cart-aim-hit" d="m19 24 3.5 3.5 7-7"/>' +
      '<path class="cart-aim-miss" d="m20 20 8 8m0-8-8 8"/>' +
      '</svg><b class="cart-aim-owner">2P · 조준</b>';
    layer.append(aim);
    return {aim, meter: aim.querySelector('.cart-aim-meter')};
  }

  function makeTarget(layer, id) {
    const marker = document.createElement('span');
    marker.className = 'cart-aim-target';
    marker.dataset.targetId = id;
    marker.innerHTML = '<b class="cart-approach-role"><svg viewBox="0 0 14 14" focusable="false"><path/></svg><span></span></b>' +
      '<small class="cart-aim-range"></small><i class="cart-approach-meter"></i>';
    layer.append(marker);
    return {marker, icon: marker.querySelector('path'), owner: marker.querySelector('span'), range: marker.querySelector('small'),
      meter: marker.querySelector('i')};
  }

  function text(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  function mount(room) {
    const stage = room.querySelector('.demo-stage') ?? room;
    const layer = document.createElement('div');
    layer.className = 'cart-aim-hud';
    layer.hidden = true;
    layer.setAttribute('aria-hidden', 'true');

    const targetLayer = document.createElement('div');
    targetLayer.className = 'cart-aim-targets';
    layer.append(targetLayer);
    const slash = document.createElement('div');
    slash.className = 'cart-aim-band';
    slash.dataset.player = '1';
    slash.innerHTML = '<b class="cart-aim-owner">1P · 공격 띠</b><i></i><kbd></kbd>';
    layer.append(slash);
    const slashStatus=slash.querySelector('kbd');
    const {aim, meter} = makeReticle(layer);

    const bridge = document.createElement('div');
    bridge.className = 'cart-aim-bridge';
    bridge.hidden = true;
    const glyph = type => '<svg viewBox="0 0 14 14" focusable="false"><path d="' + targetIcons[type] + '"/></svg>';
    bridge.innerHTML = '<span data-player="1">' + glyph('sword') + '<strong></strong><small></small>' +
      '<em><kbd>W/S</kbd> 높이 <kbd>SPACE</kbd> 공격 <kbd>Q/E</kbd> 속도</em></span>' +
      '<span data-player="2">' + glyph('wand') + '<strong></strong><small></small>' +
      '<em><kbd>방향키</kbd> 조준 <kbd>ENTER</kbd> 공격 <kbd>I/K</kbd> 선로</em></span>';
    stage.append(layer);
    room.append(bridge);

    const markers = new Map();
    const actions = [...bridge.querySelectorAll('strong')], reaches = [...bridge.querySelectorAll('small')];
    const aimShape = aim.querySelector('svg');

    function clear() {
      if (layer.hidden) return;
      layer.hidden = true;
      bridge.hidden = true;
      markers.clear();
      targetLayer.replaceChildren();
    }

    function drawTargets(targets, selected) {
      const visible = new Set();
      for (const target of targets) {
        const weak = target.weak ?? target;
        if (target.status === 'defeated' || target.status === 'hit' || !inView(weak) || !Number.isFinite(weak.radiusX)
          || !Number.isFinite(weak.radiusY) || weak.radiusX <= 0 || weak.radiusY <= 0) continue;

        const id = String(target.id);
        visible.add(id);
        if (!markers.has(id)) markers.set(id, makeTarget(targetLayer, id));
        const {marker, icon, owner, range, meter} = markers.get(id);
        const player = target.role === 0 ? '1' : '2';
        const iconType = target.type === 'bolt' ? 'bolt' : target.shielded ? 'shield' : player === '1' ? 'sword' : 'wand';
        if (icon.getAttribute('d') !== targetIcons[iconType]) icon.setAttribute('d', targetIcons[iconType]);
        marker.dataset.player = player;
        marker.dataset.status = target.status ?? '';
        marker.dataset.threat = target.type === 'bolt' ? 'bolt' : target.shielded ? 'shield' : '';
        marker.toggleAttribute('data-vulnerable', Boolean(target.armed));
        marker.toggleAttribute('data-selected', selected.has(id));
        marker.toggleAttribute('data-urgent', target.launched && target.type === 'bolt' || target.eta < .85);
        position(marker, weak);
        marker.style.width = percent(2 * weak.radiusX);
        marker.style.height = percent(2 * weak.radiusY);
        const charging = target.type === 'bolt' && !target.launched;
        text(owner, `${player}P`);
        text(range, target.pending ? '공격 중' : charging ? '마법탄 예고' : target.armed ?
          (target.shielded ? '방패 파괴' : target.type === 'bolt' ? '요격' : '공격 가능') : `접근 ${target.eta.toFixed(1)}초`);
        meter.style.transform = `scaleX(${charging ? target.chargeProgress : target.progress})`;
      }
      for (const [id, {marker}] of markers) {
        if (visible.has(id)) continue;
        marker.remove();
        markers.delete(id);
      }
    }

    function draw(state, phase) {
      const crossfire = state?.crossfire;
      if (phase !== 'play' || !crossfire?.active || state.result) {
        clear();
        return;
      }

      layer.hidden = false;
      bridge.hidden = false;

      const targets = crossfire.targets ?? [];
      const selected = new Set();
      const [blade, wand] = crossfire.aim;
      const band = blade.band;
      text(slashStatus, blade.state === 'ready' ? 'SPACE · 지금!' : blade.state === 'hit' ? '명중!' : 'SPACE');
      slash.style.left = percent(band.left);
      slash.style.top = percent(band.top);
      slash.style.width = percent(band.right - band.left);
      slash.style.height = percent(band.bottom - band.top);
      slash.dataset.state = blade.state;
      if (blade.targetId) selected.add(blade.targetId);
      const status = aimStates.includes(wand.state) ? wand.state : 'idle';
      const id = wand.targetId == null ? '' : String(wand.targetId);
      if (id) selected.add(id);
      aim.dataset.state = status;
      position(aim, wand);
      aimShape.style.scale = wand.spread;
      aim.toggleAttribute('data-flip-x', wand.x > .80);
      text(aim.querySelector('b'), status === 'ready' ? '2P · ENTER!' : status === 'hit' ? '2P · 명중!' : '2P · 조준');
      for (const [i, reticle] of crossfire.aim.entries()) {
        text(actions[i], `${i + 1}P · ${state.actionLabels[i]}`);
        text(reaches[i], `사거리 ${reticle.reach.toFixed(1)}m`);
      }
      const target = id && targets.find(candidate => String(candidate.id) === id);
      const progress = status === 'hit' ? 1 : Math.max(0, Math.min(1, target?.progress ?? 0));
      meter.setAttribute('stroke-dasharray', `${progress.toFixed(3)} 1`);
      meter.setAttribute('visibility', progress > 0 ? 'visible' : 'hidden');
      drawTargets(targets, selected);
    }

    return {draw, clear};
  }

  window.HellCartAimHUD = Object.freeze({mount});
})();
