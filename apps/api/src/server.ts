// Bootstrap API: gabungkan resolver, codegen, media, render + hardening.
import { Hono, type Context } from "hono";
import { api as lyricsApi } from "./index";
import buildMedia from "./media/routes";
import buildRender from "./render/routes";
import { loadEnv } from "./hardening/env";
import { createRateLimiter } from "./hardening/ratelimit";
import { corsAllowed, corsHeaders, securityHeaders } from "./hardening/headers";
import { createLogger } from "./hardening/logger";

export const buildServer = () => {
  const env = loadEnv();
  const log = createLogger();
  const searchLimiter = createRateLimiter({ windowMs: 60000, limit: env.rateSearchPerMin });
  const jobLimiter = createRateLimiter({ windowMs: 60000, limit: env.rateJobPerMin });

  const app = new Hono();

  // header keamanan + CORS ketat
  app.use("*", async (c, next) => {
    const origin = c.req.header("origin");
    if (!corsAllowed(origin, env.corsOrigins)) return c.json({ error: "origin ditolak" }, 403);
    for (const [k, v] of Object.entries(corsHeaders(origin, env.corsOrigins))) c.header(k, v);
    for (const [k, v] of Object.entries(securityHeaders())) c.header(k, v);
    await next();
  });

  const ip = (c: Context) => c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

  // rate limit
  app.use("/lyrics/*", async (c, next) => {
    const d = searchLimiter.check(ip(c));
    if (!d.ok) return c.json({ error: "terlalu banyak permintaan" }, 429, { "retry-after": String(d.retryAfterSec) });
    await next();
  });
  app.use("/render", async (c, next) => {
    if (c.req.method !== "POST") return next();
    const d = jobLimiter.check(ip(c));
    if (!d.ok) return c.json({ error: "terlalu banyak job" }, 429, { "retry-after": String(d.retryAfterSec) });
    await next();
  });

  app.get("/health", (c) => c.json({ ok: true, publicMode: env.publicMode }));

  app.route("/", lyricsApi);
  const media = buildMedia(env.mediaRoot);
  app.route("/", media.app);
  const render = buildRender({
    videoRoot: process.env.VIDEO_ROOT ?? "./packages/video",
    workDir: env.workDir,
    storeDir: env.storeDir,
    bundleDir: env.bundleDir,
    cores: Number(process.env.CORES ?? 1),
    chromiumPath: env.chromiumPath,
    limits: { maxDuration: env.maxDuration, maxConcurrency: env.maxConcurrency, jobTimeoutMs: 30 * 60 * 1000, retentionMs: env.retentionMs },
  });
  app.route("/", render.app);

  app.onError((e, c) => {
    log.error("unhandled", { msg: e.message });
    return c.json({ error: "internal" }, 500);
  });

  return { app, env, log, render };
};

if (import.meta.main) {
  const { app, env, render } = buildServer();
  await render.worker.init();
  console.log(`API listening on :${env.apiPort}`);
  Bun.serve({ port: env.apiPort, hostname: process.env.API_HOST ?? "127.0.0.1", fetch: app.fetch });
}