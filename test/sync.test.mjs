// node --test test/sync.test.mjs
// Mesin sinkron dengan server tiruan di memori: dua perangkat, offline, tutup-buka aplikasi, konflik, echo, hapus.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { src } from './alat.mjs';

const { applyRows, createSync, diff, stamp, toRows } = await src('cloud/sync.js');
const { addPerson, emptyState, patchPerson, patchUnion, removePerson, history, rel, roots, units, rootOf } = await src('data/kin.js');
const nap = ms => new Promise(r => setTimeout(r, ms)), clone = x => JSON.parse(JSON.stringify(x));
const until = async (f, what = f) => { for (let i = 0; i < 400; i++) { if (f()) return; await nap(5); } assert.fail('tidak pernah tercapai: ' + what); };
const err = (kind, m) => Object.assign(new Error(m || kind), { kind });

// Aturan server yang sama dengan 0001_inti.sql: waktu selalu naik, isi sama dilewati, hapus hanya pemilik.
function server() {
  const db = { people: {}, unions: {} }, ears = new Set(), log = []; let t = Date.parse('2026-12-23T10:00:00Z') * 1000;
  const at = () => { t += 137; const ms = Math.floor(t / 1000); return new Date(ms).toISOString().slice(0, 19) + '.' + String(t % 1e6).padStart(6, '0').replace(/0+$/, '') + '+00:00'; };
  const put = (tb, r, by) => { const o = db[tb][r.id], n = { id: r.id, data: r.deleted ? o.data : clone(r.data), deleted: !!r.deleted, updated_at: at(), updated_by: by }; if (o && !!o.deleted === n.deleted && JSON.stringify(o.data) === JSON.stringify(n.data)) return null; db[tb][r.id] = n; return n; };
  const s = { db, log, put, tell: (tb, row) => ears.forEach(f => f(tb, row)), names: () => Object.values(db.people).filter(r => !r.deleted).map(r => r.data.n).sort() };
  s.dev = (user, role = 'owner') => {
    const d = { user, role, online: true, live: true, lose: 0, pushes: 0, pulls: 0, max: 50000, slow: 0, hold: null };
    const net = async () => { await nap(1 + d.slow); if (!d.online) throw err('offline'); };
    d.api = {
      async pull(id, since) { await net(); d.pulls++; const f = since ? stamp(since) - 3e8 : 0, out = { at: since || null }; for (const tb of ['unions', 'people']) out[tb] = clone(Object.values(db[tb]).filter(r => stamp(r.updated_at) > f)); for (const r of [...out.unions, ...out.people]) if (!out.at || stamp(r.updated_at) > stamp(out.at)) out.at = r.updated_at; return out; },
      async push(id, rows) {
        await net(); d.pushes++; const out = { people: [], unions: [] }, all = ['people', 'unions'].flatMap(tb => (rows[tb] || []).map(r => [tb, r]));
        if (d.role === 'view') throw err('izin', 'Tidak boleh mengubah'); if (d.role === 'edit' && all.some(x => x[1].deleted)) throw err('izin', 'Hanya pemilik'); if (all.some(x => JSON.stringify(x[1].data).length > d.max)) throw err('data', 'Terlalu besar');
        const news = []; for (const [tb, r] of all) { const n = put(tb, r, user); if (n) { out[tb].push({ id: n.id, updated_at: n.updated_at }); news.push([tb, n]); log.push([user, tb, r.id, r.deleted ? 'hapus' : 'simpan']); } }
        if (d.hold) await d.hold(news); news.forEach(x => s.tell(...x)); if (d.lose-- > 0) throw err('offline', 'jawaban hilang'); return out;
      },
      watch(id, cb) { const f = (tb, row) => setTimeout(() => d.online && d.live && cb({ people: [], unions: [], [tb]: [clone(row)] }), 2); ears.add(f); setTimeout(() => d.online && cb({ people: [], unions: [], again: true }), 1); return () => ears.delete(f); },
    };
    return d;
  };
  return s;
}
// Perangkat: state + penyimpanan. open() seperti membuka aplikasi, close() seperti mematikannya mendadak.
const all = []; afterEach(() => { all.forEach(d => d.close()); all.length = 0; });
function device(sv, user, role, st = emptyState(), lazy = 0) {
  const disk = new Map(), d = sv.dev(user, role); let sync;
  Object.assign(d, {
    st, disk, seen: [], msgs: [], storage: { getItem: async k => disk.get(k) ?? null, setItem: async (k, v) => void (d.dead || disk.set(k, v)) },
    set(f) { const go = () => { const n = f(d.st); if (n !== d.st) { d.st = n; if (!d.full) disk.set('trah', JSON.stringify(n)); sync && sync.changed(); } }; if (lazy) setTimeout(go, lazy); else go(); }, // lazy: layar baru memakai state barunya belakangan
    async open(from) { d.dead = false; if (disk.has('trah')) d.st = JSON.parse(disk.get('trah')); sync = createSync({ api: d.api, treeId: 't', get: () => d.st, set: d.set, storage: d.storage, wait: 15, retry: 15, onStatus: (s, m) => { d.seen.push(s); if (m) d.msgs.push(m); }, onEvent: d.onEvent }); await sync.start(from); return d; },
    close() { d.dead = true; sync && sync.stop(); sync = null; }, now: () => sync.now(), do(f) { d.set(f); return d; },
    name: id => d.st.people[id]?.n,
  });
  Object.defineProperty(d, 'status', { get: () => d.seen[d.seen.length - 1] }); all.push(d);
  return d;
}
const same = (a, b) => assert.deepEqual(sorted(toRows(a)), sorted(toRows(b))), sorted = r => ({ people: r.people.sort((a, b) => (a.id < b.id ? -1 : 1)), unions: r.unions.sort((a, b) => (a.id < b.id ? -1 : 1)) });
const calm = async (...ds) => { let k = ''; for (let i = 0; i < 200; i++) { await nap(30); const n = ds.map(d => JSON.stringify([d.pushes, d.pulls, d.status, toRows(d.st)])).join(); if (n === k && ds.every(d => d.status !== 'mengirim')) return; k = n; } assert.fail('tidak tenang: ' + ds.map(d => d.status)); };

