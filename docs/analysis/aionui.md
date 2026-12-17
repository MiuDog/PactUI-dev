# AionUi：產品功能與能力邊界

> 狀態：第 2 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（2026-12-17）；沒有安裝、沒有執行。技術棧與 Dockerfile 的描述沿用第 1 版（2026-12-07）。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 AionUi

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | iOfficeAI 的開源「Cowork」桌面與網頁 app：內建 agent 引擎，讓 agent 在使用者電腦上讀檔、寫程式、做 Office 文件與排程自動化；也接數十種外部 CLI agent | [README][readme] |
| 自我定位 | 對照 Claude Cowork：跨平台、多模型、多介面、有排程、免費 | [README][readme] |
| 授權與費用 | Apache-2.0，免費；模型費用另計 | [README][readme] |
| 規模 | 約 34k stars、6,002 commits（GitHub 頁面 2026-11-05 存檔） | [GitHub][gh] |
| 執行環境 | macOS、Windows、Linux 桌面、Homebrew；WebUI 模式可當獨立 HTTP server 跑在區網或伺服器；資料全部存本機 SQLite | [README][readme] |
| 技術 | Electron 前端（AionUi）＋本機後端（AionCore）；內建 agent 引擎 aionrs；TypeScript、Bun；repo 有 Dockerfile 但 README 沒說明 Docker 流程（第 1 版觀察） | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 Agent 與模型

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AI1 | 內建 agent | 內建 aionrs 引擎，不需另裝 CLI；貼 API key 即可；檔案讀寫、網頁搜尋、圖片生成、MCP 工具 | — | 免費（模型另計） | [README][readme] | P3 | |
| AI2 | 模型平台 | 30 多個平台：Gemini、Vertex AI、Anthropic、OpenAI、AWS Bedrock、DeepSeek、OpenRouter、xAI 與多個中國平台；本地經 Ollama、LM Studio；可接 NewAPI 閘道 | — | 依模型計費 | [README][readme] | P3 | |
| AI3 | 外部 CLI agent | 自動偵測 Claude Code、Codex、Qwen Code、Gemini CLI、Goose、OpenClaw、Augment Code、CodeBuddy、Kimi CLI、OpenCode、Hermes Agent、Cursor Agent 等；平行 session、各自獨立上下文；部分 agent 有 YOLO 全自動模式 | 每個對話的上下文獨立 | 自備 agent | [README][readme] | P3 | |
| AI4 | MCP 統一管理 | 一處管理 MCP 工具，依各 agent 的能力注入或同步相容的傳輸方式 | — | 免費 | [README][readme] | P10、Q2 | |

### 2.2 Team Mode

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AI5 | Leader 拆解與委派 | Leader agent 收指令、拆子任務，經內建 Team MCP Server 委派給 Teammate 平行執行；Leader 可把附件傳給 Teammate | Leader 後端限 Claude Code、Codex、Hermes Agent、Gemini、Snow CLI、Aion CLI；外部 agent 經 ACP 接入，具備 `mcpCapabilities.stdio` 的 ACP 後端自動支援 | 免費（耗 token） | [README][readme] | P5、P10 | |
| AI6 | 信箱與任務板 | Teammate 經非同步信箱與任務板共享結果；所有 agent 讀寫同一個資料夾 | 信箱與任務板在 AionUi 介面內 | 免費 | [README][readme] | P2、P5 | |
| AI7 | 動態成員與權限 | 執行中可增減 Teammate；沒回應的 agent 自動標失敗、可一鍵移除；每個 agent 有自己的權限確認對話框，側欄顯示待核准數 | 權限確認逐 agent 處理 | 免費 | [README][readme] | P6 | |

### 2.3 助理、技能與產出

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AI8 | 內建助理 | 21 個：Cowork、PPT Creator、Morph PPT（含 3D）、Pitch Deck、Dashboard、Word、Word 表單、Excel、學術論文、財務模型、3D 遊戲、UI/UX、以檔案做規劃、角色扮演等；規則以 Markdown 撰寫、可自訂 | — | 免費 | [README][readme] | — | |
| AI9 | 三層技能 | 內建、自訂、擴充（Extension SDK）；每個對話可個別啟用或排除，標題列有技能指示器 | — | 免費 | [README][readme] | Q2、T3 | |
| AI10 | Office 產出 | 由 OfficeCLI 與 `pptx`、`docx`、`xlsx` skills 產生可編輯檔案 | — | 免費 | [README][readme] | — | |
| AI11 | 預覽面板 | PDF、Word、Excel、PPT、程式碼、Markdown、圖片、HTML、diff 等 10 多種格式；自動追蹤檔案變更；Markdown、程式碼、HTML 可直接編輯；多分頁 | — | 免費 | [README][readme] | — | |

### 2.4 自動化與遠端

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AI12 | 排程任務 | cron（含時區）、固定間隔、一次性；接續既有對話或每次開新對話；agent 可在對話中自己建排程；每個任務可設模型、工作目錄、推理強度 | 執行中防止系統睡眠，醒來後偵測錯過的觸發；需要本機持續開著 | 免費 | [README][readme] | — | |
| AI13 | WebUI | 瀏覽器從手機、平板、其他電腦存取；QR code 或密碼登入 | — | 免費 | [README][readme] | P2 | |
| AI14 | 聊天平台 | Telegram、飛書、釘釘（AI 卡片串流）、個人微信 | 企業微信、Slack、Discord 標示即將推出 | 免費 | [README][readme] | P2 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **共享狀態**：Team Mode 的任務板、信箱與共用資料夾在 AionUi 內；其他介面讀不到。
- **記憶**：上下文以對話為單位，存在本機 SQLite。
- **協作流程**：固定為 Leader 拆解、Teammate 執行。
- **接入**：AionUi 是 ACP 與 MCP 的使用端（client）。

## 四、第 1 版留下的問題

第 1 版（原 `prior-art/references/aionui.md`）向 chiayu 提的問題，照原樣保留：

1. 你想像的「多角色協作」，跟 Team Mode 的 Leader＋Teammates 模式一樣嗎？還是 PM agent、開發 agent、審查 agent 要有固定職責與審核關卡？
2. 排程任務（定時喚醒 agent）要不要列入 PactUI 範圍？（之後決定為 [D-0016](../decisions/0016-triggers-m7-5.md)）
3. 你參考它，是想讓 PactUI 也能當「非開發」的 Cowork 工具（文件、簡報），還是專注在軟體開發？

## 修訂紀錄

- 2026-12-07 第 1 版（`prior-art/references/aionui.md`）：依 README 寫成，含「要帶走的」「要避開」兩節，全文在 git 歷史。
- 2026-12-17 第 2 版：移到 `analysis/`，改成能力邊界分析表；重讀 README，新增 21 個助理、三層技能、排程細節與 Team Mode 的後端限制；拿掉建議性的段落。

[readme]: https://github.com/iOfficeAI/AionUi/blob/main/readme.md
[gh]: https://github.com/iOfficeAI/AionUi
