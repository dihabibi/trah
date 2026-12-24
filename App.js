import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, ScrollView, TextInput, useColorScheme, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { DEFAULT_PALETTE, FONTS, palettes, ThemeCtx, useC } from './src/theme';
import { StoreProvider, useStore } from './src/store';
import { emptyState, newId, parseBackup, partners, rapi, rebase, rootOf, roots, nick, trahName, unitOf, units } from './src/data/kin';
import { guessGender } from './src/data/gender';
import { closeLayers, layerCount, openLayer } from './src/ui/back';
import { readBackup, saveBackup } from './src/ui/backup';
import { Avatar, Beat, CLIP, Depth, Flight, Flip, Grow, Hide, Icon, IconBtn, LeaveCtx, originOf, Page, Press, Reveal, Rise, spring, Swap, T, Toast, to, Turn, Ready, Toggle } from './src/ui/kit';
import { cfg, SPEED, wait } from './src/ui/cfg';
import { askSense, canSense, useFrame } from './src/ui/frame';
import { layout } from './src/tree/layout';
import Tree from './src/tree/Tree';
import { unitsAll } from './src/tree/gabung';
import Start from './src/screens/Start';
import Detail from './src/screens/Detail';
import PersonForm from './src/screens/PersonForm';
import { History, More } from './src/screens/Pages';
import Account from './src/screens/Account';
import Changes from './src/screens/Changes';
import Join from './src/screens/Join';
import Opening from './src/screens/Opening';
import Share from './src/screens/Share';
import Who from './src/screens/Who';
import { askedTree, dropAsked, dropInvite, inviteCode, useOnline } from './src/cloud/online';

const web = Platform.OS === 'web', TABS = [['tree', 'Pohon'], ['hist', 'Riwayat'], ['more', 'Lainnya']], PANEL = 390, FLIGHT = 820, INVITE = inviteCode(), ASKED = INVITE ? null : askedTree();

export default function App() {
  const [fonts, err] = useFonts(FONTS), msg = useRef(null);
  if (!fonts && !err) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><StoreProvider onError={() => msg.current && msg.current({ t: 'Tempat penyimpanan penuh, perubahan terakhir belum tersimpan. Kurangi foto atau simpan cadangan.' })}><Themed msg={msg} /></StoreProvider></SafeAreaProvider></GestureHandlerRootView>;
}
const calm = web && typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function Themed({ msg }) {
  const { st: s0 } = useStore(), st = s0.me && !s0.people[s0.me] ? { ...s0, me: null } : s0, sys = useColorScheme(), i = useSafeAreaInsets(), set = st.set, F = useFrame(set, i), k = set.gelap && sys === 'dark' ? 'malam' : palettes[set.pal] ? set.pal : DEFAULT_PALETTE, C = palettes[k], fade = useSharedValue(1), was = useRef(F.rot);
  cfg.k = SPEED[set.anim] ?? (calm ? 0 : 1); cfg.ts = set.teks === 'besar' ? 1.15 : 1;
  useEffect(() => { if (web) { document.body.style.backgroundColor = C.bg; document.documentElement.style.colorScheme = C.dark ? 'dark' : 'light'; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = st.me ? C.bg : C.deep; } }, [k, !st.me]);
  useEffect(() => { if (was.current !== F.rot) { was.current = F.rot; fade.value = 0; fade.value = to(1, 520); } }, [F.rot]);
  const a = useAnimatedStyle(() => ({ opacity: fade.value })), bg = st.me ? C.bg : C.deep;
  return (
    <ThemeCtx.Provider value={C}><StatusBar style={C.dark || !st.me ? 'light' : 'dark'} />
      <View onLayout={F.onLayout} style={[{ flex: 1, overflow: CLIP, backgroundColor: bg }, !web && { paddingTop: i.top, paddingBottom: i.bottom, paddingLeft: i.left, paddingRight: i.right }]}>
        {F.ready && <Animated.View style={[F.style, a]}><Main pal={k} msg={msg} F={F} off0={web ? { x: 0, y: 0 } : { x: i.left, y: i.top }} /></Animated.View>}
      </View>
    </ThemeCtx.Provider>
  );
}

