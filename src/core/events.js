// Bus de eventos mínimo para que los módulos se comuniquen sin importarse entre sí.
const listeners = new Map();

export const events = {
  on(name, fn) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(fn);
    return () => listeners.get(name).delete(fn);
  },
  emit(name, payload) {
    listeners.get(name)?.forEach((fn) => fn(payload));
  },
};
