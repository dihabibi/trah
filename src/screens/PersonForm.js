import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { IO, useC } from '../theme';
import { Avatar, Btn, Err, Expand, Field, Icon, IconBtn, Press, Rise, Seg, T, Toggle, to } from '../ui/kit';
import { addPerson, KINDS, other, parents, patchPerson, patchUnion, rel, removePerson, shortName, unionsOf, whyNot } from '../data/kin';
import { pickPhoto } from '../ui/photo';
import { okYear } from './Detail';

const APath = Animated.createAnimatedComponent(Path);
const digits = v => v.replace(/\D/g, '');
const days = (m, y) => new Date(y || 2000, m, 0).getDate();
// Kembalikan { v } kalau tanggal benar, atau { bad: 'y'|'m'|'d' }. Tahun saja sudah cukup.
function readDate({ d, m, y }) {
  if (!y && !m && !d) return { v: null }; if (!okYear(y)) return { bad: 'y' };
  if (m && (+m < 1 || +m > 12)) return { bad: 'm' }; if (d && !m) return { bad: 'm' }; if (d && (+d < 1 || +d > days(+m, +y))) return { bad: 'd' };
  return { v: { y: +y, m: m ? +m : null, d: d ? +d : null } };
}
const show = b => ({ d: b && b.d ? String(b.d) : '', m: b && b.m ? String(b.m) : '', y: b && b.y ? String(b.y) : '' });
function DateRow({ v, set, bad, what }) {
  const f = (k, label, w, max) => <Field key={k} label={label} value={v[k]} onChangeText={x => set({ ...v, [k]: digits(x) })} bad={bad && bad.k === k ? bad.n : 0} inputMode="numeric" maxLength={max} aria-label={`${label} ${what}`} style={{ flex: w }} />;
  return <View style={{ flexDirection: 'row', gap: 8 }}>{f('d', 'Tanggal', 1, 2)}{f('m', 'Bulan', 1, 2)}{f('y', 'Tahun', 1.15, 4)}</View>;
}

