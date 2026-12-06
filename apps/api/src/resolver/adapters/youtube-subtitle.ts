// Adapter YouTube Subtitle via yt-dlp (subtitle manual + otomatis). Wajib.
import type { Adapter, Candidate, Query } from "../types";
import { parseSubtitles } from "../parse";

const run = async (args: string[], signal?: AbortSignal): Promise<string> => {
  const proc = Bun.spawn(["yt-dlp", ...args], { stdout: "pipe", stderr: "pipe", signal });
  const out = await new Response(proc.stdout).text();
  const err = await new Response(proc.stderr).text();
  const code = await proc.exited;
  if (code !== 0) throw new Error(`yt-dlp gagal: ${err.slice(0, 200)}`);
  return out;
};

export const youtubeSubtitleAdapter = (enabled = true): Adapter => ({
  id: "youtube-subtitle",
  priority: 20,
  enabled,
  async search(q: Query, signal?: AbortSignal): Promise<Candidate[]> {
    if (!q.youtubeUrl) return [];
    // daftar subtitle yang tersedia
    const list = await run(["--list-subs", "--print", "%(id)s", q.youtubeUrl], signal).catch(() => "");
    void list;
    // coba unduh subtitle manual lalu otomatis (json3 -> teks via --convert subs)
    const manual = await run(
      ["--skip-download", "--write-subs", "--sub-langs", "en.*,id.*", "--sub-format", "vtt", "--print", "%(subtitle)s", q.youtubeUrl],
      signal,
    ).catch(() => "");
    const auto = await run(
      ["--skip-download", "--write-auto-subs", "--sub-langs", "en.*,id.*", "--sub-format", "vtt", "--print", "%(automatic_captions)s", q.youtubeUrl],
      signal,
    ).catch(() => "");
    const text = manual || auto;
    if (!text.trim()) return [];
    const c = parseSubtitles(text, "youtube-subtitle");
    return c.lines.length ? [c] : [];
  },
});