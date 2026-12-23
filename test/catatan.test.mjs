// Tes catatan perubahan dan pembatalan di Postgres sungguhan (PGlite). Jalankan: node test/catatan.test.mjs
// Perubahannya dibuat dengan fungsi aplikasi sendiri (kin.js), lalu dikirim seperti sinkron: orang dulu, pernikahan menyusul.
import { after, before, beforeEach, describe as suite, test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeClient, INTI, load, makeDb } from './bantu.mjs';

const U = { dani: '00000000-0000-4000-8000-000000000001', dimas: '00000000-0000-4000-8000-000000000002', wulan: '00000000-0000-4000-8000-000000000003', tamu: '00000000-0000-4000-8000-000000000004', asing: '00000000-0000-4000-8000-000000000005' };
const FOTO = c => 'data:image/jpeg;base64,' + c.repeat(20000);
let db, q, as, kin, his, tree, S;

const P = (id, n, x = {}) => ({ id, n, g: 'L', b: null, dead: false, d: null, pl: '', ph: null, pu: null, s: [], at: 1, ...x });
// Dani, istrinya Sari, anak mereka Rian, bapaknya Hadi.
const seed = () => ({ ...kin.emptyState(), me: 'dani', people: { dani: P('dani', 'Dani', { pu: 'u1' }), sari: P('sari', 'Sari', { g: 'P' }), rian: P('rian', 'Rian', { pu: 'u2', ph: FOTO('r') }), hadi: P('hadi', 'Hadi Suryo', { b: { y: 1965, m: null, d: null } }) }, unions: { u1: { id: 'u1', a: 'hadi', b: null, y: null }, u2: { id: 'u2', a: 'dani', b: 'sari', y: 1990 } } });
const body = ({ id, ...d }) => d, row = (x, deleted = false) => ({ id: x.id, data: body(x), deleted });
const diff = (a, b) => [...Object.values(b).filter(x => JSON.stringify(a[x.id]) !== JSON.stringify(x)).map(x => row(x)), ...Object.values(a).filter(x => !b[x.id]).map(x => row(x, true))];
const send = async (uid, table, rows) => { if (rows.length) await as(uid, async (_, tx) => { for (const r of rows) await tx.query(`insert into ${table} (tree_id, id, data, deleted) values ($1, $2, $3, $4) on conflict (tree_id, id) do update set data = excluded.data, deleted = excluded.deleted`, [tree, r.id, r.data, r.deleted]); }); };
const push = async (uid, next) => { const a = S; await send(uid, 'people', diff(a.people, next.people)); await send(uid, 'unions', diff(a.unions, next.unions)); S = next; };
const edit = (uid, id, d) => push(uid, kin.patchPerson(S, id, d));
const add = async (uid, id, kind, data, opt) => { const [n, x] = kin.addPerson(S, id, kind, data, opt); await push(uid, n); return x; };
// Keadaan pohon di server, dalam bentuk yang sama dengan di aplikasi.
const pull = async () => { const o = {}; for (const t of ['people', 'unions']) o[t] = Object.fromEntries((await q(`select id, data from ${t} where tree_id = $1 and not deleted order by id`, [tree])).map(r => [r.id, { ...r.data, id: r.id }])); return o; };
const same = async (st, m) => { const x = await pull(), sort = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))); assert.deepEqual(x.people, sort(st.people), m); assert.deepEqual(x.unions, sort(st.unions), m); };
const log = () => q('select * from changes where tree_id = $1 order by id', [tree]);
const wait = min => q(`update changes set at = at - make_interval(mins => $1) where tree_id = $2`, [min, tree]); // waktu berlalu
const undo = (uid, id) => as(uid, r => r('select undo_change($1)', [id]));
const last = async (w = {}) => (await log()).filter(c => Object.entries(w).every(([k, v]) => c[k] === v)).pop();
const sync = async () => { S = { ...S, ...(await pull()) }; };
const no = (p, re) => assert.rejects(p, e => { assert.match(e.message, re); return true; });

