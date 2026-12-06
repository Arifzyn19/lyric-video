// Satu composable mengelola seluruh state alur (tanpa router berlapis).
import type { FlowState, SearchResponse, GenResult, Job, StyleId, Lang } from "./types";

// state dibuat lazy di dalam useFlow (useState butuh konteks Nuxt saat dipanggil).
let state: ReturnType<typeof useState<FlowState>> | undefined;

export const useFlow = () => {
  if (!state) {
    state = useState<FlowState>("flow", () => ({
      step: 1,
      query: "",
      range: { startLine: 0, endLine: 0 },
      lang: "typescript",
      style: "warm",
    }));
  }
  const s = state;

  const setQuery = (q: string) => {
    s.value.query = q;
    s.value.error = undefined;
  };

  const search = async (): Promise<SearchResponse | undefined> => {
    s.value.error = undefined;
    s.value.needsUpload = false;
    try {
      const res = (await $fetch("/api/proxy/lyrics/search", {
        method: "POST",
        body: { title: s.value.query },
      })) as SearchResponse;
      s.value.search = res;
      if (res.candidates[0]) {
        s.value.chosen = res.candidates[0];
        s.value.range = { startLine: 0, endLine: res.candidates[0].lines.length - 1 };
      }
      return res;
    } catch (e) {
      s.value.error = e instanceof Error ? e.message : "gagal mencari";
      return undefined;
    }
  };

  const chooseCandidate = (i: number) => {
    const c = s.value.search?.candidates[i];
    if (!c) return;
    s.value.chosen = c;
    s.value.range = { startLine: 0, endLine: c.lines.length - 1 };
  };

  const setRange = (startLine: number, endLine: number) => {
    s.value.range = { startLine, endLine };
  };

  const setLang = (l: Lang) => {
    s.value.lang = l;
  };

  const setStyle = (st: StyleId) => {
    s.value.style = st;
  };

  const generate = async (): Promise<GenResult | undefined> => {
    const c = s.value.chosen;
    if (!c) return;
    try {
      const res = (await $fetch("/api/proxy/codegen/generate", {
        method: "POST",
        body: {
          lyrics: c.lines.map((l) => l.text),
          lang: s.value.lang,
          title: s.value.query,
        },
      })) as GenResult;
      s.value.code = res;
      return res;
    } catch (e) {
      s.value.error = e instanceof Error ? e.message : "gagal membuat kode";
      return undefined;
    }
  };

  const startJob = async (): Promise<Job | undefined> => {
    try {
      const job = (await $fetch("/api/proxy/render", {
        method: "POST",
        body: { id: crypto.randomUUID(), config: buildConfig(), preset: "full" },
      })) as Job;
      s.value.job = job;
      subscribe(job.id);
      return job;
    } catch (e) {
      s.value.error = e instanceof Error ? e.message : "gagal membuat job";
      return undefined;
    }
  };

  // langkah maju
  const next = () => {
    if (s.value.step < 3) s.value.step = (s.value.step + 1) as FlowState["step"];
  };
  const back = () => {
    if (s.value.step > 1) s.value.step = (s.value.step - 1) as FlowState["step"];
  };

  return { s, setQuery, search, chooseCandidate, setRange, setLang, setStyle, generate, startJob, next, back };
};

// --- SSE: langganan progres job via API langsung (Vercel serverless tak andal utk SSE) ---
let es: EventSource | undefined;
const subscribe = (id: string) => {
  if (process.client) {
    const base = useRuntimeConfig().public.apiBaseBrowser as string;
    es?.close();
    es = new EventSource(`${base}/render/${id}/events`);
    es.onmessage = (ev) => {
      try {
        const job = JSON.parse(ev.data) as Job;
        state!.value.job = job;
        if (job.status === "done" || job.status === "failed" || job.status === "expired") es?.close();
      } catch {
        /* abaikan */
      }
    };
    es.onerror = () => es?.close();
  }
};

// Rakit VideoConfig dari state (dipanggil saat startJob).
const buildConfig = () => {
  const s = state!.value;
  const c = s.chosen;
  const code = s.code;
  return {
    meta: { fps: 60, width: 1080, height: 1920, durationInSeconds: 30 },
    theme: {},
    editor: { lang: s.lang, fileName: code?.fileName ?? "lagu.ts" },
    geometry: {},
    lines: (code?.lines ?? []).map((l) => ({ text: l.code, keys: [], popup: l.popup })),
    camera: {},
    outro: { command: "", error: c?.lines.at(-1)?.text ?? "", stack: "", duration: 4, whoosh: 0 },
    timing: {},
  };
};