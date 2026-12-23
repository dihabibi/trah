-- Tahap 4: catatan perubahan dan pembatalan. Jalankan setelah 0001_inti.sql dan 0002_undangan.sql. Aman dijalankan ulang.
--
-- Isi before dan after = data baris saat itu, ditambah satu kunci "_" yang hanya ditulis server:
--   _.ph   sidik (md5) foto saat itu. Fotonya sendiri tidak ikut disalin.
--   _.n    nama kedua orang di catatan pernikahan, { id: { n, k } }, supaya tetap terbaca kalau orangnya sudah dihapus
--   _.undo id catatan yang dibatalkan oleh catatan ini
-- Foto lama disimpan utuh di before.ph HANYA kalau perubahan itu memang mengganti atau menghapus foto.
-- Foto baru tidak disimpan di sini karena sudah ada di baris orangnya, atau di before.ph catatan berikutnya.
--
-- Dua setting transaksi. Klien tidak bisa menyalakannya lewat API, jadi jangan membuat fungsi publik yang meneruskannya.
--   trah.bulk = '1'  perubahan tidak dicatat. Dipakai create_tree saat pohon pertama kali dibagikan:
--                      perform set_config('trah.bulk', '1', true);
--                      ... insert people dan unions ...
--                      perform set_config('trah.bulk', '', true);
--   trah.undo = id   menyala selama undo_change menulis. Penjaga "hanya pemilik yang boleh menghapus" di 0001 harus
--                    membiarkan lewat kalau coalesce(current_setting('trah.undo', true), '') <> '', karena editor boleh
--                    membatalkan penambahannya sendiri dan izinnya sudah diperiksa di undo_change.

create index if not exists changes_tree on public.changes (tree_id, id desc);
create index if not exists changes_row on public.changes (tree_id, kind, ref, id desc);

/* ---------- Izin: hanya pemilik dan editor yang membaca, tidak ada klien yang menulis ---------- */
alter table public.changes enable row level security;
do $$ declare p name; begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'changes' loop execute format('drop policy %I on public.changes', p); end loop;
end $$;
create policy changes_read on public.changes for select to authenticated using (public.role_in(tree_id) in ('owner', 'edit'));
revoke all on public.changes from public, anon, authenticated;
grant select on public.changes to authenticated;

/* ---------- Potret data ---------- */
create or replace function public.change_snap(p_data jsonb, p_full boolean) returns jsonb language sql immutable set search_path = '' as $$
  select case when p_data->>'ph' is null then p_data - '_'
    else (case when p_full then p_data - '_' else p_data - '_' - 'ph' end) || jsonb_build_object('_', jsonb_build_object('ph', md5(p_data->>'ph'))) end