before(async () => {
  ({ db, q, as } = await makeDb()); ({ kin, his } = await load());
  for (const [n, id] of Object.entries(U)) await q('insert into auth.users (id, email) values ($1, $2)', [id, n + '@contoh.id']);
});
after(() => db.close());
beforeEach(async () => {
  await q('delete from trees'); S = seed(); // satu akun paling banyak 20 pohon
  const js = o => JSON.stringify(Object.values(o).map(x => ({ id: x.id, data: body(x), deleted: false })));
  tree = (await as(U.dani, r => r('select create_tree($1, $2, $3, $4, $5) t', ['Keluarga Dani', 'dani', 'Dani Pratama', js(S.people), js(S.unions)])))[0].t;
  await q(`insert into members (tree_id, user_id, role, name) values ($1, $2, 'edit', 'Dimas Prasetyo'), ($1, $3, 'edit', 'Wulan'), ($1, $4, 'view', 'Tamu')`, [tree, U.dimas, U.wulan, U.tamu]);
  assert.equal((await log()).length, 0, 'isi awal pohon tidak dicatat');
});

suite(`mencatat (${INTI})`, () => {
  test('tambah, ubah, hapus, pulihkan', async () => {
    const x = await add(U.dimas, 'rian', 'Saudara', { n: 'Sekar', g: 'P' });
    let l = await log(); assert.equal(l.length, 1);
    assert.deepEqual([l[0].op, l[0].kind, l[0].ref, l[0].by, l[0].by_name, l[0].before, l[0].after.n, l[0].undone], ['add', 'person', x, U.dimas, 'Dimas Prasetyo', null, 'Sekar', false]);
    await edit(U.wulan, 'hadi', { b: { y: 1966, m: 3, d: 12 } }); const e = await last();
    assert.deepEqual([e.op, e.by_name, e.before.b, e.after.b], ['edit', 'Wulan', { y: 1965, m: null, d: null }, { y: 1966, m: 3, d: 12 }]);
    const old = S; await push(U.dani, kin.removePerson(S, x)); assert.deepEqual([(await last()).op, (await last()).before.n], ['delete', 'Sekar']);
    await push(U.dani, old); assert.deepEqual([(await last()).op, (await last()).after.n], ['restore', 'Sekar']);
    assert.equal((await log()).length, 4);
  });
  test('data yang sama tidak dicatat, begitu juga kosong menjadi null', async () => {
    await send(U.dimas, 'people', Object.values(S.people).map(x => row(x))); const { pl, ...rest } = S.people.hadi; await send(U.dimas, 'people', [row({ ...rest, pl, k: null })]);
    assert.equal((await log()).length, 0);
    await send(U.dani, 'people', [{ id: 'hantu', data: { n: 'Hantu' }, deleted: true }]); assert.equal((await log()).length, 0, 'baris yang lahir sudah terhapus');
  });
  test('nama kedua orang ikut tersimpan di catatan pernikahan', async () => {
    const x = await add(U.dimas, 'rian', 'Pasangan', { n: 'Rini Astuti', k: 'Rin', g: 'P' }, { wed: 2015 }), u = await last({ kind: 'union' });
    assert.equal(u.op, 'add'); assert.deepEqual(u.after._.n, { rian: { n: 'Rian' }, [x]: { n: 'Rini Astuti', k: 'Rin' } });
  });
  test('kunci "_" titipan klien dibuang, memindah baris ditolak', async () => {
    await send(U.dimas, 'people', [row({ ...S.people.hadi, n: 'Hadi', _: { undo: 1, ph: 'x' } })]); assert.equal((await last()).after._, undefined);
    await no(as(U.dimas, r => r(`update people set id = 'lain' where tree_id = $1 and id = 'hadi'`, [tree])), /./);
  });
});

