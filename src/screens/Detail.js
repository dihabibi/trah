import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useC } from '../theme';
import { Avatar, Btn, CLIP, Expand, Field, Fly, IconBtn, later, originOf, Press, Ready, Rise, Slide, T, to } from '../ui/kit';
import { climb, kids, kidsOf, lifeOf, newId, other, parents, partners, patchPerson, rel, relTo, rootOf, nick, setOrder, siblings, trahName, unionsOf, unsure } from '../data/kin';
import Order from '../ui/Order';
import { wait } from '../ui/cfg';

const YEAR = new Date().getFullYear();
export const okYear = v => /^\d{3,4}$/.test(String(v).trim()) && +v >= 1000 && +v <= YEAR;

function family(st, id) {
  const r = x => relTo(st, id, x);
  return [...partners(st, id).map(x => [x, r(x), 'sp']), ...kids(st, id).map(k => [k.id, r(k.id), 2]), ...parents(st, id).map(x => [x, r(x), 0]), ...siblings(st, id).map(k => [k.id, r(k.id), 1])];
}
export default function Detail({ st, ro, onMe, spot, hide, id, origin, kind, spouse, update, onBack, onOpen, onEdit, onAdd, onTrah, toast }) {
  const C = useC(), p = st.people[id], land = kind === 'land';
  const bg = spouse ? C.sp : C.deep, fg = spouse ? C.spt : C.on, sub = spouse ? C.spt : C.deepa, [z, setZ] = useState({ w: 390, h: 760 });
  const [form, setForm] = useState(null), [fresh, setFresh] = useState(null), scr = useRef(), refs = useRef({}), y0 = useRef(0), sheetY = useRef(0), bodyY = useRef(0), keep = useRef(null);
  if (form) keep.current = form; const last = form || keep.current; // isi form tetap ada selama menutup
  const fam = family(st, id), life = lifeOf(st, id), r = rel(st, id), top = climb(st, id), otherTrah = top !== rootOf(st) && parents(st, id).length > 0 ? top : null;
  const heroH = land ? z.h : p.ph ? 300 : 284, lw = Math.round(z.w * 0.38);
  const years = p.b?.y ? (p.dead ? (p.d?.y ? `${p.b.y} – ${p.d.y}` : `Lahir ${p.b.y}, sudah wafat`) : `Lahir ${p.b.y}`) : p.dead ? (p.d?.y ? `Wafat ${p.d.y}` : 'Sudah wafat') : 'Tahun lahir belum diisi';
  const openForm = s => { setForm({ id: s ? s.id : null, y: s ? String(s.y) : '', t: s ? s.t : '', x: s ? s.x || '' : '', bad: {} }); setTimeout(() => scr.current && scr.current.scrollTo({ y: Math.max(0, sheetY.current + bodyY.current + y0.current - (land ? 0 : 56)), animated: true }), 60); };
  const save = () => {
    const bad = { y: okYear(form.y) ? 0 : (form.bad.y || 0) + 1, t: form.t.trim() ? 0 : (form.bad.t || 0) + 1 }; if (bad.y || bad.t) return setForm({ ...form, bad });
    const s = { id: form.id || newId(), y: +form.y, t: form.t.trim(), x: form.x.trim() }; update(q => patchPerson(q, id, { s: [...q.people[id].s.filter(e => e.id !== s.id), s] })); setFresh(s.id); setForm(null); toast({ t: form.id ? 'Cerita diperbarui' : 'Cerita ditambahkan' });
  };
  const del = () => { const old = p.s; update(q => patchPerson(q, id, { s: old.filter(e => e.id !== form.id) })); setForm(null); toast({ t: 'Cerita dihapus', act: { t: 'Urungkan', f: () => update(q => patchPerson(q, id, { s: old })) } }); };
  // Paralaks: kepala halaman bergerak lebih pelan dari isinya, lalu namanya pindah ke bilah atas
  const y = useSharedValue(0), scroll = useAnimatedScrollHandler(e => { y.value = e.contentOffset.y; }), gapTop = land ? 0 : heroH - 28;
  const sHero = useAnimatedStyle(() => (land ? {} : { opacity: 1 - Math.max(0, Math.min(1, (y.value - 20) / (heroH * 0.62))), transform: [{ translateY: -y.value * 0.42 }, { scale: 1 + Math.max(0, -y.value) / 420 }] }), [land, heroH]);
  const sBar = useAnimatedStyle(() => { const k = land ? 0 : Math.max(0, Math.min(1, (y.value - gapTop + 78) / 40)); return { opacity: k, transform: [{ translateY: 10 * (1 - k) }] }; }, [land, gapTop]), sTop = useAnimatedStyle(() => ({ opacity: land ? 0 : Math.max(0, Math.min(1, (y.value - gapTop + 78) / 30)) }), [land, gapTop]);
  const icon = <View ref={spot} collapsable={false} pointerEvents="none" style={[hide && p.ph && { opacity: 0 }, p.ph ? { position: 'absolute', right: land ? 44 : 24, top: 74 } : { position: 'absolute', right: land ? 30 : -6, top: land ? 30 : 46 }]}>{p.ph ? <Fly origin={origin} k={(origin ? origin.r : 60) / 62}><Image source={{ uri: p.ph }} style={{ width: 124, height: 124, borderRadius: 62 }} /></Fly> : <Fly origin={origin} k={((origin ? origin.r : 60) * 0.84) / (land ? 210 : 270)} o={0.13}><T d raw s={land ? 210 : 270} c={fg} style={{ lineHeight: land ? 230 : 290 }} aria-hidden>{nick(p)[0].toUpperCase()}</T></Fly>}</View>;
  return (
    <View style={StyleSheet.absoluteFill} onLayout={e => setZ({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: land ? lw : '100%', height: heroH }, sHero]}>
        {icon}
        <View style={{ position: 'absolute', left: 24, right: p.ph && !land ? 160 : 40, bottom: land ? 24 : 50 }}>
          <Rise d={240}><T w={5} c={sub}>{(r === 'Kamu' ? 'Ini kamu' : /kerabat|besan|titik/i.test(r) ? r : r + ' ' + (st.tamu || 'kamu')) + (p.k && !p.n.split(/\s+/).includes(p.k) ? `, dipanggil ${p.k}` : '')}</T></Rise>
          <Rise d={310}><T d role="heading" s={p.n.length > 16 || p.ph ? 32 : 40} c={fg} style={{ marginVertical: 4 }}>{p.n}</T></Rise>
          <Rise d={380}><T d s={20} c={fg} style={{ opacity: 0.9 }}>{years}</T></Rise>
        </View>
      </Animated.View>
      <Slide axis={land ? 'x' : 'y'} d={200} style={{ position: 'absolute', left: land ? lw - 28 : 0, right: 0, top: 0, bottom: 0, overflow: CLIP, borderTopLeftRadius: land ? 30 : 0, borderBottomLeftRadius: land ? 30 : 0 }}>
        <Animated.ScrollView ref={scr} onScroll={scroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: gapTop, flexGrow: 1 }}>
         <View style={{ flexGrow: 1, minHeight: z.h - gapTop, backgroundColor: C.bg, borderTopLeftRadius: 30, borderTopRightRadius: land ? 0 : 30, paddingTop: 22, paddingBottom: ro ? 32 : 104 }} onLayout={e => { sheetY.current = e.nativeEvent.layout.y; }}>
          {fam.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 4, paddingBottom: 6 }}>{fam.map(([x, t, tone], i) => (
            <Rise key={x} d={400 + Math.min(i, 8) * 50} y={34}><Press ref={q => { refs.current[x] = q; }} accessibilityLabel={`${nick(st.people[x])}, ${t}`} onPress={() => originOf(refs.current[x], q => onOpen(x, q && { ...q, y: q.y - 22, r: 29 }))} style={{ width: 80, alignItems: 'center' }}><Avatar p={st.people[x]} tone={tone} s={58} /><T w={6} s={14.5} numberOfLines={1} style={{ marginTop: 6 }}>{nick(st.people[x])}</T><T s={13} c={C.grey}>{t}</T></Press></Rise>))}</ScrollView>}
          <View style={{ paddingHorizontal: 24 }} onLayout={e => { bodyY.current = e.nativeEvent.layout.y; }}>
            {otherTrah && <Rise d={480}><Btn small ghost t={'Lihat ' + trahName(st, otherTrah)} onPress={() => onTrah(otherTrah)} outer={{ marginTop: 14 }} /></Rise>}
            {onMe && st.tamu && <Rise d={480}><Btn small t="Ini saya" onPress={onMe} outer={{ marginTop: 14 }} /><T s={14} c={C.grey} style={{ marginTop: 8 }}>Setelah itu semua sebutan di pohon dihitung dari kamu.</T></Rise>}
            {!ro && <Sort st={st} id={id} update={update} reveal={(top, h) => { const bar = 92, y1 = sheetY.current + bodyY.current + top + h + bar - z.h, cur = y.value; if (y1 > cur) scr.current && scr.current.scrollTo({ y: Math.min(y1, sheetY.current + bodyY.current + top - 70), animated: true }); }} />}
            <View onLayout={e => { y0.current = e.nativeEvent.layout.y; }}><Rise d={460}><T d s={25} style={{ marginTop: 18, marginBottom: 4 }}>Cerita hidup</T></Rise></View>
            <Expand open={!!form}>{last && <View style={{ gap: 8, paddingTop: 10, paddingBottom: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}><Field label="Tahun" value={last.y} onChangeText={v => setForm({ ...last, y: v.replace(/\D/g, ''), bad: {} })} bad={last.bad.y} inputMode="numeric" maxLength={4} style={{ width: 98 }} /><Field label="Ceritanya apa?" value={last.t} onChangeText={v => setForm({ ...last, t: v, bad: {} })} bad={last.bad.t} maxLength={120} style={{ flex: 1 }} /></View>
              <Field multiline label="Cerita lengkapnya, boleh kosong" value={last.x} onChangeText={v => setForm({ ...last, x: v })} maxLength={600} />
              <View style={{ flexDirection: 'row', gap: 8 }}>{last.id && <Btn small danger t="Hapus" onPress={del} />}<Btn small t="Simpan cerita" onPress={save} outer={{ flex: 1 }} /></View></View>}</Expand>
            {life.length === 0 && !form && <Rise d={520}><T c={C.grey} style={{ paddingVertical: 10 }}>{ro ? 'Belum ada cerita.' : 'Belum ada cerita. Tambahkan yang pertama.'}</T></Rise>}
            {life.map((e, i) => <Row key={e.k} e={e} i={i} fresh={fresh === e.k} onPress={e.story && !ro ? () => openForm(e.story) : null} />)}
            {onMe && !st.tamu && <Rise d={620}><Press onPress={onMe} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }} outer={{ marginTop: 14 }}><T w={6} s={15} c={C.acct}>Ini saya</T></Press></Rise>}
          </View>
         </View>
        </Animated.ScrollView>
        {!ro && <Slide d={420} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, padding: 16, paddingBottom: 18, backgroundColor: C.bg, boxShadow: `0 -6px 12px ${C.bg}` }}><Btn ghost t={form ? 'Batal' : 'Tambah cerita'} onPress={() => (form ? setForm(null) : openForm())} outer={{ flex: 1 }} style={{ paddingHorizontal: 6 }} /><Btn refB={q => { refs.current.add = q; }} t="Tambah keluarga" onPress={() => originOf(refs.current.add, q => onAdd(q))} outer={{ flex: 1 }} style={{ paddingHorizontal: 6 }} /></Slide>}
      </Slide>
      {!land && <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 64, backgroundColor: bg }, sTop]} />}
      {!land && <Animated.View pointerEvents="none" aria-hidden style={[{ position: 'absolute', left: 58, right: 58, top: 10, height: 44, justifyContent: 'center' }, sBar]}><T d s={21} c={fg} numberOfLines={1} style={{ textAlign: 'center' }}>{nick(p)}</T></Animated.View>}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 10, top: 10, width: land ? lw - 40 : undefined, right: land ? undefined : 10, flexDirection: 'row', justifyContent: 'space-between' }}><Ready n={kind === 'desk' ? 'x' : 'back'} d={560}><IconBtn n={kind === 'desk' ? 'x' : 'back'} label="Kembali" c={fg} onPress={onBack} /></Ready>{!ro && <Ready n="edit" d={640}><IconBtn n="edit" label="Ubah data" c={fg} ref={x => { refs.current.edit = x; }} onPress={() => originOf(refs.current.edit, q => onEdit(q))} /></Ready>}</View>
    </View>
  );
}
// Atur urutan kakak-adik. Hanya ada kalau urutannya tidak bisa dibaca dari tanggal lahir.
function Sort({ st, id, update, reveal }) {
  const C = useC(), [open, setOpen] = useState(null), [note, setNote] = useState(null), spot = useRef({}), pu = st.people[id].pu, us = unionsOf(st, id).filter(u => unsure(st, u.id));
  const list = [pu && unsure(st, pu) && { u: pu, sib: true, t: 'Atur urutan kakak adik' }, ...us.map(u => ({ u: u.id, t: 'Atur urutan anak' + (us.length > 1 && other(u, id) ? ' dengan ' + nick(st.people[other(u, id)]) : '') }))].filter(Boolean);
  return list.map(g => {
    const on = open === g.u, ids = kidsOf(st, g.u).map(p => p.id), o = st.unions[g.u].o || [], sure = ids.every(x => o.includes(x));
    const set = l => { const got = kidsOf(setOrder(st, g.u, l), g.u).map(p => p.id); setNote(got.join() !== l.join() ? g.u : null); update(s => setOrder(s, g.u, l)); };
    const sub = (s, x, i) => (g.sib ? (x === id ? (x === st.me && !st.tamu ? 'Kamu' : 'Yang sedang dibuka') : relTo(s, id, x)) : `Anak ke-${i + 1}`);
    return (
      <View key={g.u} onLayout={e => { spot.current[g.u] = e.nativeEvent.layout.y; }}><Rise d={480}><Btn small ghost aria-expanded={on} t={on ? 'Selesai' : g.t} onPress={() => { setOpen(on ? null : g.u); setNote(null); if (!on) wait(430, () => reveal(spot.current[g.u] || 0, 60 + 60 + ids.length * 62 + (sure ? 0 : 62))); }} outer={{ marginTop: 14 }} /></Rise>
        <Expand open={on} bleed={8}><View style={{ paddingTop: 12, paddingBottom: 6 }}>
          <T s={14.5} c={C.grey} style={{ marginBottom: 6 }}>Paling tua di atas. Seret garis duanya, atau ketuk panahnya.</T>
          <Order st={st} uid={g.u} ids={ids} sub={sub} onChange={set} />
          <Expand open={note === g.u} ms={320}><T s={14.5} c={C.danger} aria-live="polite" style={{ paddingTop: 8 }}>Yang tanggal lahirnya sudah diisi tetap ikut tanggalnya.</T></Expand>
          <Expand open={!sure} ms={320}><View style={{ paddingTop: 10 }}><Btn small t="Urutannya sudah benar" onPress={() => { set(ids); setOpen(null); }} /></View></Expand>
        </View></Expand></View>
    );
  });
}
function Row({ e, i, fresh, onPress }) {
  const C = useC(), f = useSharedValue(fresh ? 1 : 0); useEffect(() => { if (fresh) { f.value = 1; f.value = later(500, to(0, 1100)); } }, [fresh]);
  const a = useAnimatedStyle(() => ({ opacity: f.value }));
  return (
    <Rise d={fresh ? 120 : 560 + Math.min(i, 9) * 45} y={26}><Pressable disabled={!onPress} onPress={onPress} accessibilityLabel={onPress ? `Ubah cerita: ${e.t}` : undefined} style={{ flexDirection: 'row', gap: 8, paddingVertical: 13, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -10, right: -10, top: 0, bottom: 0, borderRadius: 14, backgroundColor: C.soft }, a]} />
      <T d s={23} c={C.acct} style={{ width: 70, lineHeight: 26 }}>{e.y}</T><View style={{ flex: 1 }}><T w={6}>{e.t}</T>{!!e.x && <T s={14.5} c={C.grey}>{e.x}</T>}</View>
    </Pressable></Rise>
  );
}
