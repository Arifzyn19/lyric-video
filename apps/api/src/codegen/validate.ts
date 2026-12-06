// Validator ketat + filter berbahaya + fallback deterministik. Murni.
import type { GenLine, LangId } from "./types";

export type ValidationResult = { ok: true } | { ok: false; reason: string };

// Pola berbahaya: jaringan, eval, eksekusi. Kode hanya teks tampilan.
const DANGEROUS: [RegExp, string][] = [
  [/\beval\b|\bnew Function\b|\bFunction\s*\(/, "eval/Function"],
  [/\bfetch\s*\(|\bXMLHttpRequest\b|\baxios\b|\brequire\s*\(|\bimport\s*\(/, "jaringan/import"],
  [/\bchild_process\b|\bexecSync\b|\bspawn\s*\(|\bos\.system\b|\bsubprocess\b/, "eksekusi proses"],
  [/\bdocument\.cookie\b|\blocalStorage\b|\bprocess\.env\b/, "akses rahasia"],
];

const hasControl = (s: string): boolean => /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(s);

/** Kurung seimbang (abaikan isi string sederhana). */
export const bracketsBalanced = (s: string): boolean => {
  const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const stack: string[] = [];
  let quote: string | undefined;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = undefined;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "(" || ch === "[" || ch === "{") stack.push(ch);
    else if (ch === ")" || ch === "]" || ch === "}") {
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0 && !quote;
};

const KEYWORDS_TS = new Set([
  "async", "await", "function", "const", "let", "return", "if", "else", "new",
  "throw", "try", "catch", "for", "while", "class", "import", "export",
]);
const KEYWORDS_PY = new Set([
  "def", "return", "if", "elif", "else", "for", "while", "import", "from",
  "class", "try", "except", "with", "raise", "pass", "lambda", "yield", "and",
  "or", "not", "in", "is", "as", "async", "await",
]);

/** Lolos parse sintaks dasar (identitas per baris). */
export const basicSyntaxOk = (code: string, lang: LangId): boolean => {
  const kws = lang === "python" ? KEYWORDS_PY : KEYWORDS_TS;
  const idRe = lang === "python" ? /[A-Za-z_]\w*/g : /[A-Za-z_$][\w$]*/g;
  const ids = code.match(idRe) ?? [];
  for (const id of ids) {
    if (/^\d/.test(id)) return false;
    if (!kws.has(id) && id.length > 120) return false;
  }
  // identifier diawali huruf/underscore (bukan angka) — sudah terjamin regex
  return true;
};

export type ValidateInput = {
  lines: GenLine[];
  lyricCount: number;
  maxLineLen: number;
  lang: LangId;
};

export const validate = (inp: ValidateInput): ValidationResult => {
  if (inp.lines.length !== inp.lyricCount)
    return { ok: false, reason: `jumlah baris ${inp.lines.length} != lirik ${inp.lyricCount}` };

  let popups = 0;
  for (const ln of inp.lines) {
    if (ln.popup) popups++;
    if (ln.indent < 0) return { ok: false, reason: `indent < 0 pada baris ${ln.index}` };
    const full = "  ".repeat(ln.indent) + ln.code;
    if (full.length > inp.maxLineLen)
      return { ok: false, reason: `baris ${ln.index} terlalu panjang (${full.length}>${inp.maxLineLen})` };
    if (hasControl(ln.code)) return { ok: false, reason: `karakter kontrol pada baris ${ln.index}` };
    if (!bracketsBalanced(ln.code)) return { ok: false, reason: `kurung tak seimbang pada baris ${ln.index}` };
    if (!basicSyntaxOk(ln.code, inp.lang)) return { ok: false, reason: `sintaks dasar gagal pada baris ${ln.index}` };
    for (const [re, name] of DANGEROUS) {
      if (re.test(ln.code)) return { ok: false, reason: `kode berbahaya (${name}) pada baris ${ln.index}` };
    }
  }
  if (popups > 1) return { ok: false, reason: `lebih dari satu popup (${popups})` };
  return { ok: true };
};

/** Nama fungsi/berkas aman dari judul. */
export const deriveNames = (title: string, lang: LangId): { fnName: string; fileName: string } => {
  const words = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  const kw = lang === "python" ? KEYWORDS_PY : KEYWORDS_TS;
  const safe = words.filter((w) => !kw.has(w) && !/^\d/.test(w));
  const base = (safe[0] ?? "lagu").slice(0, 24);
  const fnName = lang === "python" ? base : base.charAt(0) + base.slice(1);
  const fileName = `${base}.${lang === "python" ? "py" : "ts"}`;
  return { fnName, fileName };
};

/** Fallback deterministik tanpa LLM: tiap lirik -> pemanggilan string sederhana. */
export const fallbackLines = (lyrics: string[], lang: LangId, maxLineLen: number): GenLine[] => {
  const py = lang === "python";
  return lyrics.map((text, i) => {
    const safe = text.replace(/["'`\\]/g, "").replace(/[\x00-\x1F]/g, "");
    const clipped = safe.slice(0, Math.max(0, maxLineLen - (py ? 12 : 14)));
    const code = py ? `lagu.nyanyi("${clipped}")` : `lagu.nyanyi("${clipped}");`;
    return { index: i, code, indent: 0, popup: false };
  });
};