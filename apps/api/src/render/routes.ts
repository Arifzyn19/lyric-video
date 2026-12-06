// Endpoint render + SSE progres. Render dijalankan worker (proses terpisah).
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { createWorker, type WorkerOptions } from "./worker";
import type { QualityPreset } from "./rules";

export const buildRender = (opts: WorkerOptions) => {
  const worker = createWorker(opts);
  const app = new Hono();

  app.get("/render", (c) => c.json({ jobs: worker.store.list() }));

  app.post("/render", async (c) => {
    const b = (await c.req.json().catch(() => ({}))) as { id?: string; config?: unknown; preset?: QualityPreset };
    if (!b.id || !b.config) return c.json({ error: "id dan config wajib" }, 400);
    const preset: QualityPreset = b.preset === "fast" ? "fast" : "full";
    const res = await worker.submit(b.id, b.config, preset);
    if ("error" in res) return c.json(res, 422);
    return c.json(res, 202);
  });

  app.get("/render/:id", (c) => {
    const j = worker.store.get(c.req.param("id"));
    if (!j) return c.json({ error: "job tidak ditemukan" }, 404);
    return c.json(j);
  });

  app.post("/render/:id/cancel", async (c) => {
    const id = c.req.param("id");
    if (!worker.store.get(id)) return c.json({ error: "job tidak ditemukan" }, 404);
    await worker.cancel(id);
    return c.json(worker.store.get(id));
  });

  // SSE: kirim status job sampai selesai/gagal/expired.
  app.get("/render/:id/events", (c) => {
    const id = c.req.param("id");
    return streamSSE(c, async (stream) => {
      let last = "";
      while (true) {
        const j = worker.store.get(id);
        if (!j) {
          await stream.writeSSE({ data: JSON.stringify({ error: "not found" }) });
          break;
        }
        const snap = JSON.stringify(j);
        if (snap !== last) {
          await stream.writeSSE({ data: snap });
          last = snap;
        }
        if (j.status === "done" || j.status === "failed" || j.status === "expired") break;
        await stream.sleep(1000);
      }
    });
  });

  return { app, worker };
};

export default buildRender;