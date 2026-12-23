// node --test test/inti.test.mjs
// Membuktikan aturan izin di docs/cloud.md langsung di Postgres (PGlite), termasuk percobaan curang.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { as, makeDb, SQL, uid } from './alat.mjs';

const [OWN, EDIT, VIEW, OUT, PEND] = [1, 2, 3, 4, 5].map(uid), P = n => JSON.stringify({ n, g: null, s: [] });
let db, T, T2;
const no = (code, u, sql, args) => assert.rejects(as(db, u, sql, args), e => { assert.equal(e.code, code, `${e.code} ${e.message}`); return true; });
const su = async (sql, args) => (await db.query(sql, args)).rows;
const row = async (id, tb = 'people') => (await su(`select * from ${tb} where tree_id = $1 and id = $2`, [T, id]))[0];
const make = (u, name = 'Trah Contoh', people = [{ id: 'a', data: { n: 'Aku' } }, { id: 'b', data: { n: 'Bapak' } }], unions = [{ id: 'u', data: { a: 'b', b: null, y: 1980 } }], me = 'a') =>
  as(db, u, 'select create_tree($1, $2, $3, $4, $5) as id', [name, me, 'Budi', JSON.stringify(people), JSON.stringify(unions)]).then(r => r[0].id);

before(async () => {
  db = await makeDb(); T = await make(OWN); T2 = await make(OUT, 'Pohon Lain', [{ id: 'z', data: { n: 'Orang lain' } }], [], 'z');
  await su(`insert into members (tree_id, user_id, role, name) values ($1, $2, 'edit', 'Eka'), ($1, $3, 'view', 'Vina')`, [T, EDIT, VIEW]);
  await su(`insert into invites (code, tree_id, created_by) values ('KODE', $1, $2)`, [T, OWN]);
  await su(`insert into requests (tree_id, user_id, name, role) values ($1, $2, 'Putri', 'edit')`, [T, PEND]);
  await su(`insert into changes (tree_id, by, kind, ref, op) values ($1, $2, 'person', 'a', 'add')`, [T, OWN]);
});

test('create_tree: pohon, pemilik, orang, dan pernikahan jadi sekaligus', async () => {
  assert.deepEqual(await as(db, OWN, 'select name, owner from trees'), [{ name: 'Trah Contoh', owner: OWN }]);
  assert.deepEqual(await as(db, OWN, 'select role, person_id, name from members where user_id = $1', [OWN]), [{ role: 'owner', person_id: 'a', name: 'Budi' }]);
  assert.deepEqual((await as(db, OWN, 'select id, data, updated_by from people order by id')).map(r => [r.id, r.data.n, r.updated_by]), [['a', 'Aku', OWN], ['b', 'Bapak', OWN]]);
  assert.deepEqual((await as(db, OWN, 'select data from unions'))[0].data, { a: 'b', b: null, y: 1980 });
});
test('create_tree: ditolak untuk tamu, nama kosong, "kamu" yang tidak ada, dan tidak meninggalkan sisa', async () => {
  const n = (await su('select count(*)::int n from trees'))[0].n;
  await assert.rejects(make(null), e => e.code === '42501'); await assert.rejects(make(EDIT, '   '), e => e.code === 'P0001'); await assert.rejects(make(EDIT, 'x'.repeat(61)), e => e.code === 'P0001');
  await assert.rejects(make(EDIT, 'Uji', undefined, undefined, 'tidakada'), e => e.code === 'P0001');
  assert.equal((await su('select count(*)::int n from trees'))[0].n, n);
});

test('role_in: peran sesuai, bukan anggota null, tidak bisa mengintip peran orang lain', async () => {
  for (const [u, r] of [[OWN, 'owner'], [EDIT, 'edit'], [VIEW, 'view'], [OUT, null]]) assert.equal((await as(db, u, 'select role_in($1) r', [T]))[0].r, r);
});

test('lihat orang, pernikahan, anggota: pemilik, edit, view ya; bukan anggota tidak', async () => {
  for (const u of [OWN, EDIT, VIEW]) { assert.equal((await as(db, u, 'select 1 from people')).length, 2); assert.equal((await as(db, u, 'select 1 from unions')).length, 1); assert.equal((await as(db, u, 'select 1 from members')).length, 3); assert.equal((await as(db, u, 'select 1 from trees')).length, 1); }
  for (const tb of ['people', 'unions', 'members']) assert.equal((await as(db, OUT, `select 1 from ${tb} where tree_id = $1`, [T])).length, 0);
  assert.equal((await as(db, OUT, 'select 1 from trees where id = $1', [T])).length, 0);
  assert.equal((await as(db, PEND, 'select 1 from people')).length, 0); // baru minta izin, belum boleh melihat
});

