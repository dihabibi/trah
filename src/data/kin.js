// Data keluarga: orang + pernikahan. Semua fungsi di sini murni (tidak mengubah state lama).
//   people[id] = { id, n: nama lengkap, k: nama panggilan, g: 'L'|'P'|null, b: {y,m,d}|null, dead, d: {y,m,d}|null, pl: tempat lahir, ph: foto, pu: id pernikahan orang tua, s: cerita[], at }
//   unions[id] = { id, a: orang|null, b: orang|null, y: tahun menikah, o: [id anak] yang urutan lahirnya sudah dipastikan, tertua dulu }

import { mainName } from './nick';
import { kataOf, pilih as by } from './kata';

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const emptyState = () => ({ v: 1, me: null, view: null, people: {}, unions: {}, set: { pal: null, backup: null } });

// "iqbal bin ahmad" -> "Iqbal bin Ahmad". Kata yang sudah memakai huruf besar dibiarkan.
export const rapi = s => String(s || '').trim().replace(/\s+/g, ' ').split(' ').map((w, i) => (w !== w.toLowerCase() || (i && /^(bin|binti|van|der|den|alias)$/.test(w)) ? w : /^(dki|diy|ntb|ntt)$/.test(w) ? w.toUpperCase() : w.replace(/(^|[-.(])([a-z\u00e0-\u00ff])/g, (_, a, b) => a + b.toUpperCase()))).join(' ');
export const shortName = n => mainName(n) || '?';
export const nick = p => (p && (p.k || shortName(p.n))) || '?'; // nama panggilan, dipakai di pohon dan riwayat

const dnum = b => (b && b.y ? b.y * 10000 + (b.m || 0) * 100 + (b.d || 0) : null);
export const cmpBirth = (a, b) => (dnum(a.b) ?? 1e9) - (dnum(b.b) ?? 1e9) || a.at - b.at;
// Siapa lahir lebih dulu menurut tanggalnya. 0 = tidak bisa dipastikan (kosong, kembar, atau cuma tahunnya yang sama).
export const byDate = (a, b) => { const x = a && a.b, y = b && b.b; return !x?.y || !y?.y ? 0 : x.y - y.y || (x.m && y.m ? x.m - y.m || (x.d && y.d ? x.d - y.d : 0) : 0); };
// Urutan anak dalam satu keluarga: ikut `o` yang diatur sendiri. Tanggal lahir selalu menang kalau dua-duanya jelas.
export function arrange(list, o) {
  const at = new Map((o || []).map((id, i) => [id, i])), r = list.filter(p => at.has(p.id)).sort((a, b) => at.get(a.id) - at.get(b.id)), slot = [];
  r.forEach((p, i) => p.b?.y && slot.push(i)); const d = slot.map(i => r[i]).sort(byDate); slot.forEach((i, j) => { r[i] = d[j]; });
  for (const p of list.filter(q => !at.has(q.id)).sort(cmpBirth)) { // belum diatur: disisipkan menurut tanggal, sisanya di belakang
    let i = p.b?.y ? r.findIndex(q => q.b?.y && cmpBirth(p, q) < 0) : -1; if (i < 0 && p.b?.y) i = r.findLastIndex ? r.findLastIndex(q => q.b?.y) + 1 : r.map(q => !!q.b?.y).lastIndexOf(true) + 1;
    r.splice(i < 0 || (!i && !r[0]?.b?.y) ? r.length : i, 0, p);
  }
  return r;
}

export const unionsOf = (st, id) => Object.values(st.unions).filter(u => u.a === id || u.b === id);
export const other = (u, id) => (u.a === id ? u.b : u.a);
export const partners = (st, id) => unionsOf(st, id).map(u => other(u, id)).filter(Boolean);
export const kidsOf = (st, uid) => arrange(Object.values(st.people).filter(p => p.pu === uid), st.unions[uid] && st.unions[uid].o);
export const kids = (st, id) => { const l = unionsOf(st, id).map(u => kidsOf(st, u.id)).filter(k => k.length); return l.length < 2 ? l[0] || [] : arrange(l.flat(), l.flat().map(p => p.id)); };
export const parents = (st, id) => { const u = st.unions[st.people[id].pu]; return u ? [u.a, u.b].filter(Boolean) : []; };
export const siblings = (st, id) => (st.people[id].pu ? kidsOf(st, st.people[id].pu).filter(p => p.id !== id) : []);

/* ---------- Kakak atau adik ---------- */
export function elder(st, a, b) { // a lebih tua dari b? null = belum diketahui
  const p = st.people[a], q = st.people[b]; if (!p || !q || a === b) return null; const d = byDate(p, q); if (d) return d < 0;
  const o = p.pu && p.pu === q.pu && st.unions[p.pu] && st.unions[p.pu].o; if (!o || !o.includes(a) || !o.includes(b)) return null;
  const l = kidsOf(st, p.pu).map(x => x.id); return l.indexOf(a) < l.indexOf(b);
}
export const unsure = (st, uid) => { const l = kidsOf(st, uid); return l.some((p, i) => l.some((q, j) => j > i && !byDate(p, q))); }; // ada yang urutannya tidak bisa dibaca dari tanggal
export const setOrder = (st, uid, ids) => { const s = patchUnion(st, uid, { o: ids }); return s === st ? st : patchUnion(s, uid, { o: kidsOf(s, uid).map(p => p.id) }); };
// Taruh `id` tepat sebelum (first) atau sesudah `ref`. Yang lain tidak ikut dipastikan.
export function place(st, uid, id, ref, first) {
  const u = st.unions[uid]; if (!u || !ref || id === ref || elder(st, id, ref) === first) return st;
  const l = kidsOf(st, uid).map(p => p.id), o = (u.o || []).filter(x => x !== id && l.includes(x));
  if (!o.includes(ref)) { const i = o.findIndex(x => l.indexOf(x) > l.indexOf(ref)); o.splice(i < 0 ? o.length : i, 0, ref); }
  o.splice(o.indexOf(ref) + (first ? 0 : 1), 0, id); return patchUnion(st, uid, { o });
}

/* ---------- Sebutan, dihitung terhadap "kamu" ---------- */
const upCache = new WeakMap();
function upOf(st, id) { // semua leluhur: id -> { k: jarak, via: anak di jalur itu }
  let c = upCache.get(st); if (!c) upCache.set(st, (c = {}));
  if (c[id]) return c[id];
  const m = { [id]: { k: 0, via: null } }, q = [id];
  while (q.length) { const x = q.shift(); for (const p of parents(st, x)) if (!m[p]) { m[p] = { k: m[x].k + 1, via: x }; q.push(p); } }
  return (c[id] = m);
}
export const lineOf = (st, id) => (st.people[id] ? upOf(st, id) : {}); // dirinya dan semua leluhurnya
function blood(st, from, id) { // hubungan darah: k naik dari `from`, d turun ke `id`
  const A = upOf(st, from), B = upOf(st, id); let r = null;
  for (const x in A) if (B[x] && (!r || A[x].k + B[x].k < r.k + r.d)) r = { k: A[x].k, d: B[x].k, mine: A[x].via, theirs: B[x].via };
  return r;
}
function label(st, r, g, spouse) {
  const K = kataOf(st.set), { k, d } = r;
  if (d === 0) {
    if (k === 0) return spouse ? by(g, K.suami, K.istri, 'Pasangan') : 'Kamu';
    const t = spouse ? ' tiri' : '';
    if (k === 1) return by(g, K.ayah, K.ibu, 'Orang tua') + t;
    if (k === 2) return by(g, K.kakek, K.nenek, `${K.kakek} atau ${K.nenek.toLowerCase()}`) + t;
    return k === 3 ? K.buyut : 'Leluhur';
  }
  if (k === 0) return spouse ? (d === 1 ? K.menantu : 'Kerabat') : ['', K.anak, K.cucu, K.cicit][d] || 'Keturunan';
  if (k === 1 && d === 1) return spouse ? K.ipar : r.old == null ? 'Saudara' : r.old ? by(g, K.kakakL, K.kakakP, 'Kakak') : K.adik;
  if (k === 1) return spouse || d > 2 ? 'Kerabat' : K.keponakan;
  if (k === 2 && d === 1) { // yang lebih tua dan lebih muda dari orang tua bisa punya sebutan berbeda
    const L = r.old == null ? (K.pamanTua === K.pamanMuda ? K.pamanTua : 'Paman') : r.old ? K.pamanTua : K.pamanMuda, P = r.old == null ? (K.bibiTua === K.bibiMuda ? K.bibiTua : 'Bibi') : r.old ? K.bibiTua : K.bibiMuda;
    return by(g, L, P, `${L} atau ${P.toLowerCase()}`);
  }
  return k === 2 && d === 2 && !spouse ? K.sepupu : 'Kerabat';
}
const relCache = new WeakMap();
export function rel(st, id) {
  let c = relCache.get(st); if (!c) relCache.set(st, (c = {}));
  return c[id] || (c[id] = relRaw(st, id));
}
function relRaw(st, id) {
  const me = st.me, p = st.people[id], K = kataOf(st.set); if (!me || !p) return ''; if (st.tamu && id === me) return 'Titik awal';
  const withAge = r => ({ ...r, old: r.mine && r.theirs ? elder(st, r.theirs, r.mine) : null });
  const r = blood(st, me, id); if (r) return label(st, withAge(r), p.g, false);
  let best = null;
  for (const q of partners(st, id)) { const x = blood(st, me, q); if (x && (!best || x.k + x.d < best.k + best.d)) best = x; }
  if (best) return label(st, withAge(best), p.g, true);
  for (const w of partners(st, me)) {
    const x = blood(st, w, id); if (!x) continue;
    if (x.d === 0 && x.k === 1) return by(p.g, K.mertuaL, K.mertuaP, 'Mertua');
    if (x.d === 0 && x.k === 2) return by(p.g, K.kakek, K.nenek, 'Kakek atau nenek') + ' ' + by(st.people[w].g, 'suami', 'istri', 'pasangan');
    if (x.k === 1 && x.d === 1) return K.ipar;
    if (x.k === 1 && x.d === 2) return K.keponakan;
    return 'Kerabat ' + by(st.people[w].g, 'suami', 'istri', 'pasangan');
  }
  for (const k of kids(st, id)) for (const w of partners(st, k.id)) { const x = blood(st, me, w); if (x && x.k === 0 && x.d === 1) return K.besan; }
  return 'Kerabat';
}

// Sebutan `id` dilihat dari orang lain (halaman detail)
export function relTo(st, from, id) { return rel(viewOf(st, from), id); }
const views = new WeakMap();
function viewOf(st, me) { let c = views.get(st); if (!c) views.set(st, (c = {})); return c[me] || (c[me] = { ...st, me }); }

/* ---------- Trah: satu pohon keturunan dari satu pasangan leluhur ---------- */
function groupHead(st, id) { // wakil dari pasangan paling atas
  const g = [id, ...partners(st, id).filter(q => !st.people[q].pu)];
  if (g.includes(st.me)) return st.me;
  return g.find(x => st.people[x].g === 'L') || g.sort((a, b) => st.people[a].at - st.people[b].at)[0];
}
export function climb(st, id) { // naik sampai leluhur teratas, lewat jalur bapak kalau keduanya ada
  const seen = new Set();
  while (!seen.has(id)) {
    seen.add(id); const ps = parents(st, id); if (!ps.length) break;
    id = ps.find(p => st.people[p].pu && st.people[p].g === 'L') || ps.find(p => st.people[p].pu) || ps.find(p => st.people[p].g === 'L') || ps[0];
  }
  return groupHead(st, id);
}
export function roots(st) {
  const r = new Set();
  for (const p of Object.values(st.people)) if (!p.pu && !partners(st, p.id).some(q => st.people[q].pu)) r.add(groupHead(st, p.id));
  return [...r];
}
export const rootOf = st => climb(st, st.view && st.people[st.view] ? st.view : st.me);
export const trahName = (st, id) => 'Trah ' + nick(st.people[id]);
export function units(st, root) { // tiap unit: satu orang sedarah + pasangannya
  const out = {}, order = [];
  const walk = (id, p, g) => {
    if (out[id]) return;
    const u = (out[id] = { id, p, g, sp: partners(st, id), kids: [] }); order.push(id);
    for (const k of kids(st, id)) if (!out[k.id]) { u.kids.push(k.id); walk(k.id, id, g + 1); }
  };
  walk(root, null, 0);
  return { map: out, order };
}
export const unitOf = (U, id) => (U.map[id] ? id : U.order.find(k => U.map[k].sp.includes(id)) || null);

/* ---------- Mengubah data ---------- */
export const KINDS = ['Orang tua', 'Pasangan', 'Anak', 'Saudara'];
export function whyNot(st, id, kind) {
  const n = nick(st.people[id]);
  if (kind === 'Orang tua' && parents(st, id).length > 1) return `Orang tua ${n} sudah lengkap.`;
  if (kind === 'Saudara' && !st.people[id].pu) return `Isi orang tua ${n} dulu, baru saudaranya.`;
  return '';
}
export function addPerson(st, id, kind, data, opt = {}) {
  const nid = opt.id || newId(), people = { ...st.people }, unions = { ...st.unions };
  const p = (people[nid] = { id: nid, n: '', g: null, b: null, dead: false, d: null, pl: '', ph: null, pu: null, s: [], at: Date.now(), ...data });
  if (kind === 'Orang tua') {
    const u = unions[people[id].pu];
    if (u) unions[u.id] = { ...u, [u.a ? 'b' : 'a']: nid };
    else { const uid = newId(); unions[uid] = { id: uid, a: nid, b: null, y: null }; people[id] = { ...people[id], pu: uid }; }
  } else if (kind === 'Pasangan') {
    const u = unionsOf(st, id).find(x => !other(x, id));
    if (u) unions[u.id] = { ...u, [u.a ? 'b' : 'a']: nid, y: opt.wed || u.y };
    else { const uid = newId(); unions[uid] = { id: uid, a: id, b: nid, y: opt.wed || null }; }
  } else if (kind === 'Anak') {
    const us = unionsOf(st, id); let u = us.find(x => x.id === opt.union) || us[us.length - 1];
    if (!u) { u = { id: newId(), a: id, b: null, y: null }; unions[u.id] = u; }
    p.pu = u.id;
  } else if (kind === 'Saudara') p.pu = people[id].pu;
  let s = { ...st, people, unions };
  if (opt.older != null && p.pu) { const l = kidsOf(s, p.pu).filter(x => x.id !== nid); s = place(s, p.pu, nid, kind === 'Saudara' ? id : (l[opt.older ? 0 : l.length - 1] || {}).id, opt.older); } // anak: paling tua atau paling muda
  return [s, nid];
}
export const patchPerson = (st, id, d) => (st.people[id] ? { ...st, people: { ...st.people, [id]: { ...st.people[id], ...d } } } : st);
// Pasang hanya yang berubah dari `from` ke `to` di atas `cur`. Yang sementara itu diubah saudara di baris lain tetap utuh.
export function rebase(cur, from, to) {
  if (cur === from) return to; const n = { ...cur }, has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  for (const tb of ['people', 'unions']) {
    const a = from[tb], b = to[tb]; if (a === b) continue; const o = (n[tb] = { ...cur[tb] });
    for (const id in b) if (b[id] !== a[id] && (!has(a, id) || has(o, id))) o[id] = b[id]; // yang sudah dihapus orang lain tidak dihidupkan lagi
    for (const id in a) if (!has(b, id)) delete o[id];
  }
  for (const k of ['view', 'me', 'set']) if (from[k] !== to[k]) n[k] = to[k];
  return n;
}
export const patchUnion = (st, id, d) => (st.unions[id] ? { ...st, unions: { ...st.unions, [id]: { ...st.unions[id], ...d } } } : st);
// Hapus hanya boleh kalau sisa keluarga tetap tersambung. Kembalikan null kalau tidak boleh.
export function removePerson(st, id) {
  if (id === st.me) return null;
  const people = { ...st.people }, unions = { ...st.unions }; delete people[id];
  for (const u of unionsOf(st, id)) {
    const n = { ...u, [u.a === id ? 'a' : 'b']: null };
    if (n.a || n.b) { unions[u.id] = n; if (!Object.values(people).some(p => p.pu === u.id)) delete unions[u.id]; } else {
      const k = Object.values(people).filter(p => p.pu === u.id); if (k.length > 1) return null;
      for (const x of k) people[x.id] = { ...x, pu: null };
      delete unions[u.id];
    }
  }
  const pu = st.people[id].pu; if (pu && unions[pu] && !(unions[pu].a && unions[pu].b) && !Object.values(people).some(p => p.pu === pu)) delete unions[pu];
  const next = { ...st, people, unions, view: st.view === id ? null : st.view }, seen = new Set([st.me]), q = [st.me];
  while (q.length) { const x = q.pop(); for (const y of [...parents(next, x), ...partners(next, x), ...kids(next, x).map(p => p.id), ...siblings(next, x).map(p => p.id)]) if (!seen.has(y)) { seen.add(y); q.push(y); } }
  return seen.size === Object.keys(people).length ? next : null;
}

/* ---------- Riwayat ---------- */
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const dayMonth = b => (b && b.m ? (b.d ? b.d + ' ' : '') + BLN[b.m - 1] : '');
export function age(p) {
  if (!p.b?.y || !p.d?.y) return null;
  let a = p.d.y - p.b.y; if (p.b.m && p.d.m && (p.d.m < p.b.m || (p.d.m === p.b.m && p.b.d && p.d.d && p.d.d < p.b.d))) a--;
  return a >= 0 ? a : null;
}
export function lifeOf(st, id) {
  const p = st.people[id], l = [];
  if (p.b?.y) l.push({ k: 'b', y: p.b.y, o: dnum(p.b), t: 'Lahir' + (p.pl ? ' di ' + p.pl : ''), x: dayMonth(p.b), who: [id] });
  for (const u of unionsOf(st, id)) if (u.y && other(u, id)) l.push({ k: 'w' + u.id, y: u.y, o: u.y * 10000, t: 'Menikah dengan ' + nick(st.people[other(u, id)]), x: '', who: [u.a, u.b] });
  for (const s of p.s) l.push({ k: s.id, y: s.y, o: s.y * 10000 + 1, t: s.t, x: s.x || '', who: [id], story: s });
  if (p.dead && p.d?.y) { const a = age(p); l.push({ k: 'd', y: p.d.y, o: dnum(p.d) + 0.5, t: a == null ? 'Wafat' : `Wafat di usia ${a} tahun`, x: dayMonth(p.d), who: [id] }); }
  return l.sort((a, b) => a.o - b.o);
}
export function history(st) {
  const l = [], seen = new Set();
  for (const p of Object.values(st.people)) for (const e of lifeOf(st, p.id)) {
    const key = e.k[0] === 'w' ? e.k : p.id + e.k; if (seen.has(key)) continue; seen.add(key);
    const n = nick(p);
    if (e.k === 'b') l.push({ ...e, key, t: n + ' lahir', x: [e.x, p.pl].filter(Boolean).join(', ') });
    else if (e.k === 'd') { const a = age(p); l.push({ ...e, key, t: n + ' wafat', x: a == null ? e.x : `Usia ${a} tahun` }); } else if (e.k[0] === 'w') l.push({ ...e, key, t: `${nick(st.people[e.who[0]])} & ${nick(st.people[e.who[1]])} menikah` });
    else l.push({ ...e, key });
  }
  return l.sort((a, b) => a.o - b.o);
}

/* ---------- Periksa file cadangan ---------- */
export function parseBackup(text) {
  let j; try { j = JSON.parse(text); } catch { return null; }
  const s = j && j.app === 'trah' ? j.data : null;
  if (!s || typeof s.people !== 'object' || typeof s.unions !== 'object' || !s.people[s.me]) return null;
  const people = {}, unions = {}, str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
  const date = b => (b && Number.isInteger(b.y) ? { y: b.y, m: Number.isInteger(b.m) ? b.m : null, d: Number.isInteger(b.d) ? b.d : null } : null);
  for (const [id, u] of Object.entries(s.unions)) unions[id] = { id, a: s.people[u.a] ? u.a : null, b: s.people[u.b] ? u.b : null, y: Number.isInteger(u.y) ? u.y : null, ...(Array.isArray(u.o) ? { o: u.o.filter(x => typeof x === 'string' && s.people[x]) } : {}) };
  for (const [id, p] of Object.entries(s.people)) people[id] = { id, n: rapi(str(p.n, 60)) || '?', ...(p.k ? { k: rapi(str(p.k, 24)) } : {}), g: p.g === 'L' || p.g === 'P' ? p.g : null, b: date(p.b), dead: !!p.dead, d: date(p.d), pl: str(p.pl, 60), ph: typeof p.ph === 'string' && p.ph.startsWith('data:image/') ? p.ph : null, pu: unions[p.pu] ? p.pu : null, s: (Array.isArray(p.s) ? p.s : []).filter(x => x && Number.isInteger(x.y) && x.t).map(x => ({ id: String(x.id || newId()), y: x.y, t: str(x.t, 120), x: str(x.x, 600) })), at: +p.at || 0 };
  return { ...emptyState(), me: s.me, view: people[s.view] ? s.view : null, people, unions, set: { ...emptyState().set, ...(s.set || {}) } };
}
