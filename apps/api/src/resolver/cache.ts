// Cache TTL sederhana di memori. Kunci = sumber + query ternormalisasi.

export type CacheOptions = { ttlMs?: number; maxEntries?: number };

type Entry = { value: unknown; expiry: number };

export const createCache = (opts: CacheOptions = {}) => {
  const ttlMs = opts.ttlMs ?? 5 * 60 * 1000;
  const maxEntries = opts.maxEntries ?? 500;
  const store = new Map<string, Entry>();

  const key = (source: string, q: unknown): string => `${source}:${JSON.stringify(q)}`;

  return {
    get<T>(source: string, q: unknown): T | undefined {
      const e = store.get(key(source, q));
      if (!e) return undefined;
      if (Date.now() > e.expiry) {
        store.delete(key(source, q));
        return undefined;
      }
      return e.value as T;
    },
    set(source: string, q: unknown, value: unknown): void {
      const k = key(source, q);
      store.set(k, { value, expiry: Date.now() + ttlMs });
      if (store.size > maxEntries) {
        // buang entri paling awal (paling dekat kedaluwarsa)
        let oldestKey = "";
        let oldest = Infinity;
        for (const [kk, e] of store) {
          if (e.expiry < oldest) {
            oldest = e.expiry;
            oldestKey = kk;
          }
        }
        if (oldestKey) store.delete(oldestKey);
      }
    },
    clear(): void {
      store.clear();
    },
  };
};