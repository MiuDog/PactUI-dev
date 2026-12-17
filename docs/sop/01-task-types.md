# 任務類型分類

本文件把 [46 份應用範例](../examples/00-overview.md) 裡出現的工作分成七種任務類型，作為[統一使用 SOP](02-unified-sop.md) 拆子步驟的依據。

## 分類規則

依兩件事分：**這份工作最後交出什麼**，以及**用什麼方式判斷它完成**。

同一個專案裡會出現多種任務。例如[範例 20](../examples/20-freelance-internal-system.md) 先做需求訪談，再分期寫程式；所以分類對象是「任務」，不是「專案」。每份範例在下表標一個主要類型，其餘出現的類型列在「也涉及」。

沒有依「領域」分（網站、App、遊戲、硬體），因為不同領域的程式交付，步驟幾乎一樣，差別在驗收條件的內容，不在步驟本身。這些差別寫在 SOP 各類型子步驟的例子裡。

## 七種任務類型

| 代號 | 類型 | 交出什麼 | 怎麼判斷完成 | 對應 AI 穩定開發流程的功能類型 |
| :--- | :--- | :--- | :--- | :--- |
| A | 新功能交付 | 能執行的程式：畫面、API、工具、韌體 | 以確定性檢查為主（測試、型別、建置），介面另加畫面比對或人看 | T1 介面與元件、T2 API 與後端、T5 效能與負載 |
| B | 既有程式的變更 | 對已存在系統的修正、重構、遷移、對他人 repo 的貢獻 | 先留下舊行為的基準，再證明改動後只有預期的差異 | T3 資料模型與遷移、T6 錯誤修復、T7 重構與架構 |
| C | 結果帶統計性的功能 | AI／LLM 功能、資料管線、分析報表、模型訓練 | 性質與統計條件：固定評測集、門檻、資料規則，加抽樣人工判讀 | T4 AI/LLM |
| D | 研究與實驗 | 一個結論，否定的結論也算 | 假設與判準事先寫好，每次實驗可重現 | T8 研究實驗 |
| E | 需求、範圍與報告 | 規格、報價、評估報告、內容文件 | 每個未決點都有人做的決定，內容能追到出處 | （流程中的前置價值驗證、G1 定條件） |
| F | 學習與知識整理 | 人自己掌握的觀念與整理好的筆記 | 學會的證據：作業測試、自我測驗、能用自己的話寫出 | （不屬於開發流程） |
| G | 例行營運與分診 | 定期處理大量小事：分類、摘要、回覆草稿、進度追蹤 | 每一批都處理完，對外的動作都經人核准 | （不屬於開發流程） |

【假設】A 到 D 與 AI 穩定開發流程的八種功能類型對得起來，是依兩邊的定義比對出來的；流程筆記沒有寫過這張對照。

## 工作空間層的範例

有九份範例談的不是某一種任務，而是**工作空間怎麼搭**：誰在做、怎麼分工、做法怎麼留下來。它們不另成一類，而是對應到 SOP 的主要步驟一（準備工作空間）、步驟三（拆分與指派）與步驟八（回顧與沉澱），以及「決定佇列」這個橫跨各步驟的做法。

| 範例 | 談的是 | 對應 SOP |
| :--- | :--- | :--- |
| [26 多客戶隔離](../examples/26-multiple-clients.md) | 一個人同時接三個案子，資料互不可見 | 步驟一 |
| [27 接案小團隊](../examples/27-freelance-small-team.md) | 多人共用 Project、分工 | 步驟一、三 |
| [29 流程化開發](../examples/29-stable-dev-process.md) | 把八道關卡變成步驟 | 全部步驟（本 SOP 的主要來源） |
| [31 養 AI 團隊](../examples/31-ai-team.md) | 長期 Worker 帶著慣例跨專案 | 步驟一、八 |
| [32 PM 與開發者共用同一張卡](../examples/32-pm-and-developer.md) | 同一人換角色、同一張卡交接 | 步驟三 |
| [33 vibe coder](../examples/33-vibe-coder.md) | 12 個 session 以白板與懸賞協作 | 步驟三、四 |
| [37 Worker 換 agent 來源](../examples/37-worker-swap-agent.md) | 換來源不失憶 | 步驟一 |
| [39 兩週驗證](../examples/39-two-week-validation.md) | 用 M2 現有程式搭每天使用的空間，再複製到第二個專案 | 步驟一、八 |
| [41 抽出工作模式](../examples/41-extract-work-pattern.md) | 把反覆的做法沉澱成範本 | 步驟八 |
| [46 用手機處理決定佇列](../examples/46-mobile-decision-queue.md) | 人不在電腦前也能放行 | 決定佇列 |

範例 46 的主要類型是 G（例行營運），它談的決定佇列也是工作空間的做法，所以一起列在上表，上表共十份。

## 46 份範例對照

