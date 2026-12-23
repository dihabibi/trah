// Undangan: saudara membuka link, masuk, memilih dirinya di pohon, lalu minta izin ke pemiliknya.
import { useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { IO, useC } from '../theme';
import { Avatar, CLIP, Err, Expand, Field, Icon, IconBtn, Press, Rise, T, to, Ready } from '../ui/kit';
import { shortName } from '../data/kin';
import { inviteUrl, ROLES } from '../cloud/share';
import { Go, Link, SEAT, Seat, Wait } from './ShareKit';

const web = Platform.OS === 'web', NEW = '+', EVERY = 15000;
const WHAT = [['view', 'Membuka pohon, foto, dan cerita keluarga.'], ['edit', 'Semua itu, ditambah mengisi orang, foto, dan cerita baru.']];
const G = [['#4285F4', 'M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z'], ['#34A853', 'M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z'], ['#FBBC05', 'M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z'], ['#EA4335', 'M12 4.8c1.8 0 3.3.6 4.6 1.8L20 3.1A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z']];
const clock = d => String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');

export default function Join({ api, code, session, onBack, onOpenTree, toast }) {
  const C = useC(), win = useWindowDimensions(), [z, setZ] = useState({ w: win.width, h: win.height }), uid = session ? session.id : null;
  const kind = z.w >= 900 && z.h >= 560 ? 'desk' : z.w > z.h && z.h < 560 && z.w >= 560 ? 'land' : 'port', side = kind !== 'port'; // keyboard HP yang muncul tidak dianggap layar rebah
  const [info, setInfo] = useState(null), [err, setErr] = useState(null), [step, setStep] = useState('who'), [again, setAgain] = useState(false), [dir, setDir] = useState(0);
  const [pick, setPick] = useState(null), [name, setName] = useState(''), [q, setQ] = useState(''), [role, setRole] = useState(null), [bad, setBad] = useState({}), [busy, setBusy] = useState(null), [at, setAt] = useState(null);
  const seq = useRef(0), live = useRef(true), waited = useRef(false), scr = useRef(), box = useRef();

  // quiet: cek berkala, kegagalan sesaat tidak mengganti layar.
  const check = async quiet => {
    const my = ++seq.current, ok = () => live.current && my === seq.current; if (!quiet) setBusy('check');
    try { const i = await api.inviteInfo(code); if (ok()) { setInfo({ ...i, uid }); setErr(null); setAt(new Date()); } } catch (e) {
      // Link diganti selagi menunggu: permintaannya tetap ada, jadi tanya daftar pohonku.
      const dead = e.code === 'undangan', t = info && info.mine === 'pending' && info.uid === uid ? info.treeId : null; let mine;
      if (dead && t && api.myTrees) mine = await api.myTrees().then(l => l.some(x => x.id === t), () => false);
      if (!ok()) return; if (mine) { setInfo({ ...info, mine: 'member' }); setAt(new Date()); } else if (dead && t) setAt(new Date()); else if (!quiet || dead) { if (info && info.uid === uid && !dead) toast({ t: e.message }); else setErr(e); }
    } finally { if (ok()) setBusy(null); }
  };
  useEffect(() => { live.current = true; check(); return () => { live.current = false; }; }, [code, uid]);

  const people = (info && info.people) || [], own = info ? shortName(info.ownerName) : '', asking = info && uid && info.uid === uid && info.people;
  const view = err ? (err.code === 'undangan' ? 'dead' : 'fail') : !info || (uid && info.uid !== uid) ? 'load' : !asking ? 'login' : info.mine === 'member' ? 'member' : info.mine === 'pending' ? 'wait' : info.mine === 'rejected' && !again ? 'no' : step;
  const form = view === 'who' || view === 'role', me = pick === NEW ? name.trim() : pick ? (people.find(p => p.id === pick) || { n: '' }).n : '';
  useEffect(() => {
    if (view !== 'wait') return; waited.current = true;
    const t = setInterval(() => AppState.currentState === 'active' && check(true), EVERY), s = AppState.addEventListener('change', a => a === 'active' && check(true));
    return () => { clearInterval(t); s.remove(); };
  }, [view, uid]);
  useEffect(() => { if (view === 'member') setAgain(false); }, [view]);

  const move = (s, d) => { setDir(d); setBad({}); setStep(s); };
  const login = async () => { setBusy('login'); try { await api.signIn({ back: web ? window.location.href : inviteUrl(code) }); } catch (e) { toast({ t: e.message }); } if (live.current) setBusy(null); };
  const next = () => {
    if (!pick) return setBad({ pick: (bad.pick || 0) + 1 }); if (pick === NEW && !name.trim()) { setBad({ name: (bad.name || 0) + 1 }); box.current && box.current.focus(); return; }
    move('role', 1);
  };
  const send = async () => {
    if (!role) return setBad({ role: (bad.role || 0) + 1 }); if (busy) return; setBusy('send');
    try { await api.askAccess(code, { personId: pick === NEW ? null : pick, role, name: pick === NEW ? name.trim() : (session.name || me) }); if (!live.current) return; setAgain(false); setInfo(i => ({ ...i, mine: 'pending' })); setAt(new Date()); } catch (e) {
      if (!live.current) return; if (e.code === 'undangan') setErr(e); else { toast({ t: e.message }); check(true); } // mungkin orangnya baru dihapus, jadi daftarnya diperbarui
    }
    if (live.current) setBusy(null);
  };
  useEffect(() => { if (pick && pick !== NEW && asking && !people.some(p => p.id === pick)) { setPick(null); if (step === 'role') move('who', -1); } }, [info]);

  /* ---------- Bagian atas: nama keluarga dan tempat yang masih kosong ---------- */
  const sw = kind === 'desk' ? Math.min(500, z.w * 0.42) : Math.round(z.w * 0.56), full = Math.max(236, Math.min(360, z.h * 0.42)), hh = side ? z.h : full, small = form && !side, cp = useSharedValue(small ? 1 : 0);
  useEffect(() => { cp.value = to(small ? 1 : 0, 720, IO); }, [small]);
  const title = info ? info.treeName : view === 'dead' ? 'Undangan' : 'Trah', k = Math.max(0.5, Math.min(kind === 'desk' ? 2.1 : 1.25, (hh - (side ? 150 : 190)) / SEAT.h, ((side ? z.w - sw : z.w) - 60) / SEAT.w)), low = Math.min(0.56, 0.56 / k);
  const sHero = useAnimatedStyle(() => ({ height: side ? z.h : full + (156 - full) * cp.value }), [side, z.h, full]), sSeat = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (low - 1) * cp.value }] }), [low]);
  const seat = view === 'member' ? 'in' : view === 'wait' ? 'wait' : view === 'dead' || view === 'fail' ? 'off' : form && me ? 'named' : 'empty';
  const hero = (
    <Animated.View style={[{ overflow: 'hidden' }, side && { flex: 1 }, sHero]}>
      <Animated.View style={[{ position: 'absolute', transformOrigin: 'right top' }, kind === 'desk' ? { right: Math.max(24, (z.w - sw - SEAT.w * k) / 2), top: z.h * 0.16 } : { right: side ? 44 : 16, top: side ? 26 : 14 }, sSeat]}><Seat mode={seat} name={me || (session && session.name) || 'Kamu'} k={k} /></Animated.View>
      <View style={{ position: 'absolute', left: kind === 'desk' ? 48 : 24, right: small ? 150 : 40, bottom: side ? (kind === 'desk' ? 48 : 22) : 46 }}>
        <Rise key={title + small} d={small ? 200 : 260}>
          {!small && <T w={5} c={C.deepa}>{info ? 'Kamu diundang ke' : 'Silsilah keluarga'}</T>}
          <T d role="heading" s={small ? 24 : kind === 'desk' ? 54 : title.length > 18 ? (z.w < 360 ? 23 : 28) : z.w < 360 ? 30 : 38} c={C.on} numberOfLines={2} style={{ marginVertical: 3 }}>{title}</T>
          {info && <T c={C.on} s={small ? 14.5 : 16} numberOfLines={1} style={{ opacity: 0.9 }}>{`Undangan dari ${small ? own : info.ownerName}`}</T>}
        </Rise>
      </View>
    </Animated.View>
  );

  /* ---------- Isi lembar untuk tiap keadaan ---------- */
  const X = 44 * dir, big = kind === 'land' || z.w < 360 ? 27 : 30, hd = { s: big, dx: X, dy: dir ? 0 : 24 };
  const found = q.trim() ? people.filter(p => p.n.toLowerCase().includes(q.trim().toLowerCase())) : people;
  const choose = id => { setPick(id); setBad({}); if (id === NEW) { if (!name && session.name) setName(session.name); setTimeout(() => scr.current && scr.current.scrollToEnd({ animated: true }), 420); } };
  const nudge = () => Linking.openURL('https://wa.me/?text=' + encodeURIComponent(`Aku sudah minta izin masuk ke ${info.treeName}. Tolong dibuka di Trah lalu diterima, ya: ${inviteUrl('').split('?')[0]}`)).catch(() => toast({ t: 'WhatsApp tidak bisa dibuka.' }));
  const body = {
    load: () => <Wait label="Membuka undangan" />,
    login: () => <><Head {...hd} t="Masuk dulu, ya" x={`Supaya ${own} tahu siapa yang minta izin, dan data keluarga hanya terbuka untuk orang yang diterima.`} />
      <Acts><Press disabled={!!busy} aria-busy={busy === 'login'} onPress={login} style={{ height: 54, borderRadius: 27, backgroundColor: C.btn, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 11, opacity: busy ? 0.6 : 1 }}><View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Svg width={18} height={18} viewBox="0 0 24 24">{G.map(([c, d]) => <Path key={c} d={d} fill={c} />)}</Svg></View><T w={6} c={C.btnt}>{busy === 'login' ? 'Membuka Google…' : 'Masuk dengan Google'}</T></Press>
        <T s={14} c={C.grey} style={{ textAlign: 'center' }}>Yang dipakai hanya nama, email, dan foto profil akunmu.</T></Acts></>,
    who: () => <><Head {...hd} t="Kamu yang mana?" x={people.length ? 'Pilih namamu di pohon ini.' : 'Belum ada nama yang bisa dipilih.'} />
      {people.length > 8 && <Rise d={220} style={{ marginTop: 16 }}><Field label="Cari nama" value={q} onChangeText={setQ} maxLength={60} inputMode="search" /></Rise>}
      <View role="radiogroup" aria-label="Kamu yang mana?" style={{ marginTop: 14, marginHorizontal: -8 }}>
        {found.map((p, i) => <Rise key={p.id} d={q ? 0 : 230 + Math.min(i, 8) * 40} y={18} ms={q ? 260 : 600}><Row on={pick === p.id} onPress={() => choose(p.id)} icon={<Avatar p={p} tone={2} s={42} />} t={p.n} /></Rise>)}
        {!found.length && !!q.trim() && <T c={C.grey} style={{ paddingHorizontal: 8, paddingVertical: 10 }}>{`Tidak ada nama "${q.trim()}". Coba ejaan lain, atau pilih yang di bawah ini.`}</T>}
        <Rise d={280 + Math.min(people.length, 9) * 40} y={18}><Row on={pick === NEW} onPress={() => choose(NEW)} icon={<View style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 1.6, borderStyle: 'dashed', borderColor: C.acc, alignItems: 'center', justifyContent: 'center' }}><Icon n="plus" s={20} c={C.acct} /></View>} t="Aku belum ada di sini" /></Rise>
        <Expand open={pick === NEW}><View style={{ paddingHorizontal: 8, paddingTop: 10, paddingBottom: 6 }}><Field ref={box} label="Nama lengkap kamu" autoCapitalize="words" autoCorrect={false} spellCheck={false} value={name} onChangeText={v => { setName(v); setBad({}); }} bad={bad.name} maxLength={60} returnKeyType="done" onSubmitEditing={next} /><Err on={bad.name} t="Isi nama kamu dulu." /></View></Expand>
      </View></>,
    role: () => <><Head {...hd} t="Mau minta izin apa?" x={`${own} tetap bisa mengubahnya nanti.`} />
      <Rise d={220} x={X} y={0} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 }}><Avatar p={{ n: me || '?' }} tone={pick === NEW ? 'sp' : 2} s={42} /><View style={{ flex: 1 }}><T w={6} numberOfLines={1}>{me}</T><T s={14} c={C.grey}>{pick === NEW ? 'Belum ada di pohon' : 'Pilihanmu'}</T></View><Link t="Ganti" c={C.acct} onPress={() => move('who', -1)} style={{ marginRight: -12 }} /></Rise>
      <View role="radiogroup" aria-label="Izin" style={{ marginTop: 16, gap: 10 }}>{WHAT.map(([r, x], i) => <Rise key={r} d={280 + i * 60} x={X} y={0}><Row card on={role === r} onPress={() => { setRole(r); setBad({}); }} t={ROLES[r]} x={x} /></Rise>)}</View></>,
    wait: () => <><Head {...hd} t={`Menunggu jawaban ${own}`} x={`Permintaanmu sudah terkirim. ${own} tidak dapat pemberitahuan otomatis, jadi kabari saja supaya cepat dibuka.`} />
      <Acts><Go t={`Kabari ${own} lewat WhatsApp`} onPress={nudge} /><Go ghost t="Cek jawabannya" busy={busy === 'check'} doing="Mengecek" onPress={() => check()} />
        <T s={14} c={C.grey} aria-live="polite" style={{ textAlign: 'center' }}>{`Dicek sendiri tiap 15 detik${at ? `, terakhir jam ${clock(at)}` : ''}. Halaman ini boleh ditutup, permintaanmu tetap tersimpan.`}</T></Acts></>,
    no: () => <><Head {...hd} t={`${own} belum memberi izin`} x={`Permintaanmu ditolak. Mungkin ${own} belum mengenali akunmu atau namanya keliru. Tanyakan dulu, lalu minta lagi.`} />
      <Acts><Go t="Minta izin lagi" onPress={() => { setAgain(true); setRole(null); move('who', 1); }} /><Go ghost t="Tutup" onPress={() => onBack()} /></Acts></>,
    member: () => <><Head {...hd} t={waited.current ? 'Kamu diterima' : 'Sudah bisa dibuka'} x={waited.current ? `${own} menerima permintaanmu. Pohon ${info.treeName} sekarang bisa kamu buka.` : `Pohon ${info.treeName} sudah terbuka untuk akunmu.`} />
      <Acts><Go t="Buka pohon keluarga" onPress={() => onOpenTree(info.treeId)} /></Acts></>,
    dead: () => <><Head {...hd} t="Link ini tidak berlaku" x="Mungkin linknya terpotong saat disalin, atau pemilik pohon sudah menggantinya. Minta link baru ke saudara yang mengirimnya." />
      <Acts><Go t="Buka Trah" onPress={() => onBack()} /><T s={14} c={C.grey} style={{ textAlign: 'center' }}>Kalau kamu sudah pernah diterima, pohonnya tetap ada di akunmu.</T></Acts></>,
    fail: () => <><Head {...hd} t="Undangan belum terbuka" x={err && err.message} />
      <Acts><Go t="Coba lagi" busy={busy === 'check'} doing="Membuka" onPress={() => check()} /><Go ghost t="Nanti saja" onPress={() => onBack()} /></Acts></>,
  }[view]();
  const pad = kind === 'desk' ? 44 : 24, foot = form && (
    <Rise key={view + 'f'} d={dir ? 0 : 320} y={dir ? 0 : 60} style={{ paddingHorizontal: pad, paddingTop: 10, paddingBottom: kind === 'desk' ? 36 : 18, backgroundColor: C.bg }}>
      <Err on={bad.pick || bad.role} t={view === 'who' ? 'Pilih namamu dulu, atau pilih "Aku belum ada di sini".' : 'Pilih salah satu izin dulu.'} />
      {view === 'who' ? <Go t="Lanjut" onPress={next} outer={{ marginTop: 6 }} /> : <><Go t={`Minta izin ke ${own}`} busy={busy === 'send'} doing="Mengirim" onPress={send} outer={{ marginTop: 6 }} />{kind !== 'land' && !!session.name && <T s={14} c={C.grey} numberOfLines={1} style={{ textAlign: 'center', marginTop: 8 }}>{`Dikirim dari akun ${session.name}`}</T>}</>}
    </Rise>
  );
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: C.deep, overflow: CLIP }]} onLayout={e => setZ({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, flexDirection: side ? 'row' : 'column' }}>
        {hero}
        <Rise y={side ? 0 : 380} x={side ? 420 : 0} d={200} ms={900} style={side ? { width: sw } : { flex: 1, marginTop: -28 }}>
          <View style={{ flex: 1, backgroundColor: C.bg, borderTopLeftRadius: 30, borderTopRightRadius: side ? 0 : 30, borderBottomLeftRadius: side ? 30 : 0, overflow: CLIP, justifyContent: side && !form ? 'center' : 'flex-start' }}>
            <ScrollView key={view} ref={scr} keyboardShouldPersistTaps="handled" style={side && !form && { flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: pad, paddingTop: kind === 'desk' ? 48 : kind === 'land' ? 20 : 28, paddingBottom: form ? 16 : 28 }}>{body}</ScrollView>
            {foot}
          </View>
        </Rise>
      </KeyboardAvoidingView>
      <View style={{ position: 'absolute', left: 10, top: 10 }}><Ready n="x"><IconBtn n="x" label="Tutup undangan" c={C.on} onPress={() => onBack()} /></Ready></View>
    </View>
  );
}

