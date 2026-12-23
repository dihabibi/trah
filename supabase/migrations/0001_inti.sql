-- Trah, berkas 1 dari 3: tabel, izin, dan pembuatan pohon. Kontraknya ada di docs/cloud.md.
-- Aman dijalankan ulang: yang sudah ada tidak dibuat dua kali, datanya tidak disentuh. Izin tabel diatur ulang dari awal,
-- jadi jalankan juga 0002 dan 0003 sesudahnya.
--
-- Pegangan keamanannya:
--   * Kunci publik ada di situs, jadi siapa pun bisa memanggil API ini. Tamu (anon) tidak diberi hak apa pun.
--   * Yang sudah login hanya boleh membaca lewat RLS, dan hanya boleh menulis ke people dan unions.
--     Pohon, anggota, undangan, dan permintaan hanya berubah lewat fungsi security definer.
--   * Tidak ada hak DELETE. "Hapus" berarti deleted = true, dan itu hanya untuk pemilik.
begin;

/* ---------- Tabel ---------- */
create table if not exists public.trees (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  owner uuid not null references auth.users,
  created_at timestamptz default now()
);

create table if not exists public.members (
  tree_id uuid references public.trees on delete cascade,
  user_id uuid references auth.users,
  role text check (role in ('owner', 'edit', 'view')),
  person_id text,
  name text check (char_length(name) <= 120),
  created_at timestamptz default now(),
  primary key (tree_id, user_id)
);

-- 120 KB per orang: satu foto 320px sekitar 25 KB, sisanya longgar untuk cerita.
create table if not exists public.people (
  tree_id uuid references public.trees on delete cascade,
  id text check (char_length(id) between 1 and 64 and left(id, 2) <> '__'),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (tree_id, id),
  constraint people_ukuran check (octet_length(data::text) <= 122880)
);

create table if not exists public.unions (
  tree_id uuid references public.trees on delete cascade,
  id text check (char_length(id) between 1 and 64 and left(id, 2) <> '__'),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (tree_id, id),
  constraint unions_ukuran check (octet_length(data::text) <= 2048)
);

create table if not exists public.invites (
  code text primary key,
  tree_id uuid references public.trees on delete cascade,
  created_by uuid,
  created_at timestamptz default now(),
  revoked boolean not null default false
);

create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid references public.trees on delete cascade,
  user_id uuid,
  name text check (char_length(name) <= 120),
  person_id text,
  role text check (role in ('edit', 'view')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz default now(),
  decided_at timestamptz,
  unique (tree_id, user_id)
);

create table if not exists public.changes (
  id bigint generated always as identity primary key,
  tree_id uuid references public.trees on delete cascade,
  at timestamptz default now(),
  by uuid,
  by_name text,
  kind text check (kind in ('person', 'union')),
  ref text,
  op text check (op in ('add', 'edit', 'delete', 'restore')),
  before jsonb,
  after jsonb,
  undone boolean not null default false
);

create index if not exists trees_owner on public.trees (owner);
create index if not exists members_user on public.members (user_id);
create unique index if not exists members_satu_pemilik on public.members (tree_id) where role = 'owner';
create index if not exists people_baru on public.people (tree_id, updated_at);
create index if not exists unions_baru on public.unions (tree_id, updated_at);
create index if not exists invites_tree on public.invites (tree_id);
create index if not exists requests_user on public.requests (user_id);
create index if not exists changes_tree on public.changes (tree_id, id desc);

