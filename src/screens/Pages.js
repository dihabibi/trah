import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withSequence } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { IO, palettes, useC } from '../theme';
import { Avatar, Btn, originOf, Press, Rise, Seg, T, to } from '../ui/kit';
import { history } from '../data/kin';

const pad = k => ({ paddingTop: k === 'port' ? 72 : k === 'desk' ? 112 : 18, paddingBottom: k === 'port' ? 116 : 40, paddingLeft: k === 'land' ? 142 : 24, paddingRight: k === 'land' ? 92 : 24 });
const Wrap = ({ kind, w = 620, children }) => <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={pad(kind)}><View style={{ width: '100%', maxWidth: w, alignSelf: 'center' }}>{children}</View></ScrollView>;

export function History({ st, kind, q, toneOf, onOpen }) {
  const C = useC(), refs = useRef({}), all = history(st), l = q ? all.filter(e => (e.t + ' ' + e.x + ' ' + e.y + ' ' + e.who.map(i => st.people[i].n).join(' ')).toLowerCase().includes(q)) : all;
  return (
    <Wrap kind={kind}>
      <T d s={36} role="heading" style={{ marginBottom: 6 }}>Riwayat</T>
      {!l.length && <T c={C.grey} style={{ paddingVertical: 12 }}>{q ? 'Tidak ada yang cocok.' : 'Belum ada riwayat. Isi tahun lahir atau tambahkan cerita di halaman orangnya, nanti muncul di sini urut tahun.'}</T>}
      {l.map((e, i) => (
        <Rise key={e.key} d={120 + Math.min(i, 12) * 45} y={30}><Press scale={0.98} ref={r => { refs.current[e.key] = r; }} onPress={() => originOf(refs.current['a' + e.key], o => onOpen(e.who[0], o))} style={{ flexDirection: 'row', gap: 10, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderColor: C.line, alignItems: 'flex-start' }}>
          <T d s={25} c={C.acct} style={{ width: 72, lineHeight: 28 }}>{e.y}</T><View style={{ flex: 1 }}><T w={6}>{e.t}</T>{!!e.x && <T s={14.5} c={C.grey}>{e.x}</T>}</View>
          <View ref={r => { refs.current['a' + e.key] = r; }} collapsable={false} style={{ flexDirection: 'row-reverse' }}>{[...e.who].reverse().map((x, j, a) => <Avatar key={x} p={st.people[x]} tone={toneOf(x)} s={34} gap={2.5} style={j < a.length - 1 ? { marginLeft: -7 } : null} />)}</View>
        </Press></Rise>))}
    </Wrap>
  );
}

const ACircle = Animated.createAnimatedComponent(Circle), LEN = 2 * Math.PI * 99;
function Ring({ n, go }) {
  const C = useC(), v = useSharedValue(0), [c, setC] = useState(0);
  useEffect(() => { let r, t0; const f = t => { t0 = t0 || t; const q = Math.min(1, (t - t0) / 900); setC(Math.round(n * (1 - (1 - q) ** 3))); if (q < 1) r = requestAnimationFrame(f); }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r); }, [n]);
  useEffect(() => { if (go) v.value = withSequence(to(0, 1), to(1, 1300, IO)); }, [go]);
  const a = useAnimatedProps(() => ({ strokeDashoffset: LEN * (1 - v.value), strokeOpacity: v.value > 0.005 ? 1 : 0 }));
  return <View style={{ width: 170, height: 170, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginVertical: 18 }}><Svg width={170} height={170} viewBox="0 0 210 210" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}><Circle cx={105} cy={105} r={99} fill="none" stroke={C.line} strokeWidth={2.4} /><ACircle cx={105} cy={105} r={99} fill="none" stroke={C.acc} strokeWidth={5} strokeLinecap="round" strokeDasharray={[LEN, LEN]} animatedProps={a} /></Svg><T d s={46}>{c}</T><T s={15} c={C.grey}>orang</T></View>;
}
export function More({ st, kind, pal, onPal, onBackup, onRestore, onWipe, onIstilah }) {
  const C = useC(), [go, setGo] = useState(0), [sure, setSure] = useState(false), b = st.set.backup, H = p => <T d s={25} role="heading" style={{ marginTop: 34, marginBottom: 10 }} {...p} />;
  useEffect(() => { if (sure) { const t = setTimeout(() => setSure(false), 5000); return () => clearTimeout(t); } }, [sure]);
  return (
    <Wrap kind={kind} w={480}>
      <T d s={36} role="heading">Lainnya</T>
      <Rise d={80}><H style={{ marginTop: 18, marginBottom: 4 }}>Cadangan</H><T c={C.grey}>Data hanya ada di perangkat ini. Simpan cadangan sesekali supaya aman, atau untuk memindahkannya ke HP atau laptop lain.</T></Rise>
      <Rise d={140}><Ring n={Object.keys(st.people).length} go={go} /></Rise>
      <Rise d={200} style={{ gap: 10 }}><Btn t="Simpan cadangan" onPress={() => { setGo(x => x + 1); setTimeout(onBackup, 700); }} /><Btn ghost t="Pulihkan dari cadangan" onPress={onRestore} /><T s={14} c={C.grey} style={{ textAlign: 'center' }}>{b ? 'Terakhir disimpan ' + new Date(b).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : 'Belum pernah disimpan.'}</T></Rise>
      <Rise d={260}><H>Warna</H>
        <View role="radiogroup" aria-label="Warna" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{Object.entries(palettes).map(([k, p]) => (
          <Pressable key={k} role="radio" aria-checked={k === pal} onPress={() => onPal(k)} style={{ flexGrow: 1, flexBasis: 150, borderRadius: 20, backgroundColor: p.bg, borderWidth: 2, borderColor: k === pal ? C.acc : C.line, padding: 14 }}>
            <View style={{ flexDirection: 'row', marginBottom: 10 }}>{[p.t0, p.t2, p.t3, p.sp].map((c, i) => <View key={i} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c, marginLeft: i ? -8 : 0, borderWidth: 2, borderColor: p.bg }} />)}</View><T w={6} c={p.ink}>{p.name}</T><T s={13.5} c={p.grey}>{p.desc}</T>
          </Pressable>))}</View></Rise>
      <Rise d={320}><H>Sebutan</H><Seg label="Sebutan" items={[['jawa', 'Pakde, Bulik'], ['umum', 'Paman, Bibi']]} value={st.set.istilah} onChange={onIstilah} /></Rise>
      <Rise d={380}><H>Mulai dari awal</H><Btn danger t={sure ? 'Ketuk lagi untuk menghapus semua' : 'Hapus semua data'} onPress={() => (sure ? onWipe() : setSure(true))} />{Platform.OS === 'web' && <T s={14} c={C.grey} style={{ marginTop: 14 }}>Di iPhone, tambahkan situs ini ke Layar Utama lewat tombol bagikan. Data di browser bisa terhapus sendiri kalau situsnya lama tidak dibuka.</T>}</Rise>
    </Wrap>
  );
}