const Acts = ({ children }) => <Rise d={250} style={{ gap: 10, marginTop: 20 }}>{children}</Rise>;
function Head({ t, x, s, dx, dy }) { const C = useC(); return <><Rise d={120} x={dx} y={dy}><T d s={s} role="heading">{t}</T></Rise>{!!x && <Rise d={180} x={dx} y={dy}><T c={C.grey} style={{ marginTop: 6 }}>{x}</T></Rise>}</>; }
/* ---------- Pilihan: tanda lingkaran terisi saat dipilih ---------- */
export function Row({ on, onPress, icon, t, x, card }) {
  const C = useC(), v = useSharedValue(on ? 1 : 0); useEffect(() => { v.value = to(on ? 1 : 0, 420); }, [on]);
  const bg = useAnimatedStyle(() => ({ opacity: v.value })), dot = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] })), ring = useAnimatedStyle(() => ({ opacity: 1 - v.value }));
  return (
    <Press scale={0.98} role="radio" accessibilityRole="radio" aria-checked={!!on} onPress={onPress} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 20, overflow: 'hidden' }, card && { paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1.5, borderColor: on ? C.acc : C.edge, backgroundColor: C.surf }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: C.soft }, bg]} />
      {icon}<View style={{ flex: 1 }}><T w={6} numberOfLines={2}>{t}</T>{!!x && <T s={14.5} c={on ? C.ink : C.grey}>{x}</T>}</View>
      <View style={{ width: 26, height: 26 }}><Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 13, borderWidth: 1.6, borderColor: C.edge }, ring]} /><Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 13, backgroundColor: C.btn, alignItems: 'center', justifyContent: 'center' }, dot]}><Icon n="check" s={17} c={C.btnt} w={2.4} /></Animated.View></View>
    </Press>
  );
}
