// IndexedDB wrapper for herb catalog
const DB_NAME = 'herb-catalog';
const DB_VER  = 1;
const STORE   = 'herbs';

let _db = null;

function openDB() {
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      const store = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      store.createIndex('name', 'name', { unique: false });
    };
    req.onsuccess = (e) => { _db = e.target.result; resolve(_db); };
    req.onerror   = (e) => reject(e.target.error);
  });
}

function tx(mode) {
  return openDB().then((db) => db.transaction(STORE, mode).objectStore(STORE));
}

const HerbDB = {
  getAll() {
    return tx('readonly').then((store) =>
      new Promise((res, rej) => {
        const req = store.getAll();
        req.onsuccess = () => res(req.result);
        req.onerror   = (e) => rej(e.target.error);
      })
    );
  },

  get(id) {
    return tx('readonly').then((store) =>
      new Promise((res, rej) => {
        const req = store.get(Number(id));
        req.onsuccess = () => res(req.result);
        req.onerror   = (e) => rej(e.target.error);
      })
    );
  },

  save(herb) {
    return tx('readwrite').then((store) =>
      new Promise((res, rej) => {
        const req = herb.id ? store.put(herb) : store.add(herb);
        req.onsuccess = () => res({ ...herb, id: req.result });
        req.onerror   = (e) => rej(e.target.error);
      })
    );
  },

  delete(id) {
    return tx('readwrite').then((store) =>
      new Promise((res, rej) => {
        const req = store.delete(Number(id));
        req.onsuccess = () => res();
        req.onerror   = (e) => rej(e.target.error);
      })
    );
  },
};
