// Catatan perubahan: ambil, batalkan, dan ubah jadi kalimat. Bentuk before dan after dijelaskan di 0003_catatan.sql.
import { dayMonth, shortName } from '../data/kin';

const COLS = 'id,at,by,by_name,kind,ref,op,before,after,undone';
// Pesan dari fungsi database (kode P0001) sudah siap ditampilkan, sisanya diganti kalimat yang bisa dipahami.
const fail = (e, alt) => new Error(e.code === 'P0001' && e.message ? e.message : /^PGRST30/.test(e.code || '') || e.code === '42501' ? 'Kamu perlu masuk lagi untuk melihat atau membatalkan perubahan.' : alt);

export const historyApi = client => ({
  // before = id catatan terakhir yang sudah dimuat. Terbaru dulu.
  async changes(treeId, { before, limit = 30 } = {}) {
    let q = client.from('changes').select(COLS).eq('tree_id', treeId).order('id', { ascending: false }).limit(limit);
    if (before != null) q = q.lt('id', before);
    const { data, error } = await q; if (error) throw fail(error, 'Catatan perubahan belum bisa dimuat. Periksa internetmu, lalu coba lagi.');
    return data || [];
  },
  async undo(changeId) {
    const { error } = await client.rpc('undo_change', { p_id: changeId }); if (error) throw fail(error, 'Belum bisa dibatalkan. Periksa internetmu, lalu coba lagi.');
  },
});

/* ---------- Bahan kalimat ---------- */
const GONE = 'orang yang sudah dihapus';
const nick = p => (p && ((p.k && String(p.k).trim()) || (p.n && shortName(p.n)))) || '';
const and = l => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' dan ' + l[l.length - 1]);
const cap = s => s && s[0].toUpperCase() + s.slice(1);
const date = b => (b && b.y ? [dayMonth(b), b.y].filter(Boolean).join(' ') : '');
const full = b => !!(b && b.m);
const sex = g => (g === 'L' ? 'Laki-laki' : g === 'P' ? 'Perempuan' : '');
const life = p => (!p || !p.dead ? '' : p.d && p.d.y ? 'Wafat ' + date(p.d) : 'Sudah wafat');
const face = p => (p && p._ && p._.ph) || '';
const nameOf = (c, st, id) => nick(((c.after && c.after._ && c.after._.n) || {})[id]) || nick(st && st.people && st.people[id]) || GONE;
const parentsOf = (st, uid) => { const u = uid && st && st.unions && st.unions[uid]; return u ? [u.a, u.b].map(x => nick(x && st.people[x])).filter(Boolean) : []; };
const pair = (c, st, u) => [u && u.a, u && u.b].filter(Boolean).map(x => nameOf(c, st, x));
const turn = (c, st, u) => (Array.isArray(u && u.o) ? u.o.map(x => nick(st && st.people && st.people[x])).filter(Boolean).join(', ') : ''); // urutan anak, tertua dulu
const txt = s => String(s || '').trim();
const story = s => [s.y, s.t].filter(Boolean).join(', ');

// Apa saja yang berbeda antara before dan after seseorang. a = sebelum, b = sesudah, kosong = belum diisi.
function diffPerson(c, st) {
  const p = c.before || {}, q = c.after || {}, l = [], put = (k, noun, label, a, b, x) => { if (a !== b) l.push({ k, noun, label, a, b, ...x }); };
  put('n', 'nama', 'Nama lengkap', txt(p.n), txt(q.n));
  put('k', 'nama panggilan', 'Nama panggilan', txt(p.k), txt(q.k));
  put('g', 'jenis kelamin', 'Jenis kelamin', sex(p.g), sex(q.g));
  const part = (x, y) => (full(x) || full(y) ? 'tanggal' : 'tahun');
  put('b', part(p.b, q.b) + ' lahir', 'Lahir', date(p.b), date(q.b));
  put('pl', 'tempat lahir', 'Tempat lahir', txt(p.pl), txt(q.pl));
  put('d', p.dead && q.dead ? part(p.d, q.d) + ' wafat' : 'status wafat', 'Wafat', life(p), life(q), { was: !!p.dead, is: !!q.dead });
  put('ph', 'foto', 'Foto', face(p), face(q), { src: p.ph || null });
  if ((p.pu || null) !== (q.pu || null)) l.push({ k: 'pu', noun: 'orang tua', label: 'Orang tua', a: and(parentsOf(st, p.pu)), b: and(parentsOf(st, q.pu)), was: !!p.pu, is: !!q.pu });
  const A = Object.fromEntries((p.s || []).map(s => [s.id, s])), B = Object.fromEntries((q.s || []).map(s => [s.id, s])), same = (x, y) => x.y === y.y && x.t === y.t && (x.x || '') === (y.x || '');
  const add = Object.values(B).filter(s => !A[s.id]), del = Object.values(A).filter(s => !B[s.id]), mod = Object.values(B).filter(s => A[s.id] && !same(A[s.id], s)).map(s => [A[s.id], s]);
  if (add.length + del.length + mod.length) l.push({ k: 's', noun: 'cerita', label: 'Cerita', a: '', b: '', add, del, mod });
  // Nama panggilan yang cuma terisi otomatis dari nama depan tidak perlu disebut kalau ada perubahan lain.
  return l.length > 1 && !txt(p.k) && nick(p) === nick(q) ? l.filter(d => d.k !== 'k') : l;
}

