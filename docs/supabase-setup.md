# Menyalakan fitur online Trah

Panduan ini untuk pemilik Trah. Tidak perlu paham database, cukup ikuti urutannya. Sediakan waktu sekitar 30 sampai 45 menit. Selama belum selesai, Trah tetap jalan seperti biasa.

**Sudah mengerjakan sebagian?** Buka [halaman pengecek](https://dihabibi.github.io/trah/cek.html). Di sana terlihat langkah mana yang sudah beres dan mana yang belum.

Nama menu dicek dari dokumentasi resmi pada 24 Desember 2026. Tampilan situs bisa berubah, jadi kalau ada yang tidak sama persis, cari kata yang mirip.

## Sebelum mulai

- **Akun Google** dan **akun GitHub**. Keduanya gratis.
- **Aplikasi Catatan** di HP atau laptop, untuk menyimpan nilai yang disalin.
- Lebih enak di laptop. Kalau di HP, buka tiap situs lewat titik tiga di Chrome, lalu pilih **Request Desktop Site**. Menunya jadi lengkap.

Siapkan catatan dengan lima baris ini. Isinya dilengkapi sambil jalan:

```
Password database  :            (langkah 3, simpan sendiri)
Callback URL       :            (langkah 10)
Client ID          :            (langkah 14)
Client secret      :            (langkah 14, rahasia)
Publishable key    :            (langkah 19)
```

---

## A. Buat proyek Supabase

Supabase adalah tempat data keluarga disimpan supaya bisa dibuka dari banyak HP.

**1. Masuk ke Supabase**

1. Buka https://supabase.com/dashboard.
2. Pilih **Continue with GitHub**, lalu setujui permintaan aksesnya.

**2. Buat organisasi**

Hanya muncul kalau kamu baru pertama kali masuk.

1. Name: bebas, misalnya `Keluarga`.
2. Type: **Personal**.
3. Plan: **Free**. Tidak perlu kartu kredit.
4. Tekan tombol untuk membuatnya.

**3. Buat proyek**

1. Tekan **New project**.
2. Isi kolomnya:

| Kolom | Isi |
|---|---|
| Project name | `trah` |
| Database password | Tekan tombol buat otomatis, lalu salin ke catatanmu |
| Region | **Southeast Asia (Singapore)** |
| Enable Data API | Biarkan menyala |
| Automatically expose new tables | Bebas, tidak berpengaruh |
| Enable automatic RLS | Bebas, tidak berpengaruh |

3. Tekan **Create new project**.

Password database tidak dipakai oleh Trah. Simpan saja untuk jaga-jaga, dan jangan dikirim ke siapa pun.

**4. Tunggu sampai siap**

Biasanya 1 sampai 3 menit. Proyek sudah siap kalau tulisan persiapannya hilang dan menu di kiri bisa dibuka.

---

## B. Jalankan tiga berkas SQL

Tiga berkas ini membuat tabel dan aturan izinnya. **Harus berurutan: 1, 2, lalu 3.**

**5. Salin isi berkas pertama**

1. Buka [0001_inti.sql](https://github.com/dihabibi/trah/blob/main/supabase/migrations/0001_inti.sql).
2. Di kanan atas isi berkas ada ikon dua kotak bertumpuk (**Copy raw file**). Ketuk sekali. Seluruh isinya langsung tersalin.

Kalau ikonnya tidak kelihatan di HP, buka [versi polosnya](https://raw.githubusercontent.com/dihabibi/trah/main/supabase/migrations/0001_inti.sql), tekan lama pada tulisannya, pilih **Select All**, lalu **Copy**.

**6. Tempel dan jalankan**

1. Buka [SQL Editor](https://supabase.com/dashboard/project/_/sql/new). Kalau diminta memilih proyek, pilih `trah`.
2. Pastikan kotaknya kosong. Kalau ada tulisan, hapus dulu semuanya.
3. Ketuk kotaknya, lalu tempel.
4. Pastikan baris paling bawah ikut tertempel. Berkas pertama panjangnya sekitar 245 baris.
5. Tekan **Run**, biasanya di kanan bawah.

**7. Kalau muncul peringatan**

Supabase bisa menampilkan kotak peringatan karena ada perintah yang menghapus sesuatu (*destructive*). Itu wajar, lanjutkan saja. Yang dihapus hanya aturan lama yang langsung dibuat ulang, bukan data.

**8. Lihat hasilnya**

| Yang muncul | Artinya |
|---|---|
| `Success. No rows returned` | Berhasil. Memang tidak ada baris yang ditampilkan |
| Tulisan merah `ERROR` | Belum berhasil. Berhenti dulu, foto pesannya, lalu kirim ke Claude |

**9. Ulangi untuk dua berkas lagi**

Untuk tiap berkas, ulangi langkah 5 sampai 8. Kosongkan dulu kotaknya sebelum menempel.

1. [0002_undangan.sql](https://github.com/dihabibi/trah/blob/main/supabase/migrations/0002_undangan.sql) ([versi polos](https://raw.githubusercontent.com/dihabibi/trah/main/supabase/migrations/0002_undangan.sql)), sekitar 190 baris.
2. [0003_catatan.sql](https://github.com/dihabibi/trah/blob/main/supabase/migrations/0003_catatan.sql) ([versi polos](https://raw.githubusercontent.com/dihabibi/trah/main/supabase/migrations/0003_catatan.sql)), sekitar 290 baris.

**Pastikan ketiganya masuk.** Kosongkan kotak SQL Editor, tempel ini, lalu tekan **Run**:

```sql
select
  case when to_regclass('public.trees') is null then 'BELUM' else 'sudah' end as berkas_1,
  case when to_regprocedure('public.set_me(uuid,text)') is null then 'BELUM' else 'sudah' end as berkas_2,
  case when to_regprocedure('public.undo_change(bigint)') is null then 'BELUM' else 'sudah' end as berkas_3;
```

Hasilnya harus `sudah` di ketiga kolom.

Menjalankan berkas yang sama dua kali tidak merusak apa-apa. Tapi kalau `0001_inti.sql` dijalankan lagi, jalankan juga `0002` dan `0003` sesudahnya, karena berkas pertama mengatur ulang izin dari awal.

---

## C. Siapkan login Google

Bagian ini bolak-balik antara Supabase dan Google. Buka keduanya di tab berbeda.

### Di Supabase

**10. Salin Callback URL**

1. Buka [halaman login Google di Supabase](https://supabase.com/dashboard/project/_/auth/providers?provider=Google). Jalur menunya: **Authentication**, **Sign In / Providers**, lalu **Google**.
2. Gulir ke bawah sampai **Callback URL (for OAuth)**. Bentuknya `https://xxxx.supabase.co/auth/v1/callback`.
3. Salin ke catatanmu.
4. Kotak **Client IDs** dan **Client Secret** jangan diisi dulu. Isinya baru didapat di langkah 14. Biarkan tab ini terbuka.

### Di Google

**11. Buat proyek**

1. Buka https://console.cloud.google.com, lalu masuk dengan akun Google-mu. Kalau baru pertama kali, setujui persyaratannya. Tidak perlu mengisi kartu kredit, dan tawaran uji coba gratis bisa diabaikan.
2. Buka [halaman buat proyek](https://console.cloud.google.com/projectcreate).
3. Project name: `Trah`. Kolom lain dibiarkan.
4. Tekan **Create**, lalu tunggu beberapa detik.
5. Lihat nama proyek di bagian atas layar. Harus tertulis **Trah**. Kalau bukan, ketuk namanya dan pilih **Trah**.

**12. Isi data aplikasi**

1. Buka [Google Auth Platform](https://console.cloud.google.com/auth/overview), lalu tekan **Get started**.
2. Isi satu per satu, tekan **Next** di tiap bagian:

| Bagian | Isi |
|---|---|
| App name | `Trah` |
| User support email | Emailmu, pilih dari daftar |
| Audience | **External** |
| Contact information | Emailmu |

3. Centang persetujuan kebijakannya, lalu tekan **Create**.

**13. Buat client**

1. Buka [halaman buat client](https://console.cloud.google.com/auth/clients/create).
2. Application type: **Web application**.
3. Name: `Trah web`.
4. Di bagian **Authorized JavaScript origins**, tekan **Add URI**, lalu isi:

```
https://dihabibi.github.io
```

   Tanpa garis miring di akhir, dan tanpa `/trah`.

5. Di bagian **Authorized redirect URIs**, tekan **Add URI**, lalu tempel Callback URL dari langkah 10. Harus sama persis, tanpa spasi.
6. Tekan **Create**.

**14. Salin dua nilai**

Setelah client dibuat, muncul kotak berisi dua nilai. Salin dua-duanya ke catatan **sebelum menutup kotaknya**:

- **Client ID**, akhirannya `.apps.googleusercontent.com`
- **Client secret**, biasanya diawali `GOCSPX-`

Client secret hanya ditampilkan lengkap sekali ini. Kalau terlanjur ditutup, buka client `Trah web` di [halaman Clients](https://console.cloud.google.com/auth/clients), tekan **Add secret**, lalu salin yang baru.

**15. Lewati halaman Audience**

Statusnya boleh tetap **Testing**, dan tombol **Publish app** yang mati tidak masalah. Google mengecualikan aplikasi yang hanya meminta nama, email, dan foto profil: siapa saja bisa masuk tanpa didaftarkan dulu. Trah hanya meminta tiga itu, jadi jangan menambah izin (scope) lain.

### Kembali ke Supabase

**16. Tempel dua nilai tadi**

1. Kembali ke [halaman login Google di Supabase](https://supabase.com/dashboard/project/_/auth/providers?provider=Google).
2. Isi:

| Kolom | Isi |
|---|---|
| Enable Sign in with Google | Nyalakan |
| Client IDs | Client ID dari langkah 14 |
| Client Secret (for OAuth) | Client secret dari langkah 14 |
| Skip nonce checks | Biarkan mati |
| Allow users without an email | Biarkan mati |

3. Tekan **Save**. Di daftar, **Google** sekarang harus tertulis **Enabled**.

**17. Matikan login lain**

Ini saran, bukan keharusan. Masih di halaman **Sign In / Providers**:

1. Ketuk **Email**, matikan, lalu **Save**. Setelah itu orang hanya bisa masuk lewat Google.
2. **Allow new users to sign up** harus tetap **menyala**. Kalau mati, saudaramu ditolak.
3. **Allow anonymous sign-ins** biarkan mati.

---

## D. Isi alamat Trah

**18. Atur alamat kembali**

Ini menentukan ke mana orang dibawa setelah masuk lewat Google.

1. Buka [URL Configuration](https://supabase.com/dashboard/project/_/auth/url-configuration). Jalur menunya: **Authentication**, lalu **URL Configuration**.
2. Di kolom **Site URL**, hapus isi lamanya (biasanya `http://localhost:3000`), lalu isi:

```
https://dihabibi.github.io/trah/
```

3. Simpan.
4. Di bagian **Redirect URLs**, tekan **Add URL**, isi alamat yang sama, lalu simpan.
5. Cek sekali lagi: garis miring di akhir harus ada di dua-duanya.

---

## E. Ambil dua nilai untuk Trah

**19. Salin alamat dan kunci proyek**

1. Buka [halaman API Keys](https://supabase.com/dashboard/project/_/settings/api-keys/). Jalur menunya: **Settings** (ikon gerigi), lalu **API Keys**.
2. Cari **Publishable key**, lalu ketuk ikon salin di sebelahnya. Kalau belum ada, buat dulu lewat tombol di halaman itu.
3. Project URL sama dengan Callback URL dari langkah 10, tapi `/auth/v1/callback` di belakangnya dibuang.
4. Kirim dua nilai ini ke Claude sebagai teks:

```
Project URL: https://xxxx.supabase.co
Publishable key: sb_publishable_...
```

Dua nilai ini memang akan terlihat di situs dan tidak berbahaya, karena datanya dijaga aturan izin dari berkas SQL tadi.

**Jangan kirim ke siapa pun, jangan ditaruh di chat, dan jangan ditaruh di GitHub:**

- Secret key (diawali `sb_secret_`) atau kunci lama **service_role**. Kunci ini melewati semua aturan izin.
- Password database.
- Client secret Google.

Kalau salah satunya terlanjur tersebar, buat yang baru di halaman yang sama dan hapus yang lama.

---

## F. Pastikan semuanya jalan

**20. Buka halaman pengecek**

Buka https://dihabibi.github.io/trah/cek.html. Semua harus bercentang hijau. Yang merah menyebutkan langkah mana yang perlu diulang.

**21. Coba bagikan**

1. Simpan cadangan dulu: **Lainnya**, lalu **Simpan cadangan**.
2. Di **Lainnya**, tekan **Bagikan ke keluarga**, lalu **Masuk dengan Google**. Google akan menampilkan alamat `supabase.co`, itu wajar.
3. Setelah kembali ke Trah, tekan **Bagikan**. Pohonmu disalin ke tempat online, lalu muncul link undangan.

**22. Coba dengan satu saudara**

1. Tekan **Kirim lewat WhatsApp**, lalu pilih satu saudara.
2. Dia membuka link, masuk dengan Google, memilih namanya, lalu minta izin.
3. Buka Trah di HP-mu. Permintaannya muncul di **Lainnya**. Tekan **Terima**.
4. Minta dia menambah satu orang. Orang itu harus muncul juga di pohonmu.

Kalau empat hal ini jalan, link-nya aman dibagikan ke yang lain.

---

## G. Email kalau ada yang minta izin (boleh dilewati)

Tanpa bagian ini, permintaan baru cuma terlihat waktu kamu membuka Trah. Dengan bagian ini, kabarnya juga masuk ke emailmu, dan tombol di emailnya langsung membuka halaman untuk menjawab.

Pengirim emailnya layanan gratis bernama Resend. Jatahnya 100 email per hari. Waktu yang dibutuhkan sekitar 10 menit.

**23. Buat akun Resend**

1. Buka https://resend.com/signup.
2. Daftar dengan **email yang sama dengan akun Google yang kamu pakai di Trah**. Ini penting: tanpa domain sendiri, Resend cuma mau mengirim ke email pemilik akunnya.
3. Buka email konfirmasi dari Resend, lalu ikuti link-nya.
4. Kalau diminta menambah domain, lewati saja.

**24. Buat kunci**

1. Buka [halaman API Keys di Resend](https://resend.com/api-keys), lalu tekan **Create API Key**.
2. Name: `Trah`.
3. Permission: **Sending access**. Dengan begitu kuncinya cuma bisa mengirim email.
4. Domain dibiarkan, lalu tekan **Add**.
5. Salin kuncinya, diawali `re_`. Kunci ini **hanya ditampilkan sekali**. Kalau terlewat, hapus dan buat yang baru.

Kunci ini rahasia. Jangan dikirim ke siapa pun, termasuk ke Claude, dan jangan ikut terfoto.

**25. Jalankan berkas keempat**

Caranya sama dengan langkah 5 sampai 8, dengan berkas [0004_email.sql](https://github.com/dihabibi/trah/blob/main/supabase/migrations/0004_email.sql) ([versi polos](https://raw.githubusercontent.com/dihabibi/trah/main/supabase/migrations/0004_email.sql)), sekitar 110 baris. Hasilnya harus `Success. No rows returned`.

**26. Pasang kuncinya**

Kosongkan kotak SQL Editor, tempel ini, ganti `KUNCI_RESEND` dengan kunci dari langkah 24, lalu tekan **Run**. Tanda kutipnya jangan ikut terhapus.

```sql
select public.mail_setup('KUNCI_RESEND');
```

Jawabannya harus diawali `Kunci tersimpan`, dan menyebut alamat emailmu.

**27. Cek hasilnya**

Tunggu sekitar 10 detik. Kosongkan kotaknya, tempel ini, lalu tekan **Run**:

```sql
select public.mail_status();
```

| Jawabannya berisi | Yang dilakukan |
|---|---|
| `terkirim` | Buka emailmu. Kalau adanya di Spam, tandai **Bukan spam** supaya berikutnya masuk kotak masuk |
| `masih dikirim` | Tunggu sebentar, lalu jalankan lagi |
| `harus sama dengan akun Google` | Email akun Resend berbeda dengan email di Trah. Ulangi langkah 23 dengan email yang benar |
| `kuncinya salah` | Buat kunci baru di langkah 24, lalu ulangi langkah 26 |

Terakhir, di daftar kueri SQL Editor, hapus kueri dari langkah 26, karena kuncinya tertulis di situ. Yang dipakai Trah tersimpan terenkripsi di tempat lain.

Untuk berhenti mengirim email: `select public.mail_off();`

---

## Yang perlu diingat dari paket gratis

- **Proyek berhenti kalau seminggu hampir tidak dipakai.** Supabase mengirim email sebelum dan sesudahnya. Datanya tidak hilang. Untuk menyalakannya lagi, buka proyeknya di dashboard lalu tekan **Resume project**. Batas waktunya 1 tahun sejak berhenti. Selama proyek berhenti, Trah tetap bisa dipakai di perangkat masing-masing, dan perubahannya terkirim setelah proyeknya menyala.
- Database 500 MB dan pengiriman data 5 GB per bulan. Satu orang dengan foto sekitar 35 KB, jadi seribu orang berfoto kira-kira 35 MB.
- Paling banyak 2 proyek gratis yang aktif.
- Trah membatasi 3000 orang per pohon, 20 pohon per akun, dan 100 MB per akun, supaya satu orang tidak menghabiskan semua tempat.
- Paket gratis tidak menyertakan cadangan harian. Tetap pakai **Simpan cadangan** di menu Lainnya sesekali.

## Kalau ada yang tidak jalan

| Yang terlihat | Biasanya karena |
|---|---|
| Ada yang tidak jalan tapi tidak tahu sebabnya | Buka [halaman pengecek](https://dihabibi.github.io/trah/cek.html), langkah yang kurang ditulis merah |
| "Login Google belum dinyalakan." | Langkah 16 belum disimpan |
| Google menulis `redirect_uri_mismatch` | Callback URL di langkah 13 tidak sama persis. Kalau baru dibetulkan, tunggu dulu: perubahan di Google bisa butuh 5 menit sampai beberapa jam |
| Google menulis `invalid_client`, atau login gagal setelah memilih akun | Client ID atau Client secret di langkah 16 salah salin. Tempel ulang dua-duanya |
| SQL Editor menulis `relation ... does not exist` | Berkasnya tidak berurutan. Mulai lagi dari `0001_inti.sql` |
| SQL Editor menulis `syntax error` | Isinya tidak tersalin utuh. Kosongkan kotaknya, salin ulang dari awal |
| Google menulis "Access blocked" untuk saudara tertentu | Buka **Audience**, tekan **Add users**, lalu masukkan emailnya |
| Setelah login mendarat di `localhost` atau halaman lain | Langkah 18 belum benar |
| "Belum bisa tersambung" padahal internet lancar | Proyek sedang berhenti, tekan **Resume project** |
| "Ada yang tidak beres." saat menekan Bagikan | Berkas SQL belum dijalankan semua |
| Email permintaan izin tidak datang | Jalankan langkah 27, jawabannya menyebut sebabnya |

Sumber: [login Google](https://supabase.com/docs/guides/auth/social-login/auth-google), [kunci API](https://supabase.com/docs/guides/getting-started/api-keys), [alamat kembali](https://supabase.com/docs/guides/auth/redirect-urls), [proyek berhenti](https://supabase.com/docs/guides/platform/free-project-pausing), [harga](https://supabase.com/pricing), [Google Auth Platform](https://support.google.com/cloud/answer/15544987), [status publikasi Google](https://support.google.com/cloud/answer/15549945), [client Google](https://support.google.com/cloud/answer/15549257), [batas alamat Resend](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain), [kunci Resend](https://resend.com/docs/create-an-api-key).
