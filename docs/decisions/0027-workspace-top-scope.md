# D-0027 工作空間是最上層範圍，取代 Team

- 狀態：已採用
- 日期：2026-12-17
- 對應問題：[spec/09](../spec/09-next-version-plan.md) 第三節 W1

## 背景

chiayu 先提出「應該將原本最大的 scope 改為『工作空間』，點擊介面左上角可以切換工作空間，工作空間中的所有環境各自獨立」。規劃書的範圍模型是 Org → Team → Project，工作空間和 Team 的關係沒有定，計畫列了三個選項：工作空間取代 Team、工作空間包含多個 Team、工作空間一對一包住一個 Team。

## 決定

chiayu 的回覆：

> workspace類似obsidian的vault, discord的server

工作空間是最上層、自成一體的範圍，取代 Team：Org → 工作空間 → 專案。Team 原本的成員、角色、設定、Runner、執行環境、agent 來源都屬於工作空間；不同工作空間之間的資料、模組、核心能力和成員都分開。

## 影響

- 協定、API、文件裡的 Team 改為工作空間；舊資料與 `/teams/...` 端點的相容做法寫在 spec/09 第 9.1 節。
- [concept/03 範圍模型](../concept/03-scope-model.md) 的 Team 層改為工作空間層，F-31 的 Team 模式改為一個 Org 下有多個工作空間。
