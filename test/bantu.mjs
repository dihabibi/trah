// Bantuan tes tahap 4: database PGlite dengan tiruan schema auth Supabase, dan modul src yang disalin ke .mjs.
import { PGlite } from '@electric-sql/pglite';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), SQL = 'supabase/migrations/';
// src memakai ESM tanpa "type": "module", jadi disalin ke berkas .mjs sementara, berikut berkas yang di-import-nya.
export async function load() {
  const dir = mkdtempSync(join(tmpdir(), 'trah-')), done = new Set(), name = f => basename(f, '.js') + '.mjs';
  const copy = f => { if (done.has(f)) return; done.add(f); writeFileSync(join(dir, name(f)), readFileSync(f, 'utf8').replace(/from '(\.[^']+)'/g, (_, p) => { const g = resolve(dirname(f), p.replace(/\.js$/, '') + '.js'); copy(g); return `from './${name(g)}'`; })); };
  const get = f => { copy(join(root, f)); return import(pathToFileURL(join(dir, name(f)))); };
  return { kin: await get('src/data/kin.js'), his: await get('src/cloud/history.js') };
}

export const INTI = SQL + '0001_inti.sql';
const AUTH = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), auth.jwt()->>'sub'), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$;
  create publication supabase_realtime;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`;

export async function makeDb() {
  const db = new PGlite(); await db.exec(AUTH);
  for (const f of [INTI, SQL + '0002_undangan.sql', SQL + '0003_catatan.sql']) if (existsSync(join(root, f))) await db.exec(readFileSync(join(root, f), 'utf8'));
  await db.exec(readFileSync(join(root, SQL, '0003_catatan.sql'), 'utf8')); // harus aman dijalankan ulang
  const q = async (s, a) => (await db.query(s, a)).rows;
  // Jalankan sebagai pengguna aplikasi: satu transaksi per permintaan, sama seperti PostgREST. uid null = belum login.
  const as = (uid, f) => db.transaction(async tx => {
    await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`); await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(uid ? { sub: uid, role: 'authenticated' } : { role: 'anon' })]);
    return f(async (s, a) => (await tx.query(s, a)).rows, tx);
  });
  return { db, q, as };
}

// Klien supabase-js tiruan secukupnya untuk historyApi, diteruskan ke database yang sama dengan izin yang sama.
export const fakeClient = (as, uid) => ({
  from: t => { const w = [], a = []; let cols = '*', ord = '', lim = ''; const b = {
    select(c) { cols = c; return b; }, eq(c, v) { a.push(v); w.push(`${c} = $${a.length}`); return b; }, lt(c, v) { a.push(v); w.push(`${c} < $${a.length}`); return b; },
    order(c, o) { ord = ` order by ${c}${o && o.ascending === false ? ' desc' : ''}`; return b; }, limit(n) { lim = ` limit ${+n}`; return b; },
    then(ok, no) { return as(uid, q => q(`select ${cols} from ${t}${w.length ? ' where ' + w.join(' and ') : ''}${ord}${lim}`, a)).then(data => ({ data, error: null }), e => ({ data: null, error: { code: e.code, message: e.message } })).then(ok, no); } }; return b; },
  rpc: (f, p) => as(uid, q => q(`select ${f}(${Object.keys(p).map((k, i) => `${k} => $${i + 1}`)})`, Object.values(p))).then(() => ({ data: null, error: null }), e => ({ data: null, error: { code: e.code, message: e.message } })),
});
