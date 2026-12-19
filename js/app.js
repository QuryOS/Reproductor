/* Punto de entrada: conecta base de datos, reproductor e interfaz */
(async () => {
  const $ = UI.$;
  let songs = [], view = [], filter = '', theme = 'dark';

  const byName = (a, b) => a.name.localeCompare(b.name, 'es', { numeric: true });
  const hasSong = () => Player.currentId !== null;

  function refresh() {
    const q = filter.trim().toLowerCase();
    view = songs.filter(s => s.name.toLowerCase().includes(q));
    UI.renderList(view, songs.length, Player.currentId);
  }
  async function loadSongs() { songs = (await DB.getSongs()).sort(byName); refresh(); }

  /* --- Inicio --- */
  try {
    theme = (await DB.getSetting('theme')) || 'dark';
    Themes.apply(theme);
    await loadSongs();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (e) {
    $('empty').hidden = false;
    $('empty').textContent = 'No se pudo abrir el almacenamiento del navegador (IndexedDB).';
  }

  /* --- Buscador, agregar y ajustes --- */
  $('search').addEventListener('input', e => { filter = e.target.value; refresh(); });
  $('btnAdd').onclick = () => $('fileInput').click();
  $('fileInput').onchange = async e => {
    const known = new Set(songs.map(s => s.name + '|' + s.size));
    for (const f of e.target.files) {
      const name = f.name.replace(/\.[^.]+$/, '');
      if (known.has(name + '|' + f.size)) continue;
      await DB.addSong({ name, size: f.size, type: f.type, blob: f, added: Date.now() });
    }
    e.target.value = '';
    await loadSongs();
  };
  $('btnSettings').onclick = () => {
    UI.renderThemes(theme, async id => { theme = id; Themes.apply(id); await DB.setSetting('theme', id); });
    UI.show('settings');
  };
  document.addEventListener('click', e => {
    const c = e.target.dataset && e.target.dataset.close;
    if (c === 'modal') UI.minimize(hasSong());
    if (c === 'settings') UI.hide('settings');
  });

  /* --- Lista: tocar reproduce, el icono de papelera elimina --- */
  $('list').addEventListener('click', async e => {
    const li = e.target.closest('li');
    if (!li) return;
    const id = Number(li.dataset.id);
    if (e.target.closest('.del')) {
      const s = songs.find(x => x.id === id);
      if (!confirm('¿Eliminar "' + s.name + '"?')) return;
      if (Player.currentId === id) {
        Player.stop(); UI.setTitle(''); UI.setPlaying(false); UI.hide('modal'); UI.hide('bubble');
      } else Player.removeFromQueue(id);
      await DB.deleteSong(id);
      await loadSongs();
      return;
    }
    Player.play(songs.find(x => x.id === id), view);
    UI.openPlayer();
  });

  /* --- Reproductor --- */
  Player.on('change', s => { UI.setTitle(s.name); refresh(); });
  Player.on('state', UI.setPlaying);
  Player.on('time', UI.setTime);

  $('bPlay').onclick = Player.toggle;
  $('bNext').onclick = Player.next;
  $('bPrev').onclick = Player.prev;
  $('bShuffle').onclick = () => UI.setShuffle(Player.toggleShuffle());
  $('bRepeat').onclick = () => UI.setRepeat(Player.cycleRepeat());
  $('btnClose').onclick = () => UI.minimize(hasSong());

  const seek = $('seek');
  seek.addEventListener('input', () => { UI.seeking = true; Player.seek(seek.value / 1000); });
  seek.addEventListener('change', () => { UI.seeking = false; });

  UI.initBubble(UI.openPlayer);

  /* PWA: permite instalar la app y abrirla sin conexión (requiere http/https) */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
