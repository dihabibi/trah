// Semua trah dalam satu pohon. Satu trah jadi pangkal, keluarga dari pihak pasangan menyambung sebagai cabang.
import { textWidth } from '../data/metrics';
import { climb, kids, lineOf, parents, partners, trahName, unitOf } from '../data/kin';
import { cfg } from '../ui/cfg';
import { labels, names, pairW } from './layout';

// Tiap orang punya satu tempat. Hanya yang menikah dengan dua keluarga yang tampil lagi di samping pasangannya yang lain. links: garis dari orang tua ke seseorang yang sudah tampil sebagai pasangan di keluarga lain.
export function unitsAll(st, base) {
  const map = {}, order = [], at = {}, blocks = []; // at: orang -> unit tempat dia tampil
  const walk = (id, p, g, b) => {
    if (at[id]) return false;
    const u = (map[id] = { id, p, g, b, sp: [], kids: [] }); order.push(id); at[id] = id;
    for (const q of partners(st, id)) { if (!at[q]) at[q] = id; u.sp.push(q); }
    for (const k of kids(st, id)) if (walk(k.id, id, g + 1, b)) u.kids.push(k.id);
    return true;
  };
  const top = x => { // leluhur teratas yang belum tampil, lewat jalur bapak
    const seen = new Set(); let far = null;
    while (!seen.has(x)) { seen.add(x); const ps = parents(st, x); if (!ps.length) break; const n = ps.filter(p => !at[p]); if (!n.length) { far = at[ps[0]]; break; } x = n.find(p => st.people[p].pu && st.people[p].g === 'L') || n.find(p => st.people[p].pu) || n.find(p => st.people[p].g === 'L') || n[0]; }
    return [x, far];
  };
  const add = (x, g, from) => { // keluarga dari x, dengan x berada di generasi g
    const [r, far] = top(x), up = lineOf(st, x)[r], b = { root: r, from, x, far }; blocks.push(b); walk(r, far, far ? map[far].g + 1 : g - (up ? up.k : 0), blocks.length - 1);
    if (!far) map[r].tag = trahName(st, blocks.length === 1 ? base : climb(st, r));
  };
  add(base, 0, null);
  for (let i = 0; ; i++) {
    if (i < order.length) { const u = map[order[i]]; for (const q of u.sp) { const ps = parents(st, q); if (ps.length && ps.every(p => !at[p])) add(q, u.g, u.id); } continue; }
    // Sisa yang jarang: pasangan lain dari orang yang tampil sebagai pasangan, dan anak-anak mereka
    let hit = null; for (const p of Object.values(st.people)) if (!at[p.id]) { const c = partners(st, p.id).find(q => at[q]), k = kids(st, p.id).find(q => at[q.id]), o = parents(st, p.id).find(q => at[q]); if (c || k || o) { hit = [p.id, c ? map[at[c]].g : o ? map[at[o]].g + 1 : map[at[k.id]].g - 1, at[c || o || k.id]]; break; } }
    if (!hit) break; add(...hit);
  }
  // Siapa pun yang orang tuanya tampil di tempat lain disambung dengan garis
  const links = []; for (const x of Object.values(st.people)) { const u = at[x.id], ps = parents(st, x.id); if (!ps.length || (u === x.id && map[u].p)) continue; const p = ps.map(q => at[q]).find((q, _, l) => l.length < 2 || map[q].sp.concat(q).includes(ps[1])) || at[ps[0]]; links.push({ p, x: x.id, u, i: map[u].sp.indexOf(x.id) + 1 }); }
  return { map, order, links, blocks, all: true };
}

