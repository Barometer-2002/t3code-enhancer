# 模块：输入框、模型面板与实时统计（usage-rings）

> [模块索引](README.md) · [功能详解 §4](../FEATURES.md#4-输入框模型面板与实时统计) · [设计规范](../DESIGN_SPEC.md)

## 1. 定位

`usage-rings` 是体量最大的模块：把 T3 Code 的原生输入框底栏升级为 ChatGPT / Codex 风格的 `+` 菜单、常驻权限、合一模型/思考深度面板、`5h/7d` 双环额度、上下文占比与实时 `tok/s` 统计。

- 补丁：`lib/patches/usage-rings.cjs`（Marker `T3_USAGE_RINGS_V42`）
- 运行时：`lib/runtime/usage-rings-ui.mjs`（约 5,000 行，零 `import`）
- 目标 chunk：`apps/server/dist/client/assets/ThreadRouteView-*.js`
- 归属 Pack：`composer`

## 2. 用户可见行为

### 2.1 `+` 附件菜单

- 原回形针按钮升级为圆形 `+`（32×32，17px 图标，1.65px 线宽）。
- 菜单收纳 7 类上下文：本地文件/图片、目录、当前预览页、工作区文件（`@`）、PR、联机环境、技能/历史对话。
- 键盘：`↑`/`↓` 移动，`Shift+Enter` 附加后焦点留在搜索框，`Enter` 选中并关闭，`Esc` 先清空查询，再退出。
- 图标统一 15px；权限、模型、思考深度、用量、上下文浮层共用 `.t3e-card`：288px 宽、14px 圆角、8px 页边距、行内再缩进 8px（文字左缘 16px）、8px 行与内嵌框圆角；标题 13px/600，正文 13px，辅助 12px，大数字 15px。`+` 菜单保留宽版，沿用同样的圆角、间距与字号。

### 2.2 常驻权限按钮

- 权限模式常驻输入框左下角，无需打开模型面板即可切换。
- 文案由宿主权限对象提供，补丁只负责布局与样式，不复制权限逻辑。

### 2.3 合一模型 / 思考深度面板

- 模型按钮与思考深度按钮合并为一个控件组：`[ 图标 模型名 ]` + `[ ▂▄▆ High ]`。
- 选择模型面板：2×2 Harness 网格（超过 4 个可展开）、模型搜索、按 Claude / Codex 切换额度视图、访问权限切换、思考深度直达。
- 思考深度面板：可点击/拖拽/键盘吸附的分段滑块；最高档点亮蓝紫星空流光并联动加速开关；右侧一键恢复默认。
- **速度档位**：模型与推理弹窗显示当前模型支持的 Standard / Fast / Ultrafast；Fast 实心单闪电，Ultrafast 紫色双闪电；只支持两档的模型继续显示两档。解析逻辑：`t3ClassifySpeedTier()` / `t3ResolveSpeedOptions()`。
- **Ultracode 开关**：0.1.14 的 `findSpeedTrait` 把 `ultracode` 从 `columnToggles` 拆到独立的 `ultracodeToggle`；推理面板会额外渲染 Ultracode 开关，点击直接调用宿主的 `changeBoolean`，不再静默吞掉该能力。Ultracode 不是速度档位：它是分隔线下的独立开关行，不用闪电图标。不支持速度档位的模型不绘制左上角闪电。

### 2.4 额度双环

- 底栏左下角与右侧详情面板统一为同心双环：外环 7d、内环 5h（窗口顺序由 `t3PairUsageWindows()` 统一）。
- 按当前选中模型匹配额度池；多模型共享池自动归并。函数：`t3SelectPrimaryQuotaForModel()`。
- 0.1.14 的 `resolveAccountLimits` 需要第 5 个参数 `model`；同时新增 `{kind:"pool"}` 额度池与 HTTP `quotaAccounts` 窗口。`t3ResolveLimits()` 会带上当前模型，并在账号维度找不到时回退到 pool 窗口，避免共享池额度显示为 `—`。
- 低额度自动转警告橙/红；悬停展开「用量」卡：当前模型行带“当前”徽标，5h/7d 各自显示重置倒计时。
- 右侧详情面板用 `T3DetailsUsageRings` / `T3DetailsContextRing` 替换宿主原生条形图区域。

### 2.5 机器负载三环（0.1.14）

- 0.1.14 会话详情新增 CPU / 内存 / 磁盘条形图；本工具用与「用量限制」「上下文」一致的环形图卡片替换它们。
- 三个环分别显示 CPU 使用率、内存占用（已用/总量）、磁盘占用（剩余空间）；CPU/内存/磁盘压力达到 elevated / severe 时环色转警告橙/错误红。
- 连接断开时隐藏整张卡片，避免展示过期的本机负载；重连后恢复。
- 数据来源：宿主的 `liveHostResources`、`hostPressureAtom`、`connectionPresentationsAtom`、`worstHostPressure`、`formatHostBytes`，全部通过 bridge 注入，运行时不做额外轮询。

### 2.6 上下文与实时速度

- 底栏右侧显示 `上下文占比 · tok/s`（例如 `3.5% · 61.7 tok/s`），替换原来的具体 token 占用数。
- 悬停统计卡：上下文进度、自动压缩刻度、会话费用、缓存命中率、回合/步骤、本轮耗时、输入/输出 token。
- 速度口径：**模型实际解码速度 = 活跃输出总 Token ÷ 合并后的活跃输出总时长**，剔除 TTFT 与工具等待；工具停顿期保持当前均值，不归零闪烁。
- 速度档位与 `tok/s` 共用底栏胶囊，不额外占行。

## 3. 实现结构

### 3.1 补丁注入点

`usage-rings.cjs` 在 `ThreadRouteView` 中找到并替换以下宿主结构：

1. **详情面板**：含 `thread-details-usage-heading` / `thread-details-context-heading` 的两个组件，替换为 `T3DetailsUsageRingsMemo` / `T3DetailsContextRingMemo`。
2. **输入框底栏**：含 `onModelPickerOpenChange` + `providerInstanceEntries` 的 resting strip，替换为 `T3UnifiedModelControlsMemo` + 原有控件（过滤掉原生 `mode` / `permissions`，避免重复）。
3. **权限标签**：把原生权限按钮的 label 包一层 `.t3e-permissions-label`，保留宿主点击逻辑。
4. **左下角**：注入 `T3ComposerPlusMenu`、`T3ComposerPermissionsBtnMemo`、`T3ComposerQuotaRingMemo`。
5. **右下角**：在 controls 容器最前面注入 `T3ComposerContextRingMemo`。
6. **Chat view 返回**：用 `T3RingsCtxProvider` 包裹整个聊天视图，透传 `threadRef`、额度、上下文、turnItems 等；内部再挂 `T3ComposerCtxProvider` 给输入框子树。
7. **附件插入**：桥接函数以 `(text, "end", options)` 调用宿主。连续附加传入 `focus: false`，避免编辑器在下一帧夺回焦点。

### 3.2 宿主绑定解析

为避免写死混淆名，补丁通过以下方式解析宿主符号：

- `findUniqueFunction` 按组件内特征串定位函数；`findEnclosingFunction` 定位输入框外层函数。
- `ctx.resolveImportedAlias` 解析 `useModelTraits`、`useI18n`、`useFormatMessage`、`threadAtoms`、`atomRegistry`。
- `ctx.ensureChunkImport` 按语义声明特征解析 `useLocale`、`Tooltip`、`composerDraftStore`、`usePreviewState`、`makeThreadContext`、`ProviderIcon` 等跨 chunk 依赖。
- 固定导出别名（如 `utils` 的 `d_` / `f_`）只作为无 ASAR 单测的兜底回退，不能作为真实构建的唯一路径。

### 3.3 实时速度隔离订阅

这是本模块最重要的架构约束：

- `ThreadRouteView` 主视图订阅的是 `quietThreadAtom(ref)`，该 atom 会剥离流式项的 `text` / `updatedAt`，并在流式期间抑制重渲染。**禁止把主视图改成订阅 `threadAtom`**。
- `T3RingsCtxProvider` 内部单独用 `atomRegistry.subscribe(threadAtoms.threadAtom(threadRef), cb, { immediate: true })` 订阅未剥离投影。
- 采样器用 `useState(() => ({ ... }))` 持有（`tests/verify.cjs` 的 React mock 中 `useRef` 不跨渲染持久）。
- 统计间隔 `T3_SPEED_STAT_INTERVAL_MS = 1000ms`；暂停判定 `T3_SPEED_PAUSE_GAP_MS = 2500ms`；空闲阈值 `T3_SPEED_IDLE_THRESHOLD_MS = 1800ms`；首帧 `250ms`。
- 只更新隔离的 `T3LiveSpeedCtx`，利用透传 `children` 引用避免宿主对话树重渲染。
- 切换 `threadRef` 时用 `threadKey` 标记，清理函数退订旧 atom 并清零采样器。

### 3.4 时间字段

T3 客户端经 `Schema.DateTimeUtc` 解码后的时间字段是 `Effect.DateTime.Utc` 对象（含 `.epochMilliseconds`），`Date.parse(obj)` 必返 `NaN`。所有时间解析统一走 `t3ParseTimestamp(v)`：`.epochMilliseconds` → `.epochMillis` → `.getTime()` → `.toJSON()` → `Date.parse(str)`。

### 3.5 i18n

- `useI18n`：解码带 `$_source` 的编码消息，用于 `formatDuration` / `formatTimestamp` / `paceLabels` 回调。
- `useFormatMessage`：格式化纯 ICU 模板（如 `"Resets in {duration}"`）。
- 两者绑反会露出 `:eyJ...` base64 尾串或抛错；解析时必须用 `$_source` 与 `ICU && !$_source` 严格区分。

## 4. 数据与状态

| 状态 | 来源 | 说明 |
| --- | --- | --- |
| 额度窗口 | `providers[].usageLimitWindows` / `usageLimitSources` | `t3PairUsageWindows` 归并同模型 5h/7d |
| 当前模型 | `threadRef.modelSelection.model` / `activeModel` | 环图与面板联动 |
| 上下文 | `contextWindow` / `usedTokens` | 占比、进度、压缩刻度 |
| 费用/缓存 | 宿主 runtime 的 `getWindow*` / provider usage | 缺失字段显示 `—`，不猜测 |
| 流式输出 | `threadAtoms.threadAtom(ref)` 的 `turnItems` | 仅用于速度采样，不进入主视图 |
| 本地草稿 | `composerDraftStore` | `+` 菜单附加文件/上下文时读写 |

## 5. 升级锚点

- 目标 chunk：`THREAD_ROUTE` 语义指纹（`ThreadRouteView` + `data-chat-composer-form` + 模型选择结构）。
- 关键锚点：`thread-details-usage-heading`、`thread-details-context-heading`、`onModelPickerOpenChange`、`providerInstanceEntries`、`data-chat-composer-form`、`usage:{providerInstanceId:...}`。
- 跨 chunk 依赖：`utils`、`entities`、`queries`、`runtime`、`useSettings`、`useNowMinute`、`UsageLimits`、`timestampFormat`、`popover`、`rightPanelStore`、`pullRequests` 等。
- 失效时优先修语义谓词与 `targetSpec.includes`，不要改回硬编码导出别名。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 11 `verifyUsageRingsUX` | `+` 菜单、权限/模型弹窗、思考深度刻度、双环、上下文/统计卡、速度档位 |
| Suite 2 ~ 4 | 构建产物中的 runtime 资产、桥接绑定、宿主替换 |
| Suite 17 | 跨版本变异下 `usage-rings` 的 auto-adapt 与 ESM 链接 |
| `tests/e2e-real.cjs` | 真实浏览器中的输入框底栏、模型面板、窄窗布局 |

## 7. 边界与风险

- 统计只面向“模型解码速度”，不把工具等待算进去；不要为了数字好看改口径。
- `+` 菜单的上下文类型依赖宿主能力（如 `canAttachEnvSelector`），缺失时对应项应禁用/隐藏，而不是报错。
- 额度字段缺失是正常现象（部分 provider 不上报细分），显示 `—`，禁止用上下文大小冒充累计消耗。
- 补丁与 `new-chat-layout`、`workspace-floating-panels` 共同作用于 `ThreadRouteView`；修改注入顺序或 memo 槽位时必须三模块联测。
