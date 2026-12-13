/* The HTML build embeds MP3 loops with encoder delay and padding metadata. */
(() => {
  'use strict';
  const tracks = {
    castle: { uri: 'MUSIC_THEME_URI', title: 'Castle Stage', author: 'MintoDog', source: 'https://opengameart.org/content/castle-stage' },
    battle: { uri: 'MUSIC_BATTLE_URI', title: '8bit Action Boss Battle', author: 'MintoDog', source: 'https://opengameart.org/content/8bit-action-boss-battle' }
  };
  const scenes = {
    title: { track: 'castle', volume: .19 },
    intro: { track: 'castle', volume: .105 },
    run: { track: 'castle', volume: .165 },
    boss: { track: 'battle', volume: .215 }
  };
  const positions = { castle: 0, battle: 0 };
  const buffers = new Map();
  const media = new Map();
  let mode = 'title', muted = false, paused = false, unlocked = false;
  let context = null, useMedia = false, active = null, pending = '', generation = 0;
  const volume = () => scenes[mode].volume*(window.HellSoundMix?.music??1)*(window.HellSoundMix?.reading ? .58 : 1);
  const audible = () => unlocked && !muted && !paused && !document.hidden && volume()>0;
  function fade(gain, value, seconds) {
    const now = context.currentTime;
    if (typeof gain.cancelAndHoldAtTime === 'function') gain.cancelAndHoldAtTime(now);
    else { gain.cancelScheduledValues(now); gain.setValueAtTime(gain.value, now); }
    gain.linearRampToValueAtTime(value, now + seconds);
  }
  function stopCurrent() {
    if (!active) return;
    const old = active;
    active = null;
    if (old.audio) { old.audio.pause(); return; }
    const now = context.currentTime;
    positions[old.id] = (old.offset + now - old.started) % old.source.buffer.duration;
    fade(old.gain.gain, 0, .07);
    old.source.stop(now + .075);
  }
  function loadBuffer(id) {
    if (!buffers.has(id)) {
      const promise = Promise.resolve().then(() => {
        const uri = tracks[id].uri;
        const raw = atob(uri.slice(uri.indexOf(',') + 1));
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
        return context.decodeAudioData(bytes.buffer);
      });
      buffers.set(id, promise);
    }
    return buffers.get(id);
  }
  function update() {
    const target = scenes[mode];
    if (!audible()) {
      generation++; pending = ''; stopCurrent();
      return;
    }
    if (active?.id === target.track) {
      if (pending && pending !== target.track) { generation++; pending = ''; }
      if (active.audio) {
        active.audio.volume = volume();
        if (active.audio.paused) active.audio.play().catch(() => {});
      } else fade(active.gain.gain, volume(), .16);
      return;
    }
    if (pending === target.track) return;
    if (useMedia) {
      stopCurrent();
      let audio = media.get(target.track);
      if (!audio) {
        audio = new Audio(tracks[target.track].uri);
        audio.preload = 'auto'; audio.loop = true;
        media.set(target.track, audio);
      }
      active = { id: target.track, audio }; audio.volume = volume();
      audio.play().catch(() => {});
      return;
    }
    if (!context || context.state !== 'running') return;
    const ticket = ++generation, id = target.track;
    pending = id;
    loadBuffer(id).then(buffer => {
      if (generation !== ticket || !audible() || scenes[mode].track !== id) return;
      pending = ''; stopCurrent();
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer;
      source.loop = true; source.loopStart = 0; source.loopEnd = buffer.duration;
      gain.gain.setValueAtTime(0, context.currentTime);
      source.connect(gain); gain.connect(context.destination);
      const offset = positions[id] % buffer.duration;
      active = { id, source, gain, started: context.currentTime, offset };
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start(context.currentTime, offset);
      fade(gain.gain, volume(), .12);
    }).catch(() => {
      if (generation !== ticket) return;
      pending = ''; useMedia = true; update();
    });
  }
  function gesture() {
    unlocked = true;
    if (!context && !useMedia) {
      try {
        const Engine = window.AudioContext || window.webkitAudioContext;
        if (Engine) context = new Engine();
        else useMedia = true;
      } catch { useMedia = true; }
    }
    if (context && !useMedia && context.state !== 'running') {
      context.resume().then(update).catch(() => {});
    } else if (!active || active.audio?.paused) update();
  }
  for (const event of ['pointerdown','keydown']) window.addEventListener(event, gesture, { capture: true, passive: true });
  window.addEventListener('pointerup',event=>{if(event.pointerType==='touch')gesture();},{capture:true,passive:true});
  document.addEventListener('visibilitychange', update);
  window.HellMusic = {
    refresh:update,
    play(next) { if (scenes[next] && mode !== next) { mode = next; update(); } },
    mute(value) { if (muted !== Boolean(value)) { muted = Boolean(value); update(); } },
    pause(value) { if (paused !== Boolean(value)) { paused = Boolean(value); update(); } },
    credits: Object.values(tracks).map(({title,author,source}) => ({title,author,source,license:'CC0 1.0'}))
  };
})();
