"use strict";

const assert = require("node:assert/strict");
const { readEntryBuffer } = require("../asar.cjs");
const { loadRuntimeExports, mountRuntime } = require("../runtime-loader.cjs");
const { THREAD_ROUTE, resolveRelativeKey } = require("../resolver.cjs");
const {
  tokenize,
  findUniqueFunction,
  findEnclosingFunction,
  findMatchingChar,
} = require("../js-ast.cjs");
const { isTooltipRoot } = require("../host-queries.cjs");

const CLIENT_ASSETS_RE = /^apps\/server\/dist\/client\/assets\/.*\.js$/;
const COMPILED_USAGE_MESSAGES = [
  ["Usage limits"],
  ["Context window"],
  ["Machine load"],
  ["Unavailable"],
  ["Open usage"],
  ["Limits", "usage limits row label"],
  ["Context", "context window row label"],
  ["CPU", "machine load row label"],
  ["Memory", "machine load row label"],
  ["Disk", "machine load row label"],
  ["Resets in {duration} · {time}"],
  ["{label}: {left}% left"],
  ["{timeLeft}% of the window left"],
  ["{available} available"],
  ["{free} free"],
  ["Work waits for a free CPU or for the disk, so agents run slowly."],
  ["Agents keep waiting while the system frees up memory."],
  ["Where T3 Code keeps its data and worktrees"],
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildCompiledMessageTree(text) {
  const parts = text
    .split(/\{([\w]+)\}/g)
    .map((part, index) => (index % 2 ? [part] : part))
    .filter((part) => part !== "");
  return parts.length === 1 && typeof parts[0] === "string" ? parts[0] : parts;
}

function extractCompiledMessage(source, text, context) {
  const tree = buildCompiledMessageTree(text);
  const treePattern = typeof tree === "string"
    ? `[\\x60"']${escapeRegex(tree)}[\\x60"']`
    : `\\[${tree.map((part) => (Array.isArray(part)
      ? `\\[[\\x60"']${escapeRegex(part[0])}[\\x60"']\\]`
      : `[\\x60"']${escapeRegex(part)}[\\x60"']`)).join(",")}\\]`;
  const contextPattern = context ? `,context:[\\x60"']${escapeRegex(context)}[\\x60"']` : "";
  const match = source.match(
    new RegExp(`\\{\\$_hash:[\\x60"']([0-9a-f]+)[\\x60"'],\\$_tree:${treePattern}${contextPattern}\\}`)
  );
  if (!match) return null;
  return context
    ? { $_hash: match[1], $_tree: tree, context }
    : { $_hash: match[1], $_tree: tree };
}

const ID = "usage-rings";
const NAME = "加号菜单 + 常驻权限 + 合一模型/思考深度面板 + 模型联动双环与统计";
const MARKER = "T3_USAGE_RINGS_V53";
const LEGACY_MARKERS = Array.from({ length: 52 }, (_, index) => "T3_USAGE_RINGS_V" + (index + 1));
const ORIGINAL_HASH = "18134442ae2fe7a85bb198f8ea551ef8c585855c4947f87388fe001a596a278a";
const KNOWN_HASHES = [];

const {
  t3PairUsageWindows,
  t3SelectPrimaryQuotaForModel,
  t3PromptHasToken,
  t3ThreadCtxKey,
  t3ReviewCommentPrNum,
  t3EnvCtxId,
  t3ModelActiveMs,
  t3TurnOutputRate,
  t3CreateSpeedTracker,
  t3UpdateSpeedTracker,
  t3ClassifySpeedTier,
  t3ResolveSpeedOptions,
} = loadRuntimeExports("usage-rings-ui");

// --- Main Patch Application ---

// ProviderModelPicker receives instance entries. Its wrapper merges entry.snapshot with
// live fields before testing auth. The sibling wrapper excludes retained models.
function isPickerEntryPredicate(body, decl) {
  const match = body.match(/^function [\w$]+\(([\w$]+)\)\{return \1\.enabled&&\1\.isAvailable&&([\w$]+)\(([\w$]+)\(\1\)\)\}$/);
  if (!match) return false;
  const check = decl(match[2]) || "";
  const project = decl(match[3]) || "";
  return check.includes(".modelsRetained") && check.includes(".auth.status") &&
    project.includes("snapshot:") && project.includes("models:") && project.includes("status:");
}

