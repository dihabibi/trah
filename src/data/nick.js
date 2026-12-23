// Tebakan nama panggilan dari nama lengkap Indonesia.
const TITLE = /^(h|hj|dr|drs|dra|ir|kh|prof|mbah|pak|bu|ibu|bapak|alm|almh)\.?$/i;
// Nama depan yang jarang dipakai memanggil kalau masih ada nama lain di belakangnya
const FRONT = /^(muhammad|mohammad|muhamad|mohamad|mochamad|mochammad|muh|moh|moch|mohd|m|a|abdul|abd|siti|st|nur|sri|raden|rd|tubagus|tb|i|ni|ida|ayu|bagus|anak|agung|cut|teuku|t)\.?$/i;
const words = n => String(n || '').trim().split(/\s+/).filter(w => w && !TITLE.test(w) && !w.endsWith(',')).map(w => w.replace(/[^\p{L}'-]/gu, '')).filter(Boolean);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

// Pecah jadi suku kata: su-mar-ni, da-nu, bam-bang
export function syllables(w) {
  const t = w.toLowerCase().match(/ng|ny|sy|kh|gh|dh|th|[a-z']|./g) || [], v = c => /^[aiueo]$/.test(c), out = []; let cur = '';
  for (let i = 0; i < t.length; i++) {
    cur += t[i]; if (!v(t[i])) continue;
    let k = i + 1; while (k < t.length && !v(t[k])) k++;
    const c = k - i - 1; if (k >= t.length) { cur += t.slice(i + 1).join(''); out.push(cur); cur = ''; break; }
    const keep = c > 1 ? 1 : 0; cur += t.slice(i + 1, i + 1 + keep).join(''); out.push(cur); cur = ''; i += keep;
  }
  if (cur) { if (out.length) out[out.length - 1] += cur; else out.push(cur); }
  return out;
}
export function mainName(n) { const w = words(n); return w.find((x, i) => !FRONT.test(x) || i === w.length - 1) || w[0] || String(n || '').trim().split(/\s+/)[0] || ''; }
// Panggilan yang lazim tapi tidak bisa ditebak dari potongan suku kata
const LAZIM = { muhammad: 'mamad ahmad', mohammad: 'mamad', ahmad: 'amat mamat', abdul: 'dul', abdullah: 'dul aab', rizky: 'kiki iki', rizki: 'kiki iki', riski: 'kiki iki', fitri: 'pipit fifit', fitria: 'pipit ria', siti: 'iti', agus: 'gus agoy', bambang: 'bams', dewi: 'wiwi ewi', putri: 'puput uti', yusuf: 'ucup usuf', ismail: 'mail', rahmat: 'mamat amat', hasan: 'acan', ibrahim: 'baim boim', iskandar: 'kandar andar', sulaiman: 'leman eman', usman: 'maman', zainal: 'inal enal', fatimah: 'imah fatim ima', khadijah: 'dijah ijah', aisyah: 'ais icha isah', azizah: 'zizah zizi', khoirul: 'irul oi', choirul: 'irul', saiful: 'ipul', syaiful: 'ipul', nurul: 'uul nunu', annisa: 'nisa icha ica', anisa: 'nisa icha ica', kartika: 'tika ika', indah: 'iin', sri: 'cici', dimas: 'dimdim mas', bagus: 'agus gusti', wahyu: 'yuyu', ratna: 'nana', maria: 'ria', yohanes: 'yoyo anes hans', kristina: 'tina kris', taufik: 'opik upik', taufiq: 'opik', hidayat: 'dayat yayat', firmansyah: 'firman', ramadhan: 'rama madan dhani', ramadhani: 'dhani rama', syahrul: 'arul', arief: 'aip', arif: 'aip', eko: 'koko', joko: 'jek', slamet: 'memet', sutrisno: 'tris nono', suparman: 'maman parman', mulyono: 'yono mul', ningsih: 'ningsi cici' };
// Akhiran yang sering jadi panggilan
const AKHIR = [[/(ud|udd)in$/, 'udin'], [/rul$/, 'arul'], [/wan$/, 'wawan'], [/man$/, 'maman'], [/wati$/, 'wati titi'], [/yanti$/, 'yanti titi'], [/yani$/, 'yani'], [/ningsih$/, 'ning ningsih'], [/nisa$/, 'nisa icha'], [/tika$/, 'tika'], [/tina$/, 'tina'], [/rina$/, 'rina'], [/yanto$/, 'yanto toto'], [/anto$/, 'anto toto'], [/ono$/, 'ono nono'], [/isah$/, 'isah icha'], [/ita$/, 'ita'], [/ria$/, 'ria'], [/dit(ya|a)$/, 'adit']];
const JANGAN = new Set('susu tai tahi babi asu haha hihi huhu hehe hoho anu bau tete kon tol pup pipis eek'.split(' '));
const ringkas = x => [x.replace(/([^aiueo])\1/g, '$1'), x.replace(/([^aiueo])\1/g, '$1').replace(/h$/, ''), x.replace(/([^aiueo])\1/g, '$1').replace(/h$/, '').replace(/iya/g, 'ia').replace(/uwa/g, 'ua')];

// Tiap tebakan punya asal (r). Asal yang sering dipakai keluarga ini dinaikkan urutannya.
function all(n) {
  const w = words(n).map(x => x.toLowerCase()), m = mainName(n).toLowerCase(), l = [], add = (t, b, r, min = 3) => { if (t && t.length >= min && !JANGAN.has(t) && /[aiueo]/.test(t)) l.push([t, b, r]); };
  let j = 0;
  w.forEach((x, i) => {
    const front = FRONT.test(x) && x !== m, s = syllables(x), k = s.length, q = x === m ? 0 : (j += 1) * 0.45 + (front ? 2.5 : 0), first = s[0], end = s[k - 1];
    add(x, x === m ? -9 : 2.2 + q, 'kata');
    if (k > 2) { const t = s.slice(-2).join(''); add(t, 1 + q, 'dua-akhir'); ringkas(t).forEach((y, z) => add(y, 2.4 + z * 0.3 + q, 'ringkas')); const y = s.slice(0, 2).join(''); add(y, 3 + q, 'dua-awal'); ringkas(y).forEach(o => add(o, 3.4 + q, 'ringkas')); if (k > 3) add(s.slice(-3).join(''), 3.6 + q, 'tiga-akhir'); } else ringkas(x).forEach((y, z) => add(y, 3.2 + z * 0.3 + q, 'ringkas'));
    (LAZIM[x] || '').split(' ').forEach((y, z) => add(y, 1.6 + z * 0.5 + q, 'lazim')); for (const [re, y] of AKHIR) if (re.test(x) && !LAZIM[x]) y.split(' ').forEach((o, z) => add(o, 3.1 + z * 0.8 + q, 'akhiran'));
    if (k > 1) {
      const c = s[1].match(/^(ng|ny|sy|kh|[^aiueo])/), closed = /[aiueo]$/.test(first) && c && c[0].length === 1 ? first + c[0] : first; add(closed, 4.4 + q, 'awal');
      add(end, 5 + q, 'suku-akhir', 2); const o = end.match(/^([^aiueo]{1,2})([aiueo])/), f = first.match(/^([^aiueo]{1,2})([aiueo])/);
      if (o) add((o[1] + o[2]).repeat(2), 5.6 + q, 'ulang'); if (f) { add((f[1] + f[2]).repeat(2), 5.9 + q, 'ulang'); add(first.length > 1 && f ? f[1] + f[2] : '', 7 + q, 'suku-awal', 2); }
      if (/[aiueo]/.test(x[0]) === false && k === 2) add(x.replace(/^[^aiueo]+/, ''), 6.2 + q, 'tanpa-awal');
    }
  });
  // Gabungan suku kata pertama dua nama: Rani Safira -> Rasa
  if (w.length > 1) { const f = w.filter(x => !FRONT.test(x)).map(x => (syllables(x)[0] || '').match(/^[^aiueo]*[aiueo]/)?.[0] || ''); if (f[0] && f[1]) add(f[0] + f[1], 6 + 0.1, 'gabung', 4); if (f[1] && f[2]) add(f[1] + f[2], 6.4, 'gabung', 4); }
  return l;
}
export function guessNicks(n, people = [], max = 20) {
  if (!words(n).length) return [];
  const like = {}; for (const p of people) if (p.k && p.n && p.k.toLowerCase() !== mainName(p.n).toLowerCase()) for (const [t, , r] of all(p.n)) if (t === p.k.toLowerCase()) { like[r] = (like[r] || 0) + 1; break; }
  const best = {}; for (const [t, b, r] of all(n)) { const v = b < 0 ? b : b - 1.3 * Math.min(2, like[r] || 0); if (!(t in best) || v < best[t]) best[t] = v; }
  return Object.entries(best).sort((a, b) => a[1] - b[1]).slice(0, max).map(([t]) => cap(t));
}
