// Endpoint media. Upload multipart diteruskan ke service (job berjalan async).
import { Hono } from "hono";
import { createStore } from "./store";
import { createMediaService } from "./service";
import { MediaError } from "./util";

export const buildMedia = (root = process.env.MEDIA_ROOT ?? "./.media") => {
  const store = createStore({ root });
  const service = createMediaService(store, {
    outro: Number(process.env.OUTRO_SECONDS ?? 4),
    maxDuration: Number(process.env.MAX_DURATION ?? 120),
  });
  const app = new Hono();

  app.get("/media/job/:id", (c) => {
    const job = service.get(c.req.param("id"));
    if (!job) return c.json({ error: "job tidak ditemukan" }, 404);
    return c.json(job);
  });

  app.post("/media/meta", async (c) => {
    const b = (await c.req.json().catch(() => ({}))) as { url?: string };
    if (!b.url) return c.json({ error: "url wajib" }, 400);
    try {
      return c.json(await service.meta(b.url));
    } catch (e) {
      const err = e instanceof MediaError ? e : new MediaError("UNKNOWN", String(e));
      return c.json({ error: err.code, message: err.message, needsUpload: !!err.needsUpload }, 422);
    }
  });

  app.post("/media/search", async (c) => {
    const b = (await c.req.json().catch(() => ({}))) as { query?: string; duration?: number };
    if (!b.query) return c.json({ error: "query wajib" }, 400);
    return c.json({ hits: await service.search(b.query, b.duration) });
  });

  app.post("/media/from-url", async (c) => {
    const b = (await c.req.json().catch(() => ({}))) as { jobId?: string; url?: string; start?: number; end?: number };
    if (!b.jobId || !b.url || b.start == null || b.end == null) return c.json({ error: "jobId, url, start, end wajib" }, 400);
    const job = await service.fromUrl(b.jobId, b.url, b.start, b.end);
    return c.json(job, job.status === "error" ? 422 : 200);
  });

  app.post("/media/upload", async (c) => {
    const form = await c.req.formData().catch(() => null);
    if (!form) return c.json({ error: "form wajib" }, 400);
    const file = form.get("file");
    const jobId = String(form.get("jobId") ?? "");
    const start = Number(form.get("start"));
    const end = Number(form.get("end"));
    if (!(file instanceof File) || !jobId || !Number.isFinite(start) || !Number.isFinite(end)) {
      return c.json({ error: "file, jobId, start, end wajib" }, 400);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const job = await service.fromUpload(jobId, { name: file.name, size: file.size, type: file.type }, bytes, start, end);
    return c.json(job, job.status === "error" ? 422 : 200);
  });

  return { app, service, store };
};

export default buildMedia;