suite('foto', () => {
  test('edit lain tidak menggandakan foto, pembatalannya tetap mengembalikan foto', async () => {
    await edit(U.dimas, 'rian', { pl: 'Solo' }); const c = await last();
    assert.ok(JSON.stringify([c.before, c.after]).length < 1000); assert.ok(!('ph' in c.before) && !('ph' in c.after)); assert.equal(c.before._.ph, c.after._.ph);
    await undo(U.dimas, c.id); await same(seed());
  });
  test('ganti foto: yang lama disimpan sekali dan bisa kembali', async () => {
    await edit(U.dimas, 'rian', { ph: FOTO('b') }); const c = await last();
    assert.equal(c.before.ph, FOTO('r')); assert.ok(!('ph' in c.after)); assert.notEqual(c.before._.ph, c.after._.ph);
    await undo(U.dimas, c.id); await same(seed()); const u = await last(); assert.equal(u.before.ph, FOTO('b'));
    await undo(U.dimas, u.id); assert.equal((await pull()).people.rian.ph, FOTO('b'), 'membatalkan pembatalan');
  });
  test('hapus dan tambah foto', async () => {
    await edit(U.dimas, 'rian', { ph: null }); let c = await last(); assert.equal(c.before.ph, FOTO('r')); assert.equal(c.after.ph, null); await undo(U.dimas, c.id); await same(seed());
    await wait(5); await sync(); await edit(U.dimas, 'hadi', { ph: FOTO('h') }); c = await last({ ref: 'hadi' }); assert.equal(c.before.ph, null); assert.ok(JSON.stringify(c).length < 1500);
    await undo(U.dimas, c.id); await same(seed());
  });
  test('orang berfoto dihapus lalu dikembalikan, fotonya utuh', async () => {
    await push(U.dani, kin.removePerson(S, 'rian')); const c = await last({ kind: 'person' }); assert.ok(!('ph' in c.before)); await undo(U.dani, c.id); await same(seed());
  });
  test('foto dibuang klien saat menghapus pun tetap kembali', async () => {
    const { ph, ...r } = S.people.rian; await send(U.dani, 'people', [row(r, true)]); const c = await last(); assert.equal(c.before.ph, FOTO('r')); await undo(U.dani, c.id); await same(seed());
  });
  test('foto di dalam edit beruntun', async () => {
    await edit(U.dimas, 'rian', { pl: 'Solo' }); await edit(U.dimas, 'rian', { ph: FOTO('b') }); await edit(U.dimas, 'rian', { ph: FOTO('c') });
    let l = await log(); assert.equal(l.length, 1); assert.equal(l[0].before.ph, FOTO('r'));
    await edit(U.dimas, 'rian', { ph: FOTO('r') }); l = await log(); assert.equal(l.length, 1); assert.ok(!('ph' in l[0].before), 'foto kembali semula, salinannya dibuang');
    await undo(U.dimas, l[0].id); await same(seed());
  });
});

