// Gerakan untuk web, dijalankan browser (Web Animations) supaya tetap mulus saat halaman sedang dibuat.
import { createContext, forwardRef, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { cfg, toLocal, wait } from './cfg';

export const LeaveCtx = createContext(false); // true = bagian ini sedang keluar
// Pegas: posisi tiap saat dari kekakuan (s) dan redaman (d), ditulis sebagai easing linear().
const canLinear = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('animation-timing-function', 'linear(0, 1)');
const spring = (s, d, back) => {
  if (!canLinear) return [back, 620];
  const w = Math.sqrt(s), z = d / (2 * w), a = z * w, T = 5.2 / a, f = t => { if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t); const q = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-a * t) * (Math.cos(q * t) + (a / q) * Math.sin(q * t)); };
  return ['linear(' + Array.from({ length: 33 }, (_, i) => (i === 32 ? 1 : f(T * i / 32).toFixed(4))).join(',') + ')', Math.round(T * 1000)];
};
const S = { soft: spring(150, 17, 'cubic-bezier(.22,1.2,.36,1)'), pop: spring(320, 15, 'cubic-bezier(.3,1.7,.5,1)'), firm: spring(170, 26, 'cubic-bezier(.22,1,.36,1)') };
const E = { out: 'cubic-bezier(.22,1,.36,1)', io: 'cubic-bezier(.65,0,.2,1)', in: 'cubic-bezier(.4,0,.9,.5)' };
export const play = (el, frames, ms, { d = 0, e = 'out', keep } = {}) => {
  if (!el || !el.animate) return null;
  // Gerakan pegas memakai lamanya sendiri; ms hanya untuk easing biasa
  const p = S[e], a = el.animate(frames, { duration: Math.max(1, (p ? p[1] : ms) * cfg.k), delay: d * cfg.k, easing: p ? p[0] : E[e], fill: 'both' });
  if (!keep) a.finished.then(() => a.cancel(), () => {});
  return a;
};
const shift = (x, y) => `translate(${x}px, ${y}px)`;

// Masuk naik satu per satu, keluar naik memudar.
export function Rise({ d = 0, y = 24, x = 0, ms = 650, style, children, ...p }) {
  const r = useRef(null), out = useRef(null), first = useRef(true), leaving = useContext(LeaveCtx);
  useLayoutEffect(() => {
    const el = r.current, was = first.current; first.current = false;
    if (leaving) {
      const end = { opacity: 0, transform: shift(x ? x * 0.4 : 0, x ? 0 : y < 0 ? y * 0.5 : -14) };
      out.current = play(el, was ? [{ opacity: 1, transform: 'none' }, end] : [end], 200, { d: (Math.min(d, 800) / 800) * 90, e: 'in', keep: true });
    } else { if (out.current) { out.current.cancel(); out.current = null; } play(el, [{ opacity: 0, transform: shift(x, y) }, { opacity: 1, transform: 'none' }], ms, { d, e: 'soft' }); }
  }, [leaving]);
  return <View {...p} ref={r} style={style}>{children}</View>;
}

