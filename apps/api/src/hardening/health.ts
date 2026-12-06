// Health check: evaluasi ketersediaan dependensi eksternal (murni),
// + versi yt-dlp untuk mendeteksi usang.
export type Deps = { chromium: boolean; ffmpeg: boolean; ytdlp: boolean };
export type Health = { ok: boolean; checks: Deps; ytdlpOutdated?: boolean };

export const evaluateHealth = (d: Deps, ytdlpOutdated = false): Health => ({
  ok: d.chromium && d.ffmpeg && d.ytdlp,
  checks: d,
  ytdlpOutdated,
});

/** Bandingkan versi semver sederhana "a.b.c" -> true bila local < latest. */
export const isOutdated = (local: string, latest: string): boolean => {
  const p = (s: string) => s.replace(/[^\d.]/g, "").split(".").map((n) => Number(n) || 0);
  const [a, b] = [p(local), p(latest)];
  for (let i = 0; i < 3; i++) {
    if ((b[i] ?? 0) > (a[i] ?? 0)) return true;
    if ((b[i] ?? 0) < (a[i] ?? 0)) return false;
  }
  return false;
};