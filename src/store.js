// Data yang sedang dibuka. Pohon di perangkat ini disimpan di trah:v1, salinan pohon online di trah:pohon:<id>.
// tree = null untuk pohon di perangkat, atau { id, name, role, person_id, ownerName, ownerPerson } untuk pohon online.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptyState, rapi } from './data/kin';
import { cloudReady } from './cloud/config';

const KEY = 'trah:v1', SLOT = 'trah:slot', of = id => 'trah:pohon:' + id, syncOf = id => 'trah:sync:' + id;
const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const json = async k => { try { return JSON.parse(await AsyncStorage.getItem(k)); } catch { return null; } };
const fill = j => { const e = emptyState(); return j && j.people ? { ...e, ...j, unions: j.unions || {}, set: { ...e.set, ...j.set } } : e; };
const local = async () => { const j = await json(KEY); return j && j.people && j.people[j.me] ? tidy(fill(j)) : null; };
// Nama yang terlanjur diketik huruf kecil semua dirapikan sekali waktu dibuka.
const tidy = s => { const people = {}; for (const id in s.people) { const p = s.people[id], n = rapi(p.n) || p.n, k = p.k && rapi(p.k), pl = p.pl && rapi(p.pl); people[id] = n === p.n && k === p.k && pl === p.pl ? p : { ...p, n, k, pl }; } return { ...s, people }; };
// Salinan yang belum ada isinya tetap menunjuk "kamu", datanya menyusul dari tarikan pertama.
const online = async tree => { const s = fill(await json(of(tree.id))); return Object.keys(s.people).length ? s : { ...s, me: tree.person_id || tree.ownerPerson }; };

export function StoreProvider({ children, onError }) {
  const [box, setBox] = useState(null), first = useRef(true), now = useRef(null), warn = useRef(onError); now.current = box; warn.current = onError;
  useEffect(() => { (async () => {
    const mine = await local(), slot = cloudReady ? await json(SLOT) : null;
    setBox(slot && slot.tree ? { st: await online(slot.tree), tree: slot.tree, uid: slot.uid, local: !!mine } : { st: mine || emptyState(), tree: null, uid: null, local: false });
  })(); }, []);
  const st = box && box.st, tree = box && box.tree;
  useEffect(() => {
    if (!st) return;
    if (first.current) { first.current = false; return; }
    AsyncStorage.setItem(tree ? of(tree.id) : KEY, JSON.stringify(st)).catch(() => now.current && now.current.st === st && warn.current && warn.current());
  }, [st]);
  const act = useMemo(() => {
    const slot = (tree, uid) => (tree ? AsyncStorage.setItem(SLOT, JSON.stringify({ tree, uid })) : AsyncStorage.removeItem(SLOT)).catch(() => {});
    return {
      update: f => setBox(b => { const st = typeof f === 'function' ? f(b.st) : f; return st === b.st ? b : { ...b, st }; }),
      // Pohon di perangkat baru saja dibagikan: isinya tetap, tempat simpannya pindah.
      async adopt(tree, uid) {
        await AsyncStorage.setItem(of(tree.id), JSON.stringify(now.current.st)).catch(() => {}); await slot(tree, uid);
        setBox(b => ({ ...b, tree, uid, local: false })); AsyncStorage.removeItem(KEY).catch(() => {});
      },
      async open(tree, uid) {
        const next = await online(tree), mine = !!(await local()); await slot(tree, uid);
        setBox(b => ({ st: { ...next, set: b.st.set }, tree, uid, local: mine }));
      },
      // Kembali ke pohon di perangkat. drop: salinan pohon online ikut dibuang.
      async close(drop) {
        const id = now.current.tree && now.current.tree.id, mine = await local(); await slot(null);
        setBox(b => ({ st: { ...(mine || emptyState()), set: b.st.set }, tree: null, uid: null, local: false }));
        if (drop && id) setTimeout(() => AsyncStorage.multiRemove([of(id), syncOf(id)]).catch(() => {}), 0);
      },
      meta(tree) { slot(tree, now.current.uid); setBox(b => (b.tree && b.tree.id === tree.id ? { ...b, tree } : b)); },
    };
  }, []);
  const value = useMemo(() => box && { ...box, ...act }, [box, act]);
  return <Ctx.Provider value={value}>{box ? children : null}</Ctx.Provider>;
}