// Lembar yang meluncur dari bawah (y) atau samping (x).
export function Slide({ axis = 'y', d = 0, ms = 820, style, children, ...p }) {
  const r = useRef(null), leaving = useContext(LeaveCtx), far = axis === 'x' ? 'translateX(102%)' : 'translateY(102%)';
  useLayoutEffect(() => { if (leaving) play(r.current, [{ transform: far }], 400, { d: 70, e: 'io', keep: true }); else play(r.current, [{ transform: far }, { transform: 'none' }], ms, { d, e: 'firm' }); }, [leaving]);
  return <View {...p} ref={r} style={style}>{children}</View>;
}
// Ikon tutup dan kembali: baru muncul setelah halamannya selesai terbuka. x memutar, back meluncur.
export function Ready({ d = 600, n, style, children, ...p }) {
  const r = useRef(null), leaving = useContext(LeaveCtx), hid = n === 'x' ? 'rotate(-135deg) scale(.3)' : 'translateX(16px) scale(.6)';
  useLayoutEffect(() => { if (leaving) play(r.current, [{ opacity: 0, transform: n === 'x' ? 'rotate(90deg) scale(.4)' : 'translateX(-10px)' }], 200, { e: 'in', keep: true }); else play(r.current, [{ opacity: 0, transform: hid }, { opacity: 1, offset: 0.35 }, { opacity: 1, transform: 'none' }], 620, { d, e: 'soft' }); }, [leaving]);
  return <View {...p} ref={r} style={style}>{children}</View>;
}
export function Pop({ d = 0, ms = 1000, style, children, ...p }) {
  const r = useRef(null), leaving = useContext(LeaveCtx);
  useLayoutEffect(() => { if (leaving) play(r.current, [{ opacity: 0, transform: 'scale(.8)' }], 260, { e: 'in', keep: true }); else play(r.current, [{ opacity: 0, transform: 'scale(.4) rotate(-8deg)' }, { opacity: 1, transform: 'none' }], ms, { d }); }, [leaving]);
  return <View {...p} ref={r} style={style}>{children}</View>;
}

// Halaman yang terbuka sebagai lingkaran dari titik yang diketuk, isinya ikut terpotong lingkaran itu.
// from: warna tombol atau foto yang diketuk, supaya lingkarannya terasa tumbuh dari sana.
// pointerEvents="none" di web tidak menahan anak yang box-none, jadi bagian yang sedang pergi dimatikan seluruhnya.
const useOff = (r, off) => useLayoutEffect(() => { if (r.current) r.current.inert = !!off; }, [off]);
export function Reveal({ origin, off = { x: 0, y: 0 }, size, color, from, closing, slide, children, z }) {
  const r = useRef(null), o = origin || { x: off.x + size.w / 2, y: off.y + size.h, r: 0 }, x = o.x - off.x, y = o.y - off.y;
  useOff(r, closing);
  const R = Math.hypot(Math.max(x, size.w - x), Math.max(y, size.h - y)) + 6, c = v => `circle(${v}px at ${x}px ${y}px)`;
  useLayoutEffect(() => { play(r.current, [{ clipPath: c(o.r) }, { clipPath: c(R) }], 640, { e: 'io' }); if (from) play(r.current, [{ backgroundColor: from }, { backgroundColor: color }], 380, { d: 50, e: 'io' }); }, []);
  useLayoutEffect(() => {
    if (!closing) return;
    if (slide) play(r.current, [{ transform: 'none' }, { transform: 'translateX(102%)' }], 480, { d: 80, e: 'io', keep: true });
    else { play(r.current, [{ clipPath: c(R), opacity: 1 }, { clipPath: c(o.r), opacity: 1, offset: from ? 0.94 : 0.8 }, { clipPath: c(o.r), opacity: 0 }], 560, { d: 70, e: 'io', keep: true }); if (from) play(r.current, [{ backgroundColor: color }, { backgroundColor: from }], 260, { d: 270, e: 'io', keep: true }); }
  }, [closing]);
  return <LeaveCtx.Provider value={!!closing}><View ref={r} pointerEvents={closing ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, { overflow: 'clip', backgroundColor: color, zIndex: z }]}>{children}</View></LeaveCtx.Provider>;
}

// Halaman tab. side: posisinya terhadap tab yang aktif (-1 kiri, 1 kanan).
export function Page({ on, side, vertical, children }) {
  const r = useRef(null), first = useRef(true), from = useRef(side || 1), out = useRef(null), [show, setShow] = useState(on);
  if (!on) from.current = side; useOff(r, !on);
  const go = v => (vertical ? shift(0, v) : shift(v, 0));
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    if (on) { setShow(true); if (out.current) out.current.cancel(); play(r.current, [{ opacity: 0, transform: go(from.current * 60) }, { opacity: 1, transform: 'none' }], 560, { d: 190, e: 'soft' }); return; }
    out.current = play(r.current, [{ opacity: 0, transform: go(side * 40) }], 170, { d: 40, e: 'in', keep: true });
    const t = wait(230, () => setShow(false)); return () => clearTimeout(t);
  }, [on]);
  return <LeaveCtx.Provider value={!on}><View ref={r} pointerEvents={on ? 'auto' : 'none'} aria-hidden={!on} style={[StyleSheet.absoluteFill, !show && !on && { display: 'none' }]}>{children}</View></LeaveCtx.Provider>;
}

