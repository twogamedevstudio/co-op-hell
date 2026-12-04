(() => {
  'use strict';

  const reticlePaths = [
    'M16 8h-6a2 2 0 0 0-2 2v6m24-8h6a2 2 0 0 1 2 2v6m0 16v6a2 2 0 0 1-2 2h-6m-24-8v6a2 2 0 0 0 2 2h6',
    'm24 6 6 6m-12 0 6-6m18 18-6-6m0 12 6-6M24 42l6-6m-12 0 6 6M6 24l6 6m0-12-6 6',
  ];
  const targetIcons = {
    sword: 'm7 11 3-3m-1-5 3-1-1 3-4 4m-1-2 3 3',
    wand: 'm4 12 5-5m-2-3 2-2 2 2-2 2z',
    bolt: 'M7 1 6 5h4l-4 7 1-5H4Z',
    shield: 'm7 2 4 2v3c0 2-2 4-4 5-2-1-4-3-4-5V4Z',
  };
  const aimStates = ['idle', 'acquired', 'ready', 'hit', 'miss'];
  const bridgeSeconds = 1.55;

  const inView = point => point && Number.isFinite(point.x) && Number.isFinite(point.y)
    && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
  const percent = value => `${(value * 100).toFixed(4)}%`;

  function position(node, point) {
    node.style.left = percent(point.x);
    node.style.top = percent(point.y);
  }

  function makeReticle(layer, index) {
    const aim = document.createElement('span');
    aim.className = 'cart-aim-reticle';
    aim.dataset.player = String(index + 1);
    aim.dataset.state = 'idle';
    aim.innerHTML = '<svg viewBox="0 0 48 48" focusable="false">' +
      '<circle class="cart-aim-meter-track" cx="24" cy="24" r="21"/>' +
      '<circle class="cart-aim-meter" cx="24" cy="24" r="21" pathLength="1" transform="rotate(-90 24 24)"/>' +
      '<path class="cart-aim-shape" d="' + reticlePaths[index] + '"/>' +
      '<circle class="cart-aim-center" cx="24" cy="24" r="2.25"/>' +
      '<path class="cart-aim-hit" d="m19 24 3.5 3.5 7-7"/>' +
      '<path class="cart-aim-miss" d="m20 20 8 8m0-8-8 8"/>' +
      '</svg><b class="cart-aim-owner">' + (index + 1) + 'P</b>';
    layer.append(aim);
    return {aim, meter: aim.querySelector('.cart-aim-meter')};
  }

  function makeTarget(layer, id) {
    const marker = document.createElement('span');
    marker.className = 'cart-aim-target';
    marker.dataset.targetId = id;
    marker.innerHTML = '<svg viewBox="0 0 14 14" focusable="false"><path/></svg><small class="cart-aim-range"></small>';
    layer.append(marker);
    return {marker, icon: marker.querySelector('path'), range: marker.querySelector('small')};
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
    const reticles = [makeReticle(layer, 0), makeReticle(layer, 1)];

    const bridge = document.createElement('div');
    bridge.className = 'cart-aim-bridge';
    bridge.hidden = true;
    const glyph = type => '<svg viewBox="0 0 14 14" focusable="false"><path d="' + targetIcons[type] + '"/></svg>';
    bridge.innerHTML = '<span data-player="1">' + glyph('sword') + '<b>1P</b><kbd>WASD</kbd><kbd>SPACE</kbd></span>' +
      '<span data-player="2">' + glyph('wand') + '<b>2P</b><kbd>↑←↓→</kbd><kbd>ENTER</kbd></span>';
    layer.append(bridge);
    stage.append(layer);

    const markers = new Map();
    let enteredAt;

    function clear() {
      if (layer.hidden) return;
      layer.hidden = true;
      bridge.hidden = true;
      enteredAt = undefined;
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
        const {marker, icon, range} = markers.get(id);
        const player = target.role === 0 ? '1' : '2';
        const iconType = target.type === 'bolt' ? 'bolt' : target.shielded ? 'shield' : player === '1' ? 'sword' : 'wand';
        if (icon.getAttribute('d') !== targetIcons[iconType]) icon.setAttribute('d', targetIcons[iconType]);
        marker.dataset.player = player;
        marker.dataset.status = target.status ?? '';
        marker.dataset.threat = target.type === 'bolt' ? 'bolt' : target.shielded ? 'shield' : '';
        marker.toggleAttribute('data-vulnerable', Boolean(target.vulnerable));
        marker.toggleAttribute('data-selected', selected.has(id));
        position(marker, weak);
        marker.style.width = percent(2 * weak.radiusX);
        marker.style.height = percent(2 * weak.radiusY);

        const distance = selected.has(id) && Number.isFinite(target.ahead) ? Math.max(0, target.ahead).toFixed(1) : '';
        if (range.textContent !== distance) range.textContent = distance;
        range.hidden = !distance;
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

      const time = Number.isFinite(state.elapsed) ? state.elapsed : 0;
      if (layer.hidden) {
        layer.hidden = false;
        enteredAt = time;
      }
      bridge.hidden = time - enteredAt >= bridgeSeconds;

      const targets = crossfire.targets ?? [];
      const selected = new Set();
      reticles.forEach(({aim, meter}, i) => {
        const point = crossfire.aim?.[i];
        aim.hidden = !inView(point);
        if (aim.hidden) return;
        const status = aimStates.includes(point.state) ? point.state : 'idle';
        const id = point.targetId == null ? '' : String(point.targetId);
        if (id) selected.add(id);
        aim.dataset.state = status;
        aim.dataset.targetId = id;
        position(aim, point);

        const target = id && targets.find(candidate => String(candidate.id) === id);
        const progress = status === 'hit' ? 1 : Math.max(0, Math.min(1, target?.progress ?? 0));
        meter.setAttribute('stroke-dasharray', `${progress.toFixed(3)} 1`);
        meter.setAttribute('visibility', progress > 0 ? 'visible' : 'hidden');
      });
      drawTargets(targets, selected);
    }

    return {draw, clear};
  }

  window.HellCartAimHUD = Object.freeze({mount});
})();
