# 前作與參考專案：綜合觀察

舊版專案的個別分析在 `legacy/`；線上參考專案的報告已移到 [analysis/](../analysis/)，和其他產品報告放在一起。

## 線上參考專案

| 專案 | 一句話 | 與 PactUI 最相關的點 | 文件 |
|------|--------|---------------------|------|
| [AcpAgentClient](https://github.com/ClickPM/AcpAgentClient) | Flutter＋Rust 的多 agent ACP 桌面客戶端 | 純 ACP 接入多家 agent 的完整 client 實作 | [analysis/acp-agent-client.md](../analysis/acp-agent-client.md) |
| [AionUi](https://github.com/iOfficeAI/AionUi) | 本機 24/7 Cowork app，支援 20 多種 CLI agent | Team Mode 多 agent 協作、MCP 統一管理、WebUI | [analysis/aionui.md](../analysis/aionui.md) |
| [open-tag](https://github.com/fancyboi999/open-tag) | 自架的 Slack 式人與 agent 協作工作區 | Docker 自架、控制面＋主機 daemon、每個 agent 的持久記憶 | [analysis/open-tag.md](../analysis/open-tag.md) |

## 綜合觀察

### 舊版專案帶給構想的三個補充

- **Panergo → 「agent 長期責任」是初稿缺的概念**。初稿的組合單位是「介面 × harness × agent」，agent 每次都可換；Panergo 要的是有身分、有職責的長期成員。已決定為 Worker（D-0006）。見 [Q15](../decisions/open-questions.md#已決定)。
- **Orkist → Team 層的能力累積有了具體機制**：評估 → 督察調整 SOP → 沉澱成 Team 資產。已決定歸在 harness（D-0004、D-0005）。見 [Q13](../decisions/open-questions.md#已決定)、[Q14](../decisions/open-questions.md#已決定)。
- **Sculpt → harness 規格的必要性**：自建 harness 時上下文控管複雜、底層沒有通用接口，這正是 PactUI 核心與 harness 規格要解決的問題；也帶出本地模型支援，MVP 已決定支援 Ollama（D-0007）。見 [Q4](../decisions/open-questions.md#q4)、[Q16](../decisions/open-questions.md#已決定)。

三個舊版合起來就是 PactUI 的三層：Panergo 是「共享狀態＋成員」的核心、Sculpt 是 harness、Orkist 是 Team 層的工作流與 SOP 演化。

### 線上參考專案

- 三個專案都各自解決了 PactUI 的一部分：AcpAgentClient 是「介面 ↔ agent」的協定層，AionUi 是「多 agent 協作＋多種輸出」，open-tag 是「自架的共享工作區」。
- 三者都沒有把「工作狀態與記憶」做成可被其他介面讀寫的獨立層；記憶都綁在自家 UI 或單一 agent 上。這仍是 PactUI 的差異化所在。
- 三者也都沒有 Team／Project 兩層 scope 與沉澱流程，harness 也不可替換。
- open-tag 的「容器內控制面＋主機 daemon 啟動 agent」架構，正好回答 D-0002（Docker 自架）帶出的 Q11，已採用為 [D-0009](../decisions/0009-host-runner.md)。