| # | 範例 | 主要類型 | 也涉及 |
| :--- | :--- | :--- | :--- |
| 01 | [個人全端 Web 應用](../examples/01-personal-web-app.md) | A | B |
| 02 | [行動 App](../examples/02-mobile-app.md) | A | |
| 03 | [設計系統與 UI 元件庫](../examples/03-design-system.md) | A | E |
| 04 | [開源函式庫與 SDK 維護](../examples/04-open-source-library.md) | B | A、G |
| 05 | [CLI 與開發者工具](../examples/05-cli-dev-tool.md) | A | |
| 06 | [後端 API 服務](../examples/06-backend-api.md) | A | B |
| 07 | [資料管線與爬蟲](../examples/07-data-pipeline.md) | C | G |
| 08 | [AI／LLM 應用](../examples/08-llm-application.md) | C | |
| 09 | [研究型專案與演算法實驗](../examples/09-research-project.md) | D | E |
| 10 | [遊戲開發](../examples/10-game-development.md) | A | |
| 11 | [軟硬體結合的產品原型](../examples/11-hardware-prototype.md) | A | D |
| 12 | [瀏覽器擴充與編輯器外掛](../examples/12-extension-plugin.md) | A | |
| 13 | [文件站、部落格與內容網站](../examples/13-docs-content-site.md) | A | E |
| 14 | [接手舊專案：重構與遷移](../examples/14-legacy-refactor.md) | B | |
| 15 | [以協作者身分參與他人 repo](../examples/15-contribute-others-repo.md) | B | A |
| 16 | [黑客松與快速原型](../examples/16-hackathon-prototype.md) | A | |
| 17 | [課程作業與學習型專案](../examples/17-coursework-learning.md) | F | A |
| 18 | [形象網站接案](../examples/18-freelance-landing-site.md) | A | E |
| 19 | [電商網站接案](../examples/19-freelance-ecommerce.md) | A | E |
| 20 | [客製內部系統接案](../examples/20-freelance-internal-system.md) | A | E、B |
| 21 | [App 接案](../examples/21-freelance-app.md) | A | E |
| 22 | [長期維運合約](../examples/22-maintenance-contract.md) | B | G |
| 23 | [技術顧問與評估報告](../examples/23-tech-consulting.md) | E | D |
| 24 | [資料分析與報表接案](../examples/24-freelance-data-report.md) | C | E、G |
| 25 | [AI 導入接案](../examples/25-freelance-ai-adoption.md) | C | E |
| 26 | [同時接多個案子](../examples/26-multiple-clients.md) | 工作空間層 | |
| 27 | [和其他接案者組小團隊](../examples/27-freelance-small-team.md) | 工作空間層 | A |
| 28 | [簽約前的需求釐清與範圍界定](../examples/28-presales-scoping.md) | E | |
| 29 | [流程化開發](../examples/29-stable-dev-process.md) | 工作空間層 | A、B、C、D |
| 30 | [專案管理自動化](../examples/30-pm-automation.md) | G | |
| 31 | [養 AI 團隊](../examples/31-ai-team.md) | 工作空間層 | |
| 32 | [PM 與開發者共用同一張卡](../examples/32-pm-and-developer.md) | 工作空間層 | E、A |
| 33 | [vibe coder](../examples/33-vibe-coder.md) | 工作空間層 | A |
| 34 | [AI 研究者比較 harness 策略](../examples/34-harness-research.md) | D | |
| 35 | [信件分診與早安摘要](../examples/35-email-triage-digest.md) | G | |
| 36 | [領域研究者：資料採集與可追溯報告](../examples/36-domain-research.md) | D | C、G |
| 37 | [Worker 換 agent 來源不失憶](../examples/37-worker-swap-agent.md) | 工作空間層 | A |
| 38 | [本機改程式、遠端跑訓練](../examples/38-remote-compute.md) | C | D |
| 39 | [兩週驗證](../examples/39-two-week-validation.md) | 工作空間層 | A |
| 40 | [需求收斂與驗收條件產生器當模組](../examples/40-requirement-convergence.md) | E | A |
| 41 | [把工作模式抽出成範本](../examples/41-extract-work-pattern.md) | 工作空間層 | |
| 42 | [agent 即時設計介面](../examples/42-agent-generated-ui.md) | A | E |
| 43 | [用 API 實驗自己的能力層](../examples/43-own-capability-layer.md) | D | A |
| 44 | [情報收集與議題探討](../examples/44-research-notes-workflow.md) | F | E |
| 45 | [學習新領域](../examples/45-learning-new-domain.md) | F | |
| 46 | [用手機處理決定佇列](../examples/46-mobile-decision-queue.md) | G | |

各類型的範例數：A 15、B 4、C 5、D 4、E 3、F 3、G 3，工作空間層 9。【假設】「主要類型」是依範例的「情境」與「流程」兩節判斷，範例本身沒有寫類型。
