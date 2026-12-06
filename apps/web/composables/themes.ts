// Preset tema. Warna dapat diubah -> pratinjau (CSS var) ikut berubah.
import type { StyleId } from "./types";

export type ThemeColors = {
  bg: string;
  text: string;
  bloom: string;
  error: string;
  keyword: string;
  string: string;
  func: string;
};

export const THEMES: Record<StyleId, ThemeColors> = {
  warm: {
    bg: "#0B0E14",
    text: "#ABB2BF",
    bloom: "#FFAE42",
    error: "#FF6B3D",
    keyword: "#C678DD",
    string: "#98C379",
    func: "#61AFEF",
  },
  matrix: {
    bg: "#04110A",
    text: "#B8E6C4",
    bloom: "#39FF88",
    error: "#FF5C5C",
    keyword: "#2FE6C8",
    string: "#9CFF57",
    func: "#4FD1FF",
  },
  mono: {
    bg: "#0D0D0D",
    text: "#E6E6E6",
    bloom: "#FFFFFF",
    error: "#FF8A8A",
    keyword: "#B0B0B0",
    string: "#D0D0D0",
    func: "#8A8A8A",
  },
};

export const styleLabel: Record<StyleId, string> = {
  warm: "Hangat",
  matrix: "Matrix",
  mono: "Mono",
};