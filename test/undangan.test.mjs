// Tes undangan dan izin di Postgres sungguhan (PGlite): node --test test/undangan.test.mjs
// Semua langkah lewat shareApi(client) yang asli; client tiruan di bawah meneruskannya ke PGlite dengan role dan JWT.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { inviteText, inviteUrl, shareApi } from '../src/cloud/share.js';

const file = p => new URL('../' + p, import.meta.url), read = p => readFileSync(file(p), 'utf8');
const INTI = 'supabase/migrations/0001_inti.sql';
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const DANI = id(1), SITI = id(2), BUDI = id(3), RINA = id(4), ORANG_LAIN = id(9), T1 = id(101), T2 = id(102);

// Tiruan bagian Supabase yang dipakai, termasuk hak bawaan yang longgar ke anon dan authenticated.
const PLATFORM = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; grant usage on schema auth, public to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;`;

let db;
const as = (uid, role = uid ? 'authenticated' : 'anon') => async (sql, args = []) => db.transaction(async tx => {
  await tx.query(`select set_config('request.jwt.claims', $1, true)`, [uid ? JSON.stringify({ sub: uid, role }) : '']);
  if (role !== 'postgres') await tx.exec(`set local role ${role}`);
  return tx.query(sql, args);
});
function client(uid) { // bentuk jawaban sama dengan supabase-js: { data, error: { code, message, hint } }
  const q = as(uid), wrap = async f => { try { return { data: await f(), error: null }; } catch (e) { return { data: null, error: { code: e.code, message: e.message, hint: e.hint || null } }; } };
  return {
    rpc: (fn, args) => wrap(async () => { const k = Object.keys(args); return (await q(`select public.${fn}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')}) as r`, Object.values(args))).rows[0].r; }),
    from: table => {
      const w = [], v = []; let cols = '*', ord = '';
      const b = { select: c => { cols = c; return b; }, eq: (k, x) => { v.push(x); w.push(`${k} = $${v.length}`); return b; }, order: k => { ord = ` order by ${k}`; return b; }, then: (ok, no) => wrap(async () => (await q(`select ${cols} from public.${table} where ${w.join(' and ')}${ord}`, v)).rows).then(ok, no) };
      return b;
    },
  };
}
const api = uid => shareApi(client(uid)), dani = api(DANI), siti = api(SITI), budi = api(BUDI), rina = api(RINA), tamu = api(null);
const admin = (sql, args) => as(DANI, 'postgres')(sql, args);
const memberOf = async (u, t = T1) => (await admin('select role, person_id, name from public.members where tree_id = $1 and user_id = $2', [t, u])).rows[0] || null;
// Tulisan langsung ke tabel harus ditolak, atau tidak mengenai baris apa pun.
const blocked = async (uid, sql, args) => { let r; try { r = await as(uid)(sql, args); } catch (e) { assert.match(e.message, /permission denied|row-level security/); return; } assert.equal(r.affectedRows || 0, 0, sql); assert.equal(r.rows.length, 0, sql); };
const reset = async u => { await admin('delete from public.request_log where user_id = $1', [u]); await admin('delete from public.requests where user_id = $1', [u]); await admin("delete from public.members where user_id = $1 and role <> 'owner'", [u]); };
const pend = async (t = T1) => (t === T1 ? dani : api(ORANG_LAIN)).requests(t);
let code, code2;

