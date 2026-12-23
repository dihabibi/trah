# Menyalakan fitur online Trah

Panduan ini untuk pemilik Trah. Tidak perlu paham database, cukup ikuti urutannya. Siapkan akun Google dan akun GitHub, lalu sediakan waktu sekitar 30 menit. Sampai semua selesai, Trah tetap jalan seperti biasa tanpa fitur online.

Nama menu di bawah dicek dari dokumentasi resmi pada 23 Desember 2026. Kalau ada yang bergeser, cari kata yang mirip.

## A. Buat proyek Supabase

1. Buka https://supabase.com/dashboard dan masuk. Paling mudah memakai akun GitHub.
2. Kalau diminta membuat organisasi, beri nama bebas dan pilih paket **Free**.
3. Buat proyek baru (**New project**):
   - Nama: `trah`
   - Password database: biarkan dibuatkan, lalu simpan di tempat aman. Ini tidak dipakai Trah, tapi berguna kalau suatu saat perlu pemulihan.
   - Region: **Southeast Asia (Singapore)**, yang paling dekat dari Indonesia.
   - Kalau ada pilihan "Automatically expose new tables", dibiarkan apa pun tidak masalah. Berkas SQL Trah mengatur izinnya sendiri.
4. Tunggu sampai proyeknya selesai disiapkan, biasanya beberapa menit.

## B. Jalankan tiga berkas SQL

Harus berurutan: 1, 2, lalu 3.

5. Buka https://github.com/dihabibi/trah, masuk ke folder `supabase/migrations`, lalu buka `0001_inti.sql`. Tekan tombol salin isi berkas di kanan atas.
6. Di Supabase, buka **SQL Editor** di menu kiri. Buat query baru, tempel isinya, lalu tekan **Run**.
7. Kalau muncul peringatan bahwa perintahnya bisa menghapus sesuatu, lanjutkan saja. Yang dihapus hanya aturan lama yang langsung dibuat ulang. Datanya tidak disentuh.
8. Pastikan hasilnya sukses tanpa tulisan merah. Kalau ada yang merah, berhenti dulu dan kirim tangkapan layarnya.
9. Ulangi untuk `0002_undangan.sql`, lalu `0003_catatan.sql`.

Kalau suatu saat `0001_inti.sql` dijalankan lagi, jalankan juga `0002` dan `0003` sesudahnya, karena berkas pertama mengatur ulang izin dari awal.

## C. Siapkan login Google

Bagian ini bolak-balik antara dua situs. Buka keduanya di tab berbeda.

**Di Supabase**

10. Buka **Authentication** di menu kiri, lalu **Sign In / Providers**, lalu **Google**. Salin **Callback URL**, bentuknya `https://xxxx.supabase.co/auth/v1/callback`. Biarkan tab ini terbuka.

**Di Google**

11. Buka https://console.cloud.google.com, buat proyek baru bernama `Trah`, lalu pastikan proyek itu yang sedang dipilih.
12. Cari **Google Auth Platform** di kotak pencarian atas, buka, lalu tekan **Get started**:
    - App name: `Trah`
    - User support email: email kamu
    - Audience: **External**
    - Contact information: email kamu
13. Buka menu **Clients**, lalu buat client baru (**Create client**):
    - Application type: **Web application**
    - Name: `Trah web`
    - Authorized JavaScript origins: `https://dihabibi.github.io`
    - Authorized redirect URIs: tempel Callback URL dari langkah 10
14. Simpan, lalu salin **Client ID** dan **Client secret** yang muncul. Simpan sekarang juga, karena rahasianya mungkin tidak ditampilkan lagi nanti.
15. Menu **Audience** tidak perlu diubah. Statusnya boleh tetap **Testing**, dan tombol **Publish app** yang mati tidak masalah. Google mengecualikan aplikasi yang hanya meminta nama, email, dan foto profil: siapa saja bisa masuk tanpa didaftarkan dulu. Trah hanya meminta tiga itu, jadi jangan menambah izin (scope) lain.

**Kembali ke Supabase**