export default function PersonForm({ st, id, edit, kind0, onBack, onSaved, onDeleted, toast }) {
  const C = useC(), p = st.people[id], n = shortName(p.n), us = unionsOf(st, id);
  const [kind, setKind] = useState(kind0 && !whyNot(st, id, kind0) ? kind0 : parents(st, id).length ? 'Anak' : 'Orang tua'), [why, setWhy] = useState('');
  const guess = k => { const o = k === 'Pasangan' ? p.g : k === 'Orang tua' && parents(st, id)[0] ? st.people[parents(st, id)[0]].g : null; return o === 'L' ? 'P' : o === 'P' ? 'L' : 'L'; };
  const [name, setName] = useState(edit ? p.n : ''), [g, setG] = useState(edit ? p.g : guess(kind)), touched = useRef(false), [ph, setPh] = useState(edit ? p.ph : null), [pl, setPl] = useState(edit ? p.pl : '');
  const [b, setB] = useState(show(edit && p.b)), [dead, setDead] = useState(edit ? p.dead : false), [d, setD] = useState(show(edit && p.d)), [wed, setWed] = useState(''), [weds, setWeds] = useState(Object.fromEntries(us.map(u => [u.id, u.y ? String(u.y) : '']))), [uni, setUni] = useState(us.length ? us[us.length - 1].id : null);
  const [bad, setBad] = useState({}), [ok, setOk] = useState(false), nameRef = useRef(), scr = useRef(), flip = useSharedValue(1), w = useSharedValue(0), ck = useSharedValue(0), [bw, setBw] = useState(0);
  const pick = k => { const q = whyNot(st, id, k); setWhy(q); if (q) return; setKind(k); if (!touched.current) setG(guess(k)); };
  const say = useMemo(() => { if (edit) return ''; const [q, x] = addPerson(st, id, kind, { n: 'x', g }, { id: '_', union: uni }); return `Di pohon nanti tertulis sebagai ${rel(q, x).toLowerCase()}.`; }, [kind, g, uni]);
  const letter = (name.trim()[0] || '').toUpperCase(), last = useRef(letter);
  if (last.current !== letter) { last.current = letter; if (!ph) flip.value = withSequence(to(0, 1), to(1, 460)); }
  const sFlip = useAnimatedStyle(() => ({ transform: [{ scaleX: flip.value }, { scale: 0.9 + 0.1 * flip.value }] }));
  const photo = async () => { try { const r = await pickPhoto(); if (r) { setPh(r); flip.value = withSequence(to(0, 1), to(1, 560)); } } catch { toast({ t: 'Foto ini tidak bisa dibuka. Coba foto lain.' }); } };
  const clear = k => bad[k] && setBad(q => ({ ...q, [k]: null }));

  const save = () => {
    if (ok) return;
    const B = readDate(b), D = dead ? readDate(d) : { v: null }, e = {}, c = Date.now();
    if (!name.trim()) e.n = c; if (B.bad) e.b = { k: B.bad, n: c }; if (D.bad) e.d = { k: D.bad, n: c }; else if (D.v && B.v && D.v.y < B.v.y) e.d = { k: 'y', n: c, t: 1 };
    if (wed && !okYear(wed)) e.w = c; for (const u in weds) if (weds[u] && !okYear(weds[u])) e[u] = c;
    setBad(e); if (Object.keys(e).length) { if (e.n) { nameRef.current && nameRef.current.focus(); scr.current && scr.current.scrollTo({ y: 0, animated: true }); } return; }
    const data = { n: name.trim().replace(/\s+/g, ' '), g, b: B.v, dead, d: D.v, pl: pl.trim(), ph };
    setOk(true); w.value = to(1, 480, IO); ck.value = withDelay(340, to(1, 400, IO), ReduceMotion.System);
    setTimeout(() => {
      if (edit) { let q = patchPerson(st, id, data); for (const u in weds) q = patchUnion(q, u, { y: weds[u] ? +weds[u] : null }); onSaved(q, id, false); } else { const [q, x] = addPerson(st, id, kind, data, { union: uni, wed: wed ? +wed : null }); onSaved(q, x, true); }
    }, 900);
  };
  const del = () => { const q = removePerson(st, id); if (!q) return toast({ t: id === st.me ? 'Kamu titik awal pohon ini, jadi tidak bisa dihapus.' : `${n} menghubungkan anggota lain. Hapus dulu yang di bawahnya.` }); onDeleted(q, n); };
  const sBtn = useAnimatedStyle(() => ({ width: bw ? bw + (54 - bw) * w.value : '100%' }), [bw]), sTxt = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, w.value * 3) })), aCk = useAnimatedProps(() => ({ strokeDashoffset: 22 * (1 - ck.value), strokeOpacity: ck.value > 0.01 ? 1 : 0 }));
  const rows = [
    <T key="h" d s={34} role="heading">{edit ? 'Ubah data' : 'Tambah keluarga'}</T>,
    !edit && <View key="k" style={{ gap: 8 }}><T w={6} s={14.5}>{`Hubungan dengan ${id === st.me ? 'kamu' : n}`}</T><Seg label="Hubungan" items={KINDS.map(k => [k, k])} value={kind} onChange={pick} off={k => !!whyNot(st, id, k)} /><T s={15} c={why ? C.danger : C.grey} aria-live="polite">{why || say}</T></View>,
    !edit && <Expand key="u" open={kind === 'Anak' && us.length > 1}><View style={{ gap: 8, paddingBottom: 4 }}><T w={6} s={14.5}>Dengan pasangan yang mana?</T><Seg label="Pasangan" items={us.map(u => [u.id, other(u, id) ? shortName(st.people[other(u, id)].n) : 'Belum diisi'])} value={uni} onChange={setUni} /></View></Expand>,
    <View key="p" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Press onPress={photo} accessibilityLabel="Pilih foto" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }} outer={{ flexShrink: 1 }}><Animated.View style={sFlip}>{ph || letter ? <Avatar p={{ n: name.trim() || '?', ph }} tone="sp" s={76} /> : <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: C.sp, alignItems: 'center', justifyContent: 'center' }}><Icon n="cam" s={26} c={C.spt} /></View>}</Animated.View><View style={{ flexShrink: 1 }}><T w={6}>{ph ? 'Ganti foto' : 'Pilih foto'}</T><T s={14.5} c={C.grey}>Tanpa foto, huruf depannya yang tampil.</T></View></Press>{ph && <IconBtn n="x" label="Hapus foto" onPress={() => setPh(null)} />}</View>,
    <View key="n"><Field ref={nameRef} label="Nama lengkap" value={name} onChangeText={v => { setName(v); clear('n'); }} bad={bad.n} maxLength={60} /><Err on={bad.n} t="Isi namanya dulu." /></View>,
    <Seg key="g" label="Jenis kelamin" items={[['L', 'Laki-laki'], ['P', 'Perempuan']]} value={g} onChange={v => { touched.current = true; setG(v); }} />,
    <View key="b" style={{ gap: 8 }}><T w={6} s={14.5}>Lahir</T><DateRow v={b} set={v => { setB(v); clear('b'); }} bad={bad.b} what="lahir" /><Err on={bad.b} t={bad.b && bad.b.k === 'y' ? 'Tahunnya belum benar, misalnya 1966.' : 'Tanggal atau bulannya belum benar. Bulan diisi angka 1 sampai 12.'} /><T s={14} c={C.grey}>Kalau tidak hafal, isi tahunnya saja.</T></View>,
    <Field key="l" label="Tempat lahir" value={pl} onChangeText={setPl} maxLength={60} />,
    !edit && <Expand key="w" open={kind === 'Pasangan'}><View style={{ paddingVertical: 3 }}><Field label="Tahun menikah" value={wed} onChangeText={v => { setWed(digits(v)); clear('w'); }} bad={bad.w} inputMode="numeric" maxLength={4} /></View></Expand>,
    edit && us.filter(u => other(u, id)).map(u => <View key={u.id} style={{ marginBottom: 2 }}><Field label={`Tahun menikah dengan ${shortName(st.people[other(u, id)].n)}`} value={weds[u.id]} onChangeText={v => { setWeds(q => ({ ...q, [u.id]: digits(v) })); clear(u.id); }} bad={bad[u.id]} inputMode="numeric" maxLength={4} /></View>),
    <View key="d"><Toggle t="Sudah wafat" on={dead} onChange={v => { setDead(v); if (v) setTimeout(() => scr.current && scr.current.scrollToEnd({ animated: true }), 420); }} /><Expand open={dead}><View style={{ gap: 8, paddingVertical: 4 }}><DateRow v={d} set={v => { setD(v); clear('d'); }} bad={bad.d} what="wafat" /><Err on={bad.d} t={bad.d && bad.d.t ? 'Tahun wafatnya lebih awal dari tahun lahir.' : 'Tanggal wafatnya belum benar.'} /></View></Expand></View>,
    edit && id !== st.me && <Btn key="x" danger t={`Hapus ${n} dari pohon`} onPress={del} outer={{ marginTop: 6 }} />,
  ];
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={StyleSheet.absoluteFill}>
      <ScrollView ref={scr} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 62, paddingHorizontal: 24, paddingBottom: 110 }}><View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', gap: 13 }}>{rows.map((x, j) => x && <Rise key={j} d={230 + j * 42} y={30}>{x}</Rise>)}</View></ScrollView>
      <View style={{ position: 'absolute', left: 10, top: 10, backgroundColor: C.bg, borderRadius: 22 }}><IconBtn n="x" label="Tutup" onPress={onBack} /></View>
      <Rise d={420} y={90} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 18, alignItems: 'center', backgroundColor: C.bg }}>
        <View style={{ width: '100%', maxWidth: 480, alignItems: 'center' }} onLayout={e => setBw(e.nativeEvent.layout.width)}>
          <Animated.View style={sBtn}><Press accessibilityLabel="Simpan" onPress={save} style={{ height: 54, borderRadius: 27, backgroundColor: C.btn, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><Animated.View style={sTxt}><T w={6} c={C.btnt}>Simpan</T></Animated.View><Svg pointerEvents="none" width={26} height={26} viewBox="0 0 24 24" style={{ position: 'absolute' }}><APath d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={C.btnt} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[22, 22]} animatedProps={aCk} /></Svg></Press></Animated.View>
        </View>
      </Rise>
    </KeyboardAvoidingView>
  );
}