before(async () => {
  db = new PGlite();
  await db.exec(PLATFORM);
  try { await db.exec('create publication supabase_realtime'); } catch { /* tidak wajib untuk tes ini */ }
  await db.exec(read(INTI));
  const m = read('supabase/migrations/0002_undangan.sql'); await db.exec(m); await db.exec(m); // dua kali: harus aman diulang
  console.log('Tabel inti dari', INTI);
  for (const [u, n] of [[DANI, 'Dani'], [SITI, 'Siti'], [BUDI, 'Budi'], [RINA, 'Rina'], [ORANG_LAIN, 'Tono']]) await db.query('insert into auth.users (id, email) values ($1, $2)', [u, n.toLowerCase() + '@contoh.id']);
  const P = (n, x = {}) => JSON.stringify({ n, k: 'panggilan rahasia', g: 'L', b: { y: 1966, m: 8, d: 17 }, dead: false, d: null, pl: 'Klaten', ph: 'data:image/jpeg;base64,RAHASIA', pu: null, s: [{ id: 's1', y: 1990, t: 'Cerita rahasia', x: '' }], at: 1, ...x });
  for (const [t, o, n, me] of [[T1, DANI, 'Trah Wiryo', 'Dani Wiryo'], [T2, ORANG_LAIN, 'Trah Tono', 'Tono']]) {
    await admin('insert into public.trees (id, name, owner) values ($1, $2, $3)', [t, n, o]);
    await admin("insert into public.members (tree_id, user_id, role, person_id, name) values ($1, $2, 'owner', 'p1', $3)", [t, o, me]);
  }
  for (const [t, i, d] of [[T1, 'p1', P('Dani Wiryo')], [T1, 'p2', P('Siti Aminah', { g: 'P' })], [T1, 'p3', P('budi Santoso')], [T1, 'p4', P('Mbah Wiryo', { dead: true, d: { y: 1998 } })], [T1, 'p5', P('Terhapus')], [T2, 'x1', P('Tono')]]) await admin('insert into public.people (tree_id, id, data) values ($1, $2, $3)', [t, i, d]);
  await admin("update public.people set deleted = true where tree_id = $1 and id = 'p5'", [T1]);
  code = (await dani.invite(T1)).code; code2 = (await api(ORANG_LAIN).invite(T2)).code;
});

test('undangan: kode kuat, tetap sama sampai diperbarui, link sesuai alamat', async () => {
  assert.match(code, /^[A-Za-z0-9]{24}$/);
  const a = await dani.invite(T1); assert.equal(a.code, code); assert.equal(a.url, 'https://dihabibi.github.io/trah/?undangan=' + code);
  const l = new Set(); for (let i = 0; i < 200; i++) l.add((await admin('select public.new_invite($1) c', [T2])).rows[0].c); assert.equal(l.size, 200); for (const c of l) assert.match(c, /^[A-Za-z0-9]{24}$/);
  await admin('delete from public.invites where tree_id = $1 and code <> $2', [T2, code2]);
  globalThis.window = { location: { protocol: 'http:', origin: 'http://localhost:8081', pathname: '/trah/index.html' } };
  assert.equal(inviteUrl('AB'), 'http://localhost:8081/trah/?undangan=AB'); globalThis.window.location.pathname = '/trah'; assert.equal(inviteUrl('AB'), 'http://localhost:8081/trah/?undangan=AB');
  globalThis.window = {}; assert.equal(inviteUrl('AB'), 'https://dihabibi.github.io/trah/?undangan=AB'); delete globalThis.window; // React Native: window ada, location tidak
  assert.ok(inviteText('Trah Wiryo', a.url).endsWith(a.url));
});

test('belum login: hanya nama keluarga dan pemilik', async () => {
  assert.deepEqual(await tamu.inviteInfo(code), { treeName: 'Trah Wiryo', ownerName: 'Dani Wiryo', people: null, mine: null, treeId: null });
  for (const t of ['trees', 'people', 'members', 'invites', 'requests', 'request_log', 'changes']) await blocked(null, `select * from public.${t}`);
  await assert.rejects(tamu.askAccess(code, { personId: 'p2', role: 'edit', name: 'Siti' }), /tidak punya izin/);
  for (const f of [() => tamu.invite(T1), () => tamu.renewInvite(T1), () => tamu.leave(T1), () => tamu.setRole(T1, SITI, 'edit'), () => tamu.removeMember(T1, SITI), () => tamu.decide(id(5), true)]) await assert.rejects(f, /tidak punya izin/);
});