function family() { // aku (a), bapak (b), ibu (i), adik (d)
  let s = { ...emptyState(), me: 'a', people: { a: { id: 'a', n: 'Aku', g: 'L', b: { y: 1990, m: 5, d: 1 }, dead: false, d: null, pl: 'Solo', ph: 'data:image/jpeg;base64,AAAA', pu: null, s: [{ id: 's1', y: 2010, t: 'Lulus', x: '' }], at: 1 } } };
  [s] = addPerson(s, 'a', 'Orang tua', { n: 'Bapak', g: 'L', at: 2 }, { id: 'b' }); [s] = addPerson(s, 'a', 'Orang tua', { n: 'Ibu', g: 'P', at: 3 }, { id: 'i' }); [s] = addPerson(s, 'a', 'Saudara', { n: 'Adik', g: 'P', at: 4 }, { id: 'd' });
  return s;
}
const seed = (sv, st = family()) => { const r = toRows(st); for (const tb of ['people', 'unions']) for (const x of r[tb]) sv.put(tb, x, 'A'); return st; };
async function two(role = 'edit', lazy = 0) { // perangkat A (pemilik) dan B sudah sama-sama sinkron
  const sv = server(), st = seed(sv), A = device(sv, 'A', 'owner', st, lazy), B = device(sv, 'B', role, { ...emptyState(), me: 'd' }, lazy);
  await A.open(st); await B.open(); await calm(A, B); same(A.st, B.st); return { sv, A, B };
}

