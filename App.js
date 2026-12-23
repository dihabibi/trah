import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay } from 'react-native-reanimated';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { DEFAULT_PALETTE, FONTS, palettes, ThemeCtx, useC } from './src/theme';
import { StoreProvider, useStore } from './src/store';
import { emptyState, newId, parseBackup, partners, rootOf, roots, shortName, trahName, unitOf, units } from './src/data/kin';
import { closeLayers, layerCount, openLayer } from './src/ui/back';
import { readBackup, saveBackup } from './src/ui/backup';
import { Icon, IconBtn, originOf, Press, CLIP, Reveal, Rise, T, Toast, to } from './src/ui/kit';
import { layout } from './src/tree/layout';
import Tree from './src/tree/Tree';
import Start from './src/screens/Start';
import Detail from './src/screens/Detail';
import PersonForm from './src/screens/PersonForm';
import { History, More } from './src/screens/Pages';

const web = Platform.OS === 'web', TABS = [['tree', 'Pohon'], ['hist', 'Riwayat'], ['more', 'Lainnya']], PANEL = 390;

export default function App() {
  const [fonts, err] = useFonts(FONTS), msg = useRef(null);
  if (!fonts && !err) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><StoreProvider onError={() => msg.current && msg.current({ t: 'Tempat penyimpanan penuh, perubahan terakhir belum tersimpan. Kurangi foto atau simpan cadangan.' })}><Themed msg={msg} /></StoreProvider></SafeAreaProvider></GestureHandlerRootView>;
}
function Themed({ msg }) {
  const { st } = useStore(), k = palettes[st.set.pal] ? st.set.pal : DEFAULT_PALETTE, C = palettes[k];
  useEffect(() => { if (web) { document.body.style.backgroundColor = C.bg; document.documentElement.style.colorScheme = C.dark ? 'dark' : 'light'; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = st.me ? C.bg : C.deep; } }, [k, !st.me]);
  return <ThemeCtx.Provider value={C}><StatusBar style={C.dark || !st.me ? 'light' : 'dark'} /><Main pal={k} msg={msg} /></ThemeCtx.Provider>;
}

// Ukuran layar. Keyboard HP yang muncul tidak dianggap sebagai layar yang berputar.
function useSize() {
  const w = useWindowDimensions(), i = useSafeAreaInsets(), keep = useRef(null), W = w.width - i.left - i.right, H = w.height - i.top - i.bottom, a = web && typeof document !== 'undefined' && document.activeElement;
  if (!keep.current || keep.current.w !== W || H > keep.current.h || !(a && /INPUT|TEXTAREA/.test(a.tagName))) keep.current = { w: W, h: H };
  return { ...keep.current, i };
}

function Page({ on, dir, vertical, children }) {
  const v = useSharedValue(on ? 1 : 0), s = useSharedValue(0), [show, setShow] = useState(on), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (on) { setShow(true); s.value = dir * 72; v.value = 0; v.value = withDelay(80, to(1, 520), ReduceMotion.System); s.value = withDelay(80, to(0, 620), ReduceMotion.System); return; }
    v.value = to(0, 240); s.value = to(-dir * 56, 280); const t = setTimeout(() => setShow(false), 300); return () => clearTimeout(t);
  }, [on]);
  const a = useAnimatedStyle(() => ({ opacity: v.value, transform: [vertical ? { translateY: s.value } : { translateX: s.value }] }), [vertical]);
  return <Animated.View pointerEvents={on ? 'auto' : 'none'} aria-hidden={!on} style={[StyleSheet.absoluteFill, a, !show && { display: 'none' }]}>{children}</Animated.View>;
}

function Nav({ tab, go, kind, w }) {
  const C = useC(), [r, setR] = useState({}), x = useSharedValue(0), y = useSharedValue(0), ww = useSharedValue(0), h = useSharedValue(0), c = r[tab], ready = useRef(false);
  useEffect(() => { if (!c) return; const f = ready.current ? v => to(v, 600) : v => v; x.value = f(c.x); y.value = f(c.y); ww.value = f(c.width); h.value = f(c.height); ready.current = true; }, [c]);
  const a = useAnimatedStyle(() => ({ width: ww.value, height: h.value, transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const st = kind === 'port' ? { flex: 1, height: 62, borderRadius: 31, padding: 6, backgroundColor: C.surf, boxShadow: `0 0 0 1px ${C.line}, 0 10px 30px rgba(20,30,70,0.10)` } : kind === 'desk' ? { height: 48, width: 330 } : { width: 108, height: 150, flexDirection: 'column' };
  return (
    <View role="navigation" style={[{ flexDirection: 'row' }, st]}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, borderRadius: 25, backgroundColor: C.soft }, a]} />
      {TABS.map(([k, t]) => <Pressable key={k} role="tab" aria-selected={k === tab} onLayout={e => { const l = e.nativeEvent.layout; setR(q => ({ ...q, [k]: l })); }} onPress={() => go(k)} style={{ flex: 1, alignItems: kind === 'land' ? 'flex-start' : 'center', paddingLeft: kind === 'land' ? 14 : 0, justifyContent: 'center' }}><T w={6} s={kind === 'desk' ? 16 : 14.5} c={k === tab ? C.ink : C.grey}>{t}</T></Pressable>)}
    </View>
  );
}

