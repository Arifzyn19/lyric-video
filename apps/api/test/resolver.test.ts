import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseLrc, parseSubtitles, parseWordJson } from "../src/resolver/parse";
import { scoreCandidate } from "../src/resolver/score";
import { resolveLyrics } from "../src/resolver";
import type { Adapter, Query } from "../src/resolver/types";

const dir = resolve(import.meta.dir, "..", "fixtures");
const read = (f: string) => readFileSync(resolve(dir, f), "utf8");

test("parse LRC standar", () => {
  const c = parseLrc(read("sample.lrc"));
  expect(c.sync).toBe("line");
  expect(c.lines.length).toBe(6);
});

test("parse enhanced LRC per kata", () => {
  const c = parseLrc(read("enhanced.lrc"));
  expect(c.sync).toBe("word");
  expect(c.lines[0].words?.length).toBe(3);
});

test("parse SRT & VTT", () => {
  expect(parseSubtitles(read("sample.srt")).lines.length).toBe(3);
  expect(parseSubtitles(read("sample.vtt")).lines.length).toBe(3);
});

test("parse JSON per kata", () => {
  const c = parseWordJson(read("words.json"));
  expect(c.sync).toBe("word");
  expect(c.lines[0].words?.length).toBe(2);
});

test("skor: sinkron > polos, durasi salah dihukum, judul asing ditolak", () => {
  const q: Query = { title: "Lagu Palsu", artist: "Artis Palsu", duration: 180 };
  const base = { title: "Lagu Palsu", artist: "Artis Palsu", duration: 180, lines: parseLrc(read("sample.lrc")).lines };
  const word = scoreCandidate({ ...base, source: "w", sync: "word" }, q, 10);
  const plain = scoreCandidate({ ...base, source: "p", sync: "plain" }, q, 10);
  const wrongDur = scoreCandidate({ ...base, source: "d", sync: "line", duration: 60 }, q, 10);
  const bad = scoreCandidate({ ...base, source: "t", sync: "word", title: "Totally Other" }, q, 10);
  expect(word.score).toBeGreaterThan(plain.score);
  expect(wrongDur.score).toBeLessThan(word.score);
  expect(bad.score).toBeLessThan(0.2);
});

test("kegagalan satu adapter tidak merusak lain", async () => {
  const q: Query = { title: "X" };
  const adapters: Adapter[] = [
    { id: "ok", priority: 1, enabled: true, search: async () => [{ source: "ok", sync: "line", lines: parseLrc(read("sample.lrc")).lines, title: "X" }] },
    { id: "err", priority: 2, enabled: true, search: async () => { throw new Error("x"); } },
    { id: "off", priority: 3, enabled: false, search: async () => [] },
  ];
  const res = await resolveLyrics(q, adapters, { timeoutMs: 500 });
  expect(res.selected?.source).toBe("ok");
  expect(res.statuses.find((s) => s.source === "err")?.status).toBe("error");
});