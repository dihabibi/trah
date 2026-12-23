// Gerakan untuk Android dan iPhone (Reanimated). Bentuknya sama dengan motion.web.js.
import { createContext, forwardRef, useContext, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { cfg, wait } from './cfg';

export const LeaveCtx = createContext(false);
const E = { out: Easing.bezier(0.22, 1, 0.36, 1), io: Easing.bezier(0.65, 0, 0.2, 1), in: Easing.bezier(0.4, 0, 0.9, 0.5) }, N = ReduceMotion.Never;
const go = (v, ms, d = 0, e = 'out') => withDelay(d * cfg.k, withTiming(v, { duration: Math.max(1, ms * cfg.k), easing: E[e], reduceMotion: N }), N);

export function Rise({ d = 0, y = 24, x = 0, ms = 650, style, children, ...p }) {
  const leaving = useContext(LeaveCtx), v = useSharedValue(leaving ? 1 : 0), o = useSharedValue(0);
  useEffect(() => { if (leaving) o.value = go(1, 200, (Math.min(d, 800) / 800) * 90, 'in'); else { o.value = 0; v.value = 0; v.value = go(1, ms, d); } }, [leaving]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 1.4) * (1 - o.value), transform: [{ translateX: x * (1 - v.value) + (x ? x * 0.4 * o.value : 0) }, { translateY: y * (1 - v.value) - (x ? 0 : 14 * o.value) }] }));
  return <Animated.View {...p} style={[style, a]}>{children}</Animated.View>;
}
export function Slide({ axis = 'y', d = 0, ms = 820, style, children, ...p }) {
  const w = useWindowDimensions(), far = axis === 'x' ? w.width : w.height, leaving = useContext(LeaveCtx), v = useSharedValue(0);
  useEffect(() => { v.value = leaving ? go(0, 400, 70, 'io') : go(1, ms, d); }, [leaving]);
  const a = useAnimatedStyle(() => ({ transform: [axis === 'x' ? { translateX: far * (1 - v.value) } : { translateY: far * (1 - v.value) }] }), [axis, far]);
  return <Animated.View {...p} style={[style, a]}>{children}</Animated.View>;
}
export function Ready({ d = 600, n, style, children, ...p }) { // ikon tutup dan kembali: menunggu halamannya selesai terbuka
  const leaving = useContext(LeaveCtx), v = useSharedValue(0), o = useSharedValue(0), spin = n === 'x'; useEffect(() => { if (leaving) o.value = go(1, 200, 0, 'in'); else { o.value = 0; v.value = go(1, 560, d); } }, [leaving]);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 2.4) * (1 - o.value), transform: spin ? [{ rotate: `${-135 * (1 - v.value) + 90 * o.value}deg` }, { scale: (0.3 + 0.7 * v.value) * (1 - 0.6 * o.value) }] : [{ translateX: 16 * (1 - v.value) - 10 * o.value }, { scale: 0.6 + 0.4 * v.value }] }), [spin]);
  return <Animated.View {...p} style={[style, a]}>{children}</Animated.View>;
}
export function Pop({ d = 0, ms = 1000, style, children, ...p }) {
  const leaving = useContext(LeaveCtx), v = useSharedValue(0); useEffect(() => { v.value = leaving ? go(0, 260, 0, 'in') : go(1, ms, d); }, [leaving]);
  const a = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.4 + 0.6 * v.value }, { rotate: `${-8 * (1 - v.value)}deg` }] }));
  return <Animated.View {...p} style={[style, a]}>{children}</Animated.View>;
}
export function Flight({ from, to, size, ms, gone, children }) { // bulatan yang terbang melengkung, lihat motion.web.js
  const h = size / 2, x = useSharedValue(from.x - h), y = useSharedValue(from.y - h), s = useSharedValue(from.s / size), o = useSharedValue(1), s0 = from.s / size;
  useEffect(() => { if (!to) return; x.value = from.x - h; y.value = from.y - h; s.value = s0; x.value = go(to.x - h, ms, 0, 'io'); y.value = go(to.y - h, ms, 0, 'out'); s.value = withSequence(go(Math.max(s0, 1) * 1.18, ms * 0.4, 0, 'io'), go(1, ms * 0.6, 0, 'io')); }, [!!to]);
  useEffect(() => { if (gone) { s.value = go(1.5, 320); o.value = go(0, 320); } }, [gone]);
  const a = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateX: x.value }, { translateY: y.value }, { scale: s.value }] }));
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size, borderRadius: h, boxShadow: '0 10px 26px rgba(20,30,70,0.28)' }, a]}>{children}</Animated.View>;
}
export function Reveal({ origin, off = { x: 0, y: 0 }, size, color, closing, slide, children, z }) {
  const o = origin || { x: off.x + size.w / 2, y: off.y + size.h, r: 0 }, x = o.x - off.x, y = o.y - off.y, R = Math.hypot(Math.max(x, size.w - x), Math.max(y, size.h - y)) + 6;
  const v = useSharedValue(0), k = useSharedValue(0), [done, setDone] = useState(false);
  useEffect(() => { v.value = go(1, 640, 0, 'io'); k.value = go(1, 200, 420); const t = wait(660, () => setDone(true)); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!closing) return; setDone(false); if (slide) v.value = go(0, 480, 80, 'io'); else { k.value = go(0, 160, 150); v.value = go(0, 480, 160, 'io'); } }, [closing]);
  const c = useAnimatedStyle(() => ({ transform: [{ scale: slide && closing ? 1 : o.r / R + (1 - o.r / R) * v.value }] }), [o.r, R, slide, closing]), b = useAnimatedStyle(() => ({ opacity: k.value }));
  const s = useAnimatedStyle(() => ({ transform: [{ translateX: slide && closing ? (1 - v.value) * size.w : 0 }] }), [slide, closing, size.w]);
  return (
    <LeaveCtx.Provider value={!!closing}><Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden', zIndex: z }, s]} pointerEvents={closing ? 'none' : 'auto'}>
      {done ? <View style={[StyleSheet.absoluteFill, { backgroundColor: color }]} /> : <Animated.View style={[{ position: 'absolute', left: x - R, top: y - R, width: 2 * R, height: 2 * R, borderRadius: R, backgroundColor: color }, c]} />}
      <Animated.View style={[StyleSheet.absoluteFill, b]}>{children}</Animated.View>
    </Animated.View></LeaveCtx.Provider>
  );
}
export function Page({ on, side, vertical, children }) {
  const v = useSharedValue(on ? 1 : 0), s = useSharedValue(0), first = useRef(true), from = useRef(side || 1), [show, setShow] = useState(on); if (!on) from.current = side;
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (on) { setShow(true); v.value = 0; s.value = from.current * 60; v.value = go(1, 480, 190); s.value = go(0, 560, 190); return; }
    v.value = go(0, 170, 40, 'in'); s.value = go(side * 40, 170, 40, 'in'); const t = wait(230, () => setShow(false)); return () => clearTimeout(t);
  }, [on]);
  const a = useAnimatedStyle(() => ({ opacity: v.value, transform: [vertical ? { translateY: s.value } : { translateX: s.value }] }), [vertical]);
  return <LeaveCtx.Provider value={!on}><Animated.View pointerEvents={on ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, a, !show && !on && { display: 'none' }]}>{children}</Animated.View></LeaveCtx.Provider>;
}
const bounce = (v, d = 0, damping = 17, stiffness = 170) => withDelay(d * cfg.k, cfg.k ? withSpring(v, { damping: damping / cfg.k, stiffness: stiffness / (cfg.k * cfg.k), mass: 1, reduceMotion: N }) : withTiming(v, { duration: 1 }), N);
export function Fly({ origin, k, o = 1, style, children, ...p }) {
  const leaving = useContext(LeaveCtx), v = useSharedValue(0), dx = useSharedValue(0), dy = useSharedValue(0), r = useRef(null), ok = useSharedValue(origin ? 0 : 1);
  useEffect(() => { if (leaving) { v.value = go(0, 520, 70, 'io'); return; } if (!origin) { v.value = bounce(1); return; } requestAnimationFrame(() => r.current && r.current.measureInWindow((x, y, w, h) => { dx.value = origin.x - x - w / 2; dy.value = origin.y - y - h / 2; ok.value = 1; v.value = go(1, 700); })); }, [leaving]);
  const a = useAnimatedStyle(() => ({ opacity: ok.value * (1 + (o - 1) * v.value), transform: [{ translateX: dx.value * (1 - v.value) }, { translateY: dy.value * (1 - v.value) }, { scale: (origin ? k : 0.4) + (1 - (origin ? k : 0.4)) * v.value }] }));
  return <View ref={r} collapsable={false} {...p} style={style}><Animated.View style={a}>{children}</Animated.View></View>;
}
export function Depth({ on, style, children, ...p }) { const v = useSharedValue(0); useEffect(() => { v.value = go(on ? 1 : 0, 560, 0, on ? 'io' : 'out'); }, [on]); const a = useAnimatedStyle(() => ({ opacity: 1 - 0.45 * v.value, transform: [{ scale: 1 - 0.06 * v.value }] })); return <Animated.View {...p} style={[style, a]}>{children}</Animated.View>; }
export function Turn({ deg, style, children }) { const v = useSharedValue(deg); useEffect(() => { v.value = bounce(deg, 0, 15, 300); }, [deg]); const a = useAnimatedStyle(() => ({ transform: [{ rotate: v.value + 'deg' }] })); return <Animated.View style={[style, a]}>{children}</Animated.View>; }
export function Flip({ k, style, children }) { const v = useSharedValue(0), first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } v.value = -90; v.value = bounce(0); }, [k]); const a = useAnimatedStyle(() => ({ transform: [{ perspective: 400 }, { rotateY: v.value + 'deg' }] })); return <Animated.View style={[style, a]}>{children}</Animated.View>; }
export function Grow({ at = 'center', d = 0, from = 0.6, style, children, ...p }) { const leaving = useContext(LeaveCtx), v = useSharedValue(0); useEffect(() => { v.value = leaving ? go(0, 170, 0, 'in') : bounce(1, d, 15, 320); }, [leaving]); const a = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 1.5), transform: [{ scale: from + (1 - from) * v.value }] })); return <Animated.View {...p} style={[style, { transformOrigin: at }, a]}>{children}</Animated.View>; }
export function Beat({ n = 3, style, children }) { const v = useSharedValue(1); useEffect(() => { if (cfg.k) v.value = withDelay(900, withRepeat(withSequence(withTiming(1.55, { duration: 375 }), withTiming(1, { duration: 1125 })), n), N); }, []); const a = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] })); return <Animated.View style={[style, a]}>{children}</Animated.View>; }
export function Wiggle({ d = 0, style, children }) { const v = useSharedValue(0); useEffect(() => { if (cfg.k) v.value = withDelay(d, withRepeat(withDelay(4400, withSequence(...[-7, 6, -4, 3, 0].map(x => withTiming(x, { duration: 145 })))), -1), N); }, []); const a = useAnimatedStyle(() => ({ transform: [{ rotate: v.value + 'deg' }] })); return <Animated.View style={[style, a]}>{children}</Animated.View>; }
export function Hide({ off, x = 0, y = 0, style, children, ...p }) {
  const v = useSharedValue(off ? 1 : 0); useEffect(() => { v.value = go(off ? 1 : 0, 520); }, [off]);
  const a = useAnimatedStyle(() => ({ opacity: 1 - v.value, transform: [{ translateX: x * v.value }, { translateY: y * v.value }] }), [x, y]);
  return <Animated.View {...p} pointerEvents={off ? 'none' : 'box-none'} style={[style, a]}>{children}</Animated.View>;
}
export const Press = forwardRef(function Press({ style, outer, scale = 0.95, children, onPressIn, onPressOut, ...p }, ref) {
  const v = useSharedValue(1), a = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  return <Pressable ref={ref} accessibilityRole="button" {...p} style={outer} onPressIn={e => { v.value = go(scale, 120); onPressIn && onPressIn(e); }} onPressOut={e => { v.value = go(1, 420); onPressOut && onPressOut(e); }}><Animated.View style={[style, a]}>{children}</Animated.View></Pressable>;
});
