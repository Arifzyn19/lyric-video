// Endpoint Hono untuk resolver lirik.
import { Hono } from "hono";
import { resolveLyrics } from "./resolver";
import type { Adapter, Candidate, Query } from "./resolver/types";
import { lrclibAdapter } from "./resolver/adapters/lrclib";
import { youtubeSubtitleAdapter } from "./resolver/adapters/youtube-subtitle";
import { youtubeMusicAdapter } from "./resolver/adapters/youtube-music";
import { betterLyricsAdapter, simpMusicAdapter, paxsenixAdapter } from "./resolver/adapters/optional";

export const buildAdapters = (flags: Record<string, boolean> = {}): Adapter[] => [
  lrclibAdapter(flags.lrclib ?? true),
  youtubeSubtitleAdapter(flags.youtubeSubtitle ?? true),
  youtubeMusicAdapter(flags.youtubeMusic ?? true),
  betterLyricsAdapter(flags.betterLyrics ?? false),
  simpMusicAdapter(flags.simpMusic ?? false),
  paxsenixAdapter(flags.paxsenix ?? false),
];

const parseQuery = (b: Record<string, unknown>): Query => ({
  title: typeof b.title === "string" ? b.title : undefined,
  artist: typeof b.artist === "string" ? b.artist : undefined,
  album: typeof b.album === "string" ? b.album : undefined,
  duration: typeof b.duration === "number" ? b.duration : undefined,
  youtubeUrl: typeof b.youtubeUrl === "string" ? b.youtubeUrl : undefined,
});

export const api = new Hono();

// Pencarian: kembalikan kandidat + status per sumber (untuk UI "Sumber lirik").
api.post("/lyrics/search", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const q = parseQuery(body as Record<string, unknown>);
  if (!q.title && !q.youtubeUrl) return c.json({ error: "title atau youtubeUrl wajib" }, 400);
  const flags = (body as Record<string, unknown>).adapters as Record<string, boolean> | undefined;
  const result = await resolveLyrics(q, buildAdapters(flags));
  return c.json(result);
});

// Pilih satu kandidat berdasarkan id (source + index) — dipakai user / langkah timeline.
api.post("/lyrics/select", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const q = parseQuery(body);
  const source = typeof body.source === "string" ? body.source : undefined;
  const index = typeof body.index === "number" ? body.index : 0;
  if (!q.title && !q.youtubeUrl) return c.json({ error: "query wajib" }, 400);
  const result = await resolveLyrics(q, buildAdapters());
  const matches = result.candidates.filter((x) => x.source === source);
  const picked: Candidate | undefined = matches[index] ?? result.selected;
  if (!picked) return c.json({ error: "tidak ada kandidat dipilih" }, 404);
  return c.json({ selected: picked });
});

export default api;