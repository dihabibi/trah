import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { IO, useC } from '../theme';
import { Btn, CLIP, Err, Field, later, LeaveCtx, originOf, Press, Rise, T, to } from '../ui/kit';
import { wait } from '../ui/cfg';
import { shortName } from '../data/kin';

const APath = Animated.createAnimatedComponent(Path), ACircle = Animated.createAnimatedComponent(Circle), W = 390, H = 372;
const LV = [1, 2, 4, 8, 16], Y = [318, 232, 156, 92, 36], R = [36, 15, 9.5, 6, 0], SP = [1, 0.52, 0.82, 0.98, 1.12], AL = [0, 1, 0.8, 0.55, 0.32], SW = [0, 1.9, 1.5, 1.2, 1];
const X = (l, i) => W / 2 + ((i + 0.5) / LV[l] - 0.5) * W * SP[l];
const bez = [], dots = [];
for (let l = 1; l < 5; l++) for (let i = 0; i < LV[l]; i++) {
  const a = X(l - 1, i >> 1), b = Y[l - 1] - R[l - 1], c = X(l, i), d = Y[l] + R[l], m = (b + d) / 2; let n = 0, q = [a, b];
  for (let k = 1; k <= 20; k++) { const t = k / 20, u = 1 - t, p = [(u ** 3 + 3 * u * u * t) * a + (3 * u * t * t + t ** 3) * c, u ** 3 * b + 3 * (u * u * t + u * t * t) * m + t ** 3 * d]; n += Math.hypot(p[0] - q[0], p[1] - q[1]); q = p; }
  bez.push({ l, n: n + 1, d: `M${a} ${b}C${a} ${m} ${c} ${m} ${c} ${d}` }); if (R[l]) dots.push({ l, x: c, y: Y[l] });
}
function Branch({ b, c }) { const v = useSharedValue(0); useEffect(() => { v.value = later(350 + (b.l - 1) * 330, to(1, 760, IO)); }, []); const a = useAnimatedProps(() => ({ strokeDashoffset: b.n * (1 - v.value), strokeOpacity: v.value > 0.001 ? AL[b.l] : 0 })); return <APath d={b.d} stroke={c} strokeWidth={SW[b.l]} strokeDasharray={[b.n, b.n]} fill="none" animatedProps={a} />; }
function Dot({ p, c }) { const v = useSharedValue(0); useEffect(() => { v.value = later(900 + (p.l - 1) * 330, to(1, 600)); }, []); const a = useAnimatedProps(() => ({ r: R[p.l] * v.value })); return <ACircle cx={p.x} cy={p.y} stroke={c} strokeOpacity={AL[p.l]} strokeWidth={1.4} fill="none" animatedProps={a} />; }

