// Menyamakan data di perangkat dengan data online. Tidak ada jaringan di sini, semuanya lewat `api`.
//
// Cara kerjanya: untuk tiap baris disimpan sidik jari versi server yang terakhir diketahui (`base`).
// Baris di perangkat yang sidik jarinya beda berarti belum terkirim. Antreannya ikut disimpan sebagai daftar
// sidik jari saja, isinya tetap di data pohon. Kalau setelah aplikasi dibuka ada baris yang beda tapi tidak
// ada di antrean, berarti data di perangkat yang tertinggal (misalnya penyimpanan penuh), jadi versi server dipakai.
const TB = ['people', 'unions'];
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* ---------- Bentuk data ---------- */
const str = x => (typeof x === 'string' ? x : '');
const ref = x => (typeof x === 'string' && x ? x : null);
const int = (x, a, b) => (Number.isInteger(x) && x >= a && x <= b ? x : null);
const date = b => (b && Number.isInteger(b.y) ? { y: b.y, m: int(b.m, 1, 12), d: int(b.d, 1, 31) } : null);
// Yang boleh mengubah pohon bisa mengirim data berbentuk apa saja lewat API, jadi bentuknya dirapikan dulu
// supaya layar orang lain tidak rusak. Kolom yang belum dikenal dibiarkan ikut (bisa jadi dari versi lebih baru).
const CLEAN = {
  people: (id, { gone, ...d }) => ({
    ...d, id, n: str(d.n) || '?', g: d.g === 'L' || d.g === 'P' ? d.g : null, b: date(d.b), dead: !!d.dead, d: date(d.d), pl: str(d.pl),
    ph: str(d.ph).startsWith('data:image/') ? d.ph : null, pu: ref(d.pu), at: Number.isFinite(d.at) ? d.at : 0,
    s: (Array.isArray(d.s) ? d.s : []).filter(x => x && Number.isInteger(x.y) && x.t && typeof x.t === 'string').map((x, i) => ({ ...x, id: String(x.id || 's' + i), x: str(x.x) })),
  }),
  unions: (id, { gone, o, ...d }) => ({ ...d, ...(Array.isArray(o) ? { o: o.filter(x => typeof x === 'string') } : {}), id, a: ref(d.a), b: d.b === d.a ? null : ref(d.b), y: Number.isInteger(d.y) ? d.y : null }),
};
// Rujukan ke baris yang tidak ada (sudah dihapus, atau belum sampai) disisihkan ke `gone`: layar tidak menunjuk
// ke orang kosong, rujukannya tidak ikut terhapus di server, dan tersambung lagi sendiri begitu barisnya datang.
const REFS = { people: ['pu'], unions: ['a', 'b'] };
function relink(tb, o, pool) {
  const { gone, ...x } = o; let lost = null, same = true;
  for (const k of REFS[tb]) {
    const want = o[k] || (gone && gone[k]) || null, ok = want && has(pool, want);
    if (want && !ok) lost = { ...lost, [k]: want };
    x[k] = ok ? want : null; if (x[k] !== (o[k] || null)) same = false;
  }
  return same && !lost === !gone ? o : lost ? { ...x, gone: lost } : x;
}
function dataOf(tb, o) { // isi kolom `data`: tanpa id, rujukan yang disisihkan dikembalikan
  const { id, ...d } = CLEAN[tb](o.id, o);
  for (const k of REFS[tb]) d[k] = d[k] || (o.gone && o.gone[k]) || null;
  return d;
}