// Isi rincian di layar catatan: [{ k, label, a, b, src?, long? }]. a null = barisnya baru ada, b null = barisnya dihapus.
export function rows(c, st) {
  const one = c.op === 'add' || c.op === 'restore' ? 'b' : c.op === 'delete' ? 'a' : null, src = one && { ...c, before: one === 'a' ? c.before : null, after: one === 'a' ? null : c.after };
  const shape = l => (one ? l.map(d => ({ ...d, [one === 'a' ? 'b' : 'a']: null })) : l);
  if (c.kind === 'union') {
    const u = c.before || {}, w = c.after || {}, nm = x => and(pair(c, st, x)), l = [{ k: 'u', label: 'Pasangan', a: nm(u), b: nm(w) }, { k: 'y', label: 'Tahun menikah', a: txt(u.y), b: txt(w.y) }, { k: 'o', label: 'Urutan anak', a: turn(c, st, u), b: turn(c, st, w) }];
    return one ? shape(l).filter(d => d[one]) : l.filter(d => d.a !== d.b);
  }
  const l = diffPerson(one ? src : c, st).flatMap(d => (d.k === 'd' ? [{ ...d, a: d.a.replace(/^Wafat /, ''), b: d.b.replace(/^Wafat /, '') }] : d.k !== 's' ? [d] : [
    ...d.add.map(s => ({ k: 's' + s.id, label: 'Cerita', a: '', b: story(s), long: [null, s.x] })), ...d.mod.map(([x, y]) => ({ k: 's' + y.id, label: 'Cerita', a: story(x), b: story(y), long: [x.x, y.x] })), ...d.del.map(s => ({ k: 's' + s.id, label: 'Cerita', a: story(s), b: '', long: [s.x, null] }))]));
  return shape(one ? l.filter(d => d[one]) : l);
}

/* ---------- Kalimat ---------- */
const chg = d => (d.a && d.b ? `${d.a} menjadi ${d.b}` : d.b || (d.a ? 'Sebelumnya ' + d.a : ''));
const back = d => (d.a && d.b ? `${d.a} kembali jadi ${d.b}` : d.b ? 'Kembali jadi ' + d.b : d.a ? 'Dikosongkan lagi, sebelumnya ' + d.a : '');
const tales = d => { const l = [[d.add, 'ditambah'], [d.del, 'dihapus'], [d.mod, 'diubah']].filter(x => x[0].length); return l.length > 1 ? and(l.map(([x, t]) => `${x.length} ${t}`)) : (d.add[0] || d.del[0] || (d.mod[0] && d.mod[0][1]) ? [...d.add, ...d.del, ...d.mod.map(m => m[1])].slice(0, 2).map(story).join('; ') : ''); };
const verb = d => (!d.a ? 'mengisi' : !d.b ? 'mengosongkan' : 'mengubah');

function onePerson(d, n) { // satu hal saja yang berubah
  if (d.k === 'ph') return [`${!d.a ? 'menambahkan' : !d.b ? 'menghapus' : 'mengganti'} foto ${n}`, ''];
  if (d.k === 'd' && d.was !== d.is) return d.is ? [`mencatat ${n} sudah wafat`, d.b === 'Sudah wafat' ? '' : d.b] : [`mencatat ${n} masih hidup`, d.a === 'Sudah wafat' ? '' : 'Sebelumnya ' + d.a.toLowerCase()];
  if (d.k === 'pu') return d.was && d.is ? [`mengganti orang tua ${n}`, chg(d)] : d.is ? [`mencatat orang tua ${n}`, d.b] : [`melepas ${n} dari orang tuanya`, d.a && 'Sebelumnya anak ' + d.a];
  if (d.k === 's') { const c = [d.add, d.del, d.mod].filter(x => x.length), m = c.length > 1 ? 0 : c[0].length; return [`${c.length > 1 || d.mod.length ? 'mengubah' : d.add.length ? 'menambahkan' : 'menghapus'} ${m > 1 ? m + ' ' : ''}cerita di ${n}`, tales(d)]; }
  const e = d.k === 'd' ? { ...d, a: d.a.replace('Wafat ', '').replace('Sudah wafat', ''), b: d.b.replace('Wafat ', '').replace('Sudah wafat', '') } : d;
  return [`${verb(e)} ${d.noun} ${n}`, chg(e)];
}
const brief = d => (d.k === 'ph' ? (!d.a ? 'foto ditambahkan' : !d.b ? 'foto dihapus' : 'foto diganti') : d.k === 's' ? 'cerita ' + tales(d) : d.k === 'pu' && !d.a && !d.b ? 'orang tua diubah' : chg(d));
const about = (p, st) => { const o = parentsOf(st, p.pu); return [o.length ? 'Anak ' + and(o) : '', p.b && p.b.y ? (o.length ? 'lahir ' : 'Lahir ') + date(p.b) : ''].filter(Boolean).join(', '); };

