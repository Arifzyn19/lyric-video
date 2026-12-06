// Aturan render murni: batas, preset, ETA, status, retensi. Tanpa dependensi.

export type JobStatus = "queued" | "preparing" | "rendering" | "encoding" | "done" | "failed" | "expired";

export type QualityPreset = "fast" | "full";

export type RenderLimits = {
  maxDuration: number; // detik
  maxConcurrency: number; // job paralel
  jobTimeoutMs: number;
  retentionMs: number;
};

export const DEFAULT_LIMITS: RenderLimits = {
  maxDuration: 120,
  maxConcurrency: 1,
  jobTimeoutMs: 30 * 60 * 1000,
  retentionMs: 24 * 60 * 60 * 1000,
};

/** Resolusi/fps per preset. */
export const presetSpec = (p: QualityPreset): { fps: number; width: number; height: number } =>
  p === "fast" ? { fps: 30, width: 540, height: 960 } : { fps: 60, width: 1080, height: 1920 };

export type RejectReason = { code: string; message: string };

/** Tolak config di luar batas (durasi/dimensi). */
export const checkLimits = (
  durationSec: number,
  p: QualityPreset,
  lim: RenderLimits = DEFAULT_LIMITS,
): RejectReason | undefined => {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return { code: "BAD_DURATION", message: "durasi tidak valid" };
  if (durationSec > lim.maxDuration) return { code: "TOO_LONG", message: `durasi melebihi ${lim.maxDuration}s` };
  const s = presetSpec(p);
  if (s.width * s.height > 1920 * 1080) return { code: "TOO_BIG", message: "resolusi terlalu besar" };
  return undefined;
};

/** ETA kasar dari sisa frame & laju render (frame/detik). */
export const etaSeconds = (renderedFrames: number, totalFrames: number, fpsRender: number): number => {
  const remain = Math.max(0, totalFrames - renderedFrames);
  if (fpsRender <= 0) return 0;
  return remain / fpsRender;
};

export type ProgressInput = { status: JobStatus; renderedFrames: number; totalFrames: number; fpsRender: number };

/** Progress 0..1 + ETA. */
export const progressOf = (i: ProgressInput): { percent: number; etaSec: number } => {
  if (i.status === "done") return { percent: 1, etaSec: 0 };
  if (i.status === "failed" || i.status === "expired") return { percent: 0, etaSec: 0 };
  const pct = i.totalFrames > 0 ? Math.min(1, i.renderedFrames / i.totalFrames) : 0;
  return { percent: pct, etaSec: etaSeconds(i.renderedFrames, i.totalFrames, i.fpsRender) };
};

/** Status boleh berpindah (mesin antrian). */
const NEXT: Record<JobStatus, JobStatus[]> = {
  queued: ["preparing", "failed", "expired"],
  preparing: ["rendering", "failed", "expired"],
  rendering: ["encoding", "failed", "expired"],
  encoding: ["done", "failed", "expired"],
  done: [],
  failed: ["queued"], // retry
  expired: [],
};

export const canTransition = (from: JobStatus, to: JobStatus): boolean => (NEXT[from] ?? []).includes(to);

/** Posisi antrian (1-based) di antara job queued. */
export const queuePosition = (jobId: string, queuedOrder: string[]): number => {
  const i = queuedOrder.indexOf(jobId);
  return i < 0 ? 0 : i + 1;
};

/** Apakah job kedaluwarsa (retensi). */
export const isExpired = (createdAt: number, now: number, lim: RenderLimits = DEFAULT_LIMITS): boolean =>
  now - createdAt > lim.retentionMs;

/** Cap concurrency ke jumlah core. */
export const effectiveConcurrency = (cores: number, lim: RenderLimits = DEFAULT_LIMITS): number =>
  Math.max(1, Math.min(lim.maxConcurrency, Math.floor(cores) || 1));