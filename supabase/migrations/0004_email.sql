-- Trah tahap 5 (boleh dilewati): email ke pemilik pohon setiap kali ada yang minta izin.
-- Emailnya dikirim lewat Resend. Kuncinya disimpan terenkripsi di Vault, tidak pernah ditulis di berkas ini.
-- Setelah berkas ini dijalankan, belum ada email yang keluar sampai kuncinya dipasang:
--   select public.mail_setup('KUNCI_RESEND');   memasang kunci lalu mengirim email percobaan
--   select public.mail_status();                hasil email terakhir, dalam kalimat biasa
--   select public.mail_off();                   berhenti mengirim email
-- Aman dijalankan ulang. Butuh 0001 dan 0002.

create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

-- Nomor kiriman saja, supaya mail_status tahu jawaban mana yang dicari. Isi emailnya tidak disimpan.
create table if not exists public.mail_log (id bigint not null, at timestamptz not null default now());
alter table public.mail_log enable row level security;
revoke all on public.mail_log from public, anon, authenticated;

-- Nama ditulis sendiri oleh yang meminta, jadi tidak boleh ikut terbaca sebagai HTML.
create or replace function public.mail_safe(t text) returns text
language sql immutable set search_path = '' as $$
  select replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
$$;

create or replace function public.mail_send(p_to text, p_subject text, p_lines text[], p_button text, p_url text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare k text; n bigint;
begin
  select s.decrypted_secret into k from vault.decrypted_secrets s where s.name = 'trah_resend';
  if k is null or coalesce(p_to, '') = '' then return null; end if;
  select net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'User-Agent', 'Trah', 'Authorization', 'Bearer ' || k),
    body := jsonb_build_object(
      'from', 'Trah <onboarding@resend.dev>', 'to', jsonb_build_array(p_to), 'subject', p_subject,
      'text', array_to_string(p_lines, E'\n\n') || E'\n\n' || p_button || E':\n' || p_url,
      'html', '<div style="max-width:480px;margin:0 auto;padding:24px 20px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a2a57">'
        || (select string_agg('<p style="margin:0 0 14px">' || public.mail_safe(l) || '</p>', '' order by i) from unnest(p_lines) with ordinality u(l, i))
        || '<p style="margin:24px 0 0"><a href="' || public.mail_safe(p_url) || '" style="display:inline-block;padding:13px 22px;border-radius:24px;background:#304b8e;color:#ffffff;font-weight:600;text-decoration:none">'
        || public.mail_safe(p_button) || '</a></p></div>'),
    timeout_milliseconds := 10000) into n;
  delete from public.mail_log l where l.at < now() - interval '30 days';
  insert into public.mail_log (id) values (n);
  return n;
end $$;

-- Dipicu oleh ask_access. Email yang gagal tidak boleh membatalkan permintaannya, jadi semua kesalahan cukup dicatat.
create or replace function public.mail_request() returns trigger
language plpgsql security definer set search_path = '' as $$
declare em text; tn text; pn text;
begin
  if new.status <> 'pending' then return null; end if;
  if tg_op = 'UPDATE' then if old.id = new.id then return null; end if; end if; -- minta lagi selalu mendapat id baru
  select u.email, t.name into em, tn from public.members m join auth.users u on u.id = m.user_id join public.trees t on t.id = m.tree_id
    where m.tree_id = new.tree_id and m.role = 'owner' limit 1;
  select btrim(p.data->>'n') into pn from public.people p where p.tree_id = new.tree_id and p.id = new.person_id;
  perform public.mail_send(em, format('%s minta izin ke %s', new.name, tn), array[
    format('%s minta izin untuk %s %s.', new.name, case new.role when 'edit' then 'menambah dan mengubah isi' else 'melihat' end, tn),
    case when pn is null then 'Dia bilang namanya belum ada di pohon.' else format('Di pohon, dia memilih dirinya sebagai %s.', pn) end,
    'Kalau kamu tidak mengenalnya, tolak saja. Sebelum kamu terima, dia cuma bisa melihat daftar nama.'
  ], 'Buka dan jawab', 'https://dihabibi.github.io/trah/?permintaan=' || new.tree_id);
  return null;
exception when others then
  raise warning 'Email permintaan izin tidak terkirim: %', sqlerrm; return null;
end $$;
drop trigger if exists email_permintaan on public.requests;
create trigger email_permintaan after insert or update on public.requests for each row execute function public.mail_request();

