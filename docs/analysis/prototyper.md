# Prototyper（prototyper.co）：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 範圍：Protochase, Inc. 的 Prototyper（prototyper.co），和 chiayu 自己的 MiuDog/prototyper 是不同的產品，只是同名。chiayu 2026-12-17 確認這個產品對應的階段是「prototyper 當 PactUI 上的旗艦模組」（[02](../02-product-overlap-analysis.md) 第 5.3 節 T7），不是 PactUI 本體目前的規劃階段。
> 依據：讀官網、定價頁、文件（Connect your agent、How the agent works、Tools reference、Skill: apps、Skill: sharing）、變更紀錄、安全頁與服務條款（2026-12-17 讀取）；沒有註冊、沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Prototyper

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | 雲端畫布上的 AI 原型工具，自稱讓「你的 coding agent 擅長設計」；內建 agent，也讓外部 coding agent 經 MCP 在同一張畫布上做畫面、圖表、投影片與可執行的 app | [官網][home] |
| 公司 | Protochase, Inc.；服務條款以荷蘭法為準據法 | [官網][home]、[服務條款][terms] |
| 發布 | 1.0 在 2026-06-25 發布；變更紀錄最新一則 2026-12-14，約每週一則 | [變更紀錄][changelog] |
| 執行環境 | 瀏覽器、雲端代管；文件沒有提到桌面版或自架 | [官網][home] |
| 授權與費用 | 閉源 SaaS。Free 0 元；Premium 每月 20 美元；Team 每人每月 30 美元；Business 每人每月 100 美元；Enterprise 洽詢（年繳價較低，頁面顯示區間） | [定價][pricing] |
| 產出的所有權 | 條款寫明使用者擁有輸入與產出（含產生的程式碼），並註明別人可能得到相似產出；條款沒有提到是否用內容訓練模型 | [服務條款][terms] |

## 二、功能與能力邊界

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| PT1 | 接外部 agent（MCP） | Claude Code、Codex、Cursor 與任何支援 streamable HTTP 的 MCP client 都能接同一個 `https://www.prototyper.co/api/mcp`；一行指令或貼一段設定提示即可，第一次在編輯器授權 | 只有 MCP 一條路，沒有 REST API；接外部 agent 不會解鎖內建 agent（內建 agent 屬於 Premium） | Free 每週 100 次工具呼叫；付費方案每人每週 100 萬次，Team 與 Business 共用額度；每週一 00:00 UTC 重置；讀、寫、建置、讀指令輸出都各算一次 | [Connect your agent][connect]、[定價][pricing] | P10、Q1、T1 | |
| PT2 | MCP 工具集 | 27 個工具：看板與頁面管理、虛擬檔案系統（讀、寫、grep、patch、刪除、shell）、畫布繪製（`scene_compose`、`scene_draw` 以 SVG 畫、`scene_layout` 由節點與連線排圖、`scene_render` 截圖）、app 建置執行、圖片上傳、Explore 搜尋、匯出與 GitHub | 工具參考頁沒有列參數；圖片只收 PNG、JPEG、GIF、WebP，單檔 10 MB；匯出與 GitHub 兩個工具要付費方案 | 同 PT1 的呼叫額度 | [Tools reference][tools] | P2、T3 | |
| PT3 | 共享畫布與即時協作 | 人與 agent 在同一張畫布上工作；每個人有自己的游標與名字顏色，agent 以頭像出現，外部 agent 的即時游標顯示它正在改哪裡，agent 作畫時畫面即時出現 | 即時協作要 Premium 以上；分享頁沒有寫評論功能，也沒有簡報模式 | Premium 起 | [變更紀錄][changelog]、[定價][pricing]、[Skill: sharing][sharing] | P2、P5 | |
| PT4 | 內建 agent 的步數與子 agent | 每次讀檔、改檔、指令、畫布變更都是一步；新建置 20 步、修改 16 步後暫停，單次請求上限 25 步，回「continue」繼續；工作可拆時自動開子 agent，最多同時 4 個，每個可再開一層 | 文件沒有寫子 agent 之間如何避免改到同一處；免費方案內建 agent 只做「第一個設計」 | 模型分 Fast、Balanced、Most capable；Free 只能用 Sonnet 系列，付費方案可用全部模型；Premium 附 20 美元 AI 額度，之後按量計費（費率沒有公開） | [How the agent works][agents]、[定價][pricing] | P3、P5、Q1 | |
| PT5 | 高風險操作的核准 | 刪檔、會移除或截斷檔案的指令、在終端機打字、寫入連接的 GitHub repo 之前停下來問；可選核准、一律允許、拒絕；「破壞性操作前先問」預設開啟，改設定要有編輯權 | 核准只在 Prototyper 的對話框裡回答，文件沒有寫手機或其他介面同步；工作區內一般編輯不問 | 含在方案內 | [How the agent works][agents] | P6、U2 | |
| PT6 | 逐回合復原 | 改了檔案的回合有「Changed files」卡片，按 Undo 把檔案與畫布圖形還原到該回合之前，對話保留 | 之後有人改過同一處、agent 還在跑、或離線時不能復原；版本紀錄 Free 保留 7 天、Premium 30 天、Team 與 Business 90 天 | 含在方案內 | [How the agent works][agents]、[定價][pricing] | P9 | |
| PT7 | App 建置與預覽 | 兩種 app：React（`App.tsx`＋npm 套件）與單檔 HTML；用畫布同一套 bundler 編譯後無頭渲染，回傳 DOM、console 與錯誤；有 Chromium 的環境另回 PNG；Element Mode 可在執行中的 app 選元素直接移動、改樣式 | 預覽只送出 app 的檔案、不跑伺服器，app 自己的 API 不會回應，外部服務被擋；視窗上限 1600×1200（2 倍）；文件沒有寫部署 | 同 PT1 的呼叫額度 | [Skill: apps][apps]、[變更紀錄][changelog] | T2、T4 | |
| PT8 | Design Engine 與設計系統 | 給 agent 設計規則：從一個品牌色產生 OKLCH 色盤、畫面範式、轉換率做法、從程式碼或網站學品牌；渲染後對照規則自檢再修；可匯入 token；內建 8 套主題與視覺主題編輯器 | 部分標 Alpha 或 early access（含部分 WCAG 檢查）；首頁沒有列出規則全文 | 含在方案內 | [官網][home]、[變更紀錄][changelog] | P8、P7 | |
| PT9 | 產出類型 | React app 原型、線框、落地頁、圖表、帶講者備註的投影片、圖片；文件可成為畫布上可編輯的圖形 | 每種產出各有一份 skill 文件；本次只讀了 apps 與 sharing 兩份 | 含在方案內 | [官網][home]、[文件目錄][docs]、[變更紀錄][changelog] | T4 | |
| PT10 | Explore 與元件 | 搜尋範例設計、投影片、shader、圖片、元件與 skills，每項帶授權與出處；可把 shadcn registry 元件加進 app 並記錄授權；有給 Claude Code、Codex、Cursor 用的開源 skills | Explore 元件要付費方案；registry 只收白名單來源，依方案可能回 `entitlement_exceeded` | 付費方案 | [Tools reference][tools]、[Skill: apps][apps]、[變更紀錄][changelog] | Q2、Q4、T5、V2 | |
| PT11 | 分享、匯出與 GitHub | 深連結只對有權限的人開啟，可指向看板、app、文件或某個圖形；`workspace_export` 把看板的圖形、程式碼、檔案與對話打包成 tar.gz；`vfs_commit` 提交到連接的 GitHub repo 分支並開 PR；可掛載 GitHub repo 與 Google Drive 資料夾（Drive 唯讀） | 匯出與 GitHub 要付費方案；沒有公開分享連結的說明 | Premium 起 | [Skill: sharing][sharing]、[變更紀錄][changelog]、[定價][pricing] | P1、U6 | |
| PT12 | 團隊與權限 | 工作區可歸入專案、與團隊共享、跨組織存取；Team 有 Google 與 Microsoft SSO、角色與權限、免費檢視席位；Enterprise 有 SAML SSO、SCIM、稽核紀錄、資料駐留 | 團隊功能從 Team 起；稽核紀錄只在 Enterprise | Team 每人每月 30 美元起 | [定價][pricing]、[變更紀錄][changelog] | P1 | |
| PT13 | 安全 | Agent token（MCP 走 OAuth＋PKCE）只存 SHA-256 雜湊；GitHub 等連接服務的 token 加密保存；使用者的 app 跑在獨立 origin；資料列層級權限；員工操作帳號先寫入只能追加的紀錄；設定頁可看每個授權 client 的最後呼叫時間並撤銷 | 安全頁沒有列認證（例如 SOC 2）、模型供應商、資料保留與刪除 | 含在方案內 | [安全][security]、[Connect your agent][connect] | V4 | |

