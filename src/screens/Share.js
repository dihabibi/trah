// Bagikan: pemilik mengirim undangan, menjawab permintaan, dan mengatur izin. Anggota lain hanya melihat daftarnya.
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, Pressable, ScrollView, Share as Native, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useC } from '../theme';
import { Avatar, Expand, Icon, IconBtn, Press, Rise, Seg, T, to, Ready } from '../ui/kit';
import { inviteText, ROLES } from '../cloud/share';
import { Fail, Go, Gone, Link, nick, relText, useSure, Wait } from './ShareKit';

const web = Platform.OS === 'web', nap = ms => new Promise(r => setTimeout(r, ms));
const SEGS = [['view', ROLES.view], ['edit', ROLES.edit]], SHORT = { owner: 'Pemilik', edit: 'Ubah', view: 'Lihat' };
// Di laptop menu bagikan bawaan jarang berguna, jadi hanya ditawarkan di layar sentuh.
const canShare = !web || (typeof navigator !== 'undefined' && !!navigator.share && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* browser lama atau izin ditolak: pakai cara lama */ }
  const a = document.createElement('textarea'); a.value = text; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* tetap false */ } a.remove(); return ok;
}
const H = ({ children, n, style }) => { const C = useC(); return <View style={[{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 }, style]}><T d s={25} role="heading">{children}</T>{n > 0 && <T d s={20} c={C.acct}>{n}</T>}</View>; };

