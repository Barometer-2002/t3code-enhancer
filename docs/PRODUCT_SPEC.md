# 产品规格

> [项目首页](../README.md) · [设计规范](DESIGN_SPEC.md) · [架构蓝图](ARCHITECTURE.md) · [功能详解](FEATURES.md) · [升级适配规范](UPGRADE_ADAPTATION.md)
>
> 本文档从**实际实现**反向描述 `t3code-enhancer` 的产品边界：它是什么、给谁用、包含哪些模块、每个模块承诺什么、不做什么。功能细节以 [模块文档](modules/) 为准。

---

## 1. 产品定义

`t3code-enhancer` 是 T3 Code 桌面客户端的**本地增强层**，通过三种手段生效：

1. **外观主题**（`themes/chatgpt-app.json`）：纯 JSON 主题 + CSS，只改视觉，不改客户端代码，可热切换。
2. **本地 ASAR 静态重打包**：把补丁注入 T3 Code 的前端 chunk / Electron 主进程，实现去遥测、托盘、输入框、时间线、工作区浮窗等功能。
3. **外置零混淆运行时**（`lib/runtime/*.mjs`）：复杂交互源码独立存放，构建时按内容哈希写入 ASAR，便于审计与跨版本维护。

**不做什么：**

- 不改 AI Agent 执行引擎、模型通信协议、会话/工作区数据结构、项目源码。
- 不联网、不上报、不依赖第三方 npm 包。
- 不替用户做备份之外的破坏性操作；安装前保留同版本原版备份，卸载可逐字节还原。

## 2. 目标用户

| 用户 | 需求 | 对应能力 |
| --- | --- | --- |
| 日常使用 T3 Code 的开发者 | 界面更接近 ChatGPT/Codex 桌面版，阅读与操作更顺手 | 主题 + 布局 + 时间线/输入框增强 |
| 隐私敏感用户 | 关闭匿名遥测、停止读取其它 AI 工具的账号文件 | `privacy` 模块 |
| 长任务用户 | 关闭窗口后任务继续跑，随时从托盘唤回 | `workspace` + 托盘 |
| 多会话/多工作区用户 | 浮窗、标签拖出、主侧互换、文件变更三段视图 | `workspace` + `chat` |
| 只想换肤的用户 | 不重启、不改客户端包 | `theme-only` / `clean` |

## 3. 模块地图

产品由 **5 个功能模块（PACKS）** 组成，共 **19 个原子补丁**，另有 1 个 macOS 独立模式补丁：

| Pack | 名称 | 原子补丁 | 外置运行时 |
| --- | --- | --- | --- |
| `theme` | ChatGPT 外观主题 | 无（主题 JSON） | — |
| `privacy` | 隐私与去遥测 | 5 个（服务端核心/Relay/Client/设置 UI/桌面主进程） | — |
| `composer` | 输出框与额度圈 | `usage-rings` | `usage-rings-ui.mjs` |
| `chat` | 聊天分级与 Diff | 6 个（时间线 2、Diff 3、文件栏 1） | `timeline-ui.mjs`、`inline-diff-ui.mjs`、`files-explorer-ui.mjs` |
| `workspace` | 整体界面与小窗交互 | 7 个（侧栏 2、浮窗 4、托盘 1） | `floating-panels-ui.mjs`、`tab-bar-ui.mjs` |

原子补丁与目标文件、Marker、运行时的完整映射见 [ARCHITECTURE.md](ARCHITECTURE.md)。

### 3.1 预设

| 预设 | 包含模块 | 定位 |
| --- | --- | --- |
| `full`（默认） | theme + privacy + composer + chat + workspace | 完整体验 |
| `chat-lite` | theme + privacy + composer + chat | 保留官方整体布局与分栏 |
| `clean` | theme + privacy | 只要颜值与隐私 |
| `privacy-only` | privacy | 100% 官方界面，仅去遥测 |
| `theme-only` | theme | 只换肤，无需重启 |

