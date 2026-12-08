# T3 Code 版本升级适配规范

> [架构蓝图](ARCHITECTURE.md) · [设计规范](DESIGN_SPEC.md) · [模块文档](modules/) · [维护者流水线](MAINTAINER_WORKFLOW.md) · [开发者约束](../AGENTS.md)
>
> 本文档是**规范性约束**：每次 T3 Code 新版本适配（含小版本哈希刷新与大版本结构重写）都必须按本文执行。违反其中任一硬性要求，构建必须 fail-closed，不允许“先装上再说”。

---

## 快速试配清单

AI 或维护者按顺序执行，细节见后面各节。

1. **探测**：`node scripts/adapt-probe.cjs`（缺省用本机安装的原版备份；`--asar <原版包>` 指定下载的归档）。只读，输出 JSON。
   - `verified`：跑测试即可。
   - `needs-review`：定位成功但哈希是新的，复核关键结构后刷新基线（步骤 2）。
   - `needs-fix`（退出码 2）：按 `failed` 列表修锚点（步骤 3），重新探测直到不再失败。
2. **分支**：在独立分支或 worktree 做，不覆盖运行中的 ASAR。
3. **测试**：`node scripts/preflight.cjs --full --e2e`。Windows PowerShell 下 `npm run preflight -- --full --e2e` 会丢参数，直接调 node，并确认输出里真的跑了隔离浏览器回归。
4. **实机生效**：改了补丁或运行时，需彻底退出 T3 Code 后跑 `repair.cmd`。只改主题可热更新（`prepareThemeTransaction().commit()`），不要用 `install --theme-only`，它会覆盖已保存的安装方案。
5. **人工看界面**：按下面的清单，由维护者确认。
6. **收尾**：更新文档和发版清单，本地提交。推送、建 PR、发版前须维护者确认。

### 人工必看清单

测试通过不代表界面正确。

- 时间线：工具行分组、展开与收起、思考内容字号
- 模型与思考深度：供应商排序、速度档（只在模型支持时出现）、Ultracode 开关
- 弹层：`+` 菜单、权限、额度、上下文、机器负载的宽度和字号是否一致
- 布局：顶部栏高度、`Alt+S` 左右互换后的圆角、启动台
- 改动面板：红绿增删数字对齐

## 1. 适用范围

适用于以下改动：

- T3 Code 官方发布新版本，需要刷新基线；
- 宿主 chunk 哈希/混淆名/React Compiler 槽位变化；
- 宿主组件结构、跨 chunk 导出、i18n Hook、时间字段等语义变化；
- 新增/删除/重命名原子补丁或外置运行时；
- 跨平台归档形态变化（Windows 双档 / Linux、macOS 单档）。

不适用于：纯主题配色调整（走 [DESIGN_SPEC.md](DESIGN_SPEC.md)）、纯文档修订。

## 2. 不可违反的红线

1. **版本单一真相**：工具版本只认 `package.json`，由 `lib/version.cjs` 校验；不得在代码/文档另立版本号。
2. **禁止覆写已发布版本**：已公开发布的 tag 与 ZIP 不原地覆写；修复必须递增版本号。
3. **禁止写死混淆名**：不得把 `Cs`、`ve`、`hW` 等短名作为唯一锚点；必须用 `targetSpec` / `findUniqueFunction` / `resolveImportedAlias` 等语义定位。
4. **禁止固定 memo 下标**：向宿主组件追加 memo 值时，必须 `ctx.allocateMemoSlots()`，不得硬写 `cache[N]`。
5. **禁止跳过门禁**：`apply()`、语法检查、AST 作用域检查、ESM 链接闭环任一失败，构建必须中止。
6. **禁止改核心协议**：不改会话/工作区数据结构、模型通信协议、Agent 执行引擎。
7. **禁止覆盖运行中的生产 ASAR**：测试用临时副本；本机生效需用户彻底退出 T3 Code 后执行 `repair`。
8. **外置运行时零 `import`**：`lib/runtime/*.mjs` 不得出现顶层 `import`；宿主依赖一律工厂注入。

## 3. 适配前准备

