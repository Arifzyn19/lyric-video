// Adapter opsional — masing-masing dapat dimatikan. Bila endpoint tak tersedia,
// adapter mengembalikan kosong (tidak melempar), sehingga tidak merusak yang lain.
import type { Adapter, Candidate, Query } from "../types";
import { parseAny } from "../parse";

const fetchText = async (url: string, signal?: AbortSignal): Promise<string> => {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
};

export const betterLyricsAdapter = (enabled = false, base = "https://better-lyrics.example/api"): Adapter => ({
  id: "better-lyrics",
  priority: 40,
  enabled,
  async search(q: Query, signal?: AbortSignal): Promise<Candidate[]> {
    try {
      const params = new URLSearchParams();
      if (q.title) params.set("q", q.title);
      if (q.artist) params.set("artist", q.artist);
      const text = await fetchText(`${base}/search?${params}`, signal);
      const c = parseAny(text, "better-lyrics");
      return c.lines.length ? [c] : [];
    } catch {
      return [];
    }
  },
});

export const simpMusicAdapter = (enabled = false, base = "https://simp-music.example/api"): Adapter => ({
  id: "simpmusic",
  priority: 50,
  enabled,
  async search(q: Query, signal?: AbortSignal): Promise<Candidate[]> {
    try {
      const params = new URLSearchParams();
      if (q.title) params.set("title", q.title);
      if (q.artist) params.set("artist", q.artist);
      const text = await fetchText(`${base}/lyrics?${params}`, signal);
      const c = parseAny(text, "simpmusic");
      return c.lines.length ? [c] : [];
    } catch {
      return [];
    }
  },
});

export const paxsenixAdapter = (enabled = false, base = "https://paxsenix.example/api"): Adapter => ({
  id: "paxsenix",
  priority: 60,
  enabled,
  async search(q: Query, signal?: AbortSignal): Promise<Candidate[]> {
    try {
      const params = new URLSearchParams();
      if (q.title) params.set("title", q.title);
      if (q.artist) params.set("artist", q.artist);
      const text = await fetchText(`${base}/lyric?${params}`, signal);
      const c = parseAny(text, "paxsenix");
      return c.lines.length ? [c] : [];
    } catch {
      return [];
    }
  },
});