# 範例 02：行動 App（跨平台或 PWA）

> 分類：自己的專案開發。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 做一個手機用的 App，先以 PWA 上線，第二階段再用跨平台框架包成安裝版。限制是：畫面要在多種螢幕寬度、淺深色與離線狀態下都正常；推播與相機這類功能只能在實機上確認；iOS 安裝版要在 macOS 上建置【假設：chiayu 主要用 Windows 電腦】。agent 有兩個：Claude Agent 寫畫面與邏輯，Codex CLI 比對截圖與規格。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 實作畫面、service worker、離線快取；Codex CLI 審查各尺寸截圖與無障礙規則 |
| 互動介面 | Web 看板；待決面板；Run transcript；手機 PWA 用來在實機旁邊回答 Decision |
| 工作模式 | 上下文層：記憶池放裝置限制（「通知權限只在使用者點擊後請求」）；指揮流程層：人指派；迴圈層：`builtin.focus` |
| agent 編組 | 每個畫面一個實作 Run，加一個跨畫面的審查 Run；實機測試一律由人做 |
| 共享工作狀態 | 每個畫面一張任務，驗收條件寫成「360 px、768 px 可操作」「離線時顯示最後資料與離線標示」；實機結果由人以 Decision 回覆；建置出的安裝包與截圖當產出物 |
| 範本 | 從空 Project 開始；把「畫面任務的驗收條件組」與「實機確認 Decision」留成行動 App 範本【假設】 |
| 執行環境與外部連接 | 本機 Host Runner 跑 PWA 與 Android 建置；一台 macOS 機器以 SSH 環境建置 iOS 版【假設】；上架商店由人在商店後台操作 |

## 流程

1. chiayu 建 Project，目標寫「PWA 先上線，三個主要畫面」；在看板為每個畫面建任務，附尺寸、主題與離線狀態的驗收條件。
2. 對「首頁」任務開 Run（`builtin.focus`＋Claude Agent）。agent 寫好畫面後在本機跑截圖腳本，把 360 px、768 px、淺深色的截圖路徑寫進任務訊息。
3. Codex CLI 開審查 Run，讀同一張任務與截圖，逐條對照驗收條件，把不符合的地方寫回討論串。
4. 離線與推播要實機確認：Claude Agent 發一個 `input` 類型的 Decision，問「在實機關閉網路後重開，是否看到最後資料與離線標示」。 chiayu 拿著手機測完，直接在手機上的待決頁回覆結果。
5. 回覆是「沒有離線標示」時，任務維持 `in_progress`，agent 依回覆修正後再發一次 Decision；兩次都通過才勾驗收條件。
6. 安裝版階段，Project 的 workspace 改綁 macOS 的 SSH 環境，agent 在遠端建置 iOS 版，產出安裝包放進任務產出物。
7. 送審商店需要帳號與商店條款，由 chiayu 自己在商店後台送出；PactUI 只保留送審前的檢查清單任務。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題一 互動介面](../concept/problem-1-interaction.md) | 畫面是否正確靠截圖與實機，純對話難描述；人在手機上回答 Decision 是另一種介面進入點 |
| [問題三 多 agent](../concept/problem-3-multi-agent.md) | 實作與截圖審查分給不同 agent 來源，實機確認保留給人 |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | 同一份工作狀態在本機與 SSH 環境之間切換，agent 不必知道自己在哪台機器 |

## 現況對照

功能編號見[功能規格](../spec/06-features.md)，里程碑見[里程碑](../spec/08-milestones.md)。

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 每個畫面一張任務，附尺寸與離線的驗收條件 | 已有（M2 程式） | F-07 |
| agent 發 `input` 類型的 Decision 請人回報實機結果 | 已有（M2 程式） | F-09；`pactui_request_decision` 的 kind 含 `input`（apps/server/src/mcp/tools.ts） |
| 審查 agent 把意見寫回任務討論串 | 已有（M2 程式） | F-21，`pactui_post_message` |
| 在手機上用 PWA 回答 Decision、收 Web Push | 規劃於 M6 | F-29 AC-1、AC-3、AC-4 |
| 截圖與安裝包當任務產出物 | 規劃於 M4 | packages/protocol/src/mcp.ts 註解：artifacts 在 M4 加入 |
| 在 UI 中並排檢視截圖的產出物渲染器 | 規劃於 M6 | F-28 AC-1（產出物渲染器屬於可擴充區域，P1） |
| macOS 機器當 SSH 執行環境 | 規劃於 M6 | F-26 AC-1、AC-3 |
| 裝置限制寫成記憶 | 規劃於 M4 | F-12 |
| 建置工具安裝等權限請求進待決面板 | 已有（M2 程式） | F-09 AC-1；F-19 AC-4 |
| 把畫面任務的條件組沉澱到 Team 並在新 Project 繼承 | 規劃於 M6 | F-13、F-06 |
| 由 PactUI 代為送審商店 | 規劃書未排入 | 屬於帳號與條款操作，D-0019 的對外動作預設必經人 |

## 生產力

- **實質生產力**：一個可安裝的 PWA，第二階段是 Android 與 iOS 安裝版。可觀察的證據：各尺寸與主題的截圖、實機確認 Decision 的回覆紀錄、建置出的安裝包。
- **潛在生產力**：沒有 macOS 主力機也能建 iOS 版；實機測試結果不用另外記在筆記，會回到同一張任務卡上讓 agent 接著修。可觀察的證據：遠端建置的 transcript、實機回覆到 agent 修正之間的間隔、同一畫面被退回的次數。
