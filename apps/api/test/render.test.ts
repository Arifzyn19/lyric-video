import { test, expect } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { presetSpec, checkLimits, progressOf, canTransition, effectiveConcurrency, DEFAULT_LIMITS } from "../src/render/rules";
import { createJobStore } from "../src/render/store";

test("preset & batas", () => {
  expect(presetSpec("fast")).toEqual({ fps: 30, width: 540, height: 960 });
  expect(checkLimits(999, "full")?.code).toBe("TOO_LONG");
});

test("progres & status", () => {
  const p = progressOf({ status: "rendering", renderedFrames: 300, totalFrames: 600, fpsRender: 10 });
  expect(p.percent).toBeCloseTo(0.5, 5);
  expect(canTransition("rendering", "encoding")).toBe(true);
  expect(canTransition("done", "rendering")).toBe(false);
});

test("persist tahan restart", async () => {
  const dir = mkdtempSync(resolve(tmpdir(), "r-"));
  const s1 = createJobStore(dir);
  await s1.init();
  await s1.set("a", { status: "rendering", progress: 0.2, preset: "full", etaSec: 5, queuePos: 0, createdAt: Date.now() });
  const s2 = createJobStore(dir);
  await s2.init();
  expect(s2.get("a")?.progress).toBe(0.2);
  rmSync(dir, { recursive: true, force: true });
});

test("concurrency cap", () => {
  expect(effectiveConcurrency(8, { ...DEFAULT_LIMITS, maxConcurrency: 1 })).toBe(1);
});