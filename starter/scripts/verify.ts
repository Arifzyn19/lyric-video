// Verifikasi manual fungsi murni: ketikan, posisi kursor, tokenizer.
// Pakai: bun run src/verify.ts
import { charsTyped, cursorAt, cursorWorld, lineStart } from "../src/script";
import { tokenize } from "../src/languages";
import { validateConfig } from "../src/config";
import { exampleConfig } from "../src/config.example";

let failed = 0;
const ok = (cond: boolean, msg: string) => {
  if (cond) console.log(`  ok  ${msg}`);
  else {
    console.error(`FAIL  ${msg}`);
    failed++;
  }
};
const eq = (a: unknown, b: unknown, msg: string) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg} (${JSON.stringify(a)} === ${JSON.stringify(b)})`);

// --- charsTyped ---
const line = exampleConfig.lines[0]; // "async function dumes() {" typed 1.0..3.0
eq(charsTyped(line, 0.5), 0, "charsTyped: sebelum mulai = 0");
eq(charsTyped(line, 3.0), line.text.length, "charsTyped: selesai = panjang penuh");
const mid = charsTyped(line, 2.0);
ok(mid > 0 && mid < line.text.length, `charsTyped: tengah antara 0..panjang (${mid})`);
const blank = exampleConfig.lines[3]; // baris kosong
eq(charsTyped(blank, 10), 0, "charsTyped: baris kosong = 0");

// monotonik: tidak pernah mundur
let prev = -1;
let mono = true;
for (let t = 0; t <= 54; t += 0.1) {
  const c = charsTyped(line, t);
  if (c < prev) mono = false;
  prev = c;
}
ok(mono, "charsTyped: monotonik non-decrement");

// --- cursorAt ---
eq(cursorAt(exampleConfig.lines, 0.5), { line: 0, col: 0 }, "cursorAt: awal = baris 0 kolom 0");
const cEnd = cursorAt(exampleConfig.lines, 47.5);
eq(cEnd.line, exampleConfig.lines.length - 1, "cursorAt: akhir = baris terakhir");
ok(cEnd.col >= 0, "cursorAt: kolom akhir valid");

// --- cursorWorld ---
const w = cursorWorld(exampleConfig, 2.0);
ok(w.x > 0 && w.y > 0, `cursorWorld: koordinat positif (${w.x.toFixed(1)}, ${w.y.toFixed(1)})`);

// --- lineStart ---
eq(lineStart(blank), Infinity, "lineStart: baris tanpa key = Infinity");

// --- tokenizer (TypeScript) ---
const theme = exampleConfig.theme;
const ts = tokenize("const x = foo(1); // hi", "typescript", theme);
ok(ts.some((t) => t.text === "const" && t.color === theme.syntax.keyword), "tokenizer TS: 'const' = keyword");
ok(ts.some((t) => t.text === "foo" && t.color === theme.syntax.func), "tokenizer TS: 'foo(' = fungsi");
ok(ts.some((t) => t.italic && t.color === theme.syntax.comment), "tokenizer TS: komentar italic");
ok(ts.some((t) => t.text === "=" && t.color === theme.syntax.operator), "tokenizer TS: '=' = operator");

// --- tokenizer (Python) beda dari TS ---
const py = tokenize("def foo(x):  # hi", "python", theme);
ok(py.some((t) => t.text === "def" && t.color === theme.syntax.keyword), "tokenizer PY: 'def' = keyword");
ok(py.some((t) => t.italic && t.color === theme.syntax.comment), "tokenizer PY: '#' komentar");
const pyBool = tokenize("return True", "python", theme);
ok(pyBool.some((t) => t.text === "True" && t.color === theme.syntax.boolean), "tokenizer PY: 'True' = boolean");

// --- validasi config ---
let threw = false;
try {
  validateConfig({ ...exampleConfig, theme: { ...theme, bg: "not-a-color" } });
} catch {
  threw = true;
}
ok(threw, "validateConfig: tolak warna invalid");
const valid = validateConfig(exampleConfig);
eq(valid.meta.durationInSeconds, 54, "validateConfig: config contoh valid");

console.log(failed === 0 ? "\nSEMUA LULUS" : `\n${failed} GAGAL`);
process.exit(failed === 0 ? 0 : 1);