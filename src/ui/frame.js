// Ukuran dan arah layar aplikasi.
// Web: dihitung dari bidang halaman (bukan dari keyboard), lalu isinya bisa diputar sendiri:
//   auto  ikut putaran HP; kalau rotasi HP dikunci, ikut sensor kemiringan bila diizinkan
//   tegak tetap tegak walau HP miring
//   lebar tetap lebar walau HP tegak
// Aplikasi HP: memakai pengunci orientasi bawaan sistem.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { cfg } from './cfg';

const web = Platform.OS === 'web';
export const canSense = () => web && typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && navigator.maxTouchPoints > 0;
export const askSense = async () => { const D = window.DeviceOrientationEvent; if (!D || !D.requestPermission) return true; try { return (await D.requestPermission()) === 'granted'; } catch { return null; } };

function useTilt(on) { // 0 tegak, 90 atau -90 = putaran isi supaya terlihat tegak saat HP dimiringkan
  const [r, setR] = useState(0), last = useRef(0), t = useRef(0);
  useEffect(() => {
    if (!on || !canSense()) { setR(0); return; }
    const rad = Math.PI / 180, f = e => {
      if (e.beta == null) return; const gx = Math.cos(e.beta * rad) * Math.sin(e.gamma * rad), gy = Math.sin(e.beta * rad);
      const n = Math.abs(gx) > 0.5 && Math.abs(gx) > Math.abs(gy) * 1.7 ? (gx > 0 ? -90 : 90) : Math.abs(gy) > 0.42 && Math.abs(gy) > Math.abs(gx) * 1.7 ? 0 : last.current;
      if (n === last.current) { clearTimeout(t.current); t.current = 0; } else if (!t.current) t.current = setTimeout(() => { t.current = 0; last.current = n; setR(n); }, 220); // tunggu sebentar supaya tidak goyah
    };
    window.addEventListener('deviceorientation', f);
    // iPhone kadang minta izin ulang tiap dibuka, dan izinnya harus dari ketukan
    const once = () => { askSense(); }; askSense().then(ok => { if (ok === null) window.addEventListener('pointerup', once, { once: true }); });
    return () => { window.removeEventListener('deviceorientation', f); window.removeEventListener('pointerup', once); clearTimeout(t.current); t.current = 0; last.current = 0; };
  }, [on]);
  return r;
}
function useTyping() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!web) return; let t; const is = e => e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'file', a = e => { if (is(e)) { clearTimeout(t); setOn(true); } }, b = e => { if (is(e)) t = setTimeout(() => setOn(false), 260); };
    document.addEventListener('focusin', a); document.addEventListener('focusout', b); return () => { document.removeEventListener('focusin', a); document.removeEventListener('focusout', b); clearTimeout(t); };
  }, []);
  return on;
}
export function useFrame(set, insets) {
  const win = useWindowDimensions(), [box, setBox] = useState(null), typing = useTyping(), mode = set.layar || 'auto', tilt = useTilt(web && !!set.sensor && mode !== 'tegak');
  const onLayout = useCallback(e => { const { width, height } = e.nativeEvent.layout; setBox(b => (b && b.w === width && b.h === height ? b : { w: width, h: height })); }, []);
  useEffect(() => {
    if (web) return; const S = require('expo-screen-orientation'), K = S.OrientationLock;
    S.lockAsync(mode === 'tegak' ? K.PORTRAIT_UP : mode === 'lebar' ? K.LANDSCAPE : K.ALL_BUT_UPSIDE_DOWN).catch(() => {});
  }, [mode]);
  if (!web) { cfg.rot = 0; return { w: win.width - insets.left - insets.right, h: win.height - insets.top - insets.bottom, rot: 0, phone: Math.min(win.width, win.height) < 600, mode, ready: true, style: { flex: 1 } }; }
  if (!box) return { ready: false, onLayout };
  const { w: vw, h: vh } = box, phone = navigator.maxTouchPoints > 0 && Math.min(vw, vh) < 600, wide = vw > vh; let rot = 0;
  if (phone && !typing) { // saat mengetik, isi mengikuti arah keyboard
    if (mode === 'tegak' && wide) { const a = (window.screen.orientation && window.screen.orientation.angle) ?? window.orientation ?? 90; rot = a === 90 ? -90 : 90; }
    if (mode === 'lebar' && !wide) rot = tilt || 90;
    if (mode === 'auto' && !wide) rot = tilt;
  }
  Object.assign(cfg, { rot, vw, vh });
  const w = rot ? vh : vw, h = rot ? vw : vh;
  return { ready: true, onLayout, w, h, rot, phone, mode, style: { position: 'absolute', width: w, height: h, left: (vw - w) / 2, top: (vh - h) / 2, transform: rot ? [{ rotate: rot + 'deg' }] : undefined } };
}