test('tambah dan ubah: pemilik dan edit ya', async () => {
  for (const [u, id] of [[OWN, 'o1'], [EDIT, 'e1']]) {
    await as(db, u, 'insert into people (tree_id, id, data) values ($1, $2, $3)', [T, id, P(id)]); await as(db, u, 'insert into unions (tree_id, id, data) values ($1, $2, $3)', [T, 'u' + id, '{"a":"a","b":null,"y":null}']);
    assert.equal((await as(db, u, 'update people set data = $3 where tree_id = $1 and id = $2 returning id', [T, id, P('Baru')])).length, 1);
    assert.equal((await row(id)).updated_by, u); assert.equal((await row(id)).data.n, 'Baru');
  }
});
test('tambah dan ubah: view dan bukan anggota tidak', async () => {
  await no('42501', VIEW, 'insert into people (tree_id, id, data) values ($1, $2, $3)', [T, 'v1', P('x')]);
  await no('42501', VIEW, 'update people set data = $2 where tree_id = $1', [T, P('dirusak')]);
  await no('42501', VIEW, 'update unions set data = $2 where tree_id = $1', [T, '{"a":null,"b":null,"y":1}']);
  await no('42501', OUT, 'insert into people (tree_id, id, data) values ($1, $2, $3)', [T, 'x1', P('x')]);
  await no('42501', OUT, 'insert into unions (tree_id, id, data) values ($1, $2, $3)', [T, 'x1', '{}']);
  assert.equal((await as(db, OUT, 'update people set data = $2 where tree_id = $1 returning id', [T, P('dirusak')])).length, 0);
  await no('42501', OUT, 'insert into people (tree_id, id, data) values ($1, $2, $3) on conflict (tree_id, id) do update set data = excluded.data', [T, 'a', P('dirusak')]);
  assert.equal((await row('a')).data.n, 'Aku');
});

test('hapus: hanya pemilik; edit, view, dan bukan anggota tidak, lewat jalan mana pun', async () => {
  await as(db, OWN, 'insert into people (tree_id, id, data) values ($1, $2, $3)', [T, 'h', P('Hapus aku')]);
  await no('42501', EDIT, `update people set deleted = true where tree_id = $1 and id = 'h'`, [T]);
  await no('42501', EDIT, `update unions set deleted = true where tree_id = $1`, [T]);
  await no('42501', EDIT, `insert into people (tree_id, id, data, deleted) values ($1, 'h', $2, true) on conflict (tree_id, id) do update set deleted = excluded.deleted`, [T, P('x')]);
  await no('42501', EDIT, `insert into people (tree_id, id, data, deleted) values ($1, 'baru', $2, true)`, [T, P('x')]);
  await no('42501', VIEW, `update people set deleted = true where tree_id = $1 and id = 'h'`, [T]);
  await as(db, OUT, `update people set deleted = true where tree_id = $1 and id = 'h'`, [T]);
  assert.equal((await row('h')).deleted, false);
  await as(db, OWN, `update people set deleted = true where tree_id = $1 and id = 'h'`, [T]); assert.equal((await row('h')).deleted, true); assert.equal((await row('h')).data.n, 'Hapus aku');
  await as(db, EDIT, `update people set deleted = false where tree_id = $1 and id = 'h'`, [T]); assert.equal((await row('h')).deleted, false); // mengembalikan boleh
});
test('hapus lewat fungsi security definer tetap bisa (dipakai tahap 4 untuk membatalkan "tambah" milik sendiri)', async () => {
  await su(`create function public.uji_batal(t uuid, p text) returns void language sql security definer set search_path = '' as $$ update public.people set deleted = true where tree_id = t and id = p $$; `);
  await as(db, EDIT, 'select uji_batal($1, $2)', [T, 'e1']); const r = await row('e1'); assert.equal(r.deleted, true); assert.equal(r.updated_by, EDIT);
  await su('drop function public.uji_batal(uuid, text)');
});

