// Posisi tiap unit di pohon. x,y = pusat foto pertama; s = ukuran foto; f/r = ukuran huruf nama/keterangan; th = tinggi teks.
import { textWidth } from '../data/metrics';
import { elder, rel, nick, unitOf } from '../data/kin';
import { cfg } from '../ui/cfg';
import { layoutAll } from './gabung';

export const pairW = (n, s) => s * (1 + 0.84 * n);
export const names = (st, u, short) => {
  const a = nick(st.people[u.id]); if (short || !u.sp.length) return a;
  const l = [a, ...u.sp.map(i => nick(st.people[i]))]; return l.slice(0, -1).join(', ') + ' & ' + l[l.length - 1];
};
const years = p => (p.b?.y ? (p.dead ? `${p.b.y} – ${p.d?.y || '?'}` : String(p.b.y)) : p.dead && p.d?.y ? `wafat ${p.d.y}` : '');
// Keterangan di bawah nama: sebutan, tahun, atau dua-duanya (pengaturan st.set.ket)
export const labels = (st, u, short) => {
  const ket = st.set.ket || 'sebutan', a = rel(st, u.id), b = !short && u.sp.length ? rel(st, u.sp[0]) : '', s = !b || b === a ? a : a + ' dan ' + b.toLowerCase();
  const y = (short ? [u.id] : [u.id, ...u.sp.slice(0, 1)]).map(i => years(st.people[i])).filter(Boolean).join(' & ');
  return ket === 'tahun' ? [y || s] : ket === 'dua' && y ? [s, y] : [s];
};

