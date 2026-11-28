import { describe, expect, it } from 'vitest';
import { createStore } from './store';

describe('createStore', () => {
  it('merges patches and notifies with the previous state', () => {
    const store = createStore({ a: 1, b: 'x' });
    const calls: [number, number][] = [];
    store.subscribe((state, prev) => calls.push([state.a, prev.a]));

    store.set({ a: 2 });

    expect(store.get()).toEqual({ a: 2, b: 'x' });
    expect(calls).toEqual([[2, 1]]);
  });

  it('stops notifying after unsubscribe', () => {
    const store = createStore({ a: 1 });
    let count = 0;
    const unsubscribe = store.subscribe(() => count++);

    store.set({ a: 2 });
    unsubscribe();
    store.set({ a: 3 });

    expect(count).toBe(1);
  });
});
