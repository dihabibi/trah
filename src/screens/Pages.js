import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withSequence } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { IO, palettes, useC } from '../theme';
import { Avatar, Btn, Expand, Field, originOf, Press, Rise, Seg, Swap, T, Toggle, to } from '../ui/kit';
import { cfg, wait } from '../ui/cfg';
import { history, nick, shortName } from '../data/kin';
import { KATA, kataOf } from '../data/kata';
import { Dot, STATUS } from './Account';

const pad = k => ({ paddingTop: k === 'port' ? 72 : k === 'desk' ? 112 : 18, paddingBottom: k === 'port' ? 116 : 40, paddingLeft: k === 'land' ? 142 : 24, paddingRight: k === 'land' ? 92 : 24 });
const Wrap = ({ kind, w = 620, children }) => <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={pad(kind)}><View style={{ width: '100%', maxWidth: w, alignSelf: 'center' }}>{children}</View></ScrollView>;

export function History({ st, kind, q, toneOf, onOpen }) {
  const C = useC(), refs = useRef({}), all = history(st), l = q ? all.filter(e => (e.t + ' ' + e.x + ' ' + e.y + ' ' + e.who.map(i => st.people[i].n + ' ' + nick(st.people[i])).join(' ')).toLowerCase().includes(q)) : all;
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
const Head = ({ children, first }) => <T d s={25} role="heading" style={{ marginTop: first ? 18 : 36, marginBottom: 8 }}>{children}</T>;
const Label = ({ children }) => <T w={6} s={15} style={{ marginTop: 14, marginBottom: 8 }}>{children}</T>;
// Bersama keluarga: hanya ada kalau penyimpanan online sudah disiapkan (src/cloud/config.js).
function Together({ st, net, local, onShare, onPage, onNew }) {
  const C = useC(), a = useRef(), b = useRef(), c = useRef(), { tree, session, asks, status, busy } = net, from = (r, f) => () => originOf(r, f), out = tree && session === null;
  const ask = asks.length > 1 ? `Jawab ${asks.length} permintaan izin` : asks.length ? `Jawab permintaan ${shortName(asks[0].name)}` : null;
  if (!tree) return (
    <View style={{ gap: 10 }}><Head first>Bersama keluarga</Head>
      <T c={C.grey}>{st.me ? 'Simpan pohon ini online, lalu undang saudara untuk ikut melihat atau mengisi. Kamu yang menentukan siapa yang boleh.' : ''}</T>
      <Btn refB={a} t={busy ? 'Menyimpan online…' : 'Bagikan ke keluarga'} disabled={busy} aria-busy={busy} style={busy && { opacity: 0.6 }} onPress={from(a, onShare)} />
      <Btn refB={b} ghost t={session ? 'Akun dan pohon lain' : 'Buka pohon online'} onPress={from(b, o => onPage('akun', o))} /></View>
  );
  return (
    <View style={{ gap: 10 }}><Head first>{tree.name}</Head>
      <View aria-live="polite" style={{ flexDirection: 'row', gap: 12, marginBottom: 4 }}><Dot status={out ? 'offline' : status} /><T s={15} c={status === 'gagal' ? C.danger : C.grey} style={{ flex: 1 }}>{out ? 'Kamu perlu masuk lagi untuk mengubah pohon ini. Isinya tetap bisa dilihat.' : tree.role === 'view' ? `Punya ${tree.ownerName}. Kamu hanya bisa melihat.` : STATUS[status] || STATUS.mengirim}</T></View>
      {out ? <Btn refB={a} t="Masuk lagi" onPress={from(a, o => onPage('akun', o))} /> : <Btn refB={a} ghost={!net.own} t={ask || (net.own ? 'Bagikan' : 'Siapa yang punya akses')} onPress={from(a, onShare)} />}
      {net.can && <Btn refB={b} ghost t="Catatan perubahan" onPress={from(b, o => onPage('catat', o))} />}
      {!out && <Btn refB={c} ghost t="Akun dan pohon lain" onPress={from(c, o => onPage('akun', o))} />}
      <Press onPress={onNew} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><T w={6} s={15}>{local ? 'Buka pohon di perangkat ini' : 'Buat pohon baru'}</T></Press></View>
  );
}
export function More({ st, kind, pal, phone, sensor, onSense, opt, onPal, onBackup, onRestore, onWipe, net, local, onShare, onPage, onNew }) {
  const C = useC(), who = useRef(), [go, setGo] = useState(0), [sure, setSure] = useState(false), set = st.set, b = set.backup, note = { s: 14.5, c: C.grey };
  useEffect(() => { if (sure) { const t = setTimeout(() => setSure(false), 5000); return () => clearTimeout(t); } }, [sure]);
  const sebut = set.sebut || 'id', K = kataOf(set), pickKata = v => opt(v === 'sendiri' && !set.kata ? { sebut: v, kata: { ...K } } : { sebut: v }); // mulai dari sebutan yang sedang dipakai
  const layar = set.layar || 'auto', LAYAR = { auto: 'Ikut putaran HP: miring jadi layar lebar, tegak jadi tegak lagi.', tegak: 'Tetap tegak walau HP dimiringkan. Cocok kalau dipakai sambil tiduran.', lebar: 'Selalu layar lebar walau HP tegak.' };
  return (
    <Wrap kind={kind} w={480}>
      <T d s={36} role="heading">Lainnya</T>
      {net.on && <Rise d={60}><Together st={st} net={net} local={local} onShare={onShare} onPage={onPage} onNew={onNew} /></Rise>}
      {!!st.me && <Rise d={70} style={{ marginTop: net.on ? 26 : 14 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Avatar p={st.people[st.me]} tone={2} s={52} /><View style={{ flex: 1 }}><T w={6} numberOfLines={1}>{st.tamu ? 'Kamu belum dipilih' : st.people[st.me].n}</T><T s={14.5} c={C.grey}>{st.tamu ? `Pohonnya dilihat dari ${st.tamu}` : 'Ini kamu di pohon'}</T></View>
        <Press ref={who} accessibilityLabel="Ganti siapa kamu di pohon ini" onPress={() => originOf(who, o => onPage('siapa', o))} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }} outer={{ marginRight: -12 }}><T w={6} s={15} c={C.acct}>{st.tamu ? 'Pilih' : 'Ganti'}</T></Press></View></Rise>}
      <Rise d={80}><Head>Cadangan</Head><T c={C.grey}>{net.tree ? 'Pohon ini sudah tersimpan online. Cadangan tetap berguna kalau suatu saat banyak yang salah ubah.' : 'Data hanya ada di perangkat ini. Simpan cadangan sesekali supaya aman, atau untuk memindahkannya ke HP atau laptop lain.'}</T></Rise>
      <Rise d={140}><Ring n={Object.keys(st.people).length} go={go} /></Rise>
      <Rise d={200} style={{ gap: 10 }}><Btn t="Simpan cadangan" onPress={() => { setGo(x => x + 1); wait(700, onBackup); }} />{!net.tree && <Btn ghost t="Pulihkan dari cadangan" onPress={onRestore} />}<T s={14} c={C.grey} style={{ textAlign: 'center' }}>{b ? 'Terakhir disimpan ' + new Date(b).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) + '.' : 'Belum pernah disimpan.'}</T></Rise>
      {phone && <Rise d={260}><Head>Layar</Head><Seg label="Arah layar" items={[['auto', 'Otomatis'], ['tegak', 'Selalu tegak'], ['lebar', 'Selalu lebar']]} value={layar} onChange={v => opt({ layar: v })} /><Swap k={layar} style={{ marginTop: 8, minHeight: 44 }}><T {...note}>{LAYAR[layar]}</T></Swap>
        {sensor && layar !== 'tegak' && <><Toggle t="Baca kemiringan HP" on={!!set.sensor} onChange={onSense} /><T {...note}>Nyalakan kalau rotasi HP kamu dikunci. Layarnya tetap ikut berputar saat HP dimiringkan.</T></>}</Rise>}
      <Rise d={300}><Head>Pohon</Head><Label>Tulisan di bawah nama</Label><Seg label="Tulisan di bawah nama" items={[['sebutan', 'Sebutan'], ['tahun', 'Tahun'], ['dua', 'Dua-duanya']]} value={set.ket || 'sebutan'} onChange={v => opt({ ket: v })} /><Label>Sebutan keluarga</Label><Seg label="Sebutan keluarga" items={[['id', 'Indonesia'], ['jawa', 'Jawa'], ['sunda', 'Sunda'], ['sendiri', 'Atur sendiri']]} value={sebut} onChange={pickKata} /><Swap k={sebut} style={{ marginTop: 8, minHeight: 44 }}><T {...note}>{sebut === 'sendiri' ? 'Ubah kata yang mau diganti. Yang dikosongkan kembali ke bahasa Indonesia.' : ['ayah', 'kakek', 'pamanTua', 'bibiMuda', 'kakakL', 'kakakP', 'sepupu'].map(k => K[k]).filter((x, i, a) => a.indexOf(x) === i).join(', ') + '.'}</T></Swap>
        <Expand open={sebut === 'sendiri'}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 6, paddingBottom: 4 }}>{KATA.map(([k, t, v]) => <Field key={k} label={t} value={(set.kata || {})[k] ?? ''} placeholder={v} onChangeText={x => opt({ kata: { ...(set.kata || {}), [k]: x } })} maxLength={20} style={{ flexGrow: 1, flexBasis: 150 }} />)}</View></Expand></Rise>
      <Rise d={340}><Head>Tampilan</Head>
        <View role="radiogroup" aria-label="Warna" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{Object.entries(palettes).map(([k, p]) => (
          <Press key={k} role="radio" aria-checked={k === pal} onPress={() => onPal(k)} outer={{ flexGrow: 1, flexBasis: 140 }} style={{ borderRadius: 20, backgroundColor: p.bg, borderWidth: 2, borderColor: k === pal ? C.acc : C.line, padding: 14 }}>
            <View style={{ flexDirection: 'row', marginBottom: 10 }}>{[p.t0, p.t2, p.t3, p.sp].map((c, i) => <View key={i} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c, marginLeft: i ? -8 : 0, borderWidth: 2, borderColor: p.bg }} />)}</View><T w={6} c={p.ink}>{p.name}</T><T s={13.5} c={p.grey}>{p.desc}</T>
          </Press>))}</View>
        <View style={{ height: 8 }} /><Toggle t="Ikuti mode gelap HP" on={!!set.gelap} onChange={v => opt({ gelap: v })} />
        <Label>Ukuran tulisan</Label><Seg label="Ukuran tulisan" items={[['biasa', 'Biasa'], ['besar', 'Besar']]} value={set.teks || 'biasa'} onChange={v => opt({ teks: v })} />
        <Label>Animasi</Label><Seg label="Animasi" items={[['cepat', 'Cepat'], ['normal', 'Normal'], ['santai', 'Santai'], ['mati', 'Mati']]} value={set.anim || (cfg.k ? 'normal' : 'mati')} onChange={v => opt({ anim: v })} /></Rise>
      {!net.tree && <Rise d={380}><Head>Mulai dari awal</Head><Btn danger t={sure ? 'Ketuk lagi untuk menghapus semua' : 'Hapus semua data'} onPress={() => (sure ? onWipe() : setSure(true))} />{Platform.OS === 'web' && <T s={14} c={C.grey} style={{ marginTop: 14 }}>Di iPhone, tambahkan situs ini ke Layar Utama lewat tombol bagikan. Data di browser bisa terhapus sendiri kalau situsnya lama tidak dibuka.</T>}</Rise>}
    </Wrap>
  );
}