suite('penggabungan dan batas', () => {
  test('edit beruntun orang yang sama dalam 2 menit jadi satu', async () => {
    await edit(U.wulan, 'hadi', { pl: 'S' }); await edit(U.wulan, 'hadi', { pl: 'Solo' }); await wait(1); await edit(U.wulan, 'hadi', { b: { y: 1966, m: null, d: null } });
    const l = await log(); assert.equal(l.length, 1); assert.deepEqual([l[0].before.pl, l[0].after.pl, l[0].before.b.y, l[0].after.b.y], ['', 'Solo', 1965, 1966]);
    await undo(U.wulan, l[0].id); await same(seed());
  });
  test('lewat 2 menit, orang lain, atau baris lain: catatan sendiri', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); await wait(3); await edit(U.wulan, 'hadi', { pl: 'Klaten' }); assert.equal((await log()).length, 2);
    await edit(U.dimas, 'hadi', { pl: 'Boyolali' }); await edit(U.wulan, 'hadi', { pl: 'Sragen' }); await edit(U.wulan, 'sari', { pl: 'Sragen' }); assert.equal((await log()).length, 5);
  });
  test('kembali seperti semula: catatannya hilang', async () => { await edit(U.wulan, 'hadi', { pl: 'Solo' }); await edit(U.wulan, 'hadi', { pl: '' }); assert.equal((await log()).length, 0); });
  test('membetulkan orang yang baru ditambahkan masuk ke catatan penambahannya', async () => {
    const x = await add(U.dimas, 'rian', 'Saudara', { n: 'Seakr' }); await edit(U.dimas, x, { n: 'Sekar' }); const l = await log(); assert.equal(l.length, 1); assert.deepEqual([l[0].op, l[0].after.n, l[0].before], ['add', 'Sekar', null]);
    await undo(U.dimas, l[0].id); await same(seed());
  });
  test('edit setelah pembatalan tidak menyatu dengan catatan pembatalannya', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); await undo(U.wulan, (await last()).id); await sync(); await edit(U.wulan, 'hadi', { pl: 'Klaten' }); assert.equal((await log()).length, 3);
  });
  test('tahun menikah yang diisi menyusul masuk ke catatan pernikahannya, namanya tetap ada', async () => {
    await add(U.dimas, 'rian', 'Pasangan', { n: 'Rini' }); const u = Object.values(S.unions).find(x => x.a === 'rian'); await push(U.dimas, kin.patchUnion(S, u.id, { y: 2015 }));
    const l = (await log()).filter(c => c.kind === 'union'); assert.equal(l.length, 1); assert.equal(l[0].after.y, 2015); assert.equal(l[0].after._.n.rian.n, 'Rian');
  });
  test('trah.bulk: create_tree dengan 300 orang tidak membanjiri catatan, sesudahnya normal lagi', async () => {
    const p = JSON.stringify(Array.from({ length: 300 }, (_, i) => ({ id: 'p' + i, data: { n: 'Orang ' + i, pu: null, s: [] }, deleted: false })));
    const t = await as(U.dani, async r => { const [{ t }] = await r('select create_tree($1, $2, $3, $4, $5) t', ['Besar', 'p0', 'Dani', p, '[]']); await r(`update people set data = data || '{"pl":"Solo"}' where tree_id = $1 and id = 'p1'`, [t]); return t; });
    const l = await q('select op, ref from changes where tree_id = $1', [t]); assert.deepEqual(l, [{ op: 'edit', ref: 'p1' }]);
  });
  test('hanya 1000 catatan terakhir per pohon yang disimpan', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); const first = (await last()).id;
    await as(U.dimas, r => r(`insert into people (tree_id, id, data) select $1, 'x' || i, jsonb_build_object('n', 'X' || i) from generate_series(1, 1005) i`, [tree]));
    const l = await log(); assert.equal(l.length, 1000); assert.ok(l[0].id > first); assert.equal(l[999].ref, 'x1005');
    await no(undo(U.wulan, first), /tidak ditemukan/);
  });
});

