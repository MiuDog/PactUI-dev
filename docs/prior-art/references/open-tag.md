# open-tag

> 類型：線上參考 · 來源：[github.com/fancyboi999/open-tag](https://github.com/fancyboi999/open-tag) · 分析日期：2026-12-07（依 README）

## 它是什麼

自架、Slack 式的人與 AI agent 協作工作區，目標是「把上下文留在同一個地方，而不是散在各個終端機與聊天視窗」。

- 頻道、討論串、DM 與任務板。在頻道 @ agent，agent 會拿到周邊對話、認領工作，並把結果回報在大家看得到的地方。
- **持久的 agent 隊友**：每個 agent 有自己的狀態目錄、`MEMORY.md`、runtime session、權限與活動紀錄。
- Agent 可互相委派、設定提醒、睡眠後被事件喚醒並接續 session。生命週期：start → active → work → report → idle sleep → event wake → resume。
- 架構：
  - Web client（React＋Vite），經 REST 與 socket.io 連到 server。
  - **控制面**（server）以 WebSocket 連到使用者機器上的 **daemon**。
  - daemon 在主機上啟動選定的 agent runtime，並注入 agent 身分與 `open-tag` CLI；agent 透過這個 CLI 操作共享工作區。
- 支援 Claude Code、Codex、Copilot CLI、OpenCode、Kimi Code、Pi、Cursor；以各家 CLI 的原生模式接入（例如 `codex app-server`、`claude -p --output-format stream-json`），**不是經 ACP**。
- 部署：自架，正式環境建議 Docker Compose；需要 `JWT_SECRET`、`DAEMON_BOOTSTRAP_KEY`；以 `OPEN_TAG_PROJECT_ROOTS` 限定專案根目錄（README 提醒這不是檔案系統沙盒）。
- 權限：agent、成員、管理者、擁有者四級。
- 授權：Apache-2.0。規模：213 stars、571 commits，自述仍在早期。

## 和 PactUI 的異同

| 面向 | open-tag | PactUI 構想 |
|------|----------|-------------|
| 定位 | 人與 agent 共用的聊天式工作區 | 共享工作狀態與記憶的中介層 |
| 介面 | 自家 Slack 式網頁 | 可插拔；PM 網頁＋開發者編輯器 |
| 狀態 | 訊息、任務板、提醒，存在 server 資料庫 | 工作狀態（含事件紀錄） |
| 記憶 | 每個 agent 一份 `MEMORY.md`（以 agent 為單位） | 記憶池以 scope（Team／Project）為單位，有來源標記與沉澱 |
| Agent 接入 | 各家 CLI 原生模式＋自家 CLI | ACP client＋MCP |
| 部署 | Docker Compose 控制面＋主機 daemon | Docker 自架（D-0002） |
| Harness | 協作規則內建（認領、單一負責人、FIFO） | 可替換 |

## 要帶走的

- **控制面在容器、daemon 在主機** 的拆法：容器內跑狀態與網頁，主機上的 daemon 負責啟動 agent 與存取專案目錄。這直接回答 Q10、Q11（已採用為 [D-0009](../../decisions/0009-host-runner.md)）：PactUI 也可以有一個主機端程式，同時負責「啟動 agent」與「讓編輯器以 stdio 接 ACP 再轉進容器」。
- **事件喚醒的 agent 生命週期**（睡眠 → 被事件喚醒 → 接續 session），適合 PactUI 的長期 Project。
- 協作規則：被 @ 的 agent 各回答自己的部分、一般工作只有一個負責人、每個 agent FIFO 排隊避免重疊。可作為多角色 harness 的預設規則。
- 自架的安全細節：必要的密鑰、專案根目錄白名單。

## 要避開或差異

- 記憶以 agent 為單位，換一個 agent 就換一份記憶；PactUI 的記憶要屬於 Project，不屬於 agent。
- 用各家 CLI 的私有模式接入，每多一家就多一個 adapter；PactUI 以 ACP 為主可以避免這件事，但要確認各家 ACP 支援度是否足夠。
- 介面是聊天，PM 需要的看板、進度、阻塞視圖要另外做。

## 想跟 chiayu 討論的落差

1. PactUI 的 PM 介面，你想像的是 open-tag 這種「聊天為主、任務板為輔」，還是「看板為主、聊天為輔」？
2. agent 要不要像 open-tag 一樣是「有身分的隊友」（固定名字、個人記憶），還是每次依 harness 角色臨時啟動？
3. 主機 daemon 的拆法你能接受嗎？這會讓安裝從「一個 docker compose」變成「compose＋主機程式」。
