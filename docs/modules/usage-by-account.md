# 模块：Usage 账号额度（usage-by-account）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

从 **Usage → Limits** 查看每个账号的剩余额度。总览按 driver 分组整卡展示，每行一个账号，展开「原版视图」可使用宿主重置券、用量授权等入口。补丁属于 `composer`，可用 `--no-usage-by-account` 单独关闭。

## 额度与建议

- 每组一张圆角整卡（保留组标题），行间用分隔线，去掉顶部摘要卡，停用实例不显示，不做跨账号汇总或平均。
- 每行结构为 `账号名列 + 会话列 + 7d 列`（窄窗口时账号名独占一行）。每个窗口格左侧为 44px 单环（`r=18`、`stroke-width=5`、`stroke-linecap=round`），右侧为 22px 粗体剩余百分比与 `窗口名 · 倒计时后`（如 `会话 · 3时20分后`、`7d · 8时后`），数字使用 `tabular-nums` 垂直对齐。多环境时显示所属环境；缺某个窗口时对应环只留底轨，显示 `—` 与 `暂无数据`；读取失败时不画环，按列对齐显示宿主返回的原因。
- 多账号组建议使用 5 小时仍有额度、本周剩余大于 10%、本周重置最早的账号。两个账号同时重置时优先剩余周额度较高者。排除已到重置点和读取异常的账号。建议账号整行淡色底（8%）并带「建议用」标记。单账号组不标。
- 剩余低于 15% 的窗口环和数字用 `var(--destructive)` 标红。
- Antigravity 主行显示 Gemini 窗口。Claude and GPT、Claude 模型专属窗口和其他周期保留在该账号的附加行并按两列对齐。来源上报的额度也使用独立行。

## 升级锚点

- `lib/patches/usage-by-account.cjs` 在 0.1.17 的 `usagePagePreferences-*.js` 中定位 `selectedEnvironmentIds`、`hiddenProviders` 和 `presentationsWithProvidersAtom` 所在组件。只替换它调用原版 Limits 列表的组件引用，沿用过滤后的 `presentations` 和宿主时钟 `now`。
- Marker 为 `T3_USAGE_BY_ACCOUNT_V3`，识别旧版 `T3_USAGE_BY_ACCOUNT_V1`、`V2`。外置运行时 `usage-by-account-ui.mjs` 复用宿主的账号显示名和供应商色。原版列表作为折叠区子组件继续使用同一份 props。
- 同组使用同一个主色，依次采用启用实例的第一个有效自定义色、宿主 `usageProviders` 色、定稿备用色。前景、背景、边框和警示色使用宿主主题变量。窄窗时账号名独占一行，两列单环并排显示。运行时零 import，单环 SVG 在本文件内绘制。

## 验收记录

| 入口 | 验收行为 | 覆盖 |
| --- | --- | --- |
| Usage → Limits | 分组整卡、账号行三列对齐、44px 单环、隐藏停用项、读取失败、附加窗口、建议行底色与标记、15% 警示线 | Suite 3.9 |
| ASAR 构建 | 宿主注入、替换产物语法和链接、外置运行时完整性 | Suite 4 |
| 总览与原版视图 | 明暗主题、窄窗重排、折叠区透传原版组件 | 隔离示例与单测。实际桌面、真实多账号刷新、重置券和授权操作待验 |
