// Timeline builder: lirik bertimestamp + kode -> VideoConfig tervalidasi.
// Semua fungsi murni & deterministik. Default visual dipakai ulang dari starter.
import type { GenLine, LangId } from "../codegen/types";
import { validateConfig, type VideoConfig, type CodeLine } from "../../../../starter/src/config";
import { exampleConfig } from "../../../../starter/src/config.example";

export type TimedWord = { text: string; start: number; end?: number };
export type TimedLyric = { start: number; end?: number; text: string; words?: TimedWord[] };

export type Select = { startLine: number; endLine: number };

export type BuildInput = {
  lyrics: TimedLyric[];
  codeLines: GenLine[];
  select: Select;
  title: string;
  lang: LangId;
  outro?: { command: string; error: string; stack: string; duration?: number };
};

export type Limits = {
  minClip: number;
  maxClip: number;
  lead: number; // mulai ketik sebelum lirik
  gap: number; // jeda setelah baris terakhir
  tail: number; // tambahan bila baris terakhir tanpa end
  cpsMin: number;
  cpsMax: number;
  popupThreshold: number; // durasi baris minimum untuk popup
};

export const DEFAULT_LIMITS: Limits = {
  minClip: 6,
  maxClip: 90,
  lead: 0.4,
  gap: 0.6,
  tail: 1.5,
  cpsMin: 8,
  cpsMax: 42,
  popupThreshold: 2.2,
};

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

/** Tentukan awal/akhir klip (detik absolut) dari pilihan baris. */
export const clipRange = (lyrics: TimedLyric[], sel: Select, lim: Limits): { start: number; end: number } => {
  const a = clamp(sel.startLine, 0, lyrics.length - 1);
  const b = clamp(sel.endLine, a, lyrics.length - 1);
  const start = lyrics[a].start;
  const last = lyrics[b];
  const nextStart = b + 1 < lyrics.length ? lyrics[b + 1].start : undefined;
  let end = last.end ?? nextStart ?? last.start + lim.tail;
  end = Math.max(end, last.start) + lim.gap;
  if (end - start < lim.minClip) end = start + lim.minClip;
  if (end - start > lim.maxClip) end = start + lim.maxClip;
  return { start, end };
};

const indentOf = (s: string) => s.length - s.trimStart().length;

/** Keyframe ketikan satu baris dalam rentang [from,to] lokal. */
const typingKeys = (
  text: string,
  from: number,
  to: number,
  words: TimedWord[] | undefined,
  lim: Limits,
): [number, number][] => {
  const indent = indentOf(text);
  const len = text.length;
  if (len <= indent) return [[from, len]];
  const avail = Math.max(0.2, to - from);
  let cps = clamp(len / avail, lim.cpsMin, lim.cpsMax);
  // bila masih tak muat pada cpsMax, pendekkan durasi ke batas
  let dur = len / cps;
  if (dur > avail) {
    dur = avail;
    cps = len / avail;
  }
  void cps;
  const end = from + dur;

  // selaraskan dengan timing per kata bila ada
  if (words && words.length > 1) {
    const keys: [number, number][] = [[from, indent]];
    for (const w of words) {
      const frac = clamp((w.start - (words[0].start ?? from)) / Math.max(0.001, avail), 0, 1);
      const charIdx = Math.round(indent + (len - indent) * frac);
      keys.push([from + dur * frac, clamp(charIdx, indent, len)]);
    }
    keys.push([end, len]);
    // pastikan monotonik
    for (let i = 1; i < keys.length; i++) if (keys[i][0] < keys[i - 1][0]) keys[i][0] = keys[i - 1][0];
    return keys;
  }
  return [[from, indent], [end, len]];
};

export type LineSchedule = { index: number; start: number; end: number; chars: number; cps: number; popup: boolean };

export type BuildOutput = { config: VideoConfig; schedule: LineSchedule[]; clipDuration: number };