suite('membatalkan', () => {
  test('edit: data kembali, tercatat, dan ditandai', async () => {
    await edit(U.wulan, 'hadi', { b: { y: 1966, m: 3, d: 12 }, s: [{ id: 's1', y: 1985, t: 'Pindah', x: '' }] }); const c = await last(); await undo(U.wulan, c.id); await same(seed());
    const l = await log(); assert.equal(l.length, 2); assert.equal(l[0].undone, true); assert.deepEqual([l[1].op, l[1].by, l[1].after._.undo, l[1].undone], ['edit', U.wulan, c.id, false]);
    await no(undo(U.wulan, c.id), /sudah dibatalkan/);
  });
  test('membatalkan pembatalan membuat perubahan aslinya berlaku lagi', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); const c = await last(); await undo(U.wulan, c.id); await undo(U.wulan, (await last()).id);
    assert.equal((await pull()).people.hadi.pl, 'Solo'); let l = await log(); assert.deepEqual(l.map(x => x.undone), [false, true, false]); await undo(U.dani, c.id); await same(seed());
  });
  for (const [kind, from] of [['Anak', 'dani'], ['Anak', 'rian'], ['Saudara', 'rian'], ['Pasangan', 'rian'], ['Pasangan', 'hadi'], ['Orang tua', 'hadi'], ['Orang tua', 'dani']]) test(`penambahan ${kind.toLowerCase()} dari ${from}, bolak-balik`, async () => {
    const x = await add(U.dimas, from, kind, { n: 'Baru', ph: FOTO('n') }), full = S, c = await last({ ref: x }); await undo(U.dimas, c.id); await same(seed());
    const l = await log(); assert.equal(l.filter(a => !a.after._?.undo && !a.undone).length, 0, 'semua catatan langkah itu ditandai batal');
    await undo(U.dimas, (await last({ ref: x })).id); await same(full, 'dikembalikan lagi'); await undo(U.dimas, (await last({ ref: x })).id); await same(seed());
  });
  test('penghapusan orang mengembalikan hubungannya juga', async () => {
    for (const [f, kind] of [['rian', 'Pasangan'], ['hadi', 'Orang tua'], ['hadi', 'Pasangan'], ['rian', 'Anak']]) {
      const x = await add(U.dani, f, kind, { n: 'Baru ' + kind }); await wait(5); const full = S, n = kin.removePerson(S, x); assert.ok(n, kind);
      await push(U.dani, n); await wait(3); const c = await last({ ref: x, op: 'delete' }); await undo(U.dani, c.id); await same(full, `${kind} dari ${f}`); assert.equal((await last({ ref: x })).op, 'restore'); await wait(5); await sync();
    }
  });
  test('menghapus istri yang punya anak lalu dikembalikan', async () => { await push(U.dani, kin.removePerson(S, 'sari')); assert.equal((await pull()).unions.u2.b, null); await undo(U.dani, (await last({ kind: 'person' })).id); await same(seed()); });
  test('dua langkah yang terkirim sebagai satu catatan: hanya hubungannya yang dibatalkan', async () => {
    const [n, x] = kin.addPerson(kin.patchPerson(S, 'hadi', { pl: 'Solo' }), 'hadi', 'Orang tua', { n: 'Sastro' }); await push(U.dimas, n); // diubah dan diberi bapak saat offline
    await undo(U.dimas, (await last({ ref: x })).id); await same(kin.patchPerson(seed(), 'hadi', { pl: 'Solo' })); const h = (await log()).filter(c => c.ref === 'hadi'); assert.deepEqual(h.map(c => c.undone), [false, false]);
  });
  test('dua orang tua ditambahkan sekaligus, satu dibatalkan', async () => {
    let [n, a] = kin.addPerson(S, 'hadi', 'Orang tua', { n: 'Sastro' }), b; [n, b] = kin.addPerson(n, 'hadi', 'Orang tua', { n: 'Minah', g: 'P' }); await push(U.dimas, n);
    await undo(U.dimas, (await last({ ref: b })).id); const now = await pull(), u = now.unions[now.people.hadi.pu]; assert.deepEqual([u.a, u.b, !!now.people[a], !!now.people[b]], [a, null, true, false]);
  });
  test('pemulihan', async () => {
    const old = S, gone = kin.removePerson(S, 'rian'); await push(U.dani, gone); await wait(5); await push(U.dani, old); const c = await last({ op: 'restore' }); await undo(U.dani, c.id); await same(gone);
  });
  test('tahun menikah', async () => { await push(U.wulan, kin.patchUnion(S, 'u2', { y: 1991 })); await undo(U.wulan, (await last()).id); await same(seed()); });
  test('urut dari yang terbaru', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); const a = (await last()).id; await edit(U.dimas, 'hadi', { pl: 'Klaten' }); const b = (await last()).id;
    await no(undo(U.dani, a), /Hadi Suryo sudah diubah lagi oleh Dimas/); await undo(U.dani, b); await undo(U.dani, a); await same(seed());
  });
});

