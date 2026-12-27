// Small key-value store for the save and the mute switch.
// Website: localStorage. Playgama build: only the Bridge storage, which platform.js connects with
// useBackend(); until then (or if the Bridge fails) values live in memory and nothing touches
// localStorage, as Playgama requires.
export const PLAYGAMA = import.meta.env?.MODE === 'playgama';

const mem = new Map();
let write = null;

export const storage = {
  get(key) {
    if (mem.has(key)) return mem.get(key);
    if (PLAYGAMA) return null;
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    value = String(value);
    if (mem.get(key) === value) return;
    mem.set(key, value);
    if (PLAYGAMA) write?.(key, value);
    else {
      try {
        localStorage.setItem(key, value);
      } catch { /* private mode or full storage: play on without saving */ }
    }
  },
};

// values: what the Bridge returned at start-up; save(key, value) writes one change back.
export function useBackend(values, save) {
  for (const [k, v] of Object.entries(values)) if (v != null && v !== '') mem.set(k, typeof v === 'string' ? v : JSON.stringify(v));
  write = save;
}
