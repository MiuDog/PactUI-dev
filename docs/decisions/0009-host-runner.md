# D-0009 主機放一個 Host Runner

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q10、Q11

## 決定

容器負責核心、API、MCP server 與網頁介面；主機上安裝一個 **Host Runner** 小程式，負責：

- 啟動與管理外部 agent 子程序（ACP client 端的實際執行處）；
- 存取主機上的專案目錄與 worktree；
- 提供 `pactui acp` 指令，讓編輯器以 stdio 接入，再轉進容器。

## 理由

agent 登入憑證、Ollama、專案程式碼本來就在主機上；open-tag 已驗證「容器控制面＋主機 daemon」的拆法。

## 影響

- 安裝形態為「Docker Compose＋主機上的 `pactui` 執行檔」。
- 規格見 [spec/01 系統總覽](../spec/01-system-overview.md) 與 [spec/04 協定契約](../spec/04-protocols.md#4-host-runner-協定)。