suite('ditolak', () => {
  test('sudah diubah lagi setelahnya, data terbaru tidak tertimpa', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); const c = await last(); await edit(U.dimas, 'hadi', { b: { y: 1967, m: null, d: null } }); const now = await pull();
    await no(undo(U.wulan, c.id), /Hadi Suryo sudah diubah lagi oleh Dimas Prasetyo setelah itu/); assert.deepEqual(await pull(), now); assert.equal((await log()).length, 2);
  });
  test('perubahan tanpa catatan (bulk) pun ketahuan', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); const c = await last(); await q(`begin; `); await q(`select set_config('trah.bulk', '1', true)`); await q(`update people set data = data || '{"pl":"Bogor"}' where tree_id = $1 and id = 'hadi'`, [tree]); await q('commit');
    await no(undo(U.wulan, c.id), /sudah diubah lagi setelah itu/);
  });
  test('orang yang kemudian punya anak, pasangan, atau orang tua', async () => {
    const x = await add(U.dimas, 'rian', 'Saudara', { n: 'Sekar', g: 'P' }), c = await last(); await wait(5); const y = await add(U.wulan, x, 'Pasangan', { n: 'Bagas' });
    await no(undo(U.dimas, c.id), /Sekar sudah punya pasangan di pohon/); await wait(5); await add(U.wulan, x, 'Anak', { n: 'Bima' }); await no(undo(U.dimas, c.id), /Sekar sudah punya anak di pohon \(Bima\)/);
    await no(undo(U.wulan, (await last({ ref: y, op: 'add' })).id), /Bagas sudah punya anak di pohon \(Bima\)/);
    const z = await add(U.dimas, 'hadi', 'Orang tua', { n: 'Sastro', k: 'Mbah Sastro' }); const cz = await last({ ref: z }); await wait(5); await add(U.dimas, z, 'Orang tua', { n: 'Buyut' }); await no(undo(U.dimas, cz.id), /Mbah Sastro (sudah diubah lagi|menghubungkan)/);
  });
  test('istri baru yang langsung diberi anak', async () => { const x = await add(U.dimas, 'rian', 'Pasangan', { n: 'Rini' }), c = await last({ ref: x }); await add(U.dimas, x, 'Anak', { n: 'Bima' }); await no(undo(U.dimas, c.id), /Rini sudah punya anak/); });
  test('dua orang ditambahkan sekaligus saat offline, anaknya ikut menahan', async () => {
    let [n, x] = kin.addPerson(S, 'rian', 'Pasangan', { n: 'Rini' }); [n] = kin.addPerson(n, x, 'Anak', { n: 'Bima' }); await push(U.dimas, n); await no(undo(U.dimas, (await last({ ref: x })).id), /Rini sudah punya anak/); await same(n);
  });
  test('memutus hubungan saja tanpa orangnya', async () => {
    await add(U.dimas, 'rian', 'Pasangan', { n: 'Rini' }); await no(undo(U.dimas, (await last({ kind: 'union' })).id), /terputus dari pohon/);
    await wait(5); await add(U.dimas, 'hadi', 'Orang tua', { n: 'Sastro' }); await no(undo(U.dimas, (await last({ ref: 'hadi' })).id), /terputus dari pohon/);
  });
  test('tempatnya sudah diisi orang lain', async () => {
    const x = await add(U.dani, 'hadi', 'Pasangan', { n: 'Lestari' }); await wait(5); await push(U.dani, kin.removePerson(S, x)); const c = await last({ ref: x, op: 'delete' }); await wait(5); await add(U.dani, 'hadi', 'Pasangan', { n: 'Ningsih' });
    await no(undo(U.dani, c.id), /Tempat Lestari di keluarganya sudah diisi/);
  });
  test('keluarga terdekatnya sudah tidak ada', async () => {
    const x = await add(U.dani, 'rian', 'Pasangan', { n: 'Rini' }), y = await add(U.dani, x, 'Orang tua', { n: 'Pak Rini' }); await wait(5);
    await push(U.dani, kin.removePerson(S, y)); const c = await last({ ref: y, op: 'delete' }); await wait(5); await push(U.dani, kin.removePerson(S, x)); await no(undo(U.dani, c.id), /Keluarga terdekat Pak Rini sudah tidak ada|terputus/);
  });
  test('orang yang dipakai anggota sebagai dirinya', async () => {
    const x = await add(U.dimas, 'rian', 'Saudara', { n: 'Dimas' }), c = await last(); await q('update members set person_id = $1 where tree_id = $2 and user_id = $3', [x, tree, U.wulan]); await no(undo(U.dimas, c.id), /dipakai Wulan sebagai dirinya/);
  });
});

