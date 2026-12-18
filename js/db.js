/* Capa de IndexedDB: canciones (con su archivo) y ajustes */
const DB = (() => {
  let dbp;
  function open() {
    return dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open('reproductorDB', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('songs', { keyPath: 'id', autoIncrement: true });
        r.result.createObjectStore('settings', { keyPath: 'key' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
  }
  async function run(store, mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req && req.result);
      t.onerror = t.onabort = () => rej(t.error);
    });
  }
  return {
    addSong: s => run('songs', 'readwrite', st => st.add(s)),
    getSongs: () => run('songs', 'readonly', st => st.getAll()),
    deleteSong: id => run('songs', 'readwrite', st => st.delete(id)),
    setSetting: (key, value) => run('settings', 'readwrite', st => st.put({ key, value })),
    async getSetting(key) { const r = await run('settings', 'readonly', st => st.get(key)); return r && r.value; },
  };
})();
