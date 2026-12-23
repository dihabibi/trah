// node --test test/core.test.mjs
// supabase-js asli + core.js + sync.js di atas Postgres sungguhan (PGlite dengan migrasi 0001), lewat PostgREST kecil di alat.mjs.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { makeDb, makeRest, src, uid } from './alat.mjs';

const { coreApi, fail, makeClient, say } = await src('cloud/core.js'), { applyRows, createSync, toRows } = await src('cloud/sync.js'), { addPerson, emptyState, patchPerson, removePerson } = await src('data/kin.js');
const nap = ms => new Promise(r => setTimeout(r, ms)), until = async f => { for (let i = 0; i < 600; i++) { if (f()) return; await nap(5); } assert.fail('tidak tercapai: ' + f); };
let db, rest; const net = { up: true, n: 0 }, [A, B, C, D] = [1, 2, 3, 4].map(uid);
const NAMA = { [A]: 'Andi', [B]: 'Budi' };
function api(u, sisa = 3600) {
  const ses = u && JSON.stringify({ access_token: 'u:' + u, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + sisa, user: { id: u, email: 'x@contoh.id', user_metadata: { full_name: NAMA[u] } } });
  const c = makeClient('http://supabase.uji', 'sb_publishable_uji', { auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storage: { getItem: async k => (k.endsWith('auth-token') ? ses : null), setItem: async () => {}, removeItem: async () => {} } }, global: { fetch: async (...a) => { net.n++; if (!net.up) throw new TypeError('Failed to fetch'); return String(a[0].url || a[0]).includes('/auth/') ? new Response('{"msg":"Invalid Refresh Token","error_code":"refresh_token_not_found"}', { status: 400 }) : rest(...a); } } });
  return { ...coreApi(c), watch: () => () => {} };
}
let st = { ...emptyState(), me: 'a', people: { a: { id: 'a', n: "D'Artagnan \"Aku\", (Jr)", g: 'L', b: { y: 1990, m: 5, d: 1 }, dead: false, d: null, pl: 'Solo', ph: 'data:image/jpeg;base64,' + 'Q'.repeat(25000), pu: null, s: [{ id: 's1', y: 2010, t: 'Lulus', x: 'baris\nbaru' }], at: 1 } } };
[st] = addPerson(st, 'a', 'Orang tua', { n: 'Bapak', g: 'L', at: 2 }, { id: 'b' }); [st] = addPerson(st, 'a', 'Saudara', { n: 'Adik', g: 'P', at: 3 }, { id: 'd' });
before(async () => { db = await makeDb(4); rest = makeRest(db); }); after(() => db.close());

