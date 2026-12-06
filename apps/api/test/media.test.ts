import { test, expect } from "bun:test";
import { isAllowedUrl, videoId, rangeDuration, detectBlock, cleanupExpired, jobFileName, MediaError } from "../src/media/util";
import { validateUpload } from "../src/media/upload";

test("validasi URL", () => {
  expect(isAllowedUrl("https://youtu.be/x")).toBe(true);
  expect(isAllowedUrl("https://evil.com/x")).toBe(false);
  expect(videoId("https://www.youtube.com/watch?v=abc")).toBe("abc");
});

test("hitung rentang", () => {
  expect(rangeDuration(10, 40, 4, 120).duration).toBe(34);
  expect(() => rangeDuration(40, 10, 4, 120)).toThrow(MediaError);
  expect(() => rangeDuration(0, 200, 4, 120)).toThrow(MediaError);
});

test("deteksi blokir", () => {
  expect(detectBlock("Sign in to confirm you're not a bot")?.needsUpload).toBe(true);
  expect(detectBlock("normal output")).toBeUndefined();
});

test("cleanup & nama file", () => {
  expect(cleanupExpired([{ path: "a", expires: 1 }, { path: "b", expires: 9 }], 5)).toEqual(["a"]);
  expect(jobFileName("a/../b", "mp3")).toBe("ab.mp3");
});

test("validasi upload", () => {
  expect(validateUpload({ name: "x.mp3", size: 10 })).toBe("mp3");
  expect(() => validateUpload({ name: "x.exe", size: 10 })).toThrow(MediaError);
});