export default function Share({ api, st, tree, session, onBack, toast }) {
  const C = useC(), win = useWindowDimensions(), [z, setZ] = useState({ w: win.width, h: win.height }), own = tree.role === 'owner', wide = z.w >= 760, short = z.h < 560;
  const [mem, setMem] = useState(null), [reqs, setReqs] = useState([]), [inv, setInv] = useState(null), [err, setErr] = useState(''), [invErr, setInvErr] = useState('');
  const [busy, setBusy] = useState(null), [gone, setGone] = useState(null), [open, setOpen] = useState(null), [sure, ask] = useSure(), hold = useRef(false), seq = useRef(0), live = useRef(true);

  // Jawaban lama yang datang belakangan dibuang, dan daftar tidak diganti selama ada aksi yang berjalan.
  const load = async () => {
    if (hold.current) return; const my = ++seq.current;
    try { const [m, r] = await Promise.all([api.members(tree.id), own ? api.requests(tree.id) : []]); if (live.current && my === seq.current) { setMem(m); setReqs(r); setErr(''); setGone(null); } } catch (e) { if (live.current && my === seq.current) setErr(e.message); }
  };
  const loadInv = async () => { setInvErr(''); try { const i = await api.invite(tree.id); if (live.current) setInv(i); } catch (e) { if (live.current) setInvErr(e.message); } };
  useEffect(() => {
    live.current = true; load(); if (own) loadInv();
    let stop; try { stop = api.watch && api.watch(tree.id, e => { if (e && (e.requests || e.members)) load(); }); } catch { /* tanpa realtime masih ada cek berkala di bawah */ }
    const t = setInterval(() => AppState.currentState === 'active' && load(), 20000), s = AppState.addEventListener('change', a => a === 'active' && load());
    return () => { live.current = false; clearInterval(t); s.remove(); if (typeof stop === 'function') stop(); };
  }, [tree.id, own]);

  // Satu aksi dalam satu waktu. Berhasil atau gagal, daftarnya diambil ulang.
  const act = async (key, f, ok, out) => {
    if (hold.current) return false; hold.current = true; seq.current++; setBusy(key); let done = false;
    try { await f(); done = true; if (out) setGone(out); toast({ t: ok }); if (out) await nap(480); } catch (e) { toast({ t: e.message }); }
    hold.current = false; if (live.current) { setBusy(null); if (!(done && key === 'leave')) load(); } return done;
  };
  const who = x => ({ p: st.people[x.person_id] || { n: x.name || '?' }, inTree: !!st.people[x.person_id] }), nm = x => nick(who(x).p);
  const answer = (r, yes, role) => act((yes ? 'y' : 'n') + r.id, () => api.decide(r.id, yes, yes ? role : undefined), yes ? `${nm(r)} sekarang bisa ${role === 'edit' ? 'menambah dan mengubah' : 'melihat pohon ini'}` : `Permintaan ${nm(r)} ditolak`, r.id);
  const role = (m, v) => { if (v === m.role || hold.current) return; setMem(l => l.map(x => (x.user_id === m.user_id ? { ...x, role: v } : x))); act('r' + m.user_id, () => api.setRole(tree.id, m.user_id, v), `Izin ${nm(m)} diubah: ${ROLES[v].toLowerCase()}`); };
  const leave = async () => { if (await act('leave', () => api.leave(tree.id), `Kamu sudah keluar dari ${tree.name}`)) onBack({ left: tree.id }); };
  const list = mem && [...mem].sort((a, b) => (b.role === 'owner') - (a.role === 'owner')), boss = list && list.find(m => m.role === 'owner'), one = reqs.length === 1, down = !mem && err && (!own || invErr); // dua-duanya gagal: cukup satu pesan

  const inbox = own && reqs.length > 0 && (
    <Gone on={one && gone === reqs[0].id}><View style={{ paddingBottom: 26 }}>
      <H n={reqs.length}>Minta izin</H>
      {reqs.map((r, i) => <Gone key={r.id} on={!one && gone === r.id}><Rise d={i * 70} style={{ paddingBottom: i < reqs.length - 1 ? 12 : 0 }}><Req r={r} st={st} {...who(r)} twin={(mem || []).some(m => m.person_id && m.person_id === r.person_id)} busy={busy} onAnswer={answer} /></Rise></Gone>)}
    </View></Gone>
  );
  const invite = own && <Rise d={140}><Invite tree={tree} inv={inv} err={invErr} onRetry={loadInv} toast={toast} busy={busy === 'new'} onNew={() => act('new', async () => { const i = await api.renewInvite(tree.id); if (live.current) setInv(i); }, 'Link baru siap. Link lama sudah mati.')} /></Rise>;
  const access = (
    <Rise d={220}>
      <H n={list ? list.length : 0}>Yang punya akses</H>
      {!list && (err ? <Fail t={err} onRetry={() => { setErr(''); load(); }} /> : <Wait />)}
      {list && list.map((m, i) => { const w = who(m), me = session && m.user_id === session.id, can = own && m.role !== 'owner', o = open === m.user_id; return (
        <Gone key={m.user_id} on={gone === m.user_id}><View style={{ borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
          <Pressable disabled={!can} role={can ? 'button' : undefined} aria-expanded={can ? o : undefined} accessibilityLabel={can ? `${w.p.n}, izin ${ROLES[m.role].toLowerCase()}, atur` : undefined} onPress={() => setOpen(o ? null : m.user_id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 8 }}>
            <Avatar p={w.p} tone={w.inTree ? 2 : 'sp'} s={46} />
            <View style={{ flex: 1 }}><T w={6} numberOfLines={1}>{w.p.n}</T><T s={14} c={C.grey} numberOfLines={1}>{me ? 'Kamu' : relText(st, m.person_id) || 'Belum ada di pohon'}</T></View>
            <View style={{ backgroundColor: m.role === 'owner' ? C.sp : C.soft, borderRadius: 14, paddingHorizontal: 11, height: 28, justifyContent: 'center' }}><T w={6} s={13} c={m.role === 'owner' ? C.spt : C.ink}>{SHORT[m.role]}</T></View>
            {can && <Turn on={o} />}
          </Pressable>
          {can && <Expand open={o}><View style={{ gap: 10, paddingTop: 2, paddingBottom: 16 }}>
            <Seg label={`Izin ${w.p.n}`} items={SEGS} value={m.role} onChange={v => role(m, v)} />
            <Go small danger t={sure === m.user_id ? 'Ketuk lagi untuk mengeluarkan' : `Keluarkan ${nick(w.p)}`} busy={busy === 'x' + m.user_id} doing="Mengeluarkan" onPress={() => ask(m.user_id, () => act('x' + m.user_id, () => api.removeMember(tree.id, m.user_id), `${nick(w.p)} tidak punya akses lagi`, m.user_id))} />
          </View></Expand>}
        </View></Gone>); })}
      {own && list && list.length === 1 && <T c={C.grey} style={{ paddingVertical: 10 }}>Baru kamu. Setelah kamu menerima permintaan saudaramu, namanya muncul di sini dan izinnya bisa kamu ubah kapan saja.</T>}
      {!own && list && <View style={{ marginTop: 22, gap: 10 }}><T s={15} c={C.grey}>{`Izin diatur oleh ${boss ? nick(who(boss).p) : 'pemilik pohon'}. Kalau kamu keluar, kamu perlu minta izin lagi untuk membukanya.`}</T><Go danger t={sure === 'leave' ? 'Ketuk lagi untuk keluar' : 'Keluar dari pohon ini'} busy={busy === 'leave'} doing="Keluar" onPress={() => ask('leave', leave)} /></View>}
    </Rise>
  );
  return (
    <View style={StyleSheet.absoluteFill} onLayout={e => setZ({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: short ? 10 : wide ? 48 : 62, paddingHorizontal: 24, paddingBottom: 90 }}>
        <View style={{ width: '100%', maxWidth: own && wide ? 960 : 480, alignSelf: 'center' }}>
          <Rise d={60} style={{ marginBottom: 22, paddingLeft: short && z.w < 1060 && (own || z.w < 600) ? 40 : 0 }}><T d s={short ? 30 : 36} role="heading">Bagikan</T><T c={C.grey}>{tree.name}</T></Rise>
          {down ? <Fail t={err} onRetry={() => { setErr(''); load(); if (own) loadInv(); }} /> : own && wide ? <View style={{ flexDirection: 'row', gap: 44, alignItems: 'flex-start' }}><View style={{ flex: 1.08 }}>{inbox}{invite}</View><View style={{ flex: 1 }}>{access}</View></View> : <>{inbox}{invite}{own && <View style={{ height: 26 }} />}{access}</>}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 10, top: 10 }}><Ready n="back" style={{ backgroundColor: C.bg, borderRadius: 22 }}><IconBtn n="back" label="Kembali" onPress={() => onBack()} /></Ready></View>
    </View>
  );
}
function Turn({ on }) { const v = useSharedValue(on ? 1 : 0); useEffect(() => { v.value = to(on ? 1 : 0, 480); }, [on]); const a = useAnimatedStyle(() => ({ transform: [{ rotate: `${180 * v.value}deg` }] })); return <Animated.View style={[{ marginLeft: -4 }, a]}><Icon n="down" s={22} /></Animated.View>; }

/* ---------- Kartu permintaan masuk ---------- */
function Req({ r, p, inTree, st, twin, busy, onAnswer }) {
  const C = useC(), [role, setRole] = useState(r.role), same = !r.name || r.name.trim().toLowerCase() === p.n.trim().toLowerCase();
  return (
    <View style={{ backgroundColor: C.surf, borderWidth: 1, borderColor: C.edge, borderRadius: 24, padding: 16, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
        <Avatar p={p} tone={inTree ? 2 : 'sp'} s={54} />
        <View style={{ flex: 1 }}><T w={6} s={17} numberOfLines={3}>{p.n}</T><T s={14.5} c={C.grey}>{relText(st, r.person_id) || 'Belum ada di pohon'}</T>{!same && <T s={14.5} c={C.grey} numberOfLines={1}>{`Nama akun: ${r.name}`}</T>}</View>
      </View>
      {twin && <T s={14.5} c={C.danger}>{`Sudah ada akun lain yang terhubung ke ${nick(p)}. Pastikan dulu ini benar orangnya.`}</T>}
      <View style={{ gap: 8 }}><T s={15}>Minta izin <T w={6} s={15}>{ROLES[r.role].toLowerCase()}</T>. Kamu beri:</T><Seg label="Izin yang diberikan" items={SEGS} value={role} onChange={setRole} /></View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Go small ghost t="Tolak" busy={busy === 'n' + r.id} doing="Menolak" off={!!busy} onPress={() => onAnswer(r, false)} outer={{ flex: 1 }} style={{ paddingHorizontal: 8 }} />
        <Go small t="Terima" busy={busy === 'y' + r.id} doing="Menerima" off={!!busy} onPress={() => onAnswer(r, true, role)} outer={{ flex: 1.4 }} style={{ paddingHorizontal: 8 }} />
      </View>
    </View>
  );
}

/* ---------- Kartu undangan ---------- */
function Invite({ tree, inv, err, onRetry, onNew, busy, toast }) {
  const C = useC(), [done, setDone] = useState(false), [more, setMore] = useState(false);
  useEffect(() => { if (done) { const t = setTimeout(() => setDone(false), 2400); return () => clearTimeout(t); } }, [done]);
  useEffect(() => { setMore(false); setDone(false); }, [inv && inv.code]);
  const text = inv ? inviteText(tree.name, inv.url) : '';
  const doCopy = async () => { if (await copy(inv.url)) { setDone(true); toast({ t: 'Link undangan disalin' }); } else toast({ t: 'Link belum tersalin. Tekan lama linknya untuk menyalin.' }); };
  const send = () => Native.share({ message: text }).catch(() => {}); // dibatalkan pengguna juga masuk ke sini
  return (
    <View style={{ gap: 10 }}>
      <View style={{ backgroundColor: C.deep, borderRadius: 26, padding: 20, gap: 6 }}>
        <T d s={25} c={C.on} role="heading">Undang saudara</T>
        <T s={15} c={C.on} style={{ opacity: 0.88 }}>Mereka membuka link ini, memilih namanya di pohon, lalu minta izin. Kamu yang menerima atau menolak.</T>
        <View style={{ borderRadius: 25, height: 50, marginTop: 10, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' }}>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: C.on, opacity: 0.13 }]} />
          <T s={14.5} c={C.on} selectable={!!inv} numberOfLines={1} style={{ flex: 1, paddingLeft: 18, paddingRight: 8 }}>{inv ? inv.url.replace(/^https?:\/\//, '') : err ? 'Link belum ada' : 'Menyiapkan link…'}</T>
          {web && inv && <Press accessibilityLabel={done ? 'Link tersalin' : 'Salin link undangan'} onPress={doCopy} style={{ height: 44, minWidth: 84, marginRight: 3, paddingHorizontal: 16, borderRadius: 22, backgroundColor: C.fan, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}>{done && <Icon n="check" s={18} c={C.fant} w={2.2} />}<T w={6} s={15} c={C.fant}>{done ? 'Tersalin' : 'Salin'}</T></Press>}
        </View>
      </View>
      {err ? <Fail t={err} onRetry={onRetry} /> : (
        <>
          <Go t="Kirim lewat WhatsApp" off={!inv} onPress={() => Linking.openURL('https://wa.me/?text=' + encodeURIComponent(text)).catch(() => toast({ t: 'WhatsApp tidak bisa dibuka. Salin linknya saja.' }))} />
          {canShare && <Go ghost t="Kirim lewat aplikasi lain" off={!inv} onPress={send} />}
          {inv && <Link t={more ? 'Batal' : 'Buat link baru'} aria-expanded={more} onPress={() => setMore(m => !m)} />}
          <Expand open={more}><View style={{ gap: 12, paddingBottom: 6 }}><T s={15} c={C.grey}>Link yang sudah kamu kirim langsung mati dan harus diganti yang baru. Orang yang sudah kamu terima tetap bisa masuk.</T><Go small danger t="Matikan link lama dan buat baru" busy={busy} doing="Membuat" onPress={onNew} /></View></Expand>
        </>
      )}
    </View>
  );
}
