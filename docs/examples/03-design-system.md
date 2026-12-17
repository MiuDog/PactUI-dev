# 範例 03：設計系統與 UI 元件庫（以 Kallopis 為例）

> 分類：自己的專案開發。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 維護 Kallopis：一個以樣式為主的設計系統網站與 UI 樣式庫，其他自己的專案前端優先用它。這次要新增一個「資料表格」元件，並調整一組 theme。限制有三個：每個元件都要有給 AI 讀的 meta（用途、規則、何時不用）；淺色、深色、高對比三套主題乘上四種寬度都不能壞；從其他專案搬回來的新能力或樣式改良，要先問過 chiayu 才能併入。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 寫元件、meta 與 catalog 預覽；Codex CLI 當審查者，比對 meta 的「規則」與實作是否一致 |
| 互動介面 | Web 看板；Run transcript 看 diff；待決面板核准基準截圖更新；catalog 預覽頁由人自己開瀏覽器看 |
| 工作模式 | 上下文層：記憶池放 token 命名與「只用語意 token 上色」的慣例；指揮流程層：人指派；迴圈層：`builtin.focus` |
| agent 編組 | 元件實作 Run、meta 審查 Run、視覺回歸 Run 三種臨時 Run；基準截圖的更新只由人決定 |
| 共享工作狀態 | 每個元件一張任務，驗收條件含「meta 有規則與何時不用」「token lint 通過」「12 張截圖與基準一致或經核准更新」；基準更新與回流併入都是 Decision |
| 範本 | 新元件任務的驗收條件組；PactUI 自己的元件庫成熟後依 D-0012 沉澱到 Kallopis |
| 執行環境與外部連接 | 本機 Host Runner；Kallopis repo 的截圖腳本在本機跑【假設：用無頭瀏覽器截圖】 |

## 流程

1. chiayu 在看板建任務「新增資料表格」，驗收條件寫：元件附 meta；只用語意 token（token lint 通過）；處理載入、空、錯誤、離線四種狀態；三套主題 × 375、768、1024、1440 px 的截圖與基準一致。
2. 開 Run（`builtin.focus`＋Claude Agent）。agent 經 MCP 讀任務，先寫 meta 再寫元件，最後加 catalog 預覽；跑 token lint 與單元測試，結果寫進任務訊息。
3. 開第二個 Run，選 Codex CLI，只做一件事：讀 meta 的「規則」與「何時不用」，對照元件程式與預覽，把不一致之處寫回討論串。
4. 開視覺回歸 Run：agent 在本機產生 12 張截圖並和基準比對。表格是新元件，沒有基準，agent 以 `pactui_request_decision` 發 approval，附截圖路徑，請 chiayu 確認後才寫成基準。
5. 調整 theme 時，既有元件的截圖出現差異。agent 不能自行覆蓋基準，同樣發 approval；chiayu 在待決面板逐一看差異，核准預期內的變更、退回非預期的變更。
6. 另一個專案裡長出一個好用的「空狀態插圖」樣式。agent 發 `choice` 類型的 Decision：併入 Kallopis、只留在原專案、或先不處理。 chiayu 選擇後才動 Kallopis。
7. 全部條件勾完，任務轉 `done`；token 與 meta 的慣例留在記憶池，供下一個元件任務帶入。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題一 互動介面](../concept/problem-1-interaction.md) | 視覺差異要看圖判斷，對話只能附路徑；並排比對截圖需要專用檢視 |
| [問題二 工作模式](../concept/problem-2-work-patterns.md) | 「meta 先行、lint、截圖回歸、基準由人核准」是一套可重複的元件工作模式，現況靠人每次照做 |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | 元件 meta 是給 agent 讀的規則來源，和 MCP 讀到的任務條件一起構成 agent 的上下文 |

## 現況對照

功能編號見[功能規格](../spec/06-features.md)，里程碑見[里程碑](../spec/08-milestones.md)。

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 元件 meta 格式（用途、規則、何時不用）與由 meta 產生的目錄 | 已有（M2 程式） | PactUI 自身的 42 個元件，packages/ui/src/**/*.meta.ts；design-system/README.md 由 meta 產生 |
| token lint 檢查寫死的色碼 | 已有（M2 程式） | packages/ui/scripts/lint-tokens.mjs（PactUI 自身元件庫的檢查） |
| catalog 即時預覽元件、變體與 theme 編輯 | 已有（M2 程式） | apps/catalog（ComponentPage、MetaPanel、ThemeEditor） |
| 基準更新以 approval 的 Decision 等人核准 | 已有（M2 程式） | F-09；`pactui_request_decision`（apps/server/src/mcp/tools.ts） |
| 回流併入以 `choice` 的 Decision 讓人選 | 已有（M2 程式） | F-09 |
| 截圖當任務產出物 | 規劃於 M4 | packages/protocol/src/mcp.ts 註解：artifacts 在 M4 加入 |
| 在 UI 中並排比對截圖 | 規劃於 M6 | F-28 AC-1（產出物渲染器，P1） |
| 截圖比對由 PactUI 在 agent 外執行 | 規劃於 M7.5 | F-39 `ctx.tools.run` |
| 慣例寫成記憶並帶進下一個任務 | 規劃於 M4 | F-12、F-15 AC-1 |
| 上傳 theme 套件時檢查對比度並列出不合格組合 | 規劃於 M6 | F-27 AC-5 |
| PactUI 元件庫沉澱到 Kallopis | 規劃書未排入 | D-0012 寫明成熟後沉澱，沒有對應的 F 編號與里程碑 |

## 生產力

- **實質生產力**：Kallopis 多一個附 meta 的元件、一組更新過的 theme，其他專案可以直接用。可觀察的證據：meta 檔、token lint 結果、12 張截圖與基準核准紀錄。
- **潛在生產力**：AI 寫畫面時有元件規則可讀，不必每次口頭交代樣式；基準截圖不會被 agent 自行改掉。可觀察的證據：其他專案的任務中直接引用 Kallopis 元件的次數、審查 Run 抓到 meta 與實作不一致的次數、基準更新 Decision 被退回的比例。
