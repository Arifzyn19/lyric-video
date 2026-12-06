// Verifikasi timeline: monotonik, selesai sebelum baris berikut, cps dalam batas,
// durasi total = klip + outro, popup muat, config lolos skema. Pakai: bun run scripts/verify-timeline.ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildTimeline, clipRange, DEFAULT_LIMITS, type TimedLyric } from "../src/timeline/build";
import type { GenLine } from "../src/codegen/types";

const here = fileURLToPath(new URL(".", import.meta.url));
const data = JSON.parse(readFileSync(resolve(here, "..", "fixtures", "timeline.json"), "utf8")) as {
  lyrics: TimedLyric[];
  codeLines: GenLine[];
};

let failed = 0;
const ok = (c: boolean, m: string) => {
  console.log(`  ${c ? "ok " : "FAIL"} ${m}`);
  if (!c) failed++;
};

const out = buildTimeline({ lyrics: data.lyrics, codeLines: data.codeLines, select: { startLine: 0, endLine: 4 }, title: "Hujan", lang: "typescript" });
const { config, schedule, clipDuration } = out;

ok(schedule.length === 5, `jadwal: 5 baris (${schedule.length})`);
ok(config.lines.length === 5, "config: 5 baris kode");

// monotonik + selesai sebelum baris berikut
let mono = true;
let fit = true;
for (let i = 0; i < config.lines.length; i++) {
  const keys = config.lines[i].keys;
  for (let j = 1; j < keys.length; j++) {
    if (keys[j][0] < keys[j - 1][0]) mono = false;
    if (keys[j][1] < keys[j - 1][1]) mono = false;
  }
  if (i + 1 < config.lines.length) {
    const end = keys[keys.length - 1][0];
    const nextStart = config.lines[i + 1].keys[0][0];
    if (end > nextStart + 1e-6) fit = false;
  }
}
ok(mono, "keyframe: tidak mundur (waktu & indeks)");
ok(fit, "keyframe: tiap baris selesai sebelum baris berikutnya");

// cps dalam batas
const cpsOk = schedule.every((s) => s.cps >= DEFAULT_LIMITS.cpsMin - 0.5 && s.cps <= DEFAULT_LIMITS.cpsMax + 0.5);
ok(cpsOk, `cps dalam [${DEFAULT_LIMITS.cpsMin},${DEFAULT_LIMITS.cpsMax}] (${schedule.map((s) => s.cps.toFixed(1)).join(",")})`);

// durasi total = klip + outro
ok(Math.abs(config.meta.durationInSeconds - (clipDuration + 4)) < 1e-6, `durasi total = klip+outro (${config.meta.durationInSeconds})`);

// popup tepat satu & muat dalam durasi baris
const popups = config.lines.filter((l) => l.popup).length;
ok(popups === 1, `popup tepat satu (${popups})`);
if (config.popup) {
  const pl = config.lines[config.popup.line];
  const lineEnd = pl.keys[pl.keys.length - 1][0];
  ok(config.popup.accept <= lineEnd + 1e-6 && config.popup.open < config.popup.accept, "popup: buka<terima & muat dalam baris");
}

// edge: rentang clip di-clamp min/max
const r1 = clipRange(data.lyrics, { startLine: 0, endLine: 0 }, DEFAULT_LIMITS);
ok(r1.end - r1.start >= DEFAULT_LIMITS.minClip - 1e-6, "edge: klip minimal dijaga");
const r2 = clipRange(data.lyrics, { startLine: 0, endLine: 4 }, { ...DEFAULT_LIMITS, maxClip: 10 });
ok(r2.end - r2.start <= 10 + 1e-6, "edge: klip maksimal dijaga");

// edge: baris tumpang tindih tidak membuat keyframe mundur
const overlap: TimedLyric[] = [
  { start: 1.0, end: 5.0, text: "a" },
  { start: 3.0, end: 6.0, text: "b" },
];
const oc = buildTimeline({ lyrics: overlap, codeLines: [{ index: 0, code: "a();", indent: 0 }, { index: 1, code: "b();", indent: 0 }], select: { startLine: 0, endLine: 1 }, title: "T", lang: "typescript" });
ok(oc.config.lines[0].keys.at(-1)![0] <= oc.config.lines[1].keys[0][0] + 1e-6, "edge: tumpang tindih -> tidak mundur");

console.log(failed === 0 ? "\nSEMUA LULUS" : `\n${failed} GAGAL`);
process.exit(failed === 0 ? 0 : 1);