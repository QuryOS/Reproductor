/* Motor de reproducción: cola, aleatorio, repetir y Media Session */
const Player = (() => {
  const audio = new Audio();
  audio.preload = 'auto';
  let queue = [], idx = -1, url = null, history = [];
  let shuffle = false, repeat = 0; // repeat: 0 = no, 1 = todas, 2 = una
  const on = {};
  const emit = (k, ...a) => on[k] && on[k](...a);

  function load(i) {
    idx = i;
    const s = queue[i];
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(s.blob);
    audio.src = url;
    audio.play().catch(() => {});
    emit('change', s);
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: s.name, artist: 'Mi música' });
    }
  }

  function next(auto) {
    if (!queue.length) return;
    if (auto && repeat === 2) { audio.currentTime = 0; audio.play(); return; }
    let n;
    if (shuffle && queue.length > 1) {
      do { n = Math.floor(Math.random() * queue.length); } while (n === idx);
    } else {
      n = idx + 1;
      if (n >= queue.length) {
        if (auto && repeat === 0) { audio.pause(); audio.currentTime = 0; return; }
        n = 0;
      }
    }
    history.push(idx);
    load(n);
  }

  function prev() {
    if (!queue.length) return;
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    load(history.length ? history.pop() : (idx > 0 ? idx - 1 : queue.length - 1));
  }

  audio.addEventListener('play', () => emit('state', true));
  audio.addEventListener('pause', () => emit('state', false));
  audio.addEventListener('ended', () => next(true));
  audio.addEventListener('timeupdate', () => {
    emit('time', audio.currentTime, audio.duration || 0);
    if ('mediaSession' in navigator && audio.duration) {
      try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: audio.currentTime, playbackRate: 1 }); } catch (e) {}
    }
  });

  if ('mediaSession' in navigator) {
    const h = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch (e) {} };
    h('play', () => audio.play());
    h('pause', () => audio.pause());
    h('previoustrack', prev);
    h('nexttrack', () => next(false));
    h('seekto', d => { audio.currentTime = d.seekTime; });
  }

  return {
    on(k, f) { on[k] = f; },
    play(song, list) { queue = list.slice(); history = []; load(queue.findIndex(s => s.id === song.id)); },
    toggle() { if (audio.src) (audio.paused ? audio.play() : audio.pause()); },
    next: () => next(false),
    prev,
    seek(f) { if (audio.duration) audio.currentTime = f * audio.duration; },
    toggleShuffle() { shuffle = !shuffle; return shuffle; },
    cycleRepeat() { repeat = (repeat + 1) % 3; return repeat; },
    stop() {
      audio.pause(); audio.removeAttribute('src'); audio.load();
      if (url) URL.revokeObjectURL(url);
      url = null; queue = []; idx = -1; history = [];
    },
    get currentId() { return idx >= 0 && queue[idx] ? queue[idx].id : null; },
    removeFromQueue(id) { const cur = this.currentId; queue = queue.filter(s => s.id !== id); idx = queue.findIndex(s => s.id === cur); },
  };
})();
