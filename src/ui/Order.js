// Daftar urutan kakak-adik, paling tua di atas. Bisa diseret dari pegangannya, bisa juga lewat panah.
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useC } from '../theme';
import { nick, patchUnion } from '../data/kin';
import { Avatar, Icon, IconBtn, spring, Swap, T, to } from './kit';

const H = 62;
function Row({ p, i, n, sub, tone, held, act }) {
  const C = useC(), y = useSharedValue(i * H), up = useSharedValue(0), now = useRef({}), from = useRef(0); now.current = { i, n, act };
  useEffect(() => { if (!held) y.value = spring(i * H); up.value = to(held ? 1 : 0, 220); }, [i, held]);
  const drag = useMemo(() => Gesture.Pan().minDistance(2).runOnJS(true)
    .onStart(() => { from.current = now.current.i * H; now.current.act.hold(p.id); })
    .onUpdate(e => { const v = Math.max(-10, Math.min((now.current.n - 1) * H + 10, from.current + e.translationY)); y.value = v; now.current.act.move(p.id, Math.max(0, Math.min(now.current.n - 1, Math.round(v / H)))); })
    .onFinalize(() => now.current.act.drop(p.id)), [p.id]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: 1 + 0.02 * up.value }] })), bg = useAnimatedStyle(() => ({ opacity: up.value }));
  return (
    <Animated.View role="listitem" style={[{ position: 'absolute', left: 0, right: 0, height: H, flexDirection: 'row', alignItems: 'center', zIndex: held ? 2 : 1 }, a]}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -6, right: -6, top: 2, bottom: 2, borderRadius: 18, backgroundColor: C.surf, boxShadow: `0 0 0 1px ${C.line}, 0 10px 24px ${C.sh || 'rgba(20,30,70,0.16)'}` }, bg]} />
      <GestureDetector gesture={drag} touchAction="none" userSelect="none"><View aria-hidden style={{ width: 40, height: H, alignItems: 'center', justifyContent: 'center', cursor: 'grab' }}><Icon n="grip" s={22} c={C.grey} /></View></GestureDetector>
      <Avatar p={p} tone={tone} s={40} />
      <View style={{ flex: 1, marginLeft: 12 }}><T w={6} s={15.5} numberOfLines={1}>{nick(p)}</T>{!!sub && <Swap k={sub} y={8}><T s={13.5} c={C.grey} numberOfLines={1}>{sub}</T></Swap>}</View>
      <IconBtn n="up" label={`Naikkan ${nick(p)}`} disabled={!i} aria-disabled={!i} c={i ? C.ink : C.line} onPress={() => act.step(p.id, -1)} />
      <IconBtn n="down" label={`Turunkan ${nick(p)}`} disabled={i === n - 1} aria-disabled={i === n - 1} c={i < n - 1 ? C.ink : C.line} onPress={() => act.step(p.id, 1)} />
    </Animated.View>
  );
}
// ids: urutan sekarang. sub(st, id, i): keterangan di bawah nama, dihitung dari urutan yang sedang diseret.
export default function Order({ st, uid, ids, sub, tone = 1, onChange }) {
  const [live, setLive] = useState(null), [held, setHeld] = useState(null), now = useRef({}), list = live || ids; now.current = { list, ids, onChange };
  const seen = useMemo(() => (live ? patchUnion(st, uid, { o: live }) : st), [st, uid, live]);
  const put = (id, k) => { const l = now.current.list; if (l.indexOf(id) === k) return null; const q = l.filter(x => x !== id); q.splice(k, 0, id); return q; };
  const act = useRef(null); if (!act.current) act.current = {
    hold: id => setHeld(id),
    move: (id, k) => { const q = put(id, k); if (q) { now.current.list = q; setLive(q); } },
    drop: () => { const { list: l, ids: was, onChange: f } = now.current; setHeld(null); setLive(null); if (l.join() !== was.join()) f(l); },
    step: (id, d) => { const q = put(id, now.current.list.indexOf(id) + d); if (q) now.current.onChange(q); },
  };
  // Dirender menurut id supaya barisnya bergeser, bukan dibuat ulang
  return <View role="list" style={{ height: ids.length * H }}>{[...ids].sort().map(id => { const i = list.indexOf(id); return <Row key={id} p={st.people[id]} i={i} n={ids.length} sub={sub(seen, id, i)} tone={tone} held={held === id} act={act.current} />; })}</View>;
}