$$;
-- Dua potret sama isinya? Kosong dan tidak ada dianggap sama.
create or replace function public.change_eq(a jsonb, b jsonb) returns boolean language sql immutable set search_path = '' as $$
  select jsonb_strip_nulls(a - '_' - 'ph') = jsonb_strip_nulls(b - '_' - 'ph') and (a #>> '{_,ph}') is not distinct from (b #>> '{_,ph}')
$$;
-- Data utuh dari potret. Foto yang tidak berubah diambil dari baris sekarang.
create or replace function public.change_data(p_snap jsonb, p_now jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when p_snap #>> '{_,ph}' is not null and not p_snap ? 'ph' then (p_snap - '_') || jsonb_build_object('ph', p_now->'ph') else p_snap - '_' end
$$;
-- Bagian yang menyambungkan orang: orang tua (pu) untuk orang, kedua pasangan (a, b) untuk pernikahan.
create or replace function public.change_link(p_kind text, p jsonb) returns text[] language sql immutable set search_path = '' as $$
  select case p_kind when 'person' then array[p->>'pu'] else array[p->>'a', p->>'b'] end
$$;
create or replace function public.change_has(p jsonb, p_id text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p->>'a' = p_id, false) or coalesce(p->>'b' = p_id, false)
$$;
-- Satu langkah yang sama? Orang yang sama, jaraknya paling jauh 2 menit (orang dan pernikahannya dikirim terpisah).
create or replace function public.change_near(x public.changes, y public.changes) returns boolean language sql stable set search_path = '' as $$
  select x."by" is not distinct from y."by" and x.at between y.at - interval '2 minutes' and y.at + interval '2 minutes'
$$;
create or replace function public.change_name(p jsonb) returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(p->>'k', ''), nullif(p->>'n', ''), 'Orang ini')
$$;

/* ---------- Pencatat ---------- */
create or replace function public.log_change() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_kind text := case tg_table_name when 'people' then 'person' else 'union' end;
  v_me uuid := coalesce(auth.uid(), new.updated_by);
  v_undo bigint := nullif(current_setting('trah.undo', true), '')::bigint;
  v_op text; v_before jsonb; v_after jsonb; v_meta jsonb; l public.changes;
begin
  if tg_op = 'UPDATE' and (old.tree_id, old.id) is distinct from (new.tree_id, new.id) then raise exception 'Data tidak bisa dipindah ke tempat lain.'; end if;
  if current_setting('trah.bulk', true) = '1' then return null; end if;
  if tg_op = 'INSERT' then
    if new.deleted then return null; end if;
    v_op := 'add';
  elsif old.deleted and new.deleted then return null;
  elsif new.deleted then v_op := 'delete';
  elsif old.deleted then v_op := 'restore';
  elsif public.change_eq(public.change_snap(old.data, false), public.change_snap(new.data, false)) then return null;
  else v_op := 'edit';
  end if;
  v_after := public.change_snap(new.data, false);
  if tg_op = 'UPDATE' then v_before := public.change_snap(old.data, old.data->>'ph' is distinct from new.data->>'ph'); end if;

  -- Edit beruntun orang yang sama pada baris yang sama dalam 2 menit jadi satu catatan. Perubahan yang menyambung atau
  -- memutus hubungan selalu berdiri sendiri, supaya bisa dibatalkan bersama penambahan orangnya.
  if v_op = 'edit' and v_undo is null and public.change_link(v_kind, old.data) = public.change_link(v_kind, new.data) then
    select * into l from public.changes x where x.tree_id = new.tree_id and x.kind = v_kind and x.ref = new.id order by x.id desc limit 1 for update;
    if found and l."by" = v_me and not l.undone and l.at > now() - interval '2 minutes' and l.after #> '{_,undo}' is null
      and (l.op = 'add' or (l.op = 'edit' and public.change_link(v_kind, l.before) = public.change_link(v_kind, l.after))) then
      if l.op = 'edit' then
        v_before := l.before;
        if v_before #>> '{_,ph}' is not distinct from v_after #>> '{_,ph}' then
          if v_before #>> '{_,ph}' is not null then v_before := v_before - 'ph'; end if; -- fotonya kembali seperti semula
        elsif not v_before ? 'ph' and v_before #>> '{_,ph}' is not null then v_before := v_before || jsonb_build_object('ph', old.data->'ph'); end if;
        if public.change_eq(v_before, v_after) then delete from public.changes x where x.id = l.id; return null; end if; -- tidak jadi berubah
      else v_before := null; end if;
      if l.after #> '{_,n}' is not null then v_after := v_after || jsonb_build_object('_', jsonb_build_object('n', l.after #> '{_,n}')); end if;
      update public.changes x set before = v_before, after = v_after where x.id = l.id;
      return null;
    end if;
  end if;

  v_meta := coalesce(v_after->'_', '{}'::jsonb);
  if v_undo is not null then v_meta := v_meta || jsonb_build_object('undo', v_undo); end if;
  if v_kind = 'union' then
    v_meta := v_meta || coalesce((select jsonb_build_object('n', jsonb_object_agg(p.id, jsonb_strip_nulls(jsonb_build_object('n', p.data->'n', 'k', p.data->'k')))) from public.people p
      where p.tree_id = new.tree_id and p.id in (new.data->>'a', new.data->>'b', v_before->>'a', v_before->>'b') having count(*) > 0), '{}'::jsonb);
  end if;
  if v_meta <> '{}'::jsonb then v_after := v_after || jsonb_build_object('_', v_meta); end if;

  insert into public.changes (tree_id, by, by_name, kind, ref, op, before, after)
    values (new.tree_id, v_me, (select m.name from public.members m where m.tree_id = new.tree_id and m.user_id = v_me), v_kind, new.id, v_op, v_before, v_after);
  -- Simpan 1000 catatan terakhir per pohon.
  delete from public.changes x where x.tree_id = new.tree_id and x.id <= (select y.id from public.changes y where y.tree_id = new.tree_id order by y.id desc offset 1000 limit 1);
  return null;
end $$;

drop trigger if exists log_people on public.people;
drop trigger if exists log_unions on public.unions;
create trigger log_people after insert or update on public.people for each row execute function public.log_change();
create trigger log_unions after insert or update on public.unions for each row execute function public.log_change();

/* ---------- Pembatalan ---------- */
-- Kesehatan pohon: jumlah kelompok yang terpisah, dan jumlah hubungan yang menunjuk ke data yang sudah dihapus.
create or replace function public.tree_health(p_tree uuid, out parts int, out loose int) language plpgsql set search_path = '' as $$
declare v_seen text[] := '{}'; v_start text; v_part text[];
begin
  parts := 0;
  select count(*) into loose from (
    select 1 from public.people p where p.tree_id = p_tree and not p.deleted and p.data->>'pu' is not null
      and not exists (select 1 from public.unions u where u.tree_id = p_tree and u.id = p.data->>'pu' and not u.deleted)
    union all
    select 1 from public.unions u cross join lateral (values (u.data->>'a'), (u.data->>'b')) s(x) where u.tree_id = p_tree and not u.deleted and s.x is not null
      and not exists (select 1 from public.people p where p.tree_id = p_tree and p.id = s.x and not p.deleted)
  ) q;
  loop
    select p.id into v_start from public.people p where p.tree_id = p_tree and not p.deleted and not p.id = any (v_seen) limit 1;
    exit when not found;
    with recursive live as materialized (select p.id, p.data->>'pu' pu from public.people p where p.tree_id = p_tree and not p.deleted),
      e(x, y) as materialized (
        select 'p' || l.id, 'u' || l.pu from live l where l.pu is not null
        union all select 'p' || l.id, 'u' || u.id from public.unions u join live l on l.id in (u.data->>'a', u.data->>'b') where u.tree_id = p_tree and not u.deleted),
      b(x, y) as materialized (select e.x, e.y from e union all select e.y, e.x from e),
      r(x) as (select 'p' || v_start union select b.y from r join b on b.x = r.x)
    select array_agg(substr(r.x, 2)) into v_part from r where r.x like 'p%';
    v_seen := v_seen || v_part; parts := parts + 1;
  end loop;
end $$;

-- Tulis satu baris sebagai pembatalan dari catatan p_undo.
create or replace function public.undo_put(p_kind text, p_tree uuid, p_ref text, p_data jsonb, p_deleted boolean, p_undo bigint) returns void language plpgsql set search_path = '' as $$
begin
  perform set_config('trah.undo', p_undo::text, true);
  if p_kind = 'person' then update public.people set data = p_data, deleted = p_deleted where tree_id = p_tree and id = p_ref;
  else update public.unions set data = p_data, deleted = p_deleted where tree_id = p_tree and id = p_ref; end if;
  perform set_config('trah.undo', '', true);
end $$;
-- Tandai batal. Kalau yang dibatalkan itu sendiri sebuah pembatalan, perubahan aslinya berlaku lagi.
create or replace function public.undo_mark(p_id bigint) returns void language plpgsql set search_path = '' as $$
declare c public.changes;
begin
  update public.changes x set undone = true where x.id = p_id returning x.* into c;
  update public.changes x set undone = false where x.id = (c.after #>> '{_,undo}')::bigint and x.tree_id = c.tree_id and x.kind = c.kind and x.ref = c.ref;
end $$;
-- Kembalikan orang tua seorang anak seperti di catatan k tanpa menyentuh data lainnya. c = catatan yang sedang dibatalkan.
create or replace function public.undo_parent(p public.people, k public.changes, c public.changes) returns void language plpgsql set search_path = '' as $$
declare v jsonb := p.data || jsonb_build_object('pu', k.before->'pu'); v_all boolean := public.change_eq(public.change_snap(v, false), k.before);
begin
  perform public.undo_put('person', p.tree_id, p.id, v, false, case when v_all then k.id else c.id end);
  if v_all then perform public.undo_mark(k.id); end if;
end $$;

create or replace function public.undo_change(p_id bigint) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid(); v_role text; c public.changes; k public.changes; kc public.changes; u public.unions; p public.people;
  v_now jsonb; v_del boolean; v_gone boolean; v_want jsonb; v_n text; v_who text; v_slot text; v_mine text; v_kids boolean; h0 record; h1 record;
begin
  if v_me is null then raise exception 'Masuk dulu untuk membatalkan perubahan.'; end if;
  select * into c from public.changes x where x.id = p_id;
  if found then v_role := public.role_in(c.tree_id); end if;
  if v_role is null then raise exception 'Perubahan ini tidak ditemukan. Mungkin catatannya sudah terlalu lama.'; end if;
  if v_role not in ('owner', 'edit') then raise exception 'Kamu hanya bisa melihat pohon ini, jadi tidak bisa membatalkan perubahan.'; end if;
  if v_role = 'edit' and c."by" is distinct from v_me then raise exception 'Kamu hanya bisa membatalkan perubahan yang kamu buat sendiri.'; end if;

  -- Kunci pohonnya: orang baru menunggu di baris trees (lewat foreign key), edit menunggu di barisnya masing-masing.
  perform 1 from public.trees x where x.id = c.tree_id for update;
  perform 1 from public.people x where x.tree_id = c.tree_id order by x.id for update;
  perform 1 from public.unions x where x.tree_id = c.tree_id order by x.id for update;
  select * into c from public.changes x where x.id = p_id for update;
  if not found then raise exception 'Perubahan ini tidak ditemukan. Mungkin catatannya sudah terlalu lama.'; end if;
  if c.undone then raise exception 'Perubahan ini sudah dibatalkan.'; end if;

  if c.kind = 'person' then select x.data, x.deleted into v_now, v_del from public.people x where x.tree_id = c.tree_id and x.id = c.ref; v_n := public.change_name(coalesce(v_now, c.after));
  else select x.data, x.deleted into v_now, v_del from public.unions x where x.tree_id = c.tree_id and x.id = c.ref; v_n := 'Data pernikahan ini'; end if;
  if v_now is null then raise exception 'Datanya sudah tidak ada.'; end if;

  -- Sudah diubah lagi? Jangan ditimpa diam-diam.
  select x.by_name into v_who from public.changes x where x.tree_id = c.tree_id and x.kind = c.kind and x.ref = c.ref and x.id > c.id and not x.undone and x.after #> '{_,undo}' is null order by x.id desc limit 1;
  if found or v_del is distinct from (c.op = 'delete') or not public.change_eq(public.change_snap(v_now, false), c.after) then
    raise exception '% sudah diubah lagi% setelah itu. Batalkan dulu perubahan yang lebih baru, atau ubah langsung datanya.', v_n, coalesce(' oleh ' || v_who, '');
  end if;

  v_gone := c.op in ('add', 'restore');
  v_want := case when c.op = 'add' then v_now else public.change_data(c.before, v_now) end;
  if v_gone and c.kind = 'person' then
    if v_role = 'edit' and (select x."by" from public.changes x where x.tree_id = c.tree_id and x.kind = 'person' and x.ref = c.ref and x.op = 'add' order by x.id limit 1) is distinct from v_me then
      raise exception '% ditambahkan orang lain, jadi hanya pemilik pohon yang bisa menghapusnya.', v_n;
    end if;
    select m.name into v_who from public.members m where m.tree_id = c.tree_id and m.person_id = c.ref limit 1;
    if found then raise exception '% tidak bisa dihapus karena dipakai % sebagai dirinya di pohon ini.', v_n, coalesce(v_who, 'salah satu anggota'); end if;
  end if;
  h0 := public.tree_health(c.tree_id);

  if v_gone and c.kind = 'person' then
    -- Membatalkan penambahan orang: hubungan yang dibuat bersamanya ikut dibatalkan, hubungan yang datang belakangan membuatnya ditolak.
    for u in select * from public.unions x where x.tree_id = c.tree_id and not x.deleted and public.change_has(x.data, c.ref) loop
      v_mine := case when u.data->>'a' = c.ref then 'a' else 'b' end; v_slot := case v_mine when 'a' then 'b' else 'a' end; -- tempatnya dan tempat pasangannya
      select * into k from public.changes x where x.tree_id = c.tree_id and x.kind = 'union' and x.ref = u.id and public.change_has(x.after, c.ref)
        and (x.op in ('add', 'restore') or not public.change_has(x.before, c.ref)) order by x.id desc limit 1;
      v_kids := false;
      for p in select * from public.people x where x.tree_id = c.tree_id and not x.deleted and x.data->>'pu' = u.id loop
        v_kids := true;
        select * into kc from public.changes x where x.tree_id = c.tree_id and x.kind = 'person' and x.ref = p.id and x.after->>'pu' = u.id
          and (x.op in ('add', 'restore') or x.before->>'pu' is distinct from u.id) order by x.id desc limit 1;
        if found and (kc.id > c.id or kc.at = c.at) and not (kc.op = 'edit' and public.change_near(kc, c)) then
          raise exception '% sudah punya anak di pohon (%), jadi penambahannya tidak bisa dibatalkan.', v_n, public.change_name(p.data);
        end if;
      end loop;
      if k.id is null or k.undone or not public.change_near(k, c) or k.after->>v_slot is distinct from u.data->>v_slot then
        raise exception '% sudah punya % di pohon, jadi penambahannya tidak bisa dibatalkan.', v_n, case when u.data->>v_slot is not null then 'pasangan' when v_kids then 'anak' else 'hubungan lain' end;
      end if;
      if not public.change_eq(public.change_snap(u.data, false), k.after) then raise exception 'Data pernikahan % sudah diubah lagi setelah itu. Batalkan dulu perubahan yang lebih baru.', v_n; end if;
      if k.op = 'edit' then
        perform public.undo_put('union', c.tree_id, u.id, public.change_data(k.before, u.data), false, k.id); perform public.undo_mark(k.id);
      elsif v_kids and u.data->>v_slot is not null then -- anaknya tetap punya orang tua yang satu lagi
        perform public.undo_put('union', c.tree_id, u.id, u.data || jsonb_build_object(v_mine, null), false, c.id);
      else
        for p in select * from public.people x where x.tree_id = c.tree_id and not x.deleted and x.data->>'pu' = u.id loop
          select * into kc from public.changes x where x.tree_id = c.tree_id and x.kind = 'person' and x.ref = p.id and x.op = 'edit' and x.after->>'pu' = u.id and x.before->>'pu' is distinct from u.id
            and public.change_near(x, c) order by x.id desc limit 1;
          if not found then raise exception '% sudah punya anak di pohon (%), jadi penambahannya tidak bisa dibatalkan.', v_n, public.change_name(p.data); end if;
          perform public.undo_parent(p, kc, c);
        end loop;
        perform public.undo_put('union', c.tree_id, u.id, u.data, true, k.id); perform public.undo_mark(k.id);
      end if;
    end loop;
    -- Keluarga yang dibuat khusus untuk menampung anak ini dan sekarang kosong ikut dibuang.
    select * into u from public.unions x where x.tree_id = c.tree_id and x.id = v_now->>'pu' and not x.deleted and (x.data->>'a' is null or x.data->>'b' is null)
      and not exists (select 1 from public.people y where y.tree_id = c.tree_id and not y.deleted and y.data->>'pu' = x.id and y.id <> c.ref);
    if found then
      select * into k from public.changes x where x.tree_id = c.tree_id and x.kind = 'union' and x.ref = u.id order by x.id desc limit 1;
      if k.op in ('add', 'restore') and not k.undone and public.change_near(k, c) then
        perform public.undo_put('union', c.tree_id, u.id, u.data, true, k.id); perform public.undo_mark(k.id);
      end if;
    end if;

  elsif c.op = 'delete' and c.kind = 'person' then
    -- Mengembalikan orang yang dihapus: hubungan yang ikut terputus saat itu disambung lagi.
    for k in select distinct on (x.ref) x.* from public.changes x where x.tree_id = c.tree_id and x.kind = 'union' and x.op in ('edit', 'delete') and not x.undone and public.change_near(x, c)
      and ((public.change_has(x.before, c.ref) and (x.op = 'delete' or not public.change_has(x.after, c.ref))) or (x.op = 'delete' and x.ref = c.before->>'pu')) order by x.ref, x.id desc loop
      select * into u from public.unions x where x.tree_id = c.tree_id and x.id = k.ref;
      if k.op = 'delete' and u.deleted then
        perform public.undo_put('union', c.tree_id, u.id, public.change_data(k.before, u.data), false, k.id); perform public.undo_mark(k.id);
        for kc in select distinct on (x.ref) x.* from public.changes x where x.tree_id = c.tree_id and x.kind = 'person' and x.op = 'edit' and not x.undone and public.change_near(x, c)
          and x.before->>'pu' = k.ref and x.after->>'pu' is null order by x.ref, x.id desc loop
          select * into p from public.people x where x.tree_id = c.tree_id and x.id = kc.ref and not x.deleted;
          continue when not found;
          if p.data->>'pu' is not null then raise exception '% sekarang punya orang tua lain di pohon, jadi % tidak bisa dikembalikan lewat sini.', public.change_name(p.data), v_n; end if;
          perform public.undo_parent(p, kc, c);
        end loop;
      elsif k.op = 'edit' and not u.deleted then
        v_mine := case when k.before->>'a' = c.ref then 'a' else 'b' end;
        if u.data->>v_mine is not null then raise exception 'Tempat % di keluarganya sudah diisi orang lain, jadi tidak bisa dikembalikan lewat sini.', v_n; end if;
        if public.change_eq(public.change_snap(u.data || jsonb_build_object(v_mine, c.ref), false), k.before) then
          perform public.undo_put('union', c.tree_id, u.id, public.change_data(k.before, u.data), false, k.id); perform public.undo_mark(k.id);
        else perform public.undo_put('union', c.tree_id, u.id, u.data || jsonb_build_object(v_mine, c.ref), false, c.id); end if;
      end if;
    end loop;
  end if;

  perform public.undo_put(c.kind, c.tree_id, c.ref, v_want, v_gone, c.id); perform public.undo_mark(c.id);

  -- Pemeriksaan terakhir: pembatalan tidak boleh membuat pohon lebih terputus daripada sebelumnya.
  h1 := public.tree_health(c.tree_id);
  if h1.parts > h0.parts or h1.loose > h0.loose then
    if c.kind = 'person' and c.op = 'delete' then raise exception 'Keluarga terdekat % sudah tidak ada di pohon. Kembalikan mereka dulu.', v_n;
    elsif c.kind = 'person' and v_gone then raise exception '% menghubungkan anggota lain di pohon, jadi penambahannya tidak bisa dibatalkan.', v_n;
    else raise exception 'Kalau ini dibatalkan, ada anggota keluarga yang terputus dari pohon. Batalkan penambahan atau penghapusan orangnya saja.'; end if;
  end if;
end $$;

/* ---------- Hanya undo_change yang boleh dipanggil klien ---------- */
revoke execute on function public.change_snap(jsonb, boolean), public.change_eq(jsonb, jsonb), public.change_data(jsonb, jsonb), public.change_link(text, jsonb), public.change_has(jsonb, text),
  public.change_near(public.changes, public.changes), public.change_name(jsonb), public.log_change(), public.tree_health(uuid), public.undo_put(text, uuid, text, jsonb, boolean, bigint),
  public.undo_mark(bigint), public.undo_parent(public.people, public.changes, public.changes), public.undo_change(bigint) from public, anon, authenticated;
grant execute on function public.undo_change(bigint) to authenticated;
