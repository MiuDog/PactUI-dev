# AcpAgentClient

> 類型：線上參考 · 來源：[github.com/ClickPM/AcpAgentClient](https://github.com/ClickPM/AcpAgentClient) · 分析日期：2026-12-07（依 README）

## 它是什麼

開源的多 agent 桌面客戶端。所有 agent 都透過 ACP 接入，因此 Claude Agent、Codex、Cursor、pi、DeepSeek Harness 共用同一套對話卡片、檔案與終端機面板、權限與登入流程。

- 技術：Flutter 前端＋Rust 核心（以 flutter_rust_bridge 綁成同程序的 cdylib），核心建在官方 agent-client-protocol SDK 上。
- Agent 以子程序、經 stdio 跑 ACP JSON-RPC；可從官方 registry 以 npx 或 binary 安裝 agent。
- 有 ACP 流量面板，記錄去敏後的原始 JSON-RPC。
- 資料：本機 `settings.json`、session 索引、已安裝 agent、日誌。
- 平台：目前只有 Windows 版完成，macOS／Linux 尚未完成；沒有網頁或 Docker 形態。
- 授權：GPL-3.0-or-later（因為沿用了 Zed 的原始碼）。規模：8 stars，484 commits，v1.5.2。

## 和 PactUI 的異同

| 面向 | AcpAgentClient | PactUI 構想 |
|------|----------------|-------------|
| 角色 | ACP **client**（介面） | 同時是 ACP agent 端與 client 端，本體是中間的狀態層 |
| 介面 | 固定的單一桌面 UI | 可插拔；第一方是 PM 網頁，開發者用自己的編輯器 |
| 狀態與記憶 | 只有 session 紀錄，存在本機設定檔 | 共享工作狀態＋記憶池，是唯一真相來源 |
| 多 agent | 多個 agent 並排，各自獨立，不互相協作 | harness 編排多角色協作 |
| Scope | 以「目前專案」分組 session | Team／Project 兩層，含隔離與沉澱 |
| 部署 | Windows 桌面 | Docker 自架（D-0002） |
| MCP | README 未提 | MCP server 是主要接口之一 |

## 要帶走的

- **「前端只吃原始 ACP 訊息、不為個別 agent 寫特例」** 的原則，和 PactUI「閘道只做翻譯」的設計原則一致，可作為 ACP client 端的實作參考。
- Agent 安裝與登入流程（registry、npx／binary、sha256 驗證、Agent Auth 與 Terminal Auth），PactUI 的「接入 agent 來源」會遇到一樣的問題。
- ACP 流量面板：對 PactUI 除錯協定閘道很有用，也能當研究者的事件來源。
- 權限卡片與「等待確認」狀態的 UX，可參考用於 PM 看板的「待決」卡。

## 要避開或差異

- GPL-3.0：若 PactUI 選寬鬆授權（[Q12](../../open-questions.md#q12)），不能直接沿用其程式碼，只能參考設計。
- 它是桌面 app，PactUI 是容器服務；Flutter＋Rust 的組合不一定適用。

## 想跟 chiayu 討論的落差

1. 你參考它，是看中它的**介面呈現**（對話卡片、diff、終端機），還是它的 **ACP client 實作**？如果是前者，PactUI 的 PM 網頁介面要不要也有「開發者式」的對話視圖？
2. 它的「多 agent 並排」是你想像中多 agent 的樣子，還是你要的是 agent 之間會互相溝通的協作？
