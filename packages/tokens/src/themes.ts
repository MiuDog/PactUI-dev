import type { ThemeManifest } from "./schema.js";

export const FONT_UI =
  '"Inter", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"JetBrains Mono", "Cascadia Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
export const FONT_DISPLAY = 'Georgia, "Noto Serif TC", "Songti TC", serif';

/** 簡潔淺色 — default. White stage, warm light-grey rail & sidebar, near-black primary, purple only for running/task. */
export const lightTheme: ThemeManifest = {
  id: "light",
  name: "簡潔淺色",
  version: 1,
  specVersion: 1,
  base: "light",
  author: "PactUI",
  description: "白色 stage、暖淺灰 rail 與 sidebar、近黑主要按鈕；紫色只用在任務與執行中徽章。",
  tokens: {
    color: {
      bg: "#ffffff",
      surface: "#ffffff",
      surface2: "#f6f6f4",
      hover: "#edece9",
      ink: "#1f1f1e",
      ink2: "#62625d",
      line: "#e5e4e0",
      accent: "#1f1f1e",
      accentInk: "#ffffff",
      rail: "#f6f6f4",
      railInk: "#55554f",
      railActive: "#ffffff",
      railActiveInk: "#1f1f1e",
      railHover: "#edece9",
      railLine: "#e2e1dd",
      mention: "#fbefc5",
      scrim: "rgba(20, 20, 18, 0.32)",
      shadow: "rgba(20, 20, 18, 0.08)",
      ok: "#2a7348",
      warn: "#965506",
      danger: "#b53229",
      info: "#6350cc",
    },
    radius: { sm: "8px", md: "12px" },
    border: { style: "solid", width: "1px" },
    font: { ui: FONT_UI, mono: FONT_MONO, display: FONT_DISPLAY },
    density: 1,
    motion: { fast: "120ms", normal: "200ms" },
  },
};

/** 簡潔深色 */
export const darkTheme: ThemeManifest = {
  id: "dark",
  name: "簡潔深色",
  version: 1,
  specVersion: 1,
  base: "dark",
  author: "PactUI",
  description: "深灰 stage 與 sidebar、淺色主要按鈕；狀態色提高明度以維持對比。",
  tokens: {
    color: {
      bg: "#141414",
      surface: "#1c1c1c",
      surface2: "#181818",
      hover: "#272727",
      ink: "#ececea",
      ink2: "#a6a6a2",
      line: "#2e2e2d",
      accent: "#ececea",
      accentInk: "#141414",
      rail: "#181818",
      railInk: "#bdbdb9",
      railActive: "#2c2c2c",
      railActiveInk: "#ffffff",
      railHover: "#232323",
      railLine: "#2a2a29",
      mention: "#4a3f17",
      scrim: "rgba(0, 0, 0, 0.55)",
      shadow: "rgba(0, 0, 0, 0.4)",
      ok: "#5fc68a",
      warn: "#f0b44c",
      danger: "#f2786e",
      info: "#a99bff",
    },
    radius: { sm: "8px", md: "12px" },
    border: { style: "solid", width: "1px" },
    font: { ui: FONT_UI, mono: FONT_MONO, display: FONT_DISPLAY },
    density: 1,
    motion: { fast: "120ms", normal: "200ms" },
  },
};

/** 高對比 — black canvas, white lines, yellow primary, square corners, slightly larger. */
export const highContrastTheme: ThemeManifest = {
  id: "high-contrast",
  name: "高對比",
  version: 1,
  specVersion: 1,
  base: "dark",
  author: "PactUI",
  description: "純黑底、白色邊框、黃色主要動作、直角，整體放大 8%。",
  tokens: {
    color: {
      bg: "#000000",
      surface: "#000000",
      surface2: "#0d0d0d",
      hover: "#262626",
      ink: "#ffffff",
      ink2: "#e0e0e0",
      line: "#ffffff",
      accent: "#ffd400",
      accentInk: "#000000",
      rail: "#000000",
      railInk: "#ffffff",
      railActive: "#ffd400",
      railActiveInk: "#000000",
      railHover: "#262626",
      railLine: "#ffffff",
      mention: "#554400",
      focus: "#ffd400",
      scrim: "rgba(0, 0, 0, 0.7)",
      shadow: "rgba(0, 0, 0, 0)",
      ok: "#00e676",
      warn: "#ffd400",
      danger: "#ff7070",
      info: "#66ccff",
      task: { todo: "#e0e0e0", inProgress: "#66ccff", blocked: "#ff7070", inReview: "#ffd400", done: "#00e676", cancelled: "#bdbdbd" },
      actor: { user: "#ffffff", worker: "#ffd400", agent: "#66ccff", system: "#e0e0e0" },
    },
    radius: { sm: "0px", md: "0px", lg: "0px", full: "0px" },
    border: { style: "solid", width: "1px" },
    font: { ui: FONT_UI, mono: FONT_MONO, display: FONT_UI },
    density: 1.08,
    motion: { fast: "100ms", normal: "160ms" },
  },
};

export const BUILTIN_THEMES: readonly ThemeManifest[] = [lightTheme, darkTheme, highContrastTheme];

export const DEFAULT_THEME_ID = "light";

export function getBuiltinTheme(id: string): ThemeManifest | undefined {
  return BUILTIN_THEMES.find((t) => t.id === id);
}
