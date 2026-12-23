// Pohon online yang baru dibuka dan isinya belum sampai: pohon kecil yang menunggu, atau jalan keluar kalau gagal.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat } from 'react-native-reanimated';
import { IO, useC } from '../theme';
import { Btn, later, Press, Rise, T, to } from '../ui/kit';
import { cfg } from '../ui/cfg';

const P = [[0, 0, 34], [-58, -74, 22], [58, -74, 22], [-92, -138, 14], [-28, -138, 14], [28, -138, 14], [92, -138, 14]];
function Seed({ p, i, on }) {
  const C = useC(), v = useSharedValue(0); useEffect(() => { v.value = on && cfg.k ? later(i * 130, withRepeat(to(1, 900, IO), -1, true)) : to(0.4, 300); }, [on]);
  const a = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * v.value, transform: [{ scale: 0.86 + 0.14 * v.value }] }));
  return <Animated.View style={[{ position: 'absolute', left: 120 + p[0] - p[2], top: 160 + p[1] - p[2], width: 2 * p[2], height: 2 * p[2], borderRadius: p[2], backgroundColor: i ? 'transparent' : C.fan, borderWidth: 1.8, borderColor: C.fan }, a]} />;
}
export default function Opening({ name, status, onRetry, onBack }) {
  const C = useC(), bad = status === 'offline' || status === 'gagal' || status === 'sinkron'; // sinkron tapi kosong: isinya memang tidak ada
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 40, backgroundColor: C.deep, alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
      <View aria-hidden style={{ width: 240, height: 200 }}>{P.map((p, i) => <Seed key={i} p={p} i={i} on={!bad} />)}</View>
      <Rise d={100}><T d s={32} c={C.on} style={{ textAlign: 'center' }}>{name}</T></Rise>
      <Rise d={180}><T c={C.deepa} aria-live="polite" style={{ textAlign: 'center', marginTop: 6, maxWidth: 320 }}>{!bad ? 'Mengambil isi pohon.' : status === 'offline' ? 'Belum bisa tersambung. Periksa internetmu, lalu coba lagi.' : 'Isi pohonnya belum bisa dibuka.'}</T></Rise>
      <View style={{ minHeight: 120, marginTop: 24, alignItems: 'center', gap: 6 }}>{bad && <Rise d={60}><Btn ghost t="Coba lagi" onPress={onRetry} /></Rise>}<Press onPress={onBack} style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}><T w={6} c={C.on}>Kembali</T></Press></View>
    </View>
  );
}
