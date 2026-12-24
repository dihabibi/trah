# Trah

Aplikasi silsilah dan riwayat keluarga: https://dihabibi.github.io/trah/

Dibuat dengan React Native (Expo) dan React Native Web. Tanpa login, data tersimpan di perangkat (`trah:v1` di AsyncStorage atau localStorage). Pohon bisa dibagikan ke saudara lewat Supabase; alamat proyeknya ada di `src/cloud/config.js`, cara menyiapkannya ada di [docs/supabase-setup.md](docs/supabase-setup.md), dan `public/cek.html` memeriksa apakah semuanya sudah siap.

- `npm install` lalu `npm run web`: jalankan di browser
- `npm run android` / `npm run ios`: jalankan di HP
- `npm run deploy`: build versi web dan kirim ke branch `gh-pages`

- `bash test/jalankan.sh` dan `bash test/online.sh`: tes data dan tes fitur online

## Isi kode

Penjelasan lengkapnya dalam bentuk video, 16 menit dengan daftar bab, ada di [branch `video`](https://github.com/dihabibi/trah/tree/video).

- `App.js`: tata letak, tab, lapisan detail dan form
- `src/data/kin.js`: data orang dan pernikahan, sebutan otomatis (Pakde, Bulik, Ipar, dan seterusnya), trah, riwayat, cadangan
- `src/tree/`: perhitungan posisi pohon dan animasinya. `gabung.js` menyusun semua trah dalam satu pohon
- `src/data/nick.js`, `gender.js`, `kata.js`: tebakan panggilan, tebakan jenis kelamin, dan sebutan keluarga
- `src/ui/kit.js`: tombol, kolom isian, pilihan
- `src/ui/Order.js`: daftar urutan kakak-adik yang bisa diseret
- `src/ui/motion.web.js` (web) dan `motion.js` (HP): semua gerakan, bentuknya harus sama
- `src/ui/frame.js`: arah layar, sensor kemiringan, layar lebar
- `src/screens/`: Mulai, Detail, Form, Riwayat, Lainnya, Akun, Bagikan, Undangan, Catatan perubahan, Kamu yang mana
- `src/store.js`: data yang sedang dibuka, satu tempat simpan per pohon
- `src/cloud/`: login, sinkron, undangan, catatan perubahan. `online.js` menghubungkannya ke `App.js`, kontraknya di [docs/cloud.md](docs/cloud.md)
- `supabase/migrations/`: tabel dan aturan izin, dijalankan berurutan. `0004_email.sql` boleh dilewati, isinya email ke pemilik pohon kalau ada yang minta izin
- `src/palettes.js`: pilihan warna, bawaannya Samudra

Halaman tidak memakai Expo Router, karena perpindahannya berupa lapisan yang membesar dari tempat yang diketuk. Data keluarga asli jangan ditaruh di repo ini, karena repo dan situsnya publik.
