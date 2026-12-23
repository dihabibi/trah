// Data keluarga: orang + pernikahan. Semua fungsi di sini murni (tidak mengubah state lama).
//   people[id] = { id, n: nama, g: 'L'|'P'|null, b: {y,m,d}|null, dead, d: {y,m,d}|null, pl: tempat lahir, ph: foto, pu: id pernikahan orang tua, s: cerita[], at }
//   unions[id] = { id, a: orang|null, b: orang|null, y: tahun menikah }

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const emptyState = () => ({ v: 1, me: null, view: null, people: {}, unions: {}, set: { pal: null, istilah: 'jawa', backup: null } });

export const shortName = n => {
  const w = String(n || '?').trim().split(/\s+/);
  return w.find(x => !x.endsWith('.') && !/^(h|hj|dr|drs|ir|kh|mbah)$/i.test(x)) || w[0];
};

const dnum = b => (b && b.y ? b.y * 10000 + (b.m || 0) * 100 + (b.d || 0) : null);
export const cmpBirth = (a, b) => (dnum(a.b) ?? 1e9) - (dnum(b.b) ?? 1e9) || a.at - b.at;
const older = (a, b) => { const x = dnum(a && a.b), y = dnum(b && b.b); return x == null || y == null || x === y ? null : x < y; };

export const unionsOf = (st, id) => Object.values(st.unions).filter(u => u.a === id || u.b === id);
export const other = (u, id) => (u.a === id ? u.b : u.a);
export const partners = (st, id) => unionsOf(st, id).map(u => other(u, id)).filter(Boolean);
export const kidsOf = (st, uid) => Object.values(st.people).filter(p => p.pu === uid).sort(cmpBirth);
export const kids = (st, id) => unionsOf(st, id).flatMap(u => kidsOf(st, u.id)).sort(cmpBirth);
export const parents = (st, id) => { const u = st.unions[st.people[id].pu]; return u ? [u.a, u.b].filter(Boolean) : []; };
export const siblings = (st, id) => (st.people[id].pu ? kidsOf(st, st.people[id].pu).filter(p => p.id !== id) : []);

