// Pintu ke Supabase: login Google, pohon, ambil dan kirim baris, kabar langsung.
// Izinnya dijaga database (supabase/migrations), bukan di sini.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { cloudReady, SUPABASE_KEY, SUPABASE_URL } from './config';
import { stamp, toRows } from './sync';

const web = Platform.OS === 'web' && typeof window !== 'undefined';
const ASAL = 'trah:asal', AKUN = 'trah:akun';

/* ---------- Pesan kesalahan ---------- */
// kind: 'offline' | 'login' | 'izin' | 'data' | 'lain'. Dipakai sync.js untuk memutuskan coba lagi atau berhenti.
function kindOf(err, status) {
  const m = String((err && err.message) || err || ''), c = String((err && err.code) || ''), s = status || (err && err.status) || 0;
  if (/failed to fetch|network request failed|fetch failed|networkerror|load failed|network connection was lost|abort/i.test(m) || (err && err.name === 'AuthRetryableFetchError' && !s)) return 'offline';
  if (s === 401 || /^PGRST30/.test(c) || c === '28000' || /session.*(missing|expired|not found)|refresh token|jwt/i.test(m)) return 'login';
  if (c === '42501' || s === 403) return 'izin';
  if (c === 'P0001' || /^2[23]/.test(c) || /^54/.test(c) || s === 413) return 'data';
  return 'lain';
}
const OURS = /permission denied|row-level security|violates|invalid input|null value/i; // kalimat bawaan Postgres, bukan dari fungsi kita
export function say(err, status) { // satu-satunya tempat menerjemahkan kesalahan
  const m = String((err && err.message) || err || ''), c = String((err && err.code) || ''), k = kindOf(err, status);
  if (/signup/i.test(m + ' ' + ((err && err.details && err.details.code) || ''))) return 'Pendaftaran akun baru sedang ditutup.';
  if (/access_denied/i.test(m + ' ' + ((err && err.details && err.details.error) || ''))) return 'Login dibatalkan.';
  if (/code verifier|pkce|auth code|flow state/i.test(m)) return 'Login tidak selesai. Coba masuk lagi dari browser yang sama.';
  if (/provider is not enabled|unsupported provider/i.test(m)) return 'Login Google belum dinyalakan.';
  if (k === 'offline') return 'Belum bisa tersambung. Periksa internetmu, lalu coba lagi.';
  if ((c === 'P0001' || c === '42501' || c === '28000') && m && !OURS.test(m)) return m; // pesan dari fungsi database kita sudah berbahasa Indonesia
  if (k === 'login') return 'Kamu perlu masuk lagi.';
  if (k === 'izin') return 'Kamu tidak punya izin mengubah pohon ini.';
  if (/_ukuran/.test(m) || c.startsWith('54') || status === 413) return 'Datanya terlalu besar. Kecilkan fotonya atau ringkas ceritanya.';
  if (k === 'data') return 'Ada data yang tidak bisa disimpan online.';
  if (c === '57014') return 'Terlalu lama menunggu. Coba lagi.';
  if ((status || (err && err.status) || 0) >= 500) return 'Tempat penyimpanan online sedang tidak bisa dibuka. Coba lagi nanti.';
  return 'Ada yang tidak beres. Coba lagi sebentar lagi.';
}
export const fail = (err, status) => Object.assign(new Error(say(err, status)), { kind: kindOf(err, status) });
const ok = async q => { let r; try { r = await q; } catch (e) { throw fail(e); } if (r.error) throw fail(r.error, r.status); return r.data; };

/* ---------- Pulang dari Google ---------- */
// Alamat kembali selalu bersih (https://dihabibi.github.io/trah/) supaya persis sama dengan yang didaftarkan di
// Supabase. Isi alamat sebelumnya, misalnya ?undangan=KODE, dititipkan di localStorage lalu dipasang lagi sebelum
// aplikasi sempat membacanya. Tempatnya sama dengan titipan kunci login, jadi kalau login berhasil, ini juga ada.
const BUANG = ['code', 'error', 'error_code', 'error_description', 'state', 'sb_flow_id'];
const strip = u => { BUANG.forEach(k => u.searchParams.delete(k)); if (/(^#|&)(error|access_token|sb)\b/.test(u.hash)) u.hash = ''; return u; };
const show = u => window.history.replaceState(window.history.state, '', u.toString());
function comeBack() {
  const u = new URL(window.location.href); if (!u.searchParams.has('code') && !u.searchParams.has('error')) return;
  try {
    const s = JSON.parse(window.localStorage.getItem(ASAL)); window.localStorage.removeItem(ASAL);
    if (s && Date.now() - s.at < 36e5) { for (const [k, v] of new URLSearchParams(s.q)) if (!u.searchParams.has(k)) u.searchParams.set(k, v); show(u); }
  } catch {}
}

// Panggil sekali saat aplikasi dimuat, sebelum membaca ?undangan= dari alamat. null kalau config.js masih kosong.
export function makeClient(url = SUPABASE_URL, key = SUPABASE_KEY, more) {
  if (!cloudReady && !(url && key)) return null;
  if (web) comeBack();
  return createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: web, persistSession: true, autoRefreshToken: true, ...(web ? {} : { storage: AsyncStorage }) }, db: { retry: false, timeout: 6e4 }, ...more }); // coba lagi diatur sync.js, jadi status offline langsung terlihat
}

