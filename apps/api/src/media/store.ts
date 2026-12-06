// Penyimpanan file kerja per job + TTL. Path divalidasi ketat.
import { mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { MediaError, jobFileName } from "./util";

export type StoreOptions = { root: string; ttlMs?: number };

export const createStore = (opts: StoreOptions) => {
  const root = resolve(opts.root);
  const ttlMs = opts.ttlMs ?? 60 * 60 * 1000; // 1 jam
  const jobs = new Map<string, { dir: string; expires: number }>();

  const ensureJob = async (jobId: string): Promise<string> => {
    const safe = jobId.replace(/[^A-Za-z0-9_-]/g, "");
    if (!safe) throw new MediaError("BAD_JOB", "jobId tidak valid");
    const existing = jobs.get(safe);
    if (existing && existing.expires > Date.now()) return existing.dir;
    const dir = resolve(root, safe);
    if (!dir.startsWith(root)) throw new MediaError("BAD_JOB", "path di luar root");
    await mkdir(dir, { recursive: true });
    jobs.set(safe, { dir, expires: Date.now() + ttlMs });
    return dir;
  };

  return {
    root,
    ensureJob,
    path(jobId: string, ext: string): string {
      return resolve(root, jobId.replace(/[^A-Za-z0-9_-]/g, ""), jobFileName(jobId, ext));
    },
    async remove(jobId: string): Promise<void> {
      const safe = jobId.replace(/[^A-Za-z0-9_-]/g, "");
      const dir = resolve(root, safe);
      if (!dir.startsWith(root)) return;
      jobs.delete(safe);
      await rm(dir, { recursive: true, force: true });
    },
    /** Buang job kedaluwarsa; dipanggil berkala. */
    async sweep(): Promise<void> {
      const now = Date.now();
      for (const [id, j] of jobs) {
        if (j.expires <= now) {
          await rm(j.dir, { recursive: true, force: true }).catch(() => {});
          jobs.delete(id);
        }
      }
    },
  };
};