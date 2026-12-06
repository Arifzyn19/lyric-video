// Verifikasi media (murni): URL, rentang, blokir, cleanup, validasi upload.
// Pakai: bun run scripts/verify-media.ts
import {
  isAllowedUrl,
  assertAllowedUrl,
  videoId,
  extractUrl,
  rangeDuration,
  detectBlock,
  cleanupExpired,
  jobFileName,
  MediaError,
} from "../src/media/util";
import { validateUpload, MAX_UPLOAD_MB } from "../src/media/upload";

let failed = 0;
const ok = (c: boolean, m: string) => {
  console.log(`  ${c ? "ok " : "FAIL"} ${m}`);
  if (!c) failed++;
};
const throwsCode = (fn: () => unknown, code: string, m: string) => {
  try {
    fn();
    ok(false, `${m} (tidak melempar)`);
  } catch (e) {
    ok(e instanceof MediaError && e.code === code, `${m} (dapat ${(e as MediaError).code})`);
  }
};

// --- URL ---
ok(isAllowedUrl("https://www.youtube.com/watch?v=abc"), "URL: youtube diizinkan");
ok(isAllowedUrl("https://youtu.be/abc"), "URL: youtu.be diizinkan");
ok(!isAllowedUrl("https://evil.com/watch?v=abc"), "URL: domain lain ditolak");
ok(!isAllowedUrl("ftp://youtube.com/x"), "URL: protokol non-http ditolak");
ok(!isAllowedUrl("bukan url"), "URL: teks acak ditolak");
ok(videoId("https://youtu.be/ID123") === "ID123", "URL: id dari youtu.be");
ok(videoId("https://www.youtube.com/watch?v=ID456") === "ID456", "URL: id dari watch?v=");
ok(extractUrl("lihat https://youtu.be/zzz di sini") === "https://youtu.be/zzz", "URL: ekstrak dari teks");
throwsCode(() => assertAllowedUrl("https://evil.com/x"), "BAD_URL", "URL: assert menolak domain asing");

// --- Rentang ---
const r = rangeDuration(10, 40, 4, 120);
ok(r.duration === 34, `Rentang: durasi = klip+outro (${r.duration})`);
throwsCode(() => rangeDuration(40, 10, 4, 120), "BAD_RANGE", "Rentang: end<=start ditolak");
throwsCode(() => rangeDuration(0, 200, 4, 120), "TOO_LONG", "Rentang: melebihi maks ditolak");

// --- Blokir ---
ok(detectBlock("ERROR: Sign in to confirm you're not a bot")?.code === "BOT_CHECK", "Blokir: bot check");
ok(detectBlock("This video is private")?.code === "UNAVAILABLE", "Blokir: private");
ok(detectBlock("HTTP Error 403: Forbidden")?.code === "FORBIDDEN", "Blokir: 403");
ok(detectBlock("all good") === undefined, "Blokir: teks normal = undefined");
ok(detectBlock("Sign in to confirm you're not a bot")?.needsUpload === true, "Blokir: needsUpload true");

// --- Cleanup ---
const now = 1000;
const entries = [
  { path: "a", expires: 500 },
  { path: "b", expires: 2000 },
  { path: "c", expires: 1000 },
];
ok(JSON.stringify(cleanupExpired(entries, now)) === JSON.stringify(["a", "c"]), "Cleanup: buang yang kedaluwarsa");

// --- Nama file aman ---
ok(jobFileName("job/../x", "mp3") === "jobx.mp3", "JobFile: sanitasi id+ext");

// --- Validasi upload ---
ok(validateUpload({ name: "a.mp3", size: 1000 }) === "mp3", "Upload: mp3 valid");
throwsCode(() => validateUpload({ name: "a.exe", size: 1000 }), "BAD_TYPE", "Upload: tipe ditolak");
throwsCode(() => validateUpload({ name: "a.mp3", size: 0 }), "EMPTY", "Upload: kosong ditolak");
throwsCode(() => validateUpload({ name: "a.mp3", size: (MAX_UPLOAD_MB + 1) * 1024 * 1024 }), "TOO_BIG", "Upload: terlalu besar");

console.log(failed === 0 ? "\nSEMUA LULUS" : `\n${failed} GAGAL`);
process.exit(failed === 0 ? 0 : 1);