// Parser format -> struktur internal. Semua fungsi murni.
import type { Candidate, LyricLine, Word } from "./types";

const timeToSec = (t: string): number => {
  // mm:ss.xx  atau  hh:mm:ss.xx
  const parts = t.split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n))) return NaN;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
};

// [mm:ss.xx] atau [mm:ss.xxx] (offset metadata [offset:n] diabaikan)
const LRC_STAMP = /\[(\d{1,2}:\d{2}(?:[.:]\d{1,3})?)\]/g;
// tag kata enhanced: <mm:ss.xx>
const WORD_STAMP = /<(\d{1,2}:\d{2}(?:[.:]\d{1,3})?)>/g;

/** LRC standar + enhanced (tag kata). Mengembalikan baris terurut. */
export const parseLrc = (input: string, source = "lrc"): Candidate => {
  const lines: LyricLine[] = [];
  for (const raw of input.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(LRC_STAMP)].map((m) => timeToSec(m[1]));
    if (stamps.length === 0) continue;
    let content = raw.replace(LRC_STAMP, "").trim();

    // enhanced: pecah jadi kata ber-timestamp
    const wordMatches = [...content.matchAll(WORD_STAMP)];
    let words: Word[] | undefined;
    if (wordMatches.length > 0) {
      words = [];
      let cursor = 0;
      for (let i = 0; i < wordMatches.length; i++) {
        const m = wordMatches[i];
        const startIdx = (m.index ?? 0) + m[0].length;
        const endIdx = i + 1 < wordMatches.length ? wordMatches[i + 1].index ?? content.length : content.length;
        const text = content.slice(startIdx, endIdx);
        const start = timeToSec(m[1]);
        if (text.trim()) words.push({ text, start });
        cursor = endIdx;
      }
      void cursor;
      content = content.replace(WORD_STAMP, "").trim();
    }

    // satu baris bisa punya beberapa timestamp -> hasilkan beberapa entri
    for (const start of stamps) {
      const line: LyricLine = { start, text: content };
      if (words && words.length) line.words = words;
      lines.push(line);
    }
  }
  lines.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  const sync = lines.some((l) => l.words?.length) ? "word" : lines.length ? "line" : "plain";
  return { source, sync, lines, title: undefined, artist: undefined };
};

/** JSON per kata: { lines: [ { start, end, words:[{text,start,end}] } ] } atau array kata. */
export const parseWordJson = (input: string, source = "json"): Candidate => {
  const data = JSON.parse(input);
  const lines: LyricLine[] = [];
  const arr = Array.isArray(data) ? data : data.lines ?? data.words ?? [];
  for (const item of arr) {
    if (Array.isArray(item)) {
      // [start, end, text]
      lines.push({ start: Number(item[0]), end: Number(item[1]), text: String(item[2] ?? "") });
    } else if (item && typeof item === "object" && Array.isArray(item.words)) {
      const words: Word[] = item.words.map((w: Record<string, unknown>) => ({
        text: String(w.text ?? w.word ?? ""),
        start: Number(w.start ?? w.s ?? 0),
        end: w.end != null ? Number(w.end) : undefined,
      }));
      const text = item.text != null ? String(item.text) : words.map((w) => w.text).join("").trim();
      lines.push({ start: Number(item.start ?? words[0]?.start ?? 0), end: item.end != null ? Number(item.end) : undefined, text, words });
    } else if (item && typeof item === "object") {
      lines.push({ start: Number(item.start ?? 0), end: item.end != null ? Number(item.end) : undefined, text: String(item.text ?? "") });
    }
  }
  lines.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  const sync = lines.some((l) => l.words?.length) ? "word" : lines.length ? "line" : "plain";
  return { source, sync, lines };
};

const parseCueTime = (t: string): number => {
  // 00:00:01,000  atau  00:00:01.000
  return timeToSec(t.replace(",", "."));
};

/** SRT atau WebVTT -> baris sinkron. */
export const parseSubtitles = (input: string, source = "subtitle"): Candidate => {
  const lines: LyricLine[] = [];
  const blocks = input.replace(/\r/g, "").split(/\n{2,}/);
  const cueRe = /(\d{1,2}:\d{2}:\d{2}[.,]\d{3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{3})/;
  for (const block of blocks) {
    const rows = block.split("\n");
    const idx = rows.findIndex((r) => cueRe.test(r));
    if (idx < 0) continue;
    const m = rows[idx].match(cueRe)!;
    const start = parseCueTime(m[1]);
    const end = parseCueTime(m[2]);
    const text = rows
      .slice(idx + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .trim();
    if (text) lines.push({ start, end, text });
  }
  lines.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  return { source, sync: lines.length ? "line" : "plain", lines };
};

/** Deteksi format lalu parse. Mendukung lrc, srt/vtt, json. */
export const parseAny = (input: string, source = "auto"): Candidate => {
  const head = input.trimStart().slice(0, 64).toLowerCase();
  if (head.startsWith("webvtt")) return parseSubtitles(input, source);
  if (cueRe.test(input)) return parseSubtitles(input, source);
  if (head.startsWith("{") || head.startsWith("[")) {
    try {
      return parseWordJson(input, source);
    } catch {
      // bukan json valid -> anggap lrc
    }
  }
  return parseLrc(input, source);
};

const cueRe = /(\d{1,2}:\d{2}:\d{2}[.,]\d{3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[.,]\d{3})/;