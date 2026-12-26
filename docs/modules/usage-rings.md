# 模块：输入框、模型面板与实时统计（usage-rings）

> [模块索引](../../README.md#模块文档) · [架构](../ARCHITECTURE.md)

## 1. 定位

`usage-rings` 是体量最大的模块：把 T3 Code 的原生输入框底栏升级为 ChatGPT / Codex 风格的 `+` 菜单、常驻权限、合一模型/思考深度面板、`5h/7d` 双环额度、上下文占比与实时 `tok/s` 统计。

Usage 页 Limits 标签的账号总览由独立的 [usage-by-account](usage-by-account.md) 补丁提供。

- 补丁：`lib/patches/usage-rings.cjs`（Marker `T3_USAGE_RINGS_V53`，保留 V1–V52 识别）
- 运行时：`lib/runtime/usage-rings-ui.mjs`（零 `import`）
- 目标 chunk：`apps/server/dist/client/assets/ChatView-*.js`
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
- **多账号标记（复用官方图标规则）**：模型按钮和 Harness 网格的供应商图标直接用宿主 `ProviderIcon` 的 `showBadge` / `badgeText`，是否显示、显示什么都由宿主的两个函数决定，运行时只转发：`shouldShowInstanceBadge(entry, entries)`（同一 driver 有两个及以上账号，ACP 还要同 agent；或实例配了强调色）和 `getInstanceBadgeText(entry, entries)`（官方首字母算法：`baro` → `BA`、`Work Codex` → `WC`，重名时自动消歧）。图标 props 与官方选择器一致（`size: "compact"`、`className: "h-4"`、`indicatorBackground`）。补丁用 `optionalModernAlias` 解析这两个函数；解析不到就不注入，运行时不显示角标。
- 选择模型面板：2×2 Harness 网格（超过 4 个可展开）、模型搜索、按 Claude / Codex 切换额度视图、访问权限切换、思考深度直达。
- **思考深度**使用 24px 轨道、28px 白球和 4px 刻度。拖动时白球跟随指针，松手、点击、方向键和滚轮调档时使用同一组弹簧（刚度 300，阻尼 27）。位置按档位插值，首尾中心距轨道边缘 13px。速度档开启时，已填刻度向左退场，14 粒流光从右向左经过。
- **最高档**显示用量提示。白球抵达时触发 16 粒爆散，蓝紫色渐变用 120px 柔边在 2 秒内从右向左展开。WebGL 只控制渐变亮度，缺少 WebGL 时仍有 CSS 渐变。轨道星群由 Canvas 绘制，接管时隐藏静态刻度。
- **持续模式**：当模型的 `reasoningEffort` 同时提供 `persistent` 和普通档时，滑轨保留普通档，右侧单独显示 `∞`。两者通过同一个 `changeSelect` 写回。点击 `∞` 进入持续模式，再次点击回到原档。若打开面板时已选 Persistent 且没有同账号、同模型的返回记录，退出时回到最高普通档。恢复默认仍按完整选项列表计算。
- **拖动**：从白球拖过最高档后，白球的额外位移按 `26n(1 − 0.44n)` 计算，`n` 是超出距离与 80px 之比，上限为 1。指针到达 `∞` 圆心（相距 35px）时，白球只移动约 9.19px。到 80px 开始描绘 `∞`，退到 73px 及以内取消计时。蓄满 1 秒时白球与按钮融合，松手才提交。提前松手回到最高档，取消指针、切走窗口或按 Esc 不会提交。已锁定时从按钮向左拉 15px 脱锁。
- **速度档位**：模型与推理弹窗显示当前模型支持的 Standard / Fast / Ultrafast；Fast 实心单闪电，Ultrafast 紫色双闪电；只支持两档的模型继续显示两档。解析逻辑：`t3ClassifySpeedTier()` / `t3ResolveSpeedOptions()`。
- **Ultracode 开关**由 `findSpeedTrait` 提供。模型支持时始终显示独立开关行，只调用宿主的 `changeBoolean`。开关不占用 `∞`、不改思考深度，也不随速度或思考深度重置。

### 2.4 额度双环

- 底栏左下角与右侧详情面板统一为同心双环：外环 7d、内环 5h（窗口顺序由 `t3PairUsageWindows()` 统一）。
- 按当前选中模型匹配额度池；多模型共享池自动归并。函数：`t3SelectPrimaryQuotaForModel()`。
- 0.1.14 的 `resolveAccountLimits` 需要第 5 个参数 `model`；同时新增 `{kind:"pool"}` 额度池与 HTTP `quotaAccounts` 窗口。`t3ResolveLimits()` 会带上当前模型，并在账号维度找不到时回退到 pool 窗口，避免共享池额度显示为 `—`。
- 悬停展开「用量」卡：沿用 `.t3e-card` 紧凑宽度，每个额度池一行，左侧同心双环（36px，外环 7d、内环 5h），右侧 `13px` 标题与“当前”徽标，下方两行左右两端对齐图例（左侧「色点 · 窗口名 · 12px 粗体剩余%」，右侧 `11.5px` 重置倒计时）。只有一个窗口的池画 32px 单环。外环橙、内环绿，剩余 ≤20% 转警告橙、≤10% 转红。函数 `t3QuotaRow()`。
- 模型面板的账号卡两行显示：账号名，加“当前账号”或其他账号的最低剩余额度（低于 15% 标红）。
- 卡片与面板动效只用 `transform` / `opacity`（约 140–220ms 弹性曲线）：卡片自底弹出、模型↔思考深度视图切换过渡、按钮与行条目按压微缩放、对勾弹入、双环旋入与最高档星环爆散；`prefers-reduced-motion` 下全部关闭。
- 右侧详情面板用 `T3DetailsUsageRings` / `T3DetailsContextRing` 替换宿主原生条形图区域；配额行与上下文行均采用无底纹紧凑行（配额为 32px 左双环 + 13px 标题与单行 12px 色点百分比；上下文为 32px 左单环 + 标题/用量 + 右侧 13px 百分比），机器负载保持淡底环形卡。上下文剩余低于 15% 标红、占用 75% 起标橙。
- **0.1.17 详情面板 props 变化**：宿主的用量详情组件不再收到 `providers`，改为用 `environmentId` / `cwd` 自己取（`filter(useAtomValue(ns.providersValueAtom(env)) ?? [], cwd)`）。补丁从该组件源码里抽出 `detailsProvidersAtom` / `detailsUseAtomValue` / `detailsFilterProviders` / `detailsEmptyProviders` 四个绑定，运行时在没有 `props.providers` 时用它们补齐，并把线程 `model` 作为 `resolveAccountLimits` 的第 5 个参数。`t3ResolveLimits()` 对非数组 `providers` 返回 `null`，并吞掉宿主解析器抛出的异常，避免装饰性额度面板拖垮整个线程视图。回归现象：详情面板一打开就报 `Cannot read properties of undefined (reading 'find')`（栈顶是 `t3ResolveLimits`）。

### 2.5 机器负载三环（0.1.14）

- 0.1.14 会话详情新增 CPU / 内存 / 磁盘条形图；本工具用与「用量限制」「上下文」一致的环形图卡片替换它们。
- 三个环分别显示 CPU 使用率、内存占用（已用/总量）、磁盘占用（剩余空间）；CPU/内存/磁盘压力达到 elevated / severe 时环色转警告橙/错误红。
- 连接断开时隐藏整张卡片，避免展示过期的本机负载；重连后恢复。
- 数据来源：宿主的 `liveHostResources`、`hostPressureAtom`、`connectionPresentationsAtom`、`worstHostPressure`、`formatHostBytes`，全部通过 bridge 注入，运行时不做额外轮询。

### 2.6 上下文与实时速度

- 底栏右侧显示 `上下文占比 · tok/s`（例如 `3.5% · ≈28 tok/s`），替换原来的具体 token 占用数。
- 悬停统计卡：上下文进度、自动压缩刻度、会话费用、缓存命中率、回合/步骤、本轮耗时、输入/输出 token。
- 速度口径：**供应商上报的输出 token（含思考与工具调用参数）÷ 未被工具或用户等待占用的模型时间**。客户端拿不到每次调用的首字时间，首字延迟计入分母，所以一律标 `≈`，数值低于纯解码速度。没有上报 token（ACP、部分 Antigravity 轮次）、含子代理、用量不完整时不显示，不用正文长度估算。
- 速度档位与 `tok/s` 共用底栏胶囊，不额外占行。

## 3. 实现结构

### 3.1 补丁注入点

`usage-rings.cjs` 在 `ChatView` 中找到并替换以下宿主结构：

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

- `ChatView` 主视图订阅的是 `quietThreadAtom(ref)`，该 atom 会剥离流式项的 `text` / `updatedAt`，并在流式期间抑制重渲染。**禁止把主视图改成订阅 `threadAtom`**。
- `T3RingsCtxProvider` 内部单独用 `atomRegistry.subscribe(threadAtoms.threadAtom(threadRef), cb, { immediate: true })` 订阅未剥离投影。
- 采样器用 `useState(() => ({ ... }))` 持有（`tests/verify.cjs` 的 React mock 中 `useRef` 不跨渲染持久）。
- 运行中：`t3UpdateSpeedTracker()` 按 `providerTurn.tokenUsage`（最近一次模型调用）逐次累加，重复上报只计一次；中途订阅且之前已有工具完成时，第一条只作起点。Antigravity / ACP 没有逐次用量，运行中不给实时值。界面最多每 `T3_SPEED_STAT_INTERVAL_MS = 1000ms` 更新一次。
- 只更新隔离的 `T3LiveSpeedCtx`，利用透传 `children` 引用避免宿主对话树重渲染。
- 切换 `threadRef` 时用 `threadKey` 标记，清理函数退订旧 atom 并清零采样器。
- 轮次完成后只看最近一个结束的轮次：`t3TurnOutputRate()` = `turnTokenUsage.outputTokens`（减 `otherUsage`）÷ `t3ModelActiveMs()`。后者从轮次墙钟里扣除工具、审批、提问与压缩区间（并行只扣一次）；模型在某工具还没结束时已产出新条目，该工具从那一刻起不再扣除。
- 改口径前的教训：旧算法分子是整轮 token，分母只有正文和思考条目时长；Claude 正文条目常只记 30ms、Codex 思考条目只是摘要，真实轮次上能算出上千乃至几十万 tok/s。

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
| 输出速度 | `providerTurns[].tokenUsage` / `turnTokenUsage` + `turnItems` 时间戳 | 仅用于速度统计，不进入主视图 |
| 本地草稿 | `composerDraftStore` | `+` 菜单附加文件/上下文时读写 |

## 5. 升级锚点

- 目标 chunk：`THREAD_ROUTE` 语义指纹（`ChatView-*.js`：`data-chat-composer-form` + 模型选择结构）。
- 滑块由 `T3EffortSlider` 生成 DOM，`t3MountEffortSlider` 接管指针、键盘和帧循环。宿主参数变更由 `update` 同步，卸载时 `destroy` 解除监听并释放图形资源。升级时按 [主题偏差登记 D-12](theme.md#43-当前偏差登记必须显式记录) 复核手势和动画参数。
- 关键锚点：`thread-details-usage-heading`、`thread-details-context-heading`、`onModelPickerOpenChange`、`providerInstanceEntries`、`data-chat-composer-form`、`usage:{providerInstanceId:...}`。
- 跨 chunk 依赖：`utils`、`entities`、`queries`、`runtime`、`useSettings`、`useNowMinute`、`UsageLimits`、`timestampFormat`、`popover`、`rightPanelStore`、`pullRequests` 等。
- 失效时优先修语义谓词与 `targetSpec.includes`，不要改回硬编码导出别名。
- 0.1.17：`usage` 对象不再带 `providers`（改从模型选择对象取）；`worstHostPressure` 消失（可选，运行时回落 `pressure.cpu`）；附件按钮的 `canAttach` 变成 `X&&!editorState.freezesEditor` 复合条件（加括号后再传）；Pace 标签表可能是逗号链里的 `,X={ahead:`，而不是独立的 `var` 声明。
- 0.1.18：Tooltip 根组件的回调被外提，统一用 `host-queries.cjs` 的 `isTooltipRoot` 识别；额度不可用文案函数改收文案表，由补丁包装后传给运行时。
- 0.1.18 的模型选择器传入实例列表项，认证信息位于 `entry.snapshot.auth`。用 `isPickerEntryPredicate` 定位官方选择器检查 `enabled` 和 `isAvailable` 的入口，再核对它调用的快照转换函数和支持 `modelsRetained` 的判断函数。仅按 `modelsRetained` 和 `authenticated` 定位会误绑底层快照函数，其他账号处于 `warning` 时会读到未定义的 `entry.auth.status`。当前账号始终保留，其他账号逐项判断。

## 6. 测试映射

| 测试 | 覆盖 |
| --- | --- |
| Suite 11 `verifyUsageRingsUX` | `+` 菜单、权限/模型弹窗、真实宿主对警告和异常账号的筛选、思考深度刻度、双环、上下文/统计卡、速度档位 |
| Suite 4 | 构建产物中的 runtime 资产、桥接绑定、宿主替换 |
| Suite 17 | 跨版本变异下 `usage-rings` 的 auto-adapt 与 ESM 链接 |
| `tests/e2e-real.cjs` | 真实浏览器中的输入框底栏、模型面板、窄窗布局 |

## 7. 边界与风险

- 速度是带首字延迟的估算值；不要拿正文长度补缺失数据，也不要去掉 `≈`。
- `+` 菜单的上下文类型依赖宿主能力（如 `canAttachEnvSelector`），缺失时对应项应禁用/隐藏，而不是报错。
- 额度字段缺失是正常现象（部分 provider 不上报细分），显示 `—`，禁止用上下文大小冒充累计消耗。
- 补丁与 `new-chat-layout`、`workspace-floating-panels` 共同作用于 `ChatView`；修改注入顺序或 memo 槽位时必须三模块联测。

## 验收记录

证据口径见[验收记录索引](../MAINTAINER_WORKFLOW.md#验收记录索引)。

| 编号 | 入口 | 验收行为 | 覆盖 |
| --- | --- | --- | --- |
| B01 | 输入框 `+` | 展开菜单、Esc 关闭；浅色和深玻璃主题均可点 | E2E；0.1.16 实机（浅色）展开过菜单 |
| B02 | `+` → 工作区文件 | 搜索文件并附加，附件出现在输入框 | E2E |
| B03 | `+` → 键盘操作 | 上下选中、Enter 附加、Shift+Enter 附加后保留菜单；Esc 先清空查询，再关闭菜单 | E2E 覆盖 Shift+Enter 与 Esc；其余有历史隔离验证 |
| B04 | `+` → 本地文件、图片、目录 | 调用系统选择器并附加；检查目录内文件和图片预览 | 待验原生选择器 |
| B05 | `+` → 预览、PR、环境 | 在有对应面板或连接时搜索并附加；检查无数据时的空状态 | 自动检查类别；带实际对象待验 |
| B06 | `+` → 技能、插件、历史对话 | 搜索、附加、移除；确认所选对象类型和标题正确 | 历史隔离环境见入口；完整附加待验 |
| B07 | 输入框左下权限按钮 | 打开与关闭弹窗；选择权限后，按钮和实际会话权限联动 | 打开/关闭 E2E；0.1.16 实机（浅色）看过 4 档权限弹层；不同 Provider 的权限生效待验 |
| B08 | 模型菜单 | Harness 网格、超过四项展开、按名称搜索、选中模型回填底栏 | 0.1.18 隔离 E2E 已在两个模拟 Codex 账号间选取同名模型并切回，核对底栏角标。警告、缺失认证和不可用账号由真实宿主函数回归测试覆盖。网格溢出和多个真实 Provider 待验 |
| B09 | 思考深度控制 | 点击、拖动、方向键和恢复默认；只切换支持的档位 | 0.1.17 隔离 E2E 验证拖到最高档、Home 和右方向键。重置按钮待桌面验证 |
| B10 | 速度档位 | 模型按能力显示两档或三档；Fast / Ultrafast 图标与底栏联动 | 三档布局 E2E；两档与档位状态自动 |
| B11 | Persistent 与 Ultracode | 持续档吸合、拖回、恢复原档，Ultracode 独立切换 | 0.1.17 隔离 E2E 经模拟 Codex 的 `model/list` 进入原生档位选择器，验证 Ultra ↔ Persistent 拖动与点击返回 Medium。独立布尔开关经单测验证，真实账号待验 |
| B12 | 窄窗模型名 | 空间不足时先收起底栏速度，保留统计详情；长模型名用省略号 | 历史隔离窗口复核；更窄宽度待验 |
| B13 | 额度双环 | 内 5h、外 7d；随当前模型换池，试共享池、账号配额和倒计时 | 自动；0.1.16 实机（浅色）两个供应商的 5h/7d 与倒计时显示正常 |
| B14 | 额度详情 | 当前模型标记、低额度颜色、查看完整用量、详情面板对应额度环 | 自动；0.1.16 实机（浅色）打开过完整用量面板；低额度颜色待验 |
| B15 | 底栏上下文和速度 | 显示上下文占比和流式 `tok/s`；工具停顿、切换线程、结束时正确更新 | 自动；历史隔离窗口有流式及统计读数 |
| B16 | 悬停「上下文与统计」 | 占比、窗口上限、自动压缩、轮次/步骤、耗时、输入/输出、缓存、费用 | 0.1.16 实机（浅色）看过占用率、tok/s、步骤、累计与缓存；费用与压缩刻度待验 |
| B17 | 会话详情 → 机器负载 | CPU、内存、磁盘三环，压力警告色，断连隐藏、重连恢复 | 自动检查注入与展示；真实负载、断连和重连待验 |
| B18 | `+` → 当前标签页 | 附加已打开的文件、浏览器预览或 PR 标签；检查与搜索结果类型一致 | 自动及历史隔离见入口；逐类型选中待验 |
| B19 | `+` → 空状态和附件移除 | 搜索无匹配时保留关闭路径；清空查询后恢复分类；移除一项保留其余附件 | 关闭菜单 E2E；空结果、移除及重复选择待验 |
| B20 | 模型选择 ↔ 思考深度 | 两个面板可直接切换，返回后显示当前模型和档位；长列表提供名称搜索 | 自动检查控件；往返及空搜索待验 |
| B21 | 模型菜单 → 额度来源 | 切换 Codex / Claude 额度视图时保持当前模型选择，检查对应额度池与实际使用模型 | 自动；真实 Provider 切换待验 |
| B22 | 会话详情 → 上下文 | 查看已用、缓存读取、推理输出、窗口上限与剩余；与底栏当前上下文一致 | 自动；真实会话逐项对账待验 |
| B23 | 统计卡 → 完成轮次 | 完成后切换到末轮或近期速度，显示最近与平均缓存命中；无来源字段时隐藏或显示占位 | 自动；真实费用、近期统计和空数据待验 |
| B24 | 会话详情 → 用量限制（0.1.17） | 打开右侧会话详情（含新建会话草稿线程），用量限制卡正常显示 5h/7d 环形图，不出现 “Something went wrong” | 自动（沙箱 + 真实浏览器 e2e 打开详情面板）；真实桌面待验 |
| B25 | 模型按钮与 Harness 网格 → 多账号标记 | 同一供应商有两个及以上账号时，图标与官方模型选择器一样带首字母角标（`baro` → `BA`）；单账号且无强调色的供应商不显示；浅色与深色均可读 | 自动（宿主函数绑定与真实浏览器渲染）；真实多账号界面待验 |