test('sudah login tapi belum diterima: hanya id dan nama', async () => {
  const i = await siti.inviteInfo(code);
  assert.deepEqual(i.people, [{ id: 'p3', n: 'budi Santoso' }, { id: 'p1', n: 'Dani Wiryo' }, { id: 'p2', n: 'Siti Aminah' }]); // tanpa yang wafat dan yang dihapus
  assert.equal(i.mine, null); assert.equal(i.treeId, T1); assert.doesNotMatch(JSON.stringify(i), /1966|Klaten|RAHASIA|rahasia/);
  for (const t of ['trees', 'people', 'unions', 'members', 'invites', 'requests', 'request_log', 'changes']) await blocked(SITI, `select * from public.${t}`);
});

test('kode salah atau mati dijawab sama', async () => {
  const old = (await dani.invite(T1)).code, baru = (await dani.renewInvite(T1)).code; assert.notEqual(baru, old); assert.equal((await dani.invite(T1)).code, baru);
  for (const c of [old, 'ngawur', '', null, code2.slice(0, 23), code2 + "' or '1'='1", '%'])
    for (const a of [tamu, siti]) await assert.rejects(a.inviteInfo(c), e => e.code === 'undangan' && /tidak berlaku/.test(e.message));
  await assert.rejects(siti.askAccess(old, { personId: 'p2', role: 'view', name: 'Siti' }), e => e.code === 'undangan');
  assert.equal((await pend()).length, 0); code = baru;
});

test('alur lengkap: minta, terima, ubah izin, keluarkan, minta lagi', async () => {
  await siti.askAccess(code, { personId: 'p2', role: 'edit', name: '  Siti \n Rahma ' });
  assert.equal((await siti.inviteInfo(code)).mine, 'pending');
  const [q] = await pend(); assert.equal(q.name, 'Siti Rahma'); assert.equal(q.person_id, 'p2'); assert.equal(q.role, 'edit'); assert.ok(q.created_at);
  await assert.rejects(siti.askAccess(code, { personId: 'p3', role: 'edit', name: 'Siti' }), /sudah terkirim/); assert.equal((await pend()).length, 1);
  await dani.decide(q.id, true); assert.equal((await pend()).length, 0);
  assert.deepEqual(await memberOf(SITI), { role: 'edit', person_id: 'p2', name: 'Siti Rahma' }); assert.equal((await siti.inviteInfo(code)).mine, 'member');
  assert.deepEqual((await siti.members(T1)).map(m => [m.user_id, m.role]).sort(), [[DANI, 'owner'], [SITI, 'edit']]);
  assert.equal((await as(SITI)('select * from public.people')).rows.length >= 4, true);
  await assert.rejects(dani.decide(q.id, false), /sudah dijawab/); await assert.rejects(siti.askAccess(code, { personId: 'p2', role: 'edit', name: 'S' }), /sudah punya akses/);
  await dani.setRole(T1, SITI, 'view'); assert.equal((await memberOf(SITI)).role, 'view'); await blocked(SITI, "update public.people set data = '{}' where tree_id = $1", [T1]);
  await dani.removeMember(T1, SITI); assert.equal(await memberOf(SITI), null); await blocked(SITI, 'select * from public.people'); assert.equal((await siti.inviteInfo(code)).mine, null);
  await siti.askAccess(code, { personId: null, role: 'view', name: 'Siti Baru' }); const [r] = await pend(); assert.notEqual(r.id, q.id); assert.equal(r.person_id, null);
  await dani.decide(r.id, true, 'edit'); assert.deepEqual(await memberOf(SITI), { role: 'edit', person_id: null, name: 'Siti Baru' }); // pemilik boleh memberi izin lain dari yang diminta
  await siti.leave(T1); assert.equal(await memberOf(SITI), null); await assert.rejects(siti.leave(T1), /sudah tidak punya akses/); await reset(SITI);
});

