// Tes email permintaan izin (0004_email.sql) di Postgres sungguhan (PGlite). pg_net dan Vault diganti tiruan kecil dengan
// nama dan bentuk yang sama, jadi yang dites adalah kapan email dikirim, ke siapa, dan apa isinya.
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = f => readFileSync(new URL('../supabase/migrations/' + f, import.meta.url), 'utf8'), id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const DANI = id(1), RINA = id(2), BUDI = id(3), KEY = 're_KunciTes_123456789', TREE = p => JSON.stringify(p.map((x, i) => ({ id: 'p' + i, data: { id: 'p' + i, n: x, g: 'L' } })));
const PLATFORM = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; grant usage on schema auth, public to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}', created_at timestamptz default clock_timestamp());
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create publication supabase_realtime;
create schema extensions; create schema vault; create schema net;
create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, description text, secret text);
create view vault.decrypted_secrets as select *, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(new_secret text, new_name text default null, new_description text default '', new_key_id uuid default null) returns uuid language sql as $$ insert into vault.secrets (secret, name, description) values ($1, $2, $3) returning id $$;
create function vault.update_secret(secret_id uuid, new_secret text default null, new_name text default null, new_description text default null, new_key_id uuid default null) returns void language sql as $$ update vault.secrets set secret = coalesce($2, secret) where id = $1 $$;
create table net.kirim (id bigserial, url text, body jsonb, headers jsonb, timeout_milliseconds int);
create table net._http_response (id bigint, status_code int, content_type text, headers jsonb, content text, timed_out boolean, error_msg text, created timestamptz not null default now());
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{"Content-Type": "application/json"}', timeout_milliseconds int default 5000) returns bigint
  language sql as $$ insert into net.kirim (url, body, headers, timeout_milliseconds) values ($1, $2, $4, $5) returning id $$;`;
const EMAIL = sql('0004_email.sql').replace(/^create extension.*$/gm, '');

let db, tree, code;
const q = async (s, a) => (await db.query(s, a)).rows, one = async (s, a) => Object.values((await q(s, a))[0])[0];
const as = (uid, s, a = []) => db.transaction(async tx => { await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid })]); await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`); return (await tx.query(s, a)).rows; });
const ask = (uid, name, person = 'p1', role = 'edit') => as(uid, 'select public.ask_access($1, $2, $3, $4)', [code, person, role, name]);
const mails = () => q('select * from net.kirim order by id'), jawab = (n, c, b, e) => q('insert into net._http_response (id, status_code, content, error_msg) values ($1, $2, $3, $4)', [n, c, b, e]);

before(async () => {
  db = new PGlite(); await db.exec(PLATFORM); for (const f of ['0001_inti.sql', '0002_undangan.sql', '0003_catatan.sql']) await db.exec(sql(f)); await db.exec(EMAIL); await db.exec(EMAIL); // aman dijalankan ulang
  await q(`insert into auth.users (id, email) values ($1, 'dani@contoh.id')`, [DANI]); await q(`insert into auth.users (id, email) values ($1, 'rina@contoh.id'), ($2, 'budi@contoh.id')`, [RINA, BUDI]);
  tree = Object.values((await as(DANI, `select public.create_tree('Trah Bahari', 'p0', 'Dani Wiryo', $1::jsonb, '[]')`, [TREE(['Dani Wiryo', 'Rina Lestari'])]))[0])[0];
  code = Object.values((await as(DANI, 'select public.get_invite($1)', [tree]))[0])[0];
});
beforeEach(async () => { await db.exec(`delete from net.kirim; delete from net._http_response; delete from public.mail_log; delete from public.requests; delete from public.request_log; delete from vault.secrets; delete from public.members where role <> 'owner'`); });

test('tanpa kunci: permintaan tetap masuk, tidak ada email', async () => {
  await ask(RINA, 'Rina'); assert.equal((await q('select 1 from public.requests')).length, 1); assert.equal((await mails()).length, 0);
  assert.match(await one('select public.mail_status()'), /belum menyala/);
});

test('permintaan baru mengirim satu email ke pemilik pohon', async () => {
  await q(`select vault.create_secret($1, 'trah_resend')`, [KEY]); await ask(RINA, 'Rina'); const [m, ...x] = await mails(); assert.equal(x.length, 0);
  assert.equal(m.url, 'https://api.resend.com/emails'); assert.equal(m.headers.Authorization, 'Bearer ' + KEY); assert.equal(m.headers['Content-Type'], 'application/json');
  assert.deepEqual(m.body.to, ['dani@contoh.id']); assert.equal(m.body.subject, 'Rina minta izin ke Trah Bahari');
  assert.match(m.body.text, /menambah dan mengubah isi Trah Bahari/); assert.match(m.body.text, /memilih dirinya sebagai Rina Lestari/);
  for (const t of [m.body.text, m.body.html]) assert.ok(t.includes(`https://dihabibi.github.io/trah/?permintaan=${tree}`));
  assert.ok(!JSON.stringify(m.body).includes('rina@contoh.id'), 'email yang meminta tidak ikut dikirim');
});