test('curang: updated_by dan updated_at tidak bisa diisi klien, dan selalu dari server', async () => {
  await no('42501', EDIT, `update people set data = $2, updated_by = $3 where tree_id = $1 and id = 'a'`, [T, P('x'), OWN]);
  await no('42501', EDIT, `update people set updated_at = '2000-01-01' where tree_id = $1`, [T]);
  await no('42501', EDIT, `insert into people (tree_id, id, data, updated_by) values ($1, 'c1', $2, $3)`, [T, P('x'), OWN]);
  // andai haknya bocor pun, trigger tetap menimpanya
  await su('grant update on people to authenticated');
  await as(db, EDIT, `update people set data = $2, updated_by = $3, updated_at = '2000-01-01' where tree_id = $1 and id = 'b'`, [T, P('Bapak B'), OWN]);
  const r = await row('b'); assert.equal(r.updated_by, EDIT); assert.ok(Date.now() - r.updated_at < 60000);
  await su('revoke update on people from authenticated; ').then(() => su('grant update (tree_id, id, data, deleted) on people to authenticated'));
});
test('updated_at selalu naik per baris, dan simpan ulang isi yang sama tidak mengubah apa pun', async () => {
  const a = (await row('a')).updated_at, t = async () => (await su(`select updated_at::text x from people where tree_id = $1 and id = 'a'`, [T]))[0].x, l = [];
  for (let i = 0; i < 5; i++) { await as(db, OWN, `update people set data = $2 where tree_id = $1 and id = 'a'`, [T, P('Aku ' + i)]); l.push(await t()); }
  assert.equal(new Set(l).size, 5); assert.deepEqual([...l].sort(), l); assert.ok((await row('a')).updated_at >= a);
  assert.equal((await as(db, OWN, `update people set data = $2 where tree_id = $1 and id = 'a' returning id`, [T, P('Aku 4')])).length, 0); assert.equal(await t(), l[4]);
  await as(db, OWN, `update people set data = $2 where tree_id = $1 and id = 'a'`, [T, P('Aku')]);
});
test('curang: baris tidak bisa dipindah ke pohon atau id lain, walau memiliki pohon tujuannya', async () => {
  await su(`insert into members (tree_id, user_id, role) values ($1, $2, 'edit')`, [T2, EDIT]);
  await no('42501', EDIT, `update people set tree_id = $2 where tree_id = $1 and id = 'a'`, [T, T2]); await no('42501', OWN, `update people set id = 'zz' where tree_id = $1 and id = 'a'`, [T]);
  await su(`delete from members where tree_id = $1 and user_id = $2`, [T2, EDIT]);
});

test('curang: menambah diri ke members, mengubah peran, mengambil alih pohon', async () => {
  await no('42501', OUT, `insert into members (tree_id, user_id, role) values ($1, $2, 'owner')`, [T, OUT]);
  for (const u of [OWN, EDIT, VIEW]) { await no('42501', u, `update members set role = 'owner' where user_id = $1`, [u]); await no('42501', u, `update trees set owner = $1`, [u]); await no('42501', u, `insert into trees (name, owner) values ('x', $1)`, [u]); }
  assert.equal((await as(db, VIEW, 'select role_in($1) r', [T]))[0].r, 'view');
});
test('undangan dan permintaan: pemilik melihat semua, peminta hanya miliknya, yang lain tidak; tidak ada yang bisa menulis langsung', async () => {
  assert.equal((await as(db, OWN, 'select 1 from invites')).length, 1); assert.equal((await as(db, OWN, 'select 1 from requests')).length, 1);
  for (const u of [EDIT, VIEW, OUT, PEND]) assert.equal((await as(db, u, 'select 1 from invites')).length, 0);
  for (const u of [EDIT, VIEW, OUT]) assert.equal((await as(db, u, 'select 1 from requests')).length, 0);
  assert.deepEqual(await as(db, PEND, 'select name, status from requests'), [{ name: 'Putri', status: 'pending' }]);
  await no('42501', PEND, `update requests set status = 'accepted'`); await no('42501', PEND, `insert into requests (tree_id, user_id, role) values ($1, $2, 'edit')`, [T2, PEND]); await no('42501', OUT, `insert into invites (code, tree_id) values ('X', $1)`, [T]);
});
test('catatan perubahan: pemilik dan edit melihat, view dan bukan anggota tidak, tidak ada yang bisa mengarang', async () => {
  for (const [u, n] of [[OWN, 1], [EDIT, 1], [VIEW, 0], [OUT, 0]]) assert.equal((await as(db, u, 'select 1 from changes')).length, n);
  await no('42501', EDIT, `insert into changes (tree_id, kind, op) values ($1, 'person', 'edit')`, [T]); await no('42501', OWN, 'update changes set undone = true');
});
test('DELETE dan TRUNCATE: tidak ada yang bisa, pemilik pun tidak', async () => {
  for (const u of [OWN, EDIT, VIEW, OUT, null]) for (const tb of ['trees', 'members', 'people', 'unions', 'invites', 'requests', 'changes']) { await no('42501', u, `delete from ${tb}`); await no('42501', u, `truncate ${tb} cascade`); }
});
test('tamu (anon): tidak bisa membaca, menulis, atau memanggil fungsi apa pun', async () => {
  for (const tb of ['trees', 'members', 'people', 'unions', 'invites', 'requests', 'changes']) await no('42501', null, `select 1 from ${tb}`);
  await no('42501', null, 'insert into people (tree_id, id, data) values ($1, $2, $3)', [T, 'anon', P('x')]); await no('42501', null, 'select role_in($1)', [T]);
});

