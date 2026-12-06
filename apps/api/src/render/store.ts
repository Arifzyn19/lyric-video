// Persist status job ke disk (tahan restart). Satu file JSON per job.
import { mkdir, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import type { JobStatus, QualityPreset } from "./rules";

export type JobRecord = {
  id: string;
  status: JobStatus;
  preset: QualityPreset;
  progress: number; // 0..1
  etaSec: number;
  queuePos: number;
  createdAt: number;
  updatedAt: number;
  output?: string; // nama file relatif (tanpa path server)
  error?: { code: string; message: string };
};

export const createJobStore = (dir: string) => {
  const root = resolve(dir);
  const jobs = new Map<string, JobRecord>();
  let ready = false;

  const file = (id: string) => resolve(root, `${id.replace(/[^A-Za-z0-9_-]/g, "")}.json`);

  return {
    async init(): Promise<void> {
      await mkdir(root, { recursive: true });
      const names = await readdir(root).catch(() => []);
      for (const n of names) {
        if (!n.endsWith(".json")) continue;
        const j = JSON.parse(await readFile(resolve(root, n), "utf8")) as JobRecord;
        jobs.set(j.id, j);
      }
      ready = true;
    },
    ready: () => ready,
    get(id: string): JobRecord | undefined {
      return jobs.get(id);
    },
    list(): JobRecord[] {
      return [...jobs.values()].sort((a, b) => a.createdAt - b.createdAt);
    },
    async set(id: string, patch: Partial<JobRecord>): Promise<JobRecord> {
      const rec = { ...(jobs.get(id) ?? { id, status: "queued", preset: "full", progress: 0, etaSec: 0, queuePos: 0, createdAt: Date.now() } as JobRecord), ...patch, updatedAt: Date.now() };
      jobs.set(id, rec);
      await writeFile(file(id), JSON.stringify(rec));
      return rec;
    },
    async remove(id: string): Promise<void> {
      jobs.delete(id);
      await rm(file(id), { force: true });
    },
  };
};