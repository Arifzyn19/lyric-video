// VideoConfig: satu-satunya sumber data untuk composition.
// Server mengirim objek ini; komponen visual tidak membaca konstanta global.

export type LangId = "typescript" | "python";

export type Keyframe = [timeSeconds: number, charIndexReached: number];

export type CodeLine = {
  text: string;
  keys: Keyframe[];
  popup?: boolean;
};

export type Theme = {
  bg: string;
  text: string;
  bloom: string;
  error: string;
  syntax: {
    keyword: string;
    string: string;
    func: string;
    variable: string;
    comment: string;
    boolean: string;
    class: string;
    operator: string;
  };
};

export type Editor = {
  fileName: string;
  lang: LangId;
  font: number;
  lineHeight: number;
  breadcrumb: string;
  statusBar: string;
};

export type Camera = {
  baseTiltX: number;
  baseTiltY: number;
  baseTiltZ: number;
  endTiltX: number;
  endTiltY: number;
  endTiltZ: number;
  drift: number; // pengali amplitudo drift sinusoidal
  introFrom: number;
  introTo: number;
  linePulse: number;
  pullbackScale: number;
  popupBias: number;
  perspective: number;
};

export type Popup = {
  line: number;
  col: number;
  open: number;
  select: [number, number];
  accept: number;
  items: string[];
  selectedFinal: number;
  signature: string;
};

export type Outro = {
  command: string;
  error: string;
  stack: string;
  duration: number; // detik, default 4
  whoosh: number; // detik, kapan whoosh mulai
};

export type AudioConfig = {
  src: string;
  volume: number;
  fadeOut: number; // detik
};

export type VideoConfig = {
  meta: {
    fps: number;
    width: number;
    height: number;
    durationInSeconds: number; // dihitung dari klip + outro
  };
  theme: Theme;
  editor: Editor;
  geometry: {
    worldW: number;
    worldH: number;
    gutter: number;
    titleH: number;
    tabH: number;
    crumbH: number;
    termTop: number;
    statusH: number;
  };
  lines: CodeLine[];
  camera: Camera;
  popup?: Popup;
  outro: Outro;
  audio?: AudioConfig;
  // fase timing (detik) yang menggerakkan kamera & transisi
  timing: {
    terminal: number;
    termArrive: number;
    cmdStart: number;
    cmdEnd: number;
    error: number;
    pullback: number;
    pullbackEnd: number;
    fadeStart: number;
  };
};

const num = (v: unknown, name: string, min = -Infinity): number => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min) {
    throw new Error(`VideoConfig: "${name}" harus number >= ${min}`);
  }
  return v;
};

const str = (v: unknown, name: string): string => {
  if (typeof v !== "string") throw new Error(`VideoConfig: "${name}" harus string`);
  return v;
};

const color = (v: unknown, name: string): string => {
  const s = str(v, name);
  if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s)) {
    throw new Error(`VideoConfig: "${name}" harus warna hex (#rgb atau #rrggbb)`);
  }
  return s;
};

const arr = <T>(v: unknown, name: string): T[] => {
  if (!Array.isArray(v)) throw new Error(`VideoConfig: "${name}" harus array`);
  return v as T[];
};

const obj = (v: unknown, name: string): Record<string, unknown> => {
  if (typeof v !== "object" || v === null) throw new Error(`VideoConfig: "${name}" harus object`);
  return v as Record<string, unknown>;
};

