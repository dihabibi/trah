import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Image, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat } from 'react-native-reanimated';
import { IO, useC } from '../theme';
import { Avatar, Btn, Expand, Icon, IconBtn, Press, Rise, T, to, Ready } from '../ui/kit';
import { shortName } from '../data/kin';
import { describe, photoAfter, rows, undoOf } from '../cloud/history';

const PAGE = 40, W = 640, TONE = [2, 'sp', 1, 3, 0], BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const NOBODY = { n: 'Seseorang', tone: 3 }, two = n => String(n).padStart(2, '0'), clock = d => two(d.getHours()) + '.' + two(d.getMinutes());
export function dayName(d, now = new Date()) {
  const k = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return k === 0 ? 'Hari ini' : k === 1 ? 'Kemarin' : `${d.getDate()} ${BULAN[d.getMonth()]}${d.getFullYear() === now.getFullYear() ? '' : ' ' + d.getFullYear()}`;
}

export default function Changes({ api, st, tree, session, onBack, toast }) {
  const C = useC(), me = session ? session.id : null, [z, setZ] = useState(null), [list, setList] = useState(null), [more, setMore] = useState(true), [err, setErr] = useState(''), [load, setLoad] = useState(false);
  const [team, setTeam] = useState([]), [who, setWho] = useState(null), [open, setOpen] = useState({}), [busy, setBusy] = useState(null), lock = useRef(false), seq = useRef(0), seen = useRef(new Set()), alive = useRef(true), far = useSharedValue(0), scr = useRef(), box = useRef(), pos = useRef(0), net = useRef(api); net.current = api;

  // keep = berapa catatan yang harus tetap termuat saat memuat ulang dari atas, 0 = lanjutkan ke bawah
  const fetchPage = useCallback(async (from, keep = 0, size = PAGE) => {
    const n = ++seq.current, limit = Math.max(size, keep); setLoad(true); setErr('');
    try {
      const l = await net.current.changes(tree.id, from && !keep ? { before: from[from.length - 1].id, limit } : { limit });
      if (!alive.current || n !== seq.current) return; setList(from && !keep ? [...from, ...l] : l); setMore(l.length >= limit);
    } catch (e) { if (alive.current && n === seq.current) setErr(e.message); }
    if (alive.current && n === seq.current) setLoad(false);
  }, [tree.id]);
  useEffect(() => { alive.current = true; setList(null); fetchPage(null); if (net.current.members) net.current.members(tree.id).then(l => alive.current && setTeam(l.filter(m => m.role !== 'view')), () => {}); return () => { alive.current = false; }; }, [fetchPage]);

  const people = useMemo(() => { // siapa saja yang bisa disaring: yang boleh mengubah, ditambah yang pernah mengubah
    const m = new Map(); for (const x of team) m.set(x.user_id, { n: x.name, pid: x.person_id }); for (const c of list || []) if (c.by && !m.has(c.by)) m.set(c.by, { n: c.by_name });
    if (me && m.has(me)) m.get(me).pid = m.get(me).pid || tree.person_id;
    return [...m].map(([id, x], i) => ({ id, me: id === me, n: x.n || 'Seseorang', ph: x.pid && st.people[x.pid] ? st.people[x.pid].ph : null, tone: TONE[i % TONE.length] })).sort((a, b) => b.me - a.me || a.n.localeCompare(b.n));
  }, [team, list, st, me]);
  const by = c => people.find(p => p.id === c.by) || NOBODY, first = p => (p.me ? 'Kamu' : shortName(p.n));
  const shown = useMemo(() => (list || []).filter(c => !who || c.by === who), [list, who]);
  const data = useMemo(() => { const l = []; let d = ''; for (const c of shown) { const t = new Date(c.at), n = dayName(t), top = n !== d; if (top) l.push({ key: 'd' + n + (l.some(y => y.day === n) ? c.id : ''), day: n }); d = n; l.push({ key: `${who || ''}${c.id}`, c, top, time: clock(t) }); } return l; }, [shown, who]);
  // Hasil saringan masih sedikit: teruskan memuat (lebih banyak sekali ambil) sampai layar terisi atau catatannya habis.
  useEffect(() => { if (list && more && !load && !err && shown.length < 12) fetchPage(list, 0, who ? 200 : PAGE); }, [list, more, load, err, shown.length, who]);
  const next = () => { if (list && list.length && more && !load && !err) fetchPage(list); };
  const pick = k => { if (k === who) return; seen.current.clear(); setOpen({}); setWho(k); };

  // Kenapa tidak bisa dibatalkan. Kosong = boleh. Server tetap memeriksa ulang.
  const why = c => {
    if (tree.role !== 'owner' && (tree.role !== 'edit' || c.by !== me)) return `Hanya ${first(by(c))} atau pemilik pohon yang bisa membatalkan ini.`;
    const n = list.slice(0, list.findIndex(x => x.id === c.id)).find(x => x.kind === c.kind && x.ref === c.ref && !x.undone && !undoOf(x));
    return n ? `Setelah ini ${first(by(n)).replace(/^(Kamu|Seseorang)$/, x => x.toLowerCase())} mengubah datanya lagi. Batalkan dulu perubahan yang lebih baru.` : '';
  };
  const undo = async c => {
    if (lock.current) return; lock.current = true; setBusy(c.id);
    try { await api.undo(c.id); toast({ t: undoOf(c) ? 'Perubahannya berlaku lagi' : 'Perubahan dibatalkan' }); if (alive.current) { setOpen(o => ({ ...o, [c.id]: false })); await fetchPage(null, list.length + 5); } } catch (e) { toast({ t: e.message }); }
    lock.current = false; if (alive.current) setBusy(null);
  };

  // Rincian yang terbuka di bawah batas layar digulir naik sampai terlihat.
  const peek = n => n && box.current && box.current.measureInWindow((a, top, b, h) => n.measureInWindow((x, y, w, H) => { const over = y + H - (top + h - 12), room = y - (top + bar + 90); if (H && over > 0 && room > 0) scr.current.scrollToOffset({ offset: pos.current + Math.min(over, room), animated: true }); }));

  const short = z && z.h < 480, bar = short ? 56 : 62, side = z && z.w < 360 ? 18 : 24, lim = { width: '100%', maxWidth: W + 2 * side, alignSelf: 'center', paddingHorizontal: side };
  const sBar = useAnimatedStyle(() => ({ opacity: far.value })), sName = useAnimatedStyle(() => ({ opacity: far.value, transform: [{ translateY: 10 * (1 - far.value) }] })), past = useRef(false);
  const onScroll = e => { pos.current = e.nativeEvent.contentOffset.y; const p = pos.current > (short ? 34 : 44); if (p !== past.current) { past.current = p; far.value = to(p ? 1 : 0, 320); } };
  const none = list && !shown.length && !more && !err;
  const head = (
    <View style={[lim, { paddingTop: bar }]}>
      <Rise d={160}><T d s={short ? 30 : 36} role="heading">Catatan perubahan</T><T c={C.grey} style={{ marginTop: 4 }}>{`Siapa mengubah apa di ${tree.name}. Ketuk untuk melihat rinciannya.`}</T></Rise>
      {people.length > 1 && !(none && !who) && <Rise d={230} style={{ marginHorizontal: -side, marginTop: 14 }}><ScrollView horizontal showsHorizontalScrollIndicator={false} role="radiogroup" aria-label="Saring menurut orang" contentContainerStyle={{ paddingHorizontal: side, gap: 8 }}><Chip t="Semua" on={!who} onPress={() => pick(null)} />{people.map(p => <Chip key={p.id} p={p} t={first(p)} on={who === p.id} onPress={() => pick(p.id)} />)}</ScrollView></Rise>}
    </View>
  );
  const foot = (
    <View style={[lim, { paddingBottom: 48 }]}>
      {err ? <Rise style={{ paddingTop: list && list.length ? 18 : 28, gap: 14, alignItems: 'flex-start' }}><T aria-live="polite">{err}</T><Btn small ghost t="Coba lagi" onPress={() => fetchPage(list && list.length ? list : null)} /></Rise>
        : none ? <Rise d={120}><T c={C.grey} style={{ paddingTop: 24 }}>{tree.role === 'view' ? 'Catatan ini hanya bisa dibuka oleh pemilik pohon dan yang boleh mengubah.' : who ? `Belum ada perubahan dari ${first(people.find(p => p.id === who) || { n: '?' }).replace('Kamu', 'kamu')}.` : 'Belum ada perubahan. Setiap orang yang ditambah, diubah, atau dihapus nanti tercatat di sini, lengkap dengan siapa yang melakukannya.'}</T></Rise>
          : load || more ? <Waiting n={list && shown.length ? 2 : short ? 3 : 6} top={!(list && shown.length)} /> : <T s={14} c={C.grey} style={{ paddingTop: 22, textAlign: 'center' }}>{list.length >= 1000 ? 'Hanya 1000 perubahan terakhir yang disimpan.' : 'Sudah sampai perubahan pertama.'}</T>}
    </View>
  );
  return (
    <View ref={box} style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} onLayout={e => setZ({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {/* windowSize besar: baris yang sudah dimuat tidak dilepas pasang, karena tingginya berubah-ubah dan gulirannya bisa meloncat */}
      {z && <FlatList ref={scr} data={data} keyExtractor={x => x.key} extraData={[open, busy, list, st]} onScroll={onScroll} scrollEventThrottle={32} onEndReached={next} onEndReachedThreshold={0.6} initialNumToRender={14} windowSize={61} keyboardShouldPersistTaps="handled"
        ListHeaderComponent={head} ListFooterComponent={foot} style={{ flex: 1 }} renderItem={({ item: x, index }) => <In id={x.key} seen={seen} d={x.c || index ? 260 + Math.min(index, 10) * 45 : 260} style={lim}>{x.day ? <T d s={25} role="heading" style={{ marginTop: index ? 30 : 26, marginBottom: 4 }}>{x.day}</T>
          : <Row x={x} st={st} p={by(x.c)} name={first(by(x.c))} open={!!open[x.c.id]} busy={busy === x.c.id} list={list} z={z} why={why} onPress={() => setOpen(o => ({ ...o, [x.c.id]: !o[x.c.id] }))} onUndo={() => undo(x.c)} peek={peek} />}</In>} />}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: bar, backgroundColor: C.bg, borderBottomWidth: 1, borderColor: C.line }, sBar]} />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 10, right: 24, top: (bar - 44) / 2, height: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Ready n="back"><IconBtn n="back" label="Kembali" onPress={onBack} /></Ready><Animated.View pointerEvents="none" aria-hidden style={[{ flexShrink: 1 }, sName]}><T d s={21} numberOfLines={1}>Catatan perubahan</T></Animated.View></View>
    </View>
  );
}

