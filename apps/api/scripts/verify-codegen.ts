// Verifikasi codegen: validator, fallback, parse, cache, mode tanpa LLM.
// Pakai: bun run scripts/verify-codegen.ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validate, bracketsBalanced, fallbackLines, deriveNames, basicSyntaxOk } from "../src/codegen/validate";
import { generate, parseLlmJson } from "../src/codegen/generate";
import type { GenLine, LlmProvider } from "../src/codegen/types";

const here = fileURLToPath(new URL(".", import.meta.url));
const lyrics = readFileSync(resolve(here, "..", "fixtures", "lyrics.txt"), "utf8")
  .trim()
  .split("\n")
  .map((s) => s.trim())
  .filter(Boolean);

let failed = 0;
const ok = (c: boolean, m: string) => {
  console.log(`  ${c ? "ok " : "FAIL"} ${m}`);
  if (!c) failed++;
};

// --- brackets & syntax ---
ok(bracketsBalanced('foo("a", {b: 1});'), "kurung: seimbang");
ok(!bracketsBalanced('foo("a";'), "kurung: tidak seimbang ditolak");
ok(basicSyntaxOk('const x = foo(1);', "typescript"), "sintaks: TS valid");
ok(basicSyntaxOk("def foo(x):\n    return x", "python"), "sintaks: Python valid");

// --- deriveNames ---
const names = deriveNames("Hujan Bulan", "typescript");
ok(names.fnName === "hujan" && names.fileName === "hujan.ts", `deriveNames TS: ${names.fnName}/${names.fileName}`);
const pyn = deriveNames("Hujan Bulan", "python");
ok(pyn.fileName === "hujan.py", `deriveNames PY: ${pyn.fileName}`);

// --- fallback deterministik ---
const fb = fallbackLines(lyrics, "typescript", 64);
ok(fb.length === lyrics.length, "fallback: jumlah baris = lirik");
ok(fb.every((l) => l.indent === 0 && !l.popup), "fallback: indent 0, tanpa popup");
const vfb = validate({ lines: fb, lyricCount: lyrics.length, maxLineLen: 64, lang: "typescript" });
ok(vfb.ok, `fallback: lolos validasi (${vfb.ok ? "ok" : vfb.reason})`);

// --- validator menolak berbahaya & salah ---
const bad: GenLine[] = lyrics.map((_, i) => ({ index: i, code: 'fetch("x");', indent: 0 }));
ok(!validate({ lines: bad, lyricCount: lyrics.length, maxLineLen: 64, lang: "typescript" }).ok, "validator: tolak fetch");
const wrongCount: GenLine[] = [{ index: 0, code: "x();", indent: 0 }];
ok(!validate({ lines: wrongCount, lyricCount: lyrics.length, maxLineLen: 64, lang: "typescript" }).ok, "validator: tolak jumlah salah");
const tooLong: GenLine[] = lyrics.map((_, i) => ({ index: i, code: "a".repeat(80), indent: 0 }));
ok(!validate({ lines: tooLong, lyricCount: lyrics.length, maxLineLen: 64, lang: "typescript" }).ok, "validator: tolak baris terlalu panjang");
const twoPopups: GenLine[] = lyrics.map((_, i) => ({ index: i, code: "lagu(i);", indent: 0, popup: true }));
ok(!validate({ lines: twoPopups, lyricCount: lyrics.length, maxLineLen: 64, lang: "typescript" }).ok, "validator: tolak >1 popup");

// --- parseLlmJson toleran code fence ---
const parsed = parseLlmJson('```json\n[{"index":0,"code":"a();","indent":0,"popup":false}]\n```');
ok(parsed.length === 1 && parsed[0].code === "a();", "parseLlmJson: buang code fence");

// --- mode tanpa LLM -> fallback layak ---
const noLlm = await generate(lyrics, { lang: "typescript", title: "Hujan Bulan" });
ok(noLlm.usedFallback && noLlm.lines.length === lyrics.length, "generate tanpa LLM: fallback, jumlah benar");
ok(validate({ lines: noLlm.lines, lyricCount: lyrics.length, maxLineLen: 64, lang: "typescript" }).ok, "generate tanpa LLM: lolos validasi");

// --- provider gagal -> fallback (tidak melempar) ---
const boom: LlmProvider = { id: "boom", complete: async () => { throw new Error("down"); } };
const fbRes = await generate(lyrics, { lang: "typescript", title: "X", provider: boom, maxAttempts: 2 });
ok(fbRes.usedFallback, "generate provider gagal: fallback");

// --- provider sukses -> dipakai, lalu cache ---
let calls = 0;
const good: LlmProvider = {
  id: "good",
  complete: async () => {
    calls++;
    return JSON.stringify(lyrics.map((_, i) => ({ index: i, code: `lagu.nyanyi(${i});`, indent: 0, popup: i === 1 })));
  },
};
const cache = new Map();
const r1 = await generate(lyrics, { lang: "typescript", title: "X", provider: good, cache });
ok(!r1.usedFallback && r1.provider === "good", "generate provider sukses: dipakai");
const r2 = await generate(lyrics, { lang: "typescript", title: "X", provider: good, cache });
ok(r2.provider === "cache" && calls === 1, "generate cache: panggilan kedua dari cache");

console.log(failed === 0 ? "\nSEMUA LULUS" : `\n${failed} GAGAL`);
process.exit(failed === 0 ? 0 : 1);