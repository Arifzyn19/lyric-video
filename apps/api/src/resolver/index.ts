// Orkestrasi resolver: paralel, timeout per sumber, cache, skor, pilih otomatis.
// Inti ini tanpa dependensi jaringan — adapter disuntik, jadi bisa diuji.
import type { Adapter, Candidate, Query, ScoredCandidate, SearchResult, StatusEntry } from "./types";
import { rank, scoreCandidate } from "./score";
import { createCache } from "./cache";

export type ResolveOptions = {
  timeoutMs?: number;
  cache?: ReturnType<typeof createCache>;
  minScore?: number;
};

const withTimeout = async <T>(p: Promise<T>, ms: number, ctrl: AbortController): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer!);
    ctrl.abort();
  }
};

const runAdapter = async (
  a: Adapter,
  q: Query,
  opts: { timeoutMs: number; cache: ReturnType<typeof createCache> },
): Promise<{ entry: StatusEntry; candidates: Candidate[] }> => {
  if (!a.enabled) return { entry: { source: a.id, status: "disabled" }, candidates: [] };
  const cache = opts.cache;
  const cached = cache?.get<Candidate[]>(a.id, q);
  if (cached) return { entry: { source: a.id, status: "found", detail: "cache" }, candidates: cached };

  const ctrl = new AbortController();
  try {
    const candidates = await withTimeout(a.search(q, ctrl.signal), opts.timeoutMs, ctrl);
    if (!candidates.length) return { entry: { source: a.id, status: "empty" }, candidates: [] };
    cache?.set(a.id, q, candidates);
    return { entry: { source: a.id, status: "found", detail: `${candidates.length} kandidat` }, candidates };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    return { entry: { source: a.id, status: "error", detail: msg }, candidates: [] };
  }
};

export const resolveLyrics = async (q: Query, adapters: Adapter[], options: ResolveOptions = {}): Promise<SearchResult> => {
  const opts = { timeoutMs: options.timeoutMs ?? 5000, cache: options.cache ?? createCache() };
  const settled = await Promise.all(adapters.map((a) => runAdapter(a, q, opts)));

  const statuses: StatusEntry[] = settled.map((s) => s.entry);
  const flat: ScoredCandidate[] = [];
  settled.forEach((s, i) => {
    const priority = adapters[i].priority;
    for (const c of s.candidates) flat.push(scoreCandidate(c, q, priority));
  });

  const ranked = rank(flat);
  const minScore = options.minScore ?? 0.45;
  const selected = ranked.find((c) => c.score >= minScore);

  return { query: q, candidates: ranked, statuses, selected };
};