import { useSyncExternalStore } from 'react';

/** A tiny shared store (the web has no zustand): `const s = createStore({...}); s.use(x => x.field); s.set({...})`. */
export function createStore<S extends object>(initial: S) {
  let state = initial;
  const subs = new Set<() => void>();
  const get = () => state;
  const set = (patch: Partial<S>) => {
    state = { ...state, ...patch };
    subs.forEach(f => f());
  };
  const subscribe = (f: () => void) => {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  };
  const use = <T,>(select: (s: S) => T): T => useSyncExternalStore(subscribe, () => select(state), () => select(initial));
  return { get, set, use, subscribe };
}
