# 問題二：僅提供輕量工具對接，難以將工作模式建立穩定體系並維護

## 問題

大部分工具只提供 MCP、skills 這類輕量工具對接。但如果使用者需要的是從一次任務中，建立可以抽出來重複使用的工作模式呢？這可以拆成兩個問題：

1. 本產品如何處理「工具量級」。
2. 本產品如何把「工作模式」抽出來。

## 解法

<!-- 由 chiayu 填寫 -->

## 現有產品的覆蓋

| 產品 | 對應的子問題 | 覆蓋到的部分 | 出處 |
| :--- | :--- | :--- | :--- |
| [Agent Skills](../analysis/agent-skills.md) | 工具量級 | 輕量對接的格式：`SKILL.md` 加選用的腳本與參考檔，啟動時只載入名稱與描述 | AS1–AS2 |
| [Claude Code](../analysis/claude-code.md) | 工具量級 | 外掛把 skills、subagent、hooks、MCP server、LSP server、workflows 打包成一個單位；可宣告依賴、附評測；安裝前顯示上下文成本 | CC1–CC6 |
| [Codex](../analysis/codex.md) | 工具量級 | 外掛打包 skills、MCP server、瀏覽器擴充、hooks；hooks 可拒絕或改寫工具呼叫 | CX7–CX8 |
| [goose](../analysis/goose.md) | 工具量級 | recipe 把指示、擴充、參數、結構化輸出、重試與 shell 檢查寫在同一份，可分享、排程、驗證 | GS1–GS7 |
| [Dify](../analysis/dify.md) | 工具量級 | 六種外掛，除了工具與模型，也能換掉 agent 的推理迴圈 | DF7 |
| [n8n](../analysis/n8n.md) | 工具量級 | 視覺工作流與範本；跨 agent 共用的 skills 與知識庫 | N1–N2、N10 |
| [Make](../analysis/make.md) | 工具量級 | 把整個 scenario 變成一個 MCP 工具，可指定哪些參數由 AI 填 | MK3 |
| [Hermes Agent](../analysis/hermes-agent.md) | 工作模式抽出 | agent 在摸出多步驟流程、踩坑後找到解法、被使用者糾正時，自己寫成技能；寫入可先暫存審核；背景整理久未使用或重疊的技能；`/learn` 可從對話中剛做過的流程產生技能 | H6–H9 |
| [Memorix](../analysis/memorix.md) | 工作模式抽出 | procedural 等長期記憶附來源證據，抓到的內容先當候選，審核後才升級；從 commit 萃取工程事實 | MX3–MX4 |
| [Kiro](../analysis/kiro.md) | 工作模式抽出 | 從既有程式產生 steering 文件（結構、技術、產品），並保持更新 | KR6 |
| [OpenSpec](../analysis/openspec.md) | 工作模式抽出 | 每次變更封存時，把該次的規格併回主規格 | OS4 |

## 結論

<!-- 由 chiayu 填寫 -->
