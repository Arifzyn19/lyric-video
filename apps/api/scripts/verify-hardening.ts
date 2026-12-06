// Verifikasi hardening: rate limit, env, CORS/header, logger redaksi, health.
// Pakai: bun run scripts/verify-hardening.ts
import { createRateLimiter } from "../src/hardening/ratelimit";
import { loadEnv } from "../src/hardening/env";
import { corsAllowed, corsHeaders, securityHeaders } from "../src/hardening/headers";
import { createLogger } from "../src/hardening/logger";
import { evaluateHealth, isOutdated } from "../src/hardening/health";

let failed = 0;
const ok = (c: boolean, m: string) => {
  console.log(`  ${c ? "ok " : "FAIL"} ${m}`);
  if (!c) failed++;
};

// rate limit: jendela tetap
let t = 1000;
const rl = createRateLimiter({ windowMs: 1000, limit: 3 }, () => t);
ok(rl.check("ip").ok && rl.check("ip").ok && rl.check("ip").ok, "rate: 3 pertama lolos");
const blocked = rl.check("ip");
ok(!blocked.ok && blocked.retryAfterSec >= 1, "rate: ke-4 ditolak + retryAfter");
t += 1000;
ok(rl.check("ip").ok, "rate: reset setelah jendela");
rl.sweep();

// env default aman + clamp
const env = loadEnv({});
ok(env.apiPort === 3001 && env.maxDuration === 120 && env.maxConcurrency === 1, "env: default aman");
ok(loadEnv({ MAX_DURATION: "-5", API_PORT: "abc" }).maxDuration === 120, "env: nilai invalid -> default");
ok(loadEnv({ CORS_ORIGINS: "https://a.com, https://b.com" }).corsOrigins.length === 2, "env: parse cors");

// CORS + header
ok(corsAllowed("https://web.com", ["https://web.com"]), "cors: origin diizinkan");
ok(!corsAllowed("https://evil.com", ["https://web.com"]), "cors: origin asing ditolak");
ok(corsAllowed(undefined, []), "cors: non-browser lolos");
ok((corsHeaders("https://evil.com", ["https://web.com"]) as Record<string, string>)["access-control-allow-origin"] === undefined, "cors: header kosong utk asing");
ok(securityHeaders()["x-frame-options"] === "DENY", "header: keamanan ada");

// logger redaksi
let line = "";
const log = createLogger((l) => (line = l), () => 0);
log.info("search", { query: "rahasia", lyrics: ["a"], duration: 12 });
const parsed = JSON.parse(line);
ok(parsed.query === "[redacted]" && parsed.lyrics === "[redacted]" && parsed.duration === 12, "logger: redaksi lirik/query, durasi tetap");

// health & versi
ok(evaluateHealth({ chromium: true, ffmpeg: true, ytdlp: true }).ok, "health: semua ada -> ok");
ok(!evaluateHealth({ chromium: true, ffmpeg: false, ytdlp: true }).ok, "health: ffmpeg hilang -> tidak ok");
ok(isOutdated("2024.01.01", "2024.06.01"), "versi: usang terdeteksi");
ok(!isOutdated("2024.06.01", "2024.06.01"), "versi: sama -> tidak usang");

console.log(failed === 0 ? "\nSEMUA LULUS" : `\n${failed} GAGAL`);
process.exit(failed === 0 ? 0 : 1);