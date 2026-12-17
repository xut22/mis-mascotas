// Copia en la nube (Supabase). Opcional: sin sesión, la app funciona solo en el dispositivo.
// La clave "publishable" es pública por diseño; los datos los protegen la contraseña y las reglas RLS de la base.
import { db, outbox, applyRemote, setOnChange } from './db.js';

const CFG = globalThis.MISMASCOTAS_CLOUD || { // mismo proyecto que Mi Salud, con tabla propia
  url: 'https://taynhxwmhkqggjacqwdw.supabase.co',
  key: 'sb_publishable_xWY1G9t2hMUXcP7cO0vZ8Q_-NzCS88s',
};
const TABLE = '/rest/v1/pet_records', PAGE = 500, OVERLAP = 120000;

// La sesión va en localStorage (no en IndexedDB) para que nunca termine dentro de un respaldo exportado.
// Mi Salud comparte este almacenamiento: usar siempre el prefijo "mismascotas-".
const SESSION = 'mismascotas-session', SYNC = 'mismascotas-sync';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch { return null; } };
const write = (k, v) => (v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k));
const session = () => read(SESSION);
const meta = () => read(SYNC) || {};

export const cloud = {
  busy: false, error: '',
  get email() { return session()?.email || ''; },
  get on() { return !!session(); },
  get expired() { return !session() && !!meta().expired; },
  get last() { return meta().last || 0; },
  pending: async () => (await outbox.all()).length,
};
let notify = () => {};
/** fn(huboCambios) se llama al terminar cada sincronización. */
export function startSync(fn) {
  notify = fn;
  setOnChange(() => { if (cloud.on) later(2500); });
  addEventListener('online', () => later(500));
  document.addEventListener('visibilitychange', () => { if (cloud.on) later(document.hidden ? 0 : 500); });
  setInterval(() => { if (!document.hidden) syncNow(); }, 5 * 60000);
  later(300);
}
let timer;
function later(ms) { clearTimeout(timer); timer = setTimeout(syncNow, ms); }

/* ---------- Sesión ---------- */
class ApiError extends Error {
  constructor(status, body) {
    super(body?.msg || body?.message || body?.error_description || `Error ${status}`);
    this.status = status; this.code = body?.error_code || body?.code;
  }
}
async function call(path, { token, headers, ...opt } = {}) {
  const res = await fetch(CFG.url + path, { ...opt, headers: { apikey: CFG.key, ...(token && { Authorization: `Bearer ${token}` }), ...headers } });
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
  return res;
}
const json = (body, headers) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
function keep(s) {
  write(SESSION, { access: s.access_token, refresh: s.refresh_token, exp: Date.now() + s.expires_in * 1000, uid: s.user.id, email: s.user.email });
  return session();
}
async function freshSession() {
  const s = session();
  if (!s || s.exp - Date.now() > 60000) return s;
  try { return keep(await (await call('/auth/v1/token?grant_type=refresh_token', json({ refresh_token: s.refresh }))).json()); } catch (err) {
    if ([400, 401, 403].includes(err.status)) { write(SESSION, null); write(SYNC, { ...meta(), expired: true }); }
    throw err;
  }
}
export async function login(email, password) {
  let s;
  try { s = keep(await (await call('/auth/v1/token?grant_type=password', json({ email, password }))).json()); } catch (err) {
    if (err.code === 'invalid_credentials') throw new Error('Correo o contraseña incorrectos');
    if (err.status === 429) throw new Error('Demasiados intentos. Espera un momento');
    throw new Error(err.status ? err.message : 'No se pudo conectar. Revisa tu internet (o si el proyecto de Supabase está en pausa)');
  }
  write(SYNC, meta().uid === s.uid ? { ...meta(), expired: false } : { uid: s.uid });
}
export async function logout() {
  const s = session();
  write(SESSION, null);
  if (s) call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access }).catch(() => {});
}
/** Tras reemplazar los datos locales sin sesión: la próxima conexión vuelve a bajar todo. */
export const resetSync = () => write(SYNC, null);

/* ---------- Sincronización ---------- */
let again = false;
export async function syncNow() {
  if (!cloud.on) return;
  if (!navigator.onLine) { cloud.error = 'Sin internet'; notify(false); return; }
  if (cloud.busy) { again = true; return; }
  cloud.busy = true;
  let changed = false;
  try {
    // Un solo candado entre pestañas para no renovar la sesión dos veces.
    const job = async () => { changed = await run(); };
    await (navigator.locks ? navigator.locks.request('mismascotas-sync', job) : job());
    cloud.error = '';
  } catch (err) {
    changed = !!err.changed;
    if (err.status === 401 && cloud.on) write(SESSION, { ...session(), exp: 0 }); // renovar en el próximo intento
    cloud.error = cloud.expired ? 'Tu sesión venció'
      : err.code === 'PGRST205' || err.code === '42P01' ? 'Falta crear la tabla de mascotas en Supabase'
        : err.status ? err.message : 'No se pudo conectar con la nube';
  } finally { cloud.busy = false; }
  notify(changed);
  if (again) { again = false; later(500); }
}
async function run() {
  const s = await freshSession();
  if (!s) return false;
  const token = s.access;
  if (!meta().marked) { await outbox.markAll(); write(SYNC, { ...meta(), uid: s.uid, marked: true }); }

  let cursor = meta().cursor || '', changed = 0;
  try {
    // 1. Bajar lo nuevo. Se repasan 2 minutos para no perder filas guardadas en paralelo.
    const since = cursor ? `&synced_at=gte.${encodeURIComponent(new Date(Date.parse(cursor) - OVERLAP).toISOString())}` : '';
    for (let off = 0; ; off += PAGE) {
      const rows = await (await call(`${TABLE}?select=store,id,data,deleted,changed_at,synced_at&order=store,id&limit=${PAGE}&offset=${off}${since}`, { token })).json();
      changed += await applyRemote(rows);
      for (const r of rows) if (!cursor || Date.parse(r.synced_at) > Date.parse(cursor)) cursor = r.synced_at;
      if (rows.length < PAGE) break;
    }
    write(SYNC, { ...meta(), cursor });

    // 2. Subir los cambios locales.
    const items = await outbox.all();
    for (let i = 0; i < items.length; i += 200) {
      const part = items.slice(i, i + 200), rows = [];
      for (const x of part) {
        const rec = x.deleted ? null : await db.get(x.store, x.rid);
        if (!x.deleted && !rec) continue; // se borró mientras tanto: va en la siguiente vuelta
        rows.push({ user_id: s.uid, store: x.store, id: x.rid, data: rec, deleted: x.deleted, changed_at: new Date(x.at).toISOString() });
      }
      if (rows.length) await call(`${TABLE}?on_conflict=user_id,store,id`, { ...json(rows, { Prefer: 'resolution=merge-duplicates,return=minimal' }), token });
      await outbox.done(part);
    }
    write(SYNC, { ...meta(), last: Date.now(), expired: false });
    return changed > 0;
  } catch (err) { err.changed = changed > 0; throw err; }
}
