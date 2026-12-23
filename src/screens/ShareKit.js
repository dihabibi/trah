// Potongan yang dipakai bersama oleh layar Bagikan dan Undangan.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { cancelAnimation, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { IO, useC } from '../theme';
import { Btn, CLIP, Press, Rise, T, to } from '../ui/kit';
import { nick, rel, shortName } from '../data/kin';
export { nick };

const APath = Animated.createAnimatedComponent(Path), D = ReduceMotion.System;
const loop = (v, ms, back) => { v.value = 0; v.value = withRepeat(to(1, ms, IO), -1, back, undefined, D); };

// "Keponakan kamu", "Kerabat", "Kamu", atau kosong kalau orangnya tidak ada di pohon.
export const relText = (st, id) => { const r = id && st.people[id] ? rel(st, id) : ''; return !r || r === 'Kamu' || /kerabat|besan|titik/i.test(r) ? r : r + ' ' + (st.tamu || 'kamu'); };

/* ---------- Memuat: baris-baris kosong yang berdenyut ---------- */
export function Wait({ n = 3, label = 'Sedang memuat' }) {
  const C = useC(), v = useSharedValue(0); useEffect(() => { loop(v, 900, true); return () => cancelAnimation(v); }, []);
  const a = useAnimatedStyle(() => ({ opacity: 0.45 + 0.55 * v.value }));
  return (
    <Animated.View role="status" aria-label={label} style={[{ gap: 18, paddingVertical: 12 }, a]}>{[...Array(n)].map((_, i) => (
      <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.soft }} /><View style={{ gap: 8, flex: 1 }}><View style={{ height: 14, borderRadius: 7, width: `${62 - i * 9}%`, backgroundColor: C.soft }} /><View style={{ height: 11, borderRadius: 6, width: `${40 - i * 5}%`, backgroundColor: C.soft }} /></View></View>))}
    </Animated.View>
  );
}
export function Fail({ t, onRetry, busy }) {
  const C = useC();
  return <Rise style={{ paddingVertical: 10, gap: 12, maxWidth: 420 }}><T c={C.grey}>{t}</T><Go small ghost t="Coba lagi" busy={busy} doing="Memuat" onPress={onRetry} /></Rise>;
}

