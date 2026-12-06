// Pemotong audio via ffmpeg: rentang + fade-in/out, output MP3 (aman Remotion).
import { MediaError } from "./util";

export type CutOptions = { fadeIn?: number; fadeOut?: number; outPath: string };

const run = async (args: string[], timeoutMs = 120000): Promise<void> => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const proc = Bun.spawn(["ffmpeg", "-y", ...args], { stdout: "pipe", stderr: "pipe", signal: ctrl.signal });
    const stderr = await new Response(proc.stderr).text();
    const code = await proc.exited;
    if (code !== 0) throw new MediaError("FFMPEG_FAIL", stderr.slice(-200));
  } finally {
    clearTimeout(timer);
  }
};

/** Potong [start,end] lalu fade. Durasi hasil = end-start. */
export const cutAudio = async (input: string, start: number, end: number, o: CutOptions): Promise<void> => {
  const clip = end - start;
  if (!(clip > 0)) throw new MediaError("BAD_RANGE", "rentang tidak valid");
  const fadeIn = Math.min(o.fadeIn ?? 0.05, clip / 2);
  const fadeOut = Math.min(o.fadeOut ?? 1.5, clip / 2);
  const fadeStart = Math.max(0, clip - fadeOut);
  const af = `afade=t=in:st=0:d=${fadeIn.toFixed(3)},afade=t=out:st=${fadeStart.toFixed(3)}:d=${fadeOut.toFixed(3)}`;
  await run([
    "-ss",
    start.toFixed(3),
    "-i",
    input,
    "-t",
    clip.toFixed(3),
    "-af",
    af,
    "-ac",
    "2",
    "-ar",
    "48000",
    "-b:a",
    "192k",
    o.outPath,
  ]);
};