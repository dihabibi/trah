import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDecay, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { OUT, useC } from '../theme';
import { Avatar, CLIP, Icon, originOf, Press, Rise, T, to } from '../ui/kit';
import { rel, shortName } from '../data/kin';
import { clampPan, pairW, textH } from './layout';

const O = 3000, web = Platform.OS === 'web', APath = Animated.createAnimatedComponent(Path);
const KEYS = ['x', 'y', 's', 'f', 'op', 'tx', 'ty', 'p', 'nw', 'r'];
const pick = t => KEYS.map(k => t[k]); // 0 x, 1 y, 2 s, 3 f, 4 op, 5 tx, 6 ty, 7 p, 8 nw, 9 r

// Keadaan satu unit di tengah animasi. g = { F, T, D, total, dur }, t = 0..1
function at(g, id, t) {
  'worklet';
  const b = g.T[id]; if (!b) return null;
  const a = g.F[id] || b, q = Math.max(0, Math.min(1, (t * g.total - (g.D[id] || 0)) / g.dur)), e = 1 - Math.pow(1 - q, 4), r = [];
  for (let i = 0; i < b.length; i++) r.push(a[i] + (b[i] - a[i]) * e);
  return r;
}
function line(p, c, m, ring) { // garis lengkung: tegak (m = 0) sampai menyamping (m = 1)
  'worklet';
  const L = (a, b) => a + (b - a) * m, left = p[0] - p[2] / 2, g = ring ? 8 : 4;
  const px = left + p[7] / 2, pb = p[1] + p[6] + p[3] * 1.2 + p[9] * 1.35 + 5, cy = c[1] - c[2] / 2 - g, mid = (pb + cy) / 2;
  const ex = left + p[7] + 5, q = Math.max(ex, left + p[8] + 6), cx = c[0] - c[2] / 2 - g, mx = (q + cx) / 2;
  return `M${L(px, ex)} ${L(pb, p[1])}L${L(px, q)} ${L(pb, p[1])}C${L(px, mx)} ${L(mid + 4, p[1])} ${L(c[0], mx)} ${L(mid - 4, c[1])} ${L(c[0], cx)} ${L(cy, c[1])}`;
}

const Line = memo(function Line({ id, p, gold, ring, g, t, m, dim }) {
  const C = useC(), d = useSharedValue(1);
  useEffect(() => { d.value = to(dim ? 0.18 : 1, 350); }, [dim]);
  const a = useAnimatedProps(() => {
    const A = at(g.value, p, t.value), B = at(g.value, id, t.value); if (!A || !B) return { d: 'M0 0', strokeOpacity: 0 };
    return { d: line(A, B, m.value, ring), strokeOpacity: Math.min(A[4], B[4]) * d.value };
  }, [id, p, ring]);
  return <APath animatedProps={a} fill="none" stroke={gold ? C.acc : C.conn} strokeWidth={gold ? 2.2 : 1.5} strokeLinecap="round" />;
});

function Pulse({ s }) {
  const C = useC(), v = useSharedValue(0), w = useSharedValue(0);
  useEffect(() => { v.value = withDelay(350, to(1, 1200), ReduceMotion.System); w.value = withDelay(700, to(1, 1200), ReduceMotion.System); }, []);
  const a = useAnimatedStyle(() => ({ opacity: v.value === 0 ? 0 : 0.9 * (1 - v.value), transform: [{ scale: 1 + v.value }] })), b = useAnimatedStyle(() => ({ opacity: w.value === 0 ? 0 : 0.9 * (1 - w.value), transform: [{ scale: 1 + w.value }] }));
  const st = { position: 'absolute', left: 0, top: 0, width: s, height: s, borderRadius: s, borderWidth: 2, borderColor: C.acc };
  return <><Animated.View pointerEvents="none" style={[st, a]} /><Animated.View pointerEvents="none" style={[st, b]} /></>;
}

