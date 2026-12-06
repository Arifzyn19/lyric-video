// Tipe UI bersama (mirror sebagian respons apps/api).
export type Lang = "typescript" | "python";

export type SourceStatus = "searching" | "found" | "empty" | "error" | "disabled";
export type StatusEntry = { source: string; status: SourceStatus; detail?: string };

export type SearchCandidate = {
  source: string;
  sync: "plain" | "line" | "word";
  lines: { start?: number; end?: number; text: string }[];
  duration?: number;
  title?: string;
  artist?: string;
  score?: number;
};

export type SearchResponse = {
  query: { title?: string; artist?: string; youtubeUrl?: string; duration?: number };
  candidates: SearchCandidate[];
  statuses: StatusEntry[];
  selected?: SearchCandidate;
};

export type GenLine = { index: number; code: string; indent: number; popup?: boolean };
export type GenResult = { fnName: string; fileName: string; lines: GenLine[]; usedFallback: boolean; provider: string };

export type JobStatus = "queued" | "preparing" | "rendering" | "encoding" | "done" | "failed" | "expired";
export type Job = {
  id: string;
  status: JobStatus;
  progress: number;
  etaSec: number;
  queuePos: number;
  output?: string;
  error?: { code: string; message: string };
};

export type StyleId = "warm" | "matrix" | "mono";
export type FlowStep = 1 | 2 | 3;

export type FlowState = {
  step: FlowStep;
  query: string;
  search?: SearchResponse;
  chosen?: SearchCandidate;
  range: { startLine: number; endLine: number };
  lang: Lang;
  style: StyleId;
  code?: GenResult;
  job?: Job;
  audioFile?: File;
  error?: string;
  needsUpload?: boolean;
};