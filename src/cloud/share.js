// Undangan dan izin. Aturannya dijaga di database (supabase/migrations/0002_undangan.sql), di sini hanya memanggilnya.
const SITE = 'https://dihabibi.github.io/trah/';
export const ROLES = { view: 'Lihat saja', edit: 'Tambah dan ubah', owner: 'Pemilik' };

// Di web memakai alamat situs yang sedang dibuka, di HP memakai situs resminya.
export function inviteUrl(code) {
  const l = typeof window !== 'undefined' && window.location, web = l && /^https?:$/.test(l.protocol || '');
  return (web ? l.origin + l.pathname.replace(/index\.html$/, '').replace(/\/*$/, '/') : SITE) + '?undangan=' + encodeURIComponent(code);
}
export const inviteText = (treeName, url) => `Aku lagi menyusun silsilah keluarga kita, ${treeName}. Buka link ini, pilih namamu, lalu minta izin supaya bisa ikut melihat atau mengisi:\n${url}`;

// Error dari server yang memang ditulis untuk pengguna (P0001) dipakai apa adanya, sisanya diganti kalimat yang jelas.
// e.code: 'undangan' = link salah atau mati, 'offline', 'login', atau 'lain'.
function fail(error, msg) {
  const m = String((error && error.message) || ''), c = error && error.code, make = (t, code) => Object.assign(new Error(t), { code });
  if (c === 'P0001') return make(m, error.hint || 'aturan');
  if (!c && /fetch|network|load failed|timeout|abort/i.test(m)) return make('Tidak ada sambungan internet. Periksa dulu, lalu coba lagi.', 'offline');
  if (/^PGRST30/.test(c || '') || /jwt/i.test(m)) return make('Sesi masukmu sudah habis. Masuk lagi, ya.', 'login');
  if (c === '42501') return make('Kamu tidak punya izin untuk ini.', 'aturan');
  return make(msg + ' Coba lagi sebentar lagi.', 'lain');
}

export function shareApi(client) {
  const run = async (q, msg) => { let r; try { r = await q; } catch (e) { throw fail(e, msg); } if (r.error) throw fail(r.error, msg); return r.data; };
  const call = (fn, args, msg) => run(client.rpc(fn, args), msg);
  const link = code => ({ code, url: inviteUrl(code) });
  return {
    invite: async treeId => link(await call('get_invite', { p_tree: treeId }, 'Link undangan belum bisa dibuat.')),
    renewInvite: async treeId => link(await call('renew_invite', { p_tree: treeId }, 'Link baru belum bisa dibuat.')),
    inviteInfo: code => call('invite_info', { p_code: String(code || '') }, 'Undangan belum bisa dibuka.'),
    askAccess: async (code, { personId, role, name }) => { await call('ask_access', { p_code: String(code || ''), p_person: personId || null, p_role: role, p_name: name || null }, 'Permintaanmu belum terkirim.'); },
    members: treeId => run(client.from('members').select('user_id,name,role,person_id').eq('tree_id', treeId).order('created_at'), 'Daftar akses belum bisa dimuat.'),
    requests: treeId => run(client.from('requests').select('id,name,person_id,role,created_at').eq('tree_id', treeId).eq('status', 'pending').order('created_at'), 'Permintaan belum bisa dimuat.'),
    decide: async (requestId, accept, role) => { await call('decide_request', { p_request: requestId, p_accept: !!accept, p_role: role || null }, 'Jawabanmu belum tersimpan.'); },
    setRole: async (treeId, userId, role) => { await call('set_member_role', { p_tree: treeId, p_user: userId, p_role: role }, 'Izinnya belum berubah.'); },
    removeMember: async (treeId, userId) => { await call('remove_member', { p_tree: treeId, p_user: userId }, 'Orangnya belum keluar.'); },
    leave: async treeId => { await call('leave_tree', { p_tree: treeId }, 'Kamu belum keluar dari pohon ini.'); },
  };
}