const Unit = memo(function Unit({ u, o, st, g, t, dim, pulse, tone, onTap }) {
  const refs = useRef({}), d = useSharedValue(1), n = u.sp.length, po = Math.max(0, -(o.tx + o.s / 2)), W = Math.max(o.p + po, o.w + Math.max(0, o.tx + o.s / 2)), H = o.s + 8 + textH(o.f, o.r) + 4;
  useEffect(() => { d.value = to(dim ? 0.16 : 1, 350); }, [dim]);
  const wrap = useAnimatedStyle(() => { const v = at(g.value, u.id, t.value) || [o.x, o.y, o.s, o.f, 0]; return { opacity: v[4] * d.value, transform: [{ translateX: O + v[0] - o.s / 2 - po }, { translateY: O + v[1] - o.s / 2 }] }; }, [o, po]);
  const ava = useAnimatedStyle(() => { const v = at(g.value, u.id, t.value); return { transform: [{ scale: v ? v[2] / o.s : 1 }] }; }, [o]);
  const txt = useAnimatedStyle(() => { const v = at(g.value, u.id, t.value); return v ? { transform: [{ translateX: v[5] - o.tx }, { translateY: v[6] - o.ty }, { scale: v[3] / o.f }] } : {}; }, [o]);
  const btn = (id, i) => (
    <Press key={id} ref={r => { refs.current[id] = r; }} scale={0.9} accessibilityLabel={`${shortName(st.people[id].n)}, ${rel(st, id)}`} onPress={() => originOf(refs.current[id], q => onTap(id, q))} outer={{ position: 'absolute', left: o.s * 0.84 * i, top: 0, zIndex: 9 - i }}>
      <Avatar p={st.people[id]} tone={i ? 'sp' : tone} s={o.s} gap={3} me={id === st.me} />{pulse === id && <Pulse s={o.s} />}
    </Press>
  );
  return (
    <Animated.View pointerEvents={o.op ? 'box-none' : 'none'} aria-hidden={!o.op} style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H }, wrap]}>
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: po, top: 0, width: pairW(n, o.s), height: o.s, transformOrigin: `${o.s / 2}px ${o.s / 2}px` }, ava]}>{[u.id, ...u.sp].map(btn).reverse()}</Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: po + o.tx + o.s / 2, top: o.s + 8, width: o.w, transformOrigin: 'left top' }, txt]}>
        <T d s={o.f} numberOfLines={1} style={{ lineHeight: o.f * 1.36, marginTop: -o.f * 0.08, marginBottom: -o.f * 0.08, textAlign: o.al ? 'center' : 'left' }}>{o.n}</T>
        <Sub s={o.r} al={o.al}>{o.l}</Sub>
      </Animated.View>
    </Animated.View>
  );
});
function Sub({ s, al, children }) { const C = useC(); return <T s={s} c={C.grey} numberOfLines={1} style={{ lineHeight: s * 1.35, textAlign: al ? 'center' : 'left' }}>{children}</T>; }

function Ghost({ x, y, s, t, d, onPress }) { // ajakan mengisi saat pohon masih kosong
  const C = useC(), ref = useRef();
  return (
    <Rise d={d} y={0} style={{ position: 'absolute', left: O + x - 60, top: O + y - s / 2, width: 120, alignItems: 'center' }}>
      <Press ref={ref} onPress={() => originOf(ref, onPress)} style={{ alignItems: 'center', gap: 7 }}><View style={{ width: s, height: s, borderRadius: s, borderWidth: 1.6, borderStyle: 'dashed', borderColor: C.acc, alignItems: 'center', justifyContent: 'center' }}><Icon n="plus" c={C.acct} /></View><T w={6} s={14.5} c={C.acct}>{t}</T></Press>
    </Rise>
  );
}

