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
  const percent = value => `${(value * 100).toFixed(4)}%`;

  function mount(room) {
    const stage = room.querySelector('.demo-stage') ?? room;
    const layer = document.createElement('div');
    layer.className = 'cart-aim-hud';
    layer.hidden = true;
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = '<div class="cart-aim-slash"><svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">' +
      '<path d="M13 21A49 49 0 0 0 13 79M87 21A49 49 0 0 1 87 79"/>' +
      '<path class="cart-aim-slash-center" d="m47 53 6-6"/></svg></div><span class="cart-aim-reticle">' +
      '<svg viewBox="0 0 48 48" focusable="false">' +
      '<path class="cart-aim-shape" d="' + wandReticle + '"/>' +
      '<circle class="cart-aim-center" cx="24" cy="24" r="2.25"/>' +
      '<path class="cart-aim-hit" d="m19 24 3.5 3.5 7-7"/>' +
      '<path class="cart-aim-miss" d="m20 20 8 8m0-8-8 8"/>' +
      '</svg></span>';
    stage.append(layer);
    const slash=layer.querySelector('.cart-aim-slash'), aim=layer.querySelector('.cart-aim-reticle');
    const aimPath=aim.querySelector('.cart-aim-shape');
    let form;

    function clear() {
      layer.hidden = true;
    }

    function draw(state, phase) {
      const crossfire = state?.crossfire;
      if (phase !== 'play' || !crossfire?.active || state.result || state.firstPerson < .66) {
        clear();
        return;
      }
      layer.hidden = false;
      const [blade, wand] = crossfire.aim;
      slash.style.left = percent(blade.x);
      slash.style.top = percent(blade.y);
      slash.style.width = percent(blade.radiusX * 2);
      slash.style.aspectRatio = blade.aspect;
      slash.dataset.state = blade.state;
      aim.dataset.state = wand.state;
      aim.style.left = percent(wand.x);
      aim.style.top = percent(wand.y);
      aimPath.style.scale = wand.spread;
      if(form!==state.formIds[1]){
        form=state.formIds[1];
        aimPath.setAttribute('d',reticleShapes[form]??wandReticle);
      }
    }

    return {draw, clear};
  }

  window.HellCartAimHUD = Object.freeze({mount});
})();
