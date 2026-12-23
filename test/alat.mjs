// Alat bersama untuk tes: memuat berkas src (ESM tanpa "type": "module") dan membuat Supabase tiruan di atas PGlite.
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const SRC = new URL('../src/', import.meta.url).href, js = s => 'data:text/javascript,' + encodeURIComponent(s);
const TIRUAN = {
  'react-native': js(`export const Platform = { OS: globalThis.TRAH_OS || 'web' };`),
  '@react-native-async-storage/async-storage': js(`const m = new Map(); export default { getItem: async k => m.get(k) ?? null, setItem: async (k, v) => void m.set(k, v), removeItem: async k => void m.delete(k) };`),
};
registerHooks({
  resolve(s, c, next) {
    if (TIRUAN[s]) return { url: TIRUAN[s], format: 'module', shortCircuit: true };
    if (s.startsWith('.') && c.parentURL?.startsWith(SRC) && !s.endsWith('.js')) { const u = new URL(s + '.js', c.parentURL); if (existsSync(u)) return { url: u.href, format: 'module', shortCircuit: true }; }
    return next(s, c);
  },
  load: (u, c, next) => (u.startsWith(SRC) ? { format: 'module', source: readFileSync(new URL(u), 'utf8'), shortCircuit: true } : next(u, c)),
});
export const src = p => import(new URL(p, SRC).href);

export const uid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const SQL = readFileSync(new URL('../supabase/migrations/0001_inti.sql', import.meta.url), 'utf8');

// Bagian Supabase yang dipakai migrasi. Hak bawaan Supabase lama (semua tabel terbuka untuk anon dan authenticated)
// sengaja ditiru, supaya terbukti migrasinya menutupnya sendiri.
export async function makeDb(users = 6, publikasi = true) {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    ${publikasi ? 'create publication supabase_realtime;' : ''}
    insert into auth.users select ('00000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid, 'u' || i || '@contoh.id' from generate_series(1, ${users}) i;`);
  await db.exec(SQL);
  return db;
}
// Jalankan sebagai pengguna tertentu, sama seperti PostgREST. u = null berarti tamu (anon).
export const as = (db, u, sql, args) => db.transaction(async t => {
  await t.query(`select set_config('request.jwt.claims', $1, true)`, [u ? JSON.stringify({ sub: u, role: 'authenticated' }) : '']);
  await t.exec(`set local role ${u ? 'authenticated' : 'anon'}`);
  return (await t.query(sql, args)).rows;
});

// PostgREST kecil: cukup untuk panggilan yang dibuat src/cloud/core.js. SQL-nya meniru bentuk aslinya, termasuk
// upsert yang menulis ulang kolom kunci.
export function makeRest(db) {
  const id = s => '"' + s.replace(/"/g, '""') + '"';
  return async function fetch(input, init = {}) {
    const u = new URL(String(input.url || input)), h = new Headers(init.headers), m = init.method || 'GET', body = init.body ? JSON.parse(init.body) : null;
    const token = (h.get('authorization') || '').replace(/^Bearer /, ''), user = token.startsWith('u:') ? token.slice(2) : null;
    const [, tb] = /\/rest\/v1\/(.+)$/.exec(u.pathname), args = [], arg = v => '$' + args.push(v), where = []; let order = '', limit = '';
    for (const [k, v] of u.searchParams) {
      if (['select', 'columns', 'on_conflict'].includes(k)) continue;
      if (k === 'order') { order = ' order by ' + v.split(',').map(x => id(x.split('.')[0])).join(); continue; } if (k === 'limit') { limit = ' limit ' + +v; continue; }
      const [, op, x] = /^(\w+)\.(.*)$/s.exec(v);
      where.push(op === 'in' ? `${id(k)} in (${x.slice(1, -1).match(/"(?:[^"\\]|\\.)*"|[^,]+/g).map(y => arg(y.replace(/^"|"$/g, ''))).join()})` : `${id(k)} ${{ eq: '=', gt: '>' }[op]} ${arg(x)}`);
    }
    const cols = (u.searchParams.get('select') || '*').split(',').map(c => (c === '*' ? c : id(c))).join(), W = where.length ? ' where ' + where.join(' and ') : ''; let sql;
    if (tb.startsWith('rpc/')) sql = `select public.${id(tb.slice(4))}(${Object.entries(body).map(([k, v]) => `${id(k)} => ${arg(v !== null && typeof v === 'object' ? JSON.stringify(v) : v)}`).join()}) as r`;
    else if (m === 'GET') sql = `select ${cols} from public.${id(tb)}${W}${order}${limit}`;
    else if (m === 'PATCH') sql = `update public.${id(tb)} set ${Object.entries(body).map(([k, v]) => `${id(k)} = ${arg(v)}`).join()}${W} returning ${cols}`;
    else if (m === 'POST') { const c = Object.keys(body[0]).map(id), k = u.searchParams.get('on_conflict').split(',').map(id); sql = `insert into public.${id(tb)} (${c}) select ${c} from jsonb_populate_recordset(null::public.${id(tb)}, ${arg(JSON.stringify(body))}) on conflict (${k}) do update set ${c.map(x => `${x} = excluded.${x}`)} returning ${cols}`; }
    const out = (s, j) => new Response(JSON.stringify(j), { status: s, headers: { 'content-type': 'application/json' } });
    if (!tb.startsWith('rpc/')) sql = `with x as (${sql}) select coalesce(json_agg(x), '[]') as r from x`; // JSON dibuat Postgres, jadi waktunya utuh sampai mikrodetik
    try { return out(200, (await as(db, user, sql, args))[0].r); } catch (e) {
      return out(e.code === '42501' ? (user ? 403 : 401) : 400, { code: e.code, message: e.message, details: null, hint: null });
    }
  };
}