suite('percobaan curang', () => {
  test('editor membatalkan milik orang lain, view, bukan anggota, belum login', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); const c = await last();
    await no(undo(U.dimas, c.id), /yang kamu buat sendiri/); await no(undo(U.tamu, c.id), /hanya bisa melihat/); await no(undo(U.asing, c.id), /tidak ditemukan/); await no(undo(U.asing, 999999), /tidak ditemukan/); await no(undo(null, c.id), /permission denied/);
    await undo(U.dani, c.id); await same(seed());
  });
  test('editor yang diturunkan jadi view atau dikeluarkan tidak bisa membatalkan miliknya lagi', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); const c = await last(); await q(`update members set role = 'view' where tree_id = $1 and user_id = $2`, [tree, U.wulan]); await no(undo(U.wulan, c.id), /hanya bisa melihat/);
    await q('delete from members where tree_id = $1 and user_id = $2', [tree, U.wulan]); await no(undo(U.wulan, c.id), /tidak ditemukan/);
  });
  test('editor tidak bisa menghapus orang lewat jalan memutar', async () => {
    await no(send(U.dimas, 'people', [row(S.people.rian, true)]), /./); assert.ok((await pull()).people.rian);
    const old = S; await push(U.dani, kin.removePerson(S, 'rian')); await wait(5); await push(U.dimas, old); const c = await last({ op: 'restore' }); assert.equal(c.by, U.dimas); // memulihkan orang buatan Dani, lalu "membatalkannya"
    await no(undo(U.dimas, c.id), /ditambahkan orang lain/); assert.ok((await pull()).people.rian); await undo(U.dani, c.id); assert.ok(!(await pull()).people.rian);
  });
  test('setelah pembatalan, larangan menghapus tetap berlaku di transaksi yang sama', async () => {
    const x = await add(U.dimas, 'rian', 'Saudara', { n: 'Sekar' }), c = await last();
    await no(as(U.dimas, async r => { await r('select undo_change($1)', [c.id]); await r(`update people set deleted = true where tree_id = $1 and id = 'rian'`, [tree]); }), /./); assert.ok((await pull()).people[x] && (await pull()).people.rian);
  });
  test('membaca catatan: pemilik dan editor saja', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); const n = uid => as(uid, async r => (await r('select id from changes where tree_id = $1', [tree])).length);
    assert.deepEqual([await n(U.dani), await n(U.dimas), await n(U.tamu), await n(U.asing)], [1, 1, 0, 0]); await no(n(null), /permission denied/);
  });
  test('menulis langsung ke changes selalu ditolak, juga untuk pemilik', async () => {
    await edit(U.wulan, 'hadi', { pl: 'Solo' }); const c = await last();
    for (const uid of [U.dani, U.dimas, U.tamu, U.asing, null]) for (const s of [`insert into changes (tree_id, by_name, kind, ref, op) values ('${tree}', 'Palsu', 'person', 'hadi', 'edit')`, `update changes set undone = true where id = ${c.id}`, `delete from changes where id = ${c.id}`, 'truncate changes']) await no(as(uid, r => r(s)), /permission denied/);
    assert.deepEqual(await last(), c);
  });
  test('fungsi dalam tidak bisa dipanggil klien', async () => {
    for (const f of [`undo_put('person', '${tree}', 'rian', '{}', true, 1)`, 'undo_mark(1)', `tree_health('${tree}')`, `change_snap('{}', false)`]) await no(as(U.dani, r => r(`select ${f}`)), /permission denied/);
    const open = await q(`select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname ~ '^(undo_|change_|tree_health|log_change)') and has_function_privilege('authenticated', p.oid, 'execute')`); assert.deepEqual(open, [{ proname: 'undo_change' }]);
    const loose = await q(`select proname from pg_proc where proname ~ '^(undo_|change_|tree_health|log_change)' and not coalesce(proconfig::text, '') ~ 'search_path'`); assert.deepEqual(loose, []);
  });
});

