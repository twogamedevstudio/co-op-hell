(() => {
  'use strict';
  const sources = /* EMBEDDED_PAINTINGS */ {};
  const images = new Map();
  const inflight = new Map();
  function get(id) {
    if (!Object.hasOwn(sources, id)) throw new Error('그림 리소스를 찾을 수 없습니다: '+id);
    if (!images.has(id)) {
      const img = new Image();
      img.alt = '';
      const source = sources[id];
      img.src = typeof source === 'string' ? source :
        window.HellDisplay.highDetail && window.Hell3D.accelerated() ? source.full : source.compact;
      images.set(id,img);
    }
    return images.get(id);
  }
  function preload(ids=Object.keys(sources)) {
    return Promise.all(ids.map(id=>{
      if (!inflight.has(id)) {
        const img=get(id);
        const ready=img.decode ? img.decode() : new Promise((resolve,reject)=>{
          if(img.complete && img.naturalWidth) resolve(); else {img.onload=resolve;img.onerror=reject;}
        });
        inflight.set(id,ready.catch(e=>{inflight.delete(id);throw e}));
      }
      return inflight.get(id);
    }));
  }
  async function preloadCore(timeoutMs=800) {
    const ids=['reactions','swordsman-web','mage-web','witch-web'].filter(id=>Object.hasOwn(sources,id));
    let timer;
    try {
      await Promise.race([
        Promise.allSettled(ids.map(id=>preload([id]))),
        new Promise(resolve=>{timer=setTimeout(resolve,timeoutMs);})
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
  function draw(ctx,id,x,y,w,h,{rotation=0,flip=false,alpha=1}={}) {
    const img=get(id);
    if(!img.complete || !img.naturalWidth)return;
    const k=Math.min(w/img.naturalWidth,h/img.naturalHeight);
    const width=img.naturalWidth*k,height=img.naturalHeight*k;
    ctx.save();ctx.translate(x,y);if(rotation)ctx.rotate(rotation);
    if(flip)ctx.scale(-1,1);ctx.globalAlpha*=alpha;
    ctx.drawImage(img,-width/2,-height/2,width,height);ctx.restore();
  }
  function cover(ctx,id,x,y,w,h) {
    const img=get(id);
    if(!img.complete||!img.naturalWidth)return;
    const k=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const sw=w/k, sh=h/k;
    ctx.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)/2,sw,sh,x,y,w,h);
  }
  window.HellArt=Object.freeze({get,url:id=>get(id).src,draw,cover,preload,preloadCore,ids:Object.freeze(Object.keys(sources))});
})();