function Nav({ tab, go, kind, dot }) {
  const C = useC(), [r, setR] = useState({}), x = useSharedValue(0), y = useSharedValue(0), ww = useSharedValue(0), h = useSharedValue(0), c = r[tab], ready = useRef(false);
  useEffect(() => { if (!c) return; const f = ready.current ? v => spring(v) : v => v; x.value = f(c.x); y.value = f(c.y); ww.value = f(c.width); h.value = f(c.height); ready.current = true; }, [c]);
  const a = useAnimatedStyle(() => ({ width: ww.value, height: h.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const st = kind === 'port' ? { flex: 1, height: 62, borderRadius: 31, padding: 6, backgroundColor: C.surf, boxShadow: `0 0 0 1px ${C.line}, 0 10px 30px rgba(20,30,70,0.10)` } : kind === 'desk' ? { height: 48, width: 330 } : { width: 108, height: 150, flexDirection: 'column' };
  return (
    <View role="navigation" style={[{ flexDirection: 'row' }, st]}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, borderRadius: 25, backgroundColor: C.soft }, a]} />
      {TABS.map(([k, t]) => <Pressable key={k} role="tab" aria-selected={k === tab} onLayout={e => { const l = e.nativeEvent.layout; setR(q => ({ ...q, [k]: l })); }} onPress={() => go(k)} style={{ flex: 1, alignItems: kind === 'land' ? 'flex-start' : 'center', paddingLeft: kind === 'land' ? 14 : 0, justifyContent: 'center' }}><T cap w={6} s={kind === 'desk' ? 16 : 14.5} c={k === tab ? C.ink : C.grey}>{t}</T>{dot === k && <View style={{ position: 'absolute', top: kind === 'land' ? 12 : kind === 'desk' ? 8 : 9, left: kind === 'land' ? 74 : undefined, right: kind === 'land' ? undefined : kind === 'desk' ? 14 : 8 }}><Beat style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.acc }} /></View>}</Pressable>)}
    </View>
  );
}

function Search({ on, set, q, setQ, max }) {
  const C = useC(), v = useSharedValue(0), inp = useRef(); useEffect(() => { v.value = to(on ? 1 : 0, 550); if (on) setTimeout(() => inp.current && inp.current.focus(), 60); else if (inp.current) inp.current.blur(); }, [on]);
  const a = useAnimatedStyle(() => ({ width: 46 + (max - 46) * v.value }), [max]), b = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View style={[{ height: 46, borderRadius: 23, overflow: 'hidden' }, a]}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 23, backgroundColor: C.surf, borderWidth: 1.6, borderColor: C.acc }, b]} />
      {on && <TextInput ref={inp} value={q} onChangeText={setQ} placeholder="Cari nama atau panggilan" aria-label="Cari nama atau panggilan" placeholderTextColor={C.grey} autoCorrect={false} style={[{ position: 'absolute', left: 18, right: 46, top: 0, height: 46, fontFamily: 'Ins', fontSize: 17, color: C.ink }, web && { outlineStyle: 'none', outlineWidth: 0 }]} />}
      <View style={{ position: 'absolute', right: 1, top: 1 }}>{on ? <Ready key="x" n="x" d={340}><IconBtn n="x" label="Tutup pencarian" onPress={() => { set(false); setQ(''); }} /></Ready> : <Grow key="s" d={120}><IconBtn n="search" label="Cari" onPress={() => { set(true); setQ(''); }} /></Grow>}</View>
    </Animated.View>
  );
}

// Pohon yang ditampilkan: satu trah saja, atau semua trah yang disambung ke trah pilihan
const plan = s => (s.set.gabung && roots(s).length > 1 ? unitsAll(s, rootOf(s)) : units(s, rootOf(s)));