test('nama pohon hanya diganti pemilik, "Ini saya" hanya untuk diri sendiri', async () => {
  const nama = async () => (await admin('select name from public.trees where id = $1', [T1])).rows[0].name, ganti = (u, n, t = T1) => as(u)('select public.rename_tree($1, $2)', [t, n]), saya = (u, p, t = T1) => as(u)('select public.set_me($1, $2)', [t, p]);
  await siti.askAccess(code, { personId: null, role: 'edit', name: 'Siti' }); await dani.decide((await pend())[0].id, true); await budi.askAccess(code, { personId: 'p3', role: 'view', name: 'Budi' }); await dani.decide((await pend())[0].id, true);
  for (const u of [SITI, BUDI, RINA]) await assert.rejects(ganti(u, 'Curian'), /Hanya pemilik/); await assert.rejects(ganti(null, 'Curian'), /permission denied/); await assert.rejects(ganti(DANI, 'Curian', T2), /Hanya pemilik/);
  await assert.rejects(ganti(DANI, '  '), /1 sampai 60/); await assert.rejects(ganti(DANI, 'x'.repeat(61)), /1 sampai 60/); await ganti(DANI, ' Trah Karto '); assert.equal(await nama(), 'Trah Karto'); await ganti(DANI, 'Trah Wiryo');
  await assert.rejects(saya(RINA, 'p2'), /tidak punya akses/); await assert.rejects(saya(null, 'p2'), /permission denied/); await assert.rejects(saya(SITI, 'p5'), /sudah tidak ada/); await assert.rejects(saya(SITI, 'x1'), /sudah tidak ada/); await assert.rejects(saya(SITI, null), /sudah tidak ada/);
  await assert.rejects(saya(SITI, 'p3'), /dipakai anggota lain/); await assert.rejects(saya(SITI, 'p1'), /dipakai anggota lain/);
  await saya(SITI, 'p2'); assert.deepEqual(await memberOf(SITI), { role: 'edit', person_id: 'p2', name: 'Siti' }); assert.equal((await memberOf(BUDI)).person_id, 'p3'); await reset(SITI); await reset(BUDI);
});

test('curang: menerima atau mengubah permintaan sendiri', async () => {
  await siti.askAccess(code, { personId: 'p2', role: 'view', name: 'Siti' }); const [q] = await pend();
  await assert.rejects(siti.decide(q.id, true, 'edit'), /Hanya pemilik/); await assert.rejects(api(ORANG_LAIN).decide(q.id, true), /Hanya pemilik/); await assert.rejects(siti.decide(id(777), true), /Hanya pemilik/);
  await blocked(SITI, "update public.requests set status = 'accepted', role = 'edit'"); await blocked(SITI, 'delete from public.requests');
  await blocked(SITI, "insert into public.requests (tree_id, user_id, name, role, status) values ($1, $2, 'x', 'edit', 'accepted')", [T1, SITI]);
  await blocked(SITI, "insert into public.members (tree_id, user_id, role) values ($1, $2, 'edit')", [T1, SITI]);
  await blocked(SITI, "insert into public.invites (code, tree_id) values ('curang', $1)", [T1]);
  assert.equal(await memberOf(SITI), null); assert.equal((await as(SITI)('select status from public.requests')).rows[0].status, 'pending'); // miliknya sendiri boleh dilihat
  await blocked(BUDI, 'select * from public.requests'); await assert.rejects(dani.decide(q.id, true, 'owner'), /tidak bisa diberikan/); await reset(SITI);
});