test('batas ukuran: orang 120 KB, pernikahan 2 KB, id aneh, data bukan objek', async () => {
  const ins = (tb, id, d) => ['insert into ' + tb + ' (tree_id, id, data) values ($1, $2, $3)', [T, id, d]];
  await as(db, EDIT, ...ins('people', 'foto', JSON.stringify({ n: 'Foto', ph: 'data:image/jpeg;base64,' + 'A'.repeat(100000) })));
  await no('23514', EDIT, ...ins('people', 'besar', JSON.stringify({ n: 'x', ph: 'A'.repeat(123000) }))); await no('23514', EDIT, ...ins('unions', 'besar', JSON.stringify({ a: 'A'.repeat(2100) })));
  await no('23514', EDIT, ...ins('people', '__proto__', P('x'))); await no('23514', EDIT, ...ins('people', 'i'.repeat(65), P('x'))); await no('23514', EDIT, ...ins('people', 'arr', '[1]'));
});
test('batas jumlah: 3000 orang per pohon, 100 MB per pemilik, 20 pohon per orang', async () => {
  const U = uid(6), t = await make(U, 'Penuh', [{ id: 'a', data: { n: 'x' } }], []);
  await no('P0001', U, `insert into people (tree_id, id, data) select $1, 'p' || i, '{"n":"x"}' from generate_series(1, 3000) i`, [t]);
  await as(db, U, `insert into people (tree_id, id, data) select $1, 'p' || i, '{"n":"x"}' from generate_series(1, 2999) i`, [t]);
  await no('P0001', U, `insert into people (tree_id, id, data) values ($1, 'lebih', '{"n":"x"}')`, [t]);
  // md5 sulit dimampatkan: 1600 orang masing-masing sekitar 115 KB
  await assert.rejects(as(db, U, `update people set data = jsonb_build_object('n', 'x', 'ph', (select string_agg(md5(id || j), '') from generate_series(1, 3600) j)) where tree_id = $1 and id in (select 'p' || i from generate_series(1, 1600) i)`, [t]), /Tempat online untuk pohon ini sudah penuh/);
  for (let i = 1; i < 20; i++) await make(U, 'P' + i, [{ id: 'a', data: { n: 'x' } }], []); await assert.rejects(make(U, 'P21'), e => e.code === 'P0001');
});

test('fungsi security definer mengunci search_path, dan semua tabel memakai RLS', async () => {
  assert.deepEqual(await su(`select proname from pg_proc where pronamespace = 'public'::regnamespace and not (coalesce(proconfig, '{}') @> array['search_path=""'])`), []);
  assert.deepEqual(await su(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`), []);
});
test('realtime: empat tabel masuk publikasi; tanpa publikasi migrasinya tetap jalan; aman dijalankan ulang', async () => {
  const q = `select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1`, four = ['members', 'people', 'requests', 'unions'];
  assert.deepEqual((await su(q)).map(r => r.tablename), four);
  const n = (await su('select count(*)::int n from people'))[0].n; await db.exec(SQL); assert.equal((await su('select count(*)::int n from people'))[0].n, n); assert.deepEqual((await su(q)).map(r => r.tablename), four);
  const lain = await makeDb(1, false); assert.equal((await lain.query('select count(*)::int n from trees')).rows[0].n, 0);
});
