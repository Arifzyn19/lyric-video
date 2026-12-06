// Logger terstruktur. Meredaksi lirik/audio user — hanya skema & durasi yang dicatat.
type Level = "info" | "warn" | "error";
export type LogFields = Record<string, unknown>;

const REDACT = new Set(["lyrics", "text", "code", "audio", "bytes", "content", "query"]);

const redact = (f: LogFields): LogFields => {
  const out: LogFields = {};
  for (const [k, v] of Object.entries(f)) out[k] = REDACT.has(k) ? "[redacted]" : v;
  return out;
};

export const createLogger = (sink: (line: string) => void = console.log, now: () => number = () => Date.now()) => {
  const emit = (level: Level, msg: string, fields: LogFields = {}) => {
    sink(JSON.stringify({ t: now(), level, msg, ...redact(fields) }));
  };
  return {
    info: (m: string, f?: LogFields) => emit("info", m, f),
    warn: (m: string, f?: LogFields) => emit("warn", m, f),
    error: (m: string, f?: LogFields) => emit("error", m, f),
  };
};