16. Di halaman Google tadi, nyalakan Google, tempel **Client ID** dan **Client secret**, lalu tekan **Save**.
17. Disarankan: di halaman yang sama, matikan **Email**, supaya orang hanya bisa masuk lewat Google. Login anonim (anonymous sign-ins) juga biarkan mati.

## D. Isi alamat Trah

18. Masih di **Authentication**, buka **URL Configuration**:
    - Site URL: `https://dihabibi.github.io/trah/`
    - Redirect URLs: tambahkan `https://dihabibi.github.io/trah/`

    Garis miring di akhir harus ikut. Kalau salah, setelah login orang akan mendarat di halaman lain.

## E. Kirim dua nilai ini

19. Tekan **Connect** di bagian atas halaman proyek. Di sana ada **Project URL** dan **Publishable key**. Kuncinya juga ada di **Settings**, lalu **API Keys**.

| Kirim balik | Bentuknya |
|---|---|
| Project URL | `https://xxxx.supabase.co` |
| Publishable key | diawali `sb_publishable_` |

Kalau yang ada hanya kunci lama bernama **anon**, itu juga boleh. Kunci lama direncanakan tidak dipakai lagi mulai awal 2027, jadi lebih baik pakai yang publishable. Dua nilai ini memang akan terlihat di situs dan tidak berbahaya, karena datanya dijaga aturan izin dari berkas SQL tadi.

**Jangan kirim ke siapa pun, jangan ditaruh di chat, dan jangan ditaruh di GitHub:**

- Secret key (diawali `sb_secret_`) atau kunci lama **service_role**. Kunci ini melewati semua aturan izin.
- Password database.
- Client secret Google.

Kalau salah satunya terlanjur tersebar, buat yang baru di halaman yang sama dan hapus yang lama.

## Yang perlu diingat dari paket gratis

- **Proyek berhenti kalau seminggu hampir tidak dipakai.** Supabase mengirim email sebelum dan sesudahnya. Datanya tidak hilang. Untuk menyalakannya lagi, buka proyeknya di dashboard lalu tekan **Resume project**. Batas waktunya 1 tahun sejak berhenti. Selama proyek berhenti, Trah tetap bisa dipakai di perangkat masing-masing, dan perubahannya terkirim setelah proyeknya menyala.
- Database 500 MB dan pengiriman data 5 GB per bulan. Satu orang dengan foto sekitar 35 KB, jadi seribu orang berfoto kira-kira 35 MB.
- Paling banyak 2 proyek gratis yang aktif.
- Trah membatasi 3000 orang per pohon, 20 pohon per akun, dan 100 MB per akun, supaya satu orang tidak menghabiskan semua tempat.
- Paket gratis tidak menyertakan cadangan harian. Tetap pakai **Simpan cadangan** di menu Lainnya sesekali.

## Kalau ada yang tidak jalan

| Yang terlihat | Biasanya karena |
|---|---|
| "Login Google belum dinyalakan." | Langkah 16 belum disimpan |
| Google menulis `redirect_uri_mismatch` | Callback URL di langkah 13 tidak sama persis |
| Google menulis "Access blocked" untuk saudara tertentu | Buka **Audience**, tekan **Add users**, lalu masukkan emailnya |
| Setelah login mendarat di `localhost` atau halaman lain | Langkah 18 belum benar |
| "Belum bisa tersambung" padahal internet lancar | Proyek sedang berhenti, tekan **Resume project** |
| "Ada yang tidak beres." saat menekan Bagikan | Berkas SQL belum dijalankan semua |

Sumber: [login Google](https://supabase.com/docs/guides/auth/social-login/auth-google), [kunci API](https://supabase.com/docs/guides/getting-started/api-keys), [alamat kembali](https://supabase.com/docs/guides/auth/redirect-urls), [proyek berhenti](https://supabase.com/docs/guides/platform/free-project-pausing), [harga](https://supabase.com/pricing), [Google Auth Platform](https://support.google.com/cloud/answer/15544987), [status publikasi Google](https://support.google.com/cloud/answer/15549945).
