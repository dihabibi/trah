// Alamat dan kunci proyek Supabase. Kalau diganti, ganti juga di public/cek.html. Kunci publishable/anon memang boleh publik, datanya dijaga RLS.
export const SUPABASE_URL = 'https://yonaipnuapjsmzfubijd.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_mph0RiOJPR4Oua3RT6RvhA_NaclHz_V';
export const cloudReady = !!(SUPABASE_URL && SUPABASE_KEY);