/* ---------- Sebutan, dihitung terhadap "kamu" ---------- */
const upCache = new WeakMap();
function upOf(st, id) { // semua leluhur: id -> { k: jarak, via: anak di jalur itu }
  let c = upCache.get(st); if (!c) upCache.set(st, (c = {}));
  if (c[id]) return c[id];
  const m = { [id]: { k: 0, via: null } }, q = [id];
  while (q.length) { const x = q.shift(); for (const p of parents(st, x)) if (!m[p]) { m[p] = { k: m[x].k + 1, via: x }; q.push(p); } }
  return (c[id] = m);
}
function blood(st, from, id) { // hubungan darah: k naik dari `from`, d turun ke `id`
  const A = upOf(st, from), B = upOf(st, id); let r = null;
  for (const x in A) if (B[x] && (!r || A[x].k + B[x].k < r.k + r.d)) r = { k: A[x].k, d: B[x].k, mine: A[x].via, theirs: B[x].via };
  return r;
}
const by = (g, l, p, x) => (g === 'L' ? l : g === 'P' ? p : x);
function label(st, r, g, spouse) {
  const jw = st.set.istilah !== 'umum', { k, d } = r;
  if (d === 0) {
    if (k === 0) return spouse ? by(g, 'Suami', 'Istri', 'Pasangan') : 'Kamu';
    const t = spouse ? ' tiri' : '';
    if (k === 1) return by(g, 'Bapak', 'Ibu', 'Orang tua') + t;
    if (k === 2) return by(g, 'Kakek', 'Nenek', 'Kakek atau nenek') + t;
    return k === 3 ? 'Buyut' : 'Leluhur';
  }
  if (k === 0) return spouse ? (d === 1 ? 'Menantu' : 'Kerabat') : ['', 'Anak', 'Cucu', 'Cicit'][d] || 'Keturunan';
  if (k === 1 && d === 1) return spouse ? 'Ipar' : r.old == null ? 'Saudara' : r.old ? 'Kakak' : 'Adik';
  if (k === 1) return spouse || d > 2 ? 'Kerabat' : 'Keponakan';
  if (k === 2 && d === 1) {
    if (!jw || r.old == null || !g) return by(g, 'Paman', 'Bibi', 'Paman atau bibi');
    return r.old ? by(g, 'Pakde', 'Bude') : by(g, 'Paklik', 'Bulik');
  }
  return k === 2 && d === 2 && !spouse ? 'Sepupu' : 'Kerabat';
}
const relCache = new WeakMap();
export function rel(st, id) {
  let c = relCache.get(st); if (!c) relCache.set(st, (c = {}));
  return c[id] || (c[id] = relRaw(st, id));
}
function relRaw(st, id) {
  const me = st.me, p = st.people[id]; if (!me || !p) return '';
  const withAge = r => ({ ...r, old: r.mine && r.theirs ? older(st.people[r.theirs], st.people[r.mine]) : null });
  const r = blood(st, me, id); if (r) return label(st, withAge(r), p.g, false);
  let best = null;
  for (const q of partners(st, id)) { const x = blood(st, me, q); if (x && (!best || x.k + x.d < best.k + best.d)) best = x; }
  if (best) return label(st, withAge(best), p.g, true);
  for (const w of partners(st, me)) {
    const x = blood(st, w, id); if (!x) continue;
    if (x.d === 0 && x.k === 1) return by(p.g, 'Bapak mertua', 'Ibu mertua', 'Mertua');
    if (x.d === 0 && x.k === 2) return by(p.g, 'Kakek', 'Nenek', 'Kakek atau nenek') + ' ' + by(st.people[w].g, 'suami', 'istri', 'pasangan');
    if (x.k === 1 && x.d === 1) return 'Ipar';
    if (x.k === 1 && x.d === 2) return 'Keponakan';
    return 'Kerabat ' + by(st.people[w].g, 'suami', 'istri', 'pasangan');
  }
  for (const k of kids(st, id)) for (const w of partners(st, k.id)) { const x = blood(st, me, w); if (x && x.k === 0 && x.d === 1) return 'Besan'; }
  return 'Kerabat';
}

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
export const trahName = (st, id) => 'Trah ' + shortName(st.people[id].n);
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
  const n = shortName(st.people[id].n);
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
  return [{ ...st, people, unions }, nid];
}
export const patchPerson = (st, id, d) => ({ ...st, people: { ...st.people, [id]: { ...st.people[id], ...d } } });
export const patchUnion = (st, id, d) => ({ ...st, unions: { ...st.unions, [id]: { ...st.unions[id], ...d } } });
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
  for (const u of unionsOf(st, id)) if (u.y && other(u, id)) l.push({ k: 'w' + u.id, y: u.y, o: u.y * 10000, t: 'Menikah dengan ' + shortName(st.people[other(u, id)].n), x: '', who: [u.a, u.b] });
  for (const s of p.s) l.push({ k: s.id, y: s.y, o: s.y * 10000 + 1, t: s.t, x: s.x || '', who: [id], story: s });
  if (p.dead && p.d?.y) { const a = age(p); l.push({ k: 'd', y: p.d.y, o: dnum(p.d) + 0.5, t: a == null ? 'Wafat' : `Wafat di usia ${a} tahun`, x: dayMonth(p.d), who: [id] }); }
  return l.sort((a, b) => a.o - b.o);
}
export function history(st) {
  const l = [], seen = new Set();
  for (const p of Object.values(st.people)) for (const e of lifeOf(st, p.id)) {
    const key = e.k[0] === 'w' ? e.k : p.id + e.k; if (seen.has(key)) continue; seen.add(key);
    const n = shortName(p.n);
    if (e.k === 'b') l.push({ ...e, key, t: n + ' lahir', x: [e.x, p.pl].filter(Boolean).join(', ') });
    else if (e.k === 'd') { const a = age(p); l.push({ ...e, key, t: n + ' wafat', x: a == null ? e.x : `Usia ${a} tahun` }); } else if (e.k[0] === 'w') l.push({ ...e, key, t: `${shortName(st.people[e.who[0]].n)} & ${shortName(st.people[e.who[1]].n)} menikah` });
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
  for (const [id, u] of Object.entries(s.unions)) unions[id] = { id, a: s.people[u.a] ? u.a : null, b: s.people[u.b] ? u.b : null, y: Number.isInteger(u.y) ? u.y : null };
  for (const [id, p] of Object.entries(s.people)) people[id] = { id, n: str(p.n, 60) || '?', g: p.g === 'L' || p.g === 'P' ? p.g : null, b: date(p.b), dead: !!p.dead, d: date(p.d), pl: str(p.pl, 60), ph: typeof p.ph === 'string' && p.ph.startsWith('data:image/') ? p.ph : null, pu: unions[p.pu] ? p.pu : null, s: (Array.isArray(p.s) ? p.s : []).filter(x => x && Number.isInteger(x.y) && x.t).map(x => ({ id: String(x.id || newId()), y: x.y, t: str(x.t, 120), x: str(x.x, 600) })), at: +p.at || 0 };
  return { ...emptyState(), me: s.me, view: people[s.view] ? s.view : null, people, unions, set: { ...emptyState().set, ...(s.set || {}) } };
}
