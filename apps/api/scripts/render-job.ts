// Proses anak render (dipanggil worker). Render H.264 + progres ke file.
import { readFile, writeFile } from "node:fs/promises";
import { renderMedia, selectComposition } from "@remotion/renderer";

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const serveUrl = arg("serve")!;
const configPath = arg("config")!;
const out = arg("out")!;
const progressPath = arg("progress")!;
const fps = Number(arg("fps") ?? 60);
const width = Number(arg("width") ?? 1080);
const height = Number(arg("height") ?? 1920);
const crf = Number(arg("crf") ?? 18);
const chromium = arg("chromium");

const config = JSON.parse(await readFile(configPath, "utf8"));
const inputProps = { config };
const started = Date.now();

const composition = await selectComposition({ serveUrl, id: "Dumes", inputProps });
const totalFrames = composition.durationInFrames;
const totalSec = totalFrames / composition.fps;

await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  crf,
  outputLocation: out,
  inputProps,
  scale: 1,
  chromiumOptions: {
    ...(chromium ? { executablePath: chromium } : {}),
    gl: (process.env.REMOTION_GL ?? "swiftshader") as "swiftshader" | "swangle" | "angle" | "egl" | "vulkan" | "angle-egl",
  },
  concurrency: Number(process.env.REMOTION_CONCURRENCY ?? 1),
  onProgress: async ({ progress }) => {
    const elapsed = (Date.now() - started) / 1000;
    const etaSec = progress > 0 ? Math.max(0, elapsed / progress - elapsed) : totalSec;
    const status = progress < 0.9 ? "rendering" : "encoding";
    await writeFile(progressPath, JSON.stringify({ percent: Math.min(1, progress), etaSec, status })).catch(() => {});
  },
});

void fps;
void width;
void height;