// Worker render: bundel sekali, antrian job, proses anak terpisah, retry, cancel.
// Tidak pernah merender di dalam handler request.
import { spawn, type ChildProcess } from "node:child_process";
import { mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { bundle } from "@remotion/bundler";
import { createJobStore, type JobRecord } from "./store";
import { checkLimits, presetSpec, DEFAULT_LIMITS, effectiveConcurrency, type QualityPreset, type RenderLimits } from "./rules";

export type WorkerOptions = {
  videoRoot: string; // folder proyek Remotion (packages/video)
  workDir: string; // folder kerja job
  storeDir: string; // persist status
  bundleDir: string; // cache bundel
  limits?: RenderLimits;
  cores?: number;
  chromiumPath?: string;
};

type Child = { proc: ChildProcess; cancelled: boolean };

export const createWorker = (opts: WorkerOptions) => {
  const lim = opts.limits ?? DEFAULT_LIMITS;
  const store = createJobStore(opts.storeDir);
  const max = effectiveConcurrency(opts.cores ?? 1, lim);
  const queue: string[] = [];
  const running = new Map<string, Child>();
  let bundlePromise: Promise<string> | undefined;
  let sweepTimer: ReturnType<typeof setInterval> | undefined;

  const ensureBundle = (): Promise<string> => {
    if (!bundlePromise) {
      bundlePromise = bundle({ entryPoint: resolve(opts.videoRoot, "src/index.ts"), outDir: opts.bundleDir, publicDir: resolve(opts.videoRoot, "public") });
    }
    return bundlePromise;
  };

  const writeConfig = async (id: string, config: unknown): Promise<string> => {
    const dir = resolve(opts.workDir, id);
    await mkdir(dir, { recursive: true });
    const p = resolve(dir, "config.json");
    await writeFile(p, JSON.stringify(config));
    return p;
  };

  const readProgress = async (id: string): Promise<{ percent: number; etaSec: number; status: "rendering" | "encoding" } | undefined> => {
    try {
      return JSON.parse(await readFile(resolve(opts.workDir, id, "progress.json"), "utf8"));
    } catch {
      return undefined;
    }
  };

  const spawnRender = async (id: string, config: unknown, preset: QualityPreset): Promise<void> => {
    const spec = presetSpec(preset);
    const configPath = await writeConfig(id, config);
    const out = resolve(opts.workDir, id, "out.mp4");
    await store.set(id, { status: "preparing", queuePos: 0 });
    const serveUrl = await ensureBundle();

    const child = spawn(
      "bun",
      [
        "run",
        resolve(opts.storeDir, "..", "scripts", "render-job.ts"),
        "--serve", serveUrl,
        "--config", configPath,
        "--out", out,
        "--progress", resolve(opts.workDir, id, "progress.json"),
        "--fps", String(spec.fps),
        "--width", String(spec.width),
        "--height", String(spec.height),
        "--crf", "18",
        ...(opts.chromiumPath ? ["--chromium", opts.chromiumPath] : []),
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const rec: Child = { proc: child, cancelled: false };
    running.set(id, rec);

    let stderr = "";
    child.stderr?.on("data", (d) => {
      stderr += d.toString();
      if (stderr.length > 4000) stderr = stderr.slice(-4000);
    });

    // poll progres dari file yang ditulis proses anak
    const poll = setInterval(async () => {
      const p = await readProgress(id);
      if (p) {
        const etaSec = p.etaSec;
        await store.set(id, { status: p.status, progress: p.percent, etaSec });
      }
    }, 1000);

    const code = await new Promise<number | null>((res) => child.on("close", (c) => res(c)));
    clearInterval(poll);
    running.delete(id);

    if (rec.cancelled) return; // sudah ditandai failed oleh cancel
    if (code === 0) {
      await store.set(id, { status: "done", progress: 1, etaSec: 0, output: "out.mp4" });
    } else {
      // retry sekali untuk error sementara
      const prev = store.get(id);
      if (!prev?.error && stderr.trim() === "") {
        await store.set(id, { status: "queued" });
        queue.push(id);
        pump();
        return;
      }
      await store.set(id, { status: "failed", error: { code: "RENDER_FAIL", message: (stderr || `exit ${code}`).slice(0, 200) } });
    }
  };

  const pump = (): void => {
    while (running.size < max && queue.length) {
      const id = queue.shift()!;
      const rec = store.get(id);
      if (!rec) continue;
      // config disimpan sementara di memori job? ambil dari workdir
      readFile(resolve(opts.workDir, id, "config.json"), "utf8")
        .then((c) => spawnRender(id, JSON.parse(c), rec.preset))
        .catch(async () => {
          await store.set(id, { status: "failed", error: { code: "NO_CONFIG", message: "config hilang" } });
        });
    }
  };

  return {
    store,
    async init(): Promise<void> {
      await store.init();
      // job yang masih queued saat restart dilanjutkan
      for (const j of store.list()) if (j.status === "queued") queue.push(j.id);
      pump();
      sweepTimer = setInterval(() => {
        for (const j of store.list()) {
          if ((j.status === "done" || j.status === "failed") && Date.now() - j.updatedAt > lim.retentionMs) {
            void store.remove(j.id);
          }
        }
      }, lim.retentionMs);
    },
    async submit(id: string, config: unknown, preset: QualityPreset): Promise<JobRecord | { error: { code: string; message: string } }> {
      const duration = (config as { meta?: { durationInSeconds?: number } })?.meta?.durationInSeconds ?? 0;
      const bad = checkLimits(duration, preset, lim);
      if (bad) return { error: bad };
      await writeConfig(id, config);
      const rec = await store.set(id, { status: "queued", preset, progress: 0, etaSec: 0, queuePos: queue.length + 1, createdAt: Date.now() });
      queue.push(id);
      pump();
      return rec;
    },
    async cancel(id: string): Promise<void> {
      const child = running.get(id);
      if (child) {
        child.cancelled = true;
        child.proc.kill("SIGKILL");
      }
      const qi = queue.indexOf(id);
      if (qi >= 0) queue.splice(qi, 1);
      await store.set(id, { status: "failed", error: { code: "CANCELLED", message: "dibatalkan" } });
      await rm(resolve(opts.workDir, id), { recursive: true, force: true });
    },
    async shutdown(): Promise<void> {
      if (sweepTimer) clearInterval(sweepTimer);
      for (const [, c] of running) c.proc.kill("SIGKILL");
    },
  };
};