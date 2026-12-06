// Verifikasi manual resolver: parser, skor, status per sumber. Tanpa jaringan.
// Pakai: bun run scripts/verify.ts  (atau: esbuild bundle lalu node)
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseLrc, parseSubtitles, parseWordJson, parseAny } from "../src/resolver/parse";
import { scoreCandidate, rank } from "../src/resolver/score";
import { resolveLyrics } from "../src/resolver";
import type { Adapter, Query } from "../src/resolver/types";

const here = fileURLToPath(new URL(".", import.meta.url));
const dir = resolve(here, "..", "fixtures");
const read = (f: string) => readFileSync(resolve(dir, f), "utf8");

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(`  ${cond ? "ok " : "FAIL"} ${msg}`);
  if (!cond) failed++;
};

// --- Parser LRC ---
const lrc = parseLrc(read("sample.lrc"));
ok(lrc.sync === "line", "LRC: sync = line");
ok(lrc.lines.length === 6, `LRC: 6 baris (timestamp ganda -> 2 cue, dapat ${lrc.lines.length})`);
ok(lrc.lines[0].start === 1.0, "LRC: baris pertama mulai 1.0s");
ok(lrc.lines.some((l) => l.text === ""), "LRC: baris kosong dipertahankan");
ok(lrc.lines.some((l) => l.start === 7.25) && lrc.lines.some((l) => l.start === 9.0), "LRC: timestamp ganda -> cue pada 7.25 dan 9.0");

// --- Enhanced LRC (kata) ---
const en = parseLrc(read("enhanced.lrc"));
ok(en.sync === "word", "Enhanced LRC: sync = word");
ok((en.lines[0].words?.length ?? 0) === 3, `Enhanced: 3 kata di baris 1 (dapat ${en.lines[0].words?.length})`);

// --- SRT ---
const srt = parseSubtitles(read("sample.srt"));
ok(srt.sync === "line", "SRT: sync = line");
ok(srt.lines.length === 3, "SRT: 3 baris");
ok(srt.lines[0].start === 1.0 && srt.lines[0].end === 3.0, "SRT: start/end benar");

// --- VTT ---
const vtt = parseSubtitles(read("sample.vtt"));
ok(vtt.lines.length === 3, "VTT: 3 baris");
ok(vtt.lines[0].text === "Baris satu palsu", "VTT: teks benar");

// --- JSON per kata ---
const js = parseWordJson(read("words.json"));
ok(js.sync === "word", "JSON: sync = word");
ok(js.lines.length === 2 && (js.lines[0].words?.length ?? 0) === 2, "JSON: 2 baris, 2 kata/baris");

// --- parseAny deteksi otomatis ---
ok(parseAny(read("sample.srt")).sync === "line", "parseAny: deteksi SRT");
ok(parseAny(read("sample.lrc")).sync === "line", "parseAny: deteksi LRC");

// --- Skor ---
const q: Query = { title: "Lagu Palsu", artist: "Artis Palsu", duration: 180 };
const base = { title: "Lagu Palsu", artist: "Artis Palsu", duration: 180, lines: parseLrc(read("sample.lrc")).lines };
const word = scoreCandidate({ ...base, source: "w", sync: "word" }, q, 10);
const line = scoreCandidate({ ...base, source: "l", sync: "line" }, q, 10);
const plain = scoreCandidate({ ...base, source: "p", sync: "plain" }, q, 10);
ok(word.score > line.score && line.score > plain.score, `skor: word(${word.score.toFixed(2)}) > line(${line.score.toFixed(2)}) > plain(${plain.score.toFixed(2)})`);

const wrongDur = scoreCandidate({ ...base, source: "d", sync: "line", duration: 60 }, q, 10);
ok(wrongDur.score < line.score, `skor: durasi salah dihukum (${wrongDur.score.toFixed(2)} < ${line.score.toFixed(2)})`);

const badTitle = scoreCandidate({ ...base, source: "t", sync: "word", title: "Entirely Different Song" }, q, 10);
ok(badTitle.score < 0.2, `skor: judul tak mirip ditolak (${badTitle.score.toFixed(2)} < 0.2)`);

const ranked = rank([plain, word, line]);
ok(ranked[0].source === "w", "rank: word menang");

// --- Status per sumber + kegagalan sebagian tidak merusak ---
const mock = (id: string, prio: number, fn: Adapter["search"], enabled = true): Adapter => ({ id, priority: prio, enabled, search: fn });
const adapters: Adapter[] = [
  mock("found", 10, async () => [{ ...base, source: "found", sync: "line" }]),
  mock("empty", 20, async () => []),
  mock("boom", 30, async () => {
    throw new Error("jaringan mati");
  }),
  mock("off", 40, async () => [], false),
];
const res = await resolveLyrics(q, adapters, { timeoutMs: 1000 });
const byId = Object.fromEntries(res.statuses.map((s) => [s.source, s.status]));
ok(byId.found === "found", "status: found = found");
ok(byId.empty === "empty", "status: empty = empty");
ok(byId.boom === "error", "status: boom = error");
ok(byId.off === "disabled", "status: off = disabled");
ok(res.selected?.source === "found", "status: tetap terpilih walau ada yang gagal");

// --- Tabel status untuk satu lagu contoh ---
console.log("\nTabel status (contoh):");
console.log("  sumber   status    detail");
for (const s of res.statuses) console.log(`  ${s.source.padEnd(8)} ${s.status.padEnd(9)} ${s.detail ?? ""}`);
console.log(`  terpilih: ${res.selected?.source} (skor ${res.selected?.score.toFixed(2)})`);

console.log(failed === 0 ? "\nSEMUA LULUS" : `\n${failed} GAGAL`);
process.exit(failed === 0 ? 0 : 1);