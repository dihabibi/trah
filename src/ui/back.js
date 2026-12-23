// Tombol kembali: di web memakai riwayat browser, di HP memakai tombol kembali Android.
import { BackHandler, Platform } from 'react-native';
const web = Platform.OS === 'web', layers = [];
const pop = () => { const l = layers.pop(); if (l) l(); };
if (web && typeof window !== 'undefined') {
  if (window.history.state && window.history.state.d) window.history.replaceState({ d: 0 }, '');
  window.addEventListener('popstate', e => { const d = (e.state && e.state.d) || 0; while (layers.length > d) pop(); });
} else if (!web) BackHandler.addEventListener('hardwareBackPress', () => { if (!layers.length) return false; pop(); return true; });
export const openLayer = close => { layers.push(close); if (web) window.history.pushState({ d: layers.length }, ''); };
export const closeLayers = (n = 1) => { n = Math.min(n, layers.length); if (!n) return; if (web) window.history.go(-n); else while (n--) pop(); };
export const layerCount = () => layers.length;
