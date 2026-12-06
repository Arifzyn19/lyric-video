// Verifikasi render: preset, batas, ETA, progres, mesin status, posisi antrian,
// retensi, persist & tahan restart. Pakai: bun run scripts/verify-render.ts
import { mkdtempSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  presetSpec,
  checkLimits,
  progressOf,
  canTransition,
  queuePosition,
  isExpired,
  effectiveConcurrency,
  DEFAULT_LIMITS,
} from "../src/render/rules";
import { createJobStore } from "../src/render/store";

let failed = 0;
const ok = (c: boolean, m: string) => {
  console.log(`  ${c ? "ok " : "FAIL"} ${m}`);
  if (!c) failed++;
};

// preset
ok(presetSpec("fast").height === 960 && presetSpec("fast").fps === 30, "preset fast = 540x960@30");
ok(presetSpec("full").height === 1920 && presetSpec("full").fps === 60, "preset full = 1080x1920@60");

// batas
ok(checkLimits(30, "full") === undefined, "batas: 30s full ok");
ok(checkLimits(999, "full")?.code === "TOO_LONG", "batas: terlalu panjang ditolak");
ok(checkLimits(0, "full")?.code === "BAD_DURATION", "batas: durasi 0 ditolak");

// ETA & progres
const p = progressOf({ status: "rendering", renderedFrames: 300, totalFrames: 600, fpsRender: 10 });
ok(Math.abs(p.percent - 0.5) < 1e-6 && p.etaSec === 30, `progres: 50% ETA 30s (${p.percent}/${p.etaSec})`);
ok(progressOf({ status: "done", renderedFrames: 600, totalFrames: 600, fpsRender: 10 }).percent === 1, "progres: done = 100%");

// mesin status
ok(canTransition("queued", "preparing") && canTransition("rendering", "encoding"), "status: transisi valid");
ok(!canTransition("done", "rendering"), "status: done -> rendering ditolak");
ok(canTransition("failed", "queued"), "status: failed -> queued (retry) diizinkan");

// posisi antrian
ok(queuePosition("c", ["a", "b", "c"]) === 3 && queuePosition("x", ["a"]) === 0, "antrian: posisi 1-based");

// retensi & concurrency
ok(isExpired(0, DEFAULT_LIMITS.retentionMs + 1), "retensi: kedaluwarsa");
ok(!isExpired(Date.now(), Date.now()), "retensi: baru tidak kedaluwarsa");
ok(effectiveConcurrency(8, { ...DEFAULT_LIMITS, maxConcurrency: 1 }) === 1, "concurrency: dibatasi maxConcurrency");
ok(effectiveConcurrency(2, { ...DEFAULT_LIMITS, maxConcurrency: 8 }) === 2, "concurrency: ikut core");

// persist & tahan restart
const dir = mkdtempSync(resolve(fileURLToPath(new URL(".", import.meta.url)), "..", "..", ".tmp-render-"));
const store1 = createJobStore(dir);
await store1.init();
await store1.set("j1", { status: "rendering", progress: 0.3, preset: "full", etaSec: 10, queuePos: 0, createdAt: Date.now() });
await store1.set("j2", { status: "queued", preset: "fast", progress: 0, etaSec: 0, queuePos: 1, createdAt: Date.now() });
// simulasi restart: store baru baca dari disk
const store2 = createJobStore(dir);
await store2.init();
const j1 = store2.get("j1");
ok(j1?.status === "rendering" && j1.progress === 0.3, "persist: status rendering tersimpan setelah restart");
ok(store2.list().some((j) => j.id === "j2" && j.status === "queued"), "persist: job queued lain tidak rusak");
await store2.remove("j1");
ok(!store2.get("j1"), "persist: remove");
rmSync(dir, { recursive: true, force: true });

console.log(failed === 0 ? "\nSEMUA LULUS" : `\n${failed} GAGAL`);
process.exit(failed === 0 ? 0 : 1);