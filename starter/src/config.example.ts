// Config contoh: mereproduksi video "Dumes" lama secara identik.
// Dipakai untuk verifikasi still & sebagai titik awal server.
import type { CodeLine, VideoConfig } from "./config";

const FPS = 60;
const TOTAL_SECONDS = 54;

const HATI = `  hati.beri({ kepada: "kowe", respon: "oraNgerteni" });`;

const L = (text: string, t0: number, t1: number): CodeLine => {
  const indent = text.length - text.trimStart().length;
  return { text, keys: [[t0, indent], [t1, text.length]] };
};

const LINES: CodeLine[] = [
  L("async function dumes() {", 1.0, 3.0),
  L(`  const janji = await kowe.mblenjani("pasWingi");`, 4.0, 8.0),
  L(`  await aku.sikap({ tangisi: false, gondeli: false });`, 9.5, 13.5),
  { text: "", keys: [] },
  {
    text: HATI,
    popup: true,
    keys: [
      [15.0, 2],
      [16.0, 7],
      [18.0, 7],
      [18.05, 11],
      [18.4, 11],
      [21.5, HATI.length],
    ],
  },
  { text: "", keys: [] },
  L("  if (!kowe.punyaAti) {", 23.0, 26.0),
  L(`    aku.diSini({ status: "mbokSepeleke" });`, 28.0, 32.0),
  L("    kowe.peduli = false; // aku sing meduleke", 34.0, 38.0),
  L(`    throw new Error("Kowe kui cen menungso oratoto");`, 40.0, 45.0),
  L("  }", 45.5, 46.2),
  L("}", 46.6, 47.0),
];

export const exampleConfig: VideoConfig = {
  meta: { fps: FPS, width: 1080, height: 1920, durationInSeconds: TOTAL_SECONDS },
  theme: {
    bg: "#0B0E14",
    text: "#ABB2BF",
    bloom: "#FFAE42",
    error: "#FF6B3D",
    syntax: {
      keyword: "#C678DD",
      string: "#98C379",
      func: "#61AFEF",
      variable: "#E06C75",
      comment: "#5C6370",
      boolean: "#D19A66",
      class: "#E5C07B",
      operator: "#56B6C2",
    },
  },
  editor: {
    fileName: "dumes.ts",
    lang: "typescript",
    font: 46,
    lineHeight: 76,
    breadcrumb: "src > dumes.ts > dumes",
    statusBar: "main*  TypeScript  UTF-8  LF",
  },
  geometry: {
    worldW: 1760,
    worldH: 2000,
    gutter: 130,
    titleH: 72,
    tabH: 84,
    crumbH: 56,
    termTop: 1400,
    statusH: 60,
  },
  lines: LINES,
  camera: {
    baseTiltX: 9,
    baseTiltY: -13,
    baseTiltZ: -3.2,
    endTiltX: 3.5,
    endTiltY: -5,
    endTiltZ: -1.2,
    drift: 1.0,
    introFrom: 0.78,
    introTo: 1.12,
    linePulse: 0.035,
    pullbackScale: 0.575,
    popupBias: 190,
    perspective: 1400,
  },
  popup: {
    line: 4,
    col: 7,
    open: 16.0,
    select: [16.6, 17.5],
    accept: 18.0,
    items: ["bagi", "bales", "beri", "berhenti", "bilang"],
    selectedFinal: 2,
    signature: "beri(opts: { kepada, respon }): void",
  },
  outro: {
    command: "bun run dumes.ts",
    error: "Kowe kui cen menungso oratoto",
    stack: "    at dumes (dumes.ts:10:11)",
    duration: 4,
    whoosh: 52.1,
  },
  timing: {
    terminal: 50.0,
    termArrive: 50.8,
    cmdStart: 50.7,
    cmdEnd: 51.9,
    error: 52.1,
    pullback: 52.2,
    pullbackEnd: 53.4,
    fadeStart: 53.6,
  },
};