// Penghubung aplikasi dengan pohon online: akun, sinkron, dan permintaan izin. Tidak melakukan apa-apa kalau config.js masih kosong.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, createSync } from './index';
import { rootOf, shortName, trahName } from '../data/kin';
import { useStore } from '../store';

const web = Platform.OS === 'web' && typeof window !== 'undefined', AKUN = 'trah:buka-akun';
const params = () => new URLSearchParams(window.location.search);
export const inviteCode = () => (api && web ? params().get('undangan') : null);
const drop = k => { if (!web) return; const u = new URL(window.location.href); u.searchParams.delete(k); window.history.replaceState(window.history.state, '', u.toString()); };
export const dropInvite = () => drop('undangan');
// ?permintaan=<id pohon>: tombol di email "ada yang minta izin" (0004_email.sql).
export const askedTree = () => { const v = api && web ? params().get('permintaan') : null; return /^[0-9a-f-]{36}$/i.test(v || '') ? v : null; };
export const dropAsked = () => drop('permintaan');

export function useOnline(toast) {
  const { st, tree, uid, update, adopt, open, close, meta } = useStore();
  const [session, setSession] = useState(undefined), [trees, setTrees] = useState(null), [status, setStatus] = useState(''), [asks, setAsks] = useState([]), [busy, setBusy] = useState(false), [back, setBack] = useState(false);
  const cur = useRef({}), eng = useRef(null), from = useRef(null), seen = useRef(new Set()), named = useRef(''), say = useRef(toast), lock = useRef(false); cur.current = { st, tree, uid, session }; say.current = toast;
  const own = !!tree && tree.role === 'owner', tid = tree ? tree.id : null, who = session ? session.id : session;

  useEffect(() => {
    if (!api) return; let live = true; const put = s => live && setSession(s);
    // Baru pulang dari Google: lanjutkan di halaman akun, bukan dari pohon lagi.
    const end = () => { try { if (live && window.sessionStorage.getItem(AKUN)) { window.sessionStorage.removeItem(AKUN); setBack(true); } } catch {} };
    api.session().then(s => { put(s); end(); }, e => { put(null); end(); if (live) say.current({ t: e.message }); }); const off = api.onSession(put);
    return () => { live = false; off(); };
  }, []);

  const stop = () => { if (eng.current) eng.current.stop(); eng.current = null; };
  const load = useCallback(async () => { try { const l = await api.myTrees(); setTrees(l); return l; } catch { return null; } }, []);
  // Cek izin: bisa berubah, dicabut, atau pohonnya diganti nama selagi kita tidak melihat.
  const check = useCallback(async () => {
    const l = await load(), { tree: t, uid: u, session: s } = cur.current; if (!l || !t || !s || s.id !== u) return;
    const n = l.find(x => x.id === t.id); if (n) { if (JSON.stringify(n) !== JSON.stringify(t)) meta(n); return; }
    stop(); await close(true); say.current({ t: `Kamu tidak punya akses lagi ke ${t.name}.` });
  }, []);
  const count = useCallback(async () => {
    const { tree: t } = cur.current; if (!t || t.role !== 'owner') return setAsks([]);
    try {
      const l = await api.requests(t.id), fresh = l.filter(r => !seen.current.has(r.id)); l.forEach(r => seen.current.add(r.id)); setAsks(l);
      if (fresh.length) say.current({ t: fresh.length > 1 ? `${fresh.length} orang minta izin ke pohonmu` : `${shortName(fresh[0].name)} minta izin ke pohonmu`, ask: true });
    } catch { /* dicek lagi nanti */ }
  }, []);

  useEffect(() => { if (!api || session === undefined) return; if (!session) { setTrees(null); return; } if (tree && uid !== session.id) { stop(); close(); } check(); }, [who]); // akun lain masuk: pohon milik akun sebelumnya ditutup
  useEffect(() => { if (session && tid) count(); else setAsks([]); }, [who, tid, own]);

  /* ---------- Sinkron: satu mesin untuk satu pohon ---------- */
  const live = !!api && !!tree && session !== null && (session === undefined || session.id === uid);
  useEffect(() => {
    if (!live) return;
    const s = createSync({
      api, treeId: tid, get: () => cur.current.st, set: update, storage: AsyncStorage,
      onStatus: (k, m) => { setStatus(k); if (m) say.current({ t: m }); if (k === 'gagal') check(); },
      onEvent: e => { if (e.members) check(); if (e.requests) count(); },
    });
    eng.current = s; const a = from.current; from.current = null; s.start(a || undefined);
    return () => { s.stop(); if (eng.current === s) eng.current = null; setStatus(''); };
  }, [live, tid]);
  useEffect(() => { if (eng.current) eng.current.changed(); }, [st]);
  useEffect(() => { if (!api) return; const s = AppState.addEventListener('change', a => { if (a !== 'active' || !cur.current.session) return; if (!web && eng.current) eng.current.now(); check(); count(); }); return () => s.remove(); }, []);
  // "Kamu" di pohon ini ikut keanggotaan, juga kalau baru ditunjuk dari perangkat lain.
  const pid = tree && tree.person_id, here = !!pid && !!st.people[pid]; useEffect(() => { if (here && st.me !== pid) update(s => (s.people[pid] ? { ...s, me: pid } : s)); }, [here, pid]);
  // Nama pohon ikut leluhur teratas.
  useEffect(() => {
    if (status !== 'sinkron' || !own || !st.people[st.me]) return; const n = trahName(st, rootOf({ ...st, view: null })).slice(0, 60); if (n === tree.name || named.current === n) return;
    named.current = n; api.rename(tid, n).then(() => check(), () => {});
  }, [status, st, own]);

  return {
    on: !!api, api, session, trees, tree, status, asks, busy, own: !tree || (own && session !== null), can: !tree || (tree.role !== 'view' && session !== null), back,
    seenBack: () => setBack(false),
    signIn: async o => { try { window.sessionStorage.setItem(AKUN, '1'); } catch {} await api.signIn(o); },
    // Pertama kali dibagikan: seluruh isi pohon disalin ke tempat online, lalu dijaga tetap sama.
    async share() {
      if (lock.current) return false; lock.current = true; setBusy(true);
      try {
        const s = cur.current.st, u = cur.current.session, name = trahName(s, rootOf({ ...s, view: null })).slice(0, 60), id = await api.createTree({ name, st: s, myName: u.name });
        from.current = s; named.current = name; await adopt({ id, name, role: 'owner', person_id: s.me, ownerName: u.name, ownerPerson: s.me }, u.id); load(); return true;
      } catch (e) { say.current({ t: e.message }); return false; } finally { lock.current = false; setBusy(false); }
    },
    async openTree(x) {
      const id = typeof x === 'string' ? x : x.id; if (id === cur.current.tree?.id) return true;
      const t = typeof x === 'string' ? ((await load()) || []).find(q => q.id === id) : x; if (!t) { say.current({ t: 'Pohonnya belum bisa dibuka. Periksa internetmu, lalu coba lagi.' }); return false; }
      stop(); await open(t, cur.current.session.id); return true;
    },
    async leaveTree(drop) { stop(); await close(drop); },
    async signOut() { const safe = status === 'sinkron'; if (tree) { stop(); await close(safe); } await api.signOut(); setSession(null); },
    async isMe(id) { try { await api.setMe(tid, id); meta({ ...cur.current.tree, person_id: id }); update(s => ({ ...s, me: id, view: null })); load(); return true; } catch (e) { say.current({ t: e.message }); return false; } },
    refresh: () => eng.current && eng.current.now(), recount: count, reload: check,
  };
}