// Muncul naik sekali saja. Baris yang dipasang ulang oleh daftar saat digulir balik tidak beranimasi lagi.
function In({ id, seen, d, style, children }) {
  const [fresh] = useState(() => !seen.current.has(id)); useEffect(() => { seen.current.add(id); }, []);
  return fresh ? <Rise d={d} y={26} style={style}>{children}</Rise> : <View style={style}>{children}</View>;
}

function Chip({ t, p, on, onPress }) {
  const C = useC(), v = useSharedValue(on ? 1 : 0), a = useAnimatedStyle(() => ({ opacity: v.value })); useEffect(() => { v.value = to(on ? 1 : 0, 420); }, [on]);
  return (
    <Press role="radio" aria-checked={on} onPress={onPress} style={{ height: 44, borderRadius: 22, backgroundColor: C.soft, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: p ? 7 : 18, paddingRight: 18 }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.btn }, a]} />{p && <Avatar p={p} tone={p.tone} s={30} gap={on ? 1.5 : 0} gapColor={C.btnt} />}<T w={6} s={15} c={on ? C.btnt : C.ink} numberOfLines={1} style={{ maxWidth: 160 }}>{t}</T>
    </Press>
  );
}

// Baris yang sudah terbuka saat dipasang ulang oleh daftar langsung setinggi isinya, supaya gulirannya tidak meloncat.
const SIGN = { add: 'plus', edit: 'edit', delete: 'x', restore: 'back' };
const Row = memo(function Row({ x, st, p, name, open, busy, list, z, why, onPress, onUndo, peek }) {
  const C = useC(), narrow = z.w < 360, { c } = x, w = useMemo(() => describe({ ...c, by_name: name }, st), [c, st, name]), v = useSharedValue(open ? 1 : 0), [show, setShow] = useState(open), body = useRef(), born = useRef(open), del = c.op === 'delete' && !undoOf(c);
  useEffect(() => { v.value = to(open ? 1 : 0, 420); if (open) setShow(true); else born.current = false; const t = setTimeout(() => { if (!open) setShow(false); else if (!born.current) peek(body.current); }, open ? 330 : 540); return () => clearTimeout(t); }, [open]);
  const arrow = useAnimatedStyle(() => ({ transform: [{ rotate: `${180 * v.value}deg` }] })), dim = { opacity: c.undone ? 0.5 : 1 }, no = show && !c.undone ? why(c) : '';
  const inside = show && (
    <View ref={body} collapsable={false} style={{ paddingBottom: 16, paddingLeft: narrow ? 0 : 54, gap: 12 }}>
      <Compare c={c} st={st} list={list} />
      {!c.undone && (no ? <T s={14.5} c={C.grey}>{no}</T> : <Btn small ghost disabled={busy} t={busy ? 'Membatalkan...' : undoOf(c) ? 'Batalkan pembatalan ini' : 'Batalkan perubahan ini'} onPress={onUndo} outer={{ alignSelf: narrow ? 'stretch' : 'flex-start' }} style={{ opacity: busy ? 0.6 : 1 }} />)}
    </View>
  );
  return (
    <View style={{ borderTopWidth: x.top ? 0 : 1, borderColor: C.line }}>
      <Press scale={0.985} aria-expanded={open} accessibilityLabel={`${w.title}. ${w.detail ? w.detail + '. ' : ''}Jam ${x.time}${c.undone ? '. Sudah dibatalkan' : ''}`} onPress={onPress} style={{ flexDirection: 'row', gap: 12, paddingVertical: 13, minHeight: 68 }}>
        <View style={dim}><Avatar p={p} tone={p.tone} s={42} /><View style={{ position: 'absolute', left: 26, top: 26, width: 21, height: 21, borderRadius: 11, borderWidth: 2, borderColor: C.bg, backgroundColor: del ? C.danger : C.btn, alignItems: 'center', justifyContent: 'center' }}><Icon n={undoOf(c) ? 'back' : SIGN[c.op]} s={11} w={3} c={del ? C.bg : C.btnt} /></View></View>
        <View style={{ flex: 1, minWidth: 0 }}><View style={dim}><T w={6} s={15.5}>{w.title}</T>{!!w.detail && <T s={14.5} c={C.grey} numberOfLines={open ? undefined : 2}>{w.detail}</T>}</View>{c.undone && <T w={5} s={14} c={C.acct} style={{ marginTop: 2 }}>Sudah dibatalkan</T>}</View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}><T s={14} c={C.grey} style={{ lineHeight: 22 }}>{x.time}</T><Animated.View style={arrow}><Icon n="down" s={20} c={C.grey} /></Animated.View></View>
      </Press>
      {born.current && open ? inside : <Expand open={open}>{inside}</Expand>}
    </View>
  );
}, (a, b) => ['x', 'st', 'p', 'name', 'open', 'busy', 'list', 'z'].every(k => a[k] === b[k])); // fungsinya cukup yang dibuat bersama data itu

