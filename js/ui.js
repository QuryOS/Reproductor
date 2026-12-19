/* Interfaz: lista, ventana emergente, burbuja y ajustes */
const UI = (() => {
  const $ = id => document.getElementById(id);
  const fmt = t => {
    if (!isFinite(t)) return '0:00';
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + String(s).padStart(2, '0');
  };

  function renderList(view, total, currentId) {
    const list = $('list');
    list.innerHTML = '';
    const empty = $('empty');
    empty.hidden = view.length > 0;
    empty.textContent = total ? 'Sin resultados.' : 'No hay música todavía. Usa el botón de agregar para subir canciones.';
    const frag = document.createDocumentFragment();
    for (const s of view) {
      const li = document.createElement('li');
      li.dataset.id = s.id;
      if (s.id === currentId) li.className = 'current';
      li.innerHTML = '<div class="disc mini"></div><span class="name"></span>' +
                     '<button class="del icon" aria-label="Eliminar"><svg class="ico"><use href="#i-trash"/></svg></button>';
      li.querySelector('.name').textContent = s.name;
      frag.append(li);
    }
    list.append(frag);
  }

  const show = id => { $(id).hidden = false; };
  const hide = id => { $(id).hidden = true; };

  function openPlayer() { hide('bubble'); show('modal'); }
  function minimize(hasSong) { hide('modal'); if (hasSong) show('bubble'); }

  function setPlaying(p) {
    document.body.classList.toggle('playing', p);
    $('bPlay').querySelector('use').setAttribute('href', p ? '#i-pause' : '#i-play');
    $('bPlay').setAttribute('aria-label', p ? 'Pausar' : 'Reproducir');
  }
  function setTitle(t) { $('title').textContent = t || '—'; document.title = t ? t + ' · Reproductor' : 'Reproductor'; }
  function setTime(cur, dur) {
    $('tCur').textContent = fmt(cur);
    $('tDur').textContent = fmt(dur);
    if (!UI.seeking) $('seek').value = dur ? (cur / dur) * 1000 : 0;
  }
  function setShuffle(on) { $('bShuffle').classList.toggle('active', on); }
  function setRepeat(mode) {
    const b = $('bRepeat');
    b.classList.toggle('active', mode > 0);
    b.querySelector('use').setAttribute('href', mode === 2 ? '#i-repeat-one' : '#i-repeat');
  }

  function renderThemes(current, onPick) {
    const box = $('themes');
    box.innerHTML = '';
    for (const [id, name, color] of Themes.list) {
      const b = document.createElement('button');
      b.className = 'theme' + (id === current ? ' on' : '');
      b.innerHTML = '<i></i><span></span>';
      b.querySelector('i').style.background = color;
      b.querySelector('span').textContent = name;
      b.onclick = () => { onPick(id); renderThemes(id, onPick); };
      box.append(b);
    }
  }

  /* Burbuja arrastrable; un toque sin arrastrar reabre el reproductor */
  function initBubble(onTap) {
    const b = $('bubble');
    let d = null;
    b.addEventListener('pointerdown', e => {
      const r = b.getBoundingClientRect();
      d = { dx: e.clientX - r.left, dy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false };
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', e => {
      if (!d) return;
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) d.moved = true;
      if (!d.moved) return;
      b.style.left = Math.max(0, Math.min(innerWidth - b.offsetWidth, e.clientX - d.dx)) + 'px';
      b.style.top = Math.max(0, Math.min(innerHeight - b.offsetHeight, e.clientY - d.dy)) + 'px';
      b.style.right = b.style.bottom = 'auto';
    });
    b.addEventListener('pointerup', () => { if (d && !d.moved) onTap(); d = null; });
    b.addEventListener('pointercancel', () => { d = null; });
  }

  return { $, renderList, show, hide, openPlayer, minimize, setPlaying, setTitle, setTime,
           setShuffle, setRepeat, renderThemes, initBubble, seeking: false };
})();
