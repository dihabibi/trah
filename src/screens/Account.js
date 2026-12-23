import { useEffect, useRef, useState } from 'react';
import { Image, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { IO, useC } from '../theme';
import { Avatar, Btn, Icon, IconBtn, Press, Rise, T, to, Ready } from '../ui/kit';

const web = Platform.OS === 'web';
const G = [['#4285F4', 'M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z'], ['#34A853', 'M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z'], ['#FBBC05', 'M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24s.85 6.91 2.34 9.88l7.35-5.7z'], ['#EA4335', 'M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z']];
const ROLE = { owner: () => 'Milik kamu', edit: n => `Punya ${n}, kamu boleh mengubah`, view: n => `Punya ${n}, kamu hanya melihat` };
export const STATUS = {
  sinkron: 'Semua perubahan sudah tersimpan online.',
  mengirim: 'Sedang menyimpan perubahan.',
  offline: 'Belum bisa tersambung. Perubahan disimpan di perangkat ini dulu, nanti terkirim sendiri.',
  gagal: 'Ada perubahan yang belum bisa tersimpan online. Trah akan mencobanya lagi.',
};

function GoogleBtn({ api, toast }) {
  const C = useC(), [busy, setBusy] = useState(false);
  useEffect(() => { // batal di halaman Google lalu menekan tombol kembali: tombolnya siap dipakai lagi
    if (!busy) return; const off = () => setBusy(false), t = setTimeout(off, 12000); if (web) window.addEventListener('pageshow', off);
    return () => { clearTimeout(t); if (web) window.removeEventListener('pageshow', off); };
  }, [busy]);
  const go = async () => { if (busy) return; setBusy(true); try { await api.signIn({}); } catch (e) { setBusy(false); toast({ t: e.message }); } };
  return (
    <Press onPress={go} aria-disabled={busy} accessibilityLabel="Masuk dengan Google" style={{ height: 54, borderRadius: 27, backgroundColor: C.btn, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, opacity: busy ? 0.7 : 1 }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' }}><Svg width={18} height={18} viewBox="0 0 48 48">{G.map(([c, d]) => <Path key={c} fill={c} d={d} />)}</Svg></View>
      <T w={6} c={C.btnt}>{busy ? 'Membuka Google' : 'Masuk dengan Google'}</T>
    </Press>
  );
}

// Titik status: diam kalau tenang, berdenyut selama mengirim.
export function Dot({ status }) {
  const C = useC(), v = useSharedValue(0), run = status === 'mengirim';
  useEffect(() => { if (run) v.value = withRepeat(withTiming(1, { duration: 1100, easing: IO, reduceMotion: ReduceMotion.System }), -1, false); else { cancelAnimation(v); v.value = to(0, 300); } }, [run]);
  const a = useAnimatedStyle(() => ({ opacity: v.value > 0 ? 0.5 * (1 - v.value) : 0, transform: [{ scale: 1 + 1.6 * v.value }] })), c = status === 'gagal' ? C.danger : status === 'offline' ? C.grey : C.acc;
  return <View style={{ width: 12, height: 12, marginTop: 6 }}><Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 6, backgroundColor: c }, a]} /><View style={{ flex: 1, borderRadius: 6, backgroundColor: status === 'offline' ? 'transparent' : c, borderWidth: 2, borderColor: c }} /></View>;
}

function Family({ st, n }) { // beberapa orang dari pohonnya sendiri
  const C = useC(), all = Object.values(st.people), me = st.people[st.me], l = [me, ...all.filter(p => p !== me).sort((a, b) => !!b.ph - !!a.ph)].filter(Boolean).slice(0, n), more = all.length - l.length;
  return (
    <View style={{ flexDirection: 'row', paddingLeft: 4 }} accessibilityLabel={`${all.length} orang di pohon ini`}>
      {l.map((p, i) => <Rise key={p.id} d={140 + i * 70} y={26} style={{ marginLeft: i ? -12 : 0, zIndex: 9 - i }}><Avatar p={p} tone={i % 4} s={58} gap={4} /></Rise>)}
      {more > 0 && <Rise d={140 + l.length * 70} y={26} style={{ marginLeft: 12, height: 58, justifyContent: 'center' }}><T d s={22} c={C.grey}>{`+${more}`}</T></Rise>}
    </View>
  );
}