/* ---------- Fungsi murni ---------- */
test('toRows dan applyRows bolak-balik tanpa berubah; me, view, dan set tidak ikut terkirim', () => {
  const st = { ...family(), view: 'b', set: { pal: 'mawar', istilah: 'umum', backup: 5 } }, r = toRows(st);
  assert.equal(r.people.length, 4); assert.equal(r.unions.length, 1); assert.ok(r.people.every(x => !('id' in x.data) && x.deleted === false)); assert.doesNotMatch(JSON.stringify(r), /mawar|"view"|"me"|"set"/);
  const n = applyRows({ ...emptyState(), me: 'a' }, clone(r)); assert.deepEqual(n.people, st.people); assert.deepEqual(n.unions, st.unions); assert.deepEqual(n.set, emptyState().set);
  assert.deepEqual(applyRows(st, clone(r)).set, st.set); assert.equal(applyRows(st, clone(r)).view, 'b');
});
test('diff: tambah, ubah, hapus; urutan kunci yang berbeda bukan perubahan', () => {
  const st = family(), [t, id] = addPerson(patchPerson(st, 'b', { n: 'Bapak Joko' }), 'd', 'Anak', { n: 'Ponakan' }), x = diff(st, t);
  assert.deepEqual(x.people.map(r => r.id).sort(), ['b', id].sort()); assert.equal(x.unions.length, 1);
  assert.deepEqual(diff(st, st), { people: [], unions: [] });
  const flip = Object.fromEntries(Object.entries(st.people.a).reverse()); assert.deepEqual(diff(st, { ...st, people: { ...st.people, a: flip } }), { people: [], unions: [] });
  const del = diff(st, removePerson(st, 'd')); assert.deepEqual(del.people.map(r => [r.id, r.deleted, r.data.n]), [['d', true, 'Adik']]); same(applyRows(st, del), removePerson(st, 'd'));
});
test('applyRows: rujukan ke orang yang sudah dihapus tidak merusak layar, tidak terkirim sebagai perubahan, dan tersambung lagi', () => {
  const st = family(), u = Object.keys(st.unions)[0], n = applyRows(st, { people: [{ id: 'b', deleted: true, data: null }] });
  assert.equal(n.unions[u].a, null); for (const f of [history, roots, s => rel(s, 'i'), s => units(s, rootOf(s))]) f(n);
  assert.equal(diff(st, n).unions.length, 0); assert.equal(toRows(n).unions[0].data.a, 'b');
  const m = applyRows(n, { people: [{ id: 'b', deleted: false, data: st.people.b }] }); assert.deepEqual(m.unions, st.unions);
  const k = applyRows(st, { people: [], unions: [{ id: u, deleted: true }] }); assert.equal(k.people.a.pu, null); assert.ok(roots(k).length >= 3); assert.equal(diff(st, k).people.length, 0);
});
test('applyRows: data aneh dari orang iseng dirapikan; me yang dihapus diganti orang lain', () => {
  const st = applyRows(family(), { people: [{ id: 'x', deleted: false, data: { n: 5, s: 'bukan daftar', ph: 'https://pelacak.contoh/a.gif', b: { y: 'x' }, pu: {}, at: 'besok', baru: 1 } }, { id: 'y', deleted: false, data: { n: 'Y', s: [null, { y: 2000, t: {} }, { y: 2001, t: 'ok' }], b: { y: 1990, m: 13 } } }], unions: [{ id: 'q', deleted: false, data: { a: 'x', b: 'x', y: '1' } }] });
  assert.deepEqual([st.people.x.n, st.people.x.s, st.people.x.ph, st.people.x.b, st.people.x.pu, st.people.x.at, st.people.x.baru], ['?', [], null, null, null, 0, 1]);
  assert.equal(st.people.y.s.length, 1); assert.equal(st.people.y.b.m, null); assert.equal(st.unions.q.b, null); history(st); roots(st);
  const n = applyRows(family(), { people: [{ id: 'a', deleted: true }] }); assert.ok(n.people[n.me]); rootOf(n);
});
test('stamp: mikrodetik, nol yang dipotong Postgres, dan bentuk dari realtime', () => {
  assert.ok(stamp('2026-12-23T10:00:00.12+00:00') > stamp('2026-12-23T10:00:00.119999+00:00')); assert.ok(stamp('2026-12-23T10:00:00.000002+00:00') > stamp('2026-12-23T10:00:00.000001+00:00'));
  assert.equal(stamp('2026-12-23 10:00:00.5+00'), stamp('2026-12-23T10:00:00.500000+00:00')); assert.equal(stamp('2026-12-23T17:00:00+07:00'), stamp('2026-12-23T10:00:00Z')); assert.equal(stamp(null), 0);
});