function Main({ pal, msg, F, off0 }) {
  const { st: raw, update, tree, local } = useStore(), C = useC(), W = F.w, H = F.h, kind = W >= 900 && H >= 560 ? 'desk' : W > H && H < 560 ? 'land' : 'port';
  const [tab, setTab] = useState('tree'), [visit, setVisit] = useState({}), [all, setAll] = useState(false), [search, setSearch] = useState(false), [q, setQ] = useState(''), [birth, setBirth] = useState(null), [starting, setStarting] = useState(!raw.me && !tree);
  const [dets, setDets] = useState([]), [form, setForm] = useState(null), [focus, setFocus] = useState({ id: null, n: 0 }), [fold, setFold] = useState(() => new Set()), [bare, setBare] = useState(false), [pulse, setPulse] = useState(null), [toast, setToast] = useState(null), [menu, setMenu] = useState(false), plus = useRef(), key = useRef(0);
  const [pgs, setPgs] = useState([]), [code, setCode] = useState(INVITE), [codeOut, setCodeOut] = useState(false), acts = useRef({}), asked = useRef(ASKED);
  const [fly, setFly] = useState(null), [coming, setComing] = useState(null), spots = useRef(null), hero = useRef(null); // bulatan yang sedang terbang setelah disimpan
  const say = useCallback(m => (m.ask && acts.current.sharing) || setToast(m.ask ? { t: m.t, act: { t: 'Lihat', f: () => acts.current.openPage('bagi') } } : m), []), net = useOnline(say), can = net.can, own = net.own;
  msg.current = setToast;
  // Belum ada "kamu" = pohonnya belum terisi. tamu: anggota yang belum ditunjuk di pohon, jadi pohonnya dilihat dari pemiliknya.
  const has = !!(raw.me && raw.people[raw.me]), guest = !!tree && raw.me !== tree.person_id, st = useMemo(() => (!has ? { ...raw, me: null } : guest ? { ...raw, tamu: nick(raw.people[raw.me]) } : raw), [raw, has, guest]);
  const live = dets.filter(d => !d.closing), det = live[live.length - 1], panel = kind === 'desk' && !!det, away = kind !== 'desk' && !!det;
  const root = st.me ? rootOf(st) : null, rs = useMemo(() => (st.me ? roots(st) : []), [st]), gab = !!st.set.gabung && rs.length > 1, U = useMemo(() => (root ? plan(st) : null), [st, root]), wide = kind !== 'port' || all || gab || W >= 640, look = id => setFocus(f => ({ id, n: f.n + 1 }));
  const lay = useMemo(() => {
    if (!U) return null;
    const r = W - 44 - (panel ? PANEL : 0), box = kind === 'desk' ? { l: 44, t: bare ? 24 : 96, r, b: H - 20 } : kind === 'land' ? { l: bare ? 28 : 138, t: 8, r: W - 84, b: H - 8 } : { l: 22, t: bare ? 24 : 70, r: W - 22, b: H - (bare ? 24 : 92) };
    // Tombol zoom: di sisi yang tidak ada orangnya. Kalau dua-duanya terisi, pohon dinaikkan dan tombolnya rebah di bawahnya.
    const L = layout(st, U, { box, wide, fold }), low = kind === 'desk' ? 28 : bare ? 24 : 92, long = 44 * ((F.phone ? 1 : 0) + (L.pan ? 2 : 0) + 1), rr = kind === 'desk' ? 40 + (panel ? PANEL : 0) : 25;
    const hits = x => Object.values(L.T).some(o => { if (!o.op) return false; const po = Math.max(0, -(o.tx + o.s / 2)), l = o.x - o.s / 2 - po, r = l + Math.max(o.p + po, o.w + Math.max(0, o.tx + o.s / 2)), t = o.y - o.s / 2; return l < x + 50 && r > x - 6 && t < H - low + 4 && t + o.s + 8 + o.th > H - low - long - 6; });
    const pill = !hits(W - rr - 44) ? { right: rr } : kind !== 'land' && !hits(kind === 'desk' ? 40 : 20) ? { left: kind === 'desk' ? 40 : 20 } : kind === 'port' ? { right: rr, flat: true } : { right: rr };
    return { ...(pill.flat ? layout(st, U, { box: { ...box, b: box.b - 50 }, wide, fold }) : L), kind, pill: { ...pill, bottom: low } };
  }, [st, U, kind, W, H, panel, wide, fold, bare, F.phone]);
  const hit = x => (st.people[x].n + ' ' + nick(st.people[x])).toLowerCase().includes(q.trim().toLowerCase()), qq = q.trim();
  const found = (qq && U && U.order.find(x => hit(x) || U.map[x].sp.some(hit))) || null;
  const toneOf = x => { if (!U) return 2; const u = unitOf(U, x); if (!u) return x === st.me ? 2 : 'sp'; if (u !== x) return 'sp'; return Math.max(0, Math.min(3, U.map[u].g - U.map[unitOf(U, st.me) || U.order[0]].g + 2)); };

  // Buka cabang yang dilipat (atau seluruh pohon) supaya orang ini kelihatan
  const show = (u, un) => { if (!un) return; setFold(f => { const n = new Set(f); for (let p = u.map[un].p; p; p = u.map[p].p) n.delete(p); return n.size === f.size ? f : n; }); };
  useEffect(() => { if (!found || !lay || tab !== 'tree') return; if (!lay.T[found].op) { if (!wide) setAll(true); show(U, found); } look(found); }, [found]);
  const idx = k => TABS.findIndex(t => t[0] === k), side = k => Math.sign(idx(k) - idx(tab));
  const go = k => { if (k === tab) return; setTab(k); setVisit(v => ({ ...v, [k]: (v[k] || 0) + 1 })); setSearch(false); setQ(''); setMenu(false); setBare(false); };
  /* ---- lapisan: detail dan form ---- */
  const off = kind === 'desk' ? { x: W - PANEL + off0.x, y: off0.y } : off0;
  // quick: sudah digerakkan sendiri oleh browser (geser dari tepi di iPhone), jadi tidak dianimasikan lagi
  const shutDet = useCallback(quick => { if (quick) return setDets([]); setDets(l => l.map(d => ({ ...d, closing: true }))); wait(660, () => setDets(l => l.filter(d => !d.closing))); }, []);
  const openDet = (id, o) => { const k = ++key.current; setToast(null); setMenu(false); setDets(l => [...l, { k, id, o }]); if (!det) openLayer(shutDet); else wait(720, () => setDets(l => l.filter(d => d.k >= k || d.closing))); };
  const shutForm = useCallback(quick => { if (quick) return setForm(null); setForm(f => f && { ...f, closing: true }); wait(660, () => setForm(f => (f && f.closing ? null : f))); }, []);
  const openForm = f => { if ((form && !form.closing) || !can) return; setToast(null); setMenu(false); setForm({ ...f, k: ++key.current }); openLayer(shutForm); };
  /* ---- halaman online: akun, bagikan, catatan ---- */
  const shutPage = useCallback(quick => { if (quick) return setPgs(l => l.slice(0, -1)); setPgs(l => { const i = l.map(p => !p.closing).lastIndexOf(true); return l.map((p, j) => (j === i ? { ...p, closing: true } : p)); }); wait(660, () => setPgs(l => l.filter(p => !p.closing))); }, []);
  const openPage = (id, o, note) => { if (pgs.some(p => p.id === id && !p.closing)) return; if (!note) setToast(null); setMenu(false); setPgs(l => [...l, { id, o, note, k: ++key.current }]); openLayer(shutPage); };
  acts.current = { openPage, sharing: pgs.some(p => p.id === 'bagi' && !p.closing) };
  useEffect(() => { if (net.back) { net.seenBack(); if (!code && !asked.current) openPage('akun'); } }, [net.back]);
  // Pindah pohon: semua lapisan ditutup dan tampilan mulai dari awal
  const fresh = () => { closeLayers(layerCount()); setBirth(null); setTab('tree'); setAll(false); setFold(new Set()); setBare(false); setSearch(false); setQ(''); setFocus({ id: null, n: 0 }); };
  const openTree = async t => { if (await net.openTree(t)) { fresh(); endInvite(); return true; } return false; };
  // Dari email "ada yang minta izin": langsung ke tempat menjawabnya. Belum masuk akun: masuk dulu, alamatnya ikut dibawa pulang.
  useEffect(() => {
    if (!asked.current || net.session === undefined) return; if (!net.session) return openPage('akun');
    const id = asked.current; asked.current = null; dropAsked(); openTree(id).then(ok => ok && acts.current.openPage('bagi'));
  }, [net.session]);
  const endInvite = () => { if (!code) return; dropInvite(); setCodeOut(true); wait(660, () => { setCode(null); setCodeOut(false); }); };
  const shareNow = async o => { if (!net.session) return openPage('akun', o); if (!tree && !(await net.share())) return; openPage('bagi', o); };
  // Pilih "ini kamu". Isi pohon tetap, hanya sudut pandangnya yang pindah.
  const iAm = async (id, quiet) => {
    const was = st.tamu ? null : st.me; if (id === was) return true; if (!st.people[id]) return false;
    if (tree) { if (!(await net.isMe(id))) return false; } else update(s => (s.people[id] ? { ...s, me: id, view: null } : s));
    if (!quiet) setToast({ t: `Sekarang pohonnya dilihat dari ${nick(st.people[id])}`, act: was ? { t: 'Urungkan', f: () => acts.current.iAm(was, true) } : null }); return true;
  };
  acts.current.iAm = iAm;
  const newTree = async () => { fresh(); await net.leaveTree(false); };
  useEffect(() => { setStarting(s => (tree ? false : st.me ? s : true)); }, [!!tree, !st.me]);
  // Tersambung online: hanya baris yang berubah yang ditulis, supaya isian saudara yang baru masuk tidak tertimpa salinan lama.
  const put = (to, base = st) => update(c => rebase(c, base, to));
  // Setelah disimpan, bulatan orangnya terbang ke tempatnya. at: mencari tempat itu setelah pohonnya selesai ditata.
  const launch = (where, id, p, o, at, done, fade) => {
    const k = ++key.current, mine = f => setFly(c => (c && c.k === k ? f(c) : c)), end = () => { setComing(c => (c && c.id === id ? null : c)); done(); };
    setFly({ k, p, from: { x: o.x - off0.x, y: o.y - off0.y, s: 2 * o.r }, to: null }); setComing({ id, where });
    wait(70, () => at(to => {
      if (!to) { mine(c => ({ ...c, to: c.from, gone: true })); end(); return void wait(330, () => mine(() => null)); }
      mine(c => ({ ...c, to })); wait(FLIGHT, () => { end(); if (!fade) return mine(() => null); mine(c => ({ ...c, gone: true })); wait(330, () => mine(() => null)); });
    }));
  };
  const saved = (s, id, isNew, o) => {
    const nU = plan(s); if (!unitOf(nU, id)) s = { ...s, view: id }; // orangnya ada di trah lain, jadi pindah ke sana
    put(s); if (isNew) setDets([]); closeLayers(isNew ? layerCount() : 1); if (!isNew) { // dari halaman orangnya: bulatannya kembali ke foto di sana
      const p = s.people[id], ok = () => setToast({ t: 'Perubahan disimpan' }); if (o) launch('orang', id, p, o, f => originOf(hero, q => f(q && { x: q.x - off0.x, y: q.y - off0.y, s: p.ph ? 2 * q.r : 110, tone: spouse(id) ? 'sp' : 0 })), ok, !p.ph); else ok(); return; }
    if (tab !== 'tree') go('tree'); const n2 = plan(s), un = unitOf(n2, id); show(n2, un); if (un && !wide && !layout(s, n2, { box: lay.box, wide }).T[un].op) setAll(true);
    const land = () => { setPulse(id); setToast({ t: `${nick(s.people[id])} masuk ke pohon keluarga` }); setTimeout(() => setPulse(p => (p === id ? null : p)), 3000); };
    if (o) { look(un); launch('pohon', id, s.people[id], o, f => f(spots.current && spots.current(id)), land); } else wait(420, () => { look(un); land(); });
  };
  const removed = (s, n) => { const old = st; put(s); closeLayers(layerCount()); setToast({ t: `${n} dihapus dari pohon`, act: { t: 'Urungkan', f: () => put(old, s) } }); };
  const restore = async () => {
    try {
      const t = await readBackup(); if (t == null) return; const s = parseBackup(t); if (!s) return setToast({ t: 'File ini bukan cadangan Trah.' });
      const old = st; s.set.pal = s.set.pal || old.set.pal; update(s); setStarting(false); if (tab !== 'tree') go('tree'); setToast({ t: `${Object.keys(s.people).length} orang dipulihkan`, act: old.me ? { t: 'Urungkan', f: () => { closeLayers(layerCount()); update(old); } } : null });
      // Filenya bisa saja kiriman saudara, jadi tanyakan dulu siapa yang membuka
      const l = Object.values(s.people), n = l.filter(p => !p.dead).length; if (n > 1) wait(520, () => acts.current.openPage('siapa', null, `File ini terakhir dipakai ${nick(s.people[s.me])}. Kalau itu bukan kamu, pilih namamu. Semua sebutan akan menyesuaikan.`));
    } catch { setToast({ t: 'File tidak bisa dibaca.' }); }
  };
  const backup = async () => { try { await saveBackup(st); update(s => ({ ...s, set: { ...s.set, backup: Date.now() } })); setToast({ t: 'File cadangan dibuat. Cek folder unduhan.' }); } catch { setToast({ t: 'Cadangan belum tersimpan. Coba lagi.' }); } };
  const wipe = () => { const old = st; closeLayers(layerCount()); update({ ...emptyState(), set: { ...emptyState().set, pal: st.set.pal } }); setBirth(null); setTab('tree'); setAll(false); setFold(new Set()); setStarting(true); setToast({ t: 'Semua data dihapus', act: { t: 'Urungkan', f: () => { update(old); setStarting(false); } } }); };
  const begin = (name, o) => { const id = newId(); setBirth({ x: o.x - off0.x, y: o.y - off0.y }); update(s => ({ ...s, me: id, people: { [id]: { id, n: rapi(name), g: guessGender(name).yakin >= 0.6 ? guessGender(name).g : null, b: null, dead: false, d: null, pl: '', ph: null, pu: null, s: [], at: Date.now() } }, unions: {} })); setTimeout(() => setStarting(false), 60); if (web && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); };
  const opt = d => update(s => ({ ...s, set: { ...s.set, ...d } }));
  const sense = async on => { if (!on) return opt({ sensor: false }); if (!canSense()) return setToast({ t: 'Perangkat ini tidak punya sensor kemiringan.' }); if (await askSense()) opt({ sensor: true, layar: 'auto' }); else setToast({ t: 'Izin sensornya ditolak. Bisa dinyalakan lagi di pengaturan browser.' }); };
  const setPal = k => { if (web) { const e = document.documentElement; e.classList.add('th'); setTimeout(() => e.classList.remove('th'), 800); } update(s => ({ ...s, set: { ...s.set, pal: k } })); };
  const view = r => { setMenu(false); setFold(new Set()); update(s => ({ ...s, view: r })); };

  const told = useRef(false), [menuUp, setMenuUp] = useState(false); useEffect(() => { if (menu) { setMenuUp(true); return; } const t = wait(280, () => setMenuUp(false)); return () => clearTimeout(t); }, [menu]);
  // Tombol putar layar: berguna saat rotasi HP dikunci
  const turn = () => { const next = W > H ? (F.mode === 'lebar' ? 'auto' : 'tegak') : F.mode === 'tegak' ? 'auto' : 'lebar'; opt({ layar: next }); setToast({ t: next === 'lebar' ? 'Layar lebar. Miringkan HP-nya, ketuk tombol putar untuk kembali.' : next === 'tegak' ? 'Layar dikunci tegak.' : 'Layar mengikuti putaran HP.' }); };
  const pn = useSharedValue(0); useEffect(() => { pn.value = to(panel ? 1 : 0, 700); }, [panel]);
  const sTop = useAnimatedStyle(() => ({ right: (kind === 'desk' ? 40 + PANEL * pn.value : 12) }), [kind]);
  const plusBtn = <Press ref={plus} accessibilityLabel="Tambah keluarga" onPress={() => originOf(plus, o => openForm({ id: st.me, o, from: C.btn }))} style={{ height: kind === 'desk' ? 48 : 62, width: kind === 'desk' ? undefined : 62, borderRadius: 31, paddingLeft: kind === 'desk' ? 15 : 0, paddingRight: kind === 'desk' ? 22 : 0, backgroundColor: C.btn, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}><Turn deg={form && !form.closing ? 135 : 0}><Icon n="plus" s={kind === 'desk' ? 22 : 27} c={C.btnt} /></Turn>{kind === 'desk' && <T w={6} c={C.btnt}>Tambah keluarga</T>}</Press>;
  const title = kind !== 'land' && tab === 'tree' && st.me && root !== st.me ? trahName(st, root) : 'Trah', logo = <Swap free k={title}><T d raw s={kind === 'land' ? 24 : kind === 'desk' ? 32 : 28} numberOfLines={1}>{title}</T></Swap>, noMenu = away || (bare && tab === 'tree');
  // Titik di Lainnya: sudah banyak diisi tapi belum pernah dicadangkan
  const nav = <Nav tab={tab} go={go} kind={kind} dot={tab !== 'more' && (net.asks.length || (!tree && st.me && Object.keys(st.people).length >= 5 && !st.set.backup)) ? 'more' : null} />, small = kind === 'port' && W < 640, late = ms => (birth ? ms : 0);
  const chrome = st.me && (
    <>
      <Hide off={bare && tab === 'tree'} y={-80} style={[StyleSheet.absoluteFill, { zIndex: 6 }]}>
        {kind !== 'land' && <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: kind === 'desk' ? 84 : 62, backgroundColor: C.bg }} />}
        <View pointerEvents="box-none" style={{ position: 'absolute', left: kind === 'desk' ? 40 : 24, top: kind === 'desk' ? 20 : 10, height: 46, flexDirection: 'row', alignItems: 'center', gap: 26, maxWidth: small ? W - 150 : undefined }}>
          <Rise d={late(900)} y={-40}><Hide off={!!(search && small)} x={-20}><Pressable role="button" disabled={rs.length < 2 || tab !== 'tree'} accessibilityLabel={rs.length > 1 ? `${title}, ganti trah` : title} onPress={() => setMenu(m => !m)} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 }}>{logo}{rs.length > 1 && tab === 'tree' && <Turn deg={menu ? 180 : 0}><Icon n="down" /></Turn>}</Pressable></Hide></Rise>
          {kind === 'desk' && <Rise d={late(1000)} y={-40}>{nav}</Rise>}
        </View>
        <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', top: kind === 'desk' ? 20 : 10, height: 48, flexDirection: 'row', alignItems: 'center', gap: kind === 'desk' ? 12 : 0 }, sTop]}>
          <Rise d={late(950)} y={-40} style={{ flexDirection: 'row' }}>{small && tab === 'tree' && !search && U.order.length > 1 && <Ready n="full" d={320}><Flip k={all || gab}><IconBtn n={all || gab ? 'fit' : 'full'} label={all || gab ? 'Tampilkan garis langsung' : 'Tampilkan seluruh pohon'} onPress={() => { if (gab) { setAll(false); setFold(new Set()); opt({ gabung: false }); } else setAll(a => !a); }} /></Flip></Ready>}{tab !== 'more' && <Search on={search} set={setSearch} q={q} setQ={setQ} max={small ? W - 24 : 300} />}</Rise>
          {kind === 'desk' && can && <Rise d={late(1050)} y={-40}>{plusBtn}</Rise>}
        </Animated.View>
      </Hide>
      {kind === 'port' && <Hide off={noMenu} y={110} style={{ position: 'absolute', zIndex: 7, left: 16, right: 16, bottom: 16, alignItems: 'center' }}><Rise d={late(980)} y={90} style={{ flexDirection: 'row', gap: 10, width: '100%', maxWidth: 460 }}>{nav}{can && plusBtn}</Rise></Hide>}
      {kind === 'land' && <Hide off={noMenu} x={-140} style={{ position: 'absolute', zIndex: 7, left: 10, top: 74 }}><Rise d={late(980)} y={0} x={-90}>{nav}</Rise></Hide>}
      {kind === 'land' && can && <Hide off={noMenu} y={110} style={{ position: 'absolute', zIndex: 7, right: 16, bottom: 16 }}><Rise d={late(980)} y={90}>{plusBtn}</Rise></Hide>}
      {menuUp && <LeaveCtx.Provider value={!menu}><Pressable accessibilityLabel="Tutup" pointerEvents={menu ? 'auto' : 'none'} onPress={() => setMenu(false)} style={[StyleSheet.absoluteFill, { zIndex: 8, cursor: 'auto' }]}><Grow at="left top" from={0.7} style={{ position: 'absolute', left: kind === 'desk' ? 30 : 12, top: kind === 'desk' ? 72 : 62, width: 290, maxHeight: H - 90, backgroundColor: C.surf, borderRadius: 24, padding: 8, boxShadow: `0 0 0 1px ${C.line}, 0 24px 60px rgba(20,30,70,0.18)` }}><ScrollView><T s={14} c={C.grey} style={{ paddingHorizontal: 13, paddingTop: 8, paddingBottom: 6 }}>Pohon dimulai dari</T>{rs.map((r, k) => <Rise key={r} d={k * 40} y={12} ms={420}><Pressable role="menuitem" onPress={() => view(r)} style={{ padding: 13, borderRadius: 17, backgroundColor: r === root ? C.soft : 'transparent' }}><T w={6}>{trahName(st, r)}</T><T s={14} c={C.grey}>{`${units(st, r).order.reduce((a, x) => a + 1 + partners(st, x).length, 0)} orang`}</T></Pressable></Rise>)}<View style={{ height: 1, backgroundColor: C.line, marginHorizontal: 13, marginVertical: 8 }} /><Rise d={rs.length * 40} y={12} ms={420}><View style={{ paddingHorizontal: 13, paddingBottom: 10 }}><Toggle t="Gabung semua trah" on={gab} onChange={v => { setFold(new Set()); if (!v) setAll(true); opt({ gabung: v }); wait(260, () => setMenu(false)); }} /><T s={14} c={C.grey}>Trah lain ikut tampil sebagai cabang di pohon yang sama.</T></View></Rise></ScrollView></Grow></Pressable></LeaveCtx.Provider>}
    </>
  );
  const vert = kind === 'land', panelBox = kind === 'desk' ? { position: 'absolute', right: 0, top: 0, bottom: 0, width: PANEL } : StyleSheet.absoluteFill, dsz = { w: kind === 'desk' ? PANEL : W, h: H };
  const spouse = x => !!U && !!unitOf(U, x) && unitOf(U, x) !== x;
  const tools = lay && U.order.length > 1 ? { off: away || (search && small), ...lay.pill } : null;
  return (
    <View style={{ flex: 1, overflow: CLIP, backgroundColor: starting && !st.me ? C.deep : C.bg }}>
      {st.me && lay && <Depth on={away || (!!form && !form.closing) || pgs.some(p => !p.closing)} style={StyleSheet.absoluteFill} aria-hidden={away || !!form || pgs.length > 0 || !!code}>
        <Page on={tab === 'tree'} side={side('tree')} vertical={vert}><Tree key={tree ? tree.id : 'sini'} coming={coming && coming.where === 'pohon' ? coming.id : null} spots={spots} st={st} U={U} lay={lay} birth={birth} focus={focus.id} focusN={focus.n} pulse={pulse} fold={fold} tools={tools} dimmed={qq && tab === 'tree' ? u => !hit(u.id) && !u.sp.some(hit) : null} onFold={id => setFold(f => { const n = new Set(f); if (!n.delete(id)) n.add(id); return n; })} onBlank={() => { if (search) return setSearch(false); if (U.order.length < 2) return; setBare(b => !b); if (!bare && !told.current) { told.current = true; setToast({ t: 'Menu disembunyikan. Ketuk area kosong lagi untuk menampilkannya.' }); } }} onTurn={F.phone ? turn : null} onOpen={openDet} onAdd={can ? (k, o) => openForm({ id: st.me, kind: k, o }) : null} /></Page>
        <Page on={tab === 'hist'} side={side('hist')} vertical={vert}><History key={'h' + (visit.hist || 0)} st={st} kind={kind} q={tab === 'hist' ? qq.toLowerCase() : ''} toneOf={toneOf} onOpen={openDet} /></Page>
        <Page on={tab === 'more'} side={side('more')} vertical={vert}><More key={'m' + (visit.more || 0)} st={st} kind={kind} pal={pal} phone={F.phone} sensor={canSense()} onSense={sense} opt={opt} onPal={setPal} onBackup={backup} onRestore={restore} onWipe={wipe} net={net} local={local} onShare={shareNow} onPage={openPage} onNew={newTree} /></Page>
        {chrome}
      </Depth>}
      {dets.length > 0 && st.me && <View pointerEvents="box-none" style={[panelBox, { zIndex: 20, overflow: CLIP }]}>{dets.filter(d => st.people[d.id]).map(d => (
        <Reveal key={d.k} origin={d.o} off={off} size={dsz} color={spouse(d.id) ? C.sp : C.deep} closing={d.closing} slide={kind === 'desk'}><Detail st={st} spot={d === det ? hero : null} hide={!!coming && coming.where === 'orang' && coming.id === d.id} ro={!can} onMe={(st.tamu || d.id !== st.me) && !st.people[d.id].dead ? () => iAm(d.id) : null} id={d.id} origin={d.o} kind={kind} spouse={spouse(d.id)} update={update} toast={setToast} onBack={() => closeLayers(1)} onOpen={openDet} onEdit={o => openForm({ id: d.id, edit: true, o })} onAdd={o => openForm({ id: d.id, o, from: C.btn })} onTrah={r => { closeLayers(1); if (tab !== 'tree') go('tree'); wait(kind === 'desk' ? 100 : 560, () => view(r)); }} /></Reveal>))}</View>}
      {form && st.people[form.id] && <View style={[StyleSheet.absoluteFill, { zIndex: 30 }]} pointerEvents={form.closing ? 'none' : 'auto'}><Reveal key={form.k} origin={form.o} off={off0} size={{ w: W, h: H }} color={C.bg} from={form.from} closing={form.closing}><PersonForm st={st} own={own} id={form.id} edit={form.edit} kind0={form.kind} toast={setToast} onBack={() => closeLayers(1)} onSaved={saved} onDeleted={removed} /></Reveal></View>}
      {starting && !tree && (!code || codeOut) && <Start size={{ w: W, h: H }} kind={kind} onDone={begin} onRestore={restore} onOnline={net.on ? o => openPage('akun', o) : null} />}
      {tree && !st.me && <Opening name={tree.name} status={net.status} onRetry={net.refresh} onBack={newTree} />}
      {pgs.map(p => <View key={p.k} style={[StyleSheet.absoluteFill, { zIndex: 60 }]} pointerEvents={p.closing ? 'none' : 'auto'}><Reveal origin={p.o} off={off0} size={{ w: W, h: H }} color={C.bg} closing={p.closing}>
        {p.id === 'siapa' ? st.me && <Who st={st} note={p.note} onBack={() => closeLayers(1)} onPick={async id => { const ok = await iAm(id); if (ok) { closeLayers(1); if (tab !== 'tree') go('tree'); } return ok; }} />
          : p.id === 'akun' ? <Account api={{ ...net.api, signIn: net.signIn }} st={st} session={net.session} tree={tree} status={net.status} trees={net.trees} busy={net.busy} onShare={() => shareNow()} onOpenTree={openTree} onSignOut={async () => { fresh(); await net.signOut(); setToast({ t: 'Kamu sudah keluar. Pohon online bisa dibuka lagi setelah masuk.' }); }} onBack={() => closeLayers(1)} toast={setToast} />
          : !tree ? null : p.id === 'bagi' ? <Share api={net.api} st={st} tree={tree} session={net.session} onBack={async r => { net.recount(); if (r && r.left) { fresh(); await net.leaveTree(true); net.reload(); } else closeLayers(1); }} toast={setToast} />
          : <Changes api={{ ...net.api, undo: async id => { const r = await net.api.undo(id); net.refresh(); return r; } }} st={st} tree={tree} session={net.session} onBack={() => closeLayers(1)} toast={setToast} />}
      </Reveal></View>)}
      {code && <View style={[StyleSheet.absoluteFill, { zIndex: 70 }]} pointerEvents={codeOut ? 'none' : 'auto'}><Reveal off={off0} size={{ w: W, h: H }} color={C.deep} closing={codeOut}><Join api={net.api} code={code} session={net.session} onBack={endInvite} onOpenTree={openTree} toast={setToast} /></Reveal></View>}
      {fly && <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, { zIndex: 45 }]}><Flight key={fly.k} from={fly.from} to={fly.to} gone={fly.gone} ms={FLIGHT} size={fly.to ? fly.to.s : 54}><Avatar p={fly.p} tone={0} s={fly.to ? fly.to.s : 54} />{fly.to && !fly.p.ph && <Grow from={1} d={120} style={{ position: 'absolute' }}><Avatar p={fly.p} tone={fly.to.tone} s={fly.to.s} /></Grow>}</Flight></View>}
      <Toast msg={toast} bottom={kind === 'port' ? 94 : 22} />
    </View>
  );
}