test('lihat saja dan nama yang belum ada di pohon', async () => {
  await q(`select vault.create_secret($1, 'trah_resend')`, [KEY]); await ask(BUDI, 'Budi', null, 'view'); const [m] = await mails();
  assert.match(m.body.text, /minta izin untuk melihat Trah Bahari/); assert.match(m.body.text, /belum ada di pohon/);
});

test('menjawab permintaan tidak mengirim email, minta lagi mengirim', async () => {
  await q(`select vault.create_secret($1, 'trah_resend')`, [KEY]); await ask(RINA, 'Rina');
  await as(DANI, 'select public.decide_request($1, false)', [await one('select id from public.requests')]); assert.equal((await mails()).length, 1);
  await ask(RINA, 'Rina'); assert.equal((await mails()).length, 2);
  await as(DANI, 'select public.decide_request($1, true)', [await one('select id from public.requests')]); assert.equal((await mails()).length, 2);
});

test('nama berisi HTML tidak menjadi HTML', async () => {
  await q(`select vault.create_secret($1, 'trah_resend')`, [KEY]); await ask(RINA, '<a href="https://jahat.id">Klik</a>&'); const [m] = await mails();
  assert.ok(!m.body.html.includes('jahat.id">Klik')); assert.ok(m.body.html.includes('&lt;a href=&quot;https://jahat.id&quot;&gt;Klik&lt;/a&gt;&amp;')); assert.equal((m.body.html.match(/<a /g) || []).length, 1);
});

test('pengirim email rusak: permintaan tetap tersimpan', async () => {
  await q(`select vault.create_secret($1, 'trah_resend')`, [KEY]); await db.exec('alter table net.kirim rename to rusak');
  try { await ask(RINA, 'Rina'); } finally { await db.exec('alter table net.rusak rename to kirim'); }
  assert.equal((await q('select 1 from public.requests')).length, 1); assert.equal((await mails()).length, 0);
});

test('mail_setup: kunci diperiksa, disimpan sekali, dan mengirim percobaan', async () => {
  for (const k of ['', 'KUNCI_RESEND', 'sb_secret_abc', 're_ada spasi di sini']) assert.match(await one('select public.mail_setup($1)', [k]), /Belum dipasang/);
  assert.equal((await q('select 1 from vault.secrets')).length, 0);
  assert.match(await one('select public.mail_setup($1)', [`  ${KEY}\n`]), /dikirim ke dani@contoh\.id/); assert.deepEqual((await mails())[0].body.to, ['dani@contoh.id']);
  await one('select public.mail_setup($1)', ['re_KunciBaru_987654321']); assert.deepEqual((await q('select secret from vault.secrets')).map(r => r.secret), ['re_KunciBaru_987654321']);
  assert.match(await one('select public.mail_off()'), /dimatikan/); await ask(RINA, 'Rina'); assert.equal((await mails()).length, 2);
});

test('mail_status menerjemahkan jawaban Resend', async () => {
  await one('select public.mail_setup($1)', [KEY]); const n = (await mails())[0].id, s = () => one('select public.mail_status()'); assert.match(await s(), /masih dikirim/);
  for (const [c, b, r] of [[200, '{"id":"x"}', /: terkirim\./], [403, 'You can only send testing emails to your own email address (a@b.c).', /harus sama dengan akun Google/], [401, '{"name":"validation_error","message":"API key is invalid"}', /kuncinya salah/], [429, '{"name":"daily_quota_exceeded"}', /jatah email/], [500, 'aduh', /kode 500\. aduh/]]) {
    await db.exec('delete from net._http_response'); await jawab(n, c, b); assert.match(await s(), r); }
  await db.exec('delete from net._http_response'); await jawab(n, null, null, 'Timeout'); assert.match(await s(), /tidak bisa dihubungi\. Timeout/);
});

test('pengguna aplikasi tidak bisa memanggil fungsi email atau membaca kuncinya', async () => {
  for (const uid of [null, DANI]) for (const f of [`mail_setup('${KEY}')`, 'mail_status()', 'mail_off()', `mail_send('x@y.z', 'a', array['b'], 'c', 'd')`]) await assert.rejects(as(uid, 'select public.' + f), /permission denied for function/);
  for (const uid of [null, DANI]) await assert.rejects(as(uid, 'select * from public.mail_log'), /permission denied/);
  await assert.rejects(as(DANI, 'select * from vault.decrypted_secrets'), /permission denied/);
});
