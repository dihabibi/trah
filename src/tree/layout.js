// Posisi tiap unit di pohon. x,y = pusat foto pertama; s = ukuran foto; f/r = ukuran huruf nama/sebutan.
import { textWidth } from '../data/metrics';
import { rel, shortName, unitOf, cmpBirth } from '../data/kin';

export const pairW = (n, s) => s * (1 + 0.84 * n);
export const textH = (f, r) => f * 1.2 + r * 1.35;
export const names = (st, u, short) => {
  const a = shortName(st.people[u.id].n); if (short || !u.sp.length) return a;
  const l = [a, ...u.sp.map(i => shortName(st.people[i].n))]; return l.slice(0, -1).join(', ') + ' & ' + l[l.length - 1];
};
export const labels = (st, u, short) => { const a = rel(st, u.id); return short || !u.sp.length ? a : a + ' dan ' + rel(st, u.sp[0]).toLowerCase(); };

export function layout(st, U, { box, wide }) {
  const T = {}, W = box.r - box.l, BH = box.b - box.t, cx = (box.l + box.r) / 2, focus = unitOf(U, st.me) || U.order[0];
  const chain = []; for (let u = U.map[focus]; u; u = U.map[u.p]) chain.unshift(u.id);
  const gold = new Set([...chain, ...U.map[focus].kids]);
  const put = (id, x, y, s, f, r, al, op, c) => {
    const u = U.map[id], n = names(st, u, c), l = labels(st, u, c), w = Math.max(textWidth(n, f), textWidth(l, r, 't')) + 6, nw = textWidth(n, f), p = pairW(u.sp.length, s);
    T[id] = { id, x, y, s, f, r, al, op, c, n, l, w, nw, p, tx: -s / 2 + al * (p - w) / 2, ty: s / 2 + 8 };
  };
  if (!wide) { // tegak: garis langsung di tengah, saudara mengecil di samping
    const rows = chain.map(id => ({ id, sib: U.map[id].p ? U.map[U.map[id].p].kids.filter(k => k !== id).map(k => st.people[k]).sort(cmpBirth).map(p => p.id) : [] }));
    let k = U.map[focus].kids; while (k.length) { rows.push({ k }); k = k.flatMap(i => U.map[i].kids); }
    const n = rows.length, K = Math.max(0.72, Math.min(1.12, BH / (n * 156 - 38))), s = 68 * K, f = Math.max(18, 21 * K), r = 13.5, h = s + 8 + textH(f, r);
    const step = n > 1 ? Math.max(h + 28, Math.min(178, (BH - h) / (n - 1))) : 0, y0 = box.t + Math.max(0, (BH - h - step * (n - 1)) / 2) + s / 2;
    rows.forEach((R, i) => {
      const y = y0 + i * step, at = (id, X, size, ff, c) => put(id, X - pairW(U.map[id].sp.length, size) / 2 + size / 2, y + (s - size) * 0.18, size, ff, 13.5, 1, 1, c);
      if (R.id) {
        at(R.id, cx, s, f, false); const m = 46 * Math.max(0.86, K), half = R.sib.length >> 1;
        const mid = Math.max(pairW(U.map[R.id].sp.length, s), T[R.id].w) / 2, gap = Math.max(Math.min(141, W / 2 - 34), mid + 46);
        R.sib.forEach((v, j) => { const left = j < half, q = left ? half - 1 - j : j - half; at(v, cx + (left ? -1 : 1) * (gap + q * 96), m, 16, true); });
      } else { const c = R.k.length, m = c > 1 ? s * 0.84 : s, g = Math.min(124, Math.max(98, W / c)); R.k.forEach((v, j) => at(v, cx + (j - (c - 1) / 2) * g, m, c > 1 ? 17.5 : f, c > 1)); }
    });
    for (const id of U.order) if (!T[id]) { let p = U.map[id].p; while (!T[p] || !T[p].op) p = U.map[p].p; const q = T[p]; put(id, q.x, q.y, q.s * 0.5, 12, 10, 1, 0, true); }
  } else { // menyamping: tiap generasi satu kolom
    let row = 0; const R = {}, G = [];
    const walk = id => { const u = U.map[id]; (G[u.g] = G[u.g] || []).push(id); u.kids.forEach(walk); R[id] = u.kids.length ? (R[u.kids[0]] + R[u.kids[u.kids.length - 1]]) / 2 : row++; };
    walk(U.order[0]);
    const s = Math.max(38, Math.min(72, BH / row * 0.42)), f = Math.max(16.5, Math.min(21, s * 0.31)), r = s > 50 ? 14 : 13, h = s + 8 + textH(f, r);
    const step = Math.max(h + 8, Math.min(185, BH / row)), y0 = box.t + Math.max(0, (BH - step * row) / 2) + (step - h) / 2 + s / 2;
    const w = G.map(g => Math.max(...g.map(id => { const u = U.map[id]; return Math.max(pairW(u.sp.length, s), textWidth(names(st, u), f), textWidth(labels(st, u), r, 't')); })));
    const sum = w.reduce((a, b) => a + b, 0), gap = Math.max(54, Math.min(118, (W - sum) / Math.max(1, G.length - 1)));
    let x = box.l + Math.max(0, (W - sum - gap * (G.length - 1)) / 2);
    G.forEach((g, i) => { g.forEach(id => put(id, x + s / 2, y0 + R[id] * step, s, f, r, 0, 1, false)); x += w[i] + gap; });
  }
  const v = Object.values(T).filter(t => t.op), left = t => t.x - t.s / 2 + Math.min(0, t.tx + t.s / 2);
  const ext = { l: Math.min(...v.map(left)), t: Math.min(...v.map(t => t.y - t.s / 2)), r: Math.max(...v.map(t => left(t) + Math.max(t.p, t.w))), b: Math.max(...v.map(t => t.y + t.s / 2 + 8 + textH(t.f, t.r))) };
  return { T, ext, gold, focus, box, side: wide ? 1 : 0 };
}
function axisW(v, a, b, l, h, s) { 'worklet'; return b - a <= h - l ? 0 : Math.max(Math.min(0, h - b) - s, Math.min(Math.max(0, l - a) + s, v)); }
export function clampPan(x, y, e, b, s) { 'worklet'; return [axisW(x, e.l, e.r, b.l, b.r, s), axisW(y, e.t, e.b, b.t, b.b, s)]; }