// Elemen yang menyambung antar layar: terbang dari tempat asalnya (origin) ke tempatnya sendiri, dan kembali saat ditutup.
// k: ukuran awal dibanding ukuran akhir, o: opasitas akhir.
export function Fly({ origin, off = { x: 0, y: 0 }, k, o = 1, style, children, ...p }) {
  const r = useRef(null), leaving = useContext(LeaveCtx), path = useRef(null);
  useLayoutEffect(() => {
    const el = r.current; if (!el) return;
    if (!origin) return void play(el, leaving ? [{ opacity: 0, transform: 'scale(.8)' }] : [{ opacity: 0, transform: 'scale(.4)' }, { opacity: o, transform: 'none' }], 300, { e: leaving ? 'in' : 'pop', keep: leaving });
    if (!path.current) { const b = el.getBoundingClientRect(), c = toLocal(b.left + b.width / 2, b.top + b.height / 2); path.current = `translate(${origin.x - c[0]}px, ${origin.y - c[1]}px) scale(${k})`; }
    const a = { transform: path.current, opacity: 1 }, z = { transform: 'none', opacity: o };
    // seirama dengan lingkaran di Reveal supaya tidak pernah keluar darinya
    if (leaving) play(el, [z, { ...a, offset: 0.8 }, a], 560, { d: 70, e: 'io', keep: true }); else play(el, [a, z], 640, { e: 'io' });
  }, [leaving]);
  return <View {...p} ref={r} style={[style, { opacity: o }]}>{children}</View>;
}
// Bulatan yang terbang melengkung dari satu tempat ke tempat lain: naiknya duluan, ke sampingnya menyusul. size: ukuran saat mendarat.
export function Flight({ from, to, size, ms, gone, children }) {
  const a = useRef(null), b = useRef(null), c = useRef(null), h = size / 2, X = v => `translateX(${v - h}px)`, Y = v => `translateY(${v - h}px)`, s0 = from.s / size;
  useLayoutEffect(() => {
    if (!to) return; const o = { e: 'io', keep: true };
    play(a.current, [{ transform: X(from.x) }, { transform: X(to.x) }], ms, o); play(b.current, [{ transform: Y(from.y) }, { transform: Y(to.y) }], ms, { e: 'out', keep: true });
    play(c.current, [{ transform: `scale(${s0})` }, { transform: `scale(${Math.max(s0, 1) * 1.18})`, offset: 0.4 }, { transform: 'scale(1)' }], ms, o);
  }, [!!to]);
  useLayoutEffect(() => { if (gone) play(c.current, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.5)' }], 320, { keep: true }); }, [gone]);
  return <View ref={a} style={{ position: 'absolute', left: 0, top: 0, transform: [{ translateX: from.x - h }] }}><View ref={b} style={{ transform: [{ translateY: from.y - h }] }}><View ref={c} style={{ width: size, height: size, borderRadius: h, transform: [{ scale: s0 }], boxShadow: '0 10px 26px rgba(20,30,70,0.28)' }}>{children}</View></View></View>;
}
// Layar di belakang mundur sedikit saat ada halaman terbuka di atasnya.
export function Depth({ on, style, children, ...p }) {
  return <View {...p} style={[style, { transform: on ? 'scale(0.94)' : 'none', opacity: on ? 0.55 : 1, transitionProperty: 'transform, opacity', transitionDuration: `${(on ? 520 : 640) * cfg.k}ms`, transitionTimingFunction: on ? E.io : E.out }]}>{children}</View>;
}
export const Turn = ({ deg, children, style }) => <View style={[style, { transform: [{ rotate: deg + 'deg' }], transitionProperty: 'transform', transitionDuration: `${S.pop[1] * cfg.k}ms`, transitionTimingFunction: S.pop[0] }]}>{children}</View>;
// Membalik saat isinya berganti.
export function Flip({ k, children, style }) {
  const r = useRef(null), first = useRef(true);
  useLayoutEffect(() => { if (first.current) { first.current = false; return; } play(r.current, [{ transform: 'perspective(400px) rotateY(-90deg)' }, { transform: 'perspective(400px) rotateY(0deg)' }], 420, { e: 'soft' }); }, [k]);
  return <View ref={r} style={style}>{children}</View>;
}
// Membesar dari titik asalnya.
export function Grow({ at = 'center', d = 0, from = 0.6, style, children, ...p }) {
  const r = useRef(null), leaving = useContext(LeaveCtx);
  useLayoutEffect(() => { if (leaving) play(r.current, [{ opacity: 0, transform: `scale(${0.5 + from / 2})` }], 170, { e: 'in', keep: true }); else play(r.current, [{ opacity: 0, transform: `scale(${from})` }, { opacity: 1, transform: 'none' }], 500, { d, e: 'pop' }); }, [leaving]);
  return <View {...p} ref={r} style={[style, { transformOrigin: at }]}>{children}</View>;
}
// Gerakan kecil yang memanggil perhatian: denyut beberapa kali, atau goyang tiap beberapa detik.
export function Beat({ n = 3, style, children }) { const r = useRef(null); useEffect(() => { if (!cfg.k || !r.current || !r.current.animate) return; const a = r.current.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.55)', offset: 0.25 }, { transform: 'scale(1)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 1500, iterations: n, delay: 900, easing: 'ease-out' }); return () => a.cancel(); }, []); return <View ref={r} style={style}>{children}</View>; }
export function Wiggle({ d = 0, style, children }) { const r = useRef(null); useEffect(() => { if (!cfg.k || !r.current || !r.current.animate) return; const f = [0, -7, 6, -4, 3, 0].map((x, i) => ({ transform: `rotate(${x}deg)`, offset: 0.86 + i * 0.028 })); const a = r.current.animate([{ transform: 'none' }, ...f], { duration: 5200, iterations: Infinity, delay: d }); return () => a.cancel(); }, []); return <View ref={r} style={style}>{children}</View>; }

