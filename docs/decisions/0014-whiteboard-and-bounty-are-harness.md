# D-0014 白板與懸賞都屬於 harness，核心只提供共享狀態原語

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q20（白板與懸賞的語意）
- 後續決策：[D-0015](0015-harness-modules-and-contracts.md)（harness 分層組合與契約綁定，Q30）

## 決定

chiayu 的說法：

- 懸賞機制是一種**指揮流程**。比起由最上層把工作指派給子 agent，讓 agent 自行接任務更有自主性，也有其他優點。它屬於 **harness 內的一層**，不是基礎零件。
- **白板也是 harness 的一部分**，是管理上下文的介面之一。

## 切分

| 層 | 內容 |
|----|------|
| **核心**（PactUI 擁有） | 共享狀態原語：共享集合（Collection／Record）、動作（Action）、通用租約（Lease）、上下文貢獻、契約註冊、在線狀態、CRDT，以及 UI 擴充點。核心本身**沒有**白板和懸賞的概念。 |
| **harness 上下文層** | `builtin.whiteboard`：共享上下文白板，掛在 Project 上，讓同一 Project 的所有 Run 共用。它定義白板項目的 schema、過期與取代規則，以及每回合要注入 prompt 的內容。 |
| **harness 指揮流程層** | `builtin.bounty`：懸賞，也就是自主認領型的指揮流程，建立在白板之上。`builtin.trio` 則是由上而下指派。兩者都可以替換。 |
| **UI** | `pactui.whiteboard` 面板宣告它需要 `context.board@1` 契約。只有在 Project 裝了提供這個契約的模組時，面板才會出現。懸賞類項目的渲染器和按鈕由 `builtin.bounty` 提供。 |

原語的確切形狀與 harness 的分層組合，見 [D-0015](0015-harness-modules-and-contracts.md)。

## 影響

- 規格中原本寫死的 WhiteboardItem 實體、白板與懸賞事件、`pactui_whiteboard_*` 和 `pactui_bounty_*` 工具都移出核心。改為核心的共享集合、動作與租約，加上兩個第一方模組。
- 第一方模組與第三方模組走同一套原語和同一個沙盒，以確保邊界是真的。
- ~~產品預設：每個 Project 預設安裝 `builtin.whiteboard`~~。已由 [D-0015](0015-harness-modules-and-contracts.md) 改為：Project 預設不裝任何模組，白板需另外安裝。
- 待審清單的 V7（懸賞獎勵）與 Q20 回饋，改為 `builtin.whiteboard` 和 `builtin.bounty` 的設計項目，不再是核心規格。