/* ---------- Tombol yang menunggu jawaban server ---------- */
export function Go({ t, doing, busy, off, style, ...p }) { return <Btn {...p} t={busy ? doing + '…' : t} disabled={!!(busy || off)} aria-busy={!!busy} style={[style, (busy || off) && { opacity: 0.55 }]} />; }
export function Link({ t, onPress, c, style, ...p }) { return <Press {...p} onPress={onPress} style={[{ minHeight: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' }, style]}><T w={6} s={15} c={c}>{t}</T></Press>; }
// Ketuk dua kali untuk hal yang tidak bisa dibatalkan. Kembali sendiri setelah 5 detik.
export function useSure() {
  const [k, setK] = useState(null); useEffect(() => { if (!k) return; const t = setTimeout(() => setK(null), 5000); return () => clearTimeout(t); }, [k]);
  return [k, (key, f) => { if (k === key) { setK(null); f(); } else setK(key); }];
}

/* ---------- Mengempis sampai hilang ---------- */
export function Gone({ on, children }) {
  const h = useRef(0), [from, setFrom] = useState(0), v = useSharedValue(1);
  useEffect(() => { if (on) { setFrom(h.current); v.value = to(0, 460, IO); } }, [on]);
  const a = useAnimatedStyle(() => (from ? { height: from * v.value, opacity: Math.max(0, v.value * 1.7 - 0.7), transform: [{ scale: 0.94 + 0.06 * v.value }] } : { opacity: 1 }), [from]);
  return <Animated.View onLayout={e => { if (!on) h.current = e.nativeEvent.layout.height; }} style={[from > 0 && { overflow: CLIP }, a]}>{children}</Animated.View>;
}

/* ---------- Tempat yang disediakan untuk saudara: satu lingkaran kosong di pohon ---------- */
// mode: 'empty' belum memilih, 'named' sudah memilih, 'wait' menunggu jawaban, 'in' diterima, 'off' link mati
export const SEAT = { w: 230, h: 160 };
const KX = [30, 104, 186], ROOT = [115, 24], SR = 32, SY = 118;
const line = (x, y) => { const a = ROOT[1] + 15, m = (a + y) / 2; return `M${ROOT[0]} ${a}C${ROOT[0]} ${m} ${x} ${m} ${x} ${y}`; };
const LN = [line(KX[0], SY - 13), line(KX[1], SY - 13), line(KX[2], SY - SR)], LEN = 150;
function Twig({ d, i, c }) { const v = useSharedValue(0); useEffect(() => { v.value = withDelay(420 + i * 170, to(1, 820, IO), D); }, []); const a = useAnimatedProps(() => ({ strokeDashoffset: LEN * (1 - v.value), strokeOpacity: v.value > 0.001 ? 1 : 0 })); return <APath d={d} stroke={c} strokeWidth={1.8} strokeDasharray={[LEN, LEN]} fill="none" animatedProps={a} />; }
export function Seat({ mode, name, k = 1 }) {
  const C = useC(), full = mode === 'named' || mode === 'wait' || mode === 'in', f = useSharedValue(full ? 1 : 0), p = useSharedValue(0), ck = useSharedValue(mode === 'in' ? 1 : 0), fade = useSharedValue(1);
  useEffect(() => { f.value = to(full ? 1 : 0, 620); fade.value = to(mode === 'off' ? 0.4 : 1, 500); ck.value = mode === 'in' ? withDelay(260, to(1, 620, IO), D) : to(0, 200); if (mode === 'wait') loop(p, 1900, false); else { cancelAnimation(p); p.value = 0; } return () => cancelAnimation(p); }, [mode]);
  const sF = useAnimatedStyle(() => ({ transform: [{ scale: f.value }] })), sP = useAnimatedStyle(() => ({ opacity: p.value ? 0.55 * (1 - p.value) : 0, transform: [{ scale: 1 + 0.55 * p.value }] })), sQ = useAnimatedStyle(() => ({ opacity: 1 - f.value })), sN = useAnimatedStyle(() => ({ opacity: 1 - ck.value })), sA = useAnimatedStyle(() => ({ opacity: fade.value }));
  const aC = useAnimatedProps(() => ({ strokeDashoffset: 22 * (1 - ck.value), strokeOpacity: ck.value > 0.01 ? 1 : 0 }));
  const r = SR * k, at = { position: 'absolute', left: KX[2] * k - r, top: SY * k - r, width: 2 * r, height: 2 * r, borderRadius: r, alignItems: 'center', justifyContent: 'center' };
  return (
    <Animated.View aria-hidden pointerEvents="none" style={[{ width: SEAT.w * k, height: SEAT.h * k }, sA]}>
      <Svg width={SEAT.w * k} height={SEAT.h * k} viewBox={`0 0 ${SEAT.w} ${SEAT.h}`}>
        <Circle cx={ROOT[0]} cy={ROOT[1]} r={15} fill={C.fan} />{LN.map((d, i) => <Twig key={i} d={d} i={i} c={C.fan} />)}
        {[0, 1].map(i => <Circle key={i} cx={KX[i]} cy={SY} r={13} fill="none" stroke={C.fan} strokeWidth={1.8} />)}
      </Svg>
      <Animated.View style={[at, { backgroundColor: C.fan }, sP]} />
      <Animated.View style={[at, sQ]}><Svg width={2 * r} height={2 * r} viewBox={`0 0 ${2 * SR} ${2 * SR}`} style={{ position: 'absolute' }}><Circle cx={SR} cy={SR} r={SR - 2} fill="none" stroke={C.fan} strokeWidth={1.8} strokeDasharray={[5, 6]} strokeLinecap="round" /></Svg><T d s={30 * k} c={C.fan}>?</T></Animated.View>
      <Animated.View style={[at, { backgroundColor: C.fan }, sF]}>
        <Animated.View style={sN}><T d s={30 * k} c={C.fant}>{shortName(name)[0].toUpperCase()}</T></Animated.View>
        <Svg width={34 * k} height={34 * k} viewBox="0 0 24 24" style={{ position: 'absolute' }}><APath d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={C.fant} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[22, 22]} animatedProps={aC} /></Svg>
      </Animated.View>
    </Animated.View>
  );
}
