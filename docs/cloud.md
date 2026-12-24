# Kontrak data online Trah

Dokumen ini jadi pegangan bersama untuk tahap 2 (login dan sinkron), tahap 3 (undangan dan izin), tahap 4 (catatan perubahan). Nama tabel, fungsi, dan bentuk data di sini TIDAK boleh diubah sepihak.

## Prinsip
- Tanpa login tetap bisa dipakai penuh, data di perangkat. Login baru diminta saat menekan Bagikan atau membuka undangan.
- `src/cloud/config.js` berisi `SUPABASE_URL` dan `SUPABASE_KEY` (publishable/anon). Kalau kosong, semua fitur online disembunyikan (`cloudReady === false`).
- Keamanan ada di database (RLS + fungsi `security definer`), bukan di tampilan. Repo dan situs publik, jadi anggap siapa pun bisa memanggil API langsung.
- Login: Google lewat Supabase Auth (PKCE). Alamat kembali: `https://dihabibi.github.io/trah/`. Link undangan: `https://dihabibi.github.io/trah/?undangan=KODE`.
- Semua teks yang dilihat pengguna: Bahasa Indonesia santai, jelas, tanpa istilah teknis.

## Bentuk data di aplikasi (`src/data/kin.js`)
`people[id] = { id, n, g, b:{y,m,d}|null, dead, d, pl, ph, pu, s:[{id,y,t,x}], at }`, `unions[id] = { id, a, b, y, o }` (`o` = urutan anak yang sudah dipastikan, tertua dulu, boleh tidak ada), `me` = id orang yang jadi "kamu" (beda untuk tiap pengguna), `set` dan `view` hanya lokal. `ph` = foto data URL JPEG 320px (sekitar 25 KB), disimpan di baris orangnya, tanpa Storage.

## Tabel (schema public)
- `trees(id uuid pk default gen_random_uuid(), name text not null, owner uuid not null references auth.users, created_at timestamptz default now())`
- `members(tree_id uuid references trees on delete cascade, user_id uuid references auth.users, role text check (role in ('owner','edit','view')), person_id text, name text, created_at timestamptz default now(), primary key(tree_id,user_id))`
- `people(tree_id uuid references trees on delete cascade, id text, data jsonb not null, deleted boolean not null default false, updated_at timestamptz not null default now(), updated_by uuid, primary key(tree_id,id))`; `data` = objek orang tanpa `id`
- `unions(...)` bentuknya sama persis dengan `people`; `data` = `{a,b,y,o}`
- `invites(code text pk, tree_id uuid references trees on delete cascade, created_by uuid, created_at timestamptz default now(), revoked boolean not null default false)`
- `requests(id uuid pk default gen_random_uuid(), tree_id uuid references trees on delete cascade, user_id uuid, name text, person_id text, role text check (role in ('edit','view')), status text not null default 'pending' check (status in ('pending','accepted','rejected')), created_at timestamptz default now(), decided_at timestamptz, unique(tree_id,user_id))`
- `changes(id bigint generated always as identity pk, tree_id uuid references trees on delete cascade, at timestamptz default now(), by uuid, by_name text, kind text check (kind in ('person','union')), ref text, op text check (op in ('add','edit','delete','restore')), before jsonb, after jsonb, undone boolean not null default false)`

`updated_at` dan `updated_by` selalu diisi trigger di server, bukan oleh klien.

## Aturan izin
| | pemilik | edit | view | bukan anggota |
|---|---|---|---|---|
| lihat orang, pernikahan, anggota | ya | ya | ya | tidak |
| tambah dan ubah orang, pernikahan | ya | ya | tidak | tidak |
| hapus (`deleted` false jadi true) | ya | tidak | tidak | tidak |
| undangan, permintaan, peran anggota | ya | tidak | tidak | hanya permintaannya sendiri |
| lihat catatan perubahan | ya | ya | tidak | tidak |
| batalkan perubahan | semua | miliknya sendiri | tidak | tidak |

Pemilik tidak bisa menurunkan atau mengeluarkan dirinya. Baris tidak pernah dihapus sungguhan oleh klien (tidak ada izin DELETE).