function Search({ on, set, q, setQ, max }) {
  const C = useC(), v = useSharedValue(0), inp = useRef(); useEffect(() => { v.value = to(on ? 1 : 0, 550); if (on) setTimeout(() => inp.current && inp.current.focus(), 60); else if (inp.current) inp.current.blur(); }, [on]);
  const a = useAnimatedStyle(() => ({ width: 46 + (max - 46) * v.value }), [max]), b = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View style={[{ height: 46, borderRadius: 23, overflow: 'hidden' }, a]}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 23, backgroundColor: C.surf, borderWidth: 1.6, borderColor: C.acc }, b]} />
      {on && <TextInput ref={inp} value={q} onChangeText={setQ} placeholder="Cari nama" aria-label="Cari nama" placeholderTextColor={C.grey} autoCorrect={false} style={[{ position: 'absolute', left: 18, right: 46, top: 0, height: 46, fontFamily: 'Ins', fontSize: 17, color: C.ink }, web && { outlineStyle: 'none', outlineWidth: 0 }]} />}
      <View style={{ position: 'absolute', right: 1, top: 1 }}><IconBtn n={on ? 'x' : 'search'} label={on ? 'Tutup pencarian' : 'Cari'} onPress={() => { set(!on); setQ(''); }} /></View>
    </Animated.View>
  );
}