/* ---------- Rincian: sebelum dan sesudah berdampingan, atau satu kolom untuk data yang ditambah dan dihapus ---------- */
function Compare({ c, st, list }) {
  const C = useC(), l = useMemo(() => rows(c, st), [c, st]), both = c.op === 'edit';
  const val = (d, k) => {
    const v = d[k], long = d.long && d.long[k === 'a' ? 0 : 1];
    if (d.k === 'ph' && v) { const src = k === 'a' ? d.src || (c.op === 'delete' ? photoAfter(c, list, st) : null) : photoAfter(c, list, st); return src ? <Image source={{ uri: src }} accessibilityLabel={k === 'a' ? 'Foto sebelumnya' : 'Foto sesudahnya'} style={{ width: 60, height: 60, borderRadius: 30, marginTop: 3 }} /> : <T s={15}>Ada fotonya</T>; }
    return <><T s={15} w={both && k === 'b' && v ? 6 : undefined} c={v ? C.ink : C.grey}>{v || (d.k === 'pu' && d[k === 'a' ? 'was' : 'is'] ? 'Sudah tidak ada di pohon' : d.k === 'd' ? 'Masih hidup' : 'Belum diisi')}</T>{!!long && <T s={14} c={C.grey} style={{ marginTop: 2 }}>{long}</T>}</>;
  };
  if (!l.length) return <T s={14.5} c={C.grey}>Tidak ada rincian yang bisa ditampilkan.</T>;
  return (
    <View style={{ backgroundColor: C.surf, borderRadius: 18, borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 4 }}>
      {both && <View style={{ flexDirection: 'row', gap: 14, paddingTop: 9 }}>{['Sebelum', 'Sesudah'].map(t => <T key={t} d s={18} style={{ flex: 1 }}>{t}</T>)}</View>}
      {l.map((d, i) => <View key={d.k} style={[{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: C.line }, !both && { flexDirection: 'row', gap: 14 }]}>
        <T s={13.5} c={C.grey} style={both ? { marginBottom: 2 } : { width: 104, lineHeight: 21 }}>{d.label}</T>
        {both ? <View style={{ flexDirection: 'row', gap: 14 }}><View style={{ flex: 1, minWidth: 0 }}>{val(d, 'a')}</View><View style={{ flex: 1, minWidth: 0 }}>{val(d, 'b')}</View></View> : <View style={{ flex: 1, minWidth: 0 }}>{val(d, d.b == null ? 'a' : 'b')}</View>}
      </View>)}
    </View>
  );
}

/* ---------- Bayangan baris saat memuat ---------- */
function Waiting({ n, top }) {
  const C = useC(), v = useSharedValue(0.45), a = useAnimatedStyle(() => ({ opacity: v.value })); useEffect(() => { v.value = withDelay(120, withRepeat(to(1, 850, IO), -1, true), ReduceMotion.System); }, []);
  const b = (w, h, s) => <View style={[{ width: w, height: h, borderRadius: h / 2, backgroundColor: C.soft }, s]} />;
  return <Animated.View role="progressbar" accessibilityLabel="Memuat catatan" style={[{ paddingTop: top ? 28 : 6 }, a]}>{top && b(120, 24, { marginBottom: 12 })}{Array.from({ length: n }, (_, i) => <View key={i} style={{ flexDirection: 'row', gap: 12, paddingVertical: 14 }}>{b(42, 42)}<View style={{ flex: 1, gap: 9, paddingTop: 4 }}>{b(['72%', '58%', '80%'][i % 3], 14)}{b(['44%', '62%', '36%'][i % 3], 12)}</View></View>)}</Animated.View>;
}
