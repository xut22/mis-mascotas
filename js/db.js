// Capa mínima sobre IndexedDB. La app siempre lee y escribe aquí.
// Comparte origen con Mi Salud ("misalud"): no usar ese nombre.
const DB_NAME = 'mismascotas';
const DB_VERSION = 1; // súbelo al cambiar STORES y conserva los datos existentes
export const STORES = ['pets', 'records', 'vets', 'settings'];

let dbPromise;
function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        // outbox = cambios locales que aún no se suben: { id: "tabla|id", store, rid, deleted, at, rev }
        for (const s of [...STORES, 'outbox']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      };
      req.onsuccess = () => {
        req.result.onversionchange = () => req.result.close(); // no bloquear futuras actualizaciones
        resolve(req.result);
      };
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

const wait = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
/** Ejecuta fn dentro de una sola transacción (todo o nada). */
async function tx(stores, mode, fn) {
  const t = (await open()).transaction(stores, mode);
  const done = new Promise((resolve, reject) => { t.oncomplete = resolve; t.onerror = t.onabort = () => reject(t.error); });
  done.catch(() => {});
  let out;
  try { out = await fn((s) => t.objectStore(s)); } catch (err) { try { t.abort(); } catch { /* ya terminó */ } throw err; }
  await done;
  return out;
}

const synced = (store) => store !== 'settings'; // los ajustes son de cada dispositivo
const entry = (store, rid, deleted, at = Date.now()) => ({ id: `${store}|${rid}`, store, rid, deleted, at, rev: Math.random() });
let onChange = () => {};
export const setOnChange = (fn) => { onChange = fn; };

export const db = {
  rev: 0, // aumenta con cada cambio local
  all: (s) => tx([s], 'readonly', (o) => wait(o(s).getAll())),
  get: (s, id) => tx([s], 'readonly', (o) => wait(o(s).get(id))),
  put: (s, v) => db.write([[s, v]]),
  /** Guarda y borra varias cosas a la vez: puts = [[tabla, registro]], dels = [[tabla, id]]. */
  async write(puts, dels = []) {
    await tx([...STORES, 'outbox'], 'readwrite', (o) => {
      for (const [s, v] of puts) { o(s).put(v); if (synced(s)) o('outbox').put(entry(s, v.id, false)); }
      for (const [s, id] of dels) { o(s).delete(id); if (synced(s)) o('outbox').put(entry(s, id, true)); }
    });
    db.rev++;
    if ([...puts, ...dels].some(([s]) => synced(s))) onChange();
  },
  /** Reemplaza todo (importar respaldo o borrar todo). Con cloud=true lo que desaparece también se borra de la nube. */
  async replaceAll(data, cloud) {
    await tx([...STORES, 'outbox'], 'readwrite', async (o) => {
      if (!cloud) o('outbox').clear();
      for (const s of STORES) {
        if (cloud && synced(s)) for (const id of await wait(o(s).getAllKeys())) o('outbox').put(entry(s, id, true));
        o(s).clear();
        for (const r of data[s] || []) { o(s).put(r); if (synced(s)) o('outbox').put(entry(s, r.id, false)); }
      }
    });
    db.rev++; onChange();
  },
};

/* ---------- Solo para sync.js ---------- */
const stable = (v) => (Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])])) : v);
const same = (a, b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));

export const outbox = {
  all: () => db.all('outbox'),
  /** Quita los cambios ya subidos, salvo los que se volvieron a editar mientras tanto. */
  done: (items) => tx(['outbox'], 'readwrite', async (o) => {
    for (const x of items) if ((await wait(o('outbox').get(x.id)))?.rev === x.rev) o('outbox').delete(x.id);
  }),
  /** Primera conexión: anota todo lo que ya existe en el dispositivo para subirlo. */
  markAll: () => tx([...STORES, 'outbox'], 'readwrite', async (o) => {
    const have = new Set(await wait(o('outbox').getAllKeys()));
    for (const s of STORES.filter(synced)) for (const r of await wait(o(s).getAll())) {
      if (!have.has(`${s}|${r.id}`)) o('outbox').put(entry(s, r.id, false, r.updatedAt || 1));
    }
  }),
};
/** Aplica filas de la nube. Gana el cambio más reciente. Devuelve cuántas cambiaron algo. */
export const applyRemote = (rows) => tx([...STORES, 'outbox'], 'readwrite', async (o) => {
  let n = 0;
  for (const r of rows) {
    if (!STORES.includes(r.store) || !synced(r.store)) continue;
    const key = `${r.store}|${r.id}`, mine = await wait(o('outbox').get(key));
    if (mine && mine.at > Date.parse(r.changed_at)) continue;
    const cur = await wait(o(r.store).get(r.id));
    if (mine) o('outbox').delete(key);
    if (r.deleted) { if (cur) { o(r.store).delete(r.id); n++; } } else if (r.data && !same(cur, r.data)) { o(r.store).put(r.data); n++; }
  }
  return n;
});