export function layout(st, U, { box, wide, fold }) {
  if (U.all) return layoutAll(st, U, { box, fold });
  let kmax = 1.12; // batas pembesaran nama saat dizoom jauh, supaya tidak menabrak kolom sebelah
  const T = {}, W = box.r - box.l, BH = box.b - box.t, cx = (box.l + box.r) / 2, focus = unitOf(U, st.me) || U.order[0], ts = cfg.ts, two = st.set.ket === 'dua' ? 2 : 1;
  const kidsOf = id => (wide && fold && fold.has(id) ? [] : U.map[id].kids), textH = (f, r, n = two) => f * 1.2 + r * 1.35 * n;
  const chain = []; for (let u = U.map[focus]; u; u = U.map[u.p]) chain.unshift(u.id);
  const gold = new Set([...chain, ...U.map[focus].kids]);
  const put = (id, x, y, s, f, r, al, op, c) => {
    const u = U.map[id], n = names(st, u, c), l = labels(st, u, c), w = Math.max(textWidth(n, f), ...l.map(q => textWidth(q, r, 't'))) + 6, nw = textWidth(n, f), p = pairW(u.sp.length, s);
    T[id] = { id, x, y, s, f, r, al, op, c, n, l, w, nw, p, th: textH(f, r, l.length), tx: -s / 2 + al * (p - w) / 2, ty: s / 2 + 8 };
  };
  if (!wide) { // tegak: garis langsung di tengah, saudara mengecil di samping
    const rows = chain.map(id => ({ id, sib: U.map[id].p ? U.map[U.map[id].p].kids.filter(k => k !== id) : [] }));
    let k = U.map[focus].kids; while (k.length) { rows.push({ k }); k = k.flatMap(i => U.map[i].kids); }
    const extra = 18 * (two - 1) + 40 * (ts - 1), n = rows.length, K = Math.max(0.72, Math.min(1.12, BH / (n * (156 + extra) - 38))), s = 68 * K, f = Math.max(18, 21 * K) * ts, r = 13.5 * ts, h = s + 8 + textH(f, r);
    const step = n > 1 ? Math.max(h + 28, Math.min(178 + extra, (BH - h) / (n - 1))) : 0, y0 = box.t + Math.max(0, (BH - h - step * (n - 1)) / 2) + s / 2;
    // Kakak di kiri, adik di kanan. Yang belum diketahui mengisi sisi yang lebih kosong.
    const m = 46 * Math.max(0.86, K); let lo = cx, hi = cx;
    for (const R of rows) if (R.id) {
      R.l = R.sib.filter(v => elder(st, v, R.id) === true); R.r = R.sib.filter(v => elder(st, v, R.id) === false); const rest = R.sib.filter(v => elder(st, v, R.id) == null), a = Math.max(0, Math.min(rest.length, (R.sib.length >> 1) - R.l.length));
      R.l = [...rest.slice(0, a), ...R.l]; R.r = [...R.r, ...rest.slice(a)];
      const wide1 = Math.max(56, ...R.sib.map(v => Math.max(pairW(U.map[v].sp.length, m), textWidth(names(st, U.map[v], true), 16 * ts), ...labels(st, U.map[v], true).map(q => textWidth(q, r, 't'))))), mid = Math.max(pairW(U.map[R.id].sp.length, s), textWidth(names(st, U.map[R.id]), f), ...labels(st, U.map[R.id]).map(q => textWidth(q, r, 't'))) / 2;
      R.gap = Math.max(R.sib.length > 2 ? 0 : Math.min(141, W / 2 - 34), mid + wide1 / 2 + 18); R.step = wide1 + 20;
      if (R.l.length) lo = Math.min(lo, cx - R.gap - (R.l.length - 1) * R.step - wide1 / 2); if (R.r.length) hi = Math.max(hi, cx + R.gap + (R.r.length - 1) * R.step + wide1 / 2);
      lo = Math.min(lo, cx - mid); hi = Math.max(hi, cx + mid);
    } else { const c = R.k.length, w2 = ((c - 1) / 2) * Math.min(124, Math.max(98, W / c)) * ts + 40; lo = Math.min(lo, cx - w2); hi = Math.max(hi, cx + w2); }
    const dx = hi > box.r ? -Math.min(hi - box.r, Math.max(0, lo - box.l)) : lo < box.l ? Math.min(box.l - lo, Math.max(0, box.r - hi)) : 0, X0 = cx + dx; // semuanya di satu sisi: garis tengahnya digeser supaya muat
    rows.forEach((R, i) => {
      const y = y0 + i * step, at = (id, X, size, ff, c) => put(id, X - pairW(U.map[id].sp.length, size) / 2 + size / 2, y + (s - size) * 0.18, size, ff, r, 1, 1, c);
      if (R.id) {
        at(R.id, X0, s, f, false);
        R.l.forEach((v, j) => at(v, X0 - R.gap - (R.l.length - 1 - j) * R.step, m, 16 * ts, true)); R.r.forEach((v, j) => at(v, X0 + R.gap + j * R.step, m, 16 * ts, true));
      } else { const c = R.k.length, m = c > 1 ? s * 0.84 : s, g = Math.min(124, Math.max(98, W / c)) * ts; R.k.forEach((v, j) => at(v, X0 + (j - (c - 1) / 2) * g, m, c > 1 ? 17.5 * ts : f, c > 1)); }
    });
  } else { // menyamping: tiap generasi satu kolom
    let row = 0; const R = {}, G = [];
    const walk = id => { const u = U.map[id], k = kidsOf(id); (G[u.g] = G[u.g] || []).push(id); k.forEach(walk); R[id] = k.length ? (R[k[0]] + R[k[k.length - 1]]) / 2 : row++; };
    walk(U.order[0]);
    const s = Math.max(40, Math.min(72, BH / row * 0.42)), f = Math.max(16.5, Math.min(21, s * 0.31)) * ts, r = (s > 50 ? 14 : 13) * ts, h = s + 8 + textH(f, r);
    const step = Math.max(h + 8, Math.min(185, BH / row)), y0 = box.t + Math.max(0, (BH - step * row) / 2) + (step - h) / 2 + s / 2;
    const w = G.map(g => Math.max(...g.map(id => { const u = U.map[id]; return Math.max(pairW(u.sp.length, s), textWidth(names(st, u), f), ...labels(st, u).map(q => textWidth(q, r, 't'))); })));
    const sum = w.reduce((a, b) => a + b, 0), gap = Math.max(58, Math.min(118, (W - sum) / Math.max(1, G.length - 1)));
    kmax = Math.min(1.6, ...w.slice(0, -1).map((v, i) => (v + gap - 12) / Math.max(1, ...G[i].map(id => textWidth(names(st, U.map[id]), f)))));
    let x = box.l + Math.max(0, (W - sum - gap * (G.length - 1)) / 2);
    G.forEach((g, i) => { g.forEach(id => put(id, x + s / 2, y0 + R[id] * step, s, f, r, 0, 1, false)); x += w[i] + gap; });
  }
  // Yang tidak tampil (sepupu di tampilan tegak, cabang yang dilipat) menunggu di balik orang tuanya
  for (const id of U.order) if (!T[id]) { let p = U.map[id].p; while (!T[p] || !T[p].op) p = U.map[p].p; const q = T[p]; put(id, q.x, q.y, q.s * 0.5, 12, 10, q.al, 0, true); }
  const v = Object.values(T).filter(t => t.op), left = t => t.x - t.s / 2 + Math.min(0, t.tx + t.s / 2);
  const ext = { l: Math.min(...v.map(left)), t: Math.min(...v.map(t => t.y - t.s / 2)), r: Math.max(...v.map(t => left(t) + Math.max(t.p, t.w))), b: Math.max(...v.map(t => t.y + t.s / 2 + 8 + t.th)) };
  const F = T[focus], count = {}; // jumlah orang di bawah tiap unit, untuk tanda lipat
  for (let i = U.order.length - 1; i >= 0; i--) { const u = U.map[U.order[i]]; count[u.id] = u.kids.reduce((a, k) => a + count[k] + 1 + U.map[k].sp.length, 0); }
  return { T, ext, gold, focus, box, side: wide ? 1 : 0, count, kmax, pan: wide ? 1 : 0, c: [wide ? F.x : cx, F.y] };
}

/* ---------- Geser dan zoom: layar = z * posisi + p ---------- */
function axis(v, a, b, l, h, c, m) { // isi [a,b] di kotak [l,h]; c = geseran yang menaruh "kamu" di tengah
  'worklet';
  const p = l - a, q = h - b, fits = b - a <= h - l;
  return Math.max(Math.min(p, q, fits ? p : c) - m, Math.min(Math.max(p, q, fits ? p : c) + m, v));
}
export function clampPan(x, y, z, L, m) {
  'worklet';
  const e = L.ext, b = L.box;
  return [axis(x, z * e.l, z * e.r, b.l, b.r, (b.l + b.r) / 2 - z * L.c[0], m), axis(y, z * e.t, z * e.b, b.t, b.b, (b.t + b.b) / 2 - z * L.c[1], m)];
}
export const fitZoom = L => Math.min(1, (L.box.r - L.box.l) / (L.ext.r - L.ext.l), (L.box.b - L.box.t) / (L.ext.b - L.ext.t));