/* ---------- Sidik jari ---------- */
// Postgres mengurutkan ulang isi jsonb, jadi kuncinya diurutkan dulu.
const canon = v => (Array.isArray(v) ? '[' + v.map(canon).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join() + '}' : JSON.stringify(v) || 'null');
function hash(s) { // cyrb53
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const memo = new WeakMap(); // objek state tidak pernah diubah di tempat, jadi cukup dihitung sekali
const print = (tb, o) => { let h = memo.get(o); if (!h) memo.set(o, (h = hash(canon(dataOf(tb, o))))); return h; };
// Waktu server dalam mikrodetik. Date.parse sendiri hanya sampai milidetik.
export const stamp = t => { const m = /^(.{10})[T ](\d\d:\d\d:\d\d)(?:\.(\d+))?(.*)$/.exec(t || ''); return m ? Date.parse(`${m[1]}T${m[2]}${/^[+-]\d\d$/.test(m[4]) ? m[4] + ':00' : m[4] || 'Z'}`) * 1000 + +((m[3] || '') + '000000').slice(0, 6) : 0; };

/* ---------- Murni: state <-> baris ---------- */
const rowOf = (tb, o) => ({ id: o.id, data: dataOf(tb, o), deleted: false });
export const toRows = st => Object.fromEntries(TB.map(tb => [tb, Object.values(st[tb]).map(o => rowOf(tb, o))]));

export function diff(prev, next) { // baris yang harus dikirim supaya prev jadi next
  const out = { people: [], unions: [] };
  for (const tb of TB) {
    for (const o of Object.values(next[tb])) { const q = has(prev[tb], o.id) ? prev[tb][o.id] : null; if (q !== o && (!q || print(tb, q) !== print(tb, o))) out[tb].push(rowOf(tb, o)); }
    for (const o of Object.values(prev[tb])) if (!has(next[tb], o.id)) out[tb].push({ ...rowOf(tb, o), deleted: true });
  }
  return out;
}

export function applyRows(st, rows) {
  const n = { people: { ...st.people }, unions: { ...st.unions } };
  for (const tb of TB) for (const r of rows[tb] || []) if (r.deleted) delete n[tb][r.id]; else if (r.data) n[tb][r.id] = CLEAN[tb](r.id, r.data);
  for (const [tb, pool] of [['people', 'unions'], ['unions', 'people']]) for (const o of Object.values(n[tb])) n[tb][o.id] = relink(tb, o, n[pool]);
  // `me` harus selalu orang yang ada, semua layar berpijak padanya. Kalau orangnya dihapus, pakai yang paling awal dicatat.
  const me = st.me && has(n.people, st.me) ? st.me : Object.values(n.people).sort((a, b) => a.at - b.at)[0]?.id || null;
  return { ...st, ...n, me, view: st.view && has(n.people, st.view) ? st.view : null };
}

/* ---------- Mesin sinkron ---------- */
// get()       state yang sedang dipakai layar
// set(fn)     seperti `update` di store.js: fn(state) => state
// onStatus    (status, pesan) dengan status 'sinkron' | 'mengirim' | 'offline' | 'gagal'. `pesan` siap ditampilkan, kadang kosong.
// storage     bergaya AsyncStorage
// onEvent     (opsional) diteruskan { members: true } atau { requests: true } dari api.watch
// Hasilnya: { start, stop, changed, now }. Panggil changed() setiap state berubah, now() saat aplikasi dibuka lagi,
// stop() sebelum pindah pohon, memulihkan cadangan, atau menghapus semua data di perangkat.
export function createSync({ api, treeId, get, set, onStatus = () => {}, storage, onEvent = () => {}, wait = 1200, retry = 2000 }) {
  const KEY = 'trah:sync:' + treeId, empty = () => ({ people: {}, unions: {} });
  let base = empty(), since = null; //  base[tabel][id] = [sidik jari (0 = terhapus), waktu server]
  let pulled = false, alive = true, loaded = false, busy = false, again = false, needPull = true, tries = 0, status = '', note = '', timer, saver, quit = [];
  let stuck = empty(); //                yang ditolak server: jangan dikirim lagi sampai isinya berubah
  const lag = { people: new Map(), unions: new Map() }, ours = new WeakSet(), cut = new Set(); // sudah di-set() tapi layar belum memakainya

  const tell = (s, m = '') => { if (alive && (s !== status || m)) { status = s; onStatus(s, m); } };
  const write = () => {
    clearTimeout(saver); if (!alive || !storage || !loaded) return; // sebelum antrean lama terbaca, jangan ditimpa
    const p = pending(), queue = Object.fromEntries(TB.map(tb => [tb, { ...stuck[tb], ...Object.fromEntries([...p.live[tb], ...p.dead[tb]].map(r => [r.id, r.h])) }]));
    Promise.resolve(storage.setItem(KEY, JSON.stringify({ v: 1, since, base, queue }))).catch(() => {});
  };
  const save = () => { clearTimeout(saver); saver = setTimeout(write, Math.min(400, wait)); };
  const mineOf = (st, tb, id) => (has(st[tb], id) ? st[tb][id] : undefined);
  const lagging = (tb, id, mine) => { if (!lag[tb].has(id)) return false; if (lag[tb].get(id) === mine) return true; lag[tb].delete(id); cut.delete(tb + id); return false; };
  // State yang tidak punya satu orang pun dari pohon ini berarti pohon lain. Jangan pernah dicampur.
  const alien = (st, ids) => { const own = Object.keys(st.people); return own.length > 0 && ids.length > 0 && !ids.some(id => has(st.people, id)); };
  const known = () => Object.keys(base.people).filter(id => base.people[id][0]);

  function pending() {
    const st = get(), live = empty(), dead = empty(), out = { live: { people: [], unions: [] }, dead: { people: [], unions: [] }, n: 0 };
    if (!st || !Object.keys(st.people).length || alien(st, known())) return out; // data dikosongkan atau diganti: bukan berarti menghapus pohon bersama
    for (const tb of TB) {
      for (const o of Object.values(st[tb])) {
        if (lagging(tb, o.id, o)) continue;
        const h = print(tb, o), b = base[tb][o.id];
        if ((!b || b[0] !== h) && stuck[tb][o.id] !== h) { out.live[tb].push({ ...rowOf(tb, o), h }); out.n++; }
      }
      for (const id in base[tb]) if (base[tb][id][0] && !has(st[tb], id) && !lagging(tb, id, undefined)) { out.dead[tb].push({ id, data: null, deleted: true, h: 0 }); out.n++; }
    }
    return out;
  }

  // Terima baris dari server. Perubahan sendiri yang memantul dan versi lama dilewati; yang belum terkirim tidak ditimpa.
  function merge(r, force) {
    const st = get(), take = { people: [], unions: [] };
    if (alien(st, [...known(), ...(r.people || []).filter(x => !x.deleted).map(x => x.id)])) throw Object.assign(new Error('Data di layar ini bukan dari pohon yang sama. Buka lagi pohonnya.'), { kind: 'data' });
    if (!pulled) for (const tb of TB) { const got = new Set((r[tb] || []).map(x => x.id)); for (const id in base[tb]) if (!got.has(id)) delete base[tb][id]; } // ternyata belum sampai di server
    for (const tb of TB) for (const row of r[tb] || []) {
      const b = base[tb][row.id], at = stamp(row.updated_at), must = force && force(tb, row);
      if (b && at <= b[1] && !must) continue;
      if (!row.deleted && !row.data) { needPull = true; continue; } // realtime tidak membawa isi besar yang tidak berubah
      const mine = mineOf(st, tb, row.id), late = lagging(tb, row.id, mine), L = mine ? print(tb, mine) : 0, h = row.deleted ? 0 : print(tb, CLEAN[tb](row.id, row.data));
      const clean = must || late || (b ? L === b[0] : !pulled || !mine);
      base[tb][row.id] = [h, at];
      if (!clean || (h === L && !late)) continue;
      take[tb].push({ ...row, was: mine }); lag[tb].set(row.id, mine);
    }
    if (!take.people.length && !take.unions.length) return;
    set(s => { // yang diubah pengguna tepat di sela-sela ini dibiarkan, nanti terkirim
      const ok = {}; for (const tb of TB) ok[tb] = take[tb].filter(x => { const c = mineOf(s, tb, x.id); return c === x.was || (c ? ours.has(c) : cut.has(tb + x.id)); });
      const n = applyRows(s, ok); for (const tb of TB) for (const o of Object.values(n[tb])) if (s[tb][o.id] !== o) ours.add(o);
      for (const tb of TB) for (const x of ok[tb]) cut[x.deleted ? 'add' : 'delete'](tb + x.id);
      return n;
    });
  }

  // Kirim. Kalau satu baris ditolak (misalnya fotonya terlalu besar), sisanya tetap jalan.
  async function push(rows) {
    const list = TB.flatMap(tb => rows[tb].map(r => [tb, r])); if (!list.length) return [];
    let ack;
    try { ack = await api.push(treeId, Object.fromEntries(TB.map(tb => [tb, rows[tb].map(({ h, ...r }) => r)]))); } catch (e) {
      if (e.kind !== 'izin' && e.kind !== 'data') throw e;
      if (e.kind === 'data' && list.length > 1) {
        const half = l => Object.fromEntries(TB.map(tb => [tb, l.filter(x => x[0] === tb).map(x => x[1])])), m = list.length >> 1;
        return [...await push(half(list.slice(0, m))), ...await push(half(list.slice(m)))];
      }
      note = e.message; for (const [tb, r] of list) stuck[tb][r.id] = r.h;
      return list;
    }
    for (const [tb, r] of list) {
      const a = ((ack && ack[tb]) || []).find(x => x.id === r.id), at = a ? stamp(a.updated_at) : 0, b = base[tb][r.id];
      if (b && at && b[1] > at) needPull = true; // orang lain menyimpan tepat setelah kita, jadi versinya yang dipakai
      base[tb][r.id] = [r.h, at || (b ? b[1] : 0)]; delete stuck[tb][r.id];
    }
    save(); return [];
  }

  async function run() {
    if (!alive) return; if (busy) { again = true; return; }
    busy = true; clearTimeout(timer);
    try {
      do {
        again = false;
        if (needPull) {
          needPull = false;
          const r = await api.pull(treeId, since || undefined); if (!alive) return; merge(r); since = r.at || since; pulled = true; save();
        }
        const p = pending(); if (!p.n) continue;
        tell('mengirim');
        const back = await push(p.dead); if (!alive) return;
        if (back.length) { // bukan pemilik: kembalikan orangnya beserta sambungan keluarganya
          const ids = new Set(back.map(x => x[1].id)); stuck = empty();
          const r = await api.pull(treeId); if (!alive) return;
          merge(r, (tb, row) => ids.has(row.id) || (!!row.data && REFS[tb].some(k => ids.has(row.data[k])))); save(); again = true; continue;
        }
        await push(p.live); again = true; // putar sekali lagi, siapa tahu ada perubahan baru selama mengirim
      } while (again && alive);
      tries = 0; tell(TB.some(tb => Object.keys(stuck[tb]).length) ? 'gagal' : 'sinkron', note); note = '';
    } catch (e) {
      const off = e.kind === 'offline'; tries++; needPull = true; // selama terputus mungkin ada kabar yang terlewat
      tell(off ? 'offline' : 'gagal', off || tries > 1 ? '' : e.message);
      if (alive) timer = setTimeout(run, Math.min(off ? 6e4 : 3e5, retry * 2 ** (tries - 1)) * (0.8 + 0.4 * Math.random()));
    } finally { busy = false; }
  }
  const now = () => { needPull = true; stuck = empty(); return run(); };
  const remote = m => {
    if (!alive) return;
    if (m.members || m.requests) { onEvent(m); if (m.members) now(); return; }
    if (m.again) needPull = true; else if (pulled) { try { merge(m); save(); } catch { needPull = true; } } else return; // tarikan pertama belum selesai, nanti ikut di situ
    if (needPull) run();
  };

  return {
    // from (opsional): state yang tadi dipakai untuk createTree, supaya yang diubah selama mengunggah tetap terkirim.
    async start(from) {
      if (from) for (const tb of TB) for (const o of Object.values(from[tb])) base[tb][o.id] = [print(tb, o), 0];
      else try {
        const s = JSON.parse(await storage.getItem(KEY)), st = get();
        if (s && s.v === 1 && Object.keys(st.people).length) {
          base = s.base; since = s.since;
          for (const tb of TB) for (const id of new Set([...Object.keys(base[tb]), ...Object.keys(st[tb])])) {
            const L = has(st[tb], id) ? print(tb, st[tb][id]) : 0, b = base[tb][id];
            if ((b ? b[0] : 0) !== L && s.queue[tb][id] !== L) { delete base[tb][id]; since = null; } // data di perangkat tertinggal: tarik semuanya, server yang benar
          }
          pulled = !!since;
        }
      } catch { base = empty(); since = null; }
      if (!alive) return; loaded = true;
      quit.push(api.watch(treeId, remote));
      const g = globalThis;
      if (g.document && g.addEventListener) {
        const on = () => now(), off = () => tell('offline'), see = () => { if (!g.document.hidden) now(); };
        g.addEventListener('online', on); g.addEventListener('offline', off); g.document.addEventListener('visibilitychange', see);
        quit.push(() => { g.removeEventListener('online', on); g.removeEventListener('offline', off); g.document.removeEventListener('visibilitychange', see); });
      }
      return run();
    },
    stop() { write(); alive = false; clearTimeout(timer); quit.forEach(f => f && f()); quit = []; },
    changed() {
      if (!alive || !loaded || !pending().n) return; write();
      if (status !== 'offline' && status !== 'gagal') tell('mengirim');
      clearTimeout(timer); timer = setTimeout(run, wait);
    },
    now,
  };
}