/* ---------- API ---------- */
const COLS = 'id,data,deleted,updated_at,updated_by', PAGE = 100;
const chop = (rows, n = 50, max = 1.5e6) => { // potong per 50 baris atau sekitar 1,5 MB
  const out = []; let l = [], z = 0;
  for (const r of rows) { const k = JSON.stringify(r).length; if (l.length && (l.length >= n || z + k > max)) { out.push(l); l = []; z = 0; } l.push(r); z += k; }
  if (l.length) out.push(l); return out;
};
const who = u => { const m = (u && u.user_metadata) || {}; return u ? { id: u.id, name: m.full_name || m.name || (u.email || '').split('@')[0] || 'Tanpa nama', email: u.email || '', photo: m.avatar_url || m.picture || null } : null; };
let seq = 0;

export function coreApi(client) {
  let told = false;
  const keep = u => { (u ? AsyncStorage.setItem(AKUN, JSON.stringify(u)) : AsyncStorage.removeItem(AKUN)).catch(() => {}); return u; };
  const saved = async () => { try { return JSON.parse(await AsyncStorage.getItem(AKUN)); } catch { return null; } };
  const ask = async () => {
    const { error: bad } = await client.auth.initialize(), { data, error } = await client.auth.getSession();
    if (bad && web) show(strip(new URL(window.location.href)));
    if (data && data.session) return keep(who(data.session.user));
    if (error && kindOf(error) === 'offline') return saved(); // masih login, hanya sedang tanpa internet
    if (bad && !told) { told = true; throw fail(bad); }
    return keep(null);
  };
  const api = {
    // Kalau baru saja gagal login di Google, panggilan pertama melempar pesannya sekali.
    // Tanpa internet supabase-js bisa mencoba sampai 30 detik, jadi setelah 3 detik dipakai akun terakhir di perangkat ini.
    session: () => new Promise((yes, no) => { ask().then(yes, no); setTimeout(() => saved().then(u => u && yes(u)), 3000); }),
    onSession(cb) {
      let last;
      const { data } = client.auth.onAuthStateChange((ev, s) => {
        if (!s && ev !== 'SIGNED_OUT') return; // kosong di awal bisa berarti tanpa internet, itu urusan session()
        const u = keep(who(s && s.user)), k = JSON.stringify(u); if (k === last) return; last = k;
        setTimeout(() => cb(u), 0); // di luar kunci milik supabase-js, supaya cb boleh memanggil api lagi
      });
      return () => data.subscription.unsubscribe();
    },
    // back (opsional): alamat yang dituju setelah login, bawaannya halaman ini. Yang dibawa hanya bagian ?...
    async signIn({ back } = {}) {
      if (!web) throw new Error('Login di aplikasi HP belum tersedia.');
      const here = new URL(window.location.href); let u = here; try { u = new URL(back || here.href, here); } catch {}
      try { window.localStorage.setItem(ASAL, JSON.stringify({ q: strip(u).search, at: Date.now() })); } catch {}
      await ok(client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: here.origin + here.pathname.replace(/index\.html$/, ''), queryParams: { prompt: 'select_account' } } }));
    },
    async signOut() { keep(null); try { await client.auth.signOut({ scope: 'local' }); } catch {} }, // di perangkat ini saja, walau tanpa internet

    async createTree({ name, st, myName }) {
      const all = toRows(st), rest = { people: [], unions: [] }, now = { people: [], unions: [] };
      all.people.sort((a, b) => (b.id === st.me) - (a.id === st.me)); let z = 0; // "kamu" selalu ikut rombongan pertama
      for (const tb of ['people', 'unions']) for (const r of all[tb]) { z += JSON.stringify(r).length; (z < 3e6 || !now.people.length ? now : rest)[tb].push({ id: r.id, data: r.data }); }
      const id = await ok(client.rpc('create_tree', { p_name: name, p_person: st.me, p_my_name: myName || null, p_people: now.people, p_unions: now.unions }));
      if (rest.people.length || rest.unions.length) try { await api.push(id, rest); } catch {} // pohonnya sudah jadi, sisanya dikirim sinkron
      return id;
    },
    async myTrees() {
      const { data, error } = await client.auth.getSession(); if (error) throw fail(error); const me = data && data.session && data.session.user.id; if (!me) throw fail({ status: 401 }); // bukan [] : daftar kosong berarti aksesnya sudah dicabut
      const [ts, ms] = await Promise.all([ok(client.from('trees').select('id,name,created_at').order('created_at')), ok(client.from('members').select('tree_id,user_id,name,role,person_id'))]);
      return ts.map(t => { const l = ms.filter(m => m.tree_id === t.id), my = l.find(m => m.user_id === me), o = l.find(m => m.role === 'owner'); return my && { id: t.id, name: t.name, role: my.role, person_id: my.person_id, ownerName: (o && o.name) || '', ownerPerson: (o && o.person_id) || null }; }).filter(Boolean);
    },
    rename: (treeId, name) => ok(client.rpc('rename_tree', { p_tree: treeId, p_name: name })),
    setMe: (treeId, personId) => ok(client.rpc('set_me', { p_tree: treeId, p_person: personId })),
    async pull(treeId, since) {
      const out = { people: [], unions: [], at: since || null };
      // Mundur 5 menit: penyimpanan yang dimulai sebelum tarikan lalu tapi baru selesai sesudahnya tidak terlewat.
      const from = since && new Date(stamp(since) / 1000 - 3e5).toISOString();
      for (const tb of ['unions', 'people']) for (let last = ''; last !== null;) { // unions dulu, jadi orang yang dirujuknya pasti ikut
        let q = client.from(tb).select(COLS).eq('tree_id', treeId).order('id').limit(PAGE); if (last) q = q.gt('id', last); if (from) q = q.gt('updated_at', from);
        const l = await ok(q); out[tb].push(...l); last = l.length < PAGE ? null : l[l.length - 1].id;
        for (const r of l) if (!out.at || stamp(r.updated_at) > stamp(out.at)) out.at = r.updated_at;
      }
      return out;
    },
    // Hasilnya baris yang tersimpan beserta waktu servernya. Yang isinya sama persis dilewati server, jadi tidak ada di hasil.
    async push(treeId, { people = [], unions = [] }) {
      const rows = { people, unions }, out = { people: [], unions: [] };
      for (const tb of ['people', 'unions']) for (const l of chop(rows[tb].filter(r => r.deleted).map(r => r.id))) out[tb].push(...await ok(client.from(tb).update({ deleted: true }).eq('tree_id', treeId).in('id', l).select('id,updated_at')));
      for (const tb of ['people', 'unions']) for (const l of chop(rows[tb].filter(r => !r.deleted))) out[tb].push(...await ok(client.from(tb).upsert(l.map(r => ({ tree_id: treeId, id: r.id, data: r.data, deleted: false })), { onConflict: 'tree_id,id' }).select('id,updated_at')));
      return out;
    },
    // cb: { people, unions } | { members: true } | { requests: true }. Saat (kembali) tersambung datang { people: [], unions: [], again: true },
    // tandanya mungkin ada yang terlewat dan perlu pull.
    watch(treeId, cb) {
      let box = null, timer; const on = { schema: 'public', event: '*', filter: 'tree_id=eq.' + treeId };
      const put = tb => p => { box = box || { people: [], unions: [] }; if (p.new && p.new.id) box[tb].push(p.new); timer = timer || setTimeout(() => { const b = box; box = timer = null; cb(b); }, 150); };
      const ch = client.channel(`trah:${treeId}:${++seq}`)
        .on('postgres_changes', { ...on, table: 'people' }, put('people')).on('postgres_changes', { ...on, table: 'unions' }, put('unions'))
        .on('postgres_changes', { ...on, table: 'members' }, () => cb({ members: true })).on('postgres_changes', { ...on, table: 'requests' }, () => cb({ requests: true }))
        .subscribe(s => { if (s === 'SUBSCRIBED') cb({ people: [], unions: [], again: true }); });
      return () => { clearTimeout(timer); client.removeChannel(ch); };
    },
  };
  return api;
}
