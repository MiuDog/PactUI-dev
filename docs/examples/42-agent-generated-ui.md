# 範例 42：agent 即時設計介面（多模態介面）

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 要替 prototyper 的設定頁定版面與互動：哪些選項放第一層、表單怎麼分段、錯誤訊息出現在哪。用文字來回描述很慢，「左邊再窄一點」「這兩個欄位對調」這類細節講不清楚。chiayu 想要的是：agent 依當下的問題，即時畫出一個可以直接操作的小介面（並排的兩個版面、可以拖動的分隔線、可以勾選的選項清單），chiayu 在介面上操作，結果直接回到 agent 的上下文。這是 [問題一](../concept/problem-1-interaction.md) 的第二階段。【假設】一個人；畫出來的介面只用 Kallopis 與 PactUI 已有的元件，不允許 agent 送任意程式碼。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 負責理解需求、決定要畫什麼介面、讀回操作結果；Codex CLI 負責把定案的版面實作成程式 |
| 互動介面 | 第一階段（開發者設計）：Decision 的 choice 與 input 面板、任務詳情。第二階段（agent 即時設計）：stage 區顯示 agent 用元件目錄描述出來的介面，inspector 顯示這個介面對應的任務與驗收條件 |
| 工作模式 | 上下文層：元件目錄（每個元件的 `*.meta.ts` 說明，給 agent 知道有哪些元件、能接什麼資料）；指揮流程層：「問、畫、收」三段流程模組【假設】；迴圈層：`builtin.focus` |
| agent 編組 | Worker「介面設計」（Claude Agent）與「前端實作」（Codex CLI）；設計 Worker 只能讀程式，不能寫 |
| 共享工作狀態 | 任務「設定頁版面」與驗收條件；每次即時介面的描述與 chiayu 的操作結果，存成任務的產出物；定案的版面寫成記憶 |
| 範本 | 從空 Project 開；「問、畫、收」流程與元件目錄模組之後可沉澱成 Team 的 harness 範本 |
| 執行環境與外部連接 | 本機 Host Runner；無連接器 |

## 流程

1. chiayu 建任務「設定頁版面」，驗收條件寫「三個區段的順序與欄位分組由 chiayu 在介面上定案」「實作後與定案截圖一致」。
2. 介面設計 Worker 讀現有設定頁的程式與元件目錄，先用一個 choice Decision 問「這頁的主要使用情境是首次設定還是日常調整」（第一階段的固定介面）。
3. 得到答案後，Worker 以元件目錄描述兩個並排版面送出；PactUI 用自己的元件渲染在 stage 區，不執行 agent 送來的程式碼。
4. chiayu 在介面上拖動欄位順序、把一個區段收合、在其中一版上標註「這裡太擠」；操作結果以結構化資料回到 Run，而不是轉成一段文字描述。
5. Worker 依操作結果改出第三版，只保留 chiayu 動過的差異；chiayu 按「定案」，版面描述與截圖存成產出物，結論寫成記憶。
6. 前端實作 Worker 依定案的描述實作；實作完成後，人比對截圖與定案版本，勾選驗收條件。
7. 之後在同一 Project 問其他頁面時，Worker 先讀記憶裡的版面慣例，再決定要不要畫介面；簡單問題仍用一般 Decision。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題一 互動介面](../concept/problem-1-interaction.md) | 兩個階段都用到：固定的 Decision 面板是第一階段；agent 依元件目錄即時描述介面、使用者操作結果回到上下文是第二階段 |
| [問題三 多 agent](../concept/problem-3-multi-agent.md) | 設計與實作分給兩個 Worker，設計 Worker 沒有寫入權限 |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | 介面描述的格式可以接現有標準（A2UI、MCP Apps、AG-UI 的生成式 UI），標準仍在變動，PactUI 要在協定與自己的元件之間做轉換 |

現有標準的能力邊界見 [問題一的覆蓋表](../concept/problem-1-interaction.md#現有產品的覆蓋)。設計系統本身的流程見 [範例 03](03-design-system.md)。

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| choice 與 input Decision | 已有（M2 程式） | F-09；`packages/protocol/src/agents.ts` 的 `DecisionKind` |
| 元件附 AI 說明（`*.meta.ts`）與 catalog | 已有（M2 程式） | `packages/ui`、`design-system/catalog.json` |
| 訊息內容支援文字、圖片、資源 | 已有（M2 程式） | `packages/protocol/src/agents.ts` 的 `ContentBlock` |
| 四區殼層的 stage 與 inspector | 已有（M2 程式） | `apps/web`；F-28 AC-1 的擴充機制在 M6 |
| 產出物（版面描述、截圖） | 規劃於 M4 | `packages/protocol/src/mcp.ts` 註解：產出物工具隨 M4 |
| 記憶池 | 規劃於 M4 | F-12 |
| Worker 與 Worker 權限 | 規劃於 M4 | F-10；細部權限 F-34 在 M7 |
| 自訂模組上傳 | 部分已有（M2 程式） | F-14；`apps/server/src/harness/builtin.ts` 目前只註冊內建 harness |
| 第一方 UI 以 manifest 註冊到 stage、inspector | 規劃於 M6 | F-28 AC-1 |
| 第三方 UI 外掛在沙盒執行 | 規劃於 M8 | F-28 AC-2 至 AC-5 |
| agent 即時描述介面、PactUI 渲染、操作結果回到上下文 | 規劃書未排入 | 問題一第二階段 |

## 生產力

- **實質生產力**：定案的設定頁版面與依它完成的實作。可觀察的證據：從開題到定案的來回次數與時間，和只用文字對話相比；實作截圖與定案版本的差異數。
- **潛在生產力**：說不清楚的設計細節，可以直接在畫面上操作表達，不必先學會用文字精確描述版面。可觀察的證據：每次定案中「操作」與「文字修改指示」的比例；agent 誤解需求而重畫的次數。
