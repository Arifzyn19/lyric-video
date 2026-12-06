import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildTimeline, clipRange, DEFAULT_LIMITS, type TimedLyric } from "../src/timeline/build";
import type { GenLine } from "../src/codegen/types";

const data = JSON.parse(readFileSync(resolve(import.meta.dir, "..", "fixtures", "timeline.json"), "utf8")) as {
  lyrics: TimedLyric[];
  codeLines: GenLine[];
};

test("build menghasilkan config valid & monotonik", () => {
  const out = buildTimeline({ lyrics: data.lyrics, codeLines: data.codeLines, select: { startLine: 0, endLine: 4 }, title: "Hujan", lang: "typescript" });
  expect(out.config.lines.length).toBe(5);
  for (let i = 0; i < out.config.lines.length; i++) {
    const k = out.config.lines[i].keys;
    for (let j = 1; j < k.length; j++) {
      expect(k[j][0]).toBeGreaterThanOrEqual(k[j - 1][0]);
      expect(k[j][1]).toBeGreaterThanOrEqual(k[j - 1][1]);
    }
    if (i + 1 < out.config.lines.length) {
      expect(k[k.length - 1][0]).toBeLessThanOrEqual(out.config.lines[i + 1].keys[0][0] + 1e-6);
    }
  }
  expect(out.config.meta.durationInSeconds).toBeCloseTo(out.clipDuration + 4, 5);
});

test("clipRange clamp min/max", () => {
  const r = clipRange(data.lyrics, { startLine: 0, endLine: 0 }, DEFAULT_LIMITS);
  expect(r.end - r.start).toBeGreaterThanOrEqual(DEFAULT_LIMITS.minClip - 1e-6);
});