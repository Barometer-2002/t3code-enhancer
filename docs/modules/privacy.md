# 模块：隐私与去遥测（privacy）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

## 1. 定位

`privacy` 通过 5 个原子补丁，从服务端核心到 Electron 桌面壳层关闭 T3 Code 的遥测、身份读取与链路追踪。它是**代码级关闭 + 网络层兜底**，不是简单的环境变量开关。

- 源文件：`lib/patches/no-telemetry.cjs`
- 归属 Pack：`privacy`
- 外置运行时：无

## 2. 五层防护

| 层 | 补丁 ID | 目标文件 | 处理 |
| --- | --- | --- | --- |
| 服务端核心 | `no-telemetry` | `apps/server/dist/runtimeLayer-*.mjs` | `getTelemetryIdentity` 返回空 ID；`getServerOwners` 返回 `[]`；`T3CODE_TELEMETRY_ENABLED` 默认 `false`；`AnalyticsService` 的 `make$NN` 改为空操作；旧版 `readProviderLogins` 返回 `{}` |
| 服务端 Relay | `no-telemetry-relay` | `apps/server/dist/config-*.mjs` | `resolveTelemetryStatus` 固定返回关闭且锁定，Relay 追踪随之关闭 |
| 前端 Client | `no-telemetry-client` | `apps/server/dist/client/assets/ownerWindow-*.js` | 找到同时含 `X-Axiom-Dataset` / `tracesToken` 的导出函数，替换为提前返回的空操作 |
| 前端设置 UI | `no-telemetry-ui` | `apps/server/dist/client/assets/SettingsPanels-*.js` | 把隐私说明替换为“遥测、跨工具账号读取与链路追踪已由 t3code-enhancer 彻底禁用”，中英自适应 |
| 桌面主进程 | `no-telemetry-desktop` | `apps/desktop/dist-electron/main.cjs` | 启动写入 `T3CODE_TELEMETRY_ENABLED=false` / `T3CODE_OTEL_SDK_DISABLED=true`；`session.defaultSession.webRequest.onBeforeRequest` 取消 4 组遥测域名 |

拦截域名：`*.posthog.com` / `posthog.com`、`ingest.t3.codes`、`*.axiom.co` / `axiom.co`、`*.clerk-telemetry.com` / `clerk-telemetry.com`。

## 3. 关键实现细节

- **按语句边界替换**：`getTelemetryIdentity`、`getServerOwners`、`AnalyticsService` 的声明必须用 `findStatementEndWithTokens()` / `findMatchingChar()` 精确定界，禁止跨行贪婪匹配到后续 `effect(AnalyticsService, ...)`。新版可能在中间插入兄弟声明。
- **生成器包装保留**：原实现是 `const getTelemetryIdentity = gen(function* () {...})`；补丁保留外层生成器函数名，只替换内部返回值，避免破坏 Effect 运行时的惰性语义。
- **默认值改写**：`enabled: Boolean$N("T3CODE_TELEMETRY_ENABLED").pipe(...)` 必须在 pipe 内替换为 `withDefault(false)`，并保留嵌套括号平衡。
- **桌面注入位置**：跳过 shebang、注释、`"use strict"` 后插入；`globalThis` 上使用 `Symbol.for("t3code.enhancer.no_telemetry_desktop")` 做幂等保护。
- **设置页文案**：用 `document.documentElement.lang` / `navigator.language` 判断中文，保持与宿主 `useFormatMessage` 的 ICU 模板兼容。

## 4. 边界

- 桌面网络拦截只挂在 `session.defaultSession`；T3 Code 若使用自定义 session 分区（如某些内嵌浏览器/预览），不在拦截范围，但前四层代码级关闭仍生效。
- `privacy` 不删除已有历史遥测数据，只阻止后续生成与上报。
- 不读取、不修改 `~/.claude.json`、`~/.codex/auth.json` 等凭据文件；补丁只是让 T3 不再读取它们。
- 环境变量在桌面进程启动时写入；若用户从其它入口绕过主进程直接启动 server，前四层仍生效。

## 5. 升级锚点