suite('acak', () => {
  // Pohon yang tumbuh acak lewat fungsi aplikasi. Membatalkan langkah terakhir harus persis mengembalikan keadaan sebelumnya,
  // dan membatalkan langkah lama hanya boleh ditolak tanpa bekas atau menghasilkan pohon yang tetap tersambung.
  for (const bibit of [7, 21, 42]) test(`bibit ${bibit}`, async () => {
    let r = bibit, n = 0, undone = 0, refused = 0; const rnd = k => { r = (r * 48271) % 2147483647; return r % k; }, pick = l => l[rnd(l.length)];
    const whole = st => { const seen = new Set(['dani']), todo = ['dani']; while (todo.length) { const x = todo.pop(); for (const y of [...kin.parents(st, x), ...kin.partners(st, x), ...kin.kids(st, x).map(p => p.id)]) if (!seen.has(y)) { seen.add(y); todo.push(y); } } return seen.size === Object.keys(st.people).length; };
    const sound = st => Object.values(st.people).every(p => !p.pu || st.unions[p.pu]) && Object.values(st.unions).every(u => [u.a, u.b].every(x => !x || st.people[x])) && whole(st);
    for (let i = 0; i < 70; i++) {
      const prev = S, id = pick(Object.keys(S.people)), who = rnd(3) ? U.dimas : U.dani, act = rnd(10); let ref = id, by = who;
      if (act < 5) { const kind = pick(kin.KINDS); if (kin.whyNot(S, id, kind)) continue; ref = await add(who, id, kind, { n: 'Orang ' + ++n, g: pick(['L', 'P']), ph: rnd(3) ? null : FOTO('z').slice(0, 300) + n }); }
      else if (act < 7) { const next = kin.removePerson(S, id); if (!next) continue; await push((by = U.dani), next); }
      else if (act < 9) await edit(who, id, pick([{ pl: 'Kota ' + i }, { b: { y: 1800 + i, m: null, d: null } }, { ph: FOTO('y').slice(0, 300) + i }, { s: [{ id: 's' + i, y: 1990, t: 'Cerita', x: '' }] }]));
      else { const u = pick(Object.keys(S.unions)); if (!u) continue; await push(who, kin.patchUnion(S, u, { y: 1900 + i })); ref = u; }
      await same(S);
      if (rnd(2)) { await undo(by, (await last({ ref })).id); await same(prev, `langkah ${i}`); undone++; await sync(); }
      await wait(5);
      if (!rnd(3)) { const old = pick(await log()), now = await pull(); try { await undo(U.dani, old.id); undone++; } catch (e) { assert.match(e.message, /^[A-Z].*\.$/); assert.equal(e.code, 'P0001'); assert.deepEqual(await pull(), now); refused++; } await sync(); assert.ok(sound(S), `langkah ${i}: ${JSON.stringify(old).slice(0, 300)}`); await wait(5); }
    }
    assert.ok(undone > 15 && refused > 3, `${undone} batal, ${refused} ditolak`);
  });
});

suite('historyApi', () => {
  test('memuat berhalaman, membatalkan, dan pesan galat', async () => {
    for (let i = 0; i < 7; i++) await add(U.dimas, 'rian', 'Saudara', { n: 'Adik ' + i });
    const api = his.historyApi(fakeClient(as, U.dimas)), a = await api.changes(tree, { limit: 3 }), b = await api.changes(tree, { before: a[2].id, limit: 3 }), c = await api.changes(tree, { before: b[2].id, limit: 3 });
    assert.deepEqual([a.length, b.length, c.length], [3, 3, 1]); assert.deepEqual([...a, ...b, ...c].map(x => x.after.n), [6, 5, 4, 3, 2, 1, 0].map(i => 'Adik ' + i)); assert.deepEqual(Object.keys(a[0]), ['id', 'at', 'by', 'by_name', 'kind', 'ref', 'op', 'before', 'after', 'undone']);
    await api.undo(a[0].id); assert.equal((await api.changes(tree, { limit: 1 }))[0].op, 'delete'); await assert.rejects(api.undo(a[0].id), { message: 'Perubahan ini sudah dibatalkan.' });
    assert.equal(his.describe((await api.changes(tree, { limit: 1 }))[0], S).title, 'Dimas membatalkan penambahan Adik');
    assert.deepEqual(await his.historyApi(fakeClient(as, U.tamu)).changes(tree), []);
    const off = { from: () => ({ select() { return this; }, eq() { return this; }, order() { return this; }, limit: () => Promise.resolve({ data: null, error: { message: 'TypeError: Failed to fetch', code: '' } }) }) }; await assert.rejects(his.historyApi(off).changes(tree), /Periksa internetmu/);
  });
});
