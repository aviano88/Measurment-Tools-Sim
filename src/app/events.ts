/** Typed event bus (SPEC §5.2). Handlers run synchronously in registration order. */
export interface EventBus<Events extends object> {
  on<K extends keyof Events>(type: K, handler: (payload: Events[K]) => void): () => void;
  emit<K extends keyof Events>(type: K, payload: Events[K]): void;
  clear(): void;
}

export function createEventBus<Events extends object>(): EventBus<Events> {
  const handlers = new Map<keyof Events, Set<(payload: never) => void>>();
  return {
    on(type, handler) {
      let set = handlers.get(type);
      if (!set) handlers.set(type, (set = new Set()));
      set.add(handler);
      return () => {
        set.delete(handler);
      };
    },
    emit(type, payload) {
      for (const handler of handlers.get(type) ?? [])
        (handler as (p: typeof payload) => void)(payload);
    },
    clear() {
      handlers.clear();
    },
  };
}
