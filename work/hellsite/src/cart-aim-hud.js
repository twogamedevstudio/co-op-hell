(() => {
  'use strict';

  const wandReticle = 'm24 6 6 6m-12 0 6-6m18 18-6-6m0 12 6-6M24 42l6-6m-12 0 6 6M6 24l6 6m0-12-6 6';
  const reticleShapes = {
    wand: wandReticle,
    torch: 'M12 31c-6-8 5-10 5-19m3 23c-3-7 8-10 6-23 7 5 12 13 8 20',
    bucket: 'M8 23q8-13 16 0 8-13 16 0M10 29q7-6 14 0 7-6 14 0m-20 6 1 3m10-3-1 3',
    lantern: 'M7 14V8h6m22 0h6v6M7 34v6h6m22 0h6v-6M11 24q13-16 26 0-13 16-26 0Z',
    crystal: 'M24 7 38 16v16L24 41 10 32V16ZM24 7l6 17-6 17-6-17Zm-14 9 8 8-8 8m28-16-8 8 8 8',
    key: 'M24 6v11m0 14v11M6 24h11m14 0h11m-13 4 2 7H17l2-7a7 7 0 1 1 10 0Z',
  };
  const {shapes}=window.HellCartHUD;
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
    marker.innerHTML = '<b class="cart-approach-role"><svg viewBox="0 0 24 24" focusable="false"></svg><span></span></b>' +
      '<small class="cart-aim-range"></small><i class="cart-approach-meter"></i>';
    layer.append(marker);
    return {marker, icon: marker.querySelector('svg'), owner: marker.querySelector('span'), range: marker.querySelector('small'),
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
    const slashOwner=slash.querySelector('b');
    const {aim, meter} = makeReticle(layer);
    const aimOwner=aim.querySelector('b');

    const bridge = document.createElement('div');
    bridge.className = 'cart-aim-bridge';
    bridge.hidden = true;
    const glyph = '<svg viewBox="0 0 24 24" focusable="false"></svg>';
    bridge.innerHTML = '<span data-player="1">' + glyph + '<strong></strong><small></small>' +
      '<em><kbd>W/S</kbd> <b></b> <kbd>A/D</kbd> 선로 <kbd>SPACE</kbd> <b></b></em></span>' +
      '<span data-player="2">' + glyph + '<strong></strong><small></small>' +
      '<em><i><kbd>방향키</kbd> 조준 </i><kbd>ENTER</kbd> 발사</em></span>';
    stage.append(layer);
    room.append(bridge);

    const markers = new Map();
    const actions = [...bridge.querySelectorAll('strong')], reaches = [...bridge.querySelectorAll('small')];
    const [verticalHelp,spaceHelp]=bridge.querySelectorAll('em b'), aimHelp=bridge.querySelector('em i');
    const icons = [...bridge.querySelectorAll('svg')], aimShape = aim.querySelector('svg');
    const aimPath=aim.querySelector('.cart-aim-shape');
    function glyphFor(node,form){
      if(node.dataset.form===form)return;
      node.innerHTML=shapes[form];
      node.dataset.form=form;
    }

    function clearAim() {
      if (layer.hidden) return;
      layer.hidden = true;
      markers.clear();
      targetLayer.replaceChildren();
    }

    function clear() {
      bridge.hidden = true;
      clearAim();
    }

    function drawTargets(targets, selected, forms, lane) {
      const visible = new Set();
      for (const target of targets) {
        const weak = target.weak ?? target;
        if (target.type==='rock'&&target.role==null || ['defeated','hit','passing'].includes(target.status) || !inView(weak) || !Number.isFinite(weak.radiusX)
          || !Number.isFinite(weak.radiusY) || weak.radiusX <= 0 || weak.radiusY <= 0) continue;

        const id = String(target.id);
        visible.add(id);
        if (!markers.has(id)) markers.set(id, makeTarget(targetLayer, id));
        const {marker, icon, owner, range, meter} = markers.get(id);
        const player = target.role === 0 ? '1' : '2';
        const iconType = target.type === 'bolt' ? 'bolt' : target.shielded ? 'shield' : forms[target.role];
        glyphFor(icon,iconType);
        marker.dataset.player = player;
        marker.dataset.status = target.status ?? '';
        marker.dataset.threat = target.type === 'bolt' ? 'bolt' : target.shielded ? 'shield' : '';
        marker.toggleAttribute('data-vulnerable', Boolean(target.armed));
        marker.toggleAttribute('data-selected', selected.has(id));
        marker.toggleAttribute('data-urgent', window.HellCartCrossfire.urgent(target)&&(target.lane===null||target.lane===lane));
        position(marker, weak);
        marker.style.width = percent(2 * weak.radiusX);
        marker.style.height = percent(2 * weak.radiusY);
        const charging = target.type === 'bolt' && !target.launched;
        text(owner, target.lane===null?`${player}P`:`${player}P · 선로 ${target.lane+1}`);
        text(range, target.pending ? '공격 중' : charging ? '마법탄 예고' : target.exposed?'조명 · 1P 치명타':target.doused?'젖음 · 1P 연계':
          target.burning?'화상 · 1P 연계':target.armed ?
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
      if (phase !== 'play' || !state || state.result || state.phase === 'boarding') {
        clear();
        return;
      }

      bridge.hidden = false;
      const cockpit=Boolean(crossfire?.active),forms=state.formIds;
      text(verticalHelp,cockpit?'높이':'속도');
      text(spaceHelp,cockpit?'공격':'공격·도약');
      aimHelp.hidden=!cockpit;
      for (const [i, reach] of (cockpit?crossfire.aim.map(reticle=>reticle.reach):[state.meleeRange,state.wandRange]).entries()) {
        glyphFor(icons[i],forms[i]);
        text(actions[i], `${i + 1}P · ${state.actionLabels[i]}`);
        text(reaches[i], `${reach.toFixed(1)} m`);
      }
      if (!cockpit) {
        clearAim();
        return;
      }

      layer.hidden = false;

      const targets = crossfire.targets ?? [];
      const selected = new Set();
      const [blade, wand] = crossfire.aim;
      const band = blade.band;
      text(slashOwner,`1P · ${state.actionLabels[0]}`);
      text(slashStatus, blade.state === 'ready' ? 'SPACE · 지금!' : blade.state === 'hit' ? '명중!' : 'SPACE');
      slash.style.left = percent(band.left);
      slash.style.top = percent(band.top);
      slash.style.width = percent(band.right - band.left);
      slash.style.height = percent(band.bottom - band.top);
      slash.dataset.state = blade.state;
      slash.style.setProperty('--hit-glow',blade.state==='hit' ? Math.min(1, blade.feedback*4) : 0);
      if (blade.targetId) selected.add(blade.targetId);
      const status = aimStates.includes(wand.state) ? wand.state : 'idle';
      const id = wand.targetId == null ? '' : String(wand.targetId);
      if (id) selected.add(id);
      aim.dataset.state = status;
      aim.style.setProperty('--hit-glow',status==='hit' ? Math.min(1, wand.feedback*4) : 0);
      position(aim, wand);
      aimShape.style.scale = wand.spread;
      aimPath.setAttribute('d',reticleShapes[forms[1]]??wandReticle);
      aim.toggleAttribute('data-flip-x', wand.x > .80);
      text(aimOwner, status === 'ready' ? '2P · ENTER!' : status === 'hit' ? '2P · 명중!' : '2P · 조준');
      const target = id && targets.find(candidate => String(candidate.id) === id);
      const progress = status === 'hit' ? 1 : Math.max(0, Math.min(1, target?.progress ?? 0));
      meter.setAttribute('stroke-dasharray', `${progress.toFixed(3)} 1`);
      meter.setAttribute('visibility', progress > 0 ? 'visible' : 'hidden');
      drawTargets(targets, selected, forms, Math.round(state.lane));
    }

    return {draw, clear};
  }

  window.HellCartAimHUD = Object.freeze({mount});
})();
