# 06 技術邊界與架構分層

PactUI 分五層，只有中間的核心擁有狀態；上方的介面與下方的 harness、agent 都只透過明確的接口與核心互動，因此任何一層都可以替換。

## 五層架構

```mermaid
flowchart TB
  subgraph L1["介面（可插拔）"]
    UI1["PM 看板與聊天<br/>PactUI 第一方介面"]
    UI2["ACP 編輯器<br/>Zed、JetBrains、Neovim"]
    UI3["SDK 與腳本<br/>研究者實驗與評估"]
  end
  subgraph L2["協定閘道（PactUI 對外接口）"]
    G1["API 與即時訂閱"]
    G2["ACP agent 端"]
    G3["MCP server"]
    G4["Webhook<br/>入站與出站"]
  end
  subgraph L3["核心（PactUI 擁有）"]
    C1["工作狀態<br/>任務、session、事件紀錄"]
    C2["記憶池<br/>決策、慣例、技能"]
    C3["Scope 與隔離<br/>Team／Project 命名空間"]
    C4["Worker<br/>身分、職責、記憶"]
    C5["共享狀態原語<br/>集合、動作、租約"]
    C6["觸發器與排程<br/>（M7.5）"]
    C7["資料集<br/>（MVP 後）"]
  end
  subgraph L4["Harness（可替換、可版本化）"]
    H1["上下文層模組<br/>例如白板"]
    H2["指揮流程層模組<br/>懸賞、多角色指派"]
    H3["迴圈層模組<br/>單 agent 專注、Ollama loop"]
  end
  subgraph L5["Agent 來源（經 ACP client 接入）"]
    A1["Claude Agent"]
    A2["Codex CLI／Gemini CLI"]
    A3["Ollama 本地模型<br/>經自建迴圈"]
  end
  L1 <--> L2 <--> L3 <--> L4 <--> L5
```

| 層 | 內容 | 擁有者 |
|----|------|--------|
| 介面 | PM 看板與聊天、ACP 編輯器、SDK 與腳本 | 可插拔 |
| 協定閘道 | API 與即時訂閱、ACP agent 端、MCP server、入站與出站 webhook | PactUI |
| 核心 | 工作狀態、記憶池、Scope 與隔離、Worker、共享狀態原語（[D-0015](../decisions/0015-harness-modules-and-contracts.md)）、觸發器與排程（M7.5，[D-0016](../decisions/0016-triggers-m7-5.md)）、資料集（MVP 後，[D-0017](../decisions/0017-dataset.md)） | PactUI（唯一擁有狀態的一層） |
| Harness | 由上下文、指揮流程、迴圈三層模組組合；Project 預設不裝任何模組（[D-0015](../decisions/0015-harness-modules-and-contracts.md)） | 可替換、可版本化 |
| Agent 來源 | Claude Agent、Codex CLI／Gemini CLI（經 ACP）、Ollama 本地模型（經自建迴圈） | 外部 |

協定閘道是唯一對外的入口：介面從上方經 API、ACP 或 MCP 進來，harness 從下方以 ACP client 身分驅動外部 agent，兩邊都把動作寫回同一份工作狀態與記憶。

## 邊界與接口契約

| 邊界 | PactUI 負責 | 外部負責 | 接口契約 |
|------|-------------|----------|----------|
| 介面 ↔ 核心 | 狀態與記憶的讀寫、即時訂閱、權限檢查 | 呈現與互動 | PactUI API、ACP agent 端 |
| 核心 ↔ Harness | 依 scope 提供狀態與記憶、記錄每個事件 | 決定提示組裝、角色與流程 | Harness 規格（建議以 ACP proxy 為基礎） |
| Harness ↔ Agent | 啟動 agent、傳入 MCP server、把權限請求轉給人 | 推理與工具呼叫 | ACP client、MCP |
| Team ↔ Project | 版本化繼承、沉澱審核與去識別 | 無 | 沉澱 API |
| Harness ↔ 本地模型 | 自建 agent 迴圈：上下文組裝、工具呼叫、記憶讀寫 | 推理（Ollama） | 模型接口（[D-0007](../decisions/0007-local-models.md)） |

所有接口契約彙整在 [08 能力邊界與 API](08-capabilities-api.md)。

## 設計原則（建議）

- harness 沙盒不開放網路，對外一律經 `ctx.tools.run` 呼叫已註冊的連接器或工具（[D-0023](../decisions/0023-harness-no-network.md)）；對外動作必經人（[D-0019](../decisions/0019-external-effects.md)）。
- 協定閘道只做翻譯，核心內部使用 PactUI 自己的事件模型，不直接以 ACP 訊息為資料格式；這樣 ACP 版本變動只影響閘道，不影響資料。

## 部署形態

已決定以 Docker 在使用者自己的機器上自架（[D-0002](../decisions/0002-deployment.md)），主機上放一個 Host Runner（[D-0009](../decisions/0009-host-runner.md)）。

| 位置 | 內容 |
|------|------|
| Docker 容器 | 核心（工作狀態、記憶池、scope、Worker）、API、MCP server、Harness Engine、PM 網頁介面、儲存 |
| Host Runner（主機） | 啟動與管理外部 agent；存取專案目錄；`pactui acp` 讓編輯器以 stdio 接入；代理 SSH 執行環境 |
| 遠端 Runner（選用） | 裝在 Colab、雲端 VM 等環境，主動連回 PactUI（[D-0010](../decisions/0010-execution-environments.md)） |

### 執行環境

agent 與工具實際跑在「執行環境」中。所有環境講同一套 Runner Protocol，Harness Engine 不需要知道環境是本機、SSH 還是 Colab。

```mermaid
flowchart LR
  HE["Harness Engine<br/>（容器）"] -- Runner Protocol --> HR["Host Runner<br/>（主機）"]
  HR --> L["local<br/>主機本身"]
  HR -- SSH --> S["ssh<br/>遠端伺服器"]
  HE -- Runner Protocol（經通道、TLS） --> RR["遠端 Runner<br/>Colab / VM"]
```

## 尚未定案、會影響架構的問題

- [Q18](../decisions/open-questions.md#q18) 執行環境在 MVP 做到哪裡。
- [Q4](../decisions/open-questions.md#q4) Harness 實作形式：兩種形式都進 MVP（因 D-0007），待定的是共用規格。
- [Q7](../decisions/open-questions.md#q7) 衝突策略：事件溯源或 CRDT，決定核心的資料模型。
