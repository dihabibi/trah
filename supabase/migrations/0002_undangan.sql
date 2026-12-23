-- Tahap 3: link undangan dan izin. Dijalankan setelah 0001_inti.sql, aman dijalankan berulang.
--
-- Semua perubahan undangan, permintaan, dan anggota HANYA lewat fungsi di sini. Tabelnya sendiri tidak bisa
-- ditulis langsung, jadi aturan "pemilik tidak bisa turun" dan "satu permintaan per orang" tidak bisa dilewati.
-- Pesan errornya sudah Bahasa Indonesia dan langsung ditampilkan aplikasi (errcode P0001). hint = 'undangan'
-- menandai link yang salah atau sudah dimatikan.

revoke all on public.invites, public.requests, public.members from anon;
revoke insert, update, delete, truncate on public.invites, public.requests, public.members from authenticated;

create index if not exists invites_pohon on public.invites (tree_id) where not revoked;

-- Kapan saja seseorang minta izin, untuk membatasi pengajuan ulang. Tidak bisa dibaca lewat API.
create table if not exists public.request_log (
  tree_id uuid not null references public.trees on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  at timestamptz not null default now());
create index if not exists request_log_orang on public.request_log (tree_id, user_id, at);
alter table public.request_log enable row level security;
revoke all on public.request_log from public, anon, authenticated;

/* ---------- Bantuan, hanya dipakai fungsi lain di berkas ini ---------- */
create or replace function public.need_owner(p_tree uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Masuk dulu untuk melanjutkan.'; end if;
  -- Pohon orang lain dan pohon yang tidak ada dijawab sama, supaya tidak bisa ditebak-tebak.
  if public.role_in(p_tree) is distinct from 'owner' then raise exception 'Hanya pemilik pohon yang bisa melakukan ini.'; end if;
end $$;

-- 24 huruf dan angka dari 244 bit acak (sekitar 142 bit tersisa). Tanpa - dan _ di ujung, karena
-- WhatsApp kadang memotongnya dari link.
create or replace function public.new_invite(p_tree uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  c := left(translate(encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'base64'), '+/=', 'xY'), 24);
  insert into public.invites (code, tree_id, created_by) values (c, p_tree, auth.uid());
  return c;
end $$;

/* ---------- Pemilik: undangan ---------- */
create or replace function public.get_invite(p_tree uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  perform public.need_owner(p_tree);
  perform 1 from public.trees t where t.id = p_tree for update; -- dua HP menekan Bagikan bersamaan tetap dapat satu link
  select i.code into c from public.invites i where i.tree_id = p_tree and not i.revoked order by i.created_at desc limit 1;
  return coalesce(c, public.new_invite(p_tree));
end $$;

create or replace function public.renew_invite(p_tree uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.need_owner(p_tree);
  perform 1 from public.trees t where t.id = p_tree for update;
  update public.invites i set revoked = true where i.tree_id = p_tree and not i.revoked;
  return public.new_invite(p_tree);
end $$;

/* ---------- Saudara: melihat undangan dan minta izin ---------- */
-- Belum login: hanya nama keluarga dan pemiliknya. Sudah login: ditambah id dan nama orang untuk memilih dirinya.
-- Orang yang sudah wafat tidak ikut, karena tidak mungkin sedang membuka link ini.
create or replace function public.invite_info(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t uuid; me uuid := auth.uid(); r jsonb;
begin
  select i.tree_id into t from public.invites i where i.code = p_code and not i.revoked;
  if t is null then raise exception 'Link undangan ini sudah tidak berlaku. Minta link baru ke saudara yang mengirimnya.' using hint = 'undangan'; end if;
  select jsonb_build_object('treeName', x.name, 'ownerName', coalesce(nullif(btrim(m.name), ''), 'Pemilik pohon'), 'people', null, 'mine', null, 'treeId', null)
    into r from public.trees x left join public.members m on m.tree_id = x.id and m.role = 'owner' where x.id = t limit 1;
  if me is null then return r; end if;
  return r || jsonb_build_object(
    'treeId', t,
    'people', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'n', p.data->>'n') order by lower(p.data->>'n'), p.id), '[]'::jsonb)
      from public.people p where p.tree_id = t and not p.deleted and p.data->>'dead' is distinct from 'true'),
    'mine', case when public.role_in(t) is not null then 'member'
      -- status 'accepted' tanpa keanggotaan = pernah keluar atau dikeluarkan, jadi boleh minta lagi
      else (select q.status from public.requests q where q.tree_id = t and q.user_id = me and q.status in ('pending', 'rejected')) end);
