// Pengaturan tampilan yang dibaca banyak komponen. Diisi App sebelum menggambar.
//   k: pengali durasi animasi (0 = mati), ts: ukuran teks, rot/vw/vh: putaran layar buatan
export const cfg = { k: 1, ts: 1, rot: 0, vw: 0, vh: 0 };
export const SPEED = { cepat: 0.65, normal: 1, santai: 1.5, mati: 0 };
export const wait = (ms, f) => setTimeout(f, ms * cfg.k);
// Titik di layar -> titik di dalam aplikasi, kalau aplikasinya sedang diputar.
export function toLocal(x, y) {
  const { rot, vw, vh } = cfg; if (!rot) return [x, y];
  return rot > 0 ? [y, vw - x] : [vh - y, x];
}