function person(c, st, undo) {
  const p = c.op === 'delete' ? c.before || c.after || {} : c.after || {}, n = nick(p) || GONE;
  if (c.op === 'add') return [`menambahkan ${n}`, about(p, st)];
  if (c.op === 'delete') return [undo ? `membatalkan penambahan ${n}` : `menghapus ${n}`, about(p, st)];
  if (c.op === 'restore') return [undo ? `membatalkan penghapusan ${n}` : `mengembalikan ${n}`, about(p, st)];
  const l = diffPerson(c, st), m = l.some(d => d.k === 'n' || d.k === 'k') ? nick(c.before) || n : n; // ganti nama: sebut nama lamanya
  if (!l.length) return [`mengubah data ${n}`, ''];
  if (undo) return [`membatalkan perubahan ${l.length > 2 ? l.length + ' data' : and(l.map(d => d.noun))} ${m}`, l.length > 1 ? cap(and(l.map(d => d.noun))) : l[0].k === 'ph' ? '' : l[0].k === 's' ? tales(l[0]) : back(l[0])];
  if (l.length === 1) return onePerson(l[0], m);
  if (l.length > 2) return [`mengubah ${l.length} data ${m}`, cap(and(l.map(d => d.noun)))];
  return [`${l.every(d => !d.a && d.k !== 's' && d.k !== 'pu') ? 'mengisi' : 'mengubah'} ${and(l.map(d => d.noun))} ${m}`, cap(l.map(brief).filter(Boolean).join('; '))];
}
function union(c, st, undo) {
  const u = c.before || {}, w = c.after || {}, now = c.op === 'delete' ? u : w, who = pair(c, st, now), both = who.length > 1, what = both ? `pasangan ${and(who)}` : who.length ? `keluarga ${who[0]}` : 'sebuah keluarga';
  const wed = now.y ? 'Menikah tahun ' + now.y : both ? '' : 'Pasangannya belum diisi', note = both ? `mencatat ${and(who)} sebagai pasangan` : `mencatat ${what}`;
  if (c.op === 'add') return [note, wed];
  if (c.op === 'delete') return [`${undo ? 'membatalkan' : 'menghapus'} catatan ${what}`, now.y ? wed : ''];
  if (c.op === 'restore') return [`mengembalikan catatan ${what}`, now.y ? wed : ''];
  const A = [u.a, u.b].filter(Boolean), B = [w.a, w.b].filter(Boolean), nm = x => nameOf(c, st, x), out = A.filter(x => !B.includes(x)).map(nm), into = B.filter(x => !A.includes(x)).map(nm), stay = B.filter(x => A.includes(x)).map(nm);
  if (into.length && out.length) return [stay.length ? `mengganti pasangan ${and(stay)}` : 'mengganti pasangan', `${and(out)} menjadi ${and(into)}`];
  if (into.length) return undo && stay.length ? [`mengembalikan ${and(into)} sebagai pasangan ${and(stay)}`, ''] : [note, wed];
  if (out.length) return [stay.length ? `${undo ? 'membatalkan catatan' : 'mengosongkan'} pasangan ${and(stay)}` : `mengosongkan keluarga ${and(out)}`, 'Sebelumnya ' + and(out)];
  const d = { a: txt(u.y), b: txt(w.y) };
  if (d.a === d.b && String(u.o || '') !== String(w.o || '')) return [`${undo ? 'membatalkan perubahan' : 'mengatur'} urutan anak ${and(who)}`, turn(c, st, w)];
  if (d.a === d.b) return [`mengubah catatan ${what}`, ''];
  return undo ? [`membatalkan perubahan tahun menikah ${and(who)}`, back(d)] : [`${verb(d)} tahun menikah ${and(who)}`, chg(d)];
}

// Foto sesudah perubahan c tidak ikut dicatat: ada di foto lama catatan berikutnya, atau di orangnya sekarang. list = terbaru dulu.
export function photoAfter(c, list, st) {
  for (let i = list.findIndex(x => x.id === c.id) - 1; i >= 0; i--) { const x = list[i]; if (x.kind === 'person' && x.ref === c.ref && x.before && face(x.before) !== face(x.after)) return x.before.ph || null; }
  const p = st && st.people && st.people[c.ref]; return (p && p.ph) || null;
}
export const undoOf = c => (c.after && c.after._ && c.after._.undo) || null; // id catatan yang dibatalkan oleh catatan ini
export function describe(change, st) {
  const [t, detail] = (change.kind === 'union' ? union : person)(change, st, !!undoOf(change));
  return { title: `${change.by_name ? shortName(change.by_name) : 'Seseorang'} ${t}`, detail: detail || '' };
}
