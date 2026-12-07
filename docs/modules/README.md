# 模块文档索引

> [设计规范](../DESIGN_SPEC.md) · [产品规格](../PRODUCT_SPEC.md) · [架构蓝图](../ARCHITECTURE.md) · [升级适配规范](../UPGRADE_ADAPTATION.md)

本目录按**功能模块**记录设计意图、用户可见行为、实现结构、升级锚点、测试映射与边界。文档遵循一个原则：**从实际实现反向撰写，不写未落地的东西**。

| 模块 | 文档 | Pack | 原子补丁 | 外置运行时 |
| --- | --- | --- | --- | --- |
| 主题 | [theme.md](theme.md) | `theme` | — | — |
| 隐私与去遥测 | [privacy.md](privacy.md) | `privacy` | 5 | — |
| 输入框、模型面板与实时统计 | [usage-rings.md](usage-rings.md) | `composer` | 1 | `usage-rings-ui.mjs` |
| 对话时间线 | [timeline.md](timeline.md) | `chat` | 2 | `timeline-ui.mjs` |
| 行内 Diff 与侧栏定位 | [inline-diff.md](inline-diff.md) | `chat` | 3 | `inline-diff-ui.mjs` |
| 文件侧栏三段视图 | [files-explorer.md](files-explorer.md) | `chat` | 1 | `files-explorer-ui.mjs` |
| 侧栏搜索与新聊天 | [sidebar-new-chat.md](sidebar-new-chat.md) | `workspace` | 1 | — |
| 新建对话页布局 | [new-chat-layout.md](new-chat-layout.md) | `workspace` | 1 | — |
| 工作区浮窗与标签页 | [floating-panels.md](floating-panels.md) | `workspace` | 4 | `floating-panels-ui.mjs`、`tab-bar-ui.mjs` |
| 桌面系统托盘 | [desktop-tray.md](desktop-tray.md) | `workspace` | 1 + macOS 独立模式 | — |

## 阅读顺序

1. 先读 [设计规范](../DESIGN_SPEC.md)，建立 Codex 桌面版基准与偏差登记的概念。
2. 再读 [产品规格](../PRODUCT_SPEC.md)，了解模块组合、预设与非目标。
3. 改具体模块前，读对应模块文档的「关键设计约束」「升级锚点」「测试映射」。
4. 适配新 T3 Code 版本时，按 [升级适配规范](../UPGRADE_ADAPTATION.md) 执行。

## 文档维护规则

- 新增/删除原子补丁：同步更新本表、[ARCHITECTURE.md 映射表](../ARCHITECTURE.md#2-191-原子补丁--目标文件--外置运行时全景映射表)、`lib/packs.cjs`、`lib/engine.cjs`。
- 改注入结构：同步递增 `MARKER`，并在模块文档“升级锚点”里更新关键结构。
- 改用户可见行为：同步更新模块文档与 `docs/FEATURES.md`。
- 文档中的数值必须来自实现或 Codex 实测；不确定的写“待复核”，不要编。