const GAP = 26, SELA = 46; // jarak antar orang, dan antar keluarga
export function layoutAll(st, U, { box, fold }) {
  const ts = cfg.ts, s = 58, f = 18 * ts, r = 13.5 * ts, two = st.set.ket === 'dua' ? 2 : 1, th = f * 1.2 + r * 1.35 * two, step = s + 8 + th + 86, T = {}, box1 = {}, focus = unitOf(U, st.me) || U.order[0];
  const seen = {}, shut = id => !!fold && fold.has(id); // yang dilipat menyembunyikan anak-anaknya, dan keluarga yang menyambung lewat mereka
  for (const id of U.order) { const u = U.map[id], b = U.blocks[u.b], first = b.root === id; seen[id] = first ? (!b.from || seen[b.from]) && !(b.far && shut(b.far)) : seen[u.p] && !shut(u.p); }
  const put = (id, x, y, k, op) => { const u = U.map[id], c = op === 0, F = c ? 12 : f, R = c ? 10 : r, n = names(st, u, c), l = labels(st, u, c), w = Math.max(textWidth(n, F), ...l.map(q => textWidth(q, R, 't'))) + 6, p = pairW(u.sp.length, k); return { id, x, y, s: k, f: F, r: R, al: 1, op, c, n, l, w, nw: textWidth(n, F), p, th: F * 1.2 + R * 1.35 * l.length, tx: -k / 2 + (p - w) / 2, ty: k / 2 + 8 }; };
  // Tata satu keluarga: x = tengah pasangan. L dan R = tepi kiri dan kanan tiap generasi.
  const X = {}, half = {};
  const sub = id => {
    const u = U.map[id], o = put(id, 0, 0, s, 1), h = (half[id] = Math.max(o.p, o.w, u.tag ? textWidth(u.tag, 14 * ts, 't') + 10 : 0) / 2), L = { [u.g]: -h }, R = { [u.g]: h }, xs = { [id]: 0 }, ks = u.kids.filter(k => seen[k]).map(k => [k, sub(k)]); if (!ks.length) return { L, R, xs };
    const AL = {}, AR = {}, at = [];
    for (const [, c] of ks) { let d = at.length ? -Infinity : 0; for (const g in c.L) if (g in AR) d = Math.max(d, AR[g] + GAP - c.L[g]); at.push(d); for (const g in c.L) { if (!(g in AL)) AL[g] = c.L[g] + d; AR[g] = Math.max(g in AR ? AR[g] : -Infinity, c.R[g] + d); } }
    const mid = (at[0] + at[at.length - 1]) / 2; ks.forEach(([, c], i) => { for (const k in c.xs) xs[k] = c.xs[k] + at[i] - mid; }); for (const g in AL) { L[g] = AL[g] - mid; R[g] = AR[g] - mid; }
    return { L, R, xs };
  };
  const spot = (id, i) => X[id] - pairW(U.map[id].sp.length, s) / 2 + s / 2 + 0.84 * s * i; // tengah foto ke-i
  const full = {}, sit = (c, d) => { for (const g in c.L) (full[g] = full[g] || []).push([c.L[g] + d, c.R[g] + d]); for (const k in c.xs) X[k] = c.xs[k] + d; };
  // Keluarga lain ditaruh sedekat mungkin di atas orang yang menyambungkannya, tanpa menimpa siapa pun
  let wait = U.blocks.map((b, i) => ({ ...b, i })).filter(b => seen[b.root]), n = 0;
  while (wait.length) {
    const ready = wait.filter(b => !b.from || b.from in X), b = ready.sort((a, c) => a.i === 0 ? -1 : c.i === 0 ? 1 : U.map[a.from].b - U.map[c.from].b || Math.abs(X[c.from]) - Math.abs(X[a.from]))[0]; if (!b) break; wait = wait.filter(q => q !== b);
    const c = sub(b.root); if (!n++) { sit(c, 0); continue; }
    const k = U.links.find(q => q.u === b.from && U.map[q.p].b === b.i), aim = k && k.p in c.xs ? spot(k.u, k.i) - c.xs[k.p] : X[b.from] - c.xs[b.root];
    const free = d => Object.keys(c.L).every(g => (full[g] || []).every(([l, e]) => c.R[g] + d + SELA <= l + 0.01 || c.L[g] + d >= e + SELA - 0.01)), tries = [aim];
    for (const g in c.L) for (const [l, e] of full[g] || []) tries.push(l - SELA - c.R[g], e + SELA - c.L[g]);
    sit(c, tries.filter(free).sort((p, q) => Math.abs(p - aim) - Math.abs(q - aim))[0]);
  }
  const g0 = Math.min(...U.order.filter(id => seen[id]).map(id => U.map[id].g)), l0 = Math.min(...Object.keys(X).map(k => X[k] - half[k])), r0 = Math.max(...Object.keys(X).map(k => X[k] + half[k])), g1 = Math.max(...Object.keys(X).map(k => U.map[k].g)), W = box.r - box.l, H = box.b - box.t, w = r0 - l0, h = (g1 - g0) * step + s + 8 + th + 30;
  const dx = box.l - l0 + Math.max(0, (W - w) / 2), y0 = box.t + 30 + s / 2 + Math.max(0, (H - h) / 2);
  for (const id in X) T[id] = put(id, X[id] + dx - pairW(U.map[id].sp.length, s) / 2 + s / 2, y0 + (U.map[id].g - g0) * step, s, 1);
  for (const id of U.order) if (!T[id]) { const u = U.map[id], b = U.blocks[u.b], q = T[b.root === id ? b.from || b.far : u.p]; T[id] = put(id, q.x, q.y, s * 0.5, 0); }
  const F = T[focus], count = {}; for (let i = U.order.length - 1; i >= 0; i--) { const u = U.map[U.order[i]]; count[u.id] = u.kids.reduce((a, k) => a + count[k] + 1 + U.map[k].sp.length, 0); }
  const gold = new Set(); for (let u = U.map[focus]; u; u = U.map[u.p]) gold.add(u.id); U.map[focus].kids.forEach(k => gold.add(k));
  // Garis sambungan di celah yang sama diberi jalur sendiri-sendiri supaya tidak menyatu
  const lane = {}, links = U.links.map(k => { const g = U.map[k.u].g, i = (lane[g] = (lane[g] || 0) + 1) - 1; return { ...k, off: ((i % 5) - 2) * 7 }; });
  return { T, ext: { l: box.l + Math.max(0, (W - w) / 2), t: y0 - s / 2 - 30, r: box.l + Math.max(0, (W - w) / 2) + w, b: y0 - s / 2 + h - 30 }, gold, focus, box, side: 0, pan: 1, all: 1, links, count, kmax: 1.12, c: [F.x + (F.p - F.s) / 2, F.y] };
}