// Bilah menu yang menyingkir.
export function Hide({ off, x = 0, y = 0, style, children, ...p }) {
  const r = useRef(null); useOff(r, off);
  return <View ref={r} {...p} pointerEvents={off ? 'none' : 'box-none'} aria-hidden={off} style={[style, { opacity: off ? 0 : 1, transform: [{ translateX: off ? x : 0 }, { translateY: off ? y : 0 }], transitionProperty: 'transform, opacity', transitionDuration: `${520 * cfg.k}ms, ${300 * cfg.k}ms`, transitionTimingFunction: E.out }]}>{children}</View>;
}

export const Press = forwardRef(function Press({ style, outer, scale = 0.95, children, onPressIn, onPressOut, ...p }, ref) {
  const r = useRef(null), set = (v, ms) => { const s = r.current && r.current.style, up = v === 1 && ms; if (s) { s.transition = `transform ${(up ? S.pop[1] : ms) * cfg.k}ms ${up ? S.pop[0] : E.out}`; s.transform = v === 1 ? '' : `scale(${v})`; } };
  useEffect(() => () => set(1, 0), []);
  return (
    <Pressable ref={ref} accessibilityRole="button" {...p} style={outer} onPressIn={e => { set(scale, 120); onPressIn && onPressIn(e); }} onPressOut={e => { set(1, 420); onPressOut && onPressOut(e); }}>
      <View ref={r} style={style}>{children}</View>
    </Pressable>
  );
});
