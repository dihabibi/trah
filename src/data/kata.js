// Sebutan keluarga. Bawaannya bahasa Indonesia baku; bisa dipilih atau diatur sendiri (st.set.sebut, st.set.kata).
export const KATA = [ // kunci, keterangan di pengaturan, kata baku
  ['ayah', 'Ayah', 'Ayah'], ['ibu', 'Ibu', 'Ibu'],
  ['kakek', 'Kakek', 'Kakek'], ['nenek', 'Nenek', 'Nenek'],
  ['pamanTua', 'Paman yang tua', 'Paman'], ['bibiTua', 'Bibi yang tua', 'Bibi'],
  ['pamanMuda', 'Paman yang muda', 'Paman'], ['bibiMuda', 'Bibi yang muda', 'Bibi'],
  ['kakakL', 'Kakak laki-laki', 'Kakak'], ['kakakP', 'Kakak perempuan', 'Kakak'],
  ['adik', 'Adik', 'Adik'], ['sepupu', 'Sepupu', 'Sepupu'],
  ['suami', 'Suami', 'Suami'], ['istri', 'Istri', 'Istri'],
  ['anak', 'Anak', 'Anak'], ['keponakan', 'Keponakan', 'Keponakan'],
  ['cucu', 'Cucu', 'Cucu'], ['cicit', 'Cicit', 'Cicit'],
  ['buyut', 'Buyut', 'Buyut'], ['ipar', 'Ipar', 'Ipar'],
  ['mertuaL', 'Ayah mertua', 'Ayah mertua'], ['mertuaP', 'Ibu mertua', 'Ibu mertua'],
  ['menantu', 'Menantu', 'Menantu'], ['besan', 'Besan', 'Besan'],
];
const BAKU = Object.fromEntries(KATA.map(([k, , v]) => [k, v]));
export const PRESET = {
  id: BAKU,
  jawa: { ...BAKU, ayah: 'Bapak', kakek: 'Mbah Kakung', nenek: 'Mbah Putri', pamanTua: 'Pakde', bibiTua: 'Bude', pamanMuda: 'Paklik', bibiMuda: 'Bulik', kakakL: 'Mas', kakakP: 'Mbak', mertuaL: 'Bapak mertua' },
  sunda: { ...BAKU, ayah: 'Bapa', kakek: 'Aki', nenek: 'Nini', pamanTua: 'Uwa', bibiTua: 'Uwa', pamanMuda: 'Emang', bibiMuda: 'Bibi', kakakL: 'Aa', kakakP: 'Teteh', cucu: 'Incu', keponakan: 'Alo', mertuaL: 'Bapa mertua' },
};
export const kataOf = set => (set.sebut === 'sendiri' ? { ...BAKU, ...Object.fromEntries(Object.entries(set.kata || {}).filter(([, v]) => v && v.trim())) } : PRESET[set.sebut] || BAKU);
export const pilih = (g, l, p, x) => (g === 'L' ? l : g === 'P' ? p : l === p ? l : x);