/** Validasi penuh di batas masuk composition. Tolak dengan pesan jelas. */
export const validateConfig = (input: unknown): VideoConfig => {
  const c = obj(input, "root");

  const m = obj(c.meta, "meta");
  const fps = num(m.fps, "meta.fps", 1);
  const width = num(m.width, "meta.width", 1);
  const height = num(m.height, "meta.height", 1);
  const durationInSeconds = num(m.durationInSeconds, "meta.durationInSeconds", 1);

  const th = obj(c.theme, "theme");
  const sx = obj(th.syntax, "theme.syntax");
  const theme: Theme = {
    bg: color(th.bg, "theme.bg"),
    text: color(th.text, "theme.text"),
    bloom: color(th.bloom, "theme.bloom"),
    error: color(th.error, "theme.error"),
    syntax: {
      keyword: color(sx.keyword, "theme.syntax.keyword"),
      string: color(sx.string, "theme.syntax.string"),
      func: color(sx.func, "theme.syntax.func"),
      variable: color(sx.variable, "theme.syntax.variable"),
      comment: color(sx.comment, "theme.syntax.comment"),
      boolean: color(sx.boolean, "theme.syntax.boolean"),
      class: color(sx.class, "theme.syntax.class"),
      operator: color(sx.operator, "theme.syntax.operator"),
    },
  };

  const ed = obj(c.editor, "editor");
  const lang = str(ed.lang, "editor.lang") as LangId;
  if (lang !== "typescript" && lang !== "python") {
    throw new Error(`VideoConfig: "editor.lang" harus "typescript" atau "python"`);
  }
  const editor: Editor = {
    fileName: str(ed.fileName, "editor.fileName"),
    lang,
    font: num(ed.font, "editor.font", 1),
    lineHeight: num(ed.lineHeight, "editor.lineHeight", 1),
    breadcrumb: str(ed.breadcrumb, "editor.breadcrumb"),
    statusBar: str(ed.statusBar, "editor.statusBar"),
  };

  const g = obj(c.geometry, "geometry");
  const geometry = {
    worldW: num(g.worldW, "geometry.worldW", 1),
    worldH: num(g.worldH, "geometry.worldH", 1),
    gutter: num(g.gutter, "geometry.gutter", 0),
    titleH: num(g.titleH, "geometry.titleH", 0),
    tabH: num(g.tabH, "geometry.tabH", 0),
    crumbH: num(g.crumbH, "geometry.crumbH", 0),
    termTop: num(g.termTop, "geometry.termTop", 0),
    statusH: num(g.statusH, "geometry.statusH", 0),
  };

  const lines = arr<CodeLine>(c.lines, "lines").map((ln, i) => {
    const l = obj(ln, `lines[${i}]`);
    const keys = arr<Keyframe>(l.keys, `lines[${i}].keys`).map((k, j) => {
      if (!Array.isArray(k) || k.length !== 2) {
        throw new Error(`VideoConfig: lines[${i}].keys[${j}] harus [time, charIndex]`);
      }
      return [num(k[0], `lines[${i}].keys[${j}][0]`, 0), num(k[1], `lines[${i}].keys[${j}][1]`, 0)] as Keyframe;
    });
    return { text: str(l.text, `lines[${i}].text`), keys, popup: l.popup === true };
  });

  const cam = obj(c.camera, "camera");
  const camera: Camera = {
    baseTiltX: num(cam.baseTiltX, "camera.baseTiltX"),
    baseTiltY: num(cam.baseTiltY, "camera.baseTiltY"),
    baseTiltZ: num(cam.baseTiltZ, "camera.baseTiltZ"),
    endTiltX: num(cam.endTiltX, "camera.endTiltX"),
    endTiltY: num(cam.endTiltY, "camera.endTiltY"),
    endTiltZ: num(cam.endTiltZ, "camera.endTiltZ"),
    drift: num(cam.drift, "camera.drift", 0),
    introFrom: num(cam.introFrom, "camera.introFrom", 0.01),
    introTo: num(cam.introTo, "camera.introTo", 0.01),
    linePulse: num(cam.linePulse, "camera.linePulse", 0),
    pullbackScale: num(cam.pullbackScale, "camera.pullbackScale", 0.01),
    popupBias: num(cam.popupBias, "camera.popupBias", 0),
    perspective: num(cam.perspective, "camera.perspective", 1),
  };

  let popup: Popup | undefined;
  if (c.popup !== undefined) {
    const p = obj(c.popup, "popup");
    const sel = arr<number>(p.select, "popup.select");
    if (sel.length !== 2) throw new Error(`VideoConfig: "popup.select" harus [t0, t1]`);
    popup = {
      line: num(p.line, "popup.line", 0),
      col: num(p.col, "popup.col", 0),
      open: num(p.open, "popup.open", 0),
      select: [num(sel[0], "popup.select[0]", 0), num(sel[1], "popup.select[1]", 0)],
      accept: num(p.accept, "popup.accept", 0),
      items: arr<string>(p.items, "popup.items").map((it, i) => str(it, `popup.items[${i}]`)),
      selectedFinal: num(p.selectedFinal, "popup.selectedFinal", 0),
      signature: str(p.signature, "popup.signature"),
    };
  }

  const o = obj(c.outro, "outro");
  const outro: Outro = {
    command: str(o.command, "outro.command"),
    error: str(o.error, "outro.error"),
    stack: str(o.stack, "outro.stack"),
    duration: num(o.duration, "outro.duration", 0),
    whoosh: num(o.whoosh, "outro.whoosh", 0),
  };

  let audio: AudioConfig | undefined;
  if (c.audio !== undefined) {
    const a = obj(c.audio, "audio");
    audio = {
      src: str(a.src, "audio.src"),
      volume: num(a.volume, "audio.volume", 0),
      fadeOut: num(a.fadeOut, "audio.fadeOut", 0),
    };
  }

  const tm = obj(c.timing, "timing");
  const timing = {
    terminal: num(tm.terminal, "timing.terminal", 0),
    termArrive: num(tm.termArrive, "timing.termArrive", 0),
    cmdStart: num(tm.cmdStart, "timing.cmdStart", 0),
    cmdEnd: num(tm.cmdEnd, "timing.cmdEnd", 0),
    error: num(tm.error, "timing.error", 0),
    pullback: num(tm.pullback, "timing.pullback", 0),
    pullbackEnd: num(tm.pullbackEnd, "timing.pullbackEnd", 0),
    fadeStart: num(tm.fadeStart, "timing.fadeStart", 0),
  };

  return {
    meta: { fps, width, height, durationInSeconds },
    theme,
    editor,
    geometry,
    lines,
    camera,
    popup,
    outro,
    audio,
    timing,
  };
};