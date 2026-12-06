// Struktur internal hasil lirik + antarmuka adapter. Tanpa dependensi.

export type SyncType = "plain" | "line" | "word";

export type Query = {
  title?: string;
  artist?: string;
  album?: string;
  duration?: number; // detik
  youtubeUrl?: string;
};

export type Word = { text: string; start: number; end?: number };

export type LyricLine = {
  start?: number; // detik; undefined untuk lirik polos
  end?: number;
  text: string;
  words?: Word[]; // ada bila sinkron per kata
};

export type Candidate = {
  source: string;
  sync: SyncType;
  lines: LyricLine[];
  duration?: number; // durasi lagu yang dilaporkan sumber (detik)
  title?: string;
  artist?: string;
};

export type SourceStatus = "searching" | "found" | "empty" | "error" | "disabled";

export type StatusEntry = { source: string; status: SourceStatus; detail?: string };

export type ScoredCandidate = Candidate & {
  score: number;
  sourcePriority: number;
  needsEvenTiming?: boolean; // true bila lirik polos dipakai sebagai fallback
};

export type SearchResult = {
  query: Query;
  candidates: ScoredCandidate[];
  statuses: StatusEntry[];
  selected?: ScoredCandidate;
};

/** Adapter: cari kandidat untuk sebuah query. */
export type Adapter = {
  id: string;
  priority: number; // pemutus seri; lebih kecil = lebih diprioritaskan
  enabled: boolean;
  search(q: Query, signal?: AbortSignal): Promise<Candidate[]>;
};