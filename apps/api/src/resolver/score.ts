// Skor kandidat + normalisasi judul/artis + fungsi bantu jaring.
import type { Candidate, Query, ScoredCandidate } from "./types";

/** Normalisasi: lowercase, buang diakritik, hanya huruf/angka/spasi. */
export const normalize = (s: string): string =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const NOISE = /\b(official|video|lyric|lyrics|audio|hd|hq|mv|music video|feat|ft|remaster|remastered|live|cover|with)\b/g;

/** Buang suffix/noise umum dari judul. */
export const cleanTitle = (s: string): string => normalize(s.replace(NOISE, " "));

const tokens = (s: string): string[] => s.split(" ").filter(Boolean);

/** Jaccard antar dua string ternormalisasi. */
export const tokenSim = (a: string, b: string): number => {
  const A = new Set(tokens(normalize(a)));
  const B = new Set(tokens(normalize(b)));
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
};

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** Skor 0..1 (semakin tinggi semakin cocok) + flag fallback. */
export const scoreCandidate = (c: Candidate, q: Query, sourcePriority = 50): ScoredCandidate => {
  // 1) kecocokan judul & artis
  let titleSim = 0;
  if (q.title) {
    const a = cleanTitle(q.title);
    const b = cleanTitle(c.title ?? "");
    titleSim = b ? (a === b ? 1 : tokenSim(a, b)) : 0.3; // sumber tanpa judul -> netral rendah
  }
  let artistSim = 0;
  if (q.artist) {
    const a = normalize(q.artist);
    const b = normalize(c.artist ?? "");
    artistSim = b ? (a === b || a.includes(b) || b.includes(a) ? 1 : tokenSim(a, b)) : 0.3;
  }

  // 2) sinkronisasi: per kata > per baris > polos
  const syncScore = c.sync === "word" ? 1 : c.sync === "line" ? 0.8 : 0.4;

  // 3) durasi: cocok = bonus, melenceng = hukum, tak dilaporkan = netral
  let durScore = 0.5;
  if (q.duration && c.duration) {
    const diff = Math.abs(q.duration - c.duration);
    durScore = diff <= 3 ? 1 : clamp01(1 - diff / 30); // 0..1, 30s selisih -> 0
  }

  // 4) kewajaran jumlah baris
  const n = c.lines.length;
  const lineScore = n === 0 ? 0 : n < 4 ? 0.5 : n <= 200 ? 1 : 0.6;

  // bobot
  let score =
    0.34 * titleSim +
    0.16 * artistSim +
    0.28 * syncScore +
    0.16 * durScore +
    0.06 * lineScore;

  // prioritas sumber sebagai tie-breaker halus (0..1)
  score += (1 - clamp01(sourcePriority / 100)) * 0.03;

  // tolak bila judul jelas tidak mirip (keduanya ada & sangat rendah)
  const needsEvenTiming = c.sync === "plain";
  if (q.title && c.title && titleSim < 0.2) score *= 0.2;

  return { ...c, score: clamp01(score), sourcePriority, needsEvenTiming };
};

/** Urutkan menurun berdasarkan skor lalu prioritas sumber. */
export const rank = (list: ScoredCandidate[]): ScoredCandidate[] =>
  [...list].sort((a, b) => b.score - a.score || a.sourcePriority - b.sourcePriority);