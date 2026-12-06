// Wrapper yt-dlp / ffprobe. Selalu argumen terpisah (tanpa shell), timeout,
// dukungan cookies & proxy via env. Tidak dirakit dari input user.
import { MediaError, detectBlock } from "./util";

export type YtdlpOptions = {
  cookiesFile?: string; // override env YTDLP_COOKIES
  proxy?: string; // override env YTDLP_PROXY
  timeoutMs?: number;
};

const envOpts = (o: YtdlpOptions = {}): string[] => {
  const args: string[] = [];
  const cookies = o.cookiesFile ?? process.env.YTDLP_COOKIES;
  const proxy = o.proxy ?? process.env.YTDLP_PROXY;
  if (cookies) args.push("--cookies", cookies);
  if (proxy) args.push("--proxy", proxy);
  return args;
};

const run = async (bin: string, args: string[], timeoutMs: number): Promise<{ code: number; stdout: string; stderr: string }> => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const proc = Bun.spawn([bin, ...args], { stdout: "pipe", stderr: "pipe", signal: ctrl.signal });
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    return { code, stdout, stderr };
  } finally {
    clearTimeout(timer);
  }
};

export type Meta = {
  id?: string;
  title?: string;
  artist?: string;
  duration?: number;
  thumbnail?: string;
};

/** Metadata tanpa mengunduh media. */
export const fetchMeta = async (url: string, o: YtdlpOptions = {}): Promise<Meta> => {
  const args = ["--skip-download", "--print", "%(id)s\t%(title)s\t%(uploader)s\t%(duration)s\t%(thumbnail)s", ...envOpts(o), url];
  const r = await run("yt-dlp", args, o.timeoutMs ?? 20000);
  if (r.code !== 0) throw detectBlock(r.stderr) ?? new MediaError("YTDLP_FAIL", r.stderr.slice(0, 200));
  const [id, title, artist, duration, thumbnail] = r.stdout.trim().split("\t");
  return { id, title, artist, duration: duration ? Number(duration) : undefined, thumbnail };
};

export type SearchHit = Meta & { url: string; viewCount?: number };

/** Pencarian video dari judul/artis (maks 8 hasil), tanpa unduh. */
export const searchVideos = async (query: string, o: YtdlpOptions = {}): Promise<SearchHit[]> => {
  const args = [
    "--skip-download",
    "--flat-playlist",
    "--print",
    "%(id)s\t%(title)s\t%(uploader)s\t%(duration)s\t%(view_count)s\t%(webpage_url)s",
    ...envOpts(o),
    `ytsearch8:${query}`,
  ];
  const r = await run("yt-dlp", args, o.timeoutMs ?? 25000);
  if (r.code !== 0) throw detectBlock(r.stderr) ?? new MediaError("YTDLP_FAIL", r.stderr.slice(0, 200));
  return r.stdout
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [id, title, artist, duration, viewCount, url] = line.split("\t");
      return {
        id,
        title,
        artist,
        duration: duration ? Number(duration) : undefined,
        viewCount: viewCount ? Number(viewCount) : undefined,
        url: url || `https://www.youtube.com/watch?v=${id}`,
      };
    });
};

/** Unduh audio terbaik ke path tujuan. Batasi ukuran via --max-filesize. */
export const downloadAudio = async (url: string, dest: string, o: YtdlpOptions & { maxFilesizeMb?: number } = {}): Promise<void> => {
  const args = [
    "-f",
    "bestaudio/best",
    "--no-playlist",
    "--max-filesize",
    String((o.maxFilesizeMb ?? 60) * 1024 * 1024),
    "-o",
    dest,
    ...envOpts(o),
    url,
  ];
  const r = await run("yt-dlp", args, o.timeoutMs ?? 180000);
  if (r.code !== 0) throw detectBlock(r.stderr) ?? new MediaError("YTDLP_FAIL", r.stderr.slice(0, 200));
};

/** Durasi audio via ffprobe (detik). */
export const probeDuration = async (path: string): Promise<number> => {
  const r = await run(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path],
    20000,
  );
  if (r.code !== 0) throw new MediaError("PROBE_FAIL", r.stderr.slice(0, 200));
  const d = Number(r.stdout.trim());
  if (!Number.isFinite(d) || d <= 0) throw new MediaError("PROBE_FAIL", "durasi tidak valid");
  return d;
};