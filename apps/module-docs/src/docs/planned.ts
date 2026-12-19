/**
 * Decided but not built. Each item names what would show up in code once built; the build fails when
 * that appears, so a shipped feature cannot stay labelled "planned".
 */
export interface PlannedItem {
  what: string;
  /** Where it would show up: a manifest/ActionDecl field, an error code, an MCP tool, a route prefix. */
  probe:
    | { manifestField: string }
    | { actionField: string }
    | { errorCode: string }
    | { mcpTool: string }
    | { route: string }
    | { eventType: string }
    | null;
}

export interface PlannedDecision {
  id: string;
  title: string;
  /** Path in the repo, linked to GitHub. */
  doc: string;
  spec: string | null;
  summary: string;
  items: PlannedItem[];
}

export const PLANNED: PlannedDecision[] = [
  {
    id: "D-0032",
    title: "模組即 harness：函式與格式的註冊 API（M2.6）",
    doc: "docs/decisions/0032-module-harness-registry.md",
    spec: "docs/spec/10-module-harness-registry.md",
    summary:
      "模組除了動作，還能宣告結構化資料格式、商業準則與上下文片段。Run 開始時核心把專案接上的所有模組合成一份「有效 harness」：函式、各槽位的格式、準則與上下文；AI 的產出要符合格式，不符合時退回重試最多 2 次，仍失敗就開待決。函式與格式只能在 manifest 宣告，API 只提供列出、查詢與驗證。",
    items: [
      { what: "manifest `formats`：結構化資料格式（schema、給 AI 的說明、範例、槽位、`owner`／`extend`、`when`）", probe: { manifestField: "formats" } },
      { what: "manifest `rules`：商業準則（指示、可自動檢查的條件、`before_action`／`on_output`／`turn_end`、`block`／`warn`）", probe: { manifestField: "rules" } },
      { what: "manifest `context`：不寫程式的上下文片段（Mustache 範本，只能用 `reads` 的欄位）", probe: { manifestField: "context" } },
      { what: "動作 `instructions`：給 AI 的用法，併入 MCP 工具說明", probe: { actionField: "instructions" } },
      { what: "動作 `outputFormat`：用已註冊的格式驗證輸出（和 `outputSchema` 擇一）", probe: { actionField: "outputFormat" } },
      { what: "動作 `guards`：呼叫前檢查，不通過回 `guard_failed`", probe: { actionField: "guards" } },
      { what: "`GET /workspaces/{W}/registry/functions`、`…/registry/formats`、`…/formats/{formatId}`、`POST …/formats/{formatId}/validate`", probe: { route: "/workspaces/{workspaceId}/registry" } },
      { what: "`GET /projects/{P}/harness`（合成結果）、`GET /projects/{P}/harness/preview?taskId=`、`PUT /projects/{P}/slots/{slot}`", probe: { route: "/projects/{projectId}/harness" } },
      { what: "`POST /runs/{R}/outputs`：交產出（給自建迴圈的 harness 用）", probe: { route: "/runs/{runId}/outputs" } },
      { what: "MCP `pactui_submit_output`、`pactui_get_output_formats`；`pactui_get_context` 多一個 `rules`", probe: { mcpTool: "pactui_submit_output" } },
      { what: "事件 `harness.composed`、`output.submitted`／`accepted`／`rejected`、`rule.violated`、`project.slot_owner_set`", probe: { eventType: "harness.composed" } },
      { what: "錯誤碼 `guard_failed`、`output_invalid`、`format_slot_conflict`、`format_not_found`、`format_incompatible_extend`", probe: { errorCode: "guard_failed" } },
    ],
  },
  {
    id: "定位",
    title: "介面就是模組；agent 只搜尋與啟用（D-0033 草案，待 chiayu 確認）",
    doc: "docs/spec/11-module-ui-layer.md",
    spec: null,
    summary:
      "工作介面與模組是同一件事：只能在設定裡啟用模組，啟用後它的介面才出現在 rail。agent 不自行開發模組，而是搜尋並啟用模組，導入層級由人決定；AI 的自由發揮限制在模組內部。",
    items: [
      { what: "`POST /workspaces/{W}/interfaces` 只保留排序與改名，啟用改在設定裡", probe: null },
      { what: "agent 的模組工具改成搜尋與啟用；`pactui_module_scaffold`／`check`／`pack`／`publish` 依新定位調整", probe: null },
    ],
  },
];
