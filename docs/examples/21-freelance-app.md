# 範例 21：App 接案

> 分類：接案。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

一間連鎖瑜伽教室【假設】要會員預約 App（iOS 與 Android），後端沿用客戶現有預約系統的 API。
chiayu 用跨平台框架開發【假設】，工期約十週。
開發者帳號、簽章憑證、推播服務帳號都在客戶名下；上架送審由客戶的帳號送出，App 的隱私聲明也由客戶填寫。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 寫畫面與狀態管理；Codex CLI 寫 API 串接層與測試；兩者分管不同任務 |
| 互動介面 | Web 看板；手機 PWA 在實機測試時回答 Decision、留言附截圖；編輯器經 ACP；Run transcript 看建置錯誤 |
| 工作模式 | 上下文層：白板記錄「客戶 API 的特殊行為」，兩個 agent 共用；指揮流程層：不裝，chiayu 依任務指派；迴圈層：`builtin.focus` |
| agent 編組 | 「App 介面」Worker（Claude Agent）、「API 串接」Worker（Codex CLI）；兩者不互相派工，依賴關係用 `blockedBy` 表達 |
| 共享工作狀態 | 任務依畫面拆：登入、課表、預約、取消、推播；每張卡的驗收條件含兩個平台的實機截圖；送審清單（隱私聲明、商店截圖、說明文字）每項是 approval 類 Decision；審核退件理由寫成訊息並開修正任務 |
| 範本 | 從 Team 的「跨平台 App」範本開；結案沉澱實機測試清單、送審前檢查項目、API 串接層的錯誤處理模式（去掉客戶 API 網址與欄位名） |
| 執行環境與外部連接 | 本機 Host Runner 跑在 macOS（iOS 建置需要）；agent 建置只用開發用簽章，正式簽章憑證不進 PactUI；推播只用測試通道；連接器無 |

## 流程

1. chiayu 建 Project，把客戶 API 文件放進工作區，在白板貼第一條筆記：「預約時間欄位是 UTC，畫面一律顯示台灣時間」。
2. 「API 串接」Worker 先做 API 層與假資料；「課表畫面」任務的 `blockedBy` 指向它。「App 介面」Worker 同時做不依賴 API 的登入畫面。
3. API 層完成後課表任務解除阻塞。「App 介面」Worker 開始接真資料，每回合的 prompt 帶入白板增量，所以時區轉換不用 chiayu 再提醒。
4. chiayu 用測試機跑建置，發現某款 Android 手機上課程名稱被裁切；chiayu 在手機上對任務留言附截圖，把任務退回。
5. 推播：客戶推播服務的正式金鑰不進 PactUI，chiayu 在本機設好測試通道的設定，agent 只能發測試推播。要驗證正式推播時，由客戶在自己的後台發送。
6. 送審清單逐項 approval。隱私聲明是客戶對商店的聲明，agent 只整理「App 實際收集哪些資料、用在哪裡」的對照表；chiayu 把表寄給客戶，由客戶自己填寫並送審。
7. iOS 審核退件，理由是缺少刪除帳號入口。 chiayu 把退件理由貼成訊息、開修正任務指派給「App 介面」Worker；修完後由客戶重新送審。
8. 交接：原始碼移轉到客戶帳號，附建置與送審手冊、憑證到期更新說明；Project 封存。 chiayu 在客戶開發者帳號中的成員身分由客戶移除。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題一：互動介面](../concept/problem-1-interaction.md) | 版面問題要看實機畫面；測試時人在手機前，Decision 與留言要能從手機處理 |
| [問題三：多 agent](../concept/problem-3-multi-agent.md) | 兩個 Worker 各管一層，靠白板共享 API 的特殊行為、靠 `blockedBy` 排順序，而不是一個 agent 自行委派 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 任務指向另一張任務的 `blockedBy` | 部分已有（M2 程式） | `packages/protocol/src/entities.ts` 的 `blockedBy` 接受 task 與 decision；F-07 AC-5 只規定 Decision 解決後自動恢復 |
| approval 類 Decision | 已有（M2 程式） | F-09 |
| Host Runner 支援 macOS | 已有（M2 程式） | F-22 AC-5 |
| Run transcript 看建置錯誤 | 已有（M2 程式） | F-11 AC-2 |
| Worker 與職責 | 規劃於 M4 | F-10 |
| 訊息與 @Worker | 規劃於 M4 | F-08 |
| 白板，每回合注入增量 | 規劃於 M4 | F-36 AC-5、AC-7 |
| 編輯器經 ACP 接入 | 規劃於 M3 | F-20 |
| 手機 PWA 回答 Decision | 規劃於 M6 | F-29 AC-1、AC-4 |
| 對客戶寄信、送審走對外動作政策 | 規劃於 M7.5 | F-43、[D-0019](../decisions/0019-external-effects.md) |
| 從 Team 範本繼承、結案沉澱 | 規劃於 M6 | F-06、F-13 |

## 生產力

- **實質生產力**：通過兩個商店審核、由客戶上架的會員預約 App。可觀察的證據：每個畫面任務都有兩個平台的實機截圖；送審清單的 Decision 全部由 chiayu 在客戶確認後回答；退件理由與對應的修正任務在同一條討論串。
- **潛在生產力**：客戶 API 的特殊行為寫一次就被兩個 agent 共用；送審的檢查項目變成清單，不靠記憶。可觀察的證據【假設】：白板筆記之後，時區相關的退回任務不再出現；下一個 App 案的送審退件次數比這一案少。
