// Fungsi murni: semua dibaca dari VideoConfig, tidak ada konstanta global.
import type { CodeLine, VideoConfig } from "./config";

export type { CodeLine } from "./config";
export type { Tok } from "./languages";
export { tokenize } from "./languages";

// Geometri turunan (gap 44px antara breadcrumb dan baris kode pertama,
// advance JetBrains Mono = 0.6em — dipertahankan dari versi lama).
export const derive = (c: VideoConfig) => {
  const codeTop = c.geometry.titleH + c.geometry.tabH + c.geometry.crumbH + 44;
  const x0 = c.geometry.gutter + 30;
  const cw = c.editor.font * 0.6;
  const lh = c.editor.lineHeight;
  return { codeTop, x0, cw, lh };
};

const wobble = (x: number) => x + 0.35 * Math.sin(x * 1.7); // ritme ketikan tak rata, tetap monotonik

export const charsTyped = (line: CodeLine, t: number): number => {
  const k = line.keys;
  if (k.length === 0) return 0;
  if (t <= k[0][0]) return 0;
  if (t >= k[k.length - 1][0]) return line.text.length;
  for (let i = 0; i < k.length - 1; i++) {
    const [t0, c0] = k[i];
    const [t1, c1] = k[i + 1];
    if (t >= t0 && t < t1) {
      const x = c0 + ((c1 - c0) * (t - t0)) / (t1 - t0);
      return c1 === c0 ? c0 : Math.max(c0, Math.min(c1, Math.round(c0 === 0 ? x : wobble(x))));
    }
  }
  return line.text.length;
};

export const lineStart = (line: CodeLine) => (line.keys.length ? line.keys[0][0] : Infinity);

/** Posisi kursor (baris/kolom) pada waktu t (detik). */
export const cursorAt = (lines: CodeLine[], t: number): { line: number; col: number } => {
  let idx = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].keys.length && t >= lineStart(lines[i])) idx = i;
  }
  return { line: idx, col: charsTyped(lines[idx], t) };
};

export const lineY = (i: number, codeTop: number, lh: number) => codeTop + i * lh;

export const cursorWorld = (c: VideoConfig, t: number) => {
  const { codeTop, x0, cw, lh } = derive(c);
  const cur = cursorAt(c.lines, t);
  return { x: x0 + cur.col * cw, y: lineY(cur.line, codeTop, lh) + lh / 2 };
};