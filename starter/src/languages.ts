// Tokenizer tergantung bahasa. Aturan warna diambil dari theme.syntax.
import type { LangId, Theme } from "./config";

export type Tok = { text: string; color: string; italic?: boolean };

type LangDef = {
  keywords: Set<string>;
  booleans: Set<string>;
  classes: Set<string>;
  lineComment: string[]; // prefix komentar satu baris
  stringDelims: string[]; // pembuka string (penutup = sama)
};

const LANGS: Record<LangId, LangDef> = {
  typescript: {
    keywords: new Set([
      "async", "await", "function", "const", "let", "var", "return",
      "if", "else", "for", "while", "new", "throw", "class", "import",
      "from", "export", "default", "try", "catch", "finally", "typeof",
      "instanceof", "interface", "type", "extends", "implements", "void",
    ]),
    booleans: new Set(["true", "false", "null", "undefined"]),
    classes: new Set(["Error", "Promise", "Array", "Object", "String", "Number", "Boolean"]),
    lineComment: ["//"],
    stringDelims: ['"', "'", "`"],
  },
  python: {
    keywords: new Set([
      "def", "return", "if", "elif", "else", "for", "while", "import",
      "from", "as", "class", "try", "except", "finally", "with", "lambda",
      "yield", "async", "await", "pass", "raise", "in", "not", "and", "or",
      "is", "global", "nonlocal", "assert", "del",
    ]),
    booleans: new Set(["True", "False", "None"]),
    classes: new Set(["Exception", "ValueError", "TypeError", "KeyError", "IndexError"]),
    lineComment: ["#"],
    stringDelims: ['"', "'"],
  },
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Syntax = Theme["syntax"];
type ThemeColors = { text: string; syntax: Syntax };

/** Bangun regex tokenizer dari definisi bahasa. */
const buildRe = (lang: LangDef): RegExp => {
  const comment = lang.lineComment.map(escapeRe).join("|");
  const delim = lang.stringDelims.map(escapeRe).join("|");
  // urutan: komentar | string | kata | whitespace | karakter lain
  return new RegExp(
    `(${comment}.*$)|((?:${delim})(?:[^\\\\]|\\\\.)*?\\1)|(\\b[A-Za-z_]\\w*)|(\\s+)|(.)`,
    "g",
  );
};

const RE_CACHE: Partial<Record<LangId, RegExp>> = {};

/** Tokenisasi satu baris sesuai bahasa + palet tema. */
export const tokenize = (line: string, lang: LangId, theme: ThemeColors): Tok[] => {
  const def = LANGS[lang];
  const syntax = theme.syntax;
  let re = RE_CACHE[lang];
  if (!re) {
    re = buildRe(def);
    RE_CACHE[lang] = re;
  }
  const out: Tok[] = [];
  let m: RegExpExecArray | null;
  re.lastIndex = 0;
  while ((m = re.exec(line))) {
    const [full, comment, str, word, ws] = m;
    const after = line.slice(m.index + full.length);
    if (comment) out.push({ text: full, color: syntax.comment, italic: true });
    else if (str) out.push({ text: full, color: syntax.string });
    else if (word) {
      let color = syntax.variable;
      if (def.keywords.has(word)) color = syntax.keyword;
      else if (def.booleans.has(word)) color = syntax.boolean;
      else if (def.classes.has(word)) color = syntax.class;
      else if (after.startsWith("(")) color = syntax.func;
      out.push({ text: full, color });
    } else if (ws) out.push({ text: full, color: theme.text });
    else out.push({ text: full, color: full === "=" || full === "!" ? syntax.operator : theme.text });
  }
  return out;
};