1. **确认基线**：
   - `lib/version.cjs` 的 `T3_BASELINE_VERSION`；
   - `package.json` 版本；
   - 本机安装的 T3 Code 版本（`node cli.cjs status`）。
2. **保留纯净原版**：安装器会自动保存 `.before-t3code-enhancer` 备份；适配时只读备份或新下载的官方包，不要动用户正在运行的归档。
3. **记录差异**：先跑 `node cli.cjs status` 与 `node cli.cjs build /tmp/check.asar`，记录哪些补丁 `verified`、哪些 `auto-adapted`、哪些定位失败。
4. **读上游变更**：T3 Code Release Notes 中与主题、遥测、额度、布局、文件面板、i18n、时间字段相关的改动优先排查。

## 4. 标准适配流程

### 步骤 1：探测（只读）

```bash
node cli.cjs status                  # 兼容层级、模块状态、Marker
node cli.cjs build /tmp/check.asar   # 在副本上试构建，输出 JSON 报告
```

- `verified`：原始 SHA-256 命中，可先沿用。
- `auto-adapted`：语义定位成功并通过四道门禁，仍需人工复核关键结构。
- 失败：进入锚点修复，禁止直接把新哈希写进 `originalHash` 了事。

### 步骤 2：刷新哈希（在锚点验证之后）

每个补丁的哈希字段含义：

| 字段 | 含义 | 更新时机 |
| --- | --- | --- |
| `originalHash` | 当前基线文件的原始 SHA-256（Tier 1 判定） | 新基线验证通过后更新为新版原始文件哈希 |
| `knownHashes` | 同一基线的其它平台产物哈希 | 刷新基线时清空；不累积旧版本 |
| `targetSpec` | 语义指纹（Tier 2 定位） | 结构变化时更新 `includes` / `anyIncludes` / `preferredRegex` |
| `marker` / `legacyMarkers` | 注入标记与历史标记 | 注入结构变化时递增 + 旧值入 legacy |

**顺序**：先修锚点与 `apply()` → 跑通门禁 → 再刷新 `originalHash`。反过来会把“定位失败”掩盖成“哈希命中”。

### 步骤 3：修复锚点

优先级从高到低：

1. `ctx.resolveImportedAlias(specifierMatcher, exportPredicate, label)`：按导出声明特征反查本地别名。
2. `ctx.ensureChunkImport(chunkSpec, exportPredicate, preferredAlias, label)`：按 chunk 语义特征解析跨 chunk 导出。
3. `findUniqueFunction(source, predicate, label)` / `findEnclosingFunction(...)`：按函数内特征串定位。
4. `findStatementEndWithTokens()` / `findMatchingChar()`：按词法语句/括号边界切分。
5. 结构化正则（捕获混淆名 + 重复引用一致性断言）：仅作为最后手段，必须保证唯一命中。
6. 固定导出别名：只允许用于**无 ASAR 单测**的兜底，不得作为真实构建唯一路径。

**禁止**：

- 只用文件名前缀（如 `runtime-`、`utils-`）匹配，必须配合 `includes` 唯一特征；
- 跨行贪婪匹配到后续兄弟声明；
- 用 `[class*="..."]`、`:has()` 深层嵌套等脆弱 CSS 选择器定位宿主组件；
- 把 `t[1220]` 这类槽位下标写死。

### 步骤 4：Marker 纪律

- 任何**注入结构**变化（新增/删除/改写注入代码、桥接字段、组件结构）都必须递增 `MARKER`，并把旧值加入 `LEGACY_MARKERS`。
- 仅主题 JSON/CSS 调整不需要递增补丁 Marker。
- 新增子补丁必须同步登记：
  1. `lib/engine.cjs` 的 `ALL_PATCHES`；
  2. 如有外置运行时，`PATCH_RUNTIME_NAMES`；
  3. `lib/packs.cjs` 的 `PACKS` 与 `PATCH_GROUPS`（如联动）；
  4. `docs/ARCHITECTURE.md` 映射表、模块文档、`docs/FEATURES.md`。

### 步骤 5：外置运行时

