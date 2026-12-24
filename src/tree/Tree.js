import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { OUT, useC } from '../theme';
import { Avatar, CLIP, Flip, Grow, Hide, Icon, IconBtn, later, originOf, Press, Rise, T, to, Wiggle, Expand } from '../ui/kit';
import { cfg, toLocal, wait } from '../ui/cfg';
import { rel, nick, unitOf } from '../data/kin';
import { clampPan, fitZoom, pairW } from './layout';

// Di web dunia pohonnya tidak perlu bidang besar; di HP sentuhan hanya diterima di dalam bidangnya.
const web = Platform.OS === 'web', O = web ? 0 : 3000, APath = Animated.createAnimatedComponent(Path), ZMAX = 1.8;
const KEYS = ['x', 'y', 's', 'f', 'op', 'tx', 'ty', 'p', 'nw', 'th'];
const pick = t => KEYS.map(k => t[k]); // 0 x, 1 y, 2 s, 3 f, 4 op, 5 tx, 6 ty, 7 p, 8 nw, 9 th

// Keadaan satu unit di tengah animasi. g = { F, T, D, total, dur }, t = 0..1
function at(g, id, t) {
  'worklet';
  const b = g.T[id]; if (!b) return null;
  const a = g.F[id] || b, q = Math.max(0, Math.min(1, (t * g.total - (g.D[id] || 0)) / g.dur)), e = q >= 1 ? 1 : 1 - Math.exp(-6.4 * q) * (Math.cos(5.6 * q) + 1.143 * Math.sin(5.6 * q)), r = []; // pegas
  for (let i = 0; i < b.length; i++) r.push(a[i] + (b[i] - a[i]) * e);
  return r;
}
function line(p, c, m, ring, n = 0, off = 0) { // n: foto ke berapa di pasangan itu, off: jalur garis sambungan // garis lengkung: tegak (m = 0) sampai menyamping (m = 1)
  'worklet';
  const L = (a, b) => a + (b - a) * m, left = p[0] - p[2] / 2, g = ring ? 8 : 4;
  const px = left + p[7] / 2, pb = p[1] + p[6] + p[9] + 5, cy = c[1] - c[2] / 2 - g, mid = (pb + cy) / 2 + off, kx = c[0] + 0.84 * c[2] * n;
  const ex = left + p[7] + 5, q = Math.max(ex, left + p[8] + 6), cx = c[0] - c[2] / 2 - g, mx = (q + cx) / 2;
  return `M${L(px, ex)} ${L(pb, p[1])}L${L(px, q)} ${L(pb, p[1])}C${L(px, mx)} ${L(mid + 4, p[1])} ${L(kx, mx)} ${L(mid - 4, c[1])} ${L(kx, cx)} ${L(cy, c[1])}`;
}
// Berhenti lembut setelah digeser atau dicubit
function to2(v) { 'worklet'; return withTiming(v, { duration: 520, easing: OUT, reduceMotion: ReduceMotion.Never }); }
// Saat dizoom jauh, nama dibesarkan dan keterangan disembunyikan supaya tetap terbaca
const nameK = (z, max) => { 'worklet'; return 1 + (max - 1) * Math.max(0, Math.min(1, (0.8 - z) / 0.3)); };

const Line = memo(function Line({ id, p, gold, ring, g, t, m, dim, n, off, dash }) {
  const C = useC(), d = useSharedValue(1);
  useEffect(() => { d.value = to(dim ? 0.18 : 1, 350); }, [dim]);
  const a = useAnimatedProps(() => {
    const A = at(g.value, p, t.value), B = at(g.value, id, t.value); if (!A || !B) return { d: 'M0 0', strokeOpacity: 0 };
    return { d: line(A, B, m.value, ring, n, off), strokeOpacity: Math.min(A[4], B[4]) * d.value };
  }, [id, p, ring, n, off]);
  return <APath animatedProps={a} fill="none" stroke={gold || dash ? C.acc : C.conn} strokeWidth={gold ? 2.2 : 1.5} strokeDasharray={dash ? [1, 6] : undefined} strokeLinecap="round" />;
});

