import { createContext, useContext, useMemo, type ReactNode } from "react";

/**
 * Strings the components render on their own (aria labels, default button text).
 * Defaults are zh-Hant; apps pass translated strings through <UiStringsProvider>
 * so the library itself stays free of an i18n dependency.
 */
export const DEFAULT_UI_STRINGS = {
  close: "關閉",
  openSidebar: "開啟側欄",
  sidebar: "側欄",
  toggleInspector: "切換 inspector",
  resizeSidebar: "調整側欄寬度",
  resizeInspector: "調整 inspector 寬度",
  details: "詳情",
  send: "送出",
  attach: "附加檔案",
  removeAttachment: "移除附件",
  composerPlaceholder: "輸入訊息，@ 提及成員或 Worker，/ 指令",
  mention: "提及成員或 Worker",
  mentionSuggestions: "提及建議",
  commandSuggestions: "指令建議",
  search: "搜尋",
  clearSearch: "清除搜尋",
  loading: "載入中",
  retry: "重試",
  technicalDetails: "技術細節",
  offline: "目前離線，顯示最後同步的資料",
  reconnecting: "重新連線中…",
  dismiss: "關閉通知",
  more: "更多",
  breadcrumb: "麵包屑",
  commandPalette: "指令面板",
  commandPalettePlaceholder: "搜尋指令、Project、任務…",
  noResults: "沒有符合的結果",
  thought: "思考",
  thoughtCollapsed: "思考（已折疊）",
  plan: "計畫",
  presence: (n: number) => `${n} 人在線上`,
  unassigned: "未指派",
  answered: "已回答",
  expired: "已逾時",
  emptyColumn: "沒有任務",
  copy: "複製",
  copied: "已複製",
  toolInput: "參數",
  toolOutput: "結果",
  newFile: "新檔案",
  unchangedLines: (n: number) => `${n} 行未變更`,
  remaining: "剩餘",
  tool: {
    running: "執行中",
    done: "完成",
    failed: "失敗",
    waiting: "等待核准",
  },
  run: {
    pending: "排隊中",
    running: "執行中",
    waiting_decision: "等待決定",
    completed: "完成",
    failed: "失敗",
    cancelled: "已取消",
  },
};

export type UiStrings = typeof DEFAULT_UI_STRINGS;

type DeepPartial<T> = { [K in keyof T]?: T[K] extends (...a: never[]) => unknown ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K] };

const Ctx = createContext<UiStrings>(DEFAULT_UI_STRINGS);

export function UiStringsProvider({ strings, children }: { strings: DeepPartial<UiStrings>; children: ReactNode }) {
  const value = useMemo<UiStrings>(
    () => ({
      ...DEFAULT_UI_STRINGS,
      ...strings,
      tool: { ...DEFAULT_UI_STRINGS.tool, ...strings.tool },
      run: { ...DEFAULT_UI_STRINGS.run, ...strings.run },
    }) as UiStrings,
    [strings],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUiStrings(): UiStrings {
  return useContext(Ctx);
}