test('curang: anggota menaikkan izin, mengatur orang lain, atau mengeluarkan pemilik', async () => {
  for (const [a, p, r] of [[siti, 'p2', 'edit'], [budi, 'p3', 'view']]) { await a.askAccess(code, { personId: p, role: r, name: 'x' }); await dani.decide((await pend())[0].id, true); }
  for (const [a, u] of [[siti, SITI], [budi, BUDI]]) {
    for (const f of [() => a.setRole(T1, u, 'edit'), () => a.setRole(T1, u, 'owner'), () => a.setRole(T1, BUDI, 'view'), () => a.setRole(T1, DANI, 'view'), () => a.removeMember(T1, DANI), () => a.removeMember(T1, BUDI), () => a.invite(T1), () => a.renewInvite(T1)]) await assert.rejects(f, /Hanya pemilik/);
    await blocked(u, "update public.members set role = 'owner'"); await blocked(u, 'delete from public.members'); await blocked(u, "update public.trees set owner = $1", [u]); await blocked(u, 'select * from public.invites'); await blocked(u, 'update public.invites set revoked = true');
    for (const f of ['need_owner', 'new_invite']) await assert.rejects(as(u)(`select public.${f}($1)`, [T1]), /permission denied/);
    await blocked(u, 'delete from public.request_log'); assert.deepEqual(await a.requests(T1).then(l => l.length), 0);
  }
  assert.equal((await memberOf(SITI)).role, 'edit'); assert.equal((await memberOf(BUDI)).role, 'view'); assert.equal((await memberOf(DANI)).role, 'owner');
});

test('pemilik tidak bisa turun, keluar, atau mengangkat pemilik lain', async () => {
  await assert.rejects(dani.setRole(T1, DANI, 'edit'), /pemilik pohon tidak bisa/); await assert.rejects(dani.removeMember(T1, DANI), /tidak bisa dikeluarkan/); await assert.rejects(dani.leave(T1), /tidak bisa keluar/);
  for (const r of ['owner', 'admin', '', null]) await assert.rejects(dani.setRole(T1, SITI, r), /tidak bisa diberikan/);
  await assert.rejects(dani.setRole(T1, RINA, 'edit'), /sudah tidak punya akses/); await assert.rejects(dani.removeMember(T1, RINA), /sudah tidak punya akses/);
  await blocked(DANI, "update public.members set role = 'owner'"); await blocked(DANI, 'delete from public.members');
  assert.equal((await admin("select count(*)::int n from public.members where role = 'owner' and tree_id = $1", [T1])).rows[0].n, 1);
});

test('curang: menebak pohon lain', async () => {
  for (const f of [() => dani.invite(T2), () => dani.renewInvite(T2), () => dani.setRole(T2, ORANG_LAIN, 'view'), () => dani.removeMember(T2, ORANG_LAIN), () => dani.invite(id(555)), () => dani.invite(null)]) await assert.rejects(f, /Hanya pemilik/);
  await assert.rejects(dani.leave(T2), /sudah tidak punya akses/); assert.deepEqual(await dani.members(T2), []); assert.deepEqual(await dani.requests(T2), []); assert.equal((await tamu.inviteInfo(code2)).treeName, 'Trah Tono');
});

test('person_id, izin, dan nama yang tidak benar', async () => {
  for (const p of ['tidak-ada', 'x1', 'p5', 'p4', "p1' or true"]) await assert.rejects(rina.askAccess(code, { personId: p, role: 'view', name: 'Rina' }), /tidak ada di pohon ini/); // palsu, pohon lain, terhapus, wafat
  for (const r of ['owner', 'admin', '', null, undefined]) await assert.rejects(rina.askAccess(code, { personId: 'p3', role: r, name: 'Rina' }), /Pilih dulu izin/);
  for (const n of ['', '   ', '\u0007\n', null]) await assert.rejects(rina.askAccess(code, { personId: null, role: 'view', name: n }), /Isi nama/);
  assert.equal((await pend()).length, 0);
  await rina.askAccess(code, { personId: null, role: 'view', name: 'R'.repeat(500) }); let [q] = await pend(); assert.equal(q.name.length, 60); await reset(RINA);
  await rina.askAccess(code, { personId: 'p3', role: 'view' }); [q] = await pend(); assert.equal(q.name, 'budi Santoso'); // tanpa nama memakai nama orangnya
  await admin("update public.people set deleted = true where tree_id = $1 and id = 'p3'", [T1]); await dani.decide(q.id, true); assert.equal((await memberOf(RINA)).person_id, null); // orangnya keburu dihapus
  await admin("update public.people set deleted = false where tree_id = $1 and id = 'p3'", [T1]); await reset(RINA);
});