`--packs` 可自由组合；`--no-<patch-id>` 可排除单项，联动组（PRIVACY / TIMELINE / DIFF / FLOATING）会整组禁用。规则实现见 `lib/packs.cjs` 的 `PATCH_GROUPS` 与 `selectPatchesFromList()`。

## 4. 功能承诺（按模块）

### 4.1 主题（`theme`）

- 明暗双模 ChatGPT App 风格，自动跟随 T3 Code 的外观模式。
- 主区浮卡、浅灰侧栏、无硬顶栏线、三级墨色、统一圆角与图标线宽。
- 三层结构：官方稳定层 / 面板精修层 / 组件伴生层；`--official` 只装 Layer 1。
- 托管保护：只覆盖本工具写入的主题；用户自制同名主题先备份，卸载精准恢复原 `defaultTheme`。

### 4.2 隐私（`privacy`）

- 服务端：匿名 ID 置空、owner 列表置空、`T3CODE_TELEMETRY_ENABLED` 默认 false、AnalyticsService 空操作。
- Relay：`isRelayTracingEnabled` 固定 false。
- 前端：Axiom OTLP 导出函数空操作；设置页明示已禁用。
- 桌面：启动写入 `T3CODE_TELEMETRY_ENABLED=false` / `T3CODE_OTEL_SDK_DISABLED=true`，默认会话拦截 `posthog.com`、`ingest.t3.codes`、`axiom.co`、`clerk-telemetry.com`。
- **边界**：桌面拦截只覆盖 `session.defaultSession`；非默认 session 分区不拦截，前四层代码级关闭仍生效。

### 4.3 输入框与统计（`composer`）

- 圆形 `+` 菜单：7 类上下文（文件/图片、目录、预览页、工作区文件、PR、联机环境、技能/历史对话）。
- 常驻权限按钮、合一模型面板、思考深度滑块（最高档星空流光）。
- `5h/7d` 双环额度，按模型联动；上下文占比、实时 `tok/s`、悬停统计卡。
- 速度档位：Standard / Fast / Ultrafast 三档，按模型实际支持项展示；Fast 实心单闪电，Ultrafast 紫色双闪电；0.1.14 的独立 Ultracode 开关也会保留。
- 机器负载三环：CPU / 内存 / 磁盘环形卡片，压力升高变色，断连隐藏。
- 统计口径：仅计活跃输出时长，剔除 TTFT 与工具等待；工具停顿期保持均值不闪烁。

### 4.4 对话与 Diff（`chat`）

- 父子联动折叠、一级工具列表平铺、同文件连续读/写折叠去重。
- 对话内红绿行内 Diff，点击文件名跳到侧栏 Diff 并定位。
- 屏蔽后台 Diff 慢请求弹窗。
- 右侧文件栏三段视图：所有更改 / 已更改的文件 / 所有文件。

### 4.5 工作区（`workspace`）

- 侧栏常驻搜索（保留 0.1.14 最近搜索历史）+ 独立「新聊天」入口（Shift+点击在当前项目新开）。
- 新建对话页：欢迎语 + 吸底输入框 + 环境/项目/分支托架。
- 标签向下拖出浮窗、八方向缩放、边缘磁吸、多窗防重叠、拖回归位。
- 全屏主对话转浮窗、可收为状态胶囊、`Alt+S` / `Option+S` 主侧互换。
- 浏览器浮窗：右下角默认停靠、13px 圆角、随宽度响应式重排。
- 桌面托盘：关闭隐藏、单击唤回、右键切换关闭行为、彻底退出。

### 4.6 macOS 独立模式

- 复制独立 `.app`，不触碰官方原版；`macos-user-data` 隔离 Electron `userData`，可与官方版并存。
- 更新 `Info.plist` / `ElectronAsarIntegrity`，ad-hoc 重签名；禁止 `--asar` 原地改 `.app`。

## 5. 安装与恢复流程