/* ---------- Peran orang yang sedang login di sebuah pohon: owner, edit, view, atau null ---------- */
create or replace function public.role_in(tree uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m where m.tree_id = tree and m.user_id = (select auth.uid())
$$;

/* ---------- Penjaga baris people dan unions ---------- */
-- Sengaja BUKAN security definer: current_user di sini membedakan panggilan langsung dari klien
-- ('authenticated') dengan perubahan lewat fungsi kita sendiri (undangan, pembatalan perubahan), yang
-- sudah memeriksa izinnya sendiri dan boleh menghapus baris atas nama anggota.
create or replace function public.jaga_baris() returns trigger
language plpgsql set search_path = '' as $$
declare
  hapus boolean := new.deleted;
begin
  if tg_op = 'UPDATE' then
    if new.tree_id is distinct from old.tree_id or new.id is distinct from old.id then
      raise exception 'Data ini tidak bisa dipindah ke tempat lain.' using errcode = '42501';
    end if;
    -- Tidak ada yang berubah: jangan disimpan, supaya tidak memicu kiriman dan catatan kosong.
    if new.data = old.data and new.deleted = old.deleted then return null; end if;
    hapus := new.deleted and not old.deleted;
  end if;
  if hapus and current_user in ('authenticated', 'anon') and public.role_in(new.tree_id) is distinct from 'owner' then
    raise exception 'Hanya pemilik pohon yang bisa menghapus.' using errcode = '42501';
  end if;
  new.updated_by := auth.uid();
  -- Selalu naik per baris, jadi perangkat bisa tahu versi mana yang terakhir.
  new.updated_at := clock_timestamp();
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    new.updated_at := old.updated_at + interval '1 microsecond';
  end if;
  return new;
end $$;

drop trigger if exists jaga_baris on public.people;
create trigger jaga_baris before insert or update on public.people for each row execute function public.jaga_baris();
drop trigger if exists jaga_baris on public.unions;
create trigger jaga_baris before insert or update on public.unions for each row execute function public.jaga_baris();

/* ---------- Batas isi: paket gratis hanya 500 MB untuk semua orang ---------- */
create or replace function public.jaga_batas() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  t uuid; n bigint;
begin
  for t in select distinct b.tree_id from baru b loop
    execute format('select count(*) from public.%I x where x.tree_id = $1', tg_table_name) into n using t;
    if n > 3000 then raise exception 'Pohon ini sudah penuh. Paling banyak 3000 orang.'; end if;
    if tg_table_name = 'people' then
      -- Dihitung per pemilik, bukan per pohon, supaya tidak bisa diakali dengan membuat banyak pohon.
      select sum(pg_column_size(p.data)) into n from public.people p join public.trees x on x.id = p.tree_id
        where x.owner = (select o.owner from public.trees o where o.id = t);
      if n > 100 * 1024 * 1024 then raise exception 'Tempat online untuk pohon ini sudah penuh. Kurangi foto dulu.'; end if;
    end if;
  end loop;
  return null;
end $$;

drop trigger if exists jaga_batas_i on public.people;
create trigger jaga_batas_i after insert on public.people referencing new table as baru for each statement execute function public.jaga_batas();
drop trigger if exists jaga_batas_u on public.people;
create trigger jaga_batas_u after update on public.people referencing new table as baru for each statement execute function public.jaga_batas();
drop trigger if exists jaga_batas_i on public.unions;
create trigger jaga_batas_i after insert on public.unions referencing new table as baru for each statement execute function public.jaga_batas();

/* ---------- Membuat pohon online dari data di perangkat ---------- */
-- p_people dan p_unions: [{ "id": "...", "data": {...} }], bentuk yang sama dengan toRows() di src/cloud/sync.js.
create or replace function public.create_tree(p_name text, p_person text, p_my_name text, p_people jsonb, p_unions jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid(); t uuid;
begin
  if me is null then raise exception 'Masuk dulu, baru pohonnya bisa disimpan online.' using errcode = '28000'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 60 then raise exception 'Nama pohon diisi 1 sampai 60 huruf.'; end if;
  if jsonb_typeof(coalesce(p_people, '[]')) <> 'array' or jsonb_typeof(coalesce(p_unions, '[]')) <> 'array' then raise exception 'Data pohonnya tidak terbaca.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0)); -- dua permintaan bersamaan tidak bisa melewati batas
  if (select count(*) from public.trees x where x.owner = me) >= 20 then raise exception 'Kamu sudah punya 20 pohon online. Itu batasnya.'; end if;

  insert into public.trees (name, owner) values (btrim(p_name), me) returning id into t;
  insert into public.members (tree_id, user_id, role, person_id, name) values (t, me, 'owner', p_person, left(btrim(p_my_name), 60));
  perform set_config('trah.bulk', '1', true); -- isi awal tidak dicatat satu per satu (lihat 0003)
  insert into public.people (tree_id, id, data) select t, x ->> 'id', x -> 'data' from jsonb_array_elements(coalesce(p_people, '[]')) x;
  insert into public.unions (tree_id, id, data) select t, x ->> 'id', x -> 'data' from jsonb_array_elements(coalesce(p_unions, '[]')) x;
  perform set_config('trah.bulk', '', true);
  if p_person is not null and not exists (select 1 from public.people p where p.tree_id = t and p.id = p_person) then raise exception 'Orang yang jadi kamu tidak ada di pohon ini.'; end if;
  return t;
end $$;

/* ---------- Izin ---------- */
alter table public.trees enable row level security;
alter table public.members enable row level security;
alter table public.people enable row level security;
alter table public.unions enable row level security;
alter table public.invites enable row level security;
alter table public.requests enable row level security;
alter table public.changes enable row level security;

revoke all on public.trees, public.members, public.people, public.unions, public.invites, public.requests, public.changes from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.trees, public.members, public.people, public.unions, public.invites, public.requests, public.changes to authenticated;
-- tree_id dan id ikut di UPDATE karena upsert menuliskannya lagi. Memindahkannya ditolak jaga_baris().
-- updated_at dan updated_by tidak ada di daftar, jadi klien yang mencoba mengisinya langsung ditolak.
grant insert (tree_id, id, data, deleted), update (tree_id, id, data, deleted) on public.people, public.unions to authenticated;

revoke all on function public.role_in(uuid), public.create_tree(text, text, text, jsonb, jsonb), public.jaga_baris(), public.jaga_batas() from public, anon, authenticated;
grant execute on function public.role_in(uuid), public.create_tree(text, text, text, jsonb, jsonb) to authenticated;

drop policy if exists lihat on public.trees;
create policy lihat on public.trees for select to authenticated using (public.role_in(id) is not null);
drop policy if exists lihat on public.members;
create policy lihat on public.members for select to authenticated using (public.role_in(tree_id) is not null);
drop policy if exists lihat on public.invites;
create policy lihat on public.invites for select to authenticated using (public.role_in(tree_id) = 'owner');
drop policy if exists lihat on public.requests;
create policy lihat on public.requests for select to authenticated using (user_id = (select auth.uid()) or public.role_in(tree_id) = 'owner');
drop policy if exists lihat on public.changes;
create policy lihat on public.changes for select to authenticated using (public.role_in(tree_id) in ('owner', 'edit'));

-- UPDATE: anggota mana pun boleh "menyentuh" barisnya, lalu perannya diperiksa di with check.
-- Dengan begitu anggota view mendapat penolakan yang jelas, bukan diam-diam nol baris berubah.
drop policy if exists lihat on public.people;
create policy lihat on public.people for select to authenticated using (public.role_in(tree_id) is not null);
drop policy if exists tambah on public.people;
create policy tambah on public.people for insert to authenticated with check (public.role_in(tree_id) in ('owner', 'edit'));
drop policy if exists ubah on public.people;
create policy ubah on public.people for update to authenticated using (public.role_in(tree_id) is not null) with check (public.role_in(tree_id) in ('owner', 'edit'));
drop policy if exists lihat on public.unions;
create policy lihat on public.unions for select to authenticated using (public.role_in(tree_id) is not null);
drop policy if exists tambah on public.unions;
create policy tambah on public.unions for insert to authenticated with check (public.role_in(tree_id) in ('owner', 'edit'));
drop policy if exists ubah on public.unions;
create policy ubah on public.unions for update to authenticated using (public.role_in(tree_id) is not null) with check (public.role_in(tree_id) in ('owner', 'edit'));

/* ---------- Kabar langsung ke perangkat lain (realtime) ---------- */
do $$
declare
  x text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    raise notice 'Publikasi supabase_realtime belum ada, bagian realtime dilewati.'; return;
  end if;
  foreach x in array array['people', 'unions', 'members', 'requests'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = x) then
      execute format('alter publication supabase_realtime add table public.%I', x);
    end if;
  end loop;
end $$;

commit;
