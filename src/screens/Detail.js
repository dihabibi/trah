import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useC } from '../theme';
import { Avatar, Btn, CLIP, Expand, Field, IconBtn, originOf, Press, Rise, T, to } from '../ui/kit';
import { climb, cmpBirth, kids, lifeOf, newId, parents, partners, patchPerson, rel, rootOf, shortName, siblings, trahName } from '../data/kin';

const YEAR = new Date().getFullYear();
export const okYear = v => /^\d{3,4}$/.test(String(v).trim()) && +v >= 1000 && +v <= YEAR;

function family(st, id) {
  const p = st.people[id], g = (x, l, q, n) => (st.people[x].g === 'L' ? l : st.people[x].g === 'P' ? q : n);
  return [...partners(st, id).map(x => [x, g(x, 'Suami', 'Istri', 'Pasangan'), 'sp']), ...kids(st, id).map(k => [k.id, 'Anak', 2]), ...parents(st, id).map(x => [x, g(x, 'Bapak', 'Ibu', 'Orang tua'), 0]),
    ...siblings(st, id).map(k => [k.id, k.b?.y && p.b?.y && k.b.y !== p.b.y ? (cmpBirth(k, p) < 0 ? 'Kakak' : 'Adik') : 'Saudara', 1])];
}
export default function Detail({ st, id, kind, spouse, update, onBack, onOpen, onEdit, onAdd, onTrah, toast, closing }) {
  const C = useC(), p = st.people[id], land = kind === 'land';
  const bg = spouse ? C.sp : C.deep, fg = spouse ? C.spt : C.on, sub = spouse ? C.spt : C.deepa, [z, setZ] = useState({ w: 390, h: 760 });
  const [form, setForm] = useState(null), [fresh, setFresh] = useState(null), scr = useRef(), refs = useRef({}), big = useSharedValue(0), sh = useSharedValue(0), y0 = useRef(0);
  useEffect(() => { big.value = withDelay(180, to(1, 1000), ReduceMotion.System); sh.value = withDelay(240, to(1, 820), ReduceMotion.System); }, []);
  useEffect(() => { if (closing) sh.value = to(0, 380); }, [closing]);
  const sBig = useAnimatedStyle(() => ({ opacity: big.value, transform: [{ scale: 0.4 + 0.6 * big.value }, { rotate: `${-8 * (1 - big.value)}deg` }] }));
  const sSh = useAnimatedStyle(() => ({ transform: [land ? { translateX: (1 - sh.value) * z.w } : { translateY: (1 - sh.value) * z.h }] }), [z, land]);
  const fam = family(st, id), life = lifeOf(st, id), r = rel(st, id), top = climb(st, id), otherTrah = top !== rootOf(st) && parents(st, id).length > 0 ? top : null;
  const heroH = land ? z.h : p.ph ? 300 : 284, lw = Math.round(z.w * 0.38);
  const years = p.b?.y ? (p.dead ? (p.d?.y ? `${p.b.y} – ${p.d.y}` : `Lahir ${p.b.y}, sudah wafat`) : `Lahir ${p.b.y}`) : p.dead ? (p.d?.y ? `Wafat ${p.d.y}` : 'Sudah wafat') : 'Tahun lahir belum diisi';
  const openForm = s => { setForm({ id: s ? s.id : null, y: s ? String(s.y) : '', t: s ? s.t : '', x: s ? s.x || '' : '', bad: {} }); setTimeout(() => scr.current && scr.current.scrollTo({ y: Math.max(0, y0.current - 16), animated: true }), 60); };
  const save = () => {
    const bad = { y: okYear(form.y) ? 0 : (form.bad.y || 0) + 1, t: form.t.trim() ? 0 : (form.bad.t || 0) + 1 }; if (bad.y || bad.t) return setForm({ ...form, bad });
    const s = { id: form.id || newId(), y: +form.y, t: form.t.trim(), x: form.x.trim() }; update(q => patchPerson(q, id, { s: [...q.people[id].s.filter(e => e.id !== s.id), s] })); setFresh(s.id); setForm(null); toast({ t: form.id ? 'Cerita diperbarui' : 'Cerita ditambahkan' });
  };
  const del = () => { const old = p.s; update(q => patchPerson(q, id, { s: old.filter(e => e.id !== form.id) })); setForm(null); toast({ t: 'Cerita dihapus', act: { t: 'Urungkan', f: () => update(q => patchPerson(q, id, { s: old })) } }); };
  return (
    <View style={StyleSheet.absoluteFill} onLayout={e => setZ({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: land ? lw : '100%', height: heroH, overflow: 'hidden', backgroundColor: bg }}>
        <Animated.View pointerEvents="none" style={[p.ph ? { position: 'absolute', right: land ? 44 : 24, top: 74 } : { position: 'absolute', right: land ? 30 : -6, top: land ? 30 : 46 }, sBig]}>{p.ph ? <Image source={{ uri: p.ph }} style={{ width: land ? 120 : 124, height: land ? 120 : 124, borderRadius: 62 }} /> : <T d s={land ? 210 : 270} c={fg} style={{ opacity: 0.13, lineHeight: land ? 230 : 290 }} aria-hidden>{shortName(p.n)[0].toUpperCase()}</T>}</Animated.View>
        <View style={{ position: 'absolute', left: 24, right: p.ph && !land ? 160 : 40, bottom: land ? 24 : 50 }}>
          <Rise d={260}><T w={5} c={sub}>{r === 'Kamu' ? 'Ini kamu' : /kerabat|besan/i.test(r) ? r : r + ' kamu'}</T></Rise>
          <Rise d={330}><T d role="heading" s={p.n.length > 16 || p.ph ? 32 : 40} c={fg} style={{ marginVertical: 4 }}>{p.n}</T></Rise>
          <Rise d={400}><T d s={20} c={fg} style={{ opacity: 0.9 }}>{years}</T></Rise>
        </View>
      </View>
      <View style={{ position: 'absolute', left: 10, top: 10, width: land ? lw - 40 : undefined, right: land ? undefined : 10, flexDirection: 'row', justifyContent: 'space-between' }}><IconBtn n={kind === 'desk' ? 'x' : 'back'} label="Kembali" c={fg} onPress={onBack} /><IconBtn n="edit" label="Ubah data" c={fg} ref={x => { refs.current.edit = x; }} onPress={() => originOf(refs.current.edit, q => onEdit(q))} /></View>
      <Animated.View style={[{ position: 'absolute', left: land ? lw - 28 : 0, right: 0, top: land ? 0 : heroH - 28, bottom: 0, backgroundColor: C.bg, borderTopLeftRadius: 30, borderTopRightRadius: land ? 0 : 30, borderBottomLeftRadius: land ? 30 : 0, overflow: CLIP }, sSh]}>
        <ScrollView ref={scr} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 22, paddingBottom: 100 }}>
          {fam.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 4, paddingBottom: 6 }}>{fam.map(([x, t, tone], i) => (
            <Rise key={x} d={440 + Math.min(i, 8) * 55} y={34}><Press ref={q => { refs.current[x] = q; }} accessibilityLabel={`${shortName(st.people[x].n)}, ${t}`} onPress={() => originOf(refs.current[x], q => onOpen(x, q))} style={{ width: 80, alignItems: 'center' }}><Avatar p={st.people[x]} tone={tone} s={58} /><T w={6} s={14.5} numberOfLines={1} style={{ marginTop: 6 }}>{shortName(st.people[x].n)}</T><T s={13} c={C.grey}>{t}</T></Press></Rise>))}</ScrollView>}
          <View style={{ paddingHorizontal: 24 }}>
            {otherTrah && <Rise d={520}><Btn small ghost t={'Lihat ' + trahName(st, otherTrah)} onPress={() => onTrah(otherTrah)} outer={{ marginTop: 14 }} /></Rise>}
            <T d s={25} style={{ marginTop: 18, marginBottom: 4 }} onLayout={e => { y0.current = e.nativeEvent.layout.y; }}>Cerita hidup</T>
            <Expand open={!!form}>{form && <View style={{ gap: 8, paddingTop: 10, paddingBottom: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}><Field label="Tahun" value={form.y} onChangeText={v => setForm({ ...form, y: v.replace(/\D/g, ''), bad: {} })} bad={form.bad.y} inputMode="numeric" maxLength={4} style={{ width: 98 }} /><Field label="Ceritanya apa?" value={form.t} onChangeText={v => setForm({ ...form, t: v, bad: {} })} bad={form.bad.t} maxLength={120} style={{ flex: 1 }} /></View>
              <Field multiline label="Cerita lengkapnya, boleh kosong" value={form.x} onChangeText={v => setForm({ ...form, x: v })} maxLength={600} />
              <View style={{ flexDirection: 'row', gap: 8 }}>{form.id && <Btn small danger t="Hapus" onPress={del} />}<Btn small t="Simpan cerita" onPress={save} outer={{ flex: 1 }} /></View></View>}</Expand>
            {life.length === 0 && !form && <T c={C.grey} style={{ paddingVertical: 10 }}>Belum ada cerita. Tambahkan yang pertama.</T>}
            {life.map((e, i) => <Row key={e.k} e={e} i={i} fresh={fresh === e.k} onPress={e.story ? () => openForm(e.story) : null} />)}
          </View>
        </ScrollView>
        <Rise d={520} y={80} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, padding: 16, paddingBottom: 18, backgroundColor: C.bg }}><Btn ghost t={form ? 'Batal' : 'Tambah cerita'} onPress={() => (form ? setForm(null) : openForm())} outer={{ flex: 1 }} style={{ paddingHorizontal: 6 }} /><Btn refB={q => { refs.current.add = q; }} t="Tambah keluarga" onPress={() => originOf(refs.current.add, q => onAdd(q))} outer={{ flex: 1 }} style={{ paddingHorizontal: 6 }} /></Rise>
      </Animated.View>
    </View>
  );
}
function Row({ e, i, fresh, onPress }) {
  const C = useC(), f = useSharedValue(fresh ? 1 : 0); useEffect(() => { if (fresh) { f.value = 1; f.value = withDelay(500, withTiming(0, { duration: 1100 })); } }, [fresh]);
  const a = useAnimatedStyle(() => ({ opacity: f.value }));
  return (
    <Rise d={fresh ? 120 : 560 + Math.min(i, 9) * 45} y={26}><Pressable disabled={!onPress} onPress={onPress} accessibilityLabel={onPress ? `Ubah cerita: ${e.t}` : undefined} style={{ flexDirection: 'row', gap: 8, paddingVertical: 13, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -10, right: -10, top: 0, bottom: 0, borderRadius: 14, backgroundColor: C.soft }, a]} />
      <T d s={23} c={C.acct} style={{ width: 70, lineHeight: 26 }}>{e.y}</T><View style={{ flex: 1 }}><T w={6}>{e.t}</T>{!!e.x && <T s={14.5} c={C.grey}>{e.x}</T>}</View>
    </Pressable></Rise>
  );
}
