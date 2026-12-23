import { forwardRef, useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, ReduceMotion } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { IO, OUT, useC } from '../theme';
import { shortName } from '../data/kin';

const web = Platform.OS === 'web';
// 'clip' di web: isi tidak bisa ikut tergeser saat kolom isian difokuskan
export const CLIP = web ? 'clip' : 'hidden';
const RM = { reduceMotion: ReduceMotion.System };
export const to = (v, ms = 600, e = OUT) => withTiming(v, { duration: ms, easing: e, ...RM });

/* ---------- Teks ---------- */
export function T({ d, w, s = 16, c, style, ...p }) {
  const C = useC();
  return <Text {...p} style={[{ fontFamily: d ? 'Marcellus' : w === 6 ? 'InsB' : w === 5 ? 'InsM' : 'Ins', fontSize: s, lineHeight: Math.round(s * (d ? 1.18 : 1.42)), color: c || C.ink }, style]} />;
}

/* ---------- Ikon ---------- */
const P = {
  back: ['M15 5l-7 7 7 7'], x: ['M6 6l12 12M18 6L6 18'], plus: ['M12 5v14M5 12h14'], check: ['M5 12.5l4.5 4.5L19 7.5'], down: ['M7 10l5 5 5-5'],
  search: ['M16 16l4.5 4.5'], full: ['M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'], fit: ['M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'], cam: ['M4 8h4l1.8-2.8h4.4L16 8h4v11H4z'], edit: ['M4 20l1-4L16 5l3 3L8 19z'],
};
const DOT = { search: [11, 11, 6.5], cam: [12, 13, 3.3] };
export function Icon({ n, s = 24, c, w = 1.6 }) {
  const C = useC(), k = c || C.ink;
  return <Svg width={s} height={s} viewBox="0 0 24 24" fill="none">{P[n].map(d => <Path key={d} d={d} stroke={k} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />)}{DOT[n] && <Circle cx={DOT[n][0]} cy={DOT[n][1]} r={DOT[n][2]} stroke={k} strokeWidth={w} />}</Svg>;
}

/* ---------- Tekan: mengecil sedikit saat disentuh ---------- */
export const Press = forwardRef(function Press({ style, outer, scale = 0.95, children, onPressIn, onPressOut, ...p }, ref) {
  const v = useSharedValue(1), a = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  return (
    <Pressable ref={ref} accessibilityRole="button" {...p} style={outer} onPressIn={e => { v.value = to(scale, 140); onPressIn && onPressIn(e); }} onPressOut={e => { v.value = to(1, 420); onPressOut && onPressOut(e); }}>
      <Animated.View style={[style, a]}>{children}</Animated.View>
    </Pressable>
  );
});
export function Btn({ t, ghost, danger, icon, style, outer, small, refB, ...p }) {
  const C = useC(), fg = danger ? C.danger : ghost ? C.ink : C.btnt;
  return (
    <Press ref={refB} {...p} outer={outer} style={[{ height: small ? 46 : 54, borderRadius: 27, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: ghost || danger ? C.bg : C.btn, borderWidth: ghost || danger ? 1.3 : 0, borderColor: danger ? C.danger : C.edge }, style]}>
      {icon && <Icon n={icon} s={20} c={fg} />}<T w={6} s={small ? 15 : 16} c={fg} numberOfLines={1}>{t}</T>
    </Press>
  );
}
export const IconBtn = forwardRef(function IconBtn({ n, label, c, style, ...p }, ref) {
  return <Press ref={ref} accessibilityLabel={label} {...p} style={[{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, style]}><Icon n={n} c={c} /></Press>;
});

/* ---------- Muncul naik ---------- */
export function Rise({ d = 0, y = 24, x = 0, ms = 650, style, children, ...p }) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = withDelay(d, to(1, ms), ReduceMotion.System); }, []);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 1.4), transform: [{ translateX: x * (1 - v.value) }, { translateY: y * (1 - v.value) }] }));
  return <Animated.View {...p} style={[style, a]}>{children}</Animated.View>;
}
/* ---------- Buka tutup setinggi isinya ---------- */
export function Expand({ open, children, ms = 520 }) {
  const [h, setH] = useState(0), v = useSharedValue(open ? 1 : 0);
  useEffect(() => { v.value = to(open ? 1 : 0, ms); }, [open]);
  const a = useAnimatedStyle(() => ({ height: v.value * h, opacity: v.value }), [h]);
  return <Animated.View style={[{ overflow: CLIP, marginHorizontal: -4 }, a]} pointerEvents={open ? 'auto' : 'none'} aria-hidden={!open}><View onLayout={e => setH(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 4 }}>{children}</View></Animated.View>;
}

