import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptyState } from './data/kin';

const KEY = 'trah:v1';
const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children, onError }) {
  const [st, setSt] = useState(null), first = useRef(true), last = useRef(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then(s => { const j = s && JSON.parse(s); setSt(j && j.people && j.people[j.me] ? { ...emptyState(), ...j, set: { ...emptyState().set, ...j.set } } : emptyState()); }, () => setSt(emptyState()));
  }, []);
  useEffect(() => {
    if (!st) return;
    if (first.current) { first.current = false; return; }
    last.current = st;
    AsyncStorage.setItem(KEY, JSON.stringify(st)).catch(() => last.current === st && onError && onError());
  }, [st]);
  const update = useCallback(f => setSt(s => (typeof f === 'function' ? f(s) : f)), []);
  return <Ctx.Provider value={{ st, update }}>{st ? children : null}</Ctx.Provider>;
}