/* ---------- Mesin sinkron ---------- */
for (const lazy of [0, 12]) test(`dua perangkat saling melihat perubahan, tanpa echo${lazy ? ' (layar lambat memakai state baru)' : ''}`, async () => {
  const { sv, A, B } = await two('edit', lazy); const p = [A.pushes, B.pushes];
  A.do(s => addPerson(s, 'd', 'Anak', { n: 'Ponakan', at: 9 }, { id: 'p' })[0]); await until(() => B.name('p')); await calm(A, B); same(A.st, B.st);
  B.do(s => patchPerson(s, 'b', { n: 'Bapak Joko' })); await until(() => A.name('b') === 'Bapak Joko'); await calm(A, B); same(A.st, B.st);
  assert.deepEqual([A.pushes - p[0], B.pushes - p[1]], [1, 1]); // satu kali masing-masing: tidak ada yang memantul
  assert.equal(sv.log.length, 3); assert.equal(A.status, 'sinkron'); assert.equal(B.st.me, 'd'); assert.equal(A.st.me, 'a');
});
test('mengetik cepat: banyak perubahan digabung, yang terakhir menang di semua tempat', async () => {
  const { sv, A, B } = await two('edit', 5); A.slow = 8;
  for (let i = 0; i < 30; i++) { A.do(s => patchPerson(s, 'a', { n: 'Aku ' + i })); await nap(4); }
  await calm(A, B); assert.equal(A.name('a'), 'Aku 29'); assert.equal(B.name('a'), 'Aku 29'); assert.equal(sv.db.people.a.data.n, 'Aku 29'); assert.ok(A.pushes < 15, 'terlalu sering: ' + A.pushes);
});
test('offline: perubahan disimpan, terkirim sendiri setelah tersambung', async () => {
  const { sv, A, B } = await two(); A.online = false;
  A.do(s => patchPerson(s, 'i', { n: 'Ibu Sri' })); await until(() => A.status === 'offline'); assert.equal(sv.db.people.i.data.n, 'Ibu');
  B.do(s => patchPerson(s, 'd', { n: 'Adik Rini' })); await calm(B); assert.equal(A.name('d'), 'Adik');
  A.online = true; await until(() => A.status === 'sinkron'); await calm(A, B); same(A.st, B.st); assert.deepEqual([B.name('i'), A.name('d')], ['Ibu Sri', 'Adik Rini']);
});
test('offline, aplikasi ditutup, dibuka lagi: ubah, tambah, dan hapus tetap terkirim', async () => {
  const { sv, A, B } = await two(); await nap(40); A.online = false;
  A.do(s => removePerson(addPerson(patchPerson(s, 'i', { n: 'Ibu Sri' }), 'a', 'Anak', { n: 'Kecil', at: 9 }, { id: 'k' })[0], 'd')); A.close();
  B.do(s => patchPerson(s, 'b', { n: 'Bapak Joko' })); await calm(B);
  await A.open(); await until(() => A.status === 'offline'); A.close(); await A.open(); assert.equal(sv.db.people.d.deleted, false);
  A.online = true; await until(() => A.status === 'sinkron'); await calm(A, B); same(A.st, B.st);
  assert.deepEqual(sv.names(), ['Aku', 'Bapak Joko', 'Ibu Sri', 'Kecil']); assert.equal(sv.db.people.d.deleted, true); assert.equal(sv.db.people.d.data.n, 'Adik'); assert.equal(B.st.people.d, undefined);
});
test('buka-tutup tanpa perubahan tidak mengirim apa pun', async () => {
  const { A, B } = await two(); await nap(40); const n = A.pushes; A.close(); B.do(s => patchPerson(s, 'b', { n: 'Bapak Joko' })); await calm(B);
  await A.open(); await calm(A); assert.equal(A.pushes, n); assert.equal(A.name('b'), 'Bapak Joko');
});
test('ditutup mendadak sebelum catatan sinkron tersimpan: tidak ada data lama yang terkirim balik', async () => {
  const { sv, A, B } = await two(); await nap(40); const old = A.disk.get('trah:sync:t');
  B.do(s => patchPerson(s, 'b', { n: 'Baru' })); await until(() => A.name('b') === 'Baru'); A.close(); A.disk.set('trah:sync:t', old);
  B.do(s => patchPerson(s, 'b', { n: 'Lebih baru' })); await calm(B); const n = sv.log.length;
  await A.open(); await calm(A, B); assert.equal(A.name('b'), 'Lebih baru'); same(A.st, B.st); assert.equal(sv.log.length, n);
});
test('penyimpanan perangkat penuh: data lama di perangkat tidak menimpa perubahan orang lain setelah dibuka lagi', async () => {
  const { sv, A, B } = await two(); await nap(40); A.full = true;
  B.do(s => addPerson(removePerson(patchPerson(patchPerson(s, 'b', { n: 'Bapak Joko' }), 'a', { n: 'Aku B' }), 'i') || s, 'd', 'Anak', { n: 'Ponakan', at: 9 }, { id: 'p' })[0]); await until(() => A.name('p')); await calm(A, B); await nap(40); A.close(); const n = sv.log.length;
  await A.open(); assert.equal(A.st.people.a.n, 'Aku B'); await calm(A, B); same(A.st, B.st); assert.equal(sv.log.length, n); assert.equal(A.name('b'), 'Bapak Joko');
});
test('urungkan ke isi lama saat offline lalu aplikasi ditutup: tetap terkirim', async () => {
  const { sv, A, B } = await two(); const old = A.st; A.do(s => patchPerson(s, 'b', { n: 'Salah' })); await calm(A, B); assert.equal(B.name('b'), 'Salah');
  A.online = false; A.do(() => old); A.close(); A.online = true; await A.open(); await calm(A, B); assert.equal(sv.db.people.b.data.n, 'Bapak'); same(A.st, B.st);
});
test('konflik orang yang sama: yang terakhir tersimpan menang di kedua perangkat; orang lain tidak terganggu', async () => {
  const { sv, A, B } = await two(); A.online = false;
  A.do(s => patchPerson(s, 'b', { n: 'Versi A' })); await until(() => A.status === 'offline');
  B.do(s => patchPerson(patchPerson(s, 'b', { n: 'Versi B' }), 'i', { n: 'Ibu B' })); await calm(B); assert.equal(sv.db.people.b.data.n, 'Versi B');
  A.online = true; await until(() => A.status === 'sinkron'); await calm(A, B); same(A.st, B.st); assert.equal(B.name('b'), 'Versi A'); assert.equal(B.name('i'), 'Ibu B');
});
test('konflik saat kiriman sedang di jalan: versi orang lain yang tersimpan belakangan tidak ditimpa balik', async () => {
  const { sv, A, B } = await two();
  A.hold = async () => { A.hold = null; const r = sv.put('people', { id: 'b', data: { ...toRows(A.st).people.find(x => x.id === 'b').data, n: 'B belakangan' } }, 'B'); sv.tell('people', r); await nap(20); };
  A.do(s => patchPerson(s, 'b', { n: 'A duluan' })); await calm(A, B); assert.equal(sv.db.people.b.data.n, 'B belakangan'); assert.equal(A.name('b'), 'B belakangan'); same(A.st, B.st);
});
test('echo yang datang terlambat tidak memutar balik perubahan yang lebih baru', async () => {
  const { sv, A, B } = await two(); A.do(s => patchPerson(s, 'a', { n: 'Satu' })); await calm(A, B); const lama = clone(sv.db.people.a);
  A.do(s => patchPerson(s, 'a', { n: 'Dua' })); await calm(A, B); const n = A.pushes; sv.tell('people', lama); await calm(A, B);
  assert.equal(A.name('a'), 'Dua'); assert.equal(B.name('a'), 'Dua'); assert.equal(A.pushes, n);
});
test('jawaban server hilang di jalan: dikirim ulang tanpa dobel dan tanpa kehilangan perubahan berikutnya', async () => {
  const { sv, A, B } = await two(); A.lose = 1; A.do(s => addPerson(s, 'd', 'Anak', { n: 'Ponakan', at: 9 }, { id: 'p' })[0]); await nap(8); A.do(s => patchPerson(s, 'p', { n: 'Ponakan Dua' }));
  await until(() => sv.db.people.p?.data.n === 'Ponakan Dua'); await calm(A, B); same(A.st, B.st); assert.equal(A.name('p'), 'Ponakan Dua');
});
test('realtime mati: perubahan tetap masuk saat aplikasi dibuka lagi (now)', async () => {
  const { A, B } = await two(); B.live = false; A.do(s => patchPerson(s, 'a', { n: 'Diam-diam' })); await calm(A); assert.equal(B.name('a'), 'Aku'); await B.now(); assert.equal(B.name('a'), 'Diam-diam');
});
test('realtime tanpa kolom data (isi besar yang tidak berubah): ditarik lewat pull', async () => {
  const { sv, A, B } = await two(); A.do(s => removePerson(s, 'd')); await until(() => !B.st.people.d); await calm(A, B);
  const r = { ...sv.put('people', { id: 'd', deleted: false, data: sv.db.people.d.data }, 'A') }; delete r.data; sv.tell('people', r); await until(() => B.name('d') === 'Adik'); await calm(A, B); same(A.st, B.st);
});
test('hapus oleh pemilik sampai ke perangkat lain, termasuk yang sedang merujuknya', async () => {
  const { sv, A, B } = await two(); B.online = false; B.do(s => addPerson(s, 'd', 'Pasangan', { n: 'Suami Adik', g: 'L', at: 9 }, { id: 'sa' })[0]); await until(() => B.status === 'offline');
  A.do(s => removePerson(s, 'd')); await calm(A); B.online = true; await until(() => B.status === 'sinkron'); await calm(A, B); same(A.st, B.st);
  assert.equal(sv.db.people.d.deleted, true); for (const x of [A, B]) { assert.ok(x.name('sa')); history(x.st); roots(x.st); units(x.st, rootOf(x.st)); }
});
test('hapus oleh yang bukan pemilik: ditolak, orangnya kembali beserta sambungannya, perubahan lain tetap terkirim', async () => {
  const { sv, A, B } = await two('edit'); const before = clone(toRows(A.st).unions);
  B.do(s => removePerson(patchPerson(s, 'd', { n: 'Adik Rini' }), 'i')); await until(() => B.name('i') === 'Ibu'); await calm(A, B);
  assert.deepEqual(B.msgs, ['Hanya pemilik']); assert.equal(B.status, 'sinkron'); same(A.st, B.st); assert.deepEqual(toRows(B.st).unions, before); assert.equal(sv.db.people.d.data.n, 'Adik Rini'); assert.equal(sv.db.people.i.deleted, false);
});
test('satu baris ditolak (terlalu besar): yang lain tetap terkirim, dan baris itu terkirim setelah diperbaiki', async () => {
  const { sv, A, B } = await two(); A.max = 2000;
  A.do(s => patchPerson(patchPerson(patchPerson(s, 'b', { n: 'Bapak Joko' }), 'a', { ph: 'data:image/jpeg;base64,' + 'A'.repeat(3000) }), 'i', { n: 'Ibu Sri' })); await until(() => A.status === 'gagal'); await calm(A, B);
  assert.deepEqual([B.name('b'), B.name('i')], ['Bapak Joko', 'Ibu Sri']); assert.deepEqual(A.msgs, ['Terlalu besar']); const n = A.pushes; await nap(120); assert.equal(A.pushes, n); // tidak dicoba terus-menerus
  A.do(s => patchPerson(s, 'a', { ph: null })); await until(() => A.status === 'sinkron'); await calm(A, B); same(A.st, B.st); assert.equal(sv.db.people.a.data.ph, null);
});
test('peran diturunkan jadi view: perubahan tidak hilang dari perangkat, status gagal, lalu terkirim kalau perannya naik lagi', async () => {
  const { sv, A, B } = await two(); B.role = 'view'; B.do(s => patchPerson(s, 'd', { n: 'Rini' })); await until(() => B.status === 'gagal'); await calm(A, B); assert.equal(B.name('d'), 'Rini'); assert.equal(sv.db.people.d.data.n, 'Adik'); assert.equal(B.msgs.length, 1);
  B.role = 'edit'; await B.now(); await calm(A, B); assert.equal(B.status, 'sinkron'); assert.equal(A.name('d'), 'Rini');
});
test('data di perangkat dikosongkan atau diganti pohon lain: pohon online tidak ikut terhapus atau tercampur', async () => {
  const { sv, A, B } = await two(); A.do(() => emptyState()); await nap(80); assert.equal(sv.names().length, 4);
  A.do(() => ({ ...emptyState(), me: 'q', people: { q: { ...family().people.a, id: 'q', n: 'Keluarga lain' } } })); await nap(80); await A.now(); assert.equal(sv.names().length, 4); assert.ok(!sv.names().includes('Keluarga lain')); assert.deepEqual(Object.keys(A.st.people), ['q']); assert.equal(A.status, 'gagal');
  await calm(B); assert.equal(Object.keys(B.st.people).length, 4);
});
test('setelah createTree: yang diubah selama mengunggah dan yang belum sempat terunggah tetap terkirim', async () => {
  const sv = server(), st = seed(sv); delete sv.db.people.d; const A = device(sv, 'A', 'owner', patchPerson(st, 'a', { n: 'Aku Baru' })); await A.open(st); await calm(A);
  assert.deepEqual(sv.names(), ['Adik', 'Aku Baru', 'Bapak', 'Ibu']); assert.equal(A.name('a'), 'Aku Baru');
});
test('stop: tidak ada lagi yang dikirim atau diterima', async () => {
  const { A, B } = await two(); A.close(); const n = A.pushes; A.do(s => patchPerson(s, 'a', { n: 'x' })); B.do(s => patchPerson(s, 'b', { n: 'y' })); await calm(B); await nap(60); assert.equal(A.pushes, n); assert.equal(A.name('b'), 'Bapak');
});
test('kabar anggota dan permintaan diteruskan ke aplikasi', async () => {
  const sv = server(), st = seed(sv), A = device(sv, 'A', 'owner', st), got = []; let cb; const w = A.api.watch; A.api.watch = (id, f) => { cb = f; return w(id, f); }; A.onEvent = m => got.push(m); await A.open(st); cb({ members: true }); cb({ requests: true }); assert.deepEqual(got, [{ members: true }, { requests: true }]); await calm(A);
});
test('acak: 3 perangkat, jaringan putus-sambung, aplikasi ditutup-buka; akhirnya semua sama', async () => {
  for (let seedNo = 1; seedNo <= (+process.env.ACAK || 8); seedNo++) {
    let z = seedNo * 7919; const rnd = n => { z = (z * 1103515245 + 12345) % 2147483648; return Math.floor(z / 65536) % n; };
    const { sv, A, B } = await two('edit', seedNo % 2 ? 7 : 0), C = device(sv, 'C', 'edit', { ...emptyState(), me: 'i' }, 3); await C.open(); await calm(C); const D = [A, B, C], open = new Set(D);
    for (let k = 0; k < 40; k++) {
      const x = D[rnd(3)], ids = Object.keys(x.st.people), id = ids[rnd(ids.length)], act = rnd(10);
      if (act < 4) x.do(s => (s.people[id] ? patchPerson(s, id, { n: 'N' + k }) : s)); else if (act < 6) x.do(s => (s.people[id] ? addPerson(s, id, ['Anak', 'Pasangan'][rnd(2)], { n: 'Baru' + k, at: 100 + k }, { id: 'n' + seedNo + '-' + k })[0] : s)); else if (act === 6) A.do(s => (s.people[id] && removePerson(s, id)) || s); else if (act === 7) x.online = !x.online;
      else if (act === 8 && open.has(x)) { x.close(); open.delete(x); } else if (!open.has(x)) { await x.open(); open.add(x); }
      await nap(rnd(12));
    }
    for (const x of D) { x.online = true; if (!open.has(x)) await x.open(); await x.now(); } await calm(...D); for (const x of D) await x.now(); await calm(...D);
    const S = applyRows(emptyState(), { people: Object.values(sv.db.people), unions: Object.values(sv.db.unions) }); for (const x of D) { same(x.st, S); assert.equal(x.status, 'sinkron'); assert.ok(x.st.people[x.st.me]); history(x.st); units(x.st, rootOf(x.st)); }
  }
});
