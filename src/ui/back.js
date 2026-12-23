// Tombol kembali: di web memakai riwayat browser, di HP memakai tombol kembali Android.
import { BackHandler, Platform } from 'react-native';
const web = Platform.OS === 'web', layers = [];
let busy = 0, queue = 0, timer = 0;
const pop = quick => { const l = layers.pop(); if (l) l(quick); };
const push = () => window.history.pushState({ d: layers.length }, '');
const idle = () => { clearTimeout(timer); busy = 0; if (queue) { queue = 0; push(); } };
if (web && typeof window !== 'undefined') {
  if (window.history.state && window.history.state.d) window.history.replaceState({ d: 0 }, '');
  window.addEventListener('popstate', e => {
    if (busy) return idle(); // akibat closeLayers sendiri, lapisannya sudah ditutup
    const d = (e.state && e.state.d) || 0; while (layers.length > d) pop(!!e.hasUAVisualTransition);
  });
} else if (!web) BackHandler.addEventListener('hardwareBackPress', () => { if (!layers.length) return false; pop(); return true; });
export const openLayer = close => { layers.push(close); if (!web) return; if (busy) queue++; else push(); };
// Ditutup dulu supaya langsung terasa, riwayat browser menyusul.
export const closeLayers = (n = 1) => {
  n = Math.min(n, layers.length); if (!n) return; for (let i = 0; i < n; i++) pop();
  if (web) { busy = 1; timer = setTimeout(idle, 900); window.history.go(-n); }
};
export const layerCount = () => layers.length;
