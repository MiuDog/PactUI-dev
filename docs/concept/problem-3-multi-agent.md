# 問題三：單次僅能與單一 Agent 互動，並由 Agent 自行委派任務，分工受限於框架

## 問題

現有服務的主流是只與單一 agent 溝通，再交由內部 orchestrator 控制任務。但這種架構不一定能適應所有工作任務類型，尤其是需要追蹤階段與工作職責的模式。

## 解法

自由建立與管理 agent，並控制上下文，可能可以提供更適合使用者的工作型態。

## 現有產品的覆蓋

| 產品 | 覆蓋到的部分 | 出處 |
| :--- | :--- | :--- |
| [Hermes Agent](../analysis/hermes-agent.md) | 每個 agent 是獨立的 profile，有自己的設定、記憶、技能與人格檔；`delegate_task` 開隔離上下文的子 agent，可平行；持久的 Kanban 看板把每張卡派給一個具名 agent，有任務相依與審查交接 | H5、H15–H17 |
| [Agor](../analysis/agor.md) | 每件工作一個 worktree；session 可 fork（複製上下文）或 spawn（新上下文的子 session）；每個 session 選不同 runtime；Teammate 以身分檔定義、有自己的記憶；工作區共享知識庫 | AG1、AG3、AG6–AG8、AG10 |
| [AionUi](../analysis/aionui.md) | Leader 拆解任務並委派給 Teammate 平行執行；信箱與任務板共享結果；執行中可增減成員，每個 agent 有自己的權限確認 | AI5–AI7 |
| [open-tag](../analysis/open-tag.md) | 任務板有 todo、in_progress、in_review、done、closed 等階段，認領是原子操作；agent 之間交接留稽核紀錄；一般頻道工作只有一個負責人；每個 agent 依序排隊 | OT2–OT3、OT10–OT11 |
| [Cline](../analysis/cline.md) | 協調者 agent 拆任務交給專家 agent，團隊狀態跨 session 保留；看板上的卡可連結相依，完成後自動開始下一張 | CL4、CL10–CL11 |
| [Vibe Kanban](../analysis/vibe-kanban.md) | 看板管理 issue 與優先度；每個 workspace 給 agent 一個 branch、終端機與 dev server | VK1、VK3 |
| [Claude Squad](../analysis/claude-squad.md) | 每個 agent 一個 tmux session 與 worktree，可跑任意 CLI 程式 | CS1、CS5 |
| [Emdash](../analysis/emdash.md) | 每個任務一個 worktree；自動偵測 35 家 CLI agent | EM1–EM2 |
| [Zed](../analysis/zed.md) | 同一視窗多個 thread，各選不同 agent；可控制每個 agent 能存取的資料夾與 repo | ZD8–ZD9 |
| [Codex](../analysis/codex.md) | 自訂子 agent 寫成 TOML 檔；子 agent 繼承父層的沙盒與核准設定 | CX6 |
| [Letta](../analysis/letta.md) | 一個記憶區塊可掛給多個 agent，可設唯讀；任一 agent 可把其他 agent 當子 agent 呼叫 | LT4–LT5 |
| [Mastra](../analysis/mastra.md) | working memory 依 resource 讓 agent 跨 thread 共用；委派時子 agent 的記憶自動隔離 | MA10、MA12 |
| [OwnPilot](../analysis/ownpilot.md) | 多 agent crew 的角色分派與委派協定；agent 之間互傳訊息 | OP10 |

## 結論

<!-- 由 chiayu 填寫 -->
