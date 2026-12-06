// Tipe keluaran generator lirik->kode.
export type LangId = "typescript" | "python";

export type GenOptions = {
  lang: LangId;
  title: string;
  fnName?: string; // diisi oleh generate (diturunkan dari judul)
  maxLines?: number; // default 16
  maxLineLen?: number; // default 64
};

export type GenLine = {
  index: number; // indeks lirik
  code: string; // teks kode (tanpa indent awal)
  indent: number; // tingkat indentasi (0 = top-level)
  popup?: boolean; // memicu IntelliSense (maks 1 per lagu)
};

export type GenResult = {
  fnName: string;
  fileName: string;
  lines: GenLine[];
  usedFallback: boolean;
  attempts: number;
  provider: string;
};

/** Antarmuka tipis penyedia LLM — mudah diganti. */
export type LlmProvider = {
  id: string;
  complete(system: string, user: string): Promise<string>;
};