- 保持零顶层 `import`；所有宿主依赖通过 `createXxxRuntime(host)` 注入。
- 新增/重命名运行时必须登记 `PATCH_RUNTIME_NAMES`，否则 `inspectArchive()` 不会校验资产 SHA-256。
- 修改 `createUsageRingsRuntime(host)` 的解构字段时，`tests/verify.cjs` 会断言 `bridge` 绑定每个无默认值的 `host` key。
- 运行时纯函数优先，便于无 DOM 单测。

### 步骤 6：跨平台归档

- 始终用 `applicablePatchesForArchive()` 按归档内容过滤补丁；不得按平台硬编码模块列表。
- Windows 默认成对处理 `server.asar` + `app.asar`；显式 `--asar` 单档只改目标并提示跳过跨端补丁。
- Linux/macOS 单档合并 `app.asar`，同时包含 `apps/server/*` 与 `apps/desktop/*`。
- macOS 禁止原地改 `.app`；必须经 `macos.cjs` / `--app` 独立副本 + 重签名。
- 新增桌面补丁时确认 `scope: "desktop"`，且单档/双档过滤逻辑都能命中。

### 步骤 7：测试与门禁

| 命令 | 何时必跑 |
| --- | --- |
| `npm run preflight -- --skip-tests` | 每次提交前 |
| `npm run test:unit` | 改纯算法/CLI/主题校验 |
| `npm test` | 每次补丁/引擎改动后的默认门禁 |
| `npm run test:full` | 改 `engine`/`resolver`/`asar`/跨端事务，或发版前 |
| `npm run test:e2e` | 改前端 UI/主题/布局 |
| `node scripts/preflight.cjs --full --e2e` | 发版前最高门禁 |

**四道构建门禁**（`buildPatchedArchive()` 内，任一失败即中止）：

1. `apply()` 成功执行；
2. `validateScriptSyntax()`（`node --check`）校验宿主替换产物与全部外置资产；
3. `verifyInjectedScope()` 静态 AST 自由标识符检查；
4. **ESM 链接闭环**：以最终替换后的产物集合校验每条相对 `import`（含 `default`、`export *` 递归转发、多变量导出）。

### 步骤 8：文档同步

适配完成后必须同步：

- `README.md` 徽章/版本/基线；
- `使用教程.md` 版本与更新记录；
- `AGENTS.md` 基线版本、测试套件说明；
- `docs/ARCHITECTURE.md` 映射表（Marker、目标文件、运行时）；
- 对应 `docs/modules/*.md` 的升级锚点；
- 如视觉有变化，更新 `docs/DESIGN_SPEC.md` 的偏差登记。

`npm run preflight` 会校验 README / 使用教程 / AGENTS 的版本与基线字符串；Marker 表由新增的文档检查校验。

## 5. 验收清单

适配 PR 必须附上：

