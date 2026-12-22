# 模块：Usage 账号额度（usage-by-account）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

从 **Usage → Limits** 查看每个账号的剩余额度。总览按 driver 分卡，展开「原版视图」可使用宿主重置券、用量授权等入口。补丁属于 `composer`，可用 `--no-usage-by-account` 单独关闭。

## 额度与建议

- 每个启用实例一行。5 小时和本周窗口来自该实例的原始额度，显示其剩余百分比、进度和重置倒计时。多环境时显示所属环境，读取失败时显示宿主返回的原因。
- 状态使用宿主本周窗口的 pace，缺少本周窗口时使用 5 小时窗口。`under` 显示「够用」，`on` 显示「正常」，`ahead` 显示「省着点」。窗口缺少节奏数据时省略状态。
- 多账号组建议使用 5 小时仍有额度、本周剩余大于 10%、本周重置最早的账号。两个账号同时重置时优先剩余周额度较高者。排除已到重置点和读取异常的账号。单账号组省略建议。
- Antigravity 主行显示 Gemini 窗口。Claude and GPT、Claude 模型专属窗口和其他周期保留在该账号的附加行。来源上报的额度也使用独立行。

## 升级锚点

- `lib/patches/usage-by-account.cjs` 在 0.1.17 的 `usagePagePreferences-*.js` 中定位 `selectedEnvironmentIds`、`hiddenProviders` 和 `presentationsWithProvidersAtom` 所在组件。只替换它调用原版 Limits 列表的组件引用，沿用过滤后的 `presentations` 和宿主时钟 `now`。
- Marker 为 `T3_USAGE_BY_ACCOUNT_V1`。外置运行时 `usage-by-account-ui.mjs` 复用宿主的 pace、账号显示名和 driver 名称。原版列表作为折叠区子组件继续使用同一份 props。
- 样式沿用宿主前景、背景、边框与强调色变量。根据总览容器宽度调整主行和附加行，避免长账号名或失败消息撑开布局。

## 验收记录

| 入口 | 验收行为 | 覆盖 |
| --- | --- | --- |
| Usage → Limits | 分组、独立额度、隐藏停用项、读取失败、附加窗口、pace 和推荐 | Suite 3.9 |
| ASAR 构建 | 宿主注入、替换产物语法和链接、外置运行时完整性 | Suite 4 |
| 总览与原版视图 | 明暗主题、窄窗重排、折叠区透传原版组件 | 隔离示例与单测。实际桌面、真实多账号刷新、重置券和授权操作待验 |
