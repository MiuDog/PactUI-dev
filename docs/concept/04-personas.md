# 04 使用者情境

> 狀態：草稿 · 最後更新：2026-12-07

使用者共用同一份工作狀態與記憶，差別只在選用的介面、harness 與接入方式。MVP 先服務**開發者＋PM**（已決定，見 [D-0001](decisions/0001-mvp-users.md)）。**第一個驗證情境是 vibe coder**（[D-0018](decisions/0018-vibe-coder-first.md)）。AI 研究者、自動化使用者與領域研究者放後續版本。

## 使用者

| 使用者 | 介面 | Harness | 接入方式 | 成功的樣子 | MVP |
|--------|------|---------|----------|-----------|-----|
| Project manager | 便於管理的介面：看板、時間軸、目標樹、聊天 | 多 agent 角色協作：PM agent 拆解目標，開發與審查 agent 依角色執行並彼此溝通 | PactUI 第一方網頁介面 | 只需設定目標與驗收條件，就能看到進度、阻塞與需要人決定的事 | ✓ |
| 開發者 | 高度集中的互動介面：IDE、終端機、單一對話 | 單 agent 高專注模式，或自己的 harness | 經 ACP 從 Zed、JetBrains、Neovim 等接入；或 CLI | 用自己慣用的編輯器與 agent 工作，同時讀寫專案共享記憶，PM 端即時看到狀態 | ✓ |
| vibe coder | 多 session 網格或單一 session；inspector 顯示白板 | 白板（上下文層）＋懸賞（指揮流程層），由使用者自行安裝 | 傳統 CLI session（外部 session token）或經 PactUI 啟動 | 約 12 個 session 彼此知道對方在做什麼，工作不重複、不衝突；只處理真正需要人的事（[validation/04](validation/04-persona-vibe-coder.md)） | 第一個驗證情境 |
| AI 研究者 | 不限，常為 notebook 或腳本 | 自行撰寫的實驗 harness | SDK：以程式建立 project、替換 harness、重播任務、收集指標 | 能在同一組任務上比較多個 harness 策略，結果可重現 | 後續 |
| 自動化使用者 | 手機通知、早安摘要、決定佇列 | 長期 Worker 加觸發器 | 觸發器、連接器 | 不再花時間「看有沒有新東西」，只處理需要自己決定的事（[validation/01](validation/01-persona-automation.md)） | 後續（M7.5） |
| 領域研究者 | 儀表板、報告 | 資料採集與分析 SOP | 觸發器、資料集、連接器 | 採集不中斷、公式改了能重算歷史資料、報告可追溯來源（[validation/03](validation/03-persona-market-research.md)） | 後續 |

## 情境示例

1. **PM 開新專案**：PM 在 Team 下建立「新版結帳流程」Project，繼承 Team 的「三角色」harness。PM agent 把目標拆成任務卡，指派給開發 agent（Claude）與審查 agent（Codex）。PM 在看板上只處理標為「待決」的卡。
2. **開發者接手同一張卡**：開發者在 Zed 中打開該 Project，PactUI 以 ACP agent 身分出現。開發者選擇自己的單 agent harness，對話中引用的專案慣例來自共享記憶；完成後狀態回寫，PM 看板同步更新。
3. **AI 研究者比較策略**（後續版本）：研究者用 SDK 複製一個已結案 Project 的任務集，在隔離的實驗 Project 中分別跑「單 agent」與「三角色」兩種 harness，比較完成率、token 成本與人介入次數，把勝出的 harness 提案沉澱回 Team。

情境 1 與 2 合起來就是 MVP 要跑通的核心流程：同一張卡，PM 從看板、開發者從編輯器，看到並修改同一份狀態。
