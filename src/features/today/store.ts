import { useSyncExternalStore } from 'react';

/** A tiny global store (no extra dependency): `const s = createStore(init); s.use(sel); s.set(patch)`. */
export function createStore<T extends object>(initial: T) {
  let state = initial;
  const subs = new Set<() => void>();
  const get = () => state;
  const set = (patch: Partial<T> | ((s: T) => Partial<T>)) => {
    state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
    subs.forEach(fn => fn());
  };
  const subscribe = (fn: () => void) => {
    subs.add(fn);
    return () => subs.delete(fn);
  };
  function use<R>(sel: (s: T) => R): R {
    return useSyncExternalStore(subscribe, () => sel(state), () => sel(state));
  }
  return { get, set, use, subscribe };
}

export const safeStorage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* private mode */
    }
  },
};