function Main({ pal, msg }) {
  const { st, update } = useStore(), C = useC(), { w: W, h: H, i } = useSize(), kind = W >= 900 && H >= 560 ? 'desk' : W > H && H < 560 ? 'land' : 'port';
  const [tab, setTab] = useState('tree'), [dir, setDir] = useState(1), [visit, setVisit] = useState(0), [all, setAll] = useState(false), [search, setSearch] = useState(false), [q, setQ] = useState(''), [birth, setBirth] = useState(null), [starting, setStarting] = useState(!st.me);
  const [dets, setDets] = useState([]), [form, setForm] = useState(null), [focus, setFocus] = useState(null), [pulse, setPulse] = useState(null), [toast, setToast] = useState(null), [menu, setMenu] = useState(false), plus = useRef(), key = useRef(0);
  msg.current = setToast;
  const live = dets.filter(d => !d.closing), det = live[live.length - 1], panel = kind === 'desk' && !!det, away = kind !== 'desk' && !!det;
  const root = st.me ? rootOf(st) : null, U = useMemo(() => (root ? units(st, root) : null), [st, root]), rs = useMemo(() => (st.me ? roots(st) : []), [st]), wide = kind !== 'port' || all || W >= 640;
  const lay = useMemo(() => {
    if (!U) return null;
    const box = kind === 'desk' ? { l: 44, t: 96, r: W - 44 - (panel ? PANEL : 0), b: H - 20 } : kind === 'land' ? { l: 138, t: 8, r: W - 24, b: H - 8 } : { l: 22, t: 70, r: W - 22, b: H - 92 };
    return layout(st, U, { box, wide });
  }, [st, U, kind, W, H, panel, wide]);
  const hit = x => st.people[x].n.toLowerCase().includes(q.trim().toLowerCase()), qq = q.trim();
  const found = qq && U && U.order.find(x => hit(x) || U.map[x].sp.some(hit));
  const toneOf = x => { if (!U) return 2; const u = unitOf(U, x); if (!u) return x === st.me ? 2 : 'sp'; if (u !== x) return 'sp'; return Math.max(0, Math.min(3, U.map[u].g - U.map[unitOf(U, st.me) || U.order[0]].g + 2)); };

  const go = k => { if (k === tab) return; const f = a => TABS.findIndex(t => t[0] === a); setDir(f(k) > f(tab) ? 1 : -1); setTab(k); setVisit(v => v + 1); setSearch(false); setQ(''); };
  /* ---- lapisan: detail dan form ---- */
  const off = kind === 'desk' ? { x: W - PANEL + i.left, y: i.top } : { x: i.left, y: i.top };
  const shutDet = useCallback(() => { setDets(l => l.map(d => ({ ...d, closing: d.closing || true }))); setTimeout(() => setDets(l => l.filter(d => !d.closing)), 660); }, []);
  const openDet = (id, o) => { const k = ++key.current; setToast(null); setDets(l => [...l, { k, id, o }]); if (!det) openLayer(shutDet); else setTimeout(() => setDets(l => l.filter(d => d.k >= k || d.closing)), 760); };
  const shutForm = useCallback(() => { setForm(f => f && { ...f, closing: true }); setTimeout(() => setForm(f => (f && f.closing ? null : f)), 660); }, []);
  const openForm = f => { setToast(null); setForm({ ...f, k: ++key.current }); openLayer(shutForm); };
  const saved = (s, id, isNew) => {
    const nU = units(s, rootOf(s)); if (!unitOf(nU, id)) s = { ...s, view: id }; // orangnya ada di trah lain, jadi pindah ke sana
    update(s); if (isNew) setDets([]); closeLayers(isNew ? layerCount() : 1); if (!isNew) { setToast({ t: 'Perubahan disimpan' }); return; }
    if (tab !== 'tree') go('tree'); const n2 = units(s, rootOf(s)), un = unitOf(n2, id); if (un && !wide && !layout(s, n2, { box: lay.box, wide }).T[un].op) setAll(true);
    setTimeout(() => { setFocus(un); setPulse(id); setToast({ t: `${shortName(s.people[id].n)} masuk ke pohon keluarga` }); }, 480); setTimeout(() => setPulse(p => (p === id ? null : p)), 3200);
  };
  const removed = (s, n) => { const old = st; update(s); closeLayers(layerCount()); setToast({ t: `${n} dihapus dari pohon`, act: { t: 'Urungkan', f: () => update(old) } }); };
  const restore = async () => {
    try {
      const t = await readBackup(); if (t == null) return; const s = parseBackup(t); if (!s) return setToast({ t: 'File ini bukan cadangan Trah.' });
      const old = st; s.set.pal = s.set.pal || old.set.pal; update(s); setStarting(false); if (tab !== 'tree') go('tree'); setToast({ t: `${Object.keys(s.people).length} orang dipulihkan`, act: old.me ? { t: 'Urungkan', f: () => update(old) } : null });
    } catch { setToast({ t: 'File tidak bisa dibaca.' }); }
  };
  const backup = async () => { try { await saveBackup(st); update(s => ({ ...s, set: { ...s.set, backup: Date.now() } })); setToast({ t: 'File cadangan dibuat. Cek folder unduhan.' }); } catch { setToast({ t: 'Cadangan belum tersimpan. Coba lagi.' }); } };
  const wipe = () => { const old = st; closeLayers(layerCount()); update({ ...emptyState(), set: { ...emptyState().set, pal: st.set.pal } }); setBirth(null); setTab('tree'); setAll(false); setStarting(true); setToast({ t: 'Semua data dihapus', act: { t: 'Urungkan', f: () => { update(old); setStarting(false); } } }); };
  const begin = (name, o) => { const id = newId(); setBirth({ x: o.x - i.left, y: o.y - i.top }); update(s => ({ ...s, me: id, people: { [id]: { id, n: name.replace(/\s+/g, ' '), g: null, b: null, dead: false, d: null, pl: '', ph: null, pu: null, s: [], at: Date.now() } }, unions: {} })); setTimeout(() => setStarting(false), 60); if (web && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); };
  const setPal = k => { if (web) { const e = document.documentElement; e.classList.add('th'); setTimeout(() => e.classList.remove('th'), 800); } update(s => ({ ...s, set: { ...s.set, pal: k } })); };
  const view = r => { setMenu(false); setFocus(null); update(s => ({ ...s, view: r })); };

  const hide = useSharedValue(0); useEffect(() => { hide.value = to(away ? 1 : 0, 520); }, [away]);
  const sNav = useAnimatedStyle(() => ({ opacity: 1 - hide.value, transform: [kind === 'land' ? { translateX: -140 * hide.value } : { translateY: 110 * hide.value }] }), [kind]), sPlus = useAnimatedStyle(() => ({ opacity: 1 - hide.value, transform: [{ translateY: 110 * hide.value }] }));
  const pn = useSharedValue(0); useEffect(() => { pn.value = to(panel ? 1 : 0, 700); }, [panel]);
  const sTop = useAnimatedStyle(() => ({ right: (kind === 'desk' ? 40 + PANEL * pn.value : 12) }), [kind]);
  const plusBtn = <Press ref={plus} accessibilityLabel="Tambah keluarga" onPress={() => originOf(plus, o => openForm({ id: st.me, o }))} style={{ height: kind === 'desk' ? 48 : 62, width: kind === 'desk' ? undefined : 62, borderRadius: 31, paddingLeft: kind === 'desk' ? 15 : 0, paddingRight: kind === 'desk' ? 22 : 0, backgroundColor: C.btn, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}><Icon n="plus" s={kind === 'desk' ? 22 : 27} c={C.btnt} />{kind === 'desk' && <T w={6} c={C.btnt}>Tambah keluarga</T>}</Press>;
  const title = tab === 'tree' && st.me && root !== st.me ? trahName(st, root) : 'Trah', logo = <Rise key={title} y={10} ms={420}><T d s={kind === 'land' ? 24 : kind === 'desk' ? 32 : 28} numberOfLines={1}>{kind === 'land' ? 'Trah' : title}</T></Rise>;
  const chrome = st.me && (
    <>
      {kind !== 'land' && <View pointerEvents="none" style={{ position: 'absolute', zIndex: 5, left: 0, right: 0, top: 0, height: kind === 'desk' ? 84 : 62, backgroundColor: C.bg, opacity: 0.93 }} />}
      <View pointerEvents="box-none" style={{ position: 'absolute', zIndex: 6, left: kind === 'desk' ? 40 : 24, top: kind === 'desk' ? 20 : 10, height: 46, flexDirection: 'row', alignItems: 'center', gap: 26, maxWidth: kind === 'port' ? W - 150 : undefined }}>
        <Rise d={birth ? 900 : 0} y={-40} style={{ opacity: 1 }}><Pressable role="button" disabled={rs.length < 2 || tab !== 'tree'} accessibilityLabel={rs.length > 1 ? `${title}, ganti trah` : title} onPress={() => setMenu(m => !m)} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, opacity: search && kind === 'port' ? 0 : 1 }}>{logo}{rs.length > 1 && tab === 'tree' && <Icon n="down" />}</Pressable></Rise>
        {kind === 'desk' && <Rise d={birth ? 1000 : 0} y={-40}><Nav tab={tab} go={go} kind={kind} /></Rise>}
      </View>
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', zIndex: 7, top: kind === 'desk' ? 20 : 10, height: 48, flexDirection: 'row', alignItems: 'center', gap: kind === 'desk' ? 12 : 0 }, sTop]}>
        <Rise d={birth ? 950 : 0} y={-40} style={{ flexDirection: 'row' }}>{kind === 'port' && W < 640 && tab === 'tree' && !search && U.order.length > 1 && <IconBtn n={all ? 'fit' : 'full'} label={all ? 'Tampilkan garis langsung' : 'Tampilkan seluruh pohon'} onPress={() => { setAll(a => !a); setFocus(null); }} />}{tab !== 'more' && <Search on={search} set={setSearch} q={q} setQ={setQ} max={kind === 'port' ? W - 24 : 300} />}</Rise>
        {kind === 'desk' && <Rise d={birth ? 1050 : 0} y={-40}>{plusBtn}</Rise>}
      </Animated.View>
      {kind === 'port' && <Rise d={birth ? 980 : 0} y={90} style={{ position: 'absolute', zIndex: 7, left: 16, right: 16, bottom: 16, alignItems: 'center' }}><Animated.View pointerEvents={away ? 'none' : 'auto'} style={[{ flexDirection: 'row', gap: 10, width: '100%', maxWidth: 460 }, sNav]}><Nav tab={tab} go={go} kind={kind} />{plusBtn}</Animated.View></Rise>}
      {kind === 'land' && <><Animated.View style={[{ position: 'absolute', zIndex: 7, left: 10, top: 74 }, sNav]}><Nav tab={tab} go={go} kind={kind} /></Animated.View><Animated.View style={[{ position: 'absolute', zIndex: 7, right: 16, bottom: 16 }, sPlus]}>{plusBtn}</Animated.View></>}
      {menu && <Pressable accessibilityLabel="Tutup" onPress={() => setMenu(false)} style={[StyleSheet.absoluteFill, { zIndex: 8 }]}><Rise y={-14} ms={420} style={{ position: 'absolute', left: kind === 'desk' ? 30 : 12, top: 64, width: 290, backgroundColor: C.surf, borderRadius: 24, padding: 8, boxShadow: `0 0 0 1px ${C.line}, 0 24px 60px rgba(20,30,70,0.18)` }}>{rs.map((r, k) => <Rise key={r} d={k * 40} y={12} ms={420}><Pressable role="menuitem" onPress={() => view(r)} style={{ padding: 13, borderRadius: 17, backgroundColor: r === root ? C.soft : 'transparent' }}><T w={6}>{trahName(st, r)}</T><T s={14} c={C.grey}>{`${units(st, r).order.reduce((a, x) => a + 1 + partners(st, x).length, 0)} orang`}</T></Pressable></Rise>)}</Rise></Pressable>}
    </>
  );
  const vert = kind === 'land', panelBox = kind === 'desk' ? { position: 'absolute', right: 0, top: 0, bottom: 0, width: PANEL } : StyleSheet.absoluteFill, dsz = { w: kind === 'desk' ? PANEL : W, h: H };
  const spouse = x => !!U && !!unitOf(U, x) && unitOf(U, x) !== x;
  return (
    <View style={{ flex: 1, backgroundColor: starting ? C.deep : C.bg, paddingTop: i.top, paddingBottom: i.bottom, paddingLeft: i.left, paddingRight: i.right }}>
      <View style={{ flex: 1, overflow: CLIP, backgroundColor: C.bg }}>
        {st.me && lay && <View style={StyleSheet.absoluteFill} aria-hidden={away || !!form}>
          <Page on={tab === 'tree'} dir={tab === 'tree' ? -1 : -dir * -1} vertical={vert}><Tree st={st} U={U} lay={lay} birth={birth} focus={found || focus} pulse={pulse} dimmed={qq && tab === 'tree' ? u => !hit(u.id) && !u.sp.some(hit) : null} onOpen={openDet} onAdd={(k, o) => openForm({ id: st.me, kind: k, o })} /></Page>
          <Page on={tab === 'hist'} dir={dir} vertical={vert}><History key={'h' + (tab === 'hist' ? visit : '')} st={st} kind={kind} q={tab === 'hist' ? qq.toLowerCase() : ''} toneOf={toneOf} onOpen={openDet} /></Page>
          <Page on={tab === 'more'} dir={dir} vertical={vert}><More key={'m' + (tab === 'more' ? visit : '')} st={st} kind={kind} pal={pal} onPal={setPal} onBackup={backup} onRestore={restore} onWipe={wipe} onIstilah={v => update(s => ({ ...s, set: { ...s.set, istilah: v } }))} /></Page>
          {chrome}
        </View>}
        {dets.length > 0 && st.me && <View pointerEvents="box-none" style={[panelBox, { zIndex: 20, overflow: CLIP }]}>{dets.filter(d => st.people[d.id]).map(d => (
          <Reveal key={d.k} origin={d.o} off={off} size={dsz} color={spouse(d.id) ? C.sp : C.deep} closing={d.closing} slide={kind === 'desk'}><Detail st={st} id={d.id} kind={kind} spouse={spouse(d.id)} update={update} closing={d.closing} toast={setToast} onBack={() => closeLayers(1)} onOpen={openDet} onEdit={o => openForm({ id: d.id, edit: true, o })} onAdd={o => openForm({ id: d.id, o })} onTrah={r => { closeLayers(1); if (tab !== 'tree') go('tree'); setTimeout(() => view(r), kind === 'desk' ? 100 : 560); }} /></Reveal>))}</View>}
        {form && st.people[form.id] && <View style={[StyleSheet.absoluteFill, { zIndex: 30 }]} pointerEvents={form.closing ? 'none' : 'auto'}><Reveal key={form.k} origin={form.o} off={{ x: i.left, y: i.top }} size={{ w: W, h: H }} color={C.bg} closing={form.closing}><PersonForm st={st} id={form.id} edit={form.edit} kind0={form.kind} toast={setToast} onBack={() => closeLayers(1)} onSaved={saved} onDeleted={removed} /></Reveal></View>}
        {starting && <Start size={{ w: W, h: H }} kind={kind} onDone={begin} onRestore={restore} />}
        <Toast msg={toast} bottom={kind === 'port' ? 94 : 22} />
      </View>
    </View>
  );
}
