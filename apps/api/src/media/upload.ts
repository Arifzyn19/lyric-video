// Validasi & simpan file upload user. Murni untuk validasi; simpan pakai node:fs.
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { MediaError } from "./util";

export const MAX_UPLOAD_MB = 100;
const ALLOWED_EXT = new Set(["mp3", "m4a", "wav", "aac", "ogg", "flac", "opus", "webm", "mp4"]);

export type UploadMeta = { name: string; size: number; type?: string };

const extOf = (name: string): string => name.split(".").pop()?.toLowerCase() ?? "";

/** Validasi tipe (ext) + ukuran maksimum. */
export const validateUpload = (f: UploadMeta, maxMb = MAX_UPLOAD_MB): string => {
  const ext = extOf(f.name);
  if (!ALLOWED_EXT.has(ext)) throw new MediaError("BAD_TYPE", `tipe file tidak didukung: ${ext || "(tanpa ext)"}`);
  if (!Number.isFinite(f.size) || f.size <= 0) throw new MediaError("EMPTY", "file kosong");
  if (f.size > maxMb * 1024 * 1024) throw new MediaError("TOO_BIG", `ukuran melebihi ${maxMb}MB`);
  return ext;
};

/** Simpan byte upload ke path tujuan (dibuat oleh store). */
export const saveUpload = async (destDir: string, fileName: string, bytes: Uint8Array | ArrayBuffer): Promise<string> => {
  const dest = resolve(destDir, fileName);
  if (!dest.startsWith(resolve(destDir))) throw new MediaError("BAD_PATH", "path di luar direktori job");
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  await writeFile(dest, data);
  return dest;
};