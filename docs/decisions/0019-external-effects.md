# D-0019 對外動作必經人，是 harness 不能覆寫的不變式

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q24（待審清單 V4）
- 依據：[validation/09](../validation/09-recommendations.md)、[待審清單](../review/validation-review.md)

## 決定

- 工具和連接器的動作都要宣告 `effect: read | write_internal | external`。
- `external` 預設為 `ask_human`。
- 例外只能由人設定，而且只有 Project lead 以上的角色可以設定。harness 的 `onPermissionRequest` 不能放行 `external` 動作，harness 模組的動作（[D-0015](0015-harness-modules-and-contracts.md)）也適用同一條規則。