test('spam permintaan: tiga kali seminggu, antrean dibatasi', async () => {
  for (let i = 0; i < 3; i++) { await rina.askAccess(code, { personId: null, role: 'edit', name: 'Rina' }); const [q] = await pend(); await dani.decide(q.id, false); assert.equal((await rina.inviteInfo(code)).mine, 'rejected'); }
  await assert.rejects(rina.askAccess(code, { personId: null, role: 'edit', name: 'Rina' }), /tiga kali.*Dani Wiryo/); assert.equal((await pend()).length, 0); assert.equal(await memberOf(RINA), null);
  await admin("update public.request_log set at = at - interval '8 days' where user_id = $1", [RINA]); await rina.askAccess(code, { personId: null, role: 'edit', name: 'Rina' }); await reset(RINA);
  const two = await Promise.allSettled([1, 2, 3].map(() => rina.askAccess(code, { personId: null, role: 'view', name: 'Rina' }))); assert.equal(two.filter(x => x.status === 'fulfilled').length, 1); await reset(RINA);
  await admin("insert into public.requests (tree_id, user_id, name, role) select $1, gen_random_uuid(), 'Bot', 'view' from generate_series(1, 100)", [T1]);
  await assert.rejects(rina.askAccess(code, { personId: null, role: 'view', name: 'Rina' }), /menumpuk/); await admin("delete from public.requests where name = 'Bot'");
});

test('fungsi: search_path terkunci, EXECUTE hanya untuk yang perlu', async () => {
  const { rows } = await admin(`select p.proname n, p.prosecdef d, p.proconfig c, has_function_privilege('anon', p.oid, 'execute') a, has_function_privilege('authenticated', p.oid, 'execute') u, exists (select 1 from aclexplode(p.proacl) x where x.grantee = 0) pub
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('need_owner','new_invite','get_invite','renew_invite','invite_info','ask_access','decide_request','set_member_role','remove_member','leave_tree','rename_tree','set_me')`);
  assert.equal(rows.length, 12);
  for (const r of rows) { assert.ok(r.d, r.n); assert.match(String(r.c), /search_path=/, r.n); assert.equal(r.pub, false, r.n); assert.equal(r.a, r.n === 'invite_info', r.n); assert.equal(r.u, !['need_owner', 'new_invite'].includes(r.n), r.n); }
  for (const t of ['members', 'invites', 'requests', 'request_log']) for (const h of ['insert', 'update', 'delete', 'truncate']) for (const r of ['anon', 'authenticated']) assert.equal((await admin('select has_table_privilege($1, $2, $3) x', [r, 'public.' + t, h])).rows[0].x, false, `${r} ${h} ${t}`);
});

test('pesan error: jaringan, sesi habis, dan galat server tidak bocor ke pengguna', async () => {
  const bad = error => shareApi({ rpc: async () => ({ data: null, error }) });
  await assert.rejects(bad({ code: '', message: 'TypeError: Failed to fetch' }).invite(T1), e => e.code === 'offline' && /sambungan/.test(e.message));
  await assert.rejects(bad({ code: '', message: 'TypeError: Load failed' }).invite(T1), e => e.code === 'offline');
  await assert.rejects(bad({ code: 'PGRST303', message: 'JWT expired' }).invite(T1), e => e.code === 'login');
  await assert.rejects(bad({ code: '23505', message: 'duplicate key value violates unique constraint' }).invite(T1), e => /belum bisa dibuat/.test(e.message) && !/duplicate/.test(e.message));
  await assert.rejects(shareApi({ rpc: async () => { throw new TypeError('Failed to fetch'); } }).inviteInfo('x'), e => e.code === 'offline');
});