| 场景 | 命令 | 行为 |
| --- | --- | --- |
| Windows 安装/升级 | `install.cmd` / `node cli.cjs install` | 双档 `server.asar` + `app.asar` 事务构建，主题暂存，失败逆序回滚 |
| Linux AppImage | `./install.sh install --appimage <path>` | 校验官方 SHA-256，解压独立目录，生成 `launch.sh`（默认端口 3774） |
| Linux `.deb` / 解包 | `./install.sh` / `node cli.cjs install --asar <path>` | 单档 `app.asar`，按归档内容过滤补丁 |
| macOS | `./install.sh install --app "<path>"` | 独立副本 + 重签名 |
| 修复 | `node cli.cjs repair` | 优先从存活归档的 build meta 恢复原方案，其次从模块状态反推，最后读 `.t3code-enhancer-plan.json` |
| 卸载 | `node cli.cjs uninstall` | 还原原版 ASAR、恢复主题、清理方案文件；可选保留主题/备份/独立配置 |

**恢复优先级**（`inferRepairPlanOptions()`）：归档内 build meta → 模块状态反推 → 用户目录方案文件。任何一步都不能把已选模块误退化为 `theme-only`。

## 6. 平台与兼容

| 平台 | 归档形态 | 状态 |
| --- | --- | --- |
| Windows 官方桌面版 | `server.asar` + `app.asar` 双档 | 已实测 |
| Linux x86_64 AppImage | 单档合并 `app.asar` | 已实测 |
| Linux `.deb` / 解包 | 单档合并 `app.asar` | 已实测 |
| macOS 官方 `.app`（Apple Silicon） | 单档合并 `app.asar` + 独立副本 | 已实测；Intel 待反馈 |

**基线版本**：T3 Code `0.1.14`，向后兼容 `0.1.12–0.1.13`。工具版本与客户端基线解耦，以 `package.json` 为唯一真相源。

## 7. 非目标与硬边界

- 不实现 T3 Code 本身没有的 AI 能力、模型路由或会话管理。
- 不修改 `~/.t3` 下的会话内容、项目文件、凭据文件。
- 不提供云端同步、账号体系或远程控制。
- 不在运行时下载代码、不引入外部依赖、不执行远程脚本。
- 不自动合并社区 PR、不自动发版、不覆写已发布 tag。

## 8. 验收标准（产品层）

1. `npm run test:unit`、`npm test` 通过；涉及引擎/跨端事务时 `npm run test:full` 通过。
2. 任一预设安装后，`node cli.cjs status` 能准确报告模块安装/过期/兼容层级。
3. 卸载后原版 ASAR 与安装前逐字节一致（或与同版本备份一致）。
4. 主题切换、托盘、`+` 菜单、额度环、时间线折叠、行内 Diff、浮窗这些主路径在真实客户端可用。
5. 所有新增/修改功能都能在 `docs/modules/` 找到对应设计说明与测试映射。
6. 外观改动按 [桌面渲染验收](DESIGN_SPEC.md#桌面渲染验收) 核对实际窗口，验收记录注明已覆盖的场景和仍有差异的区域。

## 9. 当前开发目标（2026-12 阶段）

1. **维护 T3 Code 0.1.14 基线**：v0.2.4 已完成 0.1.14 重新适配；v0.2.3 废版已回退，禁止沿用其哈希与锚点。后续版本按 [UPGRADE_ADAPTATION.md](UPGRADE_ADAPTATION.md) 执行。
2. **文档与实现双向一致**：模块文档、Architecture 映射表、README/教程版本号必须同步；`npm run preflight` 已加入 Marker 表双向校验。
3. **设计以 Codex 桌面版为准**：任何视觉争议回到 [DESIGN_SPEC.md](DESIGN_SPEC.md) 的实测值与偏差登记，不靠记忆或旧文档。
4. **保持可逆与 fail-closed**：适配失败时宁可中止，不写半成品；已发布版本只递增、不覆写。
