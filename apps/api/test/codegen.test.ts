import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { validate, fallbackLines, bracketsBalanced } from "../src/codegen/validate";
import { generate, parseLlmJson } from "../src/codegen/generate";

const lyrics = readFileSync(resolve(import.meta.dir, "..", "fixtures", "lyrics.txt"), "utf8")
  .trim()
  .split("\n")
  .map((s) => s.trim())
  .filter(Boolean);

test("validator kurung & panjang", () => {
  expect(bracketsBalanced("a(b[c]);")).toBe(true);
  expect(bracketsBalanced("a(b;")).toBe(false);
  const long = lyrics.map((_, i) => ({ index: i, code: "x".repeat(80), indent: 0 }));
  expect(validate({ lines: long, lyricCount: lyrics.length, maxLineLen: 64, lang: "typescript" }).ok).toBe(false);
});

test("fallback deterministik lolos validasi", () => {
  const fb = fallbackLines(lyrics, "python", 64);
  expect(fb.length).toBe(lyrics.length);
  expect(validate({ lines: fb, lyricCount: lyrics.length, maxLineLen: 64, lang: "python" }).ok).toBe(true);
});

test("parse code fence", () => {
  const p = parseLlmJson('```\n[{"index":0,"code":"a();","indent":0}]\n```');
  expect(p[0].code).toBe("a();");
});

test("tanpa LLM -> fallback; provider gagal -> fallback", async () => {
  const a = await generate(lyrics, { lang: "typescript", title: "X" });
  expect(a.usedFallback).toBe(true);
  const b = await generate(lyrics, {
    lang: "typescript",
    title: "X",
    provider: { id: "x", complete: async () => { throw new Error("e"); } },
  });
  expect(b.usedFallback).toBe(true);
});