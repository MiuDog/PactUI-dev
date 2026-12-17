# 成本效益與可行性評估

評估對象是 [README](../README.md#核心價值工作空間) 的核心價值「工作空間」：一個沒有實際功能的基地層，接上 AI 能力、互動介面、工作模式與 agent 編組，並能把整個工作空間打包成範本。

> 依據：本 repo 的產品報告（[analysis/](../README.md#分析)，表中編號指各報告的項目）、[里程碑](../spec/08-milestones.md) 與程式目錄現況；沒有安裝、沒有執行。第一到三節只列事實與來源；第四節是 chiayu 要求的看法，和事實分開寫。

## 一、工作空間與範本的現有覆蓋

| 產品 | 做到什麼 | 停在哪裡 | 出處 |
| :--- | :--- | :--- | :--- |
| [Agor](../analysis/agor.md) | 一個工作區裡有 branch 與 worktree、2D 畫布、多 runtime 的 session、有身分與記憶的 Teammate、共享 Knowledge；agent 經 MCP 使用和 UI 相同的 API | Teammate 從框架 repo 建立，沒有把整個工作區打包成範本；介面是 Agor 自己的畫布；授權 BUSL-1.1，不允許拿編排功能提供給第三方 | AG1–AG3、AG6–AG10、AG13 |
| [OwnPilot](../analysis/ownpilot.md) | 個人 AI 平台：多模型、擴充套件、skills、自訂資料表、長期記憶、Soul agent、crew、工作流、觸發器 | 功能都是內建的；第三方不能換掉介面；沒有整套環境的範本 | OP1–OP20 |
| [Dify](../analysis/dify.md) | 模型、工具、推理迴圈、端點、資料源、觸發六種外掛；應用可發佈成網頁或 API | 沒有介面外掛；記憶綁在各自的應用 | DF6–DF7 |
| [Open WebUI](../analysis/open-webui.md) | Pipe、Filter、Action、Event、Tools；可從社群庫匯入 | 介面只能加按鈕與嵌入 HTML；記憶只在自己的介面裡 | OW1–OW7 |
| [Hermes Agent](../analysis/hermes-agent.md) | 每個 agent 一個 profile（設定、記憶、技能、排程、人格檔）；可從其他 agent 匯入設定與記憶；對外有 ACP、OpenAI 相容 API、MCP | 打包單位是單一 agent，不含介面與多 agent 分工 | H5、H24–H28 |
| [goose](../analysis/goose.md) | recipe 可分享、排程；可做預設好供應商與擴充的自家發行版 | 打包的是工作流程與 agent 設定，不含介面與共享狀態 | GS1–GS7、GS11 |
| [Claude Code](../analysis/claude-code.md)、[Codex](../analysis/codex.md) | 外掛把 skills、subagent、hooks、MCP server 打包成一個單位，有市集 | 打包的是工作模式的零件；介面與任務狀態不在裡面 | CC1–CC6、CX7–CX8 |
| [n8n](../analysis/n8n.md)、[Make](../analysis/make.md) | 工作流範本（n8n 9,000 多個、Make 收到 13,660 個）；n8n 可匯出匯入 | 範本單位是一條工作流；n8n 匯出時憑證密鑰不會帶走 | N2、N18、MK5 |
| [Prototyper](../analysis/prototyper.md) | `workspace_export` 匯出看板上的圖形、程式碼與檔案 | 匯出的是產出物，不是可重用的工作環境 | PT11 |
| [OpenSpec](../analysis/openspec.md) | 規格放在獨立 repo，以 git 分享，一個變更可跨多個程式 repo | 只有規格 | OS6 |
| [Letta](../analysis/letta.md) | 記憶區塊可掛給多個 agent；MemFS 把上下文用 git 追蹤並同步到 GitHub | 曾有的 AgentFile（`.af`）匯入匯出已移除 | LT2、LT4 |

**邊界整理**：把工作模式的零件打包（外掛、recipe、profile、工作流範本）已經很普遍。把介面、工作模式、agent 編組與共享工作狀態一起打包成可重用的範本，在上述產品中沒有出現。

## 二、PactUI 現況

程式做到 M2「接上 agent」，約 2.9 萬行 TypeScript。已有：事件日誌與投影、Team／Project／Task、即時同步、Decision 單一核准點、任務驗收條件、MCP server（8 個工具）、Host Runner 與 ACP client 端、單 agent harness `builtin.focus`、四區殼層、42 個附 AI 說明（`*.meta.ts`）的元件。

## 三、各層還要做什麼

| 層 | 已有 | 還要做 | 依賴與難處 |
| :--- | :--- | :--- | :--- |
| 介面（[問題一](problem-1-interaction.md)） | 殼層、42 個元件與 meta、Decision 介面 | 第三方 UI 外掛（M8）；agent 即時設計介面 | 生成式 UI 的標準還在變動（[A2UI](../analysis/a2ui.md)、[MCP Apps](../analysis/mcp-apps.md)、[AG-UI](../analysis/ag-ui.md)） |
| 工作模式（[問題二](problem-2-work-patterns.md)） | `builtin.focus` 一個 | harness 模組與契約（[D-0015](../decisions/0015-harness-modules-and-contracts.md)）；工作模式抽出 | 抽出方式尚未定 |
| agent 編組與上下文（[問題三](problem-3-multi-agent.md)） | Host Runner、ACP client 端、單 agent | Worker、記憶池、白板與懸賞（M4）；多角色 harness（M5） | 各家 agent CLI 的行為與權限介面不同 |
| 開發者能力層（[問題四](problem-4-harness-protocol.md)） | REST、WebSocket、SDK、MCP server | ACP agent 端（M3）；harness 模組 SDK | ACP 線上協定是 v1、v2 仍是草案，client 要自己補 8 項，各家另有私有擴充（[AC10–AC13](../analysis/acp-agent-client.md)） |
| 工作空間與範本 | Team 與 Project 兩層、事件日誌 | 繼承、沉澱、匯出（M6）；範本格式 | 範本裡的 agent 來源、憑證、外部工具不能直接搬走；Letta 移除 AgentFile 是同類做法收掉的例子 |

## 四、看法（chiayu 要求）

當成一般產品，不算樂觀；當成自用工具並先驗證一件事，可以樂觀。

本專案的定位是實驗性專案，不以市場為導向，通過驗證後才考慮公開（見 [README](../README.md#專案定位)），因此以下以自用工具的情況為準；「一般產品」的部分只作對照。

理由：

1. **單層都有人做，大廠也在吸收。** 四個問題的覆蓋表各有 8 到 13 個產品；外掛、MCP Apps、A2UI 這類標準都在快速變動。PactUI 每一層都接著一個會變的東西，維護成本會一直存在。
2. **價值只在組合時出現，而組合要走完 M3 到 M6。** 在那之前，用起來和現有工具差不多。
3. **範本可攜性是硬問題。** 範本含 agent 來源、憑證、外部工具時就很難搬到別的環境。
4. **沒有功能的基地層有冷啟動問題。** 基地本身不提供價值，價值來自模組，目前會寫模組的只有 chiayu。現有產品沒有的部分是共享工作狀態，也就是任務、Decision、驗收與記憶。

值得做的前提：

- 每週真的在多個 agent 或介面之間切換，而且常丟失上下文或已做的決定。
- 同一套工作空間建好後，會在第二、第三個專案重用。
- 每個月追標準與各家 agent CLI 變動的時間，負擔得起。

能檢驗這些前提、成本最低的做法：不先做模組契約，用 M2 現有的程式與 MCP server 手動搭一個實際使用的工作空間（例如 AI 穩定開發流程，讓 Claude Code 與 Codex 共用同一份任務、Decision 與驗收），用兩週；再手動把它複製到第二個專案當範本，記下哪些能重用、哪些壞掉。

離這個構想最近的是 Agor（工作區、多 runtime、Teammate、共享 Knowledge、MCP 同一套 API）與 OwnPilot（個人平台，功能最廣，但全內建）。