export default function Tree({ st, U, lay, birth, focus, dimmed, pulse, onOpen, onAdd }) {
  const C = useC(), g = useSharedValue({ F: {}, T: {}, D: {}, total: 1, dur: 1 }), t = useSharedValue(1), m = useSharedValue(lay.side), px = useSharedValue(0), py = useSharedValue(0), sx = useSharedValue(0), sy = useSharedValue(0);
  const prev = useRef(null), moved = useRef(false), born = useRef(false), ext = useSharedValue(lay.ext), box = useSharedValue(lay.box);
  useLayoutEffect(() => {
    const G = g.value, tv = t.value, F = {}, TT = {}, D = {}, me = lay.T[lay.focus], f = lay.T[focus] || me, start = birth && !born.current;
    const goal = clampPan((lay.box.l + lay.box.r) / 2 - f.x, (lay.box.t + lay.box.b) / 2 - f.y, lay.ext, lay.box, 0);
    for (const id in lay.T) {
      const b = (TT[id] = pick(lay.T[id])), p = U.map[id] && U.map[id].p;
      if (start) { F[id] = [...b]; F[id][0] = birth.x; F[id][1] = birth.y; F[id][2] = id === lay.focus ? 68 : b[2] * 0.3; F[id][4] = id === lay.focus ? 1 : 0; D[id] = Math.abs(U.map[id].g - U.map[lay.focus].g) * 190 + (lay.gold.has(id) ? 0 : 130); } else {
        const c = prev.current && at(G, id, tv); if (c) F[id] = c; else if (prev.current) {
          const q = (p && at(G, p, tv)) || (U.map[id].kids[0] && at(G, U.map[id].kids[0], tv)) || b; F[id] = [...b]; F[id][0] = q[0]; F[id][1] = q[1]; F[id][2] = b[2] * 0.2; F[id][4] = 0;
        }
      }
    }
    const dur = prev.current || start ? (start ? 1000 : 860) : 1, mx = Math.max(0, ...Object.values(D)), total = dur + mx;
    g.value = { F, T: TT, D, total, dur }; cancelAnimation(t); t.value = 0; t.value = withTiming(1, { duration: total, easing: Easing.linear, reduceMotion: ReduceMotion.System });
    if (prev.current && !start) m.value = to(lay.side, dur); else m.value = lay.side;
    cancelAnimation(px); cancelAnimation(py); if (prev.current && !start) { px.value = to(goal[0], dur); py.value = to(goal[1], dur); } else { px.value = goal[0]; py.value = goal[1]; }
    if (start) { for (const id in F) { F[id][0] -= goal[0]; F[id][1] -= goal[1]; } g.value = { F, T: TT, D, total, dur }; born.current = true; }
    ext.value = lay.ext; box.value = lay.box; prev.current = lay;
  }, [lay, focus]);

  const pan = useMemo(() => Gesture.Pan().minDistance(7).runOnJS(false)
    .onStart(() => { cancelAnimation(px); cancelAnimation(py); sx.value = px.value; sy.value = py.value; })
    .onUpdate(e => { const q = clampPan(sx.value + e.translationX, sy.value + e.translationY, ext.value, box.value, 46); px.value = q[0]; py.value = q[1]; })
    .onEnd(e => { const q = clampPan(px.value + e.velocityX * 0.17, py.value + e.velocityY * 0.17, ext.value, box.value, 0); px.value = withTiming(q[0], { duration: 620, easing: OUT }); py.value = withTiming(q[1], { duration: 620, easing: OUT }); }), []);
  const world = useAnimatedStyle(() => ({ transform: [{ translateX: px.value }, { translateY: py.value }] }));
  // Klik setelah menggeser tidak dihitung sebagai ketukan
  const down = useRef({ x: 0, y: 0 });
  const track = { onPointerDownCapture: e => { const n = e.nativeEvent; down.current = { x: n.clientX, y: n.clientY }; moved.current = false; }, onPointerMoveCapture: e => { const n = e.nativeEvent; if (Math.hypot(n.clientX - down.current.x, n.clientY - down.current.y) > 8) moved.current = true; } };
  const tap = (id, q) => { if (!moved.current) onOpen(id, q); };

  const fg = U.map[lay.focus].g, tone = u => Math.max(0, Math.min(3, u.g - fg + 2)), v = lay.ext, list = U.order.map(i => U.map[i]), lines = list.filter(u => u.p).sort((a, b) => lay.gold.has(a.id) - lay.gold.has(b.id));
  const svg = web ? { width: 1, height: 1, style: { position: 'absolute', left: O, top: O, overflow: 'visible' } } : { width: v.r - v.l + 120, height: v.b - v.t + 120, viewBox: `${v.l - 60} ${v.t - 60} ${v.r - v.l + 120} ${v.b - v.t + 120}`, style: { position: 'absolute', left: O + v.l - 60, top: O + v.t - 60 } };
  const alone = Object.keys(st.people).length === 1, a = lay.T[lay.focus];
  return (
    <GestureDetector gesture={pan} touchAction="none" userSelect="none">
      <View style={[StyleSheet.absoluteFill, { overflow: CLIP, backgroundColor: C.bg }, web && { cursor: 'grab' }]} {...track}>
        <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: -O, top: -O, width: O * 3, height: O * 3 }, world]}>
          <Svg pointerEvents="none" {...svg}>{lines.map(u => <Line key={u.id} id={u.id} p={u.p} gold={lay.gold.has(u.id)} ring={u.id === st.me} g={g} t={t} m={m} dim={!!dimmed} />)}</Svg>
          {alone && <><Ghost d={1000} x={a.x} y={a.y - Math.min(190, a.y - lay.box.t - 40)} s={56} t="Orang tua" onPress={q => onAdd('Orang tua', q)} /><Ghost d={1120} x={a.x + 126} y={a.y} s={56} t="Pasangan" onPress={q => onAdd('Pasangan', q)} /><Ghost d={1240} x={a.x} y={a.y + Math.min(190, lay.box.b - a.y - 60)} s={56} t="Anak" onPress={q => onAdd('Anak', q)} /></>}
          {list.map(u => <Unit key={u.id} u={u} o={lay.T[u.id]} st={st} g={g} t={t} tone={tone(u)} dim={!!dimmed && dimmed(u)} pulse={u.id === pulse || u.sp.includes(pulse) ? pulse : null} onTap={tap} />)}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
