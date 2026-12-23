// Isi setelah proyek Supabase dibuat. Kunci publishable/anon memang boleh publik, datanya dijaga RLS.
export const SUPABASE_URL = '';
export const SUPABASE_KEY = '';
export const cloudReady = !!(SUPABASE_URL && SUPABASE_KEY);
