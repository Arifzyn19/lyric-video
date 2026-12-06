// Render satu still dari config contoh (atau --props <file.json>).
// Pakai: bun run src/render-still.ts [frame] [out.png] [--props file.json]
import { resolve } from "node:path";

const args = process.argv.slice(2);
const propsIdx = args.indexOf("--props");
const propsFile = propsIdx >= 0 ? args[propsIdx + 1] : undefined;
const positional = args.filter((a, i) => !(i === propsIdx || i === propsIdx + 1));
const frame = positional[0] ?? "0";
const out = resolve(positional[1] ?? `still-${frame}.png`);

const cmd = ["remotion", "still", "Dumes", out, `--frame=${frame}`];
if (propsFile) cmd.push(`--props=${resolve(propsFile)}`);

console.log(`Render still frame ${frame} -> ${out}`);
const proc = Bun.spawn(["npx", ...cmd], { stdio: "inherit", cwd: resolve(import.meta.dir, "..") });
const code = await proc.exited;
process.exit(code);