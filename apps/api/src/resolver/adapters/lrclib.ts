// Adapter LrcLib — API publik terdokumentasi. Wajib.
import type { Adapter, Candidate, Query } from "../types";
import { parseLrc } from "../parse";

const BASE = "https://lrclib.net/api";

const toCandidate = (j: Record<string, unknown>): Candidate => {
  const synced = typeof j.syncedLyrics === "string" && j.syncedLyrics.trim();
  const plain = typeof j.plainLyrics === "string" ? j.plainLyrics : "";
  const text = synced || plain;
  const c = parseLrc(text, "lrclib");
  return {
    ...c,
    sync: synced ? "line" : "plain",
    duration: typeof j.duration === "number" ? j.duration : undefined,
    title: typeof j.trackName === "string" ? j.trackName : undefined,
    artist: typeof j.artistName === "string" ? j.artistName : undefined,
  };
};

export const lrclibAdapter = (enabled = true): Adapter => ({
  id: "lrclib",
  priority: 10,
  enabled,
  async search(q: Query, signal?: AbortSignal): Promise<Candidate[]> {
    const params = new URLSearchParams();
    if (q.title) params.set("track_name", q.title);
    if (q.artist) params.set("artist_name", q.artist);
    if (q.album) params.set("album_name", q.album);
    if (q.duration) params.set("duration", String(Math.round(q.duration)));
    const res = await fetch(`${BASE}/search?${params}`, { signal });
    if (!res.ok) return [];
    const arr = (await res.json()) as Record<string, unknown>[];
    return arr.map(toCandidate).filter((c) => c.lines.length > 0);
  },
});