export default function Start({ size, kind, onDone, onRestore, onOnline }) {
  const C = useC(), [n, setN] = useState(''), [bad, setBad] = useState(0), [z, setZ] = useState(null), [out, setOut] = useState(null), inp = useRef(), seed = useRef(), door = useRef(), side = kind !== 'port';
  const pop = useSharedValue(0), hide = useSharedValue(1), cov = useSharedValue(1);
  useEffect(() => { pop.value = later(150, to(1, 900)); }, []);
  const k = z ? Math.max(z.w / W, Math.min(z.h / H, 1.5)) : 1, sr = Math.min(R[0] * k, 62), name = n.trim();
  const type = v => { setN(v); setBad(0); pop.value = withSequence(to(1.08, 120), to(1, 320)); };
  const go = () => {
    if (!name) { setBad(b => b + 1); inp.current && inp.current.focus(); return; }
    inp.current && inp.current.blur();
    originOf(seed, o => {
      if (!o) return; setOut(o); hide.value = later(180, to(0, 200)); cov.value = later(120, to(0, 700, IO)); wait(800, () => onDone(name, o));
    });
  };
  const RR = out ? Math.hypot(Math.max(out.x, size.w - out.x), Math.max(out.y, size.h - out.y)) + 8 : 1;
  const s1 = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] })), s2 = useAnimatedStyle(() => ({ opacity: hide.value })), s3 = useAnimatedStyle(() => ({ transform: [{ scale: sr / RR + (1 - sr / RR) * cov.value }] }), [sr, RR]);
  const fan = (
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={e => setZ({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {z && <Animated.View style={[{ position: 'absolute', left: (z.w - W * k) / 2, top: z.h - H * k }, s2]}><Svg width={W * k} height={H * k} viewBox={`0 0 ${W} ${H}`}>{bez.map((b, i) => <Branch key={i} b={b} c={C.fan} />)}{dots.map((p, i) => <Dot key={i} p={p} c={C.fan} />)}</Svg></Animated.View>}
      {z && <View ref={seed} collapsable={false} style={{ position: 'absolute', left: z.w / 2 - sr, top: z.h - (H - Y[0]) * k - sr, width: 2 * sr, height: 2 * sr, zIndex: 5 }}><Animated.View style={[{ flex: 1, borderRadius: sr, backgroundColor: C.fan, alignItems: 'center', justifyContent: 'center' }, s1]}><T d s={sr * 0.52} c={C.fant} numberOfLines={1}>{name ? (shortName(name).length > 8 ? shortName(name)[0].toUpperCase() : shortName(name)) : 'Kamu'}</T></Animated.View></View>}
      <Animated.View style={[{ position: 'absolute', left: 24, top: 18 }, s2]}><T d s={28} c={C.on}>Trah</T></Animated.View>
    </View>
  );
  const sheet = (
    <Rise y={side ? 0 : 380} x={side ? 420 : 0} d={250} ms={950} style={side ? { width: kind === 'desk' ? Math.min(460, size.w * 0.42) : '47%', height: '100%' } : null}>
      <Animated.View style={[{ backgroundColor: C.bg, borderTopLeftRadius: 30, borderTopRightRadius: side ? 0 : 30, borderBottomLeftRadius: side ? 30 : 0 }, side && { flex: 1, justifyContent: 'center' }, s2]}>
        <ScrollView keyboardShouldPersistTaps="handled" style={side && { flexGrow: 0 }} contentContainerStyle={{ padding: kind === 'desk' ? 48 : 24, paddingTop: kind === 'land' ? 16 : 30, paddingBottom: 18 }}>
          <Rise d={620}><T d s={kind === 'land' ? 30 : 36}>Mulai dari kamu</T></Rise>
          <Rise d={690}><T c={C.grey} style={{ marginTop: 6, marginBottom: 16 }}>Lalu tambahkan orang tua, kakek, nenek, dan anak satu per satu.</T></Rise>
          <Rise d={760}><Field ref={inp} label="Nama kamu" autoCapitalize="words" autoCorrect={false} spellCheck={false} value={n} onChangeText={type} bad={bad} maxLength={60} returnKeyType="done" onSubmitEditing={go} /><Err on={bad} t="Isi nama kamu dulu." /></Rise>
          <Rise d={830}><Btn t="Buat pohon keluarga" onPress={go} outer={{ marginTop: 12 }} /></Rise>
          <Rise d={900}><Press onPress={onRestore} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center', marginTop: 4 }}><T w={6}>Pulihkan dari cadangan</T></Press>{onOnline && <Press ref={door} onPress={() => originOf(door, onOnline)} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}><T w={6}>Buka pohon online</T></Press>}<T s={14} c={C.grey} style={{ textAlign: 'center' }}>{onOnline ? 'Mulai tanpa login. Tersimpan di perangkat ini dulu, bisa dibagikan nanti.' : 'Tanpa login. Tersimpan di perangkat ini saja.'}</T></Rise>
        </ScrollView>
      </Animated.View>
    </Rise>
  );
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 50, overflow: CLIP, backgroundColor: out ? 'transparent' : C.deep }]}>
      {out && <Animated.View style={[{ position: 'absolute', left: out.x - RR, top: out.y - RR, width: 2 * RR, height: 2 * RR, borderRadius: RR, backgroundColor: C.deep }, s3]} />}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, flexDirection: side ? 'row' : 'column' }}>{fan}<LeaveCtx.Provider value={!!out}>{sheet}</LeaveCtx.Provider></KeyboardAvoidingView>
    </View>
  );
}