- [ ] 新的 `T3_BASELINE_VERSION` 与工具版本递增说明；
- [ ] 每个补丁的兼容层级（`verified` / `auto-adapted` / 失败修复说明）；
- [ ] `ORIGINAL_HASH` / `KNOWN_HASHES` 更新清单；
- [ ] `targetSpec` / 锚点变更说明（为什么旧锚点失效、新锚点为什么稳定）；
- [ ] `MARKER` / `LEGACY_MARKERS` 更新清单；
- [ ] 外置运行时登记与零 `import` 确认；
- [ ] 测试结果：`test:unit` / `test` / `test:full` / `test:e2e`（注明哪些未跑、为什么）；
- [ ] 涉及外观时提供 [桌面渲染验收](DESIGN_SPEC.md#桌面渲染验收) 记录。分别记录计算样式、隔离回归和两端窗口证据，标明未覆盖的区域。
- [ ] 文档同步清单；
- [ ] 未实机验证的平台/边界说明。

## 6. 失败处理与回滚

- **fail-closed 优先**：任何门禁失败都不写包；`resolvePristineBaseline()` 严格核对当前 ASAR 与备份的 `package.json` 版本一致，绝不允许旧备份覆盖新版客户端。
- **构建中断**：清理 `.tmp` / `.rollback`，释放维护锁目录；不要手工删除用户备份。
- **安装失败**：Windows 逆序 rename 回滚；Linux/macOS 用 `replaceStagedInstall` / `recoverPreviousInstall` 恢复旧目录。
- **已发布版本发现问题**：递增 PATCH 发布修复，不 force push、不覆写 tag。

## 7. 版本适配案例：0.1.14 实测契约

以下是 0.1.14 适配中真实踩过的契约变化，后续版本同类改动按此排查：

| 变化 | 症状 | 正确做法 |
| --- | --- | --- |
| 工具组 props `disclosureAnchorKey` → `anchorKey`，`onToggleWorkEntry` 三参 → 单参 | 工具行展开/收起锚点恒为 `undefined` | 解构 `anchorKey`，`onToggleEntry:(key)=>toggle(key)`；断言不能只测字符串存在 |
| `checkpointSummaries` 等并入 `issuePresentation`，`useQuery` 谓词变 `dataUpdatedAt:` / `isPending:` | 一个大 `try/catch` 把五个导入全部置空，同文件行数统计丢失 | 五项独立解析；0.1.14 上必须全部命中，失败即中止 |
| `useI18n` / `useFormatMessage` 在部分 chunk 实为 `useGT` / `useMessages` | 中文界面露出英文或 `:eyJ...` 尾串 | 传 `{$_hash,$_tree}` 编译消息，或使用本工具自己的中英标签映射；不要给 `useGT` 传裸字符串 |
| `resolveAccountLimits` 增加第 5 参 `model`，新增 `{kind:"pool"}` / `quotaAccounts` | 共享额度池显示 `—` | 传当前模型，并在账号维度缺失时回退 pool 窗口 |
| `findSpeedTrait` 把 `ultracode` 拆到 `ultracodeToggle` | Ultracode 开关消失 | 在推理面板单独渲染并调用 `changeBoolean` |
| `<html>` 根字号由界面滑块控制，`--font-size-code` 控制代码字号 | 写死字号会让相应滑块失效 | 使用 rem 或宿主字号变量，保留宿主字体平滑设置 |
| `@pierre/diffs` / `@pierre/trees` 迁入 Shadow DOM | 外部 CSS 选择器失效 | 用主题 `colors`/`variants` 与可继承变量，不要猜 Shadow 内部类名 |
| `WorkRow` 折叠时仍渲染空第二个容器 | 每条工具行下方出现空框 | `:empty { display:none }`，并避免展开态双层边框 |
| 同一 chunk 可能有多条 `import` 声明 | `ensureChunkImport` 只查第一条，重复注入同名导入导致构建失败 | 遍历所有同路径 import，找到所需 export 后复用 |

## 8. 常见失败对照

| 现象 | 常见原因 | 处理 |
| --- | --- | --- |
| `Could not locate ...` | 锚点结构变化 / 前缀正则误命中 | 用 `findUniqueFunction` + 唯一特征；检查 `targetSpec.includes` |
| `undeclared reference(s)` | 注入了新版不存在的混淆名 | 改为语义解析/`ensureChunkImport`，不要给白名单放行 |
| ESM 链接失败 | 跨 chunk 导出改名/被删 | 用 `resolveImportedAlias` 重新解析，或调整 `ensureChunkImport` 谓词 |
| `node --check` 失败 | 注入代码语法错误/拼接边界错 | 检查 `findStatementEndWithTokens` 与模板字符串转义 |
| Marker 检查告警 | 改了注入结构但未递增 | 递增 `MARKER` + 旧值入 `LEGACY_MARKERS` |
| 运行时资产校验失败 | 未登记/未写入/哈希不符 | 检查 `PATCH_RUNTIME_NAMES` 与 `mountRuntime` |
| 旧备份覆盖新版 | 版本核对缺失 | 保留 `resolvePristineBaseline()` 的版本断言，不得绕过 |

## 9. 0.1.15 实测契约

| 变化 | 症状 | 正确做法 |
| --- | --- | --- |
| 服务端 bundle 改为压缩输出，声明以逗号链连接 | 按多行写法写的锚点和测试变异规则失配 | 两种形态都要匹配 |
| 不同 chunk 里出现结构相同的函数 | 语义定位命中错误的 chunk | `chunkSpec.preferImported`：优先宿主入口已引用的 chunk |
