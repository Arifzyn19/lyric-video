// Prompt sistem + pemanggilan provider. Keluaran diharapkan JSON array.
import type { GenOptions, LlmProvider } from "./types";

export const SYSTEM_PROMPT = `Kamu mengubah lirik lagu menjadi kode yang valid dan "terbaca" seperti cerita.
Aturan:
- Satu baris kode per satu baris lirik, urutan sama.
- Identifier camelCase (TypeScript) atau snake_case (Python).
- Boleh memakai kata lirik asli sebagai nama metode/variabel.
- Baris lirik terakhir menjadi "throw new Error(...)" (TS) atau "raise ..." (Python) sebagai punchline.
- Kode hanya teks tampilan, tidak pernah dieksekusi: JANGAN pakai eval, fetch, import, require, exec.
- Keluaran HANYA JSON array, tiap elemen: {"index":number,"code":string,"indent":number,"popup":boolean}.
- Maksimal satu elemen punya popup=true.`;

const userPrompt = (lyrics: string[], o: GenOptions, repair?: string): string => {
  const head = `Bahasa kode: ${o.lang}. Nama fungsi: ${o.fnName}. Judul: ${o.title}.\nLirik (${lyrics.length} baris):\n`;
  const body = lyrics.map((l, i) => `${i}: ${l}`).join("\n");
  const fix = repair ? `\nPerbaiki kesalahan berikut dan keluarkan ulang JSON lengkap:\n${repair}` : "";
  return head + body + fix;
};

/** Panggil LLM, kembalikan teks mentah (di-parse oleh pemanggil). */
export const callLlm = async (provider: LlmProvider, lyrics: string[], o: GenOptions, repair?: string): Promise<string> =>
  provider.complete(SYSTEM_PROMPT, userPrompt(lyrics, o, repair));

/** Provider OpenAI-compatible via fetch (tanpa SDK). */
export const openAiProvider = (opts: { apiKey: string; model: string; baseUrl?: string }): LlmProvider => ({
  id: opts.model,
  async complete(system, user) {
    const res = await fetch(`${opts.baseUrl ?? "https://api.openai.com/v1"}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${opts.apiKey}` },
      body: JSON.stringify({
        model: opts.model,
        temperature: 0.3,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
    const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return j.choices?.[0]?.message?.content ?? "";
  },
});