function apply(source, ctx) {
  assert(
    ctx && typeof ctx.resolveReactBindings === "function" && typeof ctx.addRuntimeAsset === "function",
    "usage-rings requires a PatchContext with resolveReactBindings and addRuntimeAsset"
  );
  const tokens = ctx.getTokens();
  const imports = ctx.getImports();

  const compiledMessages = Boolean(ctx.asar && source.includes('$_tree:`Usage limits`'));

  function importBindings(chunk, names) {
    const candidates = imports.filter(({ specifier }) => specifier.split("/").at(-1).startsWith(chunk + "-"))
      .flatMap(({ specifiers }) => specifiers);
    return Object.fromEntries(Object.entries(names).map(([name, exported]) => {
      const binding = candidates.find(({ imported }) => imported === exported);
      assert(binding, `Could not resolve ${name} (${exported}) from ${chunk}`);
      return [name, binding.local];
    }));
  }
  function reqMatch(re, label) {
    const m = source.match(re);
    assert(m && m[1], `Could not resolve ${label} in ThreadRouteView bundle`);
    return m[1];
  }
  // 1. Resolve React and JSX bindings dynamically
  const { react: reactVar, jsx: jsxVar } = ctx.resolveReactBindings();
  assert(reactVar && jsxVar, "Could not resolve React/JSX bindings for usage-rings");

  // 2. Resolve Anchor 1: Details Panel Replacement (hW / _W)
  const hWFn = findUniqueFunction(
    source,
    (_fn, src) => src.includes("thread-details-usage-heading"),
    "usage-details-component",
    tokens
  );
  const _WFn = findUniqueFunction(
    source,
    (_fn, src) => src.includes("thread-details-context-heading"),
    "context-details-component",
    tokens
  );
  assert(hWFn && _WFn, "Could not locate hW/_W components in ThreadRouteView bundle");

  // Extract wF, KH, SW from _W component
  const mDetails = _WFn.source.match(/([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*)\([A-Za-z_$][\w$]*\.usedTokens(?:,[A-Za-z_$][\w$]*)?\),(?:[A-Za-z_$][\w$]*=\[.*?\]\.filter\([\w$]+\),)?([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*),.*?let\s+([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*),/);
  assert(mDetails, "Could not extract wF/KH/SW from _W component");
  const wF = mDetails[2];
  const KH = mDetails[4];
  const SW = mDetails[6];

  const mLFn = source.includes("thread-details-machine-load-heading")
    ? findUniqueFunction(
        source,
        (_fn, src) => src.includes("thread-details-machine-load-heading"),
        "machine-load-details-component",
        tokens
      )
    : null;
  let machineLoadBindings = {};
  if (mLFn) {
    const mlSrc = mLFn.source;
    const liveHostResources = mlSrc.match(/([A-Za-z_$][\w$]*\.liveHostResources)\(\{environmentId:/)?.[1];
    const presMatch = mlSrc.match(/=([A-Za-z_$][\w$]*)\(([A-Za-z_$][\w$]*\.presentationsAtom),/);
    const useAtomValue = presMatch?.[1];
    const connectionPresentationsAtom = presMatch?.[2];
    const atomCalls = useAtomValue
      ? [...mlSrc.matchAll(new RegExp(`=${escapeRegex(useAtomValue)}\\(([A-Za-z_$][\\w$.]*),`, "g"))].map((m) => m[1])
      : [];
    const hostPressureAtom = atomCalls.find((name) => name !== connectionPresentationsAtom);
    const worstHostPressure = mlSrc.match(/([A-Za-z_$][\w$]*)\(\{\.\.\.[A-Za-z_$][\w$]*,memory:[`'"]none[`'"],disk:[`'"]none[`'"]\}\)/)?.[1];
    const formatHostBytes = mlSrc.match(/available:([A-Za-z_$][\w$]*)\([A-Za-z_$][\w$]*\.availableMemoryBytes\)/)?.[1];
    // 0.1.17 起宿主把压力拆成 `cpu` / `io` 两个独立字段，不再调用 `worst({...p,memory:"none",disk:"none"})`；
    // 运行时对缺失的 worstHostPressure 回退为 `pressure.cpu`，因此它是可选绑定。
    assert(
      liveHostResources && useAtomValue && connectionPresentationsAtom && hostPressureAtom && formatHostBytes,
      "Could not extract machine-load bindings from ThreadRouteView bundle"
    );
    machineLoadBindings = {
      useAtomValue,
      liveHostResources,
      hostPressureAtom,
      connectionPresentationsAtom,
      ...(worstHostPressure ? { worstHostPressure } : {}),
      formatHostBytes,
    };
  }

  // 0.1.17 起宿主的用量详情组件不再从 props 收 `providers`，而是用 `environmentId` 自己取：
  // `filter(useAtomValue(<ns>.providersValueAtom(envId))??EMPTY, cwd)`。运行时没有 props.providers 时
  // 用这组绑定补齐；匹配不到（旧版仍传 props.providers）就不注入，运行时回退到 props。
  const detailsProvidersMatch = hWFn.source.match(
    /([A-Za-z_$][\w$]*)\(([A-Za-z_$][\w$]*)\(([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\.providersValueAtom)\([A-Za-z_$][\w$]*\)\)\?\?([A-Za-z_$][\w$]*),[A-Za-z_$][\w$]*\)/
  );
  const detailsProvidersBindings = detailsProvidersMatch
    ? {
        detailsFilterProviders: detailsProvidersMatch[1],
        detailsUseAtomValue: detailsProvidersMatch[2],
        detailsProvidersAtom: detailsProvidersMatch[3],
        detailsEmptyProviders: detailsProvidersMatch[4],
      }
    : {};

  const hWRep = `function ${hWFn.name}(_t3eProps){return(0,${jsxVar}.jsx)(T3DetailsUsageRingsMemo,_t3eProps)}`;
  const _WRep = `function ${_WFn.name}(_t3eProps){return(0,${jsxVar}.jsx)(T3DetailsContextRingMemo,_t3eProps)}`;
  const detailsReplacements = [
    { start: hWFn.start, end: hWFn.end, rep: hWRep },
    { start: _WFn.start, end: _WFn.end, rep: _WRep },
    ...(mLFn
      ? [{ start: mLFn.start, end: mLFn.end, rep: `function ${mLFn.name}(_t3eProps){return(0,${jsxVar}.jsx)(T3DetailsMachineLoadRingsMemo,_t3eProps)}` }]
      : []),
  ].sort((a, b) => b.start - a.start);

  let patched = source;
  for (const item of detailsReplacements) {
    patched = patched.slice(0, item.start) + item.rep + patched.slice(item.end);
  }

  // 3. Resolve Anchor 2: Composer Resting Strip Controls (eB)
  const eBFn = findUniqueFunction(
    source,
    (_fn, src) => src.includes("onModelPickerOpenChange") && src.includes("providerInstanceEntries"),
    "composer-resting-strip",
    tokens
  );
  assert(eBFn, "Could not locate composer resting strip (eB) in ThreadRouteView bundle");

  const mTraits = eBFn.source.match(/([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*)\(\{provider:([A-Za-z_$][\w$]*),instanceId:([A-Za-z_$][\w$]*)/);
  assert(mTraits, "Could not extract traits variable from eB");
  const pe = mTraits[1];

  const mModelVars = eBFn.source.match(/([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*)\|\|([A-Za-z_$][\w$]*),([A-Za-z_$][\w$]*)=\2\?[A-Za-z_$][\w$]*\?\.instanceId\?\?([A-Za-z_$][\w$]*):\5,([A-Za-z_$][\w$]*)=\2\?[A-Za-z_$][\w$]*\?\.model\?\?([A-Za-z_$][\w$]*):\7/);
  assert(mModelVars, "Could not extract ve/ye/be model variables from eB");
  const ve = mModelVars[1];
  const ye = mModelVars[4];
  const be = mModelVars[6];

  const mParams = eBFn.source.match(/providerInstanceEntries:([A-Za-z_$][\w$]*),[\s\S]*?modelOptionsByInstance:([A-Za-z_$][\w$]*),[\s\S]*?modelPickerOpen:([A-Za-z_$][\w$]*),onModelPickerOpenChange:([A-Za-z_$][\w$]*),[\s\S]*?getModelDisabledReason:([A-Za-z_$][\w$]*)/);
  assert(mParams, "Could not extract parameter variables from eB");
  const I = mParams[1];
  const R = mParams[2];
  const B = mParams[3];
  const V = mParams[4];
  const U = mParams[5];

  const mLocked = eBFn.source.match(/lockedProvider:([A-Za-z_$][\w$]*)/);
  assert(mLocked, "Could not extract lockedProvider from eB");
  const P = mLocked[1];

  const mSelect = eBFn.source.match(/onProviderModelSelect:([A-Za-z_$][\w$]*)/);
  assert(mSelect, "Could not extract onProviderModelSelect from eB");
  const j = mSelect[1];

  const stripRegex = /children:\[([A-Za-z_$][\w$]*),\(0,\s*([A-Za-z_$][\w$]*)\.jsxs?\)\(\2\.Fragment,\{children:\[([A-Za-z_$][\w$]*)\.map/;
  const mStrip = eBFn.source.match(stripRegex);
  assert(mStrip, "Could not locate strip controls anchor in eB");
  const stripFull = mStrip[0];
  const stripJsx = mStrip[2];
  const he = mStrip[3];

  const stripReplacement = `children:[(0,${stripJsx}.jsx)(T3UnifiedModelControlsMemo,{traits:${pe},instanceEntries:${I},modelOptionsByInstance:${R},activeInstanceId:${ye},activeModel:${be},lockedProvider:${P},disabled:${ve},open:${B},onOpenChange:${V},onSelectProviderModel:${j},getModelDisabledReason:${U}}),(0,${stripJsx}.jsxs)(${stripJsx}.Fragment,{children:[${he}.filter(b=>b.id!==\`mode\`&&b.id!==\`permissions\`).map`;
  patched = patched.replace(stripFull, () => stripReplacement);

  // 4. Resolve Anchor 3: Composer permissions label
  const permRegex = /children:\[([A-Za-z_$][\w$]*),([A-Za-z_$][\w$]*)\.label,([A-Za-z_$][\w$]*)\]\}\),([A-Za-z_$][\w$]*)\[(\d+)\]=([A-Za-z_$][\w$]*)/;
  const mPerm = patched.match(permRegex);
  assert(mPerm, "Could not locate composer permissions label anchor");
  const [permFull, g, c, _, permSlotArr, permSlotIdx, o] = mPerm;
  const permReplacement = `children:[${g},(0,${jsxVar}.jsx)(\`span\`,{className:\`t3e-permissions-label\`,children:${c}.label}),${_}]}),${permSlotArr}[${permSlotIdx}]=${o}`;
  patched = patched.replace(permFull, () => permReplacement);

  // 5. Resolve Anchor 4: Composer function mB
  const composerFormIdx = source.indexOf('"data-chat-composer-form":`true`');
  assert(composerFormIdx >= 0, "Could not locate data-chat-composer-form anchor");
  const mBFn = findEnclosingFunction(source, composerFormIdx, tokens);
  assert(mBFn, "Could not locate composer enclosing function (mB)");

  // Left footer anchor. 0.1.16 起左槽和右侧控件不再带录音隐藏开关（`&&!flag`），有则沿用。
  const mLeft = mBFn.source.match(/([A-Za-z_$][\w$]*)(?:&&!([A-Za-z_$][\w$]*))?\?\(0,\s*([A-Za-z_$][\w$]*)\.jsx\)\([`'"]div[`'"],\{className:[`'"]me-2[`'"],children:\1\}\):null,/);
  assert(mLeft, "Could not locate composer left footer anchor");
  const [leftFull, , Rc, leftJsx] = mLeft;

  // Controls anchor
  const mControls = mBFn.source.match(/className:([A-Za-z_$][\w$]*)\([`'"]relative flex min-w-0 flex-1 items-center justify-end gap-0\.5[`'"](?:,([A-Za-z_$][\w$]*)&&[`'"]hidden[`'"])?\),children:([A-Za-z_$][\w$]*)\}\)/);
  assert(mControls, "Could not locate composer controls anchor");
  const [controlsFull, Dr, , gu] = mControls;
  const controlsReplacement = `className:${Dr}(\`relative flex min-w-0 flex-1 items-center justify-end gap-0.5\`${Rc ? `,${Rc}&&\`hidden\`` : ""}),children:[(0,${leftJsx}.jsx)(T3ComposerContextRingMemo,{}),${gu}]})`;

  // Head props
  const mHead = mBFn.source.match(/\{composerDraftTarget:([A-Za-z_$][\w$]*),environmentId:([A-Za-z_$][\w$]*),[\s\S]*?routeThreadRef:([A-Za-z_$][\w$]*),[\s\S]*?activeThreadId:([A-Za-z_$][\w$]*),[\s\S]*?gitCwd:([A-Za-z_$][\w$]*),pullRequestProjectId:([A-Za-z_$][\w$]*),[\s\S]*?threadPullRequests:([A-Za-z_$][\w$]*),[\s\S]*?composerRef:([A-Za-z_$][\w$]*)/);
  assert(mHead, "Could not extract composer head properties");
  const [, i, a, composerRouteRef, w, Ee, Oe, Ae, Pe] = mHead;

  // Body vars
  // 0.1.17 起附件按钮条件由单个变量变为 `X&&!editorState.freezesEditor` 复合表达式，包一层括号后再作为 canAttach。
  const mIo = mBFn.source.match(/=([A-Za-z_$][\w$]*(?:&&!?[A-Za-z_$][\w$.]*)*)\?\(0,\s*([A-Za-z_$][\w$]*)\.jsx\)\(([A-Za-z_$][\w$]*),\{onOpenPicker:/);
  assert(mIo, "Could not extract Io from mB");
  const Io = /^[A-Za-z_$][\w$]*$/.test(mIo[1]) ? mIo[1] : `(${mIo[1]})`;

  const mJu = mBFn.source.match(/([A-Za-z_$][\w$]*)=\(([A-Za-z_$][\w$]*),[A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*\)=>\{if\(\2\.length===0\|\|/);
  assert(mJu, "Could not extract ju from mB");
  const ju = mJu[1];

  const mUo = mBFn.source.match(new RegExp(`let\\s+[A-Za-z_$][\\w$]*=[A-Za-z_$][\\w$]*,([A-Za-z_$][\\w$]*)=[A-Za-z_$][\\w$]*\\(${a}\\),[A-Za-z_$][\\w$]*=[A-Za-z_$][\\w$]*\\.sideChatAvailable`));
  assert(mUo, "Could not extract uo (linkedEnvironments) from mB");
  const uo = mUo[1];

  const mBi =
    mBFn.source.match(/([A-Za-z_$][\w$]*)=([A-Za-z_$][\w$]*)\(e,[A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*\),/)
    || mBFn.source.match(/let\{modes:([A-Za-z_$][\w$]*),mode:([A-Za-z_$][\w$]*)\}=[A-Za-z_$][\w$]*\([^)]*supportedRuntimeModes[^;]*;\s*[A-Za-z_$][\w$]*=\2,([A-Za-z_$][\w$]*)=[A-Za-z_$][\w$]*\(\1,/);
  assert(mBi, "Could not extract bi (runtimeModeOptions) from mB");
  const bi = mBi[3] || mBi[1];

  const mRu = mBFn.source.match(/addComposerAttachments:([A-Za-z_$][\w$]*)/);
  const mPt = mBFn.source.match(/focusComposer:([A-Za-z_$][\w$]*)/);
  const mFt = mBFn.source.match(/handleRuntimeModeChange:([A-Za-z_$][\w$]*)/);
  const mOi = mBFn.source.match(/selectedInstanceId:([A-Za-z_$][\w$]*)/);
  const mDi = mBFn.source.match(/selectedModel:([A-Za-z_$][\w$]*)/);
  assert(mRu && mPt && mFt && mOi && mDi, "Could not extract destructured composer variables");
  const Ru = mRu[1];
  const pt = mPt[1];
  const ft = mFt[1];
  const selectedInstance = mOi[1];
  const selectedModel = mDi[1];
  const leftReplacement = `${Rc ? `!${Rc}` : "!0"}?(0,${leftJsx}.jsxs)(\`div\`,{className:\`t3e-footer-left me-2 flex shrink-0 items-center gap-1.5\`,children:[(0,${leftJsx}.jsx)(T3ComposerPlusMenu,{}),(0,${leftJsx}.jsx)(T3ComposerPermissionsBtnMemo,{}),(0,${leftJsx}.jsx)(T3ComposerQuotaRingMemo,{providerInstanceId:${selectedInstance},activeModel:${selectedModel}})]}):null,`;

  const mSkills = mBFn.source.match(/skills:([A-Za-z_$][\w$]*)/);
  assert(mSkills, "Could not extract skills variable from mB");
  const ji = mSkills[1];

  // Composer form: wrap the whole `form` call in the context provider. 0.1.15 returns it
  // directly; 0.1.16 binds it to a variable first, so match the call by its parentheses.
  const mForms = [...mBFn.source.matchAll(/\(0,\s*([A-Za-z_$][\w$]*)\.jsxs?\)\([`'"]form[`'"],/g)];
  assert(mForms.length === 1, "Could not locate composer form start anchor");
  const [formHead, formJsx] = mForms[0];
  const formClose = findMatchingChar(mBFn.source, mForms[0].index + formHead.lastIndexOf("("));
  assert(formClose > 0, "Could not locate composer form end anchor");
  const formFull = mBFn.source.slice(mForms[0].index, formClose + 1);
  assert(formFull.includes("data-chat-composer-form"), "Composer form anchor matched an unrelated form");

  const providerOpen = `(0,${formJsx}.jsx)(T3ComposerCtxProvider,{canAttach:${Io},addComposerAttachments:${Ru},focusComposer:${pt},composerRef:${Pe},insertText:(text,options)=>${ju}(text,"end",options),runtimeMode:e.runtimeMode,runtimeModeOptions:${bi},onRuntimeModeChange:${ft},composerDraftTarget:${i},environmentId:${a},routeThreadRef:${composerRouteRef},gitCwd:${Ee},pullRequestProjectId:${Oe},activeThreadId:${w},linkedEnvironments:${uo},skills:${ji},pullRequests:${Ae},children:`;
  // Wrap first: the footer anchors still match whether or not they sit inside the form call.
  assert(patched.includes(formFull), "Composer form changed before wrapping");
  patched = patched
    .replace(formFull, () => `${providerOpen}${formFull}})`)
    .replace(leftFull, () => leftReplacement)
    .replace(controlsFull, () => controlsReplacement);

  // 6. Resolve Anchor 5: Chat view return
  const mRet = patched.match(/return\(0,\s*([A-Za-z_$][\w$]*)\.jsx\)\(([A-Za-z_$][\w$]*),\{threadRef:([A-Za-z_$][\w$]*),cwd:([A-Za-z_$][\w$]*),checkpoints:([A-Za-z_$][\w$]*)\?\.checkpoints,checkpointScopes:\5\?\.checkpointScopes,children:([A-Za-z_$][\w$]*)\}\)/);
  assert(mRet, "Could not locate chat view return anchor");
  const [retFull, retJsx, ix, laRef, yd, q, hy] = mRet;

  const chatTokens = tokenize(patched);
  const chatFn = findEnclosingFunction(patched, mRet.index, chatTokens);
  assert(chatFn, "Could not locate chat view enclosing function");

  let mUsage = chatFn.source.match(/usage:\{providerInstanceId:([A-Za-z_$][\w$]*),model:[A-Za-z_$][\w$]*,providers:([A-Za-z_$][\w$]*),sources:([A-Za-z_$][\w$]*)\?\.usageLimitSources\?\?([A-Za-z_$][\w$]*),contextWindow:([A-Za-z_$][\w$]*)\}/);
  if (!mUsage) {
    // 0.1.17 起 `usage` 对象不再带 providers；同一函数里的额度提示调用仍传 `providerInstanceId:X,model:Y,providerDriver:Z,providers:P,sources:S?.usageLimitSources??D`。
    const slim = chatFn.source.match(/usage:\{providerInstanceId:([A-Za-z_$][\w$]*),model:[A-Za-z_$][\w$]*,sources:([A-Za-z_$][\w$]*)\?\.usageLimitSources\?\?([A-Za-z_$][\w$]*),contextWindow:([A-Za-z_$][\w$]*)\}/);
    const providersMatch = slim && chatFn.source.match(new RegExp(
      `providerInstanceId:${escapeRegex(slim[1])},model:[A-Za-z_$][\\w$]*,providerDriver:[^,]+,providers:([A-Za-z_$][\\w$]*),sources:${escapeRegex(slim[2])}\\?\\.usageLimitSources\\?\\?${escapeRegex(slim[3])}\\}`
    ));
    if (slim && providersMatch) mUsage = [slim[0], slim[1], providersMatch[1], slim[2], slim[3], slim[4]];
  }
  assert(mUsage, "Could not extract usage object from chat view");
  const [, tc, hs, fs, WG, xl] = mUsage;

  const mKr = chatFn.source.match(/environmentId:([A-Za-z_$][\w$]*)\.environmentId,\s*threadId:\1\.id/);
  assert(mKr, "Could not extract Kr from chat view");
  const Kr = mKr[1];

  const chatReplacement = `return(0,${retJsx}.jsx)(T3RingsCtxProvider,{threadRef:${laRef},providerInstanceId:${tc},providers:${hs},sources:${fs}?.usageLimitSources??${WG},contextWindow:${xl},activeModel:${Kr}?.modelSelection?.model||\`\`,runs:${q}?.runs,messages:${q}?.messages,turnItems:${q}?.turnItems,providerTurns:${q}?.providerTurns,activeProviderThreadId:${q}?.thread?.activeProviderThreadId,children:(0,${retJsx}.jsx)(${ix},{threadRef:${laRef},cwd:${yd},checkpoints:${q}?.checkpoints,checkpointScopes:${q}?.checkpointScopes,children:${hy}})})`;
  patched = patched.replace(retFull, () => chatReplacement);

  const followDecl = (decl, name) => {
    const d = decl(name) || "";
    const alias = d.match(/^[A-Za-z_$][\w$]*=([A-Za-z_$][\w$]*)$/);
    return alias ? (decl(alias[1]) || d) : d;
  };
  const utilsChunkSpec = {
    pathRegex: /^apps\/server\/dist\/client\/assets\/.*\.js$/,
    preferredRegex: /^apps\/server\/dist\/client\/assets\/utils-[\w-]+\.js$/,
    includes: ["tooltip-popup", "getComposerDraft"],
  };
  const mainChunkSpec = {
    pathRegex: /^apps\/server\/dist\/client\/assets\/.*\.js$/,
    preferredRegex: /^apps\/server\/dist\/client\/assets\/main-[\w-]+\.js$/,
    includes: ["--provider-accent", "driverKind"],
  };
  function resolveSemanticOrFallback(chunkSpec, predicate, preferredAlias, fallbackChunk, fallbackExport, label) {
    if (ctx.asar && ctx.entry && typeof ctx.ensureChunkImport === "function") {
      try {
        return ctx.ensureChunkImport(chunkSpec, predicate, preferredAlias, label).local;
      } catch {}
    }
    return importBindings(fallbackChunk, { [label]: fallbackExport })[label];
  }

  let useModelTraits = null;
  let useI18n = null;
  let useFormatMessage = null;
  let threadAtoms = null;
  let atomRegistry = null;
  if (ctx.asar && typeof ctx.resolveImportedAlias === "function") {
    try {
      useModelTraits = ctx.resolveImportedAlias(
        /utils-.*\.js$/,
        (local, _text, _ex, decl) => {
          const d = decl(local);
          return Boolean(d && d.includes("selectValue:") && d.includes("changeSelect:") && d.includes("changeBoolean:"));
        },
        "useModelTraits"
      ).local;
    } catch {}
    try {
      // useI18n decodes encoded M(...) payloads via $_source (e.g. formatDuration / formatTimestamp / paceLabels)
      useI18n = ctx.resolveImportedAlias(
        /utils-.*\.js$/,
        (local, _text, _ex, decl) => {
          const d = decl(local);
          return Boolean(d && d.includes("$_source"));
        },
        "useI18n"
      ).local;
    } catch {}
    try {
      // useFormatMessage formats plain ICU templates (e.g. tFn("Resets in {duration} · {time}", params))
      useFormatMessage = ctx.resolveImportedAlias(
        /utils-.*\.js$/,
        (local, _text, _ex, decl) => {
          const d = decl(local);
          return Boolean(d && d.includes("ICU") && !d.includes("$_source"));
        },
        "useFormatMessage"
      ).local;
    } catch {}
    try {
      // threadAtoms exposes threadAtom(ref) (live unstripped projection) alongside quietThreadAtom(ref)
      threadAtoms = ctx.resolveImportedAlias(
        /entities-.*\.js$/,
        (local, text) => Boolean(text && text.includes(`${local}.threadAtom(`) && text.includes(`${local}.quietThreadAtom(`)),
        "threadAtoms"
      ).local;
    } catch {}
    try {
      // atomRegistry is the global Effect-Atom Registry (.get / .subscribe) provided to the app tree
      atomRegistry = ctx.resolveImportedAlias(
        /utils-.*\.js$/,
        (local, text) => Boolean(text && text.includes(`${local}.subscribe(`) && text.includes(`{value:${local}}`)),
        "atomRegistry"
      ).local;
    } catch {}
  }
  if (!useModelTraits) {
    const traitCalls = new Set([...source.matchAll(/=([A-Za-z_$][\w$]*)\([A-Za-z_$][\w$]*\.traits\)/g)].map(match => match[1]));
    if (traitCalls.size === 1) useModelTraits = [...traitCalls][0];
  }
  assert(useModelTraits, "Could not resolve useModelTraits hook in ThreadRouteView bundle");

  if (!threadAtoms) {
    threadAtoms = source.match(/\b([A-Za-z_$][\w$]*)\.quietThreadAtom\(/)?.[1]
      || importBindings("entities", { threadAtoms: "Q" }).threadAtoms;
  }
  if (!atomRegistry) {
    atomRegistry = source.match(/\b([A-Za-z_$][\w$]*)\.get\([A-Za-z_$][\w$]*\.quietThreadAtom\(/)?.[1]
      || importBindings("utils", { atomRegistry: "Mu" }).atomRegistry;
  }

  const paceLabels = reqMatch(/(?:\b(?:var|let|const)\s+|,)([A-Za-z_$][\w$]*)=\{ahead:[^{}]*?`Ahead of pace`[^{}]*?on:[^{}]*?`On pace`[^{}]*?under:[^{}]*?`Under pace`[^{}]*?\}/, "paceLabels");

  if (compiledMessages) {
    const compiledUsageLabel = hWFn.source.match(/([\w$]+)\(\{\$_hash:`[^`]+`,\$_tree:`Usage limits`\}\)/)?.[1];
    const useGtHook = compiledUsageLabel && hWFn.source.match(new RegExp(`(?:,|let\\s)${escapeRegex(compiledUsageLabel)}=([\\w$]+)\\(\\)`))?.[1];
    assert(useGtHook, "Could not resolve the compiled usage label translator (useGT)");
    const paceUse = source.match(new RegExp(`([A-Za-z_$][\\w$]*)\\(${escapeRegex(paceLabels)}\\[[A-Za-z_$][\\w$]*\\]\\)`));
    const paceFn = paceUse && findEnclosingFunction(source, paceUse.index, tokens);
    useI18n = paceFn?.source.match(new RegExp(`(?:,|let\\s)${escapeRegex(paceUse[1])}=([A-Za-z_$][\\w$]*)\\(\\)`))?.[1] || null;
    assert(useI18n, "Could not resolve the compiled message resolver hook (useMessages)");
    const compiledCatalog = {};
    for (const [text, context] of COMPILED_USAGE_MESSAGES) {
      const descriptor = extractCompiledMessage(source, text, context);
      if (descriptor) compiledCatalog[context ? `${context}\0${text}` : text] = descriptor;
    }
    useFormatMessage = `() => { const translate = ${useGtHook}(); const catalog = ${JSON.stringify(compiledCatalog)}; return (text, values) => { const params = values ?? {}; const key = params.$context ? params.$context + "\\0" + text : text; const entry = catalog[key]; if (entry) return translate(entry, params); const parts = text.split(/\\{([\\w]+)\\}/g).map((part, index) => index % 2 ? [part] : part).filter((part) => part !== ""); const tree = parts.length === 1 && typeof parts[0] === "string" ? parts[0] : parts; return translate(params.$context ? { $_tree: tree, context: params.$context } : { $_tree: tree }, params); }; }`;
  }
  const fallbackI18n = (!useI18n || !useFormatMessage)
    ? importBindings("utils", {
        ...(useI18n ? {} : { useI18n: "d_" }),
        ...(useFormatMessage ? {} : { useFormatMessage: "f_" }),
      })
    : {};

  const importedChunkEntries = ctx.asar && ctx.entry ? new Map(ctx.asar.entries.map((entry) => [entry.key, entry])) : null;
  const importedChunkTexts = new Map();
  const readImportedChunk = (key) => {
    if (importedChunkTexts.has(key)) return importedChunkTexts.get(key);
    const entry = importedChunkEntries?.get(key);
    const text = entry ? readEntryBuffer(ctx.asar, entry).toString("utf8") : "";
    importedChunkTexts.set(key, text);
    return text;
  };
  const modernAlias = (includes, label, predicate) => {
    const hints = Array.isArray(includes) ? includes : [includes];
    const candidates = [];
    const seen = new Set();
    for (const imp of imports) {
      if (!/^\.\/[^/]+\.js$/.test(imp.specifier)) continue;
      const key = resolveRelativeKey(ctx.entry.key, imp.specifier);
      if (!key || seen.has(key) || !importedChunkEntries?.has(key)) continue;
      seen.add(key);
      const text = readImportedChunk(key);
      if (hints.every((hint) => text.includes(hint))) candidates.push(key);
    }
    const matchExport = (local, _text, _export, decl) => predicate(decl(local) || "", decl, local);
    if (candidates.length === 1) {
      return ctx.ensureChunkImport(candidates[0], matchExport, "T3Usage" + label, label).local;
    }
    const matched = [];
    for (const key of candidates) {
      try {
        matched.push({
          key,
          local: ctx.ensureChunkImport(key, matchExport, "T3Usage" + label, label).local,
        });
      } catch {}
    }
    if (matched.length === 1) return matched[0].local;
    assert(matched.length === 0, `Ambiguous compiled chunk import for ${label}: ${matched.map((m) => m.key).join(", ")}`);
    return ctx.ensureChunkImport(
      { pathRegex: CLIENT_ASSETS_RE, includes: hints },
      matchExport,
      "T3Usage" + label,
      label
    ).local;
  };
  const canAttachEnvSelector = compiledMessages
    ? modernAlias(["peer-links:offered:"], "canAttachEnvSelector", d => d.includes("peer-links:offered:"))
    : importBindings("peerLinks", { canAttachEnvSelector: "t" }).canAttachEnvSelector;
  const canAttachEsc = escapeRegex(canAttachEnvSelector);
  const mMemoCanAttach = source.match(
    new RegExp(`([A-Za-z_$][\\w$]*)=${canAttachEsc}\\([^)]*\\)[^;]{0,80};\\s*(?:let|const|var)\\s+[A-Za-z_$][\\w$]*=([A-Za-z_$][\\w$]*)\\(\\1\\)`)
  );
  const mDirectCanAttach = !mMemoCanAttach && source.match(
    new RegExp(`\\b([A-Za-z_$][\\w$]*)\\(${canAttachEsc}\\([^)]*\\)\\)`)
  );
  const useStore = mMemoCanAttach?.[2] || mDirectCanAttach?.[1] || resolveSemanticOrFallback(
    utilsChunkSpec,
    (l, _t, _e, decl) => {
      const d = decl(l) || "";
      return (
        d.includes("useContext(") &&
        !d.includes("getInitialState") &&
        !d.includes(".getState(") &&
        /\?\s*[A-Za-z_$][\w$]*\([^,]+,[^,]+,[^)]+\)\s*:\s*[A-Za-z_$][\w$]*\([^,]+,[^)]+\)/.test(d)
      );
    },
    "T3UseStore",
    "utils",
    "Gu",
    "useStore"
  );

  let modernBindings;
  if (compiledMessages) {
    // Hosts up to 0.1.14 inline the preview atom lookup; 0.1.15 exports it as a (threadRef) hook.
    const inlinePreview = source.match(/let [\w$]+=([\w$]+)\([\w$]+\([\w$]+\)\),[\w$]+=[\w$]+=>\{let [\w$]+=[\w$]+\.sessions/)?.[1];
    let usePreviewState;
    if (inlinePreview) {
      const previewKey = reqMatch(new RegExp(`(?<![\\w$])${escapeRegex(inlinePreview)}\\(([\\w$]+)\\([\\w$]+\\)\\),[\\w$]+=[\\w$]+=>\\{let [\\w$]+=[\\w$]+\\.sessions`), "previewThreadKey");
      usePreviewState = "(thread) => " + useStore + "(" + inlinePreview + "(thread ? " + previewKey + "(thread) : null))";
    } else {
      usePreviewState = modernAlias(["preview:thread:"], "usePreviewState", (d, decl) => {
        const family = d.match(/^function [\w$]+\(([\w$]+)\)\{[^}]*\?([\w$]+)\([\w$]+\(\1\)\):/)?.[2];
        return Boolean(family && decl(family).includes("preview:thread:"));
      });
    }
    const popoverTrigger = modernAlias(["popover-trigger"], "PopoverTrigger", d => d.includes("popover-trigger"));
    const rightPanelStore = modernAlias(["pendingMaximizeThreadKey"], "rightPanelStore", (_d, decl, local) => followDecl(decl, local).includes("pendingMaximizeThreadKey"));
    const timestampSelector = reqMatch(/function\s+([\w$]+)\([\w$]+\)\{return\s+[\w$]+\.timestampFormat\}/, "timestampFormatSelector");
    const minuteNowFromHw = hWFn.source.match(/,([\w$]+)=([\w$]+)\(\),[\s\S]*?Date\.parse\(`\$\{\1\}:00Z`\)/)?.[2];
    const useMinuteNow = minuteNowFromHw || reqMatch(/[\w$]+=[\w$]+\(\),[\w$]+=([\w$]+)\(\),[^;]+;if\(.{0,500}let [\w$]+=Date\.parse\(/, "useMinuteNow");
    // 宿主的实例图标角标规则：同一 driver（ACP 还要同 agent）有两个及以上账号、或实例带强调色时显示首字母角标，
    // 文字由官方首字母算法生成并自动去重。运行时只转发这两个函数的结果给 ProviderIcon，不再自己算。
    // 解析不到时不注入（运行时不显示角标）；tests/verify.cjs 对 0.1.17+ 归档要求两项都解析成功。
    const optionalModernAlias = (includes, label, predicate) => {
      try {
        return modernAlias(includes, label, predicate);
      } catch {
        return undefined;
      }
    };
    const shouldShowInstanceBadge = optionalModernAlias(
      [".accentColor))return!0", "return!1}"],
      "shouldShowInstanceBadge",
      d => d.startsWith("function ") && d.length < 400 && /^function [\w$]+\(([\w$]+),[\w$]+\)\{if\([\w$]+\(\1\.accentColor\)\)return!0;/.test(d) && /\+\+[\w$]+>1\)return!0;return!1\}$/.test(d)
    );
    const getInstanceBadgeText = optionalModernAlias(
      ["Array.from(", ".entries()", "new Set(", ".instanceId===", ".displayName"],
      "getInstanceBadgeText",
      d => d.startsWith("function ") && d.length < 800 && /^function [\w$]+\(([\w$]+),[\w$]+\)\{let [\w$]+=[\w$]+\(\1\.displayName\)/.test(d) && d.includes("Array.from(") && d.includes(".entries()") && d.includes("new Set(") && /\.instanceId===[\w$]+\.instanceId\)return /.test(d)
    );
    modernBindings = {
      ...(shouldShowInstanceBadge ? { shouldShowInstanceBadge } : {}),
      ...(getInstanceBadgeText ? { getInstanceBadgeText } : {}),
      useLocale: modernAlias([".getLocale()"], "useLocale", d => /\?[\w$]+\.locale:[\w$]+\(\)\.getLocale\(\)/.test(d)),
      Tooltip: modernAlias(["actionsRef", "release(", "tooltip-trigger"], "Tooltip", (_d, decl, local) => isTooltipRoot(local, decl)),
      TooltipTrigger: modernAlias(["tooltip-trigger"], "TooltipTrigger", d => d.includes("tooltip-trigger")),
      TooltipPopup: modernAlias(["tooltip-popup"], "TooltipPopup", d => d.includes("tooltip-popup")),
      composerDraftStore: modernAlias(["getComposerDraft", "draftThreadsByThreadKey"], "composerDraftStore", (_d, decl, local) => {
        const d = followDecl(decl, local);
        return d.includes("getComposerDraft") && d.includes("draftThreadsByThreadKey");
      }),
      usePreviewState,
      makeThreadContext: modernAlias(["contextId:"], "makeThreadContext", d => /version:1,kind:[\x60"']thread[\x60"'],contextId:/.test(d)),
      makeEnvironmentContext: modernAlias(["contextId:"], "makeEnvironmentContext", d => /version:1,kind:[\x60"']environment[\x60"'],contextId:/.test(d)),
      getSelectChoices: modernAlias(["promptInjectedValues"], "getSelectChoices", d => d.includes(".options.filter(") && d.includes("promptInjectedValues?.includes")),
      ProviderIcon: modernAlias(["--provider-accent", "driverKind"], "ProviderIcon", d => d.includes("--provider-accent") && d.includes("driverKind")),
      resolveAccountLimits: modernAlias(["resetCredits", "usedPercent"], "resolveAccountLimits", d => d.includes(".instanceId===") && d.includes("resetCredits") && d.includes(".windows.length")),
      getWindowLeftPct: modernAlias(["resetCredits", "usedPercent"], "getWindowLeftPct", d => d.includes("Math.round(100-Math.max(0,Math.min(100,")),
      getWindowPace: modernAlias(["resetCredits", "usedPercent"], "getWindowPace", d => /return [\w$]+===null\?null:[\w$]+\([\w$]+\.usedPercent,[\w$]+\)/.test(d)),
      getWindowTimeLeft: modernAlias(["resetCredits", "usedPercent"], "getWindowTimeLeft", d => /Math\.round\(\(1-[\w$]+\)\*100\)/.test(d)),
      useSettingsSelector: reqMatch(new RegExp(`([\\w$]+)\\(${escapeRegex(timestampSelector)}\\)`), "useSettingsSelector"),
      useAllEnvironments: modernAlias([".identitiesAtom"], "useAllEnvironments", d => d.includes(".identitiesAtom")),
      useEnvironmentMachines: modernAlias([".machineByIdAtom"], "useEnvironmentMachines", d => /^function [\w$]+\(\)\{return [\w$]+\([\w$]+\.machineByIdAtom\)\}/.test(d)),
      useMinuteNow,
      formatDuration: modernAlias(["}d ", "}h ", "}m"], "formatDuration", d => ["days", "hours", "minutes"].every(unit => d.includes("${{" + unit + ":")) && d.includes("}d ") && d.includes("}m")),
      // 0.1.18 起第二个参数由翻译函数改为一组文案函数，这里按新签名包一层，运行时仍传翻译函数。
      getLimitsUnavailable: (() => {
        const local = modernAlias([".noLimitsReported()", ".needsUsageAccess()"], "getLimitsUnavailable", d => d.startsWith("function ") && d.includes(".needsUsageAccess()") && d.includes(".noLimitsReported()") && d.includes(".windows.length===0"));
        return "(limits, format) => " + local + "(limits, { needsUsageAccess: () => format(\"Allow usage access to show this agent's limits.\"), unsupported: () => format(\"This account has no subscription limits.\"), probeFailed: () => format(\"Could not read limits.\"), noLimitsReported: () => format(\"No limits reported.\") })";
      })(),
      formatTimestamp: modernAlias(["tomorrow at", "Date.now()"], "formatTimestamp", d => d.includes("tomorrow at") && d.includes("Date.now()")),
      Popover: reqMatch(new RegExp(`\\.jsxs\\)\\(([\\w$]+),\\{children:\\[\\(0,[\\w$]+\\.jsxs\\)\\(${escapeRegex(popoverTrigger)},\\{openOnHover:`), "Popover"),
      PopoverTrigger: popoverTrigger,
      PopoverPopup: modernAlias(["popover-backdrop"], "PopoverPopup", d => d.includes("popover-backdrop")),
      Link: modernAlias(["_asChild", "data-status"], "Link", d => d.includes("forwardRef") && d.includes("_asChild") && d.includes("data-status")),
      PlusIcon: modernAlias(["M5 12h14"], "PlusIcon", d => /[\x60"]plus[\x60"]/.test(d) && d.includes("M5 12h14")),
      rightPanelStore,
      getPanelState: reqMatch(new RegExp(`${escapeRegex(rightPanelStore)}\\.getState\\(\\),\\{surfaces:[\\w$]+\\}=([\\w$]+)\\(`), "getPanelState"),
      makePrReviewComment: modernAlias(["pr-reference:"], "makePrReviewComment", d => d.includes("pr-reference:")),
      basename: modernAlias(["lastIndexOf(`/`);return "], "basename", d => /^function [\w$]+\(([\w$]+)\)\{let ([\w$]+)=\1\.lastIndexOf\([\x60"]\/[\x60"]\);return \2===-1\?\1:\1\.slice\(\2\+1\)\}$/.test(d)),
      // 0.1.17 删除了读取全部 `threadShellsAtom` 的 hook，只剩 `(open)=>use(open===void 0||open?visibleThreadShellsAtom:EMPTY)`。
      useThreadShells: (() => {
        try {
          return modernAlias([".threadShellsAtom:"], "useThreadShells", d => d.startsWith("function ") && d.includes(".threadShellsAtom:"));
        } catch {
          return modernAlias(
            [".visibleThreadShellsAtom:"],
            "useThreadShells",
            d => /^function [\w$]+\(([\w$]+)\)\{return [\w$]+\(\1===void 0\|\|\1\?[\w$]+\.visibleThreadShellsAtom:[\w$]+\)\}/.test(d)
          );
        }
      })(),
      useSearchThreads: modernAlias([".projectIdsByEnvironment", ".titlesOnly", ".results("], "useSearchThreads", d => /^function [\w$]+\([\w$]+,[\w$]+,[\w$]+\)/.test(d) && d.includes(".projectIdsByEnvironment") && d.includes(".titlesOnly") && d.includes(".results(")),
      // The runtime passes one query object; 0.1.15 also exports a positional (environmentId, cwd, ...) variant.
      useFileSearch: modernAlias(["allowEmptyQuery:!0"], "useFileSearch", d => d.includes("allowEmptyQuery:!0") && /^function [\w$]+\([\w$]+(?:,[\w$]+)?\)\{/.test(d)),
      usePullRequestsQuery: reqMatch(/let [\w$]+=([\w$]+)\([\w$]+\),[\w$]+;[\w$]+:\{if\([\w$]+\?\.kind!==\x60pull-request\x60\|\|[\w$]+\.query\.length===0\)/, "usePullRequestsQuery"),
    };
  }

  const bindings = {
    React: reactVar, jsx: `${jsxVar}.jsx`, jsxs: `${jsxVar}.jsxs`, Fragment: `${jsxVar}.Fragment`,
    formatCompactTokens: wF, DetailsSection: KH, DetailsRow: SW, useModelTraits,
    threadAtoms, atomRegistry,
    isProviderReady: ctx.asar
      ? modernAlias([".isAvailable", "modelsRetained", "snapshot:"], "isProviderReady", isPickerEntryPredicate)
      : importBindings("utils", { isProviderReady: "rr" }).isProviderReady,
    ...(useI18n ? { useI18n } : {}),
    ...(useFormatMessage ? { useFormatMessage } : {}),
    ...fallbackI18n,
    ...(modernBindings || {
    useLocale: resolveSemanticOrFallback(utilsChunkSpec, (l, _t, _e, decl) => Boolean(decl(l)?.includes("getLocale()")), "T3UseLocale", "utils", "p_", "useLocale"),
    Tooltip: resolveSemanticOrFallback(utilsChunkSpec, (l, _t, _e, decl) => {
      const d = decl(l) || "";
      return d.includes("actionsRef") && d.includes("release(");
    }, "T3UrTooltip", "utils", "qr", "Tooltip"),
    TooltipTrigger: resolveSemanticOrFallback(utilsChunkSpec, (l, _t, _e, decl) => Boolean(decl(l)?.includes("tooltip-trigger")), "T3UrTooltipTrigger", "utils", "Zr", "TooltipTrigger"),
    TooltipPopup: resolveSemanticOrFallback(utilsChunkSpec, (l, _t, _e, decl) => Boolean(decl(l)?.includes("tooltip-popup")), "T3UrTooltipPopup", "utils", "Jr", "TooltipPopup"),
    composerDraftStore: resolveSemanticOrFallback(utilsChunkSpec, (l, _t, _e, decl) => {
      const d = followDecl(decl, l);
      return d.includes("getComposerDraft") && d.includes("draftThreadsByThreadKey");
    }, "T3ComposerDraftStore", "utils", "F", "composerDraftStore"),
    usePreviewState: resolveSemanticOrFallback(utilsChunkSpec, (l, text, _e, decl) => {
      const uVar = text.match(/([A-Za-z_$][\w$]*)=[A-Za-z_$][\w$]*\([A-Za-z_$][\w$]*=>[A-Za-z_$][\w$]*\([^)]*\)\.pipe\([^)]*`preview:thread:/)?.[1];
      if (!uVar) return false;
      const d = decl(l) || "";
      return d.includes(`${uVar}(`) && d.includes(".c)(") && !d.includes(".get(");
    }, "T3UsePreviewState", "utils", "ku", "usePreviewState"),
    makeThreadContext: resolveSemanticOrFallback(utilsChunkSpec, (l, _t, _e, decl) => {
      const d = decl(l) || "";
      return d.includes("kind:`thread`") && d.includes("version:1");
    }, "T3MakeThreadContext", "utils", "yn", "makeThreadContext"),
    makeEnvironmentContext: resolveSemanticOrFallback(utilsChunkSpec, (l, _t, _e, decl) => {
      const d = decl(l) || "";
      return d.includes("kind:`environment`") && d.includes("version:1");
    }, "T3MakeEnvironmentContext", "utils", "gt", "makeEnvironmentContext"),
    useStore,
    getSelectChoices: resolveSemanticOrFallback(utilsChunkSpec, (l, _t, _e, decl) => {
      const d = decl(l) || "";
      return d.includes(".options.filter(") && d.includes("promptInjectedValues?.includes");
    }, "T3GetSelectChoices", "utils", "lc", "getSelectChoices"),
    ProviderIcon: resolveSemanticOrFallback(mainChunkSpec, (l, _t, _e, decl) => {
      const d = decl(l) || "";
      return d.includes("--provider-accent") && d.includes("driverKind");
    }, "T3ProviderIcon", "main", "si", "ProviderIcon"),
    ...importBindings("runtime", {
      resolveAccountLimits: "_t", getWindowLeftPct: "Dt", getWindowPace: "wt", getWindowTimeLeft: "Tt",
    }),
    ...importBindings("useSettings", { useSettingsSelector: "x", useAllEnvironments: "N", useEnvironmentMachines: "P" }),
    ...importBindings("useNowMinute", { useMinuteNow: "t" }),
    ...importBindings("UsageLimits", { formatDuration: "c", getLimitsUnavailable: "l" }),
    ...importBindings("timestampFormat", { formatTimestamp: "f" }),
    ...importBindings("popover", { Popover: "t", PopoverTrigger: "o", PopoverPopup: "i" }),
    ...importBindings("link", { Link: "t" }),
    ...importBindings("plus", { PlusIcon: "t" }),
    ...importBindings("rightPanelStore", { rightPanelStore: "f", getPanelState: "d" }),
    ...importBindings("pullRequestDetail.logic", { makePrReviewComment: "p" }),
    ...importBindings("pierre-icons", { basename: "n" }),
    ...importBindings("entities", { useThreadShells: "U" }),
    ...importBindings("queries", { useSearchThreads: "s", useFileSearch: "n" }),
    ...importBindings("pullRequests", { usePullRequestsQuery: "f" }),
    }),
    ...machineLoadBindings,
    ...detailsProvidersBindings,
    useStore,
    canAttachEnvSelector,
    paceLabels,
    timestampFormatSelector: reqMatch(/function\s+([A-Za-z_$][\w$]*)\([A-Za-z_$][\w$]*\)\{return\s+[A-Za-z_$][\w$]*\.timestampFormat\}/, "timestampFormatSelector"),
    filterLinkedPrs: reqMatch(/function\s+([A-Za-z_$][\w$]*)\([A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*\)\{return\s+[A-Za-z_$][\w$]*\([A-Za-z_$][\w$]*\)\.flatMap\(.+?\.snapshot===null\?\[\]:/, "filterLinkedPrs"),
    findEffortTrait: reqMatch(/function\s+([A-Za-z_$][\w$]*)\([A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*\)\{let\{columnSelects:[A-Za-z_$][\w$]*,columnToggles:[A-Za-z_$][\w$]*\}=/, "findEffortTrait"),
    findSpeedTrait: reqMatch(/function\s+([A-Za-z_$][\w$]*)\([A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*\)\{let\s+[A-Za-z_$][\w$]*=[A-Za-z_$][\w$]*\.find\([A-Za-z_$][\w$]*=>[A-Za-z_$][\w$]*\.id===`serviceTier`\)/, "findSpeedTrait"),
  };
  const bridge = `/* ${MARKER} */
const {
  T3RingsCtxProvider, T3ComposerCtxProvider,
  T3DetailsUsageRingsMemo, T3DetailsContextRingMemo, T3DetailsMachineLoadRingsMemo,
  T3ComposerPlusMenu, T3ComposerPermissionsBtnMemo, T3ComposerQuotaRingMemo,
  T3ComposerContextRingMemo, T3UnifiedModelControlsMemo,
} = createUsageRingsRuntime({
${Object.entries(bindings).map(([name, binding]) => `  ${name}: ${binding},`).join("\n")}
});
`;
  return mountRuntime(patched, ctx, "usage-rings-ui", ["createUsageRingsRuntime"], bridge);
}

module.exports = {
  id: ID,
  name: NAME,
  marker: MARKER,
  legacyMarkers: LEGACY_MARKERS,
  targetRegex: THREAD_ROUTE.preferredRegex,
  targetSpec: THREAD_ROUTE,
  originalHash: ORIGINAL_HASH,
  knownHashes: KNOWN_HASHES,
  // 0.1.18 起宿主编译器把组件内的闭包外提为模块函数，先还原再匹配。
  restoreClosures: true,
  apply,
  t3PairUsageWindows,
  t3SelectPrimaryQuotaForModel,
  t3PromptHasToken,
  t3ThreadCtxKey,
  t3ReviewCommentPrNum,
  t3EnvCtxId,
  t3ModelActiveMs,
  t3TurnOutputRate,
  t3CreateSpeedTracker,
  t3UpdateSpeedTracker,
  t3ClassifySpeedTier,
  t3ResolveSpeedOptions,
};
