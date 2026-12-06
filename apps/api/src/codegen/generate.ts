// Orkestrasi: parse JSON -> validasi -> perbaiki -> fallback deterministik.
// Cache berdasarkan hash lirik + bahasa. Inti murni; provider disuntik.
import type { GenLine, GenOptions, GenResult, LlmProvider } from "./types";
import { validate, fallbackLines, deriveNames } from "./validate";
import { callLlm } from "./prompt";

export type GenerateOptions = GenOptions & {
  provider?: LlmProvider; // bila absen -> fallback deterministik
  maxAttempts?: number; // default 2
  cache?: Map<string, GenResult>;
};

const hash = (s: string): string => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};

const cacheKey = (lyrics: string[], o: GenOptions): string => `${o.lang}:${hash(lyrics.join("\n"))}`;

/** Parse teks LLM jadi GenLine[] (toleran code fence). */
export const parseLlmJson = (raw: string): GenLine[] => {
  let t = raw.trim().replace(/^```[a-z]*\n/i, "").replace(/\n```$/, "").trim();
  const start = t.indexOf("[");
  const end = t.lastIndexOf("]");
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  const arr = JSON.parse(t) as Record<string, unknown>[];
  return arr.map((x, i) => ({
    index: typeof x.index === "number" ? x.index : i,
    code: String(x.code ?? ""),
    indent: typeof x.indent === "number" ? x.indent : 0,
    popup: x.popup === true,
  }));
};

export const generate = async (lyrics: string[], opts: GenerateOptions): Promise<GenResult> => {
  const maxLineLen = opts.maxLineLen ?? 64;
  const { fnName, fileName } = deriveNames(opts.title, opts.lang);
  const o: GenOptions = { lang: opts.lang, title: opts.title, fnName, maxLines: opts.maxLines, maxLineLen };

  const cached = opts.cache?.get(cacheKey(lyrics, o));
  if (cached) return { ...cached, provider: "cache" };

  const asResult = (lines: GenLine[], usedFallback: boolean, attempts: number, provider: string): GenResult => ({
    fnName,
    fileName,
    lines,
    usedFallback,
    attempts,
    provider,
  });

  const fallback = () => asResult(fallbackLines(lyrics, opts.lang, maxLineLen), true, 0, "fallback");

  if (!opts.provider) return fallback();

  const maxAttempts = opts.maxAttempts ?? 2;
  let lastReason = "";
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const raw = await callLlm(opts.provider, lyrics, o, attempt > 1 ? lastReason : undefined);
      const lines = parseLlmJson(raw);
      const v = validate({ lines, lyricCount: lyrics.length, maxLineLen, lang: opts.lang });
      if (v.ok) {
        const res = asResult(lines, false, attempt, opts.provider.id);
        opts.cache?.set(cacheKey(lyrics, o), res);
        return res;
      }
      lastReason = v.reason;
    } catch (e) {
      lastReason = e instanceof Error ? e.message : String(e);
    }
  }
  void lastReason;
  return fallback();
};