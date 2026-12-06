// Orkestrasi media: url/upload -> audio terpotong. Skema job untuk progres.
import { assertAllowedUrl, rangeDuration, MediaError, jobFileName } from "./util";
import { fetchMeta, downloadAudio, searchVideos, probeDuration, type Meta, type SearchHit } from "./ytdlp";
import { cutAudio } from "./ffmpeg";
import { validateUpload, saveUpload } from "./upload";
import type { createStore } from "./store";

export type JobStatus = "pending" | "downloading" | "cutting" | "done" | "error";
export type Job = {
  id: string;
  status: JobStatus;
  progress: number; // 0..1
  audioPath?: string;
  error?: { code: string; message: string; needsUpload?: boolean };
};

export type ServiceOptions = { outro: number; maxDuration: number };

export const createMediaService = (store: ReturnType<typeof createStore>, opts: ServiceOptions) => {
  const jobs = new Map<string, Job>();
  const set = (id: string, patch: Partial<Job>) => jobs.set(id, { ...(jobs.get(id) ?? { id, status: "pending", progress: 0 }), ...patch });

  const cutTo = async (jobId: string, source: string, start: number, end: number): Promise<string> => {
    const { duration } = rangeDuration(start, end, opts.outro, opts.maxDuration);
    set(jobId, { status: "cutting", progress: 0.6 });
    const out = store.path(jobId, "mp3");
    await cutAudio(source, start, end, { outPath: out });
    set(jobId, { status: "done", progress: 1, audioPath: out });
    void duration;
    return out;
  };

  return {
    jobs,
    get(id: string): Job | undefined {
      return jobs.get(id);
    },

    /** Metadata dari URL (tanpa unduh). */
    async meta(url: string): Promise<Meta> {
      assertAllowedUrl(url);
      return fetchMeta(url);
    },

    /** Cari kandidat lalu pilih yang durasinya paling cocok. */
    async search(query: string, duration?: number): Promise<SearchHit[]> {
      const hits = await searchVideos(query);
      if (!duration) return hits;
      return [...hits].sort((a, b) => {
        const da = a.duration ? Math.abs(a.duration - duration) : Infinity;
        const db = b.duration ? Math.abs(b.duration - duration) : Infinity;
        return da - db;
      });
    },

    /** Unduh audio dari URL lalu potong. */
    async fromUrl(jobId: string, url: string, start: number, end: number): Promise<Job> {
      set(jobId, { status: "pending", progress: 0.05, error: undefined });
      try {
        assertAllowedUrl(url);
        await store.ensureJob(jobId);
        set(jobId, { status: "downloading", progress: 0.2 });
        const src = store.path(jobId, "src");
        await downloadAudio(url, src);
        await cutTo(jobId, src, start, end);
      } catch (e) {
        const err = e instanceof MediaError ? e : new MediaError("UNKNOWN", String(e));
        set(jobId, { status: "error", error: { code: err.code, message: err.message, needsUpload: err.needsUpload } });
      }
      return jobs.get(jobId)!;
    },

    /** Validasi + simpan upload lalu potong. */
    async fromUpload(jobId: string, meta: { name: string; size: number; type?: string }, bytes: Uint8Array | ArrayBuffer, start: number, end: number): Promise<Job> {
      set(jobId, { status: "pending", progress: 0.1, error: undefined });
      try {
        const ext = validateUpload(meta);
        const dir = await store.ensureJob(jobId);
        const src = await saveUpload(dir, jobFileName(jobId, ext), bytes);
        const dur = await probeDuration(src);
        if (end > dur) end = dur; // jaga bila rentang melebihi durasi sumber
        set(jobId, { status: "cutting", progress: 0.5 });
        await cutTo(jobId, src, start, end);
      } catch (e) {
        const err = e instanceof MediaError ? e : new MediaError("UNKNOWN", String(e));
        set(jobId, { status: "error", error: { code: err.code, message: err.message, needsUpload: err.needsUpload } });
      }
      return jobs.get(jobId)!;
    },
  };
};