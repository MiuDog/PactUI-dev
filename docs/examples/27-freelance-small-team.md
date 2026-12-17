# 範例 27：和其他接案者組小團隊

> 分類：接案。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 和另一位前端開發者、一位視覺設計師【假設】組三人小團隊，接一個活動報名網站，工期約六週。
客戶只認一個窗口：chiayu。
三人各用自己的電腦與自己的 agent 帳號；設計師不寫程式，但要看進度並回答和設計有關的 Decision。
結案後三人各自離開，誰能帶走什麼要事先講清楚。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | chiayu 用 Claude Agent；另一位開發者用 Codex CLI；設計師不直接使用 agent |
| 互動介面 | Web 看板三人共看；兩位開發者各自從編輯器經 ACP 接入同一個 Project；設計師用手機 PWA 回答 Decision；白板顯示在 inspector |
| 工作模式 | 上下文層：`builtin.whiteboard`，記錄介面規範與「誰正在改哪個頁面」；指揮流程層：`builtin.bounty`，chiayu 把工作貼成懸賞並宣告 `paths`，兩位開發者的 session 自行認領；迴圈層：`builtin.focus` |
| agent 編組 | 每位開發者一個 Worker，綁各自的 agent 來源；每個 Worker 的可指揮者只有它的主人與 chiayu |
| 共享工作狀態 | 懸賞與任務；驗收條件由 chiayu 和客戶確認後寫入；設計稿連結與交付檔清單；對客戶的溝通紀錄只有 chiayu 寫入 |
| 範本 | 從 chiayu 的 Team 範本開，夥伴以 Team member 加入；結案時沉澱的內容歸屬，三人事先口頭約定【假設】，PactUI 只記錄沉澱來源 |
| 執行環境與外部連接 | team 部署模式，PactUI 架在 chiayu 的小型主機，夥伴經 VPN 以 HTTPS 存取【假設】；兩位開發者各自配對自己電腦的 Host Runner；客戶主機的憑證只有 chiayu 有 |

## 流程

1. chiayu 把 PactUI 從 Personal 升級成 Team 模式，邀兩位夥伴加入 Team：開發者是 member，設計師是 viewer；chiayu 在這個 Project 是 lead。
2. chiayu 張貼懸賞「報名表單」並宣告 `paths: src/forms/**`、「活動列表」宣告 `paths: src/events/**`。另一位開發者的 session 認領活動列表，chiayu 的 session 認領報名表單，路徑不重疊所以並行。
3. 另一位開發者想接手 chiayu 正在指揮的 Run 繼續追問時，租約擋下並顯示「 chiayu 正在指揮此 Run」；對方按「請求接手」，chiayu 同意後租約轉移。
4. 設計師在手機收到 choice 類 Decision：「錯誤狀態沿用通用樣式，還是另外出圖」，選另外出圖。「錯誤狀態」懸賞以 `blockedBy` 等設計師交圖。
5. 另一位開發者的 Worker 完成懸賞後，想寄展示連結給客戶。寄信是對外動作，這個 Project 的例外政策只有 lead 能設，chiayu 沒有設，所以草稿停在 Decision 等 chiayu，最後由 chiayu 自己寄出。
6. 客戶要求變更報名欄位。 chiayu 在任務詳情改描述，另一位開發者同時在補註記，兩人的文字合併後沒有遺失。
7. 交付：chiayu 對客戶交付原始碼與部署說明。兩位夥伴的 Worker 記憶裡有客戶系統細節，這些留在 Project；夥伴退出 Team 後立即失去這個 Project 的存取。
8. 沉澱：只有 Team owner（chiayu）能核准。另一位開發者提出的「表單驗證模式」候選經去識別後併入，版本歷史追溯到來源 Project，但看不到客戶內容；Project 封存。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題一：互動介面](../concept/problem-1-interaction.md) | 同一份工作從看板、兩個編輯器、一支手機進入，各人用自己的介面看同一份狀態 |
| [問題三：多 agent](../concept/problem-3-multi-agent.md) | 多人 × 多 agent，用懸賞認領而不是由一個 agent 委派；誰能指揮哪個 Worker 要由人設定 |
| [問題二：工作模式](../concept/problem-2-work-patterns.md) | 夥伴帶來的做法經沉澱變成 chiayu Team 的資產，歸屬與來源要可追溯 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| Team 成員與角色（owner、maintainer、member、viewer） | 已有（M2 程式） | F-04；`packages/protocol/src/common.ts` 的 `TeamRole` |
| 移除成員後立即失去所有 Project 存取 | 已有（M2 程式） | F-04 AC-4 |
| choice 類 Decision | 已有（M2 程式） | F-09 |
| Personal 升級成 Team 模式 | 規劃於 M7 | F-31 AC-3 |
| Project lead 角色與 Worker 可指揮者 | 規劃於 M7 | F-34 AC-2、AC-3 |
| 租約與請求接手 | 規劃於 M7 | F-33 AC-1、AC-2 |
| 多人同時編輯任務描述 | 規劃於 M7 | F-32 AC-2、AC-3 |
| 白板與懸賞，`paths` 重疊檢查 | 規劃於 M4 | F-36 AC-10、AC-14 |
| 兩位開發者從編輯器經 ACP 接入 | 規劃於 M3 | F-20 |
| team 部署模式，多人各自配對 Runner | 規劃於 M6 | F-30 AC-2、AC-3 |
| 手機 PWA | 規劃於 M6 | F-29 |
| 對外動作例外只有 Project lead 以上能設 | 規劃於 M7.5 | F-43 AC-4、[D-0019](../decisions/0019-external-effects.md) |
| 沉澱只有 Team owner 能核准，可追溯來源 | 規劃於 M6 | F-13 AC-3、AC-4 |
| 沉澱內容的歸屬約定、跨 Org 的範本分享 | 規劃書未排入 | 規劃書沒有對應功能 |

## 生產力

- **實質生產力**：三人六週交付的活動報名網站。可觀察的證據：每個懸賞恰好被認領一次；路徑重疊的工作沒有並行；所有對客戶寄出的內容都有 chiayu 的核准紀錄。
- **潛在生產力**：和其他接案者合作時，分工、上下文與對外口徑都在同一個工作空間，不用另外約定「誰改哪個檔」；夥伴的做法可以經審核留下。可觀察的證據【假設】：整個案子沒有因兩人改同一檔案而重做的任務；沉澱紀錄中有來自夥伴的候選。