function Pulse({ s }) {
  const C = useC(), v = useSharedValue(0), w = useSharedValue(0);
  useEffect(() => { v.value = later(350, to(1, 1200)); w.value = later(700, to(1, 1200)); }, []);
  const a = useAnimatedStyle(() => ({ opacity: v.value === 0 ? 0 : 0.9 * (1 - v.value), transform: [{ scale: 1 + v.value }] })), b = useAnimatedStyle(() => ({ opacity: w.value === 0 ? 0 : 0.9 * (1 - w.value), transform: [{ scale: 1 + w.value }] }));
  const st = { position: 'absolute', left: 0, top: 0, width: s, height: s, borderRadius: s, borderWidth: 2, borderColor: C.acc };
  return <><Animated.View pointerEvents="none" style={[st, a]} /><Animated.View pointerEvents="none" style={[st, b]} /></>;
}

const Unit = memo(function Unit({ u, o, st, g, t, z, kmax, dim, hide, pulse, tone, knob, onTap, onFold }) {
  const C = useC(), refs = useRef({}), d = useSharedValue(1), n = u.sp.length, po = Math.max(0, -(o.tx + o.s / 2)), W = Math.max(o.p + po, o.w + Math.max(0, o.tx + o.s / 2)) + (knob && !knob.low ? 44 : 0), H = o.s + 8 + o.th + (knob && knob.low ? 36 : 4);
  useEffect(() => { d.value = to(dim ? 0.16 : 1, 350); }, [dim]);
  const nw = hide === u.id, nm = useSharedValue(nw ? 0 : 1); useEffect(() => { nm.value = nw ? 0 : to(1, 420); }, [nw]); const nmst = useAnimatedStyle(() => ({ opacity: nm.value })); // orang yang bulatannya masih terbang ke sini
  const wrap = useAnimatedStyle(() => { const v = at(g.value, u.id, t.value) || [o.x, o.y, o.s, o.f, 0]; return { opacity: v[4] * d.value, transform: [{ translateX: O + v[0] - o.s / 2 - po }, { translateY: O + v[1] - o.s / 2 }] }; }, [o, po]);
  const ava = useAnimatedStyle(() => { const v = at(g.value, u.id, t.value); return { transform: [{ scale: v ? v[2] / o.s : 1 }] }; }, [o]);
  const txt = useAnimatedStyle(() => { const v = at(g.value, u.id, t.value); if (!v) return {}; const k = nameK(z.value, kmax), f = v[3] / o.f; return { transform: [{ translateX: v[5] - o.tx - o.al * o.w * f * (k - 1) / 2 }, { translateY: v[6] - o.ty }, { scale: f * k }] }; }, [o, kmax]);
  const sub = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (z.value - 0.52) / 0.16)) }));
  const btn = (id, i) => (
    <Press key={id} ref={r => { refs.current[id] = r; }} scale={0.9} accessibilityLabel={`${nick(st.people[id])}, ${rel(st, id)}`} onPress={() => originOf(refs.current[id], q => onTap(id, q))} outer={{ position: 'absolute', left: o.s * 0.84 * i, top: 0, zIndex: 9 - i }}>
      <Avatar p={st.people[id]} tone={i ? 'sp' : tone} s={o.s} gap={3} me={id === st.me} style={hide === id && { opacity: 0 }} />{pulse === id && <Pulse s={o.s} />}
    </Press>
  );
  return (
    <Animated.View pointerEvents={o.op ? 'box-none' : 'none'} aria-hidden={!o.op} style={[{ position: 'absolute', left: 0, top: 0, width: W, height: H }, wrap]}>
      <Animated.View pointerEvents={o.op ? 'box-none' : 'none'} style={[{ position: 'absolute', left: po, top: 0, width: pairW(n, o.s), height: o.s, transformOrigin: `${o.s / 2}px ${o.s / 2}px` }, ava]}>{[u.id, ...u.sp].map(btn).reverse()}</Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: po + o.tx + o.s / 2, top: o.s + 8, width: o.w, transformOrigin: 'left top' }, txt]}><Animated.View style={nmst}>
        <T d raw s={o.f} numberOfLines={1} style={{ lineHeight: o.f * 1.36, marginTop: -o.f * 0.08, marginBottom: -o.f * 0.08, textAlign: o.al ? 'center' : 'left' }}>{o.n}</T>
        <Animated.View style={sub}>{o.l.map((l, i) => <T key={i} raw s={o.r} c={C.grey} numberOfLines={1} style={{ lineHeight: o.r * 1.35, textAlign: o.al ? 'center' : 'left' }}>{l}</T>)}</Animated.View></Animated.View>
      </Animated.View>
      {!!u.tag && <Rise d={620} y={8} style={{ position: 'absolute', left: po + o.p / 2 - 100, width: 200, top: -28, alignItems: 'center', pointerEvents: 'none' }}><T w={6} s={14} c={C.acct} numberOfLines={1}>{u.tag}</T></Rise>}
      {knob && <Grow d={760} from={0.2} style={{ position: 'absolute', ...(knob.low ? { left: po + o.p / 2 - 22, top: o.s + 8 + o.th - 8 } : { left: po + o.p - 2, top: o.s / 2 - 22 }) }}><Press scale={0.85} accessibilityLabel={knob.on ? `Buka ${knob.n} orang di bawah ${o.n}` : `Lipat cabang ${o.n}`} onPress={() => onFold(u.id)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        {knob.on ? <Grow from={0.2} style={{ minWidth: 32, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: C.btn, alignItems: 'center', justifyContent: 'center' }}><T raw w={6} s={13} c={C.btnt} style={{ lineHeight: 17 }}>{'+' + knob.n}</T></Grow> : <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: C.bg, borderWidth: 2, borderColor: knob.gold ? C.acc : C.conn }} />}
      </Press></Grow>}
    </Animated.View>
  );
});