/* ---------- Dijalankan pemilik proyek dari SQL Editor ---------- */
-- p_email kosong: memakai email pemilik pohon pertama, atau akun pertama yang pernah masuk ke Trah.
create or replace function public.mail_setup(p_key text, p_email text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare k text := btrim(coalesce(p_key, ''), E' \t\r\n''"'); em text := nullif(btrim(coalesce(p_email, '')), ''); s uuid;
begin
  if k !~ '^re_[A-Za-z0-9_]{8,}$' then return 'Belum dipasang. Kunci Resend selalu diawali re_ dan tanpa spasi. Salin ulang dari halaman API Keys di Resend.'; end if;
  select v.id into s from vault.secrets v where v.name = 'trah_resend';
  if s is null then perform vault.create_secret(k, 'trah_resend', 'Kunci Resend untuk email permintaan izin Trah'); else perform vault.update_secret(s, k); end if;
  if em is null then select u.email into em from public.trees t join public.members m on m.tree_id = t.id and m.role = 'owner' join auth.users u on u.id = m.user_id order by t.created_at limit 1; end if;
  if em is null then select u.email into em from auth.users u order by u.created_at limit 1; end if;
  if em is null then return 'Kunci tersimpan. Email percobaan belum dikirim karena belum ada yang pernah masuk ke Trah.'; end if;
  perform public.mail_send(em, 'Email dari Trah sudah menyala', array['Ini email percobaan. Mulai sekarang, setiap ada saudara yang minta izin ke pohonmu, kabarnya masuk ke sini.'], 'Buka Trah', 'https://dihabibi.github.io/trah/');
  return format('Kunci tersimpan. Email percobaan sedang dikirim ke %s. Tunggu sekitar 10 detik, lalu jalankan: select public.mail_status();', em);
end $$;

create or replace function public.mail_status() returns text
language plpgsql security definer set search_path = '' as $$
declare l public.mail_log; c int; b text; e text; o boolean; w text;
begin
  if not exists (select 1 from vault.secrets v where v.name = 'trah_resend') then return 'Email belum menyala. Pasang kuncinya dulu dengan mail_setup.'; end if;
  select * into l from public.mail_log x order by x.at desc, x.id desc limit 1;
  if l.id is null then return 'Kunci sudah terpasang, tapi belum ada email yang dikirim.'; end if;
  w := 'Email terakhir, jam ' || to_char(l.at at time zone 'Asia/Jakarta', 'HH24.MI') || ' WIB: ';
  select r.status_code, coalesce(r.content, ''), r.error_msg, r.timed_out into c, b, e, o from net._http_response r where r.id = l.id order by r.created desc limit 1;
  if not found then return w || case when l.at > now() - interval '2 minutes' then 'masih dikirim. Tunggu beberapa detik, lalu jalankan lagi.' else 'hasilnya sudah tidak tersimpan. Supabase cuma menyimpannya 6 jam.' end; end if;
  return w || case
    when c between 200 and 299 then 'terkirim. Kalau tidak ada di kotak masuk, cek folder Spam.'
    when b ilike '%own email address%' then 'ditolak. Resend cuma mau mengirim ke email yang dipakai mendaftar di Resend. Emailnya harus sama dengan akun Google yang kamu pakai di Trah.'
    when c = 401 or b ilike '%api_key%' or b ilike '%api key%' then 'ditolak karena kuncinya salah atau sudah dihapus. Buat kunci baru di Resend, lalu jalankan mail_setup lagi.'
    when c = 429 then 'ditolak karena jatah email gratis hari ini sudah habis. Besok jalan lagi sendiri.'
    when c is null then 'Resend tidak bisa dihubungi. ' || coalesce(e, case when o then 'Waktunya habis.' else '' end)
    else 'ditolak Resend dengan kode ' || c || '. ' || left(b, 300) end;
end $$;

create or replace function public.mail_off() returns text
language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets v where v.name = 'trah_resend';
  return case when found then 'Email dimatikan dan kuncinya dihapus dari sini. Hapus juga kuncinya di Resend.' else 'Email memang belum menyala.' end;
end $$;

-- Hanya pemilik proyek lewat SQL Editor. Aplikasi tidak boleh memanggil satu pun.
revoke all on function public.mail_safe(text), public.mail_send(text, text, text[], text, text), public.mail_request(),
  public.mail_setup(text, text), public.mail_status(), public.mail_off() from public, anon, authenticated;