## 三、邊界整理

- **狀態放在 Prototyper 的雲端**：外部 agent 經 MCP 讀寫的是 Prototyper 的虛擬檔案系統，不是使用者本機的 repo；要回到自己的 repo 靠匯出或開 PR（PT2、PT11）。
- **核准只在一個地方**：高風險操作的核准在 Prototyper 自己的對話框回答，文件沒有寫其他介面（PT5）。
- **預覽不跑後端**：app 預覽沒有伺服器、外部服務被擋，文件沒有寫部署（PT7）。
- **設計規則由產品內建**：Design Engine 的規則與主題是 Prototyper 提供，文件沒有寫第三方能不能自己寫規則或模組上架（PT8、PT10）。
- **計費兩層**：MCP 工具呼叫次數與內建 agent 的 AI 額度分開算；超額費率沒有公開（PT1、PT4）。
- **免費方案的邊界**：Free 沒有即時協作、匯出與 GitHub、團隊功能，內建 agent 只做第一個設計（定價頁）。

## 修訂紀錄

- 2026-12-17 第 1 版：讀官網、定價、文件目錄、Connect your agent、How the agent works、Tools reference、Skill: apps、Skill: sharing、變更紀錄、安全頁、服務條款（2026-12-12 版）。沒有註冊、沒有執行。

[home]: https://www.prototyper.co/
[pricing]: https://www.prototyper.co/pricing
[changelog]: https://www.prototyper.co/changelog
[docs]: https://www.prototyper.co/docs
[connect]: https://www.prototyper.co/docs/getting-started/connect-your-agent
[agents]: https://www.prototyper.co/docs/agents
[tools]: https://www.prototyper.co/docs/agents/tools
[apps]: https://www.prototyper.co/docs/features/apps
[sharing]: https://www.prototyper.co/docs/features/sharing
[security]: https://www.prototyper.co/security
[terms]: https://www.prototyper.co/legal/terms