end $$;

create or replace function public.ask_access(p_code text, p_person text, p_role text, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare t uuid; me uuid := auth.uid(); nm text; pn text; own text;
begin
  if me is null then raise exception 'Masuk dulu untuk minta izin.'; end if;
  select i.tree_id into t from public.invites i where i.code = p_code and not i.revoked;
  if t is null then raise exception 'Link undangan ini sudah tidak berlaku. Minta link baru ke saudara yang mengirimnya.' using hint = 'undangan'; end if;
  if p_role is null or p_role not in ('edit', 'view') then raise exception 'Pilih dulu izin yang kamu minta.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(t::text || me::text, 0)); -- tombol yang ditekan dua kali
  if public.role_in(t) is not null then raise exception 'Kamu sudah punya akses ke pohon ini.'; end if;
  if exists (select 1 from public.requests q where q.tree_id = t and q.user_id = me and q.status = 'pending') then
    raise exception 'Permintaanmu sudah terkirim. Tunggu jawabannya dulu.'; end if;

  if p_person is not null then
    select btrim(p.data->>'n') into pn from public.people p where p.tree_id = t and p.id = p_person and not p.deleted and p.data->>'dead' is distinct from 'true';
    if not found then raise exception 'Orang yang kamu pilih sudah tidak ada di pohon ini. Pilih lagi.'; end if;
  end if;
  nm := left(btrim(regexp_replace(coalesce(p_name, ''), '[[:space:][:cntrl:]]+', ' ', 'g')), 60);
  if nm = '' then nm := coalesce(pn, ''); end if;
  if nm = '' then raise exception 'Isi nama kamu dulu.'; end if;

  -- Tiga kali dalam tujuh hari cukup untuk salah pilih orang, tapi tidak untuk mengganggu pemilik.
  if (select count(*) from public.request_log l where l.tree_id = t and l.user_id = me and l.at > now() - interval '7 days') >= 3 then
    select m.name into own from public.members m where m.tree_id = t and m.role = 'owner' limit 1;
    raise exception '%', format('Kamu sudah tiga kali minta izin minggu ini. Hubungi %s langsung, atau coba lagi beberapa hari lagi.', coalesce(nullif(btrim(own), ''), 'pemiliknya'));
  end if;
  if (select count(*) from public.requests q where q.tree_id = t and q.status = 'pending') >= 100 then
    raise exception 'Permintaan untuk pohon ini sedang menumpuk. Coba lagi nanti.'; end if;

  delete from public.request_log l where l.user_id = me and l.at < now() - interval '30 days';
  insert into public.request_log (tree_id, user_id) values (t, me);
  -- id ikut diganti: layar pemilik yang masih menampilkan permintaan lama tidak bisa menerima yang baru tanpa sadar
  insert into public.requests (tree_id, user_id, name, person_id, role) values (t, me, nm, p_person, p_role)
    on conflict (tree_id, user_id) do update set id = gen_random_uuid(), name = excluded.name, person_id = excluded.person_id,
      role = excluded.role, status = 'pending', created_at = now(), decided_at = null;
end $$;

/* ---------- Pemilik: memutuskan dan mengatur anggota ---------- */
create or replace function public.decide_request(p_request uuid, p_accept boolean, p_role text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.requests; r text;
begin
  select * into q from public.requests x where x.id = p_request for update;
  perform public.need_owner(q.tree_id);
  if q.status <> 'pending' then raise exception 'Permintaan ini sudah dijawab.'; end if;
  if p_accept is null then raise exception 'Pilih terima atau tolak.'; end if;
  r := coalesce(p_role, q.role);
  if r not in ('edit', 'view') then raise exception 'Izin ini tidak bisa diberikan.'; end if;
  update public.requests x set status = case when p_accept then 'accepted' else 'rejected' end, decided_at = now() where x.id = q.id;
  if p_accept then
    insert into public.members (tree_id, user_id, role, person_id, name)
      values (q.tree_id, q.user_id, r, (select p.id from public.people p where p.tree_id = q.tree_id and p.id = q.person_id and not p.deleted), q.name)
      on conflict (tree_id, user_id) do nothing;
  end if;
end $$;

create or replace function public.set_member_role(p_tree uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.need_owner(p_tree);
  if p_role is null or p_role not in ('edit', 'view') then raise exception 'Izin ini tidak bisa diberikan.'; end if;
  update public.members m set role = p_role where m.tree_id = p_tree and m.user_id = p_user and m.role <> 'owner';
  if not found then raise exception '%', case when p_user = auth.uid() then 'Izin pemilik pohon tidak bisa diubah.' else 'Orang ini sudah tidak punya akses.' end; end if;
end $$;

create or replace function public.remove_member(p_tree uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.need_owner(p_tree);
  delete from public.members m where m.tree_id = p_tree and m.user_id = p_user and m.role <> 'owner';
  if not found then raise exception '%', case when p_user = auth.uid() then 'Pemilik pohon tidak bisa dikeluarkan.' else 'Orang ini sudah tidak punya akses.' end; end if;
end $$;

create or replace function public.leave_tree(p_tree uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Masuk dulu untuk melanjutkan.'; end if;
  if public.role_in(p_tree) = 'owner' then raise exception 'Kamu pemilik pohon ini, jadi tidak bisa keluar.'; end if;
  delete from public.members m where m.tree_id = p_tree and m.user_id = auth.uid();
  if not found then raise exception 'Kamu sudah tidak punya akses ke pohon ini.'; end if;
end $$;

-- Nama pohon ikut leluhur teratas, jadi berubah kalau pemilik menambah generasi di atasnya.
create or replace function public.rename_tree(p_tree uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.need_owner(p_tree);
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 60 then raise exception 'Nama pohon diisi 1 sampai 60 huruf.'; end if;
  update public.trees t set name = btrim(p_name) where t.id = p_tree;
end $$;

-- "Ini saya": anggota yang waktu minta izin belum ada di pohon menunjuk dirinya sendiri. Hanya baris keanggotaannya sendiri.
create or replace function public.set_me(p_tree uuid, p_person text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Masuk dulu untuk melanjutkan.'; end if;
  if public.role_in(p_tree) is null then raise exception 'Kamu tidak punya akses ke pohon ini.'; end if;
  if not exists (select 1 from public.people p where p.tree_id = p_tree and p.id = p_person and not p.deleted) then raise exception 'Orang ini sudah tidak ada di pohon.'; end if;
  if exists (select 1 from public.members m where m.tree_id = p_tree and m.person_id = p_person and m.user_id <> auth.uid()) then raise exception 'Orang ini sudah dipakai anggota lain sebagai dirinya.'; end if;
  update public.members m set person_id = p_person where m.tree_id = p_tree and m.user_id = auth.uid();
end $$;

/* ---------- Siapa boleh memanggil apa ---------- */
-- Supabase memberi EXECUTE ke anon dan authenticated secara bawaan, jadi dicabut dulu semuanya.
revoke all on function public.need_owner(uuid), public.new_invite(uuid), public.get_invite(uuid), public.renew_invite(uuid), public.invite_info(text),
  public.ask_access(text, text, text, text), public.decide_request(uuid, boolean, text), public.set_member_role(uuid, uuid, text),
  public.remove_member(uuid, uuid), public.leave_tree(uuid), public.rename_tree(uuid, text), public.set_me(uuid, text) from public, anon, authenticated;
grant execute on function public.invite_info(text) to anon, authenticated;
grant execute on function public.get_invite(uuid), public.renew_invite(uuid), public.ask_access(text, text, text, text), public.decide_request(uuid, boolean, text),
  public.set_member_role(uuid, uuid, text), public.remove_member(uuid, uuid), public.leave_tree(uuid),
  public.rename_tree(uuid, text), public.set_me(uuid, text) to authenticated;
