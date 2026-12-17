# 範例 26：同時接多個案子（多客戶隔離）

> 分類：接案。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 同時有三個案子：[範例 18](18-freelance-landing-site.md)的形象網站（收尾中）、[範例 22](22-maintenance-contract.md)的維運合約（長期）、[範例 24](24-freelance-data-report.md)的月報（每月週期）。
一台筆電、一套 PactUI、同一組 agent 帳號，在三個客戶之間切換。
限制是任何一個客戶的程式、資料、憑證都不能出現在另一個客戶的工作裡，而且每天要先處理最急的那件事。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent、Codex CLI、Ollama 三個來源設定在 Team，三個 Project 共用來源，但不共用上下文 |
| 互動介面 | 待決頁一次列出三個 Project 所有等人的 Decision，可依 Project 篩選；每個 Project 自己的看板；通勤時用手機 PWA 處理待決 |
| 工作模式 | 每個 Project 自己裝模組：形象網站只用 `builtin.focus`，維運案裝分診流程，月報案裝月報流程；Team 層只放通用慣例（提交訊息格式、驗收條件寫法） |
| agent 編組 | 維運與月報各有自己 Project 裡的 Worker；從同一個 Team Worker 範本建立的 Worker，建立後各自累積記憶 |
| 共享工作狀態 | 三個 Project 的任務、記憶、Decision 互不可見；Team 記憶只有通用慣例；每個 Project 有自己的同時執行上限與用量上限 |
| 範本 | 三個 Project 從不同的 Team 範本開；從任何一案帶回 Team 的東西都經去識別審核 |
| 執行環境與外部連接 | 一台 Host Runner，三個 Project 的工作區在不同根路徑；維運案另有 SSH 環境；月報案的原始資料只給本機 Ollama；各客戶的憑證分開保管，不放進 Team 層 |

## 流程

1. 早上 chiayu 打開待決頁，三個 Project 共有五個 open 的 Decision，依建立時間排序。先篩選維運案，處理客戶回報的登入問題，再處理形象網站的版本選擇。
2. 每個 Run 只拿得到自己 Project 的 Run token。形象網站的 agent 想找「上次表單驗證怎麼寫」，搜尋只回本 Project 與 Team 層的結果，維運客戶的程式完全不在範圍內。
3. chiayu 想把維運案寫好的「錯誤頁」元件用在形象網站。Project 之間沒有橫向通道，所以先去掉客戶系統名稱與文字，從維運案提出沉澱；核准後形象網站 Project 升級 Team 資產版本才拿得到。
4. 月報案的原始資料只給本機 Ollama；同一時段形象網站在用 Claude Agent。兩者跑在同一台 Host Runner 上，但工作區根路徑不同，agent 讀不到彼此的路徑。
5. 三個 Project 同時有 Run 時，各自受同時執行上限限制，超過的排隊；月報截止日前，chiayu 取消形象網站排隊中的非急件 Run，讓月報先跑【假設】。
6. 月底 chiayu 依各 Project 的 Run 紀錄（token 與耗時）整理各案的工作紀錄，每份只給對應的客戶。
7. 形象網站結案封存後，它的 Decision 不再出現在待決頁，任務與紀錄仍可讀；另外兩案照常運作。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題二：工作模式](../concept/problem-2-work-patterns.md) | 三個案子三種工作模式，各自裝在自己的 Project 上；共通的慣例放在 Team，由各案繼承 |
| [問題三：多 agent](../concept/problem-3-multi-agent.md) | 同一組 agent 來源服務三個客戶，靠 Project 控制每個 agent 看得到的上下文 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 待決頁列出 Team 底下所有進行中 Project 的 Decision，可依 Project 篩選 | 已有（M2 程式） | F-09 AC-6；`apps/web/src/features/decisions/DecisionsPage.tsx` |
| Project 之間資料互不可見 | 已有（M2 程式） | F-05 AC-4 |
| Run token 只能存取所屬 Project | 已有（M2 程式） | F-03 AC-4、F-21 AC-4 |
| 工作區根路徑限制與路徑逃逸檢查 | 已有（M2 程式） | F-05 AC-1、F-22 AC-4 |
| agent 來源設定在 Team，祕密值遮蔽 | 已有（M2 程式） | F-18 AC-4；`packages/protocol/src/agents.ts` 的 `teamId` |
| 每個 Project 的同時執行上限與排隊 | 已有（M2 程式） | F-11 AC-6 |
| Run 記錄 token 與耗時 | 已有（M2 程式） | F-11 AC-5 |
| 封存後只能讀 | 已有（M2 程式） | F-05 AC-3 |
| 每個 Project 自己的憑證映射 | 規劃書未排入 | [03 Scope](../concept/03-scope-model.md) 的隔離機制仍是草案，Q5 待決 |
| 每個 Project 裝不同模組 | 規劃於 M4 | F-37 |
| Worker 與記憶池，記憶搜尋只含本 Project 與 Team | 規劃於 M4 | F-10、F-12 AC-3 |
| 沉澱後由其他 Project 升級取得 | 規劃於 M6 | F-13、F-06 AC-3 |
| 手機 PWA | 規劃於 M6 | F-29 |
| Project 用量上限 | 規劃於 M7.5 | F-42 |
| 隔離的端到端驗收 | 規劃於 M6 | [E2E-4](../spec/08-milestones.md) |

## 生產力

- **實質生產力**：三個客戶的交付物各自完成，沒有互相混入：形象網站上線、維運當月任務關閉、月報準時交出。可觀察的證據：每個 Project 的事件與 transcript 只引用自己的路徑與資料；跨案重用的元件在 Team 資產中有一筆沉澱紀錄。
- **潛在生產力**：同時接多案時，「這段程式是哪個客戶的」不再靠人記；一個地方看完所有等人的事。可觀察的證據【假設】：chiayu 每天開始工作時只看待決頁，不必逐一打開三個 Project；跨案重用都經過沉澱紀錄，沒有直接複製。
