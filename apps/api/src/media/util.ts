// Utilitas media murni: validasi, rentang, durasi, deteksi blokir. Tanpa dependensi.

export class MediaError extends Error {
  code: string;
  needsUpload?: boolean;
  constructor(code: string, message: string, needsUpload = false) {
    super(message);
    this.code = code;
    this.needsUpload = needsUpload;
  }
}

const ALLOWED = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "music.youtube.com"]);

/** Pull URL dari teks (untuk mendeteksi link di deskripsi). */
export const extractUrl = (text: string): string | undefined => {
  const m = text.match(/https?:\/\/[^\s]+/);
  return m?.[0];
};

/** Validasi URL hanya ke domain YouTube yang diizinkan. */
export const isAllowedUrl = (raw: string): boolean => {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    return ALLOWED.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
};

export const assertAllowedUrl = (raw: string) => {
  if (!isAllowedUrl(raw)) throw new MediaError("BAD_URL", "URL tidak diizinkan");
  return new URL(raw);
};

/** Video id dari URL YouTube. */
export const videoId = (raw: string): string | undefined => {
  const u = assertAllowedUrl(raw);
  if (u.hostname.toLowerCase() === "youtu.be") return u.pathname.slice(1) || undefined;
  return u.searchParams.get("v") ?? undefined;
};

export type Range = { start: number; end: number; duration: number };

/** Hitung durasi klip dari rentang lirik + durasi outro. */
export const rangeDuration = (start: number, end: number, outro: number, max: number): Range => {
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) {
    throw new MediaError("BAD_RANGE", "rentang tidak valid");
  }
  const clip = end - start;
  const duration = clip + outro;
  if (duration > max) throw new MediaError("TOO_LONG", `durasi ${duration.toFixed(1)}s melebihi maks ${max}s`);
  return { start, end, duration };
};

const BLOCK_PATTERNS: [RegExp, string][] = [
  [/sign in to confirm|confirm you.re not a bot|not a bot/i, "BOT_CHECK"],
  [/members?[- ]only|sign in to confirm your age|age[- ]restricted/i, "AGE_OR_MEMBERS"],
  [/video unavailable|private video|this video is private/i, "UNAVAILABLE"],
  [/terminated|no longer available|removed by the uploader/i, "UNAVAILABLE"],
  [/http ?403|forbidden/i, "FORBIDDEN"],
  [/unable to extract|failed to extract/i, "EXTRACT_FAIL"],
  [/timed? ?out|timeout/i, "TIMEOUT"],
];

/** Deteksi pesan blokir -> error terstruktur yang memicu tawaran upload. */
export const detectBlock = (stderr: string): MediaError | undefined => {
  for (const [re, code] of BLOCK_PATTERNS) {
    if (re.test(stderr)) return new MediaError(code, `yt-dlp: ${code}`, true);
  }
  return undefined;
};

export type CleanupEntry = { path: string; expires: number };

/** Buang entri kedaluwarsa; kembalikan path yang harus dihapus. */
export const cleanupExpired = (entries: CleanupEntry[], now: number): string[] =>
  entries.filter((e) => e.expires <= now).map((e) => e.path);

/** Nama file kerja aman dari jobId + ext (tanpa input path sembarang). */
export const jobFileName = (jobId: string, ext: string): string => {
  const safeId = jobId.replace(/[^A-Za-z0-9_-]/g, "");
  const safeExt = ext.replace(/[^A-Za-z0-9]/g, "");
  return `${safeId}.${safeExt}`;
};