test('session, createTree, pull, myTrees', async () => {
  const a = api(A); assert.deepEqual(await a.session(), { id: A, name: 'Andi', email: 'x@contoh.id', photo: null }); assert.equal(await api(null).session(), null);
  const t = await a.createTree({ name: 'Trah Uji', st, myName: 'Andi' }), r = await a.pull(t);
  assert.deepEqual(applyRows({ ...emptyState(), me: 'a' }, r).people, st.people); assert.deepEqual(applyRows({ ...emptyState(), me: 'a' }, r).unions, st.unions); assert.match(r.at, /\.\d+\+00:00$/);
  await db.query(`insert into members (tree_id, user_id, role, person_id, name) values ($1, $2, 'edit', 'd', 'Budi')`, [t, B]);
  assert.deepEqual(await a.myTrees(), [{ id: t, name: 'Trah Uji', role: 'owner', person_id: 'a', ownerName: 'Andi', ownerPerson: 'a' }]); assert.deepEqual(await api(B).myTrees(), [{ id: t, name: 'Trah Uji', role: 'edit', person_id: 'd', ownerName: 'Andi', ownerPerson: 'a' }]); assert.deepEqual(await api(C).myTrees(), []); await assert.rejects(api(null).myTrees(), /masuk lagi/);
});
test('push: simpan, simpan ulang dilewati, hapus; ditolak sesuai peran dengan pesan Indonesia', async () => {
  const a = api(A), b = api(B), t = (await a.myTrees())[0].id, one = (id, n) => ({ people: [{ id, data: { ...toRows(st).people[1].data, n }, deleted: false }] });
  const r = await b.push(t, one('b', 'Bapak Joko')); assert.equal(r.people[0].id, 'b'); assert.ok(r.people[0].updated_at); assert.deepEqual((await b.push(t, one('b', 'Bapak Joko'))).people, []);
  const bad = async (p, kind, m) => { const e = await p.then(() => assert.fail('harus ditolak'), x => x); assert.equal(e.kind, kind); assert.match(e.message, m); };
  await bad(b.push(t, { people: [{ id: 'b', deleted: true, data: null }] }), 'izin', /^Hanya pemilik pohon yang bisa menghapus\.$/); await bad(api(C).push(t, one('b', 'x')), 'izin', /tidak punya izin/); await bad(api(null).push(t, one('b', 'x')), 'login', /masuk lagi/);
  await bad(b.push(t, { people: [{ id: 'b', data: { n: 'x', ph: 'A'.repeat(130000) } }] }), 'data', /terlalu besar/); await bad(a.createTree({ name: ' ', st }), 'data', /Nama pohon diisi/);
  net.up = false; await bad(a.pull(t), 'offline', /Belum bisa tersambung/); net.up = true;
  await a.push(t, { people: [{ id: 'b', deleted: true, data: null }] }); assert.equal((await a.pull(t)).people.find(x => x.id === 'b').deleted, true); await a.push(t, one('b', 'Bapak'));
});
test('banyak orang: diambil dan dikirim bertahap, tidak ada yang tertinggal', async () => {
  let s = st; for (let i = 0; i < 260; i++) [s] = addPerson(s, 'a', 'Anak', { n: 'Anak ' + i, at: 10 + i, ph: 'data:image/jpeg;base64,' + String(i).padEnd(15000, 'x') }, { id: 'k' + i });
  const a = api(A), t = await a.createTree({ name: 'Besar', st: s, myName: 'Andi' }), r = await a.pull(t); assert.equal(r.people.length, 263); assert.deepEqual(applyRows({ ...emptyState(), me: 'a' }, r).people, s.people);
});
test('dua perangkat lewat Postgres: ubah, tambah, offline, hapus, semuanya sama di akhir', async () => {
  const mk = (u, s) => { const d = { st: s, log: [] }, m = new Map(); d.api = api(u); d.do = f => { d.st = f(d.st); d.sync.changed(); }; d.go = async (t, from) => { d.sync = createSync({ api: d.api, treeId: t, get: () => d.st, set: f => { d.st = f(d.st); }, storage: { getItem: async k => m.get(k) ?? null, setItem: async (k, v) => void m.set(k, v) }, wait: 10, retry: 10, onStatus: (x, y) => { if (y) d.log.push(y); d.log.push(x); } }); await d.sync.start(from); }; return d; };
  const a = mk(A, st), b = mk(B, { ...emptyState(), me: 'd' }), t = await a.api.createTree({ name: 'Bersama', st, myName: 'Andi' }); await db.query(`insert into members (tree_id, user_id, role) values ($1, $2, 'edit')`, [t, B]);
  const idle = d => until(() => d.log.at(-1) === 'sinkron'), same = () => assert.deepEqual([a.st.people, a.st.unions], [b.st.people, b.st.unions]);
  await a.go(t, st); await b.go(t); await idle(a); await idle(b); same();
  b.do(s => addPerson(s, 'd', 'Pasangan', { n: 'Ipar', g: 'L', at: 9 }, { id: 'ip' })[0]); await idle(b); await a.sync.now(); same(); assert.equal(a.st.people.ip.n, 'Ipar');
  net.up = false; a.do(s => patchPerson(s, 'b', { n: 'Bapak A' })); await until(() => a.log.at(-1) === 'offline'); net.up = true; await idle(a); await b.sync.now(); same(); assert.equal(b.st.people.b.n, 'Bapak A');
  b.do(s => removePerson(s, 'ip')); await until(() => b.log.at(-2)?.startsWith('Hanya pemilik')); assert.equal(b.st.people.ip.n, 'Ipar'); await a.sync.now(); same();
  a.do(s => removePerson(s, 'ip')); await idle(a); await b.sync.now(); await idle(b); same(); assert.equal(b.st.people.ip, undefined);
  assert.equal((await db.query(`select updated_by from people where tree_id = $1 and id = 'ip'`, [t])).rows[0].updated_by, A); a.sync.stop(); b.sync.stop();
});
test('tanpa internet dan sesi sudah kedaluwarsa: akun terakhir tetap dikenali, tidak dianggap keluar', async () => {
  await api(A).session(); net.up = false; const t = Date.now(), u = await api(A, -60).session(); net.up = true; assert.equal(u.name, 'Andi'); assert.ok(Date.now() - t < 4000);
  assert.equal(await api(null).session(), null); net.up = false; const p = Promise.race([api(A, -60).session(), nap(3500).then(() => 'menunggu')]); assert.equal(await p, 'menunggu'); net.up = true; // setelah keluar tidak ada akun lama yang muncul lagi
});
test('say: tidak ada pesan mentah berbahasa Inggris yang lolos', () => {
  const l = [new TypeError('Failed to fetch'), { message: 'permission denied for table people', code: '42501' }, { message: 'new row violates row-level security policy for table "people"', code: '42501' }, { message: 'JWT expired', code: 'PGRST303' }, { message: 'canceling statement due to statement timeout', code: '57014' }, { message: 'duplicate key value violates unique constraint', code: '23505' }, { message: 'boom', status: 503 }, { message: 'Unsupported provider: provider is not enabled', status: 400 }, { message: 'invalid flow state, no valid flow state found' }, 'aneh', null, { name: 'AuthImplicitGrantRedirectError', message: 'The user denied', details: { error: 'access_denied', code: 'x' } }, { message: 'Signups not allowed for this instance', details: { error: 'access_denied', code: 'signup_disabled' } }];
  for (const e of l) assert.match(say(e), /^(Belum bisa tersambung|Kamu|Terlalu lama|Ada |Tempat|Login|Pendaftaran)/, JSON.stringify(e)); assert.equal(say(l[4]), 'Terlalu lama menunggu. Coba lagi.'); assert.equal(say(l[11]), 'Login dibatalkan.'); assert.equal(fail(l[0]).kind, 'offline');
});
