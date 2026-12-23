# Trah

Aplikasi silsilah dan riwayat keluarga: https://dihabibi.github.io/trah/

Dibuat dengan React Native (Expo) dan React Native Web. Tanpa login, data tersimpan di perangkat (`trah:v1` di AsyncStorage atau localStorage).

- `npm install` lalu `npm run web`: jalankan di browser
- `npm run android` / `npm run ios`: jalankan di HP
- `npm run deploy`: build versi web dan kirim ke branch `gh-pages`

## Isi kode

- `App.js`: tata letak, tab, lapisan detail dan form
- `src/data/kin.js`: data orang dan pernikahan, sebutan otomatis (Pakde, Bulik, Ipar, dan seterusnya), trah, riwayat, cadangan
- `src/tree/`: perhitungan posisi pohon dan animasinya
- `src/data/nick.js`, `gender.js`, `kata.js`: tebakan panggilan, tebakan jenis kelamin, dan sebutan keluarga
- `src/ui/kit.js`: tombol, kolom isian, pilihan
- `src/ui/motion.web.js` (web) dan `motion.js` (HP): semua gerakan, bentuknya harus sama
- `src/ui/frame.js`: arah layar, sensor kemiringan, layar lebar
- `src/screens/`: Mulai, Detail, Form, Riwayat, Lainnya
- `src/palettes.js`: pilihan warna, bawaannya Samudra

Halaman tidak memakai Expo Router, karena perpindahannya berupa lapisan yang membesar dari tempat yang diketuk. Data keluarga asli jangan ditaruh di repo ini, karena repo dan situsnya publik.
