# 範例 12：瀏覽器擴充與編輯器外掛

> 分類：自己的專案開發。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 想把查資料時的摘錄直接送進自己的筆記庫，於是做兩個小工具：一個瀏覽器擴充，選取網頁段落後轉成附出處的 Markdown 摘錄；一個編輯器外掛，在寫筆記時列出最近的摘錄並插入引用。【假設】擴充要同時支援 Chromium 系與 Firefox，外掛先做一個編輯器；兩個工具各是一個 Project，一人開發，兩到三個 agent。上架商店與發佈新版都要 chiayu 親手送出。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 寫擴充與外掛程式；Codex CLI 擔任審查，專看權限宣告與跨瀏覽器差異 |
| 互動介面 | Web 看板與 Task 詳情、待決面板、Run transcript；開發編輯器外掛時，chiayu 在編輯器裡經 ACP 把 PactUI 當 agent 對話，同一個 Run 也出現在 Web UI |
| 工作模式 | 上下文層：記憶池存「擴充權限一律最小化」「摘錄格式：引文＋網址＋擷取日期」；指揮流程層：`builtin.trio`（pm 拆子任務、dev 實作、reviewer 審權限）；迴圈層：`builtin.focus`（單一小修） |
| agent 編組 | 兩個 Project 共用 Team 層的 Worker 範本「外掛開發」（Claude Agent）與「權限審查」（Codex CLI）；各 Project 從範本建立自己的 Worker |
| 共享工作狀態 | Task 如「Firefox 版能擷取段落」「外掛能插入最近 10 筆摘錄」；驗收條件含「manifest 只宣告 `activeTab` 與 `storage`」「端對端測試在兩種瀏覽器都通過」；Decision 為新增權限（approval）、上架送審（approval）；產出物為打包好的擴充檔、商店截圖 |
| 範本 | 先建立擴充的 Project，外掛的 Project 從 Team 資產繼承同一份權限慣例與 Worker 範本 |
| 執行環境與外部連接 | 本機（Host Runner），測試時以自動化工具載入未封裝的擴充；商店後台不接連接器，送審由 chiayu 在瀏覽器操作 |

## 流程

1. chiayu 在擴充的 Project 開父任務「選取段落存成摘錄」，以 `builtin.trio` 執行；pm 角色拆出三個子任務：內容腳本擷取、背景頁存檔、選單入口，每個帶驗收條件。
2. dev 角色實作時想加 `tabs` 與所有網址的主機權限，reviewer 角色比對記憶中的「權限最小化」慣例，退回並寫明只要 `activeTab` 就能做到；同一子任務退回第三次時，系統改發 Decision 交給 chiayu。
3. 跨瀏覽器差異：reviewer 發現 Firefox 的背景頁寫法不同，在 Task 討論串留言；dev 角色補一層相容處理，端對端測試在兩種瀏覽器都過了才標記條件達成。
4. 編輯器外掛的 Project 從 Team 資產繼承同一份慣例。 chiayu 直接在編輯器中經 ACP 與 PactUI 對話寫外掛，Web UI 的 Run 清單即時出現這段對話，關掉編輯器再打開能接續同一個 Run。
5. 外掛需要讀筆記庫路徑，agent 嘗試讀 workspace 以外的資料夾時被拒並記在 transcript；chiayu 改把筆記庫的摘錄資料夾設成 workspace 的允許路徑。
6. 打包：agent 產生擴充封裝檔與商店截圖放進產出物，再發 approval Decision「準備送審」；chiayu 自己登入商店後台送出，PactUI 不代為上架。
7. 兩個工具都完成後，chiayu 把「權限審查清單」補進 Team 資產新版本，舊 Project 仍鎖在原版本，需要時才手動升級。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題一 [互動介面](../concept/problem-1-interaction.md) | 寫編輯器外掛時在編輯器內進入同一個工作空間，而不是另開一個對話視窗 |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 「權限最小化審查」從第一個工具長出來，第二個工具直接繼承 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | 實作與審查用不同 agent 來源，退回次數有上限，超過交給人 |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 編輯器經 ACP 把 PactUI 當 agent，PactUI 再經 ACP 驅動 Claude Agent，兩端用同一套協定 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 父任務、子任務、驗收條件、Task 討論串訊息 | 已有（M2 程式） | F-07、`pactui_post_message` |
| Claude Agent 與 Codex CLI 兩種來源 | 已有（M2 程式） | F-18 |
| agent 讀寫 workspace 以外的路徑被拒 | 已有（M2 程式） | F-19 AC-3、F-22 AC-4 |
| 新增權限、送審前的 approval Decision | 已有（M2 程式） | F-09、`pactui_request_decision` |
| 多角色 `builtin.trio`，退回 3 次後交給人 | 規劃於 M5 | F-16 AC-3 |
| 編輯器經 ACP 接入 PactUI，Web UI 同步看到 Run | 規劃於 M3 | F-20 |
| 記憶池存權限慣例 | 規劃於 M4 | F-12 |
| Worker 範本與從範本建立 Project Worker | 規劃於 M4 | F-10 AC-3 |
| 封裝檔與截圖以產出物掛在 Task | 規劃於 M4 | `packages/protocol/src/mcp.ts` 註解：artifacts 隨 M4 |
| 第二個 Project 繼承 Team 資產並鎖定版本 | 規劃於 M6 | F-06 |
| 權限審查清單沉澱為 Team 資產新版本 | 規劃於 M6 | F-13 |
| 上架送審屬對外動作，預設必經人 | 規劃於 M7.5 | F-43、[D-0019](../decisions/0019-external-effects.md) |

## 生產力

- **實質生產力**：一個在兩種瀏覽器都能用的摘錄擴充，與一個能插入摘錄引用的編輯器外掛，都經 chiayu 手動上架或安裝到自己的環境。可觀察的證據：通過送審的版本、端對端測試紀錄、manifest 的權限清單。
- **潛在生產力**：擴充開發中最容易踩的權限過寬與跨瀏覽器差異，被寫成可繼承的審查慣例，第二個工具不用重學；開發編輯器外掛時不必離開編輯器。可觀察的證據：reviewer 因權限退回的次數在第二個 Project 是否下降、外掛 Project 引用的 Team 資產版本、編輯器與 Web UI 同一個 Run 的 transcript。
