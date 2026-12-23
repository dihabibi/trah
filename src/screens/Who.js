// "Kamu yang mana?": menentukan dari sudut siapa pohon ini dilihat. Dipakai setelah membuka cadangan, dan dari menu Lainnya.
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useC } from '../theme';
import { Avatar, Field, IconBtn, Rise, T, Ready } from '../ui/kit';
import { nick, rel } from '../data/kin';
import { Row } from './Join';

export default function Who({ st, note, onPick, onBack }) {
  const C = useC(), [q, setQ] = useState(''), [go, setGo] = useState(null), me = st.tamu ? null : st.me;
  const all = Object.values(st.people).filter(p => !p.dead || p.id === me).sort((a, b) => (b.id === me) - (a.id === me) || a.n.localeCompare(b.n)), k = q.trim().toLowerCase(), list = k ? all.filter(p => (p.n + ' ' + (p.k || '')).toLowerCase().includes(k)) : all;
  const pick = async id => { if (go) return; setGo(id); if (!(await onPick(id))) setGo(null); };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={StyleSheet.absoluteFill}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 64, paddingHorizontal: 24, paddingBottom: 96 }}><View style={{ width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        <Rise d={200}><T d role="heading" s={36}>Kamu yang mana?</T></Rise>
        <Rise d={250}><T c={C.grey} style={{ marginTop: 4 }}>{note || 'Semua sebutan di pohon dihitung dari orang yang kamu pilih. Isi pohonnya tidak berubah.'}</T></Rise>
        {all.length > 8 && <Rise d={290} style={{ marginTop: 16 }}><Field label="Cari nama atau panggilan" value={q} onChangeText={setQ} maxLength={60} inputMode="search" /></Rise>}
        <View role="radiogroup" aria-label="Kamu yang mana?" style={{ marginTop: 14, marginHorizontal: -8 }}>
          {list.map((p, i) => <Rise key={p.id} d={q ? 0 : 300 + Math.min(i, 8) * 40} y={18} ms={q ? 260 : 600}><Row on={(go || me) === p.id} onPress={() => pick(p.id)} icon={<Avatar p={p} tone={p.id === me ? 2 : 1} s={42} />} t={p.n} x={p.id === me ? 'Dipakai sekarang' : me ? `${rel(st, p.id)} ${nick(st.people[me])}` : ''} /></Rise>)}
          {!list.length && <T c={C.grey} style={{ paddingHorizontal: 8, paddingVertical: 10 }}>{`Tidak ada nama "${q.trim()}". Coba ejaan lain.`}</T>}
        </View>
        <Rise d={420}><T s={14.5} c={C.grey} style={{ marginTop: 14 }}>Belum ada namamu? Tutup dulu, tambahkan dirimu di pohon, lalu pilih lagi di sini.</T></Rise>
      </View></ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 60, paddingLeft: 10, paddingTop: 10, backgroundColor: C.bg }}><Ready n="back"><IconBtn n="back" label="Kembali" onPress={onBack} /></Ready></View>
    </KeyboardAvoidingView>
  );
}
