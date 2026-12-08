# 模块：隐私与去遥测（privacy）

> [模块索引](README.md) · [隐私与安全说明](../PRIVACY_AND_SECURITY.md) · [功能详解 §3](../FEATURES.md#3-隐私与去遥测概览)

## 1. 定位

`privacy` 通过 5 个原子补丁，从服务端核心到 Electron 桌面壳层关闭 T3 Code 的遥测、身份读取与链路追踪。它是**代码级关闭 + 网络层兜底**，不是简单的环境变量开关。

- 源文件：`lib/patches/no-telemetry.cjs`
- 归属 Pack：`privacy`
- 外置运行时：无

## 2. 五层防护

| 层 | 补丁 ID | 目标文件 | 处理 |
| --- | --- | --- | --- |
| 服务端核心 | `no-telemetry` | `apps/server/dist/runtimeLayer-*.mjs` | `getTelemetryIdentity` 返回空 ID；`getServerOwners` 返回 `[]`；`T3CODE_TELEMETRY_ENABLED` 默认 `false`；`AnalyticsService` 的 `make$NN` 改为空操作；旧版 `readProviderLogins` 返回 `{}` |
| 服务端 Relay | `no-telemetry-relay` | `apps/server/dist/WorkflowStore-*.mjs` | `isRelayTracingEnabled` 固定返回 `false` |
| 前端 Client | `no-telemetry-client` | `apps/server/dist/client/assets/utils-*.js` | 找到同时含 `X-Axiom-Dataset` / `tracesToken` 的导出函数，替换为提前返回的空操作 |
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
- Relay 锚点：`isRelayTracingEnabled` 唯一声明。
- Client 锚点：同时含 `X-Axiom-Dataset` 与 `tracesToken` 的唯一函数。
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
- 域名拦截不能扩大到用户正常业务域名；新增域名必须在 PRIVACY_AND_SECURITY.md 与测试中同步。
