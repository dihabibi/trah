// Tes kalimat catatan perubahan. Jalankan: node test/describe.test.mjs
import { describe as suite, test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './bantu.mjs';

const { his: { describe, photoAfter, rows, undoOf }, kin } = await load();
const D = (y, m = null, d = null) => ({ y, m, d }), P = (n, x = {}) => ({ n, g: 'L', b: null, dead: false, d: null, pl: '', ph: null, pu: null, s: [], at: 1, ...x });
const st = { ...kin.emptyState(), people: Object.fromEntries([['hadi', P('Hadi Suryo')], ['les', P('Lestari', { g: 'P' })], ['sas', P('H. Sastro Wijoyo', { k: 'Mbah Sastro' })]].map(([id, p]) => [id, { id, ...p }])), unions: { u1: { id: 'u1', a: 'hadi', b: 'les', y: 1990 }, u2: { id: 'u2', a: 'sas', b: null, y: null } } };
const C = (op, before, after, x = {}) => ({ id: 9, at: '2026-12-12T07:32:00Z', by: 'x', by_name: 'Wulan', kind: 'person', ref: 'hadi', op, before, after, undone: false, ...x });
const say = (c, title, detail = '', s = st) => assert.deepEqual(describe(c, s), { title, detail });
const edit = (a, b, title, detail, x) => say(C('edit', P('Hadi Suryo', a), P('Hadi Suryo', b), x), title, detail);
const U = (op, a, b, x) => C(op, a, b, { kind: 'union', ref: 'u1', ...x });

suite('orang', () => {
  test('tambah, hapus, kembalikan', () => {
    say(C('add', null, P('Sekar'), { by_name: 'Dimas Prasetyo' }), 'Dimas menambahkan Sekar');
    say(C('add', null, P('Sekar', { pu: 'u1', b: D(1992, 5) })), 'Wulan menambahkan Sekar', 'Anak Hadi dan Lestari, lahir Mei 1992');
    say(C('delete', P('Rian', { b: D(1990) }), P('Rian'), { by_name: 'Dani' }), 'Dani menghapus Rian', 'Lahir 1990');
    say(C('restore', P('Rian'), P('Rian', { pu: 'u2' })), 'Wulan mengembalikan Rian', 'Anak Mbah Sastro');
  });
  test('tanggal dan tempat lahir', () => {
    edit({ b: D(1965) }, { b: D(1966, 3, 12) }, 'Wulan mengubah tanggal lahir Hadi', '1965 menjadi 12 Mar 1966');
    edit({ b: D(1965) }, { b: D(1966) }, 'Wulan mengubah tahun lahir Hadi', '1965 menjadi 1966');
    edit({}, { b: D(1966) }, 'Wulan mengisi tahun lahir Hadi', '1966'); edit({ b: D(1966, 3) }, {}, 'Wulan mengosongkan tanggal lahir Hadi', 'Sebelumnya Mar 1966');
    edit({ pl: 'Klaten' }, { pl: 'Solo' }, 'Wulan mengubah tempat lahir Hadi', 'Klaten menjadi Solo');
  });
  test('nama dan nama panggilan', () => {
    say(C('edit', P('Hadi Suryo'), P('Hadi Santoso')), 'Wulan mengubah nama Hadi', 'Hadi Suryo menjadi Hadi Santoso');
    say(C('edit', P('Hardi'), P('Hadi')), 'Wulan mengubah nama Hardi', 'Hardi menjadi Hadi');
    edit({}, { k: 'Yanto' }, 'Wulan mengisi nama panggilan Hadi', 'Yanto'); edit({ k: 'Yanto' }, { k: 'Mbah Kung' }, 'Wulan mengubah nama panggilan Yanto', 'Yanto menjadi Mbah Kung'); edit({ k: 'Yanto' }, { k: '' }, 'Wulan mengosongkan nama panggilan Yanto', 'Sebelumnya Yanto');
    edit({ k: 'Mbah Kung', pl: 'Klaten' }, { k: 'Mbah Kung', pl: 'Solo' }, 'Wulan mengubah tempat lahir Mbah Kung', 'Klaten menjadi Solo');
    edit({ pl: 'Klaten' }, { k: 'Hadi', pl: 'Solo' }, 'Wulan mengubah tempat lahir Hadi', 'Klaten menjadi Solo'); // panggilan yang terisi otomatis tidak disebut
    say(C('add', null, P('Sekar Ayu', { k: 'Ayu' })), 'Wulan menambahkan Ayu');
  });
  test('wafat', () => {
    edit({}, { dead: true, d: D(1998, 3, 12) }, 'Wulan mencatat Hadi sudah wafat', 'Wafat 12 Mar 1998'); edit({}, { dead: true }, 'Wulan mencatat Hadi sudah wafat');
    edit({ dead: true, d: D(1998) }, {}, 'Wulan mencatat Hadi masih hidup', 'Sebelumnya wafat 1998');
    edit({ dead: true, d: D(1998) }, { dead: true, d: D(1998, 3) }, 'Wulan mengubah tanggal wafat Hadi', '1998 menjadi Mar 1998'); edit({ dead: true }, { dead: true, d: D(1998) }, 'Wulan mengisi tahun wafat Hadi', '1998');
  });
  test('foto', () => {
    const f = x => ({ _: { ph: x } });
    edit({}, f('b'), 'Wulan menambahkan foto Hadi'); edit({ ...f('a'), ph: 'data:image/jpeg;base64,xx' }, f('b'), 'Wulan mengganti foto Hadi'); edit({ ...f('a'), ph: 'data:image/jpeg;base64,xx' }, {}, 'Wulan menghapus foto Hadi');
    edit({ ...f('a'), pl: 'Klaten' }, { ...f('a'), pl: 'Solo' }, 'Wulan mengubah tempat lahir Hadi', 'Klaten menjadi Solo');
  });
  test('cerita', () => {
    const a = { id: 'a', y: 1985, t: 'Pindah ke Solo', x: '' }, b = { id: 'b', y: 1990, t: 'Buka warung', x: 'Di pasar' }, sas = (p, q, t, d) => say(C('edit', P('Sastro', { s: p }), P('Sastro', { s: q })), t, d);
    sas([], [a], 'Wulan menambahkan cerita di Sastro', '1985, Pindah ke Solo'); sas([], [a, b], 'Wulan menambahkan 2 cerita di Sastro', '1985, Pindah ke Solo; 1990, Buka warung'); sas([a, b], [b], 'Wulan menghapus cerita di Sastro', '1985, Pindah ke Solo');
    sas([a], [{ ...a, y: 1986 }], 'Wulan mengubah cerita di Sastro', '1986, Pindah ke Solo'); sas([a], [b], 'Wulan mengubah cerita di Sastro', '1 ditambah dan 1 dihapus'); sas([a, b], [b, a], 'Wulan mengubah data Sastro', '');
  });
  test('orang tua', () => {
    edit({}, { pu: 'u1' }, 'Wulan mencatat orang tua Hadi', 'Hadi dan Lestari'); edit({ pu: 'u1' }, {}, 'Wulan melepas Hadi dari orang tuanya', 'Sebelumnya anak Hadi dan Lestari'); edit({}, { pu: 'hilang' }, 'Wulan mencatat orang tua Hadi', '');
    edit({ pu: 'u1' }, { pu: 'u2' }, 'Wulan mengganti orang tua Hadi', 'Hadi dan Lestari menjadi Mbah Sastro');
  });
  test('beberapa kolom sekaligus', () => {
    edit({ b: D(1965), pl: 'Klaten' }, { b: D(1966), pl: 'Solo' }, 'Wulan mengubah tahun lahir dan tempat lahir Hadi', '1965 menjadi 1966; Klaten menjadi Solo'); edit({}, { b: D(1966), pl: 'Solo' }, 'Wulan mengisi tahun lahir dan tempat lahir Hadi', '1966; Solo');
    edit({ pl: 'Klaten' }, { pl: 'Solo', _: { ph: 'b' } }, 'Wulan mengubah tempat lahir dan foto Hadi', 'Klaten menjadi Solo; foto ditambahkan');
    say(C('edit', P('Hadi Suryo', { b: D(1965) }), P('Hadi Santoso', { b: D(1966, 3), pl: 'Solo', dead: true })), 'Wulan mengubah 4 data Hadi', 'Nama, tanggal lahir, tempat lahir dan status wafat');
  });
  test('data yang tidak lengkap tidak membuat galat', () => {
    say(C('edit', {}, {}), 'Wulan mengubah data orang yang sudah dihapus'); say(C('add', null, null), 'Wulan menambahkan orang yang sudah dihapus'); say(C('edit', P('Hadi'), P('Hadi', { baru: 1 })), 'Wulan mengubah data Hadi');
    assert.equal(describe(C('add', null, P('Sekar'), { by_name: null }), null).title, 'Seseorang menambahkan Sekar'); assert.equal(describe(C('add', null, P('Sekar'), { by_name: 'Kamu' }), st).title, 'Kamu menambahkan Sekar');
  });
});

suite('pernikahan', () => {
  const hl = { a: 'hadi', b: 'les', y: 1990 };
  test('catatan baru, dihapus, dikembalikan', () => {
    say(U('add', null, hl), 'Wulan mencatat Hadi dan Lestari sebagai pasangan', 'Menikah tahun 1990'); say(U('add', null, { a: 'hadi', b: null, y: null }), 'Wulan mencatat keluarga Hadi', 'Pasangannya belum diisi');
    say(U('delete', hl, hl), 'Wulan menghapus catatan pasangan Hadi dan Lestari', 'Menikah tahun 1990'); say(U('restore', hl, { ...hl, y: null }), 'Wulan mengembalikan catatan pasangan Hadi dan Lestari');
  });
  test('pasangan diisi, dikosongkan, diganti', () => {
    say(U('edit', { ...hl, b: null }, hl), 'Wulan mencatat Hadi dan Lestari sebagai pasangan', 'Menikah tahun 1990'); say(U('edit', hl, { ...hl, b: null }), 'Wulan mengosongkan pasangan Hadi', 'Sebelumnya Lestari'); say(U('edit', hl, { ...hl, b: 'sas' }), 'Wulan mengganti pasangan Hadi', 'Lestari menjadi Mbah Sastro');
  });
  test('tahun menikah', () => {
    say(U('edit', { ...hl, y: null }, hl), 'Wulan mengisi tahun menikah Hadi dan Lestari', '1990'); say(U('edit', hl, { ...hl, y: 1991 }), 'Wulan mengubah tahun menikah Hadi dan Lestari', '1990 menjadi 1991'); say(U('edit', hl, { ...hl, y: null }), 'Wulan mengosongkan tahun menikah Hadi dan Lestari', 'Sebelumnya 1990');
  });
  test('orangnya sudah dihapus: pakai nama yang tersimpan, kalau tidak ada tetap terbaca', () => {
    const w = { a: 'hadi', b: 'rini', y: null }; say(U('add', null, { ...w, _: { n: { hadi: { n: 'Hadi Suryo' }, rini: { n: 'Rini Astuti', k: 'Rin' } } } }), 'Wulan mencatat Hadi dan Rin sebagai pasangan'); say(U('add', null, w), 'Wulan mencatat Hadi dan orang yang sudah dihapus sebagai pasangan');
  });
});

suite('pembatalan', () => {
  const u = { _: { undo: 3 } };
  test('kalimatnya menyebut apa yang dibatalkan', () => {
    say(C('delete', P('Sekar'), P('Sekar', u)), 'Wulan membatalkan penambahan Sekar'); say(C('restore', P('Rian'), P('Rian', u)), 'Wulan membatalkan penghapusan Rian');
    edit({ b: D(1966, 3, 12) }, { b: D(1965), ...u }, 'Wulan membatalkan perubahan tanggal lahir Hadi', '12 Mar 1966 kembali jadi 1965'); edit({}, { pl: 'Solo', ...u }, 'Wulan membatalkan perubahan tempat lahir Hadi', 'Kembali jadi Solo'); edit({ pl: 'Solo' }, u, 'Wulan membatalkan perubahan tempat lahir Hadi', 'Dikosongkan lagi, sebelumnya Solo');
    say(U('edit', { a: 'hadi', b: 'les', y: 1991 }, { a: 'hadi', b: 'les', y: 1990, ...u }), 'Wulan membatalkan perubahan tahun menikah Hadi dan Lestari', '1991 kembali jadi 1990'); say(U('delete', { a: 'hadi', b: 'les' }, { a: 'hadi', b: 'les', ...u }), 'Wulan membatalkan catatan pasangan Hadi dan Lestari'); say(U('edit', { a: 'hadi', b: 'les' }, { a: 'hadi', b: null, ...u }), 'Wulan membatalkan catatan pasangan Hadi', 'Sebelumnya Lestari');
    assert.equal(undoOf(U('delete', {}, u)), 3); assert.equal(undoOf(C('add', null, P('x'))), null);
  });
});

suite('rincian', () => {
  const cut = l => l.map(d => [d.label, d.a, d.b]);
  test('ubah: hanya yang berbeda', () => assert.deepEqual(cut(rows(C('edit', P('Hadi', { b: D(1965), s: [{ id: 'a', y: 1985, t: 'Pindah', x: 'x' }] }), P('Hadi', { b: D(1966), s: [{ id: 'a', y: 1985, t: 'Pindah lagi', x: 'x' }, { id: 'b', y: 1990, t: 'Warung' }] })), st)), [['Lahir', '1965', '1966'], ['Cerita', '', '1990, Warung'], ['Cerita', '1985, Pindah', '1985, Pindah lagi']]));
  test('tambah dan hapus: semua yang terisi, satu sisi', () => {
    assert.deepEqual(cut(rows(C('add', null, P('Sekar', { g: 'P', pl: 'Solo', pu: 'u1', _: { ph: 'a' } })), st)), [['Nama lengkap', null, 'Sekar'], ['Jenis kelamin', null, 'Perempuan'], ['Tempat lahir', null, 'Solo'], ['Foto', null, 'a'], ['Orang tua', null, 'Hadi dan Lestari']]);
    assert.deepEqual(cut(rows(C('delete', P('Rian', { b: D(1990) }), P('Rian')), st)), [['Nama lengkap', 'Rian', null], ['Jenis kelamin', 'Laki-laki', null], ['Lahir', '1990', null]]);
  });
  test('wafat tanpa mengulang labelnya', () => assert.deepEqual(cut(rows(C('edit', P('Hadi'), P('Hadi', { dead: true, d: D(1998) })), st)), [['Wafat', '', '1998']]));
  test('foto sesudah perubahan dicari dari catatan berikutnya, lalu dari orangnya sekarang', () => {
    const f = (id, a, b, ph) => ({ ...C('edit', P('Hadi', { ...(a && { _: { ph: a } }), ...(ph && { ph }) }), P('Hadi', b && { _: { ph: b } })), id }), l = [f(3, 'b', 'c', 'foto b'), f(2, 'a', 'a'), f(1, null, 'a')], s2 = { ...st, people: { ...st.people, hadi: { ...st.people.hadi, ph: 'foto c' } } };
    assert.deepEqual([photoAfter(l[0], l, s2), photoAfter(l[2], l, s2), photoAfter(l[0], l, null)], ['foto c', 'foto b', null]);
  });
  test('urutan anak', () => {
    const c = U('edit', { a: 'hadi', b: 'les', y: 1990 }, { a: 'hadi', b: 'les', y: 1990, o: ['rian', 'hadi'] }), d = describe(c, st); assert.match(d.title, /mengatur urutan anak Hadi dan Lestari$/); assert.match(d.detail, /Rian, Hadi|Hadi/);
    assert.deepEqual(rows(c, st).map(x => x.label), ['Urutan anak']);
  });
  test('pernikahan', () => { assert.deepEqual(cut(rows(U('add', null, { a: 'hadi', b: 'les', y: 1990 }), st)), [['Pasangan', null, 'Hadi dan Lestari'], ['Tahun menikah', null, '1990']]); assert.deepEqual(cut(rows(U('edit', { a: 'hadi', b: 'les', y: 1990 }, { a: 'hadi', b: 'les', y: null }), st)), [['Tahun menikah', '1990', '']]); });
});