## Berkas SQL
- `supabase/migrations/0001_inti.sql` (tahap 2): semua tabel di atas, index, RLS dasar, `role_in(tree uuid) returns text` (`security definer`, `stable`, search_path dikunci), trigger `updated_at/updated_by`, larangan hapus untuk selain pemilik, `create_tree(p_name text, p_person text, p_my_name text, p_people jsonb, p_unions jsonb) returns uuid`, publikasi realtime untuk `people`, `unions`, `members`, `requests`.
- `supabase/migrations/0002_undangan.sql` (tahap 3): fungsi undangan dan izin.
- `supabase/migrations/0003_catatan.sql` (tahap 4): trigger pencatat ke `changes` dan fungsi pembatalan.
- `supabase/migrations/0004_email.sql` (boleh tidak dijalankan): trigger di `requests` yang mengirim email ke pemilik pohon lewat Resend (`pg_net`, kunci di Vault). `mail_setup`, `mail_status`, `mail_off` hanya untuk SQL Editor. Gagal mengirim tidak pernah menggagalkan `ask_access`. Tombol di email membuka `?permintaan=<id pohon>`, dibaca `askedTree()` di `online.js`.

## API (`api` dioper sebagai prop, semua async, gagal = `throw new Error(pesan Indonesia yang siap ditampilkan)`)
Dibuat oleh `makeApi(client)`; tiap tahap mengekspor bagiannya sendiri lalu digabung di `src/cloud/index.js`.

Tahap 2, `src/cloud/core.js`: `coreApi(client)`
- `session()` → `{ id, name, email, photo } | null`; `onSession(cb)` → fungsi berhenti; `signIn({ back })`; `signOut()`
- `createTree({ name, st, myName })` → `treeId`; `myTrees()` → `[{ id, name, role, person_id, ownerName }]`
- `pull(treeId, since?)` → `{ people: [row], unions: [row], at }`; `push(treeId, { people: [row], unions: [row] })`
- `watch(treeId, cb)` → fungsi berhenti (realtime, cb dipanggil dengan `{ people, unions }` atau `{ members: true }` / `{ requests: true }`)

Tahap 2, `src/cloud/sync.js` (murni, tanpa jaringan): `toRows(st)`, `diff(prev, next)` → rows berubah, `applyRows(st, rows)` → st baru (baris `deleted` dibuang), dan `createSync({ api, treeId, get, set, onStatus, storage })` yang mengantre saat offline.

Tahap 3, `src/cloud/share.js`: `shareApi(client)`
- `invite(treeId)` → `{ code, url }` (buat kalau belum ada); `renewInvite(treeId)` → yang lama mati
- `inviteInfo(code)` → `{ treeName, ownerName, people: [{ id, n }] | null, mine: null | 'pending' | 'rejected' | 'member', treeId }`; `people` hanya kalau sudah login; kode salah atau mati → Error
- `askAccess(code, { personId, role, name })`
- `members(treeId)` → `[{ user_id, name, role, person_id }]`; `requests(treeId)` → `[{ id, name, person_id, role, created_at }]` (yang pending)
- `decide(requestId, accept, role?)`; `setRole(treeId, userId, role)`; `removeMember(treeId, userId)`; `leave(treeId)`
- `rename(treeId, name)` (pemilik) dan `setMe(treeId, personId)` ("Ini saya") ada di `core.js`, fungsinya di 0002

Tahap 4, `src/cloud/history.js`: `historyApi(client)`
- `changes(treeId, { before, limit })` → `[{ id, at, by, by_name, kind, ref, op, before, after, undone }]` terbaru dulu
- `undo(changeId)`; murni: `describe(change, st)` → `{ title, detail }`

## Layar (React Native, komponen dari `src/ui/kit.js`)
Tanpa bungkus lapisan; dipasang di `App.js` di dalam `Reveal`, jadi layar cukup mengisi `StyleSheet.absoluteFill` dan punya tombol kembali sendiri. Jangan mengubah `App.js`, `src/ui/*`, `src/tree/*`, `src/data/*`, dan layar yang sudah ada.
- Tahap 2: `src/screens/Account.js` → `Account({ api, st, session, tree, status, trees, onShare, onOpenTree, onSignOut, onBack, toast })`
- Tahap 3: `src/screens/Share.js` → `Share({ api, st, tree, session, onBack, toast })` dan `src/screens/Join.js` → `Join({ api, code, session, onBack, onOpenTree, toast })`
- Tahap 4: `src/screens/Changes.js` → `Changes({ api, st, tree, session, onBack, toast })`

`tree = { id, name, role, person_id }`, `toast({ t, act? })`.