/* ---------- Foto atau huruf depan ---------- */
export function Avatar({ p, tone, s, gap = 0, gapColor, me, style }) {
  const C = useC(), bg = tone === 'sp' ? C.sp : C['t' + tone], fg = tone === 'sp' ? C.spt : C['x' + tone];
  return (
    <View style={[{ width: s, height: s }, style]}>
      {me && <View style={{ position: 'absolute', left: -6, top: -6, right: -6, bottom: -6, borderRadius: s, borderWidth: 2.5, borderColor: C.acc }} />}
      {gap > 0 && <View style={{ position: 'absolute', left: -gap, top: -gap, right: -gap, bottom: -gap, borderRadius: s, backgroundColor: gapColor || C.bg }} />}
      <View style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {p.ph ? <Image source={{ uri: p.ph }} style={{ width: s, height: s }} accessibilityIgnoresInvertColors /> : <Text style={{ fontFamily: 'Marcellus', fontSize: s * 0.42, lineHeight: s * 0.54, color: fg }}>{shortName(p.n)[0].toUpperCase()}</Text>}
      </View>
    </View>
  );
}

/* ---------- Kolom isian: label naik, garis menggambar keliling ---------- */
const ARect = Animated.createAnimatedComponent(Rect);
export const Field = forwardRef(function Field({ label, value, onChangeText, bad, style, multiline, onFocus, onBlur, ...p }, ref) {
  const C = useC(), [z, setZ] = useState({ w: 0, h: 0 }), [foc, setFoc] = useState(false), up = foc || !!value;
  const f = useSharedValue(0), l = useSharedValue(up ? 1 : 0), sh = useSharedValue(0), H = multiline ? 104 : 58;
  useEffect(() => { l.value = to(up ? 1 : 0, 420); }, [up]);
  useEffect(() => { f.value = to(foc ? 1 : 0, foc ? 750 : 300, IO); }, [foc]);
  useEffect(() => { if (bad) sh.value = withSequence(...[-9, 8, -6, 4, 0].map(x => withTiming(x, { duration: 80, ...RM }))); }, [bad]);
  const per = Math.max(1, 2 * (z.w + z.h - 4) - 120 + 2 * Math.PI * 15);
  const box = useAnimatedStyle(() => ({ transform: [{ translateX: sh.value }, { translateY: -2 * f.value }] }));
  const lab = useAnimatedStyle(() => ({ transform: [{ translateY: -11 * l.value }, { scale: 1 - 0.2 * l.value }] }));
  const ln = useAnimatedProps(() => ({ strokeDashoffset: per * (1 - f.value), strokeOpacity: f.value > 0.01 ? 1 : 0 }), [per]);
  return (
    <Animated.View onLayout={e => setZ({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={[{ height: H, borderRadius: 16, backgroundColor: C.surf, borderWidth: 1, borderColor: bad ? C.danger : C.edge }, style, box]}>
      {z.w > 0 && <Svg pointerEvents="none" width={z.w} height={z.h} style={{ position: 'absolute', left: -1, top: -1 }}><ARect x={1} y={1} width={z.w - 2} height={z.h - 2} rx={15} ry={15} fill="none" stroke={C.acc} strokeWidth={2} strokeDasharray={[per, per]} animatedProps={ln} /></Svg>}
      <Animated.Text pointerEvents="none" numberOfLines={1} style={[{ position: 'absolute', left: 16, right: 0, top: 17, fontFamily: 'Ins', fontSize: 16, lineHeight: 22, color: foc ? C.acct : C.grey, transformOrigin: 'left top' }, lab]}>{label}</Animated.Text>
      <TextInput ref={ref} value={value} onChangeText={onChangeText} aria-label={label} accessibilityLabel={label} multiline={multiline} autoComplete="off" autoCorrect={false} selectionColor={C.acc} cursorColor={C.acc} {...p} onFocus={e => { setFoc(true); onFocus && onFocus(e); }} onBlur={e => { setFoc(false); onBlur && onBlur(e); }}
        style={[{ position: 'absolute', left: 0, right: 0, top: multiline ? 24 : 0, bottom: 0, paddingHorizontal: 16, paddingTop: multiline ? 4 : 20, paddingBottom: 4, fontFamily: 'Ins', fontSize: 17, color: C.ink, textAlignVertical: multiline ? 'top' : 'center' }, web && { outlineStyle: 'none', outlineWidth: 0, caretColor: C.acc, resize: 'none' }]} />
    </Animated.View>
  );
});
export function Err({ on, t }) { const C = useC(); return <Expand open={!!on} ms={360}><T w={5} s={14} c={C.danger} style={{ paddingTop: 6 }}>{t}</T></Expand>; }

/* ---------- Pilihan dengan pil yang bergeser ---------- */
export function Seg({ items, value, onChange, off = () => false, label }) {
  const C = useC(), [r, setR] = useState({}), x = useSharedValue(-1), w = useSharedValue(0), cur = r[value];
  useEffect(() => { if (!cur) return; if (x.value < 0) { x.value = cur.x; w.value = cur.w; } else { x.value = to(cur.x, 550); w.value = to(cur.w, 550); } }, [cur?.x, cur?.w]);
  const a = useAnimatedStyle(() => ({ left: Math.max(0, x.value), width: w.value }));
  return (
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', backgroundColor: C.soft, borderRadius: 25, padding: 4 }}>
      <Animated.View style={[{ position: 'absolute', top: 4, height: 42, borderRadius: 21, backgroundColor: C.btn }, a]} />
      {items.map(([k, t]) => (
        <Pressable key={k} role="radio" aria-checked={k === value} onLayout={e => { const { x: X, width: W } = e.nativeEvent.layout; setR(q => ({ ...q, [k]: { x: X, w: W } })); }} onPress={() => onChange(k)} style={{ flexGrow: 1, height: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, opacity: off(k) ? 0.45 : 1 }}>
          <T w={6} s={14} c={k === value ? C.btnt : C.ink} numberOfLines={1}>{t}</T>
        </Pressable>
      ))}
    </View>
  );
}
export function Toggle({ t, on, onChange }) {
  const C = useC(), v = useSharedValue(on ? 1 : 0); useEffect(() => { v.value = to(on ? 1 : 0, 450); }, [on]);
  const k = useAnimatedStyle(() => ({ transform: [{ translateX: 20 * v.value }] })), o = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Pressable role="switch" aria-checked={on} onPress={() => onChange(!on)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46 }}>
      <T w={6}>{t}</T>
      <View style={{ width: 52, height: 32, borderRadius: 16, backgroundColor: C.edge, overflow: 'hidden' }}><Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.btn }, o]} /><Animated.View style={[{ position: 'absolute', left: 3, top: 3, width: 26, height: 26, borderRadius: 13, backgroundColor: C.btnt }, k]} /></View>
    </Pressable>
  );
}