/** Bangun VideoConfig lengkap + ringkasan jadwal (pratinjau data). */
export const buildTimeline = (inp: BuildInput, limits: Partial<Limits> = {}): BuildOutput => {
  const lim = { ...DEFAULT_LIMITS, ...limits };
  const { start: clipStart, end: clipEnd } = clipRange(inp.lyrics, inp.select, lim);
  const clipDur = clipEnd - clipStart;

  const a = clamp(inp.select.startLine, 0, inp.lyrics.length - 1);
  const b = clamp(inp.select.endLine, a, inp.lyrics.length - 1);
  const selLyrics = inp.lyrics.slice(a, b + 1);
  const selCode = inp.codeLines.slice(a, b + 1);

  const outroDur = inp.outro?.duration ?? 4;
  const lines: CodeLine[] = [];
  const schedule: LineSchedule[] = [];
  let popupUsed = false;

  for (let i = 0; i < selLyrics.length; i++) {
    const lyr = selLyrics[i];
    const code = selCode[i] ?? { index: i, code: `"${lyr.text.replace(/["]/g, "")}";`, indent: 0 };
    const lineStartLocal = Math.max(0, lyr.start - clipStart);
    const nextStartLocal =
      i + 1 < selLyrics.length ? Math.max(lineStartLocal + 0.2, selLyrics[i + 1].start - clipStart) : clipDur;
    const from = Math.max(0, lineStartLocal - lim.lead);
    const to = nextStartLocal;
    const keys = typingKeys(code.code, from, to, lyr.words, lim);
    const end = keys[keys.length - 1][0];

    const lineDur = to - from;
    let popup = false;
    if (code.popup && !popupUsed && lineDur >= lim.popupThreshold) {
      popup = true;
      popupUsed = true;
    }
    lines.push({ text: code.code, keys, popup });

    const chars = code.code.length;
    schedule.push({ index: a + i, start: from, end, chars, cps: chars / Math.max(0.01, end - from), popup });
  }

  // popup timing dari baris yang ditandai
  let popupCfg: VideoConfig["popup"];
  if (popupUsed) {
    const pi = lines.findIndex((l) => l.popup);
    const pl = lines[pi];
    const open = pl.keys[0][0] + 0.3;
    const accept = Math.max(open + 0.4, pl.keys[pl.keys.length - 1][0] - 0.3);
    const col = indentOf(pl.text) + 2;
    popupCfg = {
      line: pi,
      col,
      open,
      select: [open + 0.3, open + 0.9],
      accept,
      items: ["bagi", "bales", "beri", "berhenti", "bilang"],
      selectedFinal: 2,
      signature: "beri(opts): void",
    };
  }

  const base = exampleConfig;
  const errorText = inp.outro?.error ?? selLyrics[selLyrics.length - 1]?.text ?? "selesai";
  const config: VideoConfig = {
    meta: { fps: base.meta.fps, width: base.meta.width, height: base.meta.height, durationInSeconds: clipDur + outroDur },
    theme: base.theme,
    editor: { ...base.editor, fileName: `${inp.title.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || "lagu"}.${inp.lang === "python" ? "py" : "ts"}`, lang: inp.lang },
    geometry: base.geometry,
    lines,
    camera: base.camera,
    popup: popupCfg,
    outro: {
      command: inp.outro?.command ?? (inp.lang === "python" ? "python lagu.py" : "bun run lagu.ts"),
      error: errorText,
      stack: inp.outro?.stack ?? "    at lagu (lagu:1:1)",
      duration: outroDur,
      whoosh: clipDur + 2.1,
    },
    timing: {
      terminal: clipDur,
      termArrive: clipDur + 0.8,
      cmdStart: clipDur + 0.7,
      cmdEnd: clipDur + 1.9,
      error: clipDur + 2.1,
      pullback: clipDur + 2.2,
      pullbackEnd: clipDur + 3.4,
      fadeStart: clipDur + 3.6,
    },
  };

  // validasi akhir oleh skema Fase 1
  validateConfig(config);
  return { config, schedule, clipDuration: clipDur };
};