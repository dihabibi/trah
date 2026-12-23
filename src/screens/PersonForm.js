import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence } from 'react-native-reanimated';
import { IO, useC } from '../theme';
import { Avatar, Btn, Err, Expand, Field, Flip, Grow, Icon, IconBtn, originOf, Press, Rise, Seg, Slide, Swap, T, Toggle, to, Ready } from '../ui/kit';
import { cfg, wait } from '../ui/cfg';
import { addPerson, byDate, elder, KINDS, kidsOf, lineOf, other, parents, patchPerson, patchUnion, place, rapi, rel, removePerson, nick, shortName, unionsOf, whyNot } from '../data/kin';
import { guessGender } from '../data/gender';
import { guessNicks } from '../data/nick';
import { pickPhoto } from '../ui/photo';
import { okYear } from './Detail';

const web = Platform.OS === 'web';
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

// Tinggi keyboard di web, supaya isi halaman masih bisa digulir sampai di atasnya
function useKeyboard() {
  const [h, setH] = useState(0);
  useEffect(() => { const v = web && window.visualViewport; if (!v) return; const f = () => { const k = Math.round(window.innerHeight - v.height); setH(k > 120 ? k : 0); }; v.addEventListener('resize', f); return () => v.removeEventListener('resize', f); }, []);
  return h;
}
// Nama panggilan. Saat diketuk, tebakannya terbuka tepat di bawah kolom dan halamannya digeser supaya
// kolom dan tebakan sama-sama kelihatan di atas keyboard. Memilih tebakan tidak menutup keyboard.
const Nick = forwardRef(function Nick({ value, auto, tips, onPick, onType, scr, at }, ref) {
  const C = useC(), [on, setOn] = useState(false), [typed, setTyped] = useState(false), box = useRef(null), inp = useRef(null), y = useRef(0), bar = useRef(null), t = useRef(0), q = value.trim().toLowerCase();
  useImperativeHandle(ref, () => ({ focus: () => inp.current && inp.current.focus() }));
  // Sedang mengetik sendiri: yang cocok naik ke depan
  const list = typed && q ? [...tips].sort((a, b) => rank(a, q) - rank(b, q)) : tips, cols = []; for (let i = 0; i < list.length; i += 2) cols.push(list.slice(i, i + 2));
  const seen = () => {
    const s = scr.current; if (!s) return;
    if (!web) return s.scrollTo({ y: Math.max(0, y.current - 20), animated: true });
    const v = window.visualViewport, r = box.current && box.current.getBoundingClientRect(); if (!r) return;
    const top = v ? v.offsetTop : 0, end = top + (v ? v.height : window.innerHeight), low = r.top + 58 + 140 - end + 8, high = r.top - (top + 66), d = low > 0 ? Math.min(low, Math.max(high, 0) || low) : high < 0 ? high : 0;
    if (Math.abs(d) > 4) s.scrollTo({ y: at.current + d, animated: cfg.k > 0 });
  };
  useEffect(() => { if (!on) return; const v = web && window.visualViewport, a = [90, 420].map(ms => setTimeout(seen, ms)), f = () => setTimeout(seen, 60); if (v) v.addEventListener('resize', f); return () => { a.forEach(clearTimeout); if (v) v.removeEventListener('resize', f); }; }, [on]);
  return (
    <View ref={box} collapsable={false} onLayout={e => { y.current = e.nativeEvent.layout.y; }}>
      <Field ref={inp} label="Nama panggilan" autoCapitalize="words" autoCorrect={false} spellCheck={false} value={value} selectTextOnFocus onChangeText={v => { setTyped(true); onType(v); }} maxLength={24} returnKeyType="done" onFocus={() => { clearTimeout(t.current); setTyped(false); setOn(true); }} onBlur={() => { t.current = setTimeout(() => setOn(false), 140); if (!q) onPick(null, true); }} />
      <Expand open={on && tips.length > 1} ms={320} bleed={24}>
        <View onMouseDown={e => e.preventDefault()} style={{ marginHorizontal: -24, paddingTop: 10 }}>
          <T s={14} c={C.grey} style={{ paddingHorizontal: 24, marginBottom: 8 }}>Mungkin dipanggil</T>
          <ScrollView ref={bar} horizontal keyboardShouldPersistTaps="always" showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, gap: 8, paddingBottom: 4 }}>{cols.map((c, i) => <View key={i} style={{ gap: 8 }}>{c.map((x, j) => {
            const me = x.toLowerCase() === q; return <Grow key={x} d={Math.min(i, 7) * 40 + j * 20}><Press role="radio" aria-checked={me} accessibilityLabel={`Pilih panggilan ${x}`} onPress={() => { setTyped(false); onPick(x, x === tips[0]); }} style={{ height: 42, minWidth: 54, paddingHorizontal: 16, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: me ? C.btn : C.soft }}><T cap w={6} s={15.5} c={me ? C.btnt : C.ink}>{x}</T></Press></Grow>; })}</View>)}</ScrollView>
        </View>
      </Expand>
      <Expand open={!on && auto && tips.length > 1} ms={260}><T s={14} c={C.grey} style={{ paddingTop: 7 }}>Diambil dari nama depan. Ketuk untuk melihat tebakan lain.</T></Expand>
    </View>
  );
});
const rank = (x, q) => { const l = x.toLowerCase(); return l === q ? 0 : l.startsWith(q) ? 1 : l.includes(q) ? 2 : 3; };