/* ---------- Lingkaran yang membesar jadi halaman ---------- */
export const originOf = (ref, cb) => { const n = ref && (ref.current || ref); if (n && n.measureInWindow) n.measureInWindow((x, y, w, h) => cb(w ? { x: x + w / 2, y: y + h / 2, r: Math.min(w, h) / 2 } : null)); else cb(null); };
export function Reveal({ origin, off = { x: 0, y: 0 }, size, color, closing, slide, children, z }) {
  // closing: null, atau { x, y, r } tujuan mengecil. slide: tutup dengan bergeser ke kanan (panel laptop).
  const o = (closing && closing.x != null && closing) || origin || { x: off.x + size.w / 2, y: off.y + size.h, r: 0 }, x = o.x - off.x, y = o.y - off.y;
  const R = Math.hypot(Math.max(x, size.w - x), Math.max(y, size.h - y)) + 6, v = useSharedValue(0), k = useSharedValue(0), [done, setDone] = useState(false);
  useEffect(() => { v.value = to(1, 700, IO); k.value = 1; const t = setTimeout(() => setDone(true), 740); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!closing) return; setDone(false); if (slide) v.value = to(0, 460, IO); else { k.value = to(0, 220); v.value = withDelay(90, to(0, 520, IO), ReduceMotion.System); } }, [closing]);
  const c = useAnimatedStyle(() => ({ transform: [{ scale: slide && closing ? 1 : o.r / R + (1 - o.r / R) * v.value }] }), [o.r, R, slide, closing]);
  const b = useAnimatedStyle(() => ({ opacity: k.value }));
  const s = useAnimatedStyle(() => ({ transform: [{ translateX: slide && closing ? (1 - v.value) * size.w : 0 }] }), [slide, closing, size.w]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { overflow: CLIP, zIndex: z }, s]} pointerEvents={closing ? 'none' : 'auto'}>
      {done ? <View style={[StyleSheet.absoluteFill, { backgroundColor: color }]} /> : <Animated.View style={[{ position: 'absolute', left: x - R, top: y - R, width: 2 * R, height: 2 * R, borderRadius: R, backgroundColor: color }, c]} />}
      <Animated.View style={[StyleSheet.absoluteFill, b]}>{children}</Animated.View>
    </Animated.View>
  );
}

/* ---------- Pesan singkat ---------- */
export function Toast({ msg, bottom }) {
  const C = useC(), v = useSharedValue(0), [m, setM] = useState(null), last = useRef();
  useEffect(() => { if (msg) { setM(msg); v.value = 0; v.value = to(1, 520); clearTimeout(last.current); last.current = setTimeout(() => { v.value = to(0, 300); setTimeout(() => setM(q => (q === msg ? null : q)), 320); }, msg.act ? 7000 : 3200); } else v.value = to(0, 250); }, [msg]);
  const a = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: 24 * (1 - v.value) }, { scale: 0.94 + 0.06 * v.value }] }));
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom, alignItems: 'center', zIndex: 90 }}>
      <Animated.View aria-live="polite" pointerEvents={m && m.act ? 'auto' : 'none'} style={[{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.ink, borderRadius: 23, paddingVertical: 11, paddingHorizontal: 20, maxWidth: 520 }, a]}>
        <T w={5} s={15} c={C.bg} style={{ flexShrink: 1 }}>{m ? m.t : ''}</T>
        {m && m.act && <Pressable role="button" hitSlop={12} onPress={() => { m.act.f(); v.value = to(0, 200); setM(null); }}><T w={6} s={15} c={C.dark ? C.acct : C.deepa}>{m.act.t}</T></Pressable>}
      </Animated.View>
    </View>
  );
}
