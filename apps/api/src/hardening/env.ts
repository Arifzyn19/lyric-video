// Konfigurasi via env dengan default aman. Tidak menyimpan/mencetak secret.
export type AppEnv = {
  apiPort: number;
  apiBase: string;
  mediaRoot: string;
  workDir: string;
  storeDir: string;
  bundleDir: string;
  maxDuration: number;
  maxUploadMb: number;
  maxConcurrency: number;
  retentionMs: number;
  rateSearchPerMin: number;
  rateJobPerMin: number;
  corsOrigins: string[]; // allowlist origin web
  ytdlpCookies?: string;
  ytdlpProxy?: string;
  chromiumPath?: string;
  remotionGl: string;
  publicMode: boolean; // bila true, hanya audio unggahan (tanpa unduh YouTube)
};

const int = (v: string | undefined, d: number, min = 0): number => {
  const n = v != null ? Number(v) : d;
  return Number.isFinite(n) && n >= min ? Math.floor(n) : d;
};

export const loadEnv = (e: Record<string, string | undefined> = process.env): AppEnv => ({
  apiPort: int(e.API_PORT, 3001, 1),
  apiBase: e.API_BASE ?? "http://localhost:3001",
  mediaRoot: e.MEDIA_ROOT ?? "./.media",
  workDir: e.WORK_DIR ?? "./.work",
  storeDir: e.STORE_DIR ?? "./.store",
  bundleDir: e.BUNDLE_DIR ?? "./.bundle",
  maxDuration: int(e.MAX_DURATION, 120, 1),
  maxUploadMb: int(e.MAX_UPLOAD_MB, 100, 1),
  maxConcurrency: int(e.MAX_CONCURRENCY, 1, 1),
  retentionMs: int(e.RETENTION_MS, 24 * 60 * 60 * 1000, 1000),
  rateSearchPerMin: int(e.RATE_SEARCH_PER_MIN, 20, 0),
  rateJobPerMin: int(e.RATE_JOB_PER_MIN, 5, 0),
  corsOrigins: (e.CORS_ORIGINS ?? "http://localhost:3000").split(",").map((s) => s.trim()).filter(Boolean),
  ytdlpCookies: e.YTDLP_COOKIES || undefined,
  ytdlpProxy: e.YTDLP_PROXY || undefined,
  chromiumPath: e.CHROMIUM_PATH || undefined,
  remotionGl: e.REMOTION_GL ?? "swiftshader",
  publicMode: (e.PUBLIC_MODE ?? "false").toLowerCase() === "true",
});