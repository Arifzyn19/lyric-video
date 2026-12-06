// Adapter YouTube Music via yt-dlp (metadata + subtitle bila ada). Wajib.
import type { Adapter, Candidate, Query } from "../types";
import { parseSubtitles } from "../parse";

const run = async (args: string[], signal?: AbortSignal): Promise<string> => {
  const proc = Bun.spawn(["yt-dlp", ...args], { stdout: "pipe", stderr: "pipe", signal });
  const out = await new Response(proc.stdout).text();
  const code = await proc.exited;
  if (code !== 0) throw new Error("yt-dlp gagal");
  return out;
};

export const youtubeMusicAdapter = (enabled = true): Adapter => ({
  id: "youtube-music",
  priority: 30,
  enabled,
  async search(q: Query, signal?: AbortSignal): Promise<Candidate[]> {
    const url = q.youtubeUrl ?? (q.title ? `ytsearch1:${q.artist ? q.artist + " " : ""}${q.title}` : undefined);
    if (!url) return [];
    const meta = await run(["--skip-download", "--print", "%(duration)s\t%(title)s\t%(uploader)s", url], signal).catch(() => "");
    const [dur, title, artist] = meta.split("\t");
    const text = await run(
      ["--skip-download", "--write-auto-subs", "--sub-langs", "en.*,id.*", "--sub-format", "vtt", "--print", "%(automatic_captions)s", url],
      signal,
    ).catch(() => "");
    if (!text.trim()) return [];
    const c = parseSubtitles(text, "youtube-music");
    return [
      {
        ...c,
        duration: dur ? Number(dur) : undefined,
        title: title || q.title,
        artist: artist || q.artist,
      },
    ];
  },
});