- 核心锚点：`getTelemetryIdentity`、`getServerOwners`、`T3CODE_TELEMETRY_ENABLED`、`effect(AnalyticsService, ...)`、`withDefault`、`void_$N`。
- Relay 锚点：`config-*.mjs` 中的 `isRelayTracingEnabled` 与 `resolveTelemetryStatus` 唯一声明。
- Client 锚点：同时含 `X-Axiom-Dataset` 与 `tracesToken` 的唯一函数，0.1.18 起位于 `ownerWindow-*.js`。
- 0.1.18：官方加入遥测分档开关。空实现补齐新接口的全部成员，档位锁定为关闭，设置页里的官方开关因此不可改。
- UI 锚点：`How we handle your data, including the anonymous usage data T3 Code collects.` 模板。
- 桌面锚点：`DESKTOP_MAIN` 语义指纹（`main.cjs` + Electron 主进程特征）。
- 每个补丁都有 `originalHash` / `knownHashes` / `targetSpec`；新版失配时 fail-closed，不允许“跳过遥测补丁继续构建”。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 12 `verifyNoTelemetryAndAdapters` | 五层补丁标记、服务端/前端替换结果、macOS 适配 |
| Suite 15.5 `verifyNoTelemetryDesktop` | 桌面环境变量、4 组域名拦截、幂等保护、`"use strict"` 位置 |
| Suite 2 / 3.x | 补丁注册、哈希、targetSpec、Marker 连续性 |

## 7. 风险清单

- 若新版把 `AnalyticsService` 改成非 Effect 写法，语句边界锚点会失配；必须先更新 targetSpec 和 apply，再刷新哈希。
- 若新版把遥测 exporter 拆成多个函数，`findUniqueFunction` 的“同时含两个特征”可能失配；不要放宽到单特征，避免误替换。
- 域名拦截不能扩大到用户正常业务域名；新增域名必须在本页与测试中同步。

## 安装影响与审计

<p align="center">
  <img src="../../assets/showcase/privacy.gif" alt="隐私与去遥测展示" width="96%" />
</p>

### 三条基本承诺

- **完全本地运行，零外部依赖** — 只使用 Node.js 内置模块，无需第三方 npm 包。日常补丁构建在本机运行，Linux 安装入口可校验官方 AppImage 的 SHA-256。
- **不碰核心数据与 AI 能力** — 不改写你的对话历史、项目源码、模型 API 通信协议或 Agent 执行引擎。
- **随时一键回到原版** — 首次改动前自动保存同版本原版备份，运行 `uninstall` 即可逐字节还原。

### 修改范围与按需选择

不同模块的作用范围清晰隔离，你可以按自己的偏好自由搭配：

| 选择的组合 | 实际改动范围 | 适用偏好 |
| --- | --- | --- |
| **只装主题**（`--preset theme-only`） | 仅写入官方主题文件与外观设置 | 完全不动客户端程序包，无需重启 T3 Code |
| **纯主题 + 纯前端体验**（`--packs theme,composer,chat`） | 仅本地静态页面资源与主题 | 只改界面展示与交互，不碰服务端和桌面主进程 |
| **开启隐私去遥测**（`privacy`） | 额外修改本地遥测开关与桌面端域名拦截 | 关闭上报、停止读取本机其他工具账号文件 |
| **开启系统托盘 / macOS 独立版** | 额外修改桌面主进程窗口与配置入口 | 支持托盘最小化唤醒与独立副本运行 |

- T3 Code 0.1.13 起上游移除了扫描 `~/.claude.json` 与 `~/.codex/auth.json` 的逻辑。旧结构仍有兼容保护。当前基线还会阻止上报已绑定的 T3 Connect 账号哈希。
- Windows 默认使用双档。手动用 `--asar` 指定单档时，终端会列出跳过的跨档补丁。
- 构建门禁、外置源码与同版本备份详见[架构](../ARCHITECTURE.md)。

## 验收记录

证据口径见[验收记录索引](../MAINTAINER_WORKFLOW.md#验收记录索引)。

| 编号 | 入口 | 验收行为 | 覆盖 |
| --- | --- | --- | --- |
| E04 | 隐私设置界面 | 显示禁用状态和说明；主题切换和语言保留 | 自动 |
| E05 | 后端、Relay、前端隐私 | 禁匿名追踪、账号文件探测与遥测导出；支持命中基线及语义适配 | 自动构建、语义与网络模拟 |
| E06 | 桌面遥测兜底 | 指定遥测域被拦截，普通流量继续 | 自动网络模拟；实机流量待验 |
| E16 | 隐私 → 服务端身份 | 匿名 ID、外部账号探测和分析事件分别关闭；核对服务仍可启用 | 自动；真实 Provider 登录和请求待验 |
| E17 | 隐私 → 追踪收集 | Relay 开关不启动追踪，前端 OTLP 导出停止；桌面默认会话网络兜底 | 自动，各层分别检查 |