export default function Account({ api, st, session, tree, status, trees, busy, onShare, onOpenTree, onSignOut, onBack, toast }) {
  const C = useC(), [w, setW] = useState(0), [sure, setSure] = useState(false), [pic, setPic] = useState(null), alive = useRef(true), two = w >= 720;
  useEffect(() => () => { alive.current = false; }, []);
  useEffect(() => { if (sure) { const t = setTimeout(() => setSure(false), 5000); return () => clearTimeout(t); } }, [sure]);
  const photo = session && session.photo; useEffect(() => { setPic(null); if (photo) Image.prefetch(photo).then(ok => ok && alive.current && setPic(photo), () => {}); }, [photo]); // foto Google yang gagal dimuat: pakai huruf depan
  const late = tree && (status === 'offline' || status === 'gagal'), others = (trees || []).filter(Boolean), col = two ? { flex: 1 } : null;

  const guest = [
    <View key="a" style={[col, { gap: 18, justifyContent: 'center' }]}><Family st={st} n={w < 360 ? 4 : 5} /><Rise d={260}><T d s={two ? 40 : 36} role="heading">Isi bersama keluarga</T></Rise></View>,
    <View key="b" style={[col, { gap: 12 }]}>
      <Rise d={330}><T>Masuk supaya pohon ini tersimpan online dan bisa dibagikan ke saudara. Mereka bisa ikut menambah orang dan cerita, kamu yang menentukan siapa yang boleh.</T></Rise>
      <Rise d={400} style={{ marginTop: 6 }}><GoogleBtn api={api} toast={toast} /></Rise>
      <Rise d={470}><T s={14} c={C.grey}>Yang dipakai dari akun Google hanya nama, email, dan foto profil. Tanpa masuk, Trah tetap bisa dipakai dan datanya hanya ada di perangkat ini.</T></Rise>
    </View>,
  ];
  const mine = session && [
    <View key="a" style={[col, { gap: 22 }]}>
      <Rise d={140} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}><Avatar p={{ n: session.name, ph: pic }} tone={1} s={64} /><View style={{ flex: 1 }}><T d s={27} role="heading" numberOfLines={2}>{session.name}</T><T s={14.5} c={C.grey} numberOfLines={1}>{session.email}</T></View></Rise>
      <Rise d={220} style={{ backgroundColor: C.surf, borderWidth: 1, borderColor: C.line, borderRadius: 24, padding: 18, gap: 14 }}>
        {tree && <T d s={23} numberOfLines={2}>{tree.name}</T>}
        <View aria-live="polite" style={{ flexDirection: 'row', gap: 12 }}>{tree && <Dot status={status} />}<T s={15} c={tree && status === 'gagal' ? C.danger : C.grey} style={{ flex: 1 }}>{tree ? STATUS[status] || STATUS.mengirim : 'Pohon ini baru ada di perangkat ini. Bagikan supaya tersimpan online dan bisa dibuka saudara.'}</T></View>
        {!tree || tree.role === 'owner' ? <Btn t={busy ? 'Menyimpan online…' : 'Bagikan'} disabled={busy} aria-busy={busy} onPress={onShare} style={busy && { opacity: 0.6 }} /> : <T s={14} c={C.grey}>Yang bisa mengundang orang hanya pemilik pohon.</T>}
      </Rise>
    </View>,
    <View key="b" style={[col, { gap: 22 }]}>
      <Rise d={300}>
        <T d s={25} role="heading" style={{ marginBottom: 6 }}>Pohon yang bisa dibuka</T>
        {!trees ? <T c={C.grey} style={{ paddingVertical: 10 }}>Mengambil daftar pohon.</T> : !others.length && <T c={C.grey} style={{ paddingVertical: 10 }}>Belum ada. Pohon yang kamu bagikan atau yang dibagikan ke kamu muncul di sini.</T>}
        {others.map((t, i) => { const on = !!tree && t.id === tree.id; return (
          <Rise key={t.id} d={360 + Math.min(i, 8) * 50} y={24}><Press scale={0.98} disabled={on} onPress={() => onOpenTree(t)} accessibilityLabel={`${t.name}, ${ROLE[t.role](t.ownerName || 'orang lain')}${on ? ', sedang dibuka' : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
            <View style={{ flex: 1 }}><T w={6} numberOfLines={1}>{t.name}</T><T s={14.5} c={C.grey} numberOfLines={2}>{ROLE[t.role](t.ownerName || 'orang lain')}</T></View>
            {on ? <Icon n="check" c={C.acct} /> : <T w={6} s={15} c={C.acct}>Buka</T>}
          </Press></Rise>); })}
      </Rise>
      <Rise d={440} style={{ gap: 10 }}>
        {late && <T s={14} c={C.grey}>Masih ada perubahan yang belum terkirim. Tunggu sampai tersimpan online sebelum keluar.</T>}
        <Btn small ghost t={sure ? 'Ketuk lagi untuk keluar' : 'Keluar'} onPress={() => (sure ? onSignOut() : setSure(true))} />
      </Rise>
    </View>,
  ];
  return (
    <View style={StyleSheet.absoluteFill} onLayout={e => setW(e.nativeEvent.layout.width)}>
      {w > 0 && <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: !session && two ? 'center' : 'flex-start', paddingTop: 66, paddingHorizontal: 24, paddingBottom: 40 }}><View key={session ? 'in' : 'out'} style={{ width: '100%', maxWidth: two ? 900 : 480, alignSelf: 'center', flexDirection: two ? 'row' : 'column', alignItems: two && !session ? 'center' : 'stretch', gap: two ? 48 : 22 }}>{session ? mine : guest}</View></ScrollView>}
      <View style={{ position: 'absolute', left: 10, top: 10 }}><Ready n="back" style={{ backgroundColor: C.bg, borderRadius: 22 }}><IconBtn n="back" label="Kembali" onPress={onBack} /></Ready></View>
    </View>
  );
}
