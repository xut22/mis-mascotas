import { db, STORES } from './db.js';
import { cloud, login, logout, resetSync, startSync, syncNow } from './sync.js';

/* =========================================================
   Utilidades
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const parseYmd = (s) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const x = parseYmd(s); x.setDate(x.getDate() + n); return ymd(x); };
/** Suma meses sin pasarse de mes: 31 ene + 1 mes = 28 feb. */
const addMonths = (s, n) => {
  const d = parseYmd(s), x = new Date(d.getFullYear(), d.getMonth() + n, 1);
  x.setDate(Math.min(d.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
  return ymd(x);
};
const daysTo = (s) => Math.round((parseYmd(s) - parseYmd(today())) / 864e5);
const fmtDate = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => (s ? parseYmd(s).toLocaleDateString('es', o) : '');
const norm = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const num = (s) => Number(String(s).replace(',', '.'));
const join = (...a) => a.filter(Boolean).join(' · ');

const P = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  paw: '<circle cx="5.5" cy="11" r="2"/><circle cx="9.5" cy="6" r="2"/><circle cx="14.5" cy="6" r="2"/><circle cx="18.5" cy="11" r="2"/><path d="M12 11c-2.600 0-5 2.600-5 5.200 0 1.800 1.300 2.800 2.700 2.800 1 0 1.400-.5 2.300-.5s1.300.5 2.300.5c1.400 0 2.700-1 2.700-2.800 0-2.600-2.400-5.200-5-5.200z"/>',
  list: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  steth: '<path d="M11 2v2M5 2v2"/><path d="M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1"/><path d="M8 15a6 6 0 0 0 12 0v-3"/><circle cx="20" cy="10" r="2"/>',
  syringe: '<path d="m18 2 4 4M17 7l3-3M19 9 8.700 19.300a1 1 0 0 1-1.400 0l-2.600-2.600a1 1 0 0 1 0-1.400L15 5M9 11l4 4M5 19l-3 3M14 4l6 6"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  pill: '<path d="m10.500 20.500-7-7a4.950 4.950 0 1 1 7-7l7 7a4.950 4.950 0 1 1-7 7Z"/><path d="m8.500 8.500 7 7"/>',
  flask: '<path d="M10 2v7.500a2 2 0 0 1-.2.900L4.700 20.500a1 1 0 0 0 .9 1.500h12.800a1 1 0 0 0 .9-1.500l-5.100-10.100a2 2 0 0 1-.2-.900V2"/><path d="M8.500 2h7M7 16h10"/>',
  scale: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.500 10a6 6 0 0 1 9 0l-2.500 2.500h-4zM12 12V9"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  alert: '<path d="M12 9v4M12 17h.010"/><path d="M10.300 3.900 1.800 18a2 2 0 0 0 1.700 3h17a2 2 0 0 0 1.700-3L13.700 3.900a2 2 0 0 0-3.400 0z"/>',
  phone: '<path d="M21 16.500v3a2 2 0 0 1-2.200 2A18 18 0 0 1 2.500 5.200 2 2 0 0 1 4.500 3h3a1 1 0 0 1 1 .8l.9 3.600a1 1 0 0 1-.3 1L7.500 10a14 14 0 0 0 6.500 6.500l1.600-1.600a1 1 0 0 1 1-.3l3.600.900a1 1 0 0 1 .8 1z"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',
  cloud: '<path d="M17.5 19H7a5 5 0 1 1 1-9.900A6 6 0 0 1 19.500 11a4 4 0 0 1-2 8z"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
};
const icon = (n, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600);
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* =========================================================
   Estado
   ========================================================= */
const S = { pets: [], records: [], vets: [], prefs: {} };
const TABS = [['inicio', 'Inicio', 'home'], ['mascotas', 'Mascotas', 'paw'], ['historial', 'Historial', 'list'], ['vets', 'Veterinarios', 'steth']];
let tab = TABS.find((t) => t[0] === location.hash.slice(1))?.[0] || 'inicio';
let petId = null; // ficha abierta dentro de Mascotas
let showLater = false; // en Inicio, ver también lo que falta más de 60 días
const hist = { q: '', pet: '', limit: 40 };

async function load() {
  let data, rev;
  do { // si algo se guarda mientras se lee, se vuelve a leer
    rev = db.rev;
    data = await Promise.all([db.all('pets'), db.all('records'), db.all('vets'), db.get('settings', 'prefs')]);
  } while (rev !== db.rev);
  const [pets, records, vets, prefs] = data, ids = new Set(pets.map((p) => p.id));
  // No se muestra lo que otro dispositivo anotó a una mascota ya eliminada, ni tipos de una versión más nueva.
  Object.assign(S, { pets, records: records.filter((r) => ids.has(r.petId) && KINDS[r.kind]), vets, prefs: prefs || {} });
}
async function save(store, rec) { // store: pets | records | vets
  rec.updatedAt = Date.now();
  await db.put(store, rec);
  S[store] = [...S[store].filter((x) => x.id !== rec.id), rec];
}
const savePrefs = (p) => { S.prefs = { ...S.prefs, ...p, id: 'prefs' }; return db.put('settings', S.prefs); };
async function remove(store, id) {
  await db.write([], [[store, id]]);
  S[store] = S[store].filter((x) => x.id !== id);
}

/* ---------- Mascotas ---------- */
const SPECIES = { Perro: '🐶', Gato: '🐱', Ave: '🐦', Conejo: '🐰', Roedor: '🐹', Reptil: '🦎', Pez: '🐟', Otro: '🐾' };
const pet = (id) => S.pets.find((p) => p.id === id);
const byName = (a, b) => a.name.localeCompare(b.name, 'es');
const activePets = () => S.pets.filter((p) => !p.archived).sort(byName);
const avatar = (p, big) => `<span class="avatar ${big ? 'big' : ''}">${p?.photo ? `<img src="${esc(p.photo)}" alt="">` : SPECIES[p?.species] || '🐾'}</span>`;
function age(birth) {
  if (!birth) return '';
  const b = parseYmd(birth), n = new Date();
  let m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth();
  if (n.getDate() < b.getDate()) m--;
  if (m >= 24) return plural(Math.floor(m / 12), 'año');
  if (m >= 12) return join('1 año', m > 12 && plural(m - 12, 'mes', 'meses')).replace(' · ', ' y ');
  if (m >= 1) return plural(m, 'mes', 'meses');
  return plural(Math.max(0, -daysTo(birth)), 'día');
}

/* ---------- Registros: vacunas, desparasitaciones, citas… ---------- */
const KINDS = {
  vacuna: { label: 'Vacuna', icon: 'syringe', title: 'Nueva vacuna', done: 'Vacuna guardada' },
  despara: { label: 'Desparasitación', icon: 'shield', title: 'Nueva desparasitación', done: 'Desparasitación guardada' },
  cita: { label: 'Cita', icon: 'steth', title: 'Nueva cita', done: 'Cita guardada' },
  peso: { label: 'Peso', icon: 'scale', title: 'Nuevo peso', done: 'Peso guardado' },
  medicina: { label: 'Medicina', icon: 'pill', title: 'Nueva medicina', done: 'Medicina guardada' },
  examen: { label: 'Examen', icon: 'flask', title: 'Nuevo examen', done: 'Examen guardado' },
};
const TYPES = { interna: 'Interna', externa: 'Externa', ambas: 'Ambas' };
const typesOf = (r) => (r.type === 'ambas' ? ['interna', 'externa'] : [r.type]);
/* Cada peso se guarda como se escribió, con su unidad (sin unidad = kg), y se muestra en la unidad preferida. */
const UNITS = ['kg', 'lb'], LB = 0.45359237;
const unit = () => (S.prefs.unit === 'lb' ? 'lb' : 'kg');
const unitOf = (r) => (r.unit === 'lb' ? 'lb' : 'kg');
const weightIn = (r) => (unitOf(r) === unit() ? r.weight : Math.round((unit() === 'kg' ? r.weight * LB : r.weight / LB) * 10) / 10);
const fmtNum = (n) => n.toLocaleString('es', { maximumFractionDigits: 2 });
const weightText = (r) => (r.weight ? `${fmtNum(weightIn(r))} ${unit()}` : '');
const titleOf = (r) => ({ cita: r.reason || 'Cita con el veterinario', peso: weightText(r) }[r.kind] ?? r.name);
const detailOf = (r) => ({
  vacuna: r.vet,
  despara: join(typesOf(r).join(' y '), weightText(r)),
  cita: join(r.vet, norm(r.clinic) !== norm(r.vet) && r.clinic),
  medicina: join(r.dose, r.end && `hasta ${fmtDate(r.end)}`),
  examen: r.result,
}[r.kind] || '');
const stamp = (r) => `${r.date} ${r.time || ''}`;
const newest = (a, b) => stamp(b).localeCompare(stamp(a)) || b.createdAt - a.createdAt;
const isLater = (x, r) => newest(x, r) < 0;

/** Una próxima fecha deja de estar pendiente cuando ya se registró una aplicación posterior. */
function isCovered(r) {
  const later = S.records.filter((x) => x.petId === r.petId && x.kind === r.kind && isLater(x, r));
  return r.kind === 'vacuna' ? later.some((x) => norm(x.name) === norm(r.name))
    : typesOf(r).every((t) => later.some((x) => typesOf(x).includes(t)));
}
/** Todo lo vencido y lo próximo de las mascotas activas, por fecha. */
function pending(only) {
  const t = today(), out = [];
  for (const r of S.records) {
    const p = pet(r.petId);
    if (!p || (only ? p.id !== only : p.archived)) continue;
    if (r.kind === 'cita' || r.kind === 'examen') { if (r.date >= t && !r.result) out.push({ r, p, due: r.date, time: r.time || '' }); }
    else if (r.next && !isCovered(r)) out.push({ r, p, due: r.next, time: '' });
  }
  return out.sort((a, b) => (a.due + a.time).localeCompare(b.due + b.time));
}
const inCourse = (r, t = today()) => r.kind === 'medicina' && r.date <= t && (!r.end || r.end >= t);
const weightsOf = (id) => S.records.filter((r) => r.petId === id && r.weight).sort(newest);
function dueText(s) {
  const n = daysTo(s);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  if (n === -1) return 'Venció ayer';
  if (n < 0) return n > -60 ? `Venció hace ${-n} días` : `Venció el ${fmtDate(s)}`;
  return n <= 30 ? `En ${n} días` : fmtDate(s);
}

/* ---------- Veterinarios ---------- */
const findVet = (name) => S.vets.find((v) => norm(v.name) === norm(name));
const citasOf = (v) => S.records.filter((r) => r.kind === 'cita' && norm(r.vet) === norm(v.name)).sort(newest);
/** Agrega el veterinario al catálogo si no existe; si existe, solo completa lo que falte. */
async function ensureVet(name, info = {}) {
  if (!norm(name)) return;
  const v = findVet(name), rec = v ? { ...v } : { id: uid(), name: name.trim(), clinic: '', phone: '', notes: '' };
  for (const k of ['clinic', 'phone']) rec[k] ||= info[k] || '';
  if (!v || rec.clinic !== v.clinic || rec.phone !== v.phone) await save('vets', rec);
}

/* =========================================================
   Vistas
   ========================================================= */
const empty = (ic, text, act, label) => `<div class="empty">${icon(ic, 40)}<p>${text}</p>${act ? `<button class="btn primary" data-act="${act}">${label}</button>` : ''}</div>`;
const section = (title, extra = '') => `<div class="section-title"><h3>${title}</h3>${extra}</div>`;

function dueCard({ r, p, due, time }, showPet = true) {
  const late = due < today(), d = parseYmd(due), repeat = r.kind === 'vacuna' || r.kind === 'despara';
  return `<div class="card due ${late ? 'late' : ''}">
    <button class="open" data-act="edit" data-id="${r.id}">
      <span class="datebox"><b>${d.getDate()}</b><small>${d.toLocaleDateString('es', { month: 'short' }).replace('.', '')}</small></span>
      <span class="grow"><span class="when">${dueText(due)}${time ? ` · ${time}` : ''}</span>
        <strong>${esc(titleOf(r))}</strong>
        <span class="muted">${esc(join(showPet && p.name, r.kind === 'despara' ? `Desparasitación ${typesOf(r).join(' y ')}` : KINDS[r.kind].label, r.kind === 'cita' && r.vet))}</span></span>
    </button>
    ${repeat ? `<button class="btn soft sm" data-act="repeat" data-id="${r.id}" aria-label="Registrar ${esc(titleOf(r))} de ${esc(p.name)}">Registrar</button>` : ''}</div>`;
}
function recordRow(r, showPet = true) {
  const p = pet(r.petId);
  return `<li><button class="item" data-act="edit" data-id="${r.id}"><span class="kind">${icon(KINDS[r.kind].icon, 20)}</span>
    <span class="grow"><strong>${esc(titleOf(r))}</strong><span class="muted">${esc(join(showPet && p?.name, KINDS[r.kind].label, detailOf(r)))}</span></span>
    <span class="when">${fmtDate(r.date, { day: 'numeric', month: 'short' })}${r.date > today() ? '<small>próxima</small>' : ''}</span></button></li>`;
}
/** Lista agrupada por mes. */
function recordList(list, showPet) {
  let h = '', month = '';
  for (const r of list) {
    const m = r.date.slice(0, 7);
    if (m !== month) { h += `${month ? '</ul>' : ''}<h4 class="month">${fmtDate(r.date, { month: 'long', year: 'numeric' })}</h4><ul class="card list">`; month = m; }
    h += recordRow(r, showPet);
  }
  return h && h + '</ul>';
}

function cloudAlert() {
  const days = cloud.on && cloud.last ? Math.floor((Date.now() - cloud.last) / 864e5) : 0;
  const msg = cloud.expired ? '<b>Vuelve a entrar a tu nube.</b> Tu sesión venció y tus cambios no se están copiando.'
    : days >= 3 ? `<b>Hace ${days} días que no se copia a la nube.</b> Toca para ver qué pasa.` : '';
  return msg && `<button class="allergy" data-act="cloud">${icon('cloud', 20)}<span>${msg}</span></button>`;
}

const VIEWS = {
  inicio() {
    if (!S.pets.length) return cloudAlert() + empty('paw', 'Agrega tu primera mascota para llevar<br>sus vacunas, desparasitaciones y citas.', 'new-pet', 'Agregar mascota') + (cloud.on || cloud.expired ? '' : '<button class="link block" data-act="cloud">Ya tengo datos en la nube</button>');
    const all = pending(), t = today(), limit = addDays(t, 60);
    const late = all.filter((x) => x.due < t), soon = all.filter((x) => x.due >= t && x.due <= limit), later = all.filter((x) => x.due > limit);
    const meds = S.records.filter((r) => inCourse(r) && pet(r.petId) && !pet(r.petId).archived).sort(newest);
    let h = cloudAlert() + `<p class="muted cap date">${fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long' })}</p>`;
    if (late.length) h += section('Vencido', `<span class="count">${late.length}</span>`) + late.map((x) => dueCard(x)).join('');
    h += section('Próximo', all.length > late.length ? `<button class="link" data-act="ics">${icon('cal', 16)} Al calendario</button>` : '');
    h += soon.map((x) => dueCard(x)).join('');
    if (!soon.length) h += `<div class="card calm">${icon('check')}<span>${S.records.length ? 'Nada pendiente en los próximos 60 días.' : 'Toca <b>+</b> para registrar una vacuna, desparasitación o cita.'}</span></div>`;
    if (later.length) h += showLater ? later.map((x) => dueCard(x)).join('') : `<button class="link block" data-act="later">Ver ${later.length} más adelante</button>`;
    if (meds.length) h += section('Medicinas en curso') + `<ul class="card list">${meds.map((r) => recordRow(r)).join('')}</ul>`;
    if (S.records.length && !cloud.on && !cloud.expired && (!S.prefs.lastBackup || Date.now() - S.prefs.lastBackup > 30 * 864e5)) {
      h += `<button class="tip" data-act="backup">${icon('box', 20)}<span><b>Haz un respaldo.</b> Tus datos viven solo en este dispositivo.</span></button>`;
    }
    return h;
  },

  mascotas() {
    if (petId && pet(petId)) return petView(pet(petId));
    if (!S.pets.length) return VIEWS.inicio();
    const t = today();
    const card = (p) => {
      const list = p.archived ? [] : pending(p.id), late = list.filter((x) => x.due < t).length, w = weightsOf(p.id)[0];
      return `<button class="card pet" data-act="pet" data-id="${p.id}">${avatar(p)}<span class="grow"><strong>${esc(p.name)}</strong>
        <span class="muted">${esc(join(p.breed || p.species, !p.archived && age(p.birth), w && weightText(w)))}</span></span>
        ${late ? `<span class="chip late">${plural(late, 'vencida')}</span>` : list.length ? `<span class="chip">${dueText(list[0].due)}</span>` : ''}${icon('right', 18)}</button>`;
    };
    const old = S.pets.filter((p) => p.archived).sort(byName);
    return (activePets().map(card).join('') || '<p class="muted center">No tienes mascotas activas.</p>')
      + (old.length ? `<details class="more"><summary>Archivadas (${old.length})</summary>${old.map(card).join('')}</details>` : '');
  },

  historial() {
    if (!S.records.length) return empty('list', 'Aquí verás todo lo que registres.', S.pets.length ? 'add' : 'new-pet', S.pets.length ? 'Registrar algo' : 'Agregar mascota');
    const chip = (id, label) => `<button class="chip ${hist.pet === id ? 'on' : ''}" data-act="hist-pet" data-id="${id}" aria-pressed="${hist.pet === id}">${label}</button>`;
    return `<input type="search" id="histQ" value="${esc(hist.q)}" placeholder="Buscar: rabia, cita, clínica…" aria-label="Buscar en el historial" autocomplete="off">
      ${S.pets.length > 1 ? `<div class="filters">${chip('', 'Todas')}${[...S.pets].sort((a, b) => !!a.archived - !!b.archived || byName(a, b)).map((p) => chip(p.id, esc(p.name))).join('')}</div>` : ''}
      <div id="histOut">${histResults()}</div>`;
  },

  vets() {
    if (!S.vets.length) return empty('steth', 'Guarda a tus veterinarios una sola vez y sus datos<br>se llenarán solos al crear una cita.', 'new-vet', 'Agregar veterinario');
    return [...S.vets].sort(byName).map((v) => {
      const last = citasOf(v).find((c) => c.date <= today()), tel = telOf(v.phone);
      return `<div class="card due"><button class="open" data-act="edit-vet" data-id="${v.id}"><span class="kind">${icon('steth', 20)}</span><span class="grow"><strong>${esc(v.name)}</strong>
        <span class="muted">${esc(join(v.clinic, last && `Última cita: ${fmtDate(last.date)}`) || 'Agrega la clínica y el teléfono')}</span></span></button>
        ${tel ? `<a class="icon-btn" href="tel:${esc(tel)}" aria-label="Llamar a ${esc(v.name)}">${icon('phone', 18)}</a>` : ''}</div>`;
    }).join('');
  },
};
const telOf = (s) => String(s || '').replace(/[^\d+]/g, '');

function histResults() {
  const words = norm(hist.q).split(' ').filter(Boolean);
  const list = S.records.filter((r) => {
    if (hist.pet && r.petId !== hist.pet) return false;
    const text = norm([KINDS[r.kind].label, titleOf(r), detailOf(r), pet(r.petId)?.name, r.vet, r.clinic, r.notes, r.result, fmtDate(r.date, { month: 'long', year: 'numeric' })].join(' '));
    return words.every((w) => text.includes(w));
  }).sort(newest);
  if (!list.length) return '<p class="muted center">No hay resultados.</p>';
  return recordList(list.slice(0, hist.limit), !hist.pet) + (list.length > hist.limit ? '<button class="link block" data-act="hist-more">Ver más</button>' : '');
}

function petView(p) {
  const recs = S.records.filter((r) => r.petId === p.id).sort(newest), due = p.archived ? [] : pending(p.id);
  const ws = weightsOf(p.id), diff = ws[1] ? Math.round((weightIn(ws[0]) - weightIn(ws[1])) * 100) / 100 : 0;
  const data = [['Nacimiento', p.birth && fmtDate(p.birth)], ['Color', p.color], ['Microchip', p.chip], ['Esterilización', p.neutered], ['Notas', p.notes]].filter((x) => x[1]);
  const facts = [[age(p.birth), 'Edad'], [ws[0] && weightText(ws[0]), diff ? `Peso (${diff > 0 ? '+' : '−'}${fmtNum(Math.abs(diff))})` : 'Peso'], [p.sex, 'Sexo']].filter((x) => x[0]);
  return `<section class="pet-head">${avatar(p, true)}<div class="grow"><h2>${esc(p.name)}</h2><p class="muted">${esc(join(p.species, p.breed))}</p></div>
      <button class="btn soft sm" data-act="edit-pet" data-id="${p.id}">Editar</button></section>
    ${p.archived ? `<div class="card calm">${icon('box')}<span>Archivada. Su historial se conserva.</span></div>` : ''}
    ${p.allergies ? `<div class="allergy">${icon('alert', 20)}<span><b>Alergias:</b> ${esc(p.allergies)}</span></div>` : ''}
    ${facts.length ? `<div class="facts">${facts.map(([v, l]) => `<div><b>${esc(v)}</b><span>${l}</span></div>`).join('')}</div>` : ''}
    ${data.length ? `<details class="card more"><summary>Más datos</summary>${data.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</details>` : ''}
    ${due.length ? section('Pendiente') + due.map((x) => dueCard(x, false)).join('') : ''}
    ${section('Historial', recs.length > 8 ? `<button class="link" data-act="pet-hist" data-id="${p.id}">Ver todo (${recs.length})</button>` : '')}
    ${recordList(recs.slice(0, 8), false) || '<p class="muted center">Toca <b>+</b> para registrar algo.</p>'}`;
}

function render() {
  if (petId && !pet(petId)) petId = null;
  const inPet = tab === 'mascotas' && petId;
  $('#view').innerHTML = VIEWS[tab]();
  $('#title').textContent = inPet ? 'Ficha' : TABS.find((t) => t[0] === tab)[1];
  $('#backBtn').hidden = !inPet;
  $('#fab').hidden = !S.pets.length && tab !== 'vets';
  for (const b of document.querySelectorAll('#tabs button')) {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
}
function go(t, id = null) {
  tab = t; petId = id; showLater = false;
  if (t !== 'inicio') guard();
  history.replaceState(history.state, '', '#' + t);
  render(); window.scrollTo(0, 0);
}

/* ---------- Botón "atrás" del teléfono: cierra la hoja, la ficha o vuelve a Inicio ---------- */
function guard() { if (!history.state?.guard) history.pushState({ guard: true }, '', '#' + tab); }
addEventListener('popstate', () => {
  if (!$('#sheet').hidden) closeSheet();
  else if (petId) go('mascotas');
  else if (tab !== 'inicio') go('inicio');
  if (petId || tab !== 'inicio') guard();
});

/* =========================================================
   Hoja modal
   ========================================================= */
let ctx = {};
let stale = false; // llegaron datos de la nube con una hoja abierta
function sheet(title, html, mount) {
  closeSheet();
  guard();
  $('#toast').hidden = true; // que no tape el formulario
  const root = $('#sheet');
  root.innerHTML = `<div class="backdrop" data-act="backdrop"></div><div class="panel" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1">
    <header><h2>${esc(title)}</h2><button class="icon-btn" data-act="close" aria-label="Cerrar">${icon('x', 20)}</button></header>${html}</div>`;
  root.hidden = false;
  document.body.style.overflow = 'hidden';
  root.oninput = (e) => { if (e.target.closest('form')) ctx.dirty = true; };
  mount?.(root);
  $('.panel', root).focus({ preventScroll: true }); // sin abrir el teclado
}
function closeSheet() {
  ctx = {};
  const root = $('#sheet');
  root.hidden = true; root.innerHTML = '';
  document.body.style.overflow = '';
  if (stale) { stale = false; render(); }
}
const field = (label, input, hint) => `<div class="field"><label>${label}${input}</label>${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
const text = (name, value, attrs = '') => `<input name="${name}" value="${esc(value)}" ${attrs}>`;
const area = (name, value, ph = '') => `<textarea name="${name}" placeholder="${ph}">${esc(value)}</textarea>`;
const options = (list, sel) => list.map((x) => `<option value="${esc(x)}" ${x === (sel || '') ? 'selected' : ''}>${esc(x || '—')}</option>`).join('');
const radios = (name, list, sel) => `<div class="choices">${list.map(([v, l]) => `<label class="choice"><input type="radio" name="${name}" value="${esc(v)}" required ${v === sel ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
const actions = (isNew) => `<div class="actions">${isNew ? '' : '<button type="button" class="btn ghost danger" data-act="del">Eliminar</button>'}<button class="btn primary" type="submit">Guardar</button></div>`;
const values = (f) => Object.fromEntries([...new FormData(f)].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, v.trim()]));
/** Muestra el error en el propio campo; devuelve true si hay error. */
function invalid(f, name, msg) {
  const i = f.elements[name];
  i.setCustomValidity(msg); i.reportValidity();
  i.addEventListener('input', () => i.setCustomValidity(''), { once: true });
  return true;
}
/** Sugerencias como botones debajo de un campo. get(texto) devuelve [{ label, value }]. */
function mountPicks(input, box, get, onPick) {
  const draw = () => { box.innerHTML = get(norm(input.value)).map((x) => `<button type="button" class="chip" data-v="${esc(x.value)}">${esc(x.label)}</button>`).join(''); };
  input.addEventListener('input', draw);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    input.value = b.dataset.v; ctx.dirty = true; input.setCustomValidity(''); draw(); onPick?.(input.value);
  });
  draw();
  return draw;
}

/* ---------- Formulario: mascota ---------- */
async function shrinkPhoto(file) { // cuadrada y pequeña: cabe dentro del registro de la mascota
  const bmp = await createImageBitmap(file), side = Math.min(bmp.width, bmp.height), size = Math.min(480, side);
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
  g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  return c.toDataURL('image/jpeg', 0.82);
}
function petForm(p0) {
  const isNew = !p0, p = p0 || { id: uid(), name: '', species: 'Perro', createdAt: Date.now() };
  let photo = p.photo || '';
  sheet(isNew ? 'Nueva mascota' : 'Editar mascota', `<form class="form" autocomplete="off">
    <div class="photo"><span id="photoBox"></span><label class="btn soft sm">Elegir foto<input type="file" accept="image/*" class="file"></label>
      <button type="button" class="btn ghost sm" id="photoX">Quitar</button></div>
    ${field('Nombre *', text('name', p.name, 'required maxlength="60"'))}
    <div class="row">${field('Especie', `<select name="species">${options(Object.keys(SPECIES), p.species)}</select>`)}${field('Raza', text('breed', p.breed))}</div>
    <div class="row">${field('Sexo', `<select name="sex">${options(['', 'Hembra', 'Macho'], p.sex)}</select>`)}
      ${field('Nacimiento', text('birth', p.birth, `type="date" max="${today()}"`))}</div>
    ${field('Alergias', text('allergies', p.allergies, 'placeholder="Medicinas, alimentos…"'))}
    <details class="more" ${p.color || p.chip || p.neutered || p.notes ? 'open' : ''}><summary>Más datos</summary><div class="form">
      <div class="row">${field('Color', text('color', p.color))}${field('Esterilización', `<select name="neutered">${options(['', 'Sí', 'No'], p.neutered)}</select>`)}</div>
      ${field('Microchip', text('chip', p.chip, 'inputmode="numeric"'))}
      ${field('Notas', area('notes', p.notes))}</div></details>
    ${isNew ? '' : `<button type="button" class="btn ghost" data-act="archive">${p.archived ? 'Volver a activar' : 'Archivar (conserva su historial)'}</button>`}
    ${actions(isNew)}</form>`, (root) => {
    const f = $('form', root);
    const draw = () => { $('#photoBox', root).innerHTML = avatar({ photo, species: f.elements.species.value }, true); $('#photoX', root).hidden = !photo; };
    draw();
    f.elements.species.onchange = draw;
    $('#photoX', root).onclick = () => { photo = ''; ctx.dirty = true; draw(); };
    $('.file', root).onchange = async (e) => {
      try { photo = await shrinkPhoto(e.target.files[0]); draw(); } catch { toast('No se pudo abrir esa foto'); }
      e.target.value = '';
    };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const rec = { ...p, ...values(f), photo };
      if (!rec.name) return invalid(f, 'name', 'Escribe el nombre');
      await save('pets', rec);
      closeSheet(); toast('Mascota guardada');
      if (isNew) go('mascotas', rec.id); else render();
    };
    ctx.onArchive = async () => {
      await save('pets', { ...p, archived: !p.archived });
      closeSheet(); toast(p.archived ? `${p.name} está activa otra vez` : `${p.name} se archivó`); render();
    };
    const n = S.records.filter((r) => r.petId === p.id).length;
    ctx.warn = n ? `¿Borrar también ${plural(n, 'registro')}?` : '';
    ctx.onDelete = async () => {
      await db.write([], [['pets', p.id], ...S.records.filter((r) => r.petId === p.id).map((r) => ['records', r.id])]);
      await load();
      if (hist.pet === p.id) hist.pet = '';
      closeSheet(); toast('Mascota eliminada'); go('mascotas');
    };
  });
}

/* ---------- Formulario: cualquier registro ---------- */
const VACCINES = {
  Perro: ['Rabia', 'Múltiple (séxtuple)', 'Parvovirus', 'Moquillo', 'Leptospirosis', 'Tos de las perreras'],
  Gato: ['Rabia', 'Triple felina', 'Leucemia felina'],
};
const STEPS = [[1, '+1 mes'], [3, '+3 meses'], [6, '+6 meses'], [12, '+1 año']];
const nextField = (label, r) => `<div class="field"><label>${label}${text('next', r.next, 'type="date"')}</label>
  <div class="chips steps">${STEPS.map(([n, l]) => `<button type="button" class="chip" data-step="${n}">${l}</button>`).join('')}</div>
  <p class="hint">Usa la fecha que indique el veterinario o el carnet.</p></div>`;
const weightField = (r, req) => `<div class="field"><label for="weightIn">Peso${req ? ' *' : ''}</label><div class="weight">${text('weight', r.weight ? String(r.weight).replace('.', ',') : '', `id="weightIn" inputmode="decimal" placeholder="12,5" ${req ? 'required' : ''}`)}
  <select name="unit" aria-label="Unidad de peso">${options(UNITS, r.weight ? unitOf(r) : unit())}</select></div></div>`;
const withPicks = (label, input, id) => `<div class="field"><label>${label}${input}</label><div class="chips picks" id="${id}"></div></div>`;
const vetInput = (r, label, req = '') => withPicks(label, text('vet', r.vet, req), 'vetPicks');
const dateInput = (r, past = true) => text('date', r.date, `type="date" required ${past ? `max="${today()}"` : ''}`);

const FIELDS = {
  vacuna: (r) => withPicks('Vacuna *', text('name', r.name, 'required'), 'namePicks') + field('Fecha *', dateInput(r)) + nextField('Próxima dosis', r) + vetInput(r, 'Veterinario') + field('Notas', area('notes', r.notes, 'Lote, reacciones…')),
  despara: (r) => `<fieldset><legend>Tipo *</legend>${radios('type', Object.entries(TYPES), r.type)}<p class="hint">Interna: lombrices. Externa: pulgas y garrapatas.</p></fieldset>`
    + withPicks('Producto *', text('name', r.name, 'required'), 'namePicks')
    + `<div class="row">${field('Fecha *', dateInput(r))}${weightField(r)}</div>` + nextField('Próxima aplicación', r) + field('Notas', area('notes', r.notes)),
  cita: (r) => `<div class="row">${field('Fecha *', dateInput(r, false))}${field('Hora', text('time', r.time, 'type="time"'))}</div>`
    + field('Motivo', text('reason', r.reason, 'placeholder="Ej. Control anual"')) + vetInput(r, 'Veterinario *', 'required')
    + `<div class="row">${field('Clínica', text('clinic', r.clinic))}${field('Teléfono', text('phone', r.phone, 'type="tel"'))}</div>`
    + field('Indicaciones y notas', area('notes', r.notes, 'Qué preguntar, qué dijo el veterinario…')),
  peso: (r) => `<div class="row">${weightField(r, true)}${field('Fecha *', dateInput(r))}</div>` + field('Notas', area('notes', r.notes)),
  medicina: (r) => field('Medicina *', text('name', r.name, 'required')) + field('Dosis y horario', text('dose', r.dose, 'placeholder="Ej. 1 tableta cada 12 horas"'))
    + `<div class="row">${field('Desde *', dateInput(r, false))}${field('Hasta', text('end', r.end, 'type="date"'))}</div><p class="hint">Sin fecha final queda como medicina en curso.</p>` + field('Notas', area('notes', r.notes)),
  examen: (r) => field('Examen *', text('name', r.name, 'required placeholder="Ej. Hemograma"')) + field('Fecha *', dateInput(r, false)) + field('Resultado', area('result', r.result)) + field('Notas', area('notes', r.notes)),
};

function recordForm(kind, r0, preset = {}) {
  const K = KINDS[kind], isNew = !r0, pets = activePets();
  const r = r0 || { id: uid(), kind, petId: petId || (pets.length === 1 ? pets[0].id : ''), date: kind === 'cita' ? '' : today(), createdAt: Date.now(), ...preset };
  const own = pet(r.petId);
  if (own && !pets.includes(own)) pets.unshift(own);
  sheet(isNew ? K.title : K.label, `<form class="form" autocomplete="off">
    ${pets.length > 1 ? `<fieldset><legend>Mascota *</legend>${radios('petId', pets.map((p) => [p.id, avatar(p) + esc(p.name)]), r.petId)}</fieldset>` : `<input type="hidden" name="petId" value="${esc(pets[0].id)}">`}
    ${FIELDS[kind](r)}${actions(isNew)}</form>`, (root) => {
    const f = $('form', root), el = f.elements;

    if ($('#namePicks', root)) { // nombres ya usados y, para vacunas, las más comunes
      const draw = mountPicks(el.name, $('#namePicks', root), (q) => {
        const p = pet(el.petId.value), used = S.records.filter((x) => x.kind === kind).sort(newest).map((x) => x.name);
        const all = [...used, ...(kind === 'vacuna' ? VACCINES[p?.species] || [] : [])], seen = new Set([q]);
        return all.filter((n) => norm(n).includes(q) && !seen.has(norm(n)) && seen.add(norm(n))).slice(0, 5).map((n) => ({ label: n, value: n }));
      });
      f.addEventListener('change', (e) => { if (e.target.name === 'petId') draw(); });
    }
    if (el.vet) { // al elegir veterinario se llenan clínica y teléfono, sin borrar lo escrito a mano
      const auto = { clinic: findVet(r.vet)?.clinic || '', phone: findVet(r.vet)?.phone || '' };
      const fill = (name) => {
        const v = findVet(name); if (!v) return;
        for (const k of ['clinic', 'phone']) if (el[k] && (!el[k].value.trim() || el[k].value === auto[k])) el[k].value = auto[k] = v[k] || '';
      };
      mountPicks(el.vet, $('#vetPicks', root), (q) => (findVet(q) ? [] : S.vets.filter((v) => norm(`${v.name} ${v.clinic}`).includes(q)).sort(byName).slice(0, 5).map((v) => ({ label: v.name, value: v.name }))), fill);
      el.vet.addEventListener('input', () => fill(el.vet.value));
      if (isNew) fill(r.vet);
    }
    if (el.next) {
      let step = 0; // si se eligió "+3 meses" y luego cambia la fecha, se recalcula
      const paint = () => root.querySelectorAll('[data-step]').forEach((b) => b.classList.toggle('on', Number(b.dataset.step) === step));
      const calc = () => { if (step && el.date.value) el.next.value = addMonths(el.date.value, step); el.next.setCustomValidity(''); paint(); };
      root.querySelectorAll('[data-step]').forEach((b) => { b.onclick = () => { step = Number(b.dataset.step); ctx.dirty = true; calc(); }; });
      el.date.addEventListener('input', calc);
      el.next.addEventListener('input', () => { step = 0; paint(); });
    }

    f.onsubmit = async (e) => {
      e.preventDefault();
      const rec = { ...r, ...values(f) };
      if ('name' in rec && !rec.name) return invalid(f, 'name', 'Escribe el nombre');
      if (el.weight) {
        rec.weight = rec.weight ? num(rec.weight) : null;
        if (rec.weight !== null && !(rec.weight > 0 && rec.weight < 2000)) return invalid(f, 'weight', 'Escribe solo el número, por ejemplo 12,5');
        if (kind === 'peso' && !rec.weight) return invalid(f, 'weight', 'Escribe el peso');
      }
      if (rec.next && rec.next <= rec.date) return invalid(f, 'next', 'Debe ser después de la fecha de aplicación');
      if (rec.end && rec.end < rec.date) return invalid(f, 'end', 'Debe ser después de la fecha de inicio');
      await save('records', rec);
      if (isNew && rec.weight && rec.unit !== unit()) await savePrefs({ unit: rec.unit });
      if (el.vet) await ensureVet(rec.vet, rec);
      closeSheet(); toast(K.done); render();
    };
    ctx.onDelete = async () => { await remove('records', r.id); closeSheet(); toast('Registro eliminado'); render(); };
  });
}

/* ---------- Formulario: veterinario ---------- */
function vetForm(v0) {
  const isNew = !v0, v = v0 || { id: uid(), name: '', createdAt: Date.now() }, cs = isNew ? [] : citasOf(v);
  sheet(isNew ? 'Nuevo veterinario' : 'Veterinario', `<form class="form" autocomplete="off">
    ${field('Nombre *', text('name', v.name, 'required'))}
    ${field('Clínica', text('clinic', v.clinic))}
    ${field('Teléfono', text('phone', v.phone, 'type="tel"'))}
    ${field('Notas', area('notes', v.notes, 'Horario, dirección…'))}
    ${actions(isNew)}</form>${cs.length ? section('Citas') + `<ul class="list">${cs.slice(0, 10).map((c) => recordRow(c)).join('')}</ul>` : ''}`, (root) => {
    const f = $('form', root);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const rec = { ...v, ...values(f), updatedAt: Date.now() }, same = findVet(rec.name);
      if (!norm(rec.name)) return invalid(f, 'name', 'Escribe el nombre');
      if (same && same.id !== rec.id) return invalid(f, 'name', 'Ya está en tu lista');
      // Si se corrige el nombre, se corrige también donde ya se usaba.
      const renamed = !isNew && rec.name !== v.name ? S.records.filter((r) => r.vet && norm(r.vet) === norm(v.name)).map((r) => ['records', { ...r, vet: rec.name, updatedAt: Date.now() }]) : [];
      await db.write([['vets', rec], ...renamed]);
      await load(); closeSheet(); toast('Veterinario guardado'); render();
    };
    ctx.onDelete = async () => { await remove('vets', v.id); closeSheet(); toast('Se quitó de tu lista. Las citas se conservan'); render(); };
  });
}

function addChooser() {
  sheet(petId ? `Registrar para ${pet(petId).name}` : 'Registrar', `<div class="grid">${Object.entries(KINDS).map(([k, x]) => `<button class="tile" data-act="new" data-kind="${k}">${icon(x.icon, 26)}${x.label}</button>`).join('')}</div>`);
}

/* ---------- Calendario (.ics) ---------- */
function exportIcs() {
  const list = pending().filter((x) => x.due >= today());
  if (!list.length) return toast('No hay fechas próximas');
  const e = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, (m) => '\\' + m);
  const enc = new TextEncoder();
  const fold = (l) => { // máximo 75 bytes por línea, sin partir letras
    let out = '', n = 0;
    for (const c of l) { const b = enc.encode(c).length; if (n + b > 73) { out += '\r\n '; n = 1; } out += c; n += b; }
    return out;
  };
  const compact = (s) => s.replace(/[-:]/g, ''), now = compact(new Date().toISOString()).slice(0, 15) + 'Z';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mis Mascotas//ES', 'CALSCALE:GREGORIAN'];
  for (const { r, p, due, time } of list) {
    const what = { vacuna: 'Vacuna: ', despara: 'Desparasitar: ', examen: 'Examen: ' }[r.kind] || '';
    const title = `${p.name} · ${what}${titleOf(r)}`, alarm = (t) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${t}`, `DESCRIPTION:${e(title)}`, 'END:VALARM'];
    L.push('BEGIN:VEVENT', `UID:${r.id}@mis-mascotas`, `DTSTAMP:${now}`, `SUMMARY:${e(title)}`);
    if (time) L.push(`DTSTART:${compact(due)}T${compact(time)}00`, 'DURATION:PT1H', ...alarm('-P1D'), ...alarm('-PT2H'));
    else L.push(`DTSTART;VALUE=DATE:${compact(due)}`, `DTEND;VALUE=DATE:${compact(addDays(due, 1))}`, ...alarm('-PT15H')); // 9 a. m. del día anterior
    if (r.kind === 'cita') {
      L.push(`LOCATION:${e(r.clinic || r.vet)}`);
      const desc = [r.vet, r.phone, r.notes].filter(Boolean).join('\n');
      if (desc) L.push(`DESCRIPTION:${e(desc)}`);
    }
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR', '');
  download('mis-mascotas.ics', L.map(fold).join('\r\n'), 'text/calendar');
  toast(`${plural(list.length, 'fecha')}: abre el archivo para agregarlas`);
}

/* ---------- Copia en la nube ---------- */
async function drawCloud() {
  const n = await cloud.pending(), box = $('#cloudOut'); if (!box) return;
  const d = new Date(cloud.last), last = cloud.last ? d.toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'todavía no';
  const [title, text] = cloud.busy ? ['Copiando…', 'Puedes seguir usando la app.']
    : cloud.error ? [cloud.error, `Tus datos están a salvo en este dispositivo${n ? ` (${plural(n, 'cambio')} por subir)` : ''}. Se reintentará solo.`]
      : [n ? `${plural(n, 'cambio')} por subir` : 'Todo está guardado en la nube', `Última copia: ${last}`];
  box.innerHTML = `<div class="${cloud.error && !cloud.busy ? 'allergy' : 'card calm'}">${icon(cloud.error && !cloud.busy ? 'alert' : n || cloud.busy ? 'cloud' : 'check')}<span><b>${esc(title)}</b><br>${esc(text)}</span></div>`;
}
function cloudSheet() {
  if (cloud.on) {
    return sheet('Copia en la nube', `<p class="muted">Conectado como ${esc(cloud.email)}</p><div id="cloudOut" role="status"></div>
      <div class="btn-list"><button class="btn" data-act="sync">${icon('cloud')} Copiar ahora</button>
      <button class="btn ghost" data-act="logout">Cerrar sesión en este dispositivo</button></div>
      <p class="hint center">Se copia solo con cada cambio, cuando hay internet.</p>`, drawCloud);
  }
  sheet('Guardar en la nube', `<form class="form">
    <p class="muted">Entra con el mismo correo y contraseña de Mi Salud. Tus mascotas se copiarán a tu base privada, separadas de tus datos de salud.</p>
    ${field('Correo', text('email', '', 'type="email" required autocomplete="username"'))}
    ${field('Contraseña', text('password', '', 'type="password" required autocomplete="current-password"'))}
    <p id="loginErr" class="error" role="alert"></p>
    <div class="actions"><button class="btn primary" type="submit">Entrar</button></div></form>`, (root) => {
    const f = $('form', root);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('[type=submit]', f), err = $('#loginErr', root);
      btn.disabled = true; btn.textContent = 'Entrando…'; err.textContent = '';
      try {
        await login(f.elements.email.value.trim(), f.elements.password.value);
        syncNow();
        if (f.isConnected) cloudSheet();
      } catch (x) { err.textContent = x.message; btn.disabled = false; btn.textContent = 'Entrar'; }
    };
  });
}
async function onSynced(changed) {
  if (changed) {
    await load();
    if (!$('#sheet').hidden) stale = true;
    else if (document.activeElement?.id === 'histQ') $('#histOut').innerHTML = histResults();
    else render();
  } else if (cloud.expired && tab === 'inicio' && $('#sheet').hidden) render(); // mostrar el aviso
  drawCloud();
}

/* ---------- Ajustes y respaldo ---------- */
function settingsSheet() {
  sheet('Ajustes', `<fieldset class="unit"><legend>Mostrar el peso en</legend>${radios('unit', [['kg', 'Kilos'], ['lb', 'Libras']], unit())}</fieldset><div class="btn-list">
    <button class="btn" data-act="cloud">${icon('cloud')}<span>${cloud.on ? 'Copia en la nube' : 'Guardar en la nube'}<small>${cloud.on ? 'Activada' : cloud.expired ? 'Tu sesión venció' : 'Para no perder tus datos y verlos en otro dispositivo'}</small></span></button>
    <button class="btn" data-act="ics">${icon('cal')} Agregar fechas a mi calendario</button>
    <button class="btn" data-act="backup">${icon('box')}<span>Exportar respaldo${S.prefs.lastBackup ? `<small>Último: ${fmtDate(ymd(new Date(S.prefs.lastBackup)))}</small>` : ''}</span></button>
    <label class="btn">${icon('file')}<span id="importLbl">Importar respaldo</span><input type="file" class="file" accept="application/json,.json"></label>
    <div id="importOk"></div>
    <button class="btn ghost danger" data-act="del">Borrar todos los datos${cloud.on ? ' (también en la nube)' : ''}</button></div>
    <p class="hint center">El calendario del teléfono avisa aunque esta app esté cerrada.<br>${cloud.on ? 'Tus datos se guardan aquí y en tu nube privada.' : 'Tus datos se guardan solo en este dispositivo.'}</p>`, (root) => {
    $('.file', root).onchange = async (e) => {
      const file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      try {
        const data = readBackup(await file.text());
        $('#importOk', root).innerHTML = `<div class="confirm"><p>El respaldo tiene ${plural(data.pets.length, 'mascota')} y ${plural(data.records.length, 'registro')}. <b>Reemplazará lo que hay ahora${cloud.on ? ', también en la nube' : ''}.</b></p><button class="btn primary block">Reemplazar mis datos</button></div>`;
        $('#importOk button', root).onclick = async () => { await replaceData(data); toast('Respaldo importado'); };
      } catch (err) { toast(err.message); }
    };
    $('.unit', root).onchange = async (e) => { await savePrefs({ unit: e.target.value }); render(); };
    ctx.warn = '¿Borrar TODO? Toca otra vez';
    ctx.onDelete = async () => { await replaceData({}); toast('Datos borrados'); };
  });
}
async function replaceData(data) {
  const inCloud = cloud.on;
  await db.replaceAll(data, inCloud);
  if (!inCloud) resetSync();
  await load(); Object.assign(hist, { q: '', pet: '' }); closeSheet(); go('inicio');
}
function readBackup(txt) {
  let d;
  try { d = JSON.parse(txt); } catch { throw new Error('Ese archivo no es un respaldo'); }
  if (d?.app !== 'mis-mascotas') throw new Error('Ese archivo no es un respaldo de Mis Mascotas');
  const ok = STORES.every((s) => Array.isArray(d[s]) && d[s].every((r) => typeof r?.id === 'string'))
    && d.pets.every((p) => typeof p.name === 'string' && (!p.photo || /^data:image\//.test(p.photo)))
    && d.records.every((r) => KINDS[r.kind] && /^\d{4}-\d\d-\d\d$/.test(r.date) && (r.kind !== 'despara' || TYPES[r.type]));
  if (!ok) throw new Error('El respaldo está dañado o incompleto');
  return d;
}
async function exportBackup() {
  const data = { app: 'mis-mascotas', version: 1, exportedAt: new Date().toISOString() };
  for (const s of STORES) data[s] = await db.all(s);
  download(`mis-mascotas-respaldo-${today()}.json`, JSON.stringify(data), 'application/json');
  await savePrefs({ lastBackup: Date.now() });
  closeSheet(); toast('Respaldo descargado'); render();
}

/* =========================================================
   Eventos globales
   ========================================================= */
const ACTS = {
  tab: (d) => { closeSheet(); go(d.tab); },
  back: () => go('mascotas'),
  close: () => closeSheet(),
  backdrop: () => (ctx.dirty ? toast('Guarda los cambios o cierra con la X') : closeSheet()),
  settings: settingsSheet,
  add: () => (tab === 'vets' ? vetForm() : tab === 'mascotas' && !petId ? petForm() : activePets().length || petId ? addChooser() : petForm()),
  new: (d) => recordForm(d.kind),
  edit: (d) => { const r = S.records.find((x) => x.id === d.id); recordForm(r.kind, r); },
  repeat: (d) => { const r = S.records.find((x) => x.id === d.id); recordForm(r.kind, null, { petId: r.petId, name: r.name, type: r.type, vet: r.vet }); },
  pet: (d) => go('mascotas', d.id),
  'new-pet': () => petForm(),
  'edit-pet': (d) => petForm(pet(d.id)),
  archive: () => ctx.onArchive(),
  'pet-hist': (d) => { Object.assign(hist, { q: '', pet: d.id, limit: 40 }); go('historial'); },
  'hist-pet': (d) => { hist.pet = d.id; hist.limit = 40; render(); },
  'hist-more': () => { hist.limit += 40; $('#histOut').innerHTML = histResults(); },
  'new-vet': () => vetForm(),
  'edit-vet': (d) => vetForm(S.vets.find((v) => v.id === d.id)),
  later: () => { showLater = true; render(); },
  cloud: cloudSheet,
  sync: () => { syncNow(); drawCloud(); },
  logout: async () => { await logout(); closeSheet(); render(); toast('Sesión cerrada. Tus datos siguen en este dispositivo'); },
  ics: exportIcs,
  backup: exportBackup,
  del: (d, el) => {
    if (d.armed) return ctx.onDelete();
    const label = el.textContent;
    d.armed = '1'; el.textContent = ctx.warn || '¿Seguro? Toca otra vez';
    setTimeout(() => { delete d.armed; el.textContent = label; }, 4000);
  },
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el) return ACTS[el.dataset.act](el.dataset, el);
});
document.addEventListener('input', (e) => {
  if (e.target.id !== 'histQ') return;
  hist.q = e.target.value; hist.limit = 40;
  $('#histOut').innerHTML = histResults();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) ACTS.backdrop(); });
addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast('Algo falló y no se guardó. Inténtalo de nuevo'); });

/* =========================================================
   Inicio
   ========================================================= */
$('#tabs').innerHTML = TABS.map(([k, l, ic]) => `<button data-act="tab" data-tab="${k}">${icon(ic)}<span>${l}</span></button>`).join('');
$('#settingsBtn').innerHTML = icon('gear');
$('#backBtn').innerHTML = icon('left');
$('#fab').innerHTML = icon('plus', 26);

await load();
render();
startSync(onSynced);
// Al volver a la app puede haber cambiado el día.
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#sheet').hidden && document.activeElement?.id !== 'histQ') render(); });

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
navigator.storage?.persist?.();