export default function PersonForm({ st, own = true, id, edit, kind0, onBack, onSaved, onDeleted, toast }) {
  const C = useC(), p = st.people[id], n = nick(p), us = unionsOf(st, id);
  const [kind, setKind] = useState(kind0 && !whyNot(st, id, kind0) ? kind0 : parents(st, id).length ? 'Anak' : 'Orang tua'), [why, setWhy] = useState('');
  const guess = k => { const o = k === 'Pasangan' ? p.g : k === 'Orang tua' && parents(st, id)[0] ? st.people[parents(st, id)[0]].g : null; return o === 'L' ? 'P' : o === 'P' ? 'L' : null; }; // pasangan dan orang tua kedua: kebalikannya
  const [name, setName] = useState(edit ? p.n : ''), [call, setCall] = useState(edit && p.k && p.k !== shortName(p.n) ? p.k : null), [pickG, setPickG] = useState(edit ? p.g : null), [ph, setPh] = useState(edit ? p.ph : null), [pl, setPl] = useState(edit ? p.pl : '');
  const [b, setB] = useState(show(edit && p.b)), [dead, setDead] = useState(edit ? p.dead : false), [d, setD] = useState(show(edit && p.d)), [wed, setWed] = useState(''), [weds, setWeds] = useState(Object.fromEntries(us.map(u => [u.id, u.y ? String(u.y) : '']))), [uni, setUni] = useState(us.length ? us[us.length - 1].id : null);
  const [bad, setBad] = useState({}), [ok, setOk] = useState(false), [away, setAway] = useState(false), btn = useRef(), nameRef = useRef(), nickRef = useRef(), scr = useRef(), at = useRef(0), kb = useKeyboard(), flip = useSharedValue(1), w = useSharedValue(0), [bw, setBw] = useState(0);
  const pick = k => { const q = whyNot(st, id, k); setWhy(q); if (q) return; setKind(k); };
  // Jenis kelamin: pilihan sendiri > hubungan (pasangan) > tebakan dari nama
  const byRel = edit ? null : guess(kind), byName = useMemo(() => guessGender(name).g, [name]), g = pickG || byRel || byName;
  const hint = pickG ? '' : byRel ? 'Mengikuti pasangannya. Ketuk kalau salah.' : byName ? 'Ditebak dari namanya. Ketuk kalau salah.' : name.trim().length > 2 ? 'Belum bisa ditebak dari namanya, pilih dulu ya.' : '';
  // Kakak atau adik: ditanyakan hanya kalau tanggal lahirnya belum bisa menjawab
  const line = lineOf(st, st.me), group = edit ? p.pu : kind === 'Saudara' ? p.pu : kind === 'Anak' ? uni : null, sibs = group ? kidsOf(st, group).filter(x => !edit || x.id !== id) : [];
  const by = edit ? sibs.find(x => line[x.id]) : kind === 'Saudara' ? p : null, born = readDate(b).v, ends = !edit && kind === 'Anak' && sibs.length > 0;
  const was = edit && by ? elder(st, id, by.id) : null, [older, setOlder] = useState(was), askAge = by ? !byDate({ b: born }, by) : ends && sibs.some(x => !byDate({ b: born }, x)), byN = by && (by.id === st.me && !st.tamu ? 'kamu' : nick(by)), rest = sibs.length - (by && !edit ? 1 : 0) - (by && edit ? 1 : 0);
  const ageHint = older == null ? (by ? 'Kalau dikosongkan, tertulis Saudara saja.' : 'Boleh dikosongkan.') : (by ? rest > 0 : sibs.length > 1) ? `Urutan lengkapnya bisa diatur di halaman ${by ? nick(by) : n}.` : '';
  const say = useMemo(() => { if (edit) return ''; if (kind !== 'Pasangan' && !g) return 'Sebutannya muncul setelah namanya diisi.'; const [q, x] = addPerson(st, id, kind, { n: 'x', g }, { id: '_', union: uni, older: askAge ? older : null }); return `Di pohon nanti tertulis sebagai ${rel(q, x).toLowerCase()}.`; }, [kind, g, uni, older, askAge]);
  // Panggilan ikut nama depan sampai diubah sendiri. call null = masih otomatis.
  const tips = useMemo(() => guessNicks(name, Object.values(st.people).filter(x => x.id !== id || !edit)), [name]), auto = tips[0] || '', called = call ?? auto;
  const letter = (called.trim()[0] || '').toUpperCase(), last = useRef(letter);
  if (last.current !== letter) { last.current = letter; }
  const sFlip = useAnimatedStyle(() => ({ transform: [{ scaleX: flip.value }, { scale: 0.9 + 0.1 * flip.value }] }));
  const photo = async () => { try { const r = await pickPhoto(); if (r) { setPh(r); flip.value = withSequence(to(0, 1), to(1, 560)); } } catch { toast({ t: 'Foto ini tidak bisa dibuka. Coba foto lain.' }); } };
  const clear = k => bad[k] && setBad(q => ({ ...q, [k]: null }));

  const save = () => {
    if (ok) return;
    const B = readDate(b), D = dead ? readDate(d) : { v: null }, e = {}, c = Date.now();
    if (!name.trim()) e.n = c; if (!g && !edit) e.g = c; if (B.bad) e.b = { k: B.bad, n: c }; if (D.bad) e.d = { k: D.bad, n: c }; else if (D.v && B.v && D.v.y < B.v.y) e.d = { k: 'y', n: c, t: 1 };
    if (wed && !okYear(wed)) e.w = c; for (const u in weds) if (weds[u] && !okYear(weds[u])) e[u] = c;
    setBad(e); if (Object.keys(e).length) { if (e.n) { nameRef.current && nameRef.current.focus(); scr.current && scr.current.scrollTo({ y: 0, animated: true }); } return; }
    const data = { n: rapi(name), k: rapi(called) || auto, g, b: B.v, dead, d: D.v, pl: rapi(pl), ph };
    // Tombolnya mengecil jadi bulatan bergambar orangnya, lalu bulatan itu terbang ke tempatnya
    setOk(true); w.value = to(1, 400, IO);
    wait(620, () => originOf(btn, spot => { setAway(true); const o = spot && cfg.k ? spot : null;
      if (edit) { let q = patchPerson(st, id, data); if (askAge && older != null && by) q = place(q, p.pu, id, by.id, older); for (const u in weds) q = patchUnion(q, u, { y: weds[u] ? +weds[u] : null }); onSaved(q, id, false, o); } else { const [q, x] = addPerson(st, id, kind, data, { union: uni, wed: wed ? +wed : null, older: askAge ? older : null }); onSaved(q, x, true, o); }
    }));
  };
  const del = () => { const q = removePerson(st, id); if (!q) return toast({ t: id === st.me ? 'Kamu titik awal pohon ini, jadi tidak bisa dihapus.' : `${n} menghubungkan anggota lain. Hapus dulu yang di bawahnya.` }); onDeleted(q, n); };
  const sBtn = useAnimatedStyle(() => ({ width: bw ? bw + (54 - bw) * w.value : '100%' }), [bw]), sTxt = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, w.value * 3) }));
  const rows = [
    <T key="h" d s={34} role="heading">{edit ? 'Ubah data' : 'Tambah keluarga'}</T>,
    !edit && <View key="k" style={{ gap: 8 }}><T w={6} s={14.5}>{`Hubungan dengan ${id === st.me && !st.tamu ? 'kamu' : n}`}</T><Seg label="Hubungan" items={KINDS.map(k => [k, k])} value={kind} onChange={pick} off={k => !!whyNot(st, id, k)} /><Swap k={why || say}><T s={15} c={why ? C.danger : C.grey} aria-live="polite">{why || say}</T></Swap></View>,
    !edit && <Expand key="u" open={kind === 'Anak' && us.length > 1}><View style={{ gap: 8, paddingBottom: 4 }}><T w={6} s={14.5}>Dengan pasangan yang mana?</T><Seg label="Pasangan" items={us.map(u => [u.id, other(u, id) ? nick(st.people[other(u, id)]) : 'Belum diisi'])} value={uni} onChange={setUni} /></View></Expand>,
    <Expand key="o" open={!!askAge}><View style={{ gap: 8, paddingBottom: 4 }}><T w={6} s={14.5}>{by ? `Kakak atau adik ${byN}?` : 'Urutan lahir'}</T><Seg label={by ? `Kakak atau adik ${byN}` : 'Urutan lahir'} items={by ? [['tua', 'Kakak'], ['muda', 'Adik']] : [['tua', 'Paling tua'], ['muda', 'Paling muda']]} value={older == null ? null : older ? 'tua' : 'muda'} onChange={v => setOlder(v === 'tua')} /><Expand open={!!ageHint} ms={320}><T s={14} c={C.grey}>{ageHint || ' '}</T></Expand></View></Expand>,
    <View key="p" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Press onPress={photo} accessibilityLabel="Pilih foto" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }} outer={{ flexShrink: 1 }}><Animated.View style={sFlip}><Flip k={ph ? 'foto' : letter}>{ph || letter ? <Avatar p={{ n: name.trim() || '?', k: called.trim(), ph }} tone="sp" s={76} /> : <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: C.sp, alignItems: 'center', justifyContent: 'center' }}><Icon n="cam" s={26} c={C.spt} /></View>}</Flip></Animated.View><View style={{ flexShrink: 1 }}><T w={6}>{ph ? 'Ganti foto' : 'Pilih foto'}</T><T s={14.5} c={C.grey}>Tanpa foto, huruf depannya yang tampil.</T></View></Press>{ph && <IconBtn n="x" label="Hapus foto" onPress={() => setPh(null)} />}</View>,
    <View key="n"><Field ref={nameRef} label="Nama lengkap" autoCapitalize="words" autoCorrect={false} spellCheck={false} value={name} onChangeText={v => { setName(v); clear('n'); }} bad={bad.n} maxLength={60} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => nickRef.current && nickRef.current.focus()} /><Err on={bad.n} t="Isi namanya dulu." /></View>,
    <Nick key="c" ref={nickRef} value={called} auto={call == null} tips={tips} onPick={(x, first) => setCall(first ? null : x)} onType={setCall} scr={scr} at={at} />,
    <View key="g"><Seg label="Jenis kelamin" bad={bad.g} items={[['L', 'Laki-laki'], ['P', 'Perempuan']]} value={g} onChange={v => { setPickG(v); clear('g'); }} /><Expand open={!!hint || !!bad.g} ms={360}><Swap k={bad.g && !g ? 'bad' : hint} style={{ paddingTop: 8 }}><T s={14} c={bad.g && !g ? C.danger : C.grey}>{bad.g && !g ? 'Pilih laki-laki atau perempuan dulu.' : hint || ' '}</T></Swap></Expand></View>,
    <View key="b" style={{ gap: 8 }}><T w={6} s={14.5}>Lahir</T><DateRow v={b} set={v => { setB(v); clear('b'); }} bad={bad.b} what="lahir" /><Err on={bad.b} t={bad.b && bad.b.k === 'y' ? 'Tahunnya belum benar, misalnya 1966.' : 'Tanggal atau bulannya belum benar. Bulan diisi angka 1 sampai 12.'} /><T s={14} c={C.grey}>Kalau tidak hafal, isi tahunnya saja.</T></View>,
    <Field key="l" label="Tempat lahir" autoCapitalize="words" autoCorrect={false} spellCheck={false} value={pl} onChangeText={setPl} maxLength={60} />,
    !edit && <Expand key="w" open={kind === 'Pasangan'}><View style={{ paddingVertical: 3 }}><Field label="Tahun menikah" value={wed} onChangeText={v => { setWed(digits(v)); clear('w'); }} bad={bad.w} inputMode="numeric" maxLength={4} /></View></Expand>,
    edit && us.filter(u => other(u, id)).map(u => <View key={u.id} style={{ marginBottom: 2 }}><Field label={`Tahun menikah dengan ${nick(st.people[other(u, id)])}`} value={weds[u.id]} onChangeText={v => { setWeds(q => ({ ...q, [u.id]: digits(v) })); clear(u.id); }} bad={bad[u.id]} inputMode="numeric" maxLength={4} /></View>),
    <View key="d"><Toggle t="Sudah wafat" on={dead} onChange={v => { setDead(v); if (v) setTimeout(() => scr.current && scr.current.scrollToEnd({ animated: true }), 420); }} /><Expand open={dead}><View style={{ gap: 8, paddingVertical: 4 }}><DateRow v={d} set={v => { setD(v); clear('d'); }} bad={bad.d} what="wafat" /><Err on={bad.d} t={bad.d && bad.d.t ? 'Tahun wafatnya lebih awal dari tahun lahir.' : 'Tanggal wafatnya belum benar.'} /></View></Expand></View>,
    edit && own && id !== st.me && <Btn key="x" danger t={`Hapus ${n} dari pohon`} onPress={del} outer={{ marginTop: 6 }} />,
  ];
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={StyleSheet.absoluteFill}>
      <ScrollView ref={scr} onScroll={e => { at.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={32} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 62, paddingHorizontal: 24, paddingBottom: 110 + kb }}><View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', gap: 13 }}>{rows.map((x, j) => x && <Rise key={j} d={230 + j * 42} y={30}>{x}</Rise>)}</View></ScrollView>
      <View style={{ position: 'absolute', left: 10, top: 10 }}><Ready n="x" style={{ backgroundColor: C.bg, borderRadius: 22 }}><IconBtn n="x" label="Tutup" onPress={onBack} /></Ready></View>
      <Slide d={360} ms={700} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: 18, alignItems: 'center', backgroundColor: C.bg, boxShadow: `0 -6px 12px ${C.bg}` }}>
        <View style={{ width: '100%', maxWidth: 480, alignItems: 'center' }} onLayout={e => setBw(e.nativeEvent.layout.width)}>
          <Animated.View ref={btn} collapsable={false} style={[sBtn, away && { opacity: 0 }]}><Press accessibilityLabel="Simpan" onPress={save} style={{ height: 54, borderRadius: 27, backgroundColor: C.btn, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}><Animated.View style={sTxt}><T cap w={6} c={C.btnt}>Simpan</T></Animated.View>{ok && <Grow d={210} from={0.2} style={{ position: 'absolute' }}><Avatar p={{ n: name.trim() || '?', k: rapi(called), ph }} tone={0} s={54} /></Grow>}</Press></Animated.View>
        </View>
      </Slide>
    </KeyboardAvoidingView>
  );
}