function Ghost({ x, y, s, t, d, onPress }) { // ajakan mengisi saat pohon masih kosong
  const C = useC(), ref = useRef();
  return (
    <Rise d={d} y={0} style={{ position: 'absolute', left: O + x - 60, top: O + y - s / 2, width: 120, alignItems: 'center' }}>
      <Press ref={ref} onPress={() => originOf(ref, onPress)} style={{ alignItems: 'center', gap: 7 }}><Wiggle d={d * 2}><View style={{ width: s, height: s, borderRadius: s, borderWidth: 1.6, borderStyle: 'dashed', borderColor: C.acc, alignItems: 'center', justifyContent: 'center' }}><Icon n="plus" c={C.acct} /></View></Wiggle><T w={6} s={14.5} c={C.acct}>{t}</T></Press>
    </Rise>
  );
}

export default function Tree({ st, U, lay, birth, focus, focusN, dimmed, pulse, fold, tools, onFold, onOpen, onAdd, onBlank, onTurn, coming, spots }) {
  const C = useC(), g = useSharedValue({ F: {}, T: {}, D: {}, total: 1, dur: 1 }), t = useSharedValue(1), m = useSharedValue(lay.side), L = useSharedValue({ ext: lay.ext, box: lay.box, c: lay.c });
  const px = useSharedValue(0), py = useSharedValue(0), z = useSharedValue(1), sx = useSharedValue(0), sy = useSharedValue(0), sz = useSharedValue(1), fx = useSharedValue(0), fy = useSharedValue(0), pinch = useSharedValue(0), zmin = useSharedValue(0.3);
  const prev = useRef(null), born = useRef(false), view = useRef({ z: 1, x: 0, y: 0 }), el = useRef(null), world = useRef(null), home = useRef(1), [gone, setGone] = useState([]), [look, setLook] = useState({ far: false, off: false });

  const fg = U.map[lay.focus].g, tone = u => Math.max(0, Math.min(3, u.g - fg + 2));

  /* ---- gerak pandangan ---- */
  const hot = useRef(0);
  const smooth = () => { if (!web || !world.current) return; world.current.style.willChange = 'transform'; clearTimeout(hot.current); hot.current = setTimeout(() => { if (world.current) world.current.style.willChange = 'auto'; }, 900 * cfg.k + 200); };
  const near = zz => { const far = zz < fitZoom(lay) * 1.05 && zz < 0.99, off = Math.abs(zz - home.current) > 0.03; setLook(l => (l.far === far && l.off === off ? l : { far, off })); };
  const fly = (x, y, zz, dur = 700, e = OUT) => { view.current = { x, y, z: zz }; smooth(); for (const [s, v] of [[px, x], [py, y], [z, zz]]) { cancelAnimation(s); if (dur) s.value = to(v, dur, e); else s.value = v; } near(zz); };
  const center = (f, zz) => clampPan((lay.box.l + lay.box.r) / 2 - zz * f[0], (lay.box.t + lay.box.b) / 2 - zz * f[1], zz, lay, 0);
  const zoomTo = (zz, ax, ay) => { const v = { x: px.value, y: py.value, z: z.value }; zz = Math.max(zmin.value, Math.min(ZMAX, zz)); const k = zz / v.z, q = clampPan(ax - (ax - v.x) * k, ay - (ay - v.y) * k, zz, lay, 0); fly(q[0], q[1], zz, 480); };
  const fitAll = () => { const zz = Math.max(zmin.value, fitZoom(lay)), e = lay.ext, q = clampPan((lay.box.l + lay.box.r) / 2 - zz * (e.l + e.r) / 2, (lay.box.t + lay.box.b) / 2 - zz * (e.t + e.b) / 2, zz, lay, 0); fly(q[0], q[1], zz, 760); };
  const toMe = () => { const q = center(lay.c, 1); // selalu ukuran asli, tepat di "kamu"
    fly(q[0], q[1], 1, 760); };

  useLayoutEffect(() => {
    const G = g.value, tv = t.value, F = {}, TT = {}, D = {}, start = birth && !born.current, p = prev.current;
    for (const id in lay.T) {
      const b = (TT[id] = pick(lay.T[id])), up = U.map[id].p;
      if (start) { F[id] = [...b]; F[id][0] = birth.x; F[id][1] = birth.y; F[id][2] = id === lay.focus ? 68 : b[2] * 0.3; F[id][4] = id === lay.focus ? 1 : 0; D[id] = (Math.abs(U.map[id].g - U.map[lay.focus].g) * 190 + (lay.gold.has(id) ? 0 : 130)) * cfg.k; } else {
        const c = p && at(G, id, tv); if (c) F[id] = c; else if (!p) { F[id] = [...b]; F[id][2] = b[2] * 0.5; F[id][4] = 0; D[id] = (120 + U.map[id].g * 110) * cfg.k; } else {
          const q = (up && at(G, up, tv)) || (U.map[id].kids[0] && at(G, U.map[id].kids[0], tv)) || b; F[id] = [...b]; F[id][0] = q[0]; F[id][1] = q[1]; F[id][2] = b[2] * 0.2; F[id][4] = 0;
        }
      }
    }
    // Yang dihapus mengecil dan memudar dulu
    const lost = p ? p.U.order.filter(id => !lay.T[id] && p.lay.T[id].op && !st.people[id] && p.root === U.order[0]) : [];
    for (const id of lost) { const c = at(G, id, tv); if (c) { F[id] = c; TT[id] = [...c]; TT[id][2] = c[2] * 0.2; TT[id][4] = 0; } }
    if (lost.length) { setGone(lost.map(id => ({ u: p.U.map[id], o: p.lay.T[id], st: p.st, tone: Math.max(0, Math.min(3, p.U.map[id].g - p.U.map[p.lay.focus].g + 2)) }))); wait(700, () => setGone([])); }
    const dur = Math.max(1, (start ? 1050 : 900) * cfg.k), total = dur + Math.max(0, ...Object.values(D));
    g.value = { F, T: TT, D, total, dur }; cancelAnimation(t); t.value = 0; t.value = withTiming(1, { duration: total, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    if (p && !start) m.value = to(lay.side, 860); else m.value = lay.side;
    L.value = { ext: lay.ext, box: lay.box, c: lay.c };
    const fz = fitZoom(lay), key = [lay.side, lay.all, U.order[0], lay.kind, st.set.ket, cfg.ts].join('|'), fresh = !p || p.key !== key, moved = p && p.focusN !== focusN; zmin.value = Math.max(0.16, Math.min(0.5, fz * 0.92));
    const first = lay.pan ? Math.max(lay.all ? 0.66 : 0.42, fz) : fz > 0.6 ? fz : 1, rest = !fresh && Math.abs(view.current.z - home.current) < 0.03; // belum dizoom sendiri: ukurannya terus menyesuaikan isi pohon
    if (fresh || rest) home.current = first;
    if (start || fresh || moved || (rest && Math.abs(first - view.current.z) > 0.002)) {
      const zz = fresh || rest ? first : view.current.z, f = moved && lay.T[focus] ? [lay.T[focus].x, lay.T[focus].y] : lay.c, inside = fz === 1 && zz === 1, all = fz < 1 && zz <= fz + 0.002; // semua sudah kelihatan, jadi tidak perlu bergeser ke satu orang
      const q = inside ? [0, 0] : all ? clampPan((lay.box.l + lay.box.r) / 2 - zz * (lay.ext.l + lay.ext.r) / 2, (lay.box.t + lay.box.b) / 2 - zz * (lay.ext.t + lay.ext.b) / 2, zz, lay, 0) : center(f, zz);
      fly(q[0], q[1], zz, p && !start ? 860 : 0);
      if (start) { for (const id in F) { F[id][0] = (F[id][0] - q[0]) / zz; F[id][1] = (F[id][1] - q[1]) / zz; } g.value = { F, T: TT, D, total, dur }; born.current = true; }
    } else { const v = view.current, zz = Math.max(zmin.value, v.z), q = clampPan(v.x, v.y, zz, lay, 0); fly(q[0], q[1], zz, 700); }
    // Tempat akhir seseorang di layar, untuk bulatan yang terbang ke sini
    if (spots) spots.current = id => { const un = unitOf(U, id), o = un && lay.T[un]; if (!o || !o.op) return null; const i = [un, ...U.map[un].sp].indexOf(id), v = view.current; return { x: v.x + v.z * (o.x + o.s * 0.84 * i), y: v.y + v.z * o.y, s: o.s * v.z, tone: i ? 'sp' : tone(U.map[un]) }; };
    prev.current = { lay, U, st, key, focusN, root: U.order[0] };
  }, [lay, focusN]);

  /* ---- sentuhan ---- */
  const rot = cfg.rot, sync = (x, y, zz) => { view.current = { x, y, z: zz }; near(zz); };
  const moves = useMemo(() => {
    const vx = (a, b) => { 'worklet'; return rot > 0 ? b : rot < 0 ? -b : a; }, vy = (a, b) => { 'worklet'; return rot > 0 ? -a : rot < 0 ? a : b; };
    const pan = Gesture.Pan().minDistance(7).maxPointers(1).runOnJS(web)
      .onStart(() => { if (web) smooth(); cancelAnimation(px); cancelAnimation(py); cancelAnimation(z); sx.value = px.value; sy.value = py.value; })
      .onUpdate(e => { if (pinch.value) return; const q = clampPan(sx.value + vx(e.translationX, e.translationY), sy.value + vy(e.translationX, e.translationY), z.value, L.value, 60); px.value = q[0]; py.value = q[1]; })
      .onEnd(e => { if (pinch.value) return; const q = clampPan(px.value + vx(e.velocityX, e.velocityY) * 0.17, py.value + vy(e.velocityX, e.velocityY) * 0.17, z.value, L.value, 0); px.value = to2(q[0]); py.value = to2(q[1]); if (web) { smooth(); sync(q[0], q[1], z.value); } });
    const pin = Gesture.Pinch().runOnJS(web)
      .onStart(e => { if (web) smooth(); pinch.value = 1; cancelAnimation(px); cancelAnimation(py); cancelAnimation(z); sx.value = px.value; sy.value = py.value; sz.value = z.value; const f = web ? toLocal(e.focalX, e.focalY) : [e.focalX, e.focalY]; fx.value = f[0]; fy.value = f[1]; })
      .onUpdate(e => { if (web) smooth(); const f = web ? toLocal(e.focalX, e.focalY) : [e.focalX, e.focalY], zz = Math.max(zmin.value * 0.85, Math.min(ZMAX * 1.12, sz.value * e.scale)), k = zz / sz.value; const q = clampPan(f[0] - (fx.value - sx.value) * k, f[1] - (fy.value - sy.value) * k, zz, L.value, 80); z.value = zz; px.value = q[0]; py.value = q[1]; })
      .onEnd(() => { const zz = Math.max(zmin.value, Math.min(ZMAX, z.value)), b = L.value.box, ax = (b.l + b.r) / 2, ay = (b.t + b.b) / 2, k = zz / z.value, q = clampPan(ax - (ax - px.value) * k, ay - (ay - py.value) * k, zz, L.value, 0); z.value = to2(zz); px.value = to2(q[0]); py.value = to2(q[1]); if (web) { smooth(); sync(q[0], q[1], zz); } })
      .onFinalize(() => { pinch.value = 0; });
    return Gesture.Simultaneous(pan, pin);
  }, [rot, lay]);
  useEffect(() => { // roda mouse dan trackpad
    const n = el.current; if (!web || !n || !n.addEventListener) return;
    const w = e => {
      e.preventDefault(); smooth(); cancelAnimation(px); cancelAnimation(py); cancelAnimation(z); const r = n.getBoundingClientRect(); let q, zz = z.value;
      if (e.ctrlKey || e.metaKey || e.deltaMode === 1 || (Math.abs(e.deltaY) >= 100 && !e.deltaX)) { zz = Math.max(zmin.value, Math.min(ZMAX, zz * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)))); const k = zz / z.value, x = e.clientX - r.left, y = e.clientY - r.top; q = clampPan(x - (x - px.value) * k, y - (y - py.value) * k, zz, lay, 0); } else q = clampPan(px.value - e.deltaX, py.value - e.deltaY, zz, lay, 0);
      z.value = zz; px.value = q[0]; py.value = q[1]; sync(q[0], q[1], zz);
    };
    n.addEventListener('wheel', w, { passive: false }); return () => n.removeEventListener('wheel', w);
  }, [lay]);
  const wst = useAnimatedStyle(() => ({ transform: [{ translateX: px.value }, { translateY: py.value }, { scale: z.value }] }));
  // Klik setelah menggeser tidak dihitung sebagai ketukan
  const moved = useRef(false), down = useRef({ x: 0, y: 0 }), last = useRef(0);
  const track = { onPointerDownCapture: e => { const n = e.nativeEvent; down.current = { x: n.clientX, y: n.clientY }; moved.current = false; }, onPointerMoveCapture: e => { const n = e.nativeEvent; if (Math.hypot(n.clientX - down.current.x, n.clientY - down.current.y) > 8) moved.current = true; } };
  const tap = (id, q) => { if (!moved.current) onOpen(id, q); }, foldIt = id => { if (!moved.current) onFold(id); };
  const blank = e => { // satu ketukan: sembunyikan menu, dua ketukan: zoom
    if (moved.current) return; const n = e.nativeEvent, [x, y] = toLocal(n.pageX, n.pageY);
    if (last.current) { clearTimeout(last.current); last.current = 0; if (z.value < 0.95) zoomTo(1, x, y); else if (fitZoom(lay) < 0.97) fitAll(); else zoomTo(z.value > 1.3 ? 1 : 1.5, x, y); } else last.current = setTimeout(() => { last.current = 0; onBlank(); }, 280);
  };

  const v = lay.ext, list = U.order.map(i => U.map[i]), lines = list.filter(u => u.p).sort((a, b) => lay.gold.has(a.id) - lay.gold.has(b.id));
  const svg = web ? { width: 1, height: 1, style: { position: 'absolute', left: 0, top: 0, overflow: 'visible' } } : { width: v.r - v.l + 120, height: v.b - v.t + 120, viewBox: `${v.l - 60} ${v.t - 60} ${v.r - v.l + 120} ${v.b - v.t + 120}`, style: { position: 'absolute', left: O + v.l - 60, top: O + v.t - 60 } };
  const alone = Object.keys(st.people).length === 1, a = lay.T[lay.focus], mid = [(lay.box.l + lay.box.r) / 2, (lay.box.t + lay.box.b) / 2];
  return (
    <View style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={moves} touchAction="none" userSelect="none">
        <View ref={el} style={[StyleSheet.absoluteFill, { overflow: CLIP, backgroundColor: C.bg }, web && { cursor: 'grab' }]} {...track}>
          <Pressable accessible={false} tabIndex={-1} aria-hidden onPress={blank} style={[StyleSheet.absoluteFill, web && { cursor: 'grab', outlineStyle: 'none' }]} />
          <Animated.View ref={world} pointerEvents="box-none" style={[{ position: 'absolute', left: -O, top: -O, width: O * 3, height: O * 3, transformOrigin: `${O}px ${O}px` }, wst]}>
            <Svg pointerEvents="none" {...svg}>{lines.map(u => <Line key={u.id} id={u.id} p={u.p} gold={lay.gold.has(u.id)} ring={u.id === st.me} g={g} t={t} m={m} dim={!!dimmed} />)}{(lay.links || []).map(k => <Line key={'~' + k.x} id={k.u} p={k.p} n={k.i} off={k.off} dash ring={k.x === st.me} g={g} t={t} m={m} dim={!!dimmed} />)}</Svg>
            {alone && onAdd && <><Ghost d={1000} x={a.x} y={a.y - Math.min(190, a.y - lay.box.t - 40)} s={56} t="Orang tua" onPress={q => onAdd('Orang tua', q)} /><Ghost d={1120} x={a.x + 126} y={a.y} s={56} t="Pasangan" onPress={q => onAdd('Pasangan', q)} /><Ghost d={1240} x={a.x} y={a.y + Math.min(190, lay.box.b - a.y - 60)} s={56} t="Anak" onPress={q => onAdd('Anak', q)} /></>}
            {gone.map(x => <Unit key={'x' + x.u.id} u={x.u} o={x.o} kmax={1} st={x.st} g={g} t={t} z={z} tone={x.tone} onTap={() => {}} />)}
            {list.map(u => <Unit key={u.id} u={u} o={lay.T[u.id]} kmax={lay.kmax} st={st} g={g} t={t} z={z} tone={tone(u)} hide={coming && (u.id === coming || u.sp.includes(coming)) ? coming : null} dim={!!dimmed && dimmed(u)} pulse={u.id === pulse || u.sp.includes(pulse) ? pulse : null} knob={lay.pan && u.kids.length && U.order.length > 4 ? { on: fold.has(u.id), n: lay.count[u.id], gold: lay.gold.has(u.id), low: !lay.side } : null} onTap={tap} onFold={foldIt} />)}
          </Animated.View>
        </View>
      </GestureDetector>
      {tools && <Hide off={!!tools.off} x={tools.left ? -70 : 70} style={{ position: 'absolute', bottom: tools.bottom, ...(tools.left ? { left: tools.left } : { right: tools.right }) }}><Rise d={birth ? 1300 : 300} y={0} x={tools.left ? -60 : 60}><View style={{ flexDirection: tools.flat ? 'row' : 'column', borderRadius: 22, backgroundColor: C.surf, boxShadow: `0 0 0 1px ${C.line}, 0 10px 30px rgba(20,30,70,0.10)` }}>
        {onTurn && <IconBtn n="turn" label="Putar layar" onPress={onTurn} />}
        {(k => (tools.flat ? (lay.pan || look.off) && k : <Expand open={!!(lay.pan || look.off)} ms={420} bleed={0}>{k}</Expand>))(<><IconBtn n="plus" label="Perbesar" onPress={() => zoomTo(z.value * 1.35, mid[0], mid[1])} /><IconBtn n="minus" label="Perkecil" onPress={() => zoomTo(z.value / 1.35, mid[0], mid[1])} /></>)}
        <Flip k={look.far || fitZoom(lay) > 0.99}><IconBtn n={look.far || fitZoom(lay) > 0.99 ? 'me' : 'fitall'} label={look.far || fitZoom(lay) > 0.99 ? 'Kembali ke kamu' : 'Lihat semua'} onPress={() => (look.far || fitZoom(lay) > 0.99 ? toMe() : fitAll())} /></Flip>
      </View></Rise></Hide>}
    </View>
  );
}
