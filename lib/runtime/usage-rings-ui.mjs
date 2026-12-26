/**
 * Pure ES Module Runtime for T3 Code Usage Rings & Composer Enhancements.
 * Contains ZERO minified host variable names for cross-version resilience.
 */

// --- Pure Helper Functions ---

function t3ClassifyWindow(w) {
  const mins = Number.isFinite(w?.windowMinutes)
    ? w.windowMinutes
    : Number.isFinite(w?.windowDurationMinutes)
      ? w.windowDurationMinutes
      : Number.isFinite(w?.durationMinutes)
        ? w.durationMinutes
        : null;
  if (mins !== null) {
    if (mins <= 24 * 60) return "short";
    if (mins <= 14 * 24 * 60) return "long";
    return "month";
  }
  const text = `${w?.id || ""} ${w?.label || ""}`.toLowerCase();
  if (/(?:5[- ]?hour|\b5h\b|session|hourly|\b1[- ]?h(?:our)?\b|short)/.test(text)) return "short";
  if (/(?:weekly|7[- ]?day|\b7d\b|long)/.test(text)) return "long";
  if (/(?:monthly|30[- ]?day|\b30d\b)/.test(text)) return "month";
  return "unknown";
}

export function t3WindowShortTag(w, isZh = false) {
  const mins = Number.isFinite(w?.windowMinutes)
    ? w.windowMinutes
    : Number.isFinite(w?.windowDurationMinutes)
      ? w.windowDurationMinutes
      : Number.isFinite(w?.durationMinutes)
        ? w.durationMinutes
        : null;
  if (mins !== null && mins > 0) {
    if (mins % (24 * 60) === 0) return `${mins / (24 * 60)}d`;
    if (mins % 60 === 0) return `${mins / 60}h`;
    return `${mins}m`;
  }
  const text = `${w?.id || ""} ${w?.label || ""}`.toLowerCase();
  const hMatch = /\b(\d+)[- ]?h(?:ours?)?\b/.exec(text);
  if (hMatch) {
    const h = Number(hMatch[1]);
    return h === 24 ? "1d" : `${h}h`;
  }
  if (/\bhourly\b/.test(text)) return "1h";
  const dMatch = /\b(\d+)[- ]?d(?:ays?)?\b/.exec(text);
  if (dMatch) return `${Number(dMatch[1])}d`;
  if (/\bdaily\b/.test(text)) return "1d";
  if (/\bweekly\b/.test(text)) return "7d";
  if (/\bmonthly\b/.test(text)) return "30d";
  if (/\bsession\b/.test(text)) return isZh ? "会话" : "Session";
  if (/\bshort\b/.test(text)) return isZh ? "短期" : "Short";
  if (/\blong\b/.test(text)) return isZh ? "长期" : "Long";
  return "";
}

function t3BaseWindowName(label) {
  const cleaned = String(label || "")
    .replace(/\s*[·•\-–(]?\s*(?:\d+[- ]?hours?|\d+h|hourly|session|weekly|\d+[- ]?days?|\d+d|daily|monthly)\s*\)?/gi, "")
    .replace(/\s*[·•\-–]+\s*$/g, "")
    .replace(/^\s*[·•\-–]+\s*/g, "")
    .trim();
  const zh = typeof document !== "undefined" && /^zh/i.test(document.documentElement?.lang || (typeof navigator !== "undefined" ? navigator.language : "") || "");
  return cleaned || (zh ? "配额" : "Quota");
}

function quotaModelIds(window) {
  return Array.isArray(window.modelIds) ? window.modelIds.map((id) => String(id).trim().toLowerCase()) : [];
}

function quotaWindows(item) {
  return item.kind === "dual" ? [item.shortWindow, item.longWindow] : [item.window];
}

export function t3PairUsageWindows(windows, forSelectedModel = false) {
  const groups = new Map();
  for (const w of windows || []) {
    const base = t3BaseWindowName(w.label);
    if (!groups.has(base)) groups.set(base, []);
    groups.get(base).push(w);
  }
  const result = [];
  for (const [base, list] of groups) {
    const [a, b] = list;
    const ca = t3ClassifyWindow(a);
    const cb = b ? t3ClassifyWindow(b) : "unknown";
    const aModels = forSelectedModel ? [] : quotaModelIds(a);
    const bModels = !b || forSelectedModel ? [] : quotaModelIds(b);
    const sameModels = aModels.every((id) => bModels.includes(id)) && bModels.every((id) => aModels.includes(id));
    if (list.length === 2 && sameModels && ((ca === "short" && cb === "long") || (ca === "long" && cb === "short"))) {
      let shortW = a;
      let longW = b;
      if (ca === "long" && cb === "short") {
        shortW = b;
        longW = a;
      }
      result.push({ kind: "dual", key: `${shortW.id}:${longW.id}`, title: base, shortWindow: shortW, longWindow: longW });
    } else {
      for (const w of list) {
        result.push({ kind: "single", key: w.id, title: w.label || base, window: w });
      }
    }
  }
  return result;
}

export function t3SelectPrimaryQuotaForModel(windows, activeModel) {
  const model = String(activeModel ?? "").trim().toLowerCase();
  if (!model || !windows?.length) return null;
  const words = (text) => text.split(/[^a-z0-9]+/).filter(Boolean);
  const modelWords = words(model);
  const families = [
    /^(claude|opus|sonnet|haiku|3p)$/,
    /^(gpt|codex|openai|o1|o3|o4|3p)$/,
    /^(gemini|neon|argon|carbon|hydrogen|flash)$/,
  ];
  const modelFamilies = families.filter((family) => modelWords.some((word) => family.test(word)));
  const variant = /^(argon|neon|carbon|hydrogen|flash|opus|sonnet|haiku|spark|mini|nano|pro|ultra)$/;
  const priorities = new Map();
  for (const window of windows) {
    const assignedModels = quotaModelIds(window);
    if (assignedModels.length) {
      if (assignedModels.includes(model)) priorities.set(window, 4);
      continue;
    }
    const poolWords = words(`${window.label ?? ""} ${window.id ?? ""}`.toLowerCase());
    const poolFamilies = families.filter((family) => poolWords.some((word) => family.test(word)));
    const poolVariants = poolWords.filter((word) => variant.test(word));
    const matchesFamily = poolFamilies.some((family) => modelFamilies.includes(family));
    const matchesVariant = poolVariants.some((word) => modelWords.includes(word));
    if (poolFamilies.length && !matchesFamily || poolVariants.length && !matchesVariant) continue;
    priorities.set(window, matchesVariant ? 3 : matchesFamily ? 2 : 1);
  }

  let winners = [];
  let best = 0;
  for (const item of t3PairUsageWindows(priorities.keys(), true)) {
    const priority = Math.max(...quotaWindows(item).map((window) => priorities.get(window)));
    const score = 2 * priority + Number(item.kind === "dual");
    if (score > best) {
      best = score;
      winners = [item];
    } else if (score === best) {
      winners.push(item);
    }
  }
  if (winners.length <= 1) return winners[0] ?? null;
  const name = t3BaseWindowName(winners[0].title);
  if (!winners.every((item) => t3BaseWindowName(item.title) === name)) return null;
  return winners.find((item) => item.kind === "single" && t3ClassifyWindow(item.window) === "short")
    ?? winners.find((item) => item.kind === "single" && t3ClassifyWindow(item.window) === "long")
    ?? winners[0];
}

export function t3PromptHasToken(prompt, prefix, value) {
  if (!prompt || !value) return false;
  const needle = prefix + value;
  let idx = prompt.indexOf(needle);
  while (idx !== -1) {
    const prev = idx > 0 ? prompt[idx - 1] : "";
    const next = idx + needle.length < prompt.length ? prompt[idx + needle.length] : "";
    const prevOk = !prev || /\s|[(\[{,"']/.test(prev);
    const nextOk = !next || /\s|[)\]},;:"']/.test(next);
    if (prevOk && nextOk) return true;
    idx = prompt.indexOf(needle, idx + 1);
  }
  return false;
}

export function t3ThreadCtxKey(tc) {
  if (!tc) return "";
  const envId = tc.threadRef?.environmentId ?? tc.ref?.environmentId ?? tc.thread?.environmentId ?? tc.environmentId;
  const tid = tc.threadRef?.threadId ?? tc.ref?.threadId ?? tc.thread?.threadId ?? tc.threadId;
  if (envId && tid) return envId + ":" + tid;
  if (typeof tc.contextId === "string") {
    if (tc.contextId.startsWith("thread:")) return tc.contextId.slice(7);
    return tc.contextId;
  }
  return "";
}

export function t3ReviewCommentPrNum(rc) {
  if (!rc) return null;
  if (typeof rc.number === "number") return rc.number;
  if (typeof rc.prNumber === "number") return rc.prNumber;
  if (typeof rc.pullRequestNumber === "number") return rc.pullRequestNumber;
  if (typeof rc.pullRequest?.number === "number") return rc.pullRequest.number;
  if (typeof rc.url === "string") {
    const m = rc.url.match(/\/(?:pull|pulls|merge_requests)\/(\d+)/);
    if (m) return Number(m[1]);
  }
  return null;
}

export function t3EnvCtxId(ec) {
  if (!ec) return "";
  if (ec.environmentId) return ec.environmentId;
  if (ec.env?.environmentId) return ec.env.environmentId;
  if (typeof ec.contextId === "string") {
    const idx = ec.contextId.indexOf(":");
    return idx >= 0 ? ec.contextId.slice(idx + 1) : ec.contextId;
  }
  return "";
}

/**
 * Parse timestamps from T3 Code client projections.
 * Effect Schema DateTimeUtc decodes into `DateTime.Utc` objects with `.epochMilliseconds`
 * whose `.toString()` is `"DateTime.Utc(...)"` (which makes `Date.parse(obj)` return `NaN`).
 */
export function t3ParseTimestamp(v) {
  if (v == null) return NaN;
  if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  if (typeof v === "object") {
    if (typeof v.epochMilliseconds === "number" && Number.isFinite(v.epochMilliseconds)) return v.epochMilliseconds;
    if (typeof v.epochMillis === "number" && Number.isFinite(v.epochMillis)) return v.epochMillis;
    if (typeof v.getTime === "function") {
      const ms = v.getTime();
      return Number.isFinite(ms) ? ms : NaN;
    }
    if (typeof v.toJSON === "function") {
      const jsonVal = v.toJSON();
      if (typeof jsonVal === "string") return Date.parse(jsonVal);
      if (typeof jsonVal === "number" && Number.isFinite(jsonVal)) return jsonVal;
    }
    return NaN;
  }
  if (typeof v === "string") return Date.parse(v);
  return NaN;
}

/* Output speed. Providers report token counts per turn (and, for some, per model call) but no first-token
 * time, so every figure is "output tokens / time not spent in tools or waiting" and is shown with "≈".
 * Without reported counts nothing is shown: text-length estimates were off by up to 5x on real turns. */
const T3_RATE_MIN_ACTIVE_MS = 1000;
const T3_RATE_MIN_CALL_MS = 300;
const T3_RATE_BLOCKING_ITEMS = new Set([
  "command_execution", "dynamic_tool", "file_change", "web_search", "file_search", "subagent",
  "approval_request", "user_input_request", "secret_request", "compaction",
]);
const T3_RATE_MODEL_ITEMS = new Set([
  "reasoning", "assistant_message", "proposed_plan", "todo_list",
  "command_execution", "dynamic_tool", "file_change", "web_search", "file_search", "subagent",
]);

/**
 * Time inside [startMs, endMs] that was not blocked by a tool or by the user. A tool stops counting as
 * blocking once the model visibly produces something else, so background commands do not swallow the turn.
 */
export function t3ModelActiveMs(items, startMs, endMs) {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return 0;
  const modelStarts = [];
  for (const item of items) {
    if (!T3_RATE_MODEL_ITEMS.has(item?.type)) continue;
    const at = t3ParseTimestamp(item.startedAt);
    if (Number.isFinite(at)) modelStarts.push(at);
  }
  modelStarts.sort((a, b) => a - b);
  const blocked = [];
  for (const item of items) {
    if (!T3_RATE_BLOCKING_ITEMS.has(item?.type)) continue;
    const from = t3ParseTimestamp(item.startedAt);
    if (!Number.isFinite(from)) continue;
    let to = t3ParseTimestamp(item.completedAt);
    if (!Number.isFinite(to)) to = endMs;
    // Calls issued in the same batch start within a few hundred ms of each other.
    const next = modelStarts.find((at) => at > from + 500);
    if (next !== undefined && next < to) to = next;
    const a = Math.max(from, startMs);
    const b = Math.min(to, endMs);
    if (b > a) blocked.push([a, b]);
  }
  blocked.sort((a, b) => a[0] - b[0]);
  let total = 0;
  let covered = startMs;
  for (const [a, b] of blocked) {
    if (b <= covered) continue;
    total += b - Math.max(a, covered);
    covered = b;
  }
  return endMs - startMs - total;
}

/** Speed of one finished provider turn, or null when the data cannot support a figure. */
export function t3TurnOutputRate(turn, turnItems) {
  if (!turn?.id || !Array.isArray(turnItems)) return null;
  const items = turnItems.filter((item) => item?.providerTurnId === turn.id);
  if (items.length === 0) return null;
  const usage = turn.turnTokenUsage;
  // Subagent tokens are billed to the parent turn but generated on their own clock.
  if (usage?.usageStatus !== "complete" || usage.hasSubagents || !Number.isFinite(usage.outputTokens)) return null;
  const tokens = usage.outputTokens - (Number.isFinite(usage.otherUsage?.outputTokens) ? usage.otherUsage.outputTokens : 0);
  const ms = t3ModelActiveMs(items, t3ParseTimestamp(turn.startedAt), t3ParseTimestamp(turn.completedAt));
  return tokens > 0 && ms >= T3_RATE_MIN_ACTIVE_MS ? (tokens * 1000) / ms : null;
}

export function t3CreateSpeedTracker() {
  return { turnKey: null, lastAt: null, lastUsage: null, tokens: 0, ms: 0 };
}

/**
 * Speed of the running turn. `turn.tokenUsage` describes the latest model call, so calls are summed as they
 * arrive; a call whose starting point was not observed only sets the baseline for the next one.
 */
export function t3UpdateSpeedTracker(tracker, snapshot) {
  if (!snapshot) {
    Object.assign(tracker, t3CreateSpeedTracker());
    return null;
  }
  const { turn, turnKey, items } = snapshot;
  if (tracker.turnKey !== turnKey) Object.assign(tracker, t3CreateSpeedTracker(), { turnKey });
  const usage = turn.tokenUsage;
  const at = t3ParseTimestamp(usage?.updatedAt);
  const startMs = t3ParseTimestamp(turn.startedAt);
  if (Number.isFinite(usage?.outputTokens) && at >= startMs) {
    const signature = [usage.inputTokens, usage.cachedInputTokens, usage.outputTokens, usage.reasoningOutputTokens].join("|");
    if (signature !== tracker.lastUsage) {
      const toolFinished = items.some(
        (item) => T3_RATE_BLOCKING_ITEMS.has(item?.type) && t3ParseTimestamp(item.completedAt) < at
      );
      const from = tracker.lastAt ?? (toolFinished ? null : startMs);
      if (from !== null && usage.outputTokens > 0) {
        const ms = t3ModelActiveMs(items, from, at);
        if (ms >= T3_RATE_MIN_CALL_MS) {
          tracker.tokens += usage.outputTokens;
          tracker.ms += ms;
        }
      }
      tracker.lastAt = at;
      tracker.lastUsage = signature;
    }
  }
  if (tracker.ms < T3_RATE_MIN_ACTIVE_MS) return null;
  const streaming = items.some(
    (item) => (item?.type === "assistant_message" || item?.type === "reasoning") && item.streaming === true
  );
  return { value: (tracker.tokens * 1000) / tracker.ms, active: streaming, idle: !streaming };
}

/**
 * Classify a speed-tier option (or id/label string) into "standard", "fast", or "ultrafast".
 * Checks "ultrafast" before "fast" so substring /fast/ never shadows "ultrafast".
 */
export function t3ClassifySpeedTier(choice) {
  const id = typeof choice === "string" ? choice : String(choice?.id ?? "");
  const label = typeof choice === "string" ? choice : String(choice?.label ?? "");
  const normId = id.trim().toLowerCase();
  const normLabel = label.trim().toLowerCase();
  if (
    normId === "ultrafast" ||
    /\bultra[-_\s]?fast\b/i.test(normId) ||
    /\bultra[-_\s]?fast\b/i.test(normLabel) ||
    /极速/.test(normLabel)
  ) {
    return "ultrafast";
  }
  if (
    normId === "fast" ||
    normId === "priority" ||
    /\bfast\b/i.test(normId) ||
    /\bfast\b/i.test(normLabel) ||
    /快速/.test(normLabel)
  ) {
    return "fast";
  }
  return "standard";
}

/**
 * Normalize speed-tier options from either a `serviceTier` select descriptor
 * or a boolean `fastMode` toggle so 2-tier models stay 2-tier and 3-tier
 * models expose Standard / Fast / Ultrafast uniformly.
 */
export function t3ResolveSpeedOptions({ speedSelect, fastToggle, curSpeedVal, choices, isZh = false }) {
  const list = speedSelect && Array.isArray(choices) ? choices : [];
  if (speedSelect && list.length > 0) {
    return list.map((ch) => ({
      id: ch.id,
      label: ch.label || ch.id,
      tier: t3ClassifySpeedTier(ch),
      description: ch.description || null,
      boolValue: null,
      isSelected: ch.id === curSpeedVal,
    }));
  }
  if (fastToggle) {
    const isFast = fastToggle.currentValue === true;
    return [
      {
        id: "standard",
        label: isZh ? "标准" : "Standard",
        tier: "standard",
        description: null,
        boolValue: false,
        isSelected: !isFast,
      },
      {
        id: "fast",
        label: isZh ? "快速" : "Fast",
        tier: "fast",
        description: null,
        boolValue: true,
        isSelected: isFast,
      },
    ];
  }
  return [];
}

export function t3ApplyProviderOrder(entries, order) {
  const rank = new Map((order || []).map((id, i) => [id, i]));
  return entries
    .map((entry, i) => ({ entry, at: rank.get(entry.instanceId) ?? rank.size + i }))
    .sort((a, b) => a.at - b.at)
    .map((item) => item.entry);
}

export function t3MoveProvider(order, fromId, toId) {
  const from = order.indexOf(fromId);
  const to = order.indexOf(toId);
  if (from < 0 || to < 0 || from === to) return order;
  const next = order.slice();
  next.splice(from, 1);
  next.splice(to, 0, fromId);
  return next;
}

const T3_PROVIDER_ORDER_KEY = "t3e-provider-order";
const T3_RING_ACCENT = "var(--app-theme-accent, currentColor)";

function t3EnsureEnhancerStyles() {
  if (typeof document === "undefined" || !document.head) return;
  const styleId = "t3-enhancer-rings-style-v4";
  if (document.getElementById(styleId)) return;
  const elStyle = document.createElement("style");
  elStyle.id = styleId;
  elStyle.textContent = `
    /* 浮层统一规格：288px 宽、14px 圆角、8px 页边距；行与内嵌框 8px 圆角；字号 13 / 12，大数字 15 */
    [data-slot="popover-popup"]:has(.t3e-card),
    [data-slot="popover-popup"]:has(.t3e-plus-panel) {
      border-radius: 14px !important;
      padding: 0 !important;
    }
    [data-slot="popover-popup"]:has(.t3e-card)::before,
    [data-slot="popover-popup"]:has(.t3e-plus-panel)::before {
      border-radius: 14px !important;
    }
    [data-slot="popover-popup"]:has(.t3e-card) > [data-slot="popover-viewport"],
    [data-slot="popover-popup"]:has(.t3e-plus-panel) > [data-slot="popover-viewport"] {
      padding: 0 !important;
      --viewport-inline-padding: 0px !important;
    }
    .t3e-card {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: 288px;
      max-width: calc(100vw - 32px);
      padding: 8px;
      color: var(--foreground);
      font-size: 13px;
      line-height: 18px;
    }
    .t3e-card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-height: 24px;
      padding: 0 8px;
    }
    .t3e-card-title { margin: 0; font-size: 13px; line-height: 18px; font-weight: 600; color: var(--foreground); }
    .t3e-card-meta { font-size: 12px; line-height: 16px; color: var(--muted-foreground); }
    .t3e-card-section { padding-top: 8px; border-top: 1px solid var(--border); }
    .t3e-card-row { padding: 6px 8px; }

    /* 统一尺寸约定：底栏主圆钮 30px (+17px)、底栏胶囊 28px (圆角 8px)、模型触发器 32px、菜单与弹出图标 15px (1.35px 线宽) */
    .t3e-plus-btn {
      width: 30px;
      height: 30px;
      border: 0;
      border-radius: 9999px;
      background-color: transparent;
      box-shadow: none !important;
      color: var(--muted-foreground);
      transition: background-color 140ms ease, color 140ms ease, transform 110ms ease;
    }
    .t3e-plus-btn:hover {
      background-color: rgba(0, 0, 0, 0.06);
      color: var(--foreground);
      transform: scale(1.05);
    }
    .t3e-plus-btn[data-popup-open],
    .t3e-plus-btn:active {
      background-color: rgba(0, 0, 0, 0.095);
      color: var(--foreground);
    }
    .t3e-plus-btn:active {
      transform: scale(0.92);
    }
    .dark .t3e-plus-btn {
      background-color: transparent;
      color: var(--muted-foreground);
    }
    .dark .t3e-plus-btn:hover {
      background-color: rgba(255, 255, 255, 0.09);
      color: var(--foreground);
    }
    .dark .t3e-plus-btn[data-popup-open],
    .dark .t3e-plus-btn:active {
      background-color: rgba(255, 255, 255, 0.14);
      color: var(--foreground);
    }
    .t3e-plus-panel {
      display: flex;
      width: min(460px, calc(100vw - 32px));
      max-height: min(440px, 62dvh);
      flex-direction: column;
      color: var(--foreground);
    }
    .t3e-plus-search-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 16px;
      border-bottom: 1px solid var(--border);
    }
    .t3e-plus-search-icon {
      width: 14px !important;
      height: 14px !important;
      flex-shrink: 0;
      color: var(--muted-foreground);
      opacity: 0.72;
    }
    .t3e-plus-search-wrap .t3e-model-search {
      height: 28px;
      padding: 0 4px;
      border: 0 !important;
      background: transparent !important;
      box-shadow: none !important;
      font-size: 13px;
    }
    .t3e-plus-list {
      display: flex;
      flex: 1 1 auto;
      min-height: 0;
      flex-direction: column;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding: 8px;
      gap: 1px;
    }
    .t3e-plus-sec {
      padding: 8px 8px 4px;
      font-size: 12px;
      line-height: 16px;
      font-weight: 500;
      color: var(--muted-foreground);
    }
    .t3e-plus-sec:first-child {
      padding-top: 3px;
    }
    .t3e-plus-empty-hint {
      padding: 6px 8px;
      font-size: 13px;
      line-height: 18px;
      color: var(--muted-foreground);
      opacity: 0.78;
    }
    .t3e-plus-footer {
      display: flex;
      align-items: center;
      padding: 8px 16px;
      border-top: 1px solid var(--border);
      font-size: 12px;
      line-height: 16px;
      color: var(--muted-foreground);
      opacity: 0.85;
      user-select: none;
      flex-shrink: 0;
    }
    .t3e-row[data-active="true"] {
      background-color: rgba(0, 0, 0, 0.06);
    }
    .dark .t3e-row[data-active="true"] {
      background-color: rgba(255, 255, 255, 0.095);
    }
    .t3e-menu-row[data-active="true"] .t3e-menu-icon-slot {
      color: var(--foreground);
    }
    .t3e-plus-tag {
      flex-shrink: 0;
      font-size: 12px;
      line-height: 16px;
      color: var(--muted-foreground);
      opacity: 0.78;
    }
    .t3e-plus-btn svg,
    .t3e-plus-btn svg.lucide {
      width: 17px !important;
      height: 17px !important;
      stroke-width: 1.65px !important;
      flex-shrink: 0;
    }
    .t3e-plus-btn svg :is(path, line, circle, rect, polyline, polygon) {
      vector-effect: non-scaling-stroke !important;
    }

    /* 底栏胶囊控件：与 4 Neon High 按钮完全同款的 8px 圆角柔和灰底纹 */
    .t3e-pill {
      height: 28px;
      padding: 0 8px;
      border-radius: 8px;
      font-size: 13px;
      line-height: 1;
      color: var(--foreground);
      background-color: transparent;
      transition: background-color 140ms ease, color 140ms ease;
    }
    .t3e-pill:hover,
    .t3e-pill:focus-visible,
    .t3e-pill[data-popup-open] {
      background-color: rgba(0, 0, 0, 0.06);
      color: var(--foreground);
    }
    .t3e-pill:active {
      background-color: rgba(0, 0, 0, 0.095);
    }
    .dark .t3e-pill:hover,
    .dark .t3e-pill:focus-visible,
    .dark .t3e-pill[data-popup-open] {
      background-color: rgba(255, 255, 255, 0.095);
      color: var(--foreground);
    }
    .dark .t3e-pill:active {
      background-color: rgba(255, 255, 255, 0.14);
    }

    /* 菜单条目 & 右侧详情行：统一 8px 圆角柔和底纹 */
    .t3e-row {
      border-radius: 8px;
      background-color: transparent;
      text-decoration: none !important;
      transition: background-color 140ms ease, color 140ms ease, transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .t3e-row:active:not(:disabled) {
      transform: scale(0.985);
    }
    .t3e-row * {
      text-decoration: none !important;
    }
    .t3e-active-badge {
      padding: 1px 5px;
      border-radius: 9999px;
      font-size: 12px;
      line-height: 16px;
      font-weight: 500;
      background-color: var(--cx-accent-soft, color-mix(in srgb, var(--app-theme-accent, var(--ring, #3a83f7)) 14%, transparent));
      color: var(--cx-accent, var(--app-theme-accent, var(--ring, #3a83f7)));
    }
    .dark .t3e-active-badge {
      background-color: var(--cx-accent-soft, color-mix(in srgb, var(--primary, #60a5fa) 18%, transparent));
      color: var(--cx-accent, var(--primary, #60a5fa));
    }
    .t3e-row:hover,
    .t3e-row:focus-visible,
    .t3e-row[data-popup-open] {
      background-color: rgba(0, 0, 0, 0.06);
    }
    .t3e-row:active {
      background-color: rgba(0, 0, 0, 0.095);
    }
    .dark .t3e-row:hover,
    .dark .t3e-row:focus-visible,
    .dark .t3e-row[data-popup-open] {
      background-color: rgba(255, 255, 255, 0.095);
      color: var(--foreground);
    }
    .dark .t3e-row:active {
      background-color: rgba(255, 255, 255, 0.14);
    }

    /* 菜单内图标统一锁定：15px 尺寸 + 1.35px 等物理线宽 */
    .t3e-menu-row {
      min-height: 32px;
      padding: 6px 8px;
      gap: 8px;
    }
    .t3e-menu-icon-slot {
      width: 18px;
      height: 18px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: var(--muted-foreground);
      transition: color 140ms ease;
    }
    .t3e-menu-row:hover .t3e-menu-icon-slot {
      color: var(--foreground);
    }
    .t3e-menu-icon,
    .t3e-menu-icon-slot svg,
    .t3e-menu-icon-slot svg.lucide {
      width: 15px !important;
      height: 15px !important;
      stroke-width: 1.35px !important;
      stroke-linecap: round !important;
      stroke-linejoin: round !important;
      flex-shrink: 0;
    }
    .t3e-menu-icon-slot svg :is(path, circle, rect, line, polyline, polygon, ellipse) {
      vector-effect: non-scaling-stroke !important;
    }

    .t3e-detail-row {
      min-height: 48px;
      padding: 6px 10px;
      gap: 12px;
    }

    .t3e-text-125 {
      font-size: 13px;
      line-height: 18px;
    }
    .t3e-text-115 {
      font-size: 12px;
      line-height: 16px;
    }

    .t3e-context-card {
      --t3e-context-secondary: color-mix(in srgb, var(--muted-foreground) 82%, var(--foreground));
      max-height: min(500px, var(--available-height, calc(100vh - 32px)));
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    .t3e-context-title {
      margin: 0;
      padding: 3px 8px;
      font-size: 13px;
      font-weight: 600;
      line-height: 18px;
    }
    .t3e-context-meter {
      display: grid;
      gap: 8px;
      padding: 8px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: color-mix(in srgb, var(--muted) 68%, transparent);
    }
    .t3e-context-meter-head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      column-gap: 10px;
    }
    .t3e-context-meter-value {
      font-size: 15px;
      font-weight: 600;
      line-height: 20px;
      letter-spacing: 0;
      font-variant-numeric: tabular-nums;
    }
    .t3e-context-track {
      position: relative;
      height: 5px;
      overflow: hidden;
      border-radius: 99px;
      background: color-mix(in srgb, var(--muted-foreground) 22%, transparent);
    }
    .t3e-context-fill {
      height: 100%;
      border-radius: inherit;
    }
    .t3e-context-threshold { position: absolute; inset-block: 0; width: 1px; background: var(--foreground); opacity: .6; }
    .t3e-context-metrics {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
    }
    .t3e-context-metric {
      min-width: 0;
      display: grid;
      gap: 3px;
      padding: 8px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: color-mix(in srgb, var(--muted) 35%, transparent);
    }
    .t3e-context-label,
    .t3e-context-unit {
      color: var(--t3e-context-secondary);
      font-size: 12px;
      line-height: 16px;
    }
    .t3e-context-card > * { flex: none; }
    .t3e-context-metric-value {
      overflow-wrap: anywhere;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      font-size: 13px;
      line-height: 18px;
      letter-spacing: 0;
    }
    .t3e-context-unit { margin-inline-start: 3px; font-weight: 500; }
    .t3e-context-metric[data-missing="true"] .t3e-context-metric-value { color: var(--t3e-context-secondary); }
    .t3e-ctx-speed {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-variant-numeric: tabular-nums;
      color: var(--foreground);
    }
    .t3e-ctx-speed[data-idle="true"] {
      color: var(--muted-foreground);
    }
    .t3e-ctx-speed-dot {
      width: 5px;
      height: 5px;
      border-radius: 9999px;
      background-color: var(--cx-accent, var(--app-theme-accent, var(--ring, #3a83f7)));
      flex-shrink: 0;
    }
    .dark .t3e-ctx-speed-dot {
      background-color: var(--cx-accent, var(--primary, #60a5fa));
    }
    .t3e-context-section {
      display: grid;
      gap: 3px;
      padding: 8px 8px 0;
      border-top: 1px solid var(--border);
    }
    .t3e-context-section-label { font-size: 12px; font-weight: 600; color: var(--t3e-context-secondary); }
    .t3e-context-section .text-muted-foreground { color: var(--t3e-context-secondary); }

    /* ChatGPT 风格推理强度滑块 & Harness 快切样式 */
    .t3e-effort-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 4px;
    }
    .t3e-effort-title {
      color: var(--cx-accent, #0052a3);
    }
    .dark .t3e-effort-title {
      color: var(--cx-accent, #93c5fd);
    }
    .t3e-effort-heading {
      font-size: 15px;
      line-height: 20px;
    }
    .t3e-effort-switch-btn {
      display: flex;
      min-width: 116px;
      max-width: 168px;
      flex: 0 1 auto;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1px;
      padding: 2px 12px 4px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      cursor: pointer;
      outline: none !important;
      box-shadow: none !important;
      transition: background-color 140ms ease, transform 100ms ease;
    }
    .t3e-effort-switch-btn:hover {
      background-color: rgba(0, 0, 0, 0.055);
    }
    .t3e-effort-switch-btn:active {
      background-color: rgba(0, 0, 0, 0.09);
      transform: scale(0.965);
    }
    .dark .t3e-effort-switch-btn:hover {
      background-color: rgba(255, 255, 255, 0.09);
    }
    .dark .t3e-effort-switch-btn:active {
      background-color: rgba(255, 255, 255, 0.14);
      transform: scale(0.965);
    }
    .t3e-effort-switch-btn:focus:not(:focus-visible),
    .t3e-icon-btn:focus:not(:focus-visible),
    .t3e-speed-opt:focus:not(:focus-visible),
    .t3e-pill:focus:not(:focus-visible),
    .t3e-perm-btn:focus:not(:focus-visible),
    .t3e-perm-opt:focus:not(:focus-visible),
    .t3e-row:focus:not(:focus-visible),
    .t3e-harness-chip:focus:not(:focus-visible),
    .t3e-slider-track:focus:not(:focus-visible),
    .t3e-plus-btn:focus:not(:focus-visible) {
      outline: none !important;
      box-shadow: none !important;
    }
    .t3e-effort-switch-btn:focus-visible,
    .t3e-icon-btn:focus-visible,
    .t3e-pill:focus-visible,
    .t3e-perm-btn:focus-visible,
    .t3e-perm-opt:focus-visible,
    .t3e-row:focus-visible,
    .t3e-harness-chip:focus-visible,
    .t3e-slider-track:focus-visible,
    .t3e-plus-btn:focus-visible {
      outline: none !important;
      box-shadow: 0 0 0 2px var(--cx-accent-soft, color-mix(in srgb, var(--app-theme-accent, var(--ring, #3a83f7)) 28%, transparent)) !important;
    }
    .t3e-effort-model-sub {
      display: inline-flex;
      max-width: 100%;
      align-items: center;
      justify-content: center;
      gap: 2px;
      font-size: 12px;
      line-height: 16px;
      color: var(--muted-foreground);
      transition: color 140ms ease;
    }
    .t3e-effort-model-sub .t3e-chev {
      transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .t3e-effort-switch-btn:hover .t3e-effort-model-sub {
      color: var(--foreground);
    }
    .t3e-effort-switch-btn:hover .t3e-effort-model-sub .t3e-chev {
      transform: translateX(2px);
    }
    .t3e-effort-heading {
      color: #0052a3;
      transition: color 220ms ease;
    }
    .dark .t3e-effort-heading {
      color: #93c5fd;
    }
    .t3e-effort-card[data-tier="max"] .t3e-effort-heading {
      color: #7c3aed;
    }
    .dark .t3e-effort-card[data-tier="max"] .t3e-effort-heading {
      color: #c4b5fd;
    }
    .t3e-effort-card[data-tier="cosmic"] .t3e-effort-heading {
      color: #5b21b6;
    }
    .dark .t3e-effort-card[data-tier="cosmic"] .t3e-effort-heading {
      color: #d8b4fe;
    }
    .t3e-effort-warn-wrap {
      display: grid;
      grid-template-rows: 0fr;
      opacity: 0;
      margin: -6px 0;
      transition: grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease, margin 240ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .t3e-effort-warn-wrap[data-open="true"] {
      grid-template-rows: 1fr;
      opacity: 1;
      margin: -4px 0 0;
    }
    .t3e-effort-warn {
      overflow: hidden;
      text-align: center;
      font-size: 11.5px;
      line-height: 16px;
      color: var(--muted-foreground);
    }
    /* 24px 轨道配 28px 凸出纯白浮球与 28px 独立 ∞ 按钮 */
    .t3e-slider-row {
      position: relative;
      display: flex;
      align-items: center;
      gap: 8px;
      height: 28px;
      margin: 0 8px;
    }
    .t3e-slider-track {
      position: relative;
      flex: 1 1 auto;
      min-width: 0;
      height: 24px;
      border-radius: 12px;
      background-color: rgba(0, 0, 0, 0.09);
      box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.08);
      cursor: pointer;
      touch-action: none;
      user-select: none;
      overflow: visible;
      transition: background-color 140ms ease;
    }
    .t3e-slider-track:hover:not([aria-disabled="true"]) {
      background-color: rgba(0, 0, 0, 0.11);
    }
    .dark .t3e-slider-track {
      background-color: rgba(255, 255, 255, 0.13);
      box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.12);
    }
    .dark .t3e-slider-track:hover:not([aria-disabled="true"]) {
      background-color: rgba(255, 255, 255, 0.16);
    }
    .t3e-slider-fill {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      z-index: 1;
      overflow: hidden;
      border-radius: 12px 0 0 12px;
      background: #0285ff;
      pointer-events: none;
      transition: opacity 90ms ease;
    }
    .t3e-slider-fill[data-empty="true"] { opacity: 0; }
    /* 固定画布尺寸，填充长度交给外层裁切。缺少 WebGL 时保留同一层渐变。 */
    .t3e-slider-stars,
    .t3e-fast-motes {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
    }
    .t3e-slider-fill-ultra {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: var(--t3e-aurora-w, 100%);
      border-radius: inherit;
      pointer-events: none;
      --t3e-fill-tint: 0;
      background: linear-gradient(90deg, #3c6ffc, #924ff7 55%, #6a5ef9);
      isolation: isolate;
      opacity: 0;
      transition: opacity 150ms ease;
      overflow: hidden;
    }
    .t3e-slider-fill-ultra::before {
      content: "";
      position: absolute;
      inset: 0;
      background: linear-gradient(90deg, #3f226a 0% 20%, #532d8d 43%, #3f226a 65% 84%, #532d8d 100%);
      opacity: var(--t3e-fill-tint);
    }
    .t3e-aurora-canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
      mix-blend-mode: luminosity;
      opacity: calc(1 - 0.28 * var(--t3e-fill-tint));
      pointer-events: none;
    }
    .t3e-slider-stars {
      opacity: 0;
      transition: opacity 260ms ease;
      z-index: 3;
    }
    .t3e-slider-row[data-orbit-live="true"] .t3e-slider-stars,
    .t3e-slider-row:not([data-orbit-live="true"]) .t3e-orbit-canvas {
      display: none;
    }
    .t3e-star {
      position: absolute;
      width: var(--r, 2.5px);
      height: var(--r, 2.5px);
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.84);
      box-shadow: 0 0 5px rgba(255, 255, 255, 0.48);
      pointer-events: none;
      animation: t3e-star-wander var(--wd, 3.4s) ease-in-out var(--dl, 0s) infinite alternate, t3e-star-twinkle var(--td, 2.4s) ease-in-out var(--dl, 0s) infinite;
    }
    .t3e-orbit-canvas {
      position: absolute;
      left: 0;
      top: 50%;
      width: 100%;
      height: 24px;
      transform: translateY(-50%);
      pointer-events: none;
      z-index: 3;
      color: rgba(110, 115, 125, 0.52);
    }
    .dark .t3e-orbit-canvas {
      color: rgba(212, 212, 218, 0.52);
    }
    .t3e-fast-motes {
      overflow: hidden;
      z-index: 4;
    }
    .t3e-fast-mote-path {
      position: absolute;
      inset-inline: 0;
      height: 0;
      opacity: 0;
      will-change: transform;
      animation: t3e-fast-stream var(--fd, 1.6s) linear var(--fdel, 0s) infinite;
    }
    .t3e-fast-mote {
      position: absolute;
      left: 0;
      top: 0;
      width: var(--r, 2.6px);
      height: var(--r, 2.6px);
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.82);
      box-shadow: 0 0 5px rgba(255, 255, 255, 0.45);
      transform: translate(-50%, -50%) scale(var(--sc, 0.85));
    }
    .t3e-slider-track[data-warm="true"] .t3e-slider-stars {
      opacity: 0.56;
    }
    .t3e-slider-track[data-max="true"] .t3e-slider-fill-ultra,
    .t3e-slider-track[data-cosmic="true"] .t3e-slider-fill-ultra {
      opacity: 1;
    }
    .t3e-slider-track[data-reveal="true"] .t3e-slider-fill-ultra {
      mask-image: linear-gradient(90deg, transparent calc(50% - 120px), #000 50%);
      mask-size: 200% 100%;
      mask-position: 100% 0;
      animation: t3e-ultra-sweep 2s ease both;
    }
    .t3e-slider-track[data-max="true"] .t3e-slider-stars {
      opacity: 0.9;
    }
    .t3e-slider-track[data-cosmic="true"] .t3e-slider-stars {
      opacity: 1;
    }
    /* 白球自带 3px 扩展热区与悬停/按压 32/28 = 1.1429× 缩放 */
    .t3e-slider-thumb {
      position: absolute;
      top: 50%;
      width: 28px;
      height: 28px;
      border-radius: 9999px;
      background-color: #ffffff;
      border: 0.5px solid rgba(0, 0, 0, 0.16);
      box-shadow: 0 0 2px #0000001a;
      transform: translate(-50%, -50%) scale(1);
      transition: transform 150ms ease;
      pointer-events: auto;
      cursor: grab;
      z-index: 4;
    }
    .t3e-slider-thumb::before {
      content: "";
      position: absolute;
      inset: -3px;
      border-radius: 9999px;
    }
    .dark .t3e-slider-thumb {
      border-color: rgba(255, 255, 255, 0.22);
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.42);
    }
    .t3e-slider-track:not([aria-disabled="true"]) .t3e-slider-thumb:hover,
    .t3e-slider-track[data-pointer-down="true"] .t3e-slider-thumb,
    .t3e-slider-track[data-dragging="true"] .t3e-slider-thumb {
      transform: translate(-50%, -50%) scale(1.1429);
    }
    .t3e-slider-track[data-dragging="true"] .t3e-slider-thumb {
      cursor: grabbing;
    }
    /* 双圆实时 17 点液滴 Metaball SVG（与白球/∞圆钮共享同一轮廓与投影，零内部接缝） */
    .t3e-lenses-svg {
      position: absolute;
      right: 0;
      top: 50%;
      width: 28px;
      height: 28px;
      transform: translateY(-50%);
      overflow: visible;
      pointer-events: none;
      z-index: 4;
      fill: #ffffff;
      stroke: rgba(0, 0, 0, 0.16);
      stroke-width: 0.5px;
      --lift: 0;
      --shadow: rgba(0, 0, 0, 0.14);
      filter: drop-shadow(0 calc(1px * var(--lift)) calc(3px * var(--lift)) var(--shadow));
      opacity: 0;
    }
    .dark .t3e-lenses-svg {
      stroke: rgba(255, 255, 255, 0.24);
      --shadow: rgba(0, 0, 0, 0.44);
    }
    .t3e-slider-row[data-lenses="true"] .t3e-lenses-svg {
      opacity: 1;
    }
    .t3e-slider-row[data-lenses="true"] .t3e-slider-thumb {
      opacity: 0 !important;
      transition: none !important;
    }
    .t3e-slider-row[data-lenses="true"] .t3e-cosmic-btn {
      background-color: transparent !important;
      border-color: transparent !important;
      box-shadow: none !important;
      transition: color 120ms ease !important;
    }
    .t3e-cosmic-btn {
      position: relative;
      z-index: 5;
      flex: none;
      width: 28px;
      height: 28px;
      padding: 0;
      border-radius: 9999px;
      border: 0.5px solid rgba(0, 0, 0, 0.16);
      background-color: #ffffff;
      color: rgba(24, 24, 27, 0.6);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      touch-action: none;
      outline: none;
      transition: color 140ms linear;
    }
    .dark .t3e-cosmic-btn {
      border-color: rgba(255, 255, 255, 0.2);
      background-color: #ffffff;
      color: rgba(24, 24, 27, 0.68);
    }
    .t3e-cosmic-btn > svg { pointer-events: none; }
    .t3e-cosmic-btn[data-checked="true"],
    .dark .t3e-cosmic-btn[data-checked="true"] {
      border-color: transparent;
      background-color: transparent;
      color: #5b21b6;
    }
    .t3e-cosmic-btn:disabled { opacity: 0.42; cursor: not-allowed; }
    .t3e-infinity-ink {
      stroke: #5b21b6;
      stroke-dasharray: 100 100;
      stroke-dashoffset: 100;
      visibility: hidden;
    }
    /* Ultra 落点 16 粒双环柔光紫星点舒展爆散（z-index 位于白球下方，从纯白球边缘背后绽出） */
    .t3e-max-burst {
      display: none;
      position: absolute;
      left: calc(100% - 13px);
      top: 50%;
      width: 0;
      height: 0;
      pointer-events: none;
      z-index: 3;
    }
    .t3e-slider-track[data-burst="true"] .t3e-max-burst { display: block; }
    .t3e-max-spark {
      position: absolute;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #924ff7;
      animation: t3e-sparkle-out 620ms cubic-bezier(0.25, 1, 0.5, 1) var(--delay) both;
    }
    .t3e-max-spark:nth-child(4n+3) { background: #7859f8; }
    .t3e-max-spark:nth-child(4n+1):not(:first-child) { background: #6460fa; }
    @keyframes t3e-ultra-sweep {
      from { mask-position: 0 0; }
      to { mask-position: 100% 0; }
    }
    @keyframes t3e-sparkle-out {
      0% { opacity: 0; transform: translate(-50%, -50%) scale(0.25); }
      22% { opacity: 1; transform: translate(-50%, -50%) scale(1.28); }
      100% { opacity: 0; transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y))) scale(0.55); }
    }
    @keyframes t3e-star-twinkle {
      0%, 100% { opacity: var(--o, 0.78); }
      50% { opacity: calc(var(--o, 0.78) * 0.24); }
    }
    @keyframes t3e-star-wander {
      0% { transform: translate(-50%, -50%) translate(0px, 0px) scale(var(--sc, 0.85)); }
      50% { transform: translate(-50%, -50%) translate(var(--wx, 4px), var(--wy, -3px)) scale(calc(var(--sc, 0.85) * 1.16)); }
      100% { transform: translate(-50%, -50%) translate(calc(var(--wx, 4px) * -0.7), calc(var(--wy, -3px) * -0.8)) scale(calc(var(--sc, 0.85) * 0.78)); }
    }
    @keyframes t3e-fast-stream {
      0% { opacity: 0; transform: translateX(100%); }
      8% { opacity: var(--o, 0.8); transform: translateX(92%); }
      92% { opacity: var(--o, 0.8); transform: translateX(8%); }
      100% { opacity: 0; transform: translateX(0%); }
    }
    @keyframes t3e-eff-blur-in {
      0% { opacity: 0; filter: blur(4px); transform: scale(0.96); }
      100% { opacity: 1; filter: blur(0); transform: scale(1); }
    }
    @keyframes t3e-eff-blur-out {
      0% { opacity: 1; filter: blur(0); transform: scale(1); }
      100% { opacity: 0; filter: blur(4px); transform: scale(0.94); }
    }
    .t3e-eff-morph-wrap {
      position: relative;
      display: inline-grid;
      align-items: center;
      overflow: visible;
    }
    .t3e-eff-in {
      grid-area: 1 / 1;
      animation: t3e-eff-blur-in 190ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .t3e-eff-out {
      grid-area: 1 / 1;
      pointer-events: none;
      animation: t3e-eff-blur-out 160ms ease both;
    }
    @keyframes t3e-bolt-pop {
      0% { transform: scale(1) rotate(0deg); }
      38% { transform: scale(1.26) rotate(-10deg); }
      100% { transform: scale(1) rotate(0deg); }
    }
    @keyframes t3e-reset-spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(-360deg); }
    }
    .t3e-bolt-pop { animation: t3e-bolt-pop 280ms cubic-bezier(0.22, 1, 0.36, 1); }
    .t3e-reset-spin { animation: t3e-reset-spin 380ms cubic-bezier(0.22, 1, 0.36, 1); }
    .t3e-icon-btn:active:not(:disabled):not([aria-disabled="true"]) { transform: scale(0.88); }
    .t3e-icon-btn[data-dirty="false"] { opacity: 0.38; }
    .t3e-icon-btn[data-dirty="false"]:hover:not(:disabled):not([aria-disabled="true"]) { opacity: 0.78; }
    @media (prefers-reduced-motion: reduce) {
      .t3e-slider-fill-ultra,
      .t3e-star,
      .t3e-fast-mote-path,
      .t3e-max-spark,
      .t3e-eff-in,
      .t3e-eff-out,
      .t3e-bolt-pop,
      .t3e-reset-spin {
        animation: none !important;
      }
      .t3e-effort-warn-wrap,
      .t3e-slider-track,
      .t3e-slider-fill,
      .t3e-slider-fill-ultra,
      .t3e-slider-stars,
      .t3e-slider-thumb,
      .t3e-cosmic-btn {
        transition: none !important;
      }
    }
    .t3e-icon-btn {
      width: 30px;
      height: 30px;
      margin-top: 0;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background-color: transparent;
      color: var(--muted-foreground);
      transition: background-color 140ms ease, color 140ms ease, opacity 140ms ease, transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .t3e-icon-btn:hover:not(:disabled):not([aria-disabled="true"]) {
      background-color: rgba(0, 0, 0, 0.055);
      color: var(--foreground);
      transform: scale(1.06);
    }
    .dark .t3e-icon-btn {
      background-color: transparent;
    }
    .dark .t3e-icon-btn:hover:not(:disabled):not([aria-disabled="true"]) {
      background-color: rgba(255, 255, 255, 0.10);
      color: var(--foreground);
      transform: scale(1.06);
    }
    .t3e-icon-btn[data-active="true"] {
      background-color: transparent;
      color: var(--cx-accent, var(--app-theme-accent, var(--ring, #3a83f7)));
    }
    .t3e-icon-btn[data-active="true"]:hover:not(:disabled):not([aria-disabled="true"]) {
      background-color: var(--cx-accent-soft, color-mix(in srgb, var(--app-theme-accent, var(--ring, #3a83f7)) 14%, transparent));
      color: var(--cx-accent-hover, var(--primary, #1d4ed8));
    }
    .dark .t3e-icon-btn[data-active="true"] {
      background-color: transparent;
      color: var(--cx-accent, var(--primary, #60a5fa));
    }
    .dark .t3e-icon-btn[data-active="true"]:hover:not(:disabled):not([aria-disabled="true"]) {
      background-color: var(--cx-accent-soft, color-mix(in srgb, var(--primary, #60a5fa) 18%, transparent));
      color: var(--cx-accent-hover, var(--primary, #93c5fd));
    }
    .t3e-icon-btn[data-speed-tier="ultrafast"] {
      background-color: transparent;
      color: #7c3aed;
    }
    .t3e-icon-btn[data-speed-tier="ultrafast"]:hover:not(:disabled):not([aria-disabled="true"]) {
      background-color: rgba(124, 58, 237, 0.14);
      color: #6d28d9;
    }
    .dark .t3e-icon-btn[data-speed-tier="ultrafast"] {
      background-color: transparent;
      color: #a78bfa;
    }
    .dark .t3e-icon-btn[data-speed-tier="ultrafast"]:hover:not(:disabled):not([aria-disabled="true"]) {
      background-color: rgba(167, 139, 250, 0.18);
      color: #c4b5fd;
    }
    .t3e-fast-inline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-inline-end: -1px;
      color: var(--cx-accent, var(--app-theme-accent, var(--ring, #3a83f7)));
      flex-shrink: 0;
    }
    .dark .t3e-fast-inline {
      color: var(--cx-accent, var(--primary, #60a5fa));
    }
    .t3e-fast-inline[data-speed-tier="ultrafast"] {
      color: #7c3aed;
    }
    .dark .t3e-fast-inline[data-speed-tier="ultrafast"] {
      color: #a78bfa;
    }
    .t3e-mode-row {
      display: flex;
      width: 100%;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      border: 0;
      text-align: left;
      cursor: pointer;
    }
    .t3e-mode-row:disabled { opacity: 0.45; cursor: not-allowed; }
    .t3e-mode-text { display: flex; min-width: 0; flex-direction: column; }
    .t3e-mode-title { font-weight: 500; color: var(--foreground); }
    .t3e-switch {
      position: relative;
      flex: none;
      width: 30px;
      height: 18px;
      border-radius: 9999px;
      background: color-mix(in srgb, var(--muted-foreground) 30%, transparent);
      transition: background-color 140ms ease;
    }
    .t3e-switch::after {
      content: "";
      position: absolute;
      top: 2px;
      left: 2px;
      width: 14px;
      height: 14px;
      border-radius: 9999px;
      background: #fff;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
      transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1), width 120ms ease;
    }
    .t3e-mode-row:active:not(:disabled) .t3e-switch::after { width: 17px; }
    .t3e-mode-row[data-checked="true"]:active:not(:disabled) .t3e-switch::after { transform: translateX(9px); }
    .t3e-mode-row[data-checked="true"] .t3e-switch {
      background: var(--cx-accent, var(--app-theme-accent, var(--ring, #3a83f7)));
    }
    .t3e-mode-row[data-checked="true"] .t3e-switch::after { transform: translateX(12px); }
    .t3e-speed-group {
      display: flex;
      align-items: center;
      gap: 2px;
      margin: 0 8px;
      padding: 2px;
      border-radius: 8px;
      background-color: rgba(0, 0, 0, 0.055);
    }
    .dark .t3e-speed-group {
      background-color: rgba(255, 255, 255, 0.08);
    }
    .t3e-speed-opt {
      display: inline-flex;
      flex: 1 1 auto;
      min-width: 0;
      height: 25px;
      padding: 0 7px;
      border: 0;
      border-radius: 6px;
      align-items: center;
      justify-content: center;
      gap: 4px;
      background: transparent;
      color: var(--muted-foreground);
      font-size: 12px;
      font-weight: 500;
      line-height: 1;
      white-space: nowrap;
      cursor: pointer;
      outline: none !important;
      box-shadow: none !important;
      transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
    }
    /* Keep the compact speed group when the theme styles generic popover radios. */
    .t3e-speed-group [role="radio"].t3e-speed-opt {
      min-height: 0 !important;
      padding: 0 7px !important;
      gap: 4px !important;
      font-size: 12px !important;
      line-height: 1 !important;
    }
    .t3e-speed-opt:hover:not(:disabled) {
      color: var(--foreground);
    }
    .t3e-speed-opt[data-checked="true"] {
      background-color: var(--background);
      color: var(--foreground);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.05) !important;
    }
    .dark .t3e-speed-opt[data-checked="true"] {
      background-color: rgba(255, 255, 255, 0.14);
      color: var(--foreground);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.28) !important;
    }
    .t3e-speed-opt[data-speed-tier="fast"][data-checked="true"] {
      color: var(--cx-accent, var(--app-theme-accent, var(--ring, #3a83f7)));
      background-color: var(--cx-accent-soft, color-mix(in srgb, var(--app-theme-accent, var(--ring, #3a83f7)) 14%, var(--background)));
    }
    .dark .t3e-speed-opt[data-speed-tier="fast"][data-checked="true"] {
      color: var(--cx-accent, var(--primary, #60a5fa));
      background-color: var(--cx-accent-soft, color-mix(in srgb, var(--primary, #60a5fa) 20%, transparent));
    }
    .t3e-speed-opt[data-speed-tier="ultrafast"][data-checked="true"] {
      color: #7c3aed;
      background-color: rgba(124, 58, 237, 0.13);
    }
    .dark .t3e-speed-opt[data-speed-tier="ultrafast"][data-checked="true"] {
      color: #c4b5fd;
      background-color: rgba(167, 139, 250, 0.22);
    }
    .t3e-speed-opt:focus-visible {
      box-shadow: 0 0 0 2px var(--cx-accent-soft, color-mix(in srgb, var(--app-theme-accent, var(--ring, #3a83f7)) 28%, transparent)) !important;
    }
    .t3e-speed-opt:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .t3e-icon-btn:disabled,
    .t3e-icon-btn[aria-disabled="true"] {
      opacity: 0.38;
      cursor: not-allowed;
    }
    .t3e-icon-btn svg {
      flex-shrink: 0;
    }
    .t3e-icon-btn svg :is(path, circle, rect, line, polyline, polygon) {
      vector-effect: non-scaling-stroke !important;
    }
    .t3e-harness-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
    }
    .t3e-harness-chip {
      height: 32px;
      width: 100%;
      padding: 0 8px;
      gap: 8px;
      font-size: 13px;
      line-height: 18px;
      border-radius: 8px;
      border: 1px solid rgba(0, 0, 0, 0.06);
      background-color: rgba(0, 0, 0, 0.02);
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    .t3e-harness-chip:hover:not(:disabled) {
      background-color: rgba(0, 0, 0, 0.06);
      border-color: rgba(0, 0, 0, 0.10);
      color: var(--foreground);
    }
    .dark .t3e-harness-chip {
      border-color: rgba(255, 255, 255, 0.07);
      background-color: rgba(255, 255, 255, 0.03);
    }
    .dark .t3e-harness-chip:hover:not(:disabled) {
      background-color: rgba(255, 255, 255, 0.09);
      border-color: rgba(255, 255, 255, 0.14);
      color: var(--foreground);
    }
    .t3e-harness-chip[data-selected="true"] {
      background-color: var(--cx-accent-soft, color-mix(in srgb, var(--app-theme-accent, var(--ring, #3a83f7)) 14%, transparent));
      border-color: var(--cx-accent-border, color-mix(in srgb, var(--app-theme-accent, var(--ring, #3a83f7)) 36%, transparent));
      color: var(--foreground);
    }
    .dark .t3e-harness-chip[data-selected="true"] {
      background-color: var(--cx-accent-soft, color-mix(in srgb, var(--primary, #60a5fa) 18%, transparent));
      border-color: var(--cx-accent-border, color-mix(in srgb, var(--primary, #60a5fa) 42%, transparent));
      color: var(--foreground);
    }
    .t3e-harness-chip[draggable="true"]:active { cursor: grabbing; }
    .t3e-harness-chip[data-dragging="true"] { opacity: 0.45; }
    .t3e-harness-chip[data-drop="true"] {
      border-style: dashed;
      border-color: var(--cx-accent, var(--app-theme-accent, var(--ring, #3a83f7)));
    }
    .t3e-harness-chip:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }
    .t3e-model-trigger {
      height: 32px;
      padding: 0 11px;
      border-radius: 10px;
      max-width: 268px;
      gap: 6px;
      font-size: 13px;
      line-height: 18px;
    }
    .t3e-model-name {
      display: block;
      font-size: 13px;
      line-height: 18px;
    }
    .t3e-model-eff-sep {
      display: inline-flex;
      align-items: center;
      font-size: 13px;
      line-height: 18px;
      font-weight: 400;
      color: var(--muted-foreground);
      flex-shrink: 0;
      transition: color 200ms ease;
    }
    .t3e-model-eff-sep[data-max="true"] {
      color: #7c3aed;
      font-weight: 500;
    }
    .dark .t3e-model-eff-sep[data-max="true"] {
      color: #c4b5fd;
    }
    .t3e-model-eff-sep[data-cosmic="true"] {
      color: #5b21b6;
      font-weight: 500;
    }
    .dark .t3e-model-eff-sep[data-cosmic="true"] {
      color: #d8b4fe;
    }
    .t3e-perm-btn {
      display: inline-flex;
      height: 30px;
      flex-shrink: 0;
      align-items: center;
      gap: 5px;
      border: 0;
      border-radius: 999px;
      padding: 0 10px;
      background: transparent;
      color: var(--muted-foreground);
      font-size: 13px;
      line-height: 18px;
      font-weight: 400;
      cursor: pointer;
      outline: none;
      transition: background-color 140ms ease, color 140ms ease;
    }
    .t3e-perm-btn:hover,
    .t3e-perm-btn[data-popup-open] {
      background-color: rgba(0, 0, 0, 0.055);
      color: var(--foreground);
    }
    .dark .t3e-perm-btn:hover,
    .dark .t3e-perm-btn[data-popup-open] {
      background-color: rgba(255, 255, 255, 0.09);
      color: var(--foreground);
    }
    .t3e-perm-btn[data-full-access="true"] {
      color: #9a4e1c;
    }
    .dark .t3e-perm-btn[data-full-access="true"] {
      color: #f59e0b;
    }
    .t3e-perm-btn[data-full-access="true"]:hover,
    .t3e-perm-btn[data-full-access="true"][data-popup-open] {
      background-color: rgba(154, 78, 28, 0.09);
    }
    .dark .t3e-perm-btn[data-full-access="true"]:hover,
    .dark .t3e-perm-btn[data-full-access="true"][data-popup-open] {
      background-color: rgba(245, 158, 11, 0.14);
    }
    .t3e-perm-card {
      gap: 2px;
    }
    .t3e-perm-hdr {
      min-height: 24px;
      padding: 3px 8px;
      font-size: 13px;
      font-weight: 600;
      line-height: 18px;
      color: var(--foreground);
    }
    .t3e-perm-opt {
      display: flex;
      width: 100%;
      align-items: center;
      gap: 8px;
      padding: 6px 8px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      text-align: left;
      cursor: pointer;
      transition: background-color 130ms ease;
    }
    .t3e-perm-opt:hover:not(:disabled) {
      background-color: rgba(0, 0, 0, 0.05);
    }
    .dark .t3e-perm-opt:hover:not(:disabled) {
      background-color: rgba(255, 255, 255, 0.08);
    }
    .t3e-perm-opt:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }
    .t3e-perm-opt-icon {
      display: inline-flex;
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      color: var(--foreground);
      opacity: 0.85;
    }
    .t3e-perm-opt-body {
      display: flex;
      min-width: 0;
      flex: 1 1 auto;
      flex-direction: column;
      gap: 1px;
    }
    .t3e-perm-opt-title {
      font-size: 13px;
      line-height: 18px;
      font-weight: 500;
      color: var(--foreground);
    }
    .t3e-perm-opt-desc {
      font-size: 12px;
      line-height: 16px;
      color: var(--muted-foreground);
    }
    .t3e-perm-opt[data-danger="true"] .t3e-perm-opt-icon,
    .t3e-perm-opt[data-danger="true"] .t3e-perm-opt-title,
    .t3e-perm-opt[data-danger="true"] .t3e-perm-opt-desc,
    .t3e-perm-opt[data-danger="true"] .t3e-perm-check {
      color: #9a4e1c;
    }
    .dark .t3e-perm-opt[data-danger="true"] .t3e-perm-opt-icon,
    .dark .t3e-perm-opt[data-danger="true"] .t3e-perm-opt-title,
    .dark .t3e-perm-opt[data-danger="true"] .t3e-perm-opt-desc,
    .dark .t3e-perm-opt[data-danger="true"] .t3e-perm-check {
      color: #f59e0b;
    }
    .t3e-perm-check {
      width: 15px !important;
      height: 15px !important;
      flex-shrink: 0;
      color: var(--foreground);
    }
    [data-resting-block="mode"],
    [data-resting-block="permissions"],
    [data-composer-permissions-trigger]:not([data-t3e-own-perm="true"]) {
      display: none !important;
    }
    .t3e-model-search {
      height: 32px;
      width: 100%;
      padding: 0 8px;
      border-radius: 8px;
      border: 1px solid rgba(0, 0, 0, 0.10);
      background-color: rgba(0, 0, 0, 0.025);
      color: var(--foreground);
      font-size: 13px;
      outline: none;
      box-shadow: none;
      transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
    }
    .t3e-model-search:hover {
      border-color: rgba(0, 0, 0, 0.16);
    }
    .t3e-model-search:focus {
      border-color: var(--cx-accent-border, color-mix(in srgb, var(--app-theme-accent, var(--ring, #3a83f7)) 36%, transparent));
      background-color: var(--background);
      box-shadow: 0 0 0 2px var(--cx-accent-soft, color-mix(in srgb, var(--app-theme-accent, var(--ring, #3a83f7)) 14%, transparent));
    }
    .dark .t3e-model-search {
      border-color: rgba(255, 255, 255, 0.11);
      background-color: rgba(255, 255, 255, 0.04);
    }
    .dark .t3e-model-search:hover {
      border-color: rgba(255, 255, 255, 0.18);
    }
    .dark .t3e-model-search:focus {
      border-color: var(--cx-accent-border, color-mix(in srgb, var(--app-theme-accent, var(--ring, #60a5fa)) 42%, transparent));
      background-color: rgba(255, 255, 255, 0.06);
      box-shadow: 0 0 0 2px var(--cx-accent-soft, color-mix(in srgb, var(--app-theme-accent, var(--ring, #60a5fa)) 18%, transparent));
    }
    .t3e-model-list {
      max-height: 240px;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    .t3e-model-row {
      min-height: 32px;
      padding: 6px 8px;
      gap: 8px;
      font-size: 13px;
      line-height: 18px;
      color: var(--foreground);
    }
    .t3e-model-row[data-selected="true"] {
      background-color: rgba(0, 0, 0, 0.055);
    }
    .dark .t3e-model-row[data-selected="true"] {
      background-color: rgba(255, 255, 255, 0.09);
    }
    .t3e-glyph { flex-shrink: 0; }
    html body svg.lucide.t3e-chev { width: 12px !important; height: 12px !important; opacity: 0.7; transition: opacity 140ms ease; }
    .t3e-row:hover svg.lucide.t3e-chev { opacity: 1; }
    html body svg.lucide.t3e-arrow { width: 13px !important; height: 13px !important; }
    html body svg.lucide.t3e-check { width: 15px !important; height: 15px !important; color: var(--cx-accent, var(--app-theme-accent, var(--ring, #3a83f7))); }
    .dark svg.lucide.t3e-check { color: var(--cx-accent, var(--primary, #60a5fa)); }
    /* 面板开合也会缩窄输入框，按输入框自身宽度决定底栏布局。 */
    [data-chat-composer-form] { container: t3e-composer / inline-size; }
    .t3e-model-trigger { min-inline-size: 32px; }
    .t3e-model-name { min-inline-size: 0; }
    .t3e-effort-tick {
      position: absolute;
      top: 50%;
      z-index: 2;
      width: 4px;
      height: 4px;
      border-radius: 9999px;
      transform: translate(-50%, -50%) scale(1);
      pointer-events: auto;
      cursor: pointer;
      background: rgba(110, 115, 125, 0.45);
      transition: transform 120ms ease, background-color 160ms ease, filter 120ms ease, opacity 320ms ease-in-out 70ms;
    }
    .t3e-effort-tick::before {
      content: "";
      position: absolute;
      inset: -6px;
    }
    .t3e-effort-tick[data-filled="true"] {
      background: rgba(255, 255, 255, 0.3);
    }
    .t3e-slider-track:not([data-dragging="true"]):not([aria-disabled="true"]) .t3e-effort-tick:hover,
    .t3e-slider-track:not([data-dragging="true"]):not([aria-disabled="true"]) .t3e-effort-tick[data-hover="true"] {
      transform: translate(-50%, -50%) scale(2) !important;
      filter: brightness(0.84);
      background: rgba(100, 104, 112, 0.68);
    }
    .dark .t3e-slider-track:not([data-dragging="true"]):not([aria-disabled="true"]) .t3e-effort-tick:hover,
    .dark .t3e-slider-track:not([data-dragging="true"]):not([aria-disabled="true"]) .t3e-effort-tick[data-hover="true"] {
      background: rgba(220, 222, 228, 0.78);
      filter: none;
    }
    .t3e-slider-track:not([data-dragging="true"]):not([aria-disabled="true"]) .t3e-effort-tick[data-filled="true"]:hover,
    .t3e-slider-track:not([data-dragging="true"]):not([aria-disabled="true"]) .t3e-effort-tick[data-filled="true"][data-hover="true"] {
      background: rgba(255, 255, 255, 0.88) !important;
      filter: none;
    }
    .t3e-slider-row[data-orbit-live="true"] .t3e-effort-tick {
      visibility: hidden !important;
      pointer-events: none;
    }
    .t3e-slider-track[data-fast-mode="true"] .t3e-effort-tick[data-filled="true"] {
      opacity: 0;
      pointer-events: none;
      translate: -85px;
      transform: translate(-50%, -50%) scale(0.75);
      transition: transform 800ms cubic-bezier(.23, 1, .32, 1), translate 1150ms ease-in-out 50ms, opacity 500ms ease-in-out 700ms;
    }
    .t3e-slider-track:not([data-fast-mode="true"]) .t3e-effort-tick {
      transition-property: transform, background-color, filter, opacity, translate;
      transition-duration: 120ms, 160ms, 120ms, 320ms, 350ms;
    }
    .t3e-effort-tick[data-active="true"],
    .t3e-slider-track[data-max="true"] .t3e-effort-tick,
    .t3e-slider-track[data-cosmic="true"] .t3e-effort-tick {
      transform: translate(-50%, -50%) scale(0.75) !important;
      opacity: 0 !important;
      pointer-events: none;
    }
    .t3e-harness-quota {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 8px;
      padding: 6px 8px;
      border-radius: 8px;
      font-size: 12px;
      line-height: 16px;
      background: rgba(0, 0, 0, 0.035);
      border: 1px solid rgba(0, 0, 0, 0.06);
      font-variant-numeric: tabular-nums;
    }
    .dark .t3e-harness-quota {
      background: rgba(255, 255, 255, 0.045);
      border-color: rgba(255, 255, 255, 0.08);
    }
    .t3e-harness-quota-item {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
    }
    .t3e-model-quota {
      font-size: 12px;
      line-height: 16px;
      font-variant-numeric: tabular-nums;
      color: var(--muted-foreground);
      font-variant-numeric: tabular-nums;
    }
    [data-chat-composer-footer-controls]:has(> .t3e-model-trigger) {
      justify-content: safe flex-end;
    }
    /* 输入框不够宽时先收起速度（悬停面板里仍有），否则模型名会被挤成 0 宽。 */
    @container t3e-composer (width < 640px) {
      .t3e-ctx-speed,
      .t3e-ctx-speed-sep { display: none; }
    }
    @container t3e-composer (width < 496px) {
      .t3e-footer-left { margin-inline-end: 4px; gap: 4px; }
      [data-chat-composer-actions="right"] { gap: 4px; }
      .t3e-ctx-text { display: none; }
    }
    @container t3e-composer (width < 426px) {
      .t3e-context-trigger,
      .t3e-q-text,
      .t3e-eff-text,
      .t3e-permissions-label { display: none; }
      .t3e-footer-left > .t3e-pill,
      :is([data-chat-composer-footer-controls], [data-chat-composer-resting-controls]) > .t3e-pill {
        padding-inline: 4px;
        gap: 3px;
      }
      .t3e-model-trigger { min-inline-size: 28px; }
      :is([data-chat-composer-footer-controls], [data-chat-composer-resting-controls]) [data-composer-permissions-trigger] {
        padding-inline: 4px;
        gap: 3px;
      }
    }
    @container t3e-composer (width < 240px) {
      [data-chat-composer-footer]:has(> .t3e-footer-left) {
        flex-wrap: wrap;
        row-gap: 4px;
      }
      .t3e-footer-left + [data-chat-composer-actions="right"] {
        min-inline-size: min(100%, 146px);
      }
    }

    .t3e-model-row:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    /* 卡片视觉层：整卡圆角、大号数字、细圆角条、按供应商淡底；动效只用 transform / opacity */
    .t3e-card, .t3e-tile, .t3e-context-meter {
      --t3e-accent: var(--cx-accent, var(--app-theme-accent, var(--ring, #3a83f7)));
      --t3e-low: var(--destructive, #dc2626);
    }
    .dark .t3e-card, .dark .t3e-tile, .dark .t3e-context-meter { --t3e-accent: var(--cx-accent, var(--primary, #60a5fa)); }
    .t3e-card {
      gap: 10px;
      padding: 10px;
      transform-origin: bottom center;
      animation: t3e-card-pop 190ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .t3e-card.t3e-picker {
      animation: t3e-view-models 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .t3e-card.t3e-effort-card {
      animation: t3e-view-effort 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .t3e-pill:active,
    .t3e-perm-btn:active {
      transform: scale(0.965);
    }
    .t3e-pill,
    .t3e-perm-btn {
      transition: background-color 140ms ease, color 140ms ease, transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .t3e-quota-row .t3e-quota-ring {
      transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .t3e-quota-row:hover .t3e-quota-ring {
      transform: scale(1.06);
    }
    .t3e-quota-row:active .t3e-quota-ring {
      transform: scale(0.96);
    }
    .t3e-check,
    .t3e-perm-check {
      animation: t3e-check-pop 200ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .t3e-tile {
      --c: var(--t3e-accent);
      display: grid;
      gap: 8px;
      min-width: 0;
      padding: 12px;
      border-radius: 12px;
      background: color-mix(in srgb, var(--c) 10%, transparent);
      color: var(--foreground);
      text-decoration: none !important;
    }
    .t3e-tile[data-low="true"] { --c: var(--t3e-low); }
    a.t3e-quota-row:focus-visible, [data-t3e-tile]:focus-visible { outline: 2px solid color-mix(in srgb, var(--t3e-accent) 45%, transparent); outline-offset: 1px; }
    .t3e-num { font-size: 20px; line-height: 24px; font-weight: 650; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
    .t3e-tile[data-low="true"] .t3e-num { color: var(--t3e-low); }
    .t3e-quota-row { display: flex; align-items: center; gap: 12px; }
    .t3e-quota-ring { display: inline-flex; flex: none; width: 36px; justify-content: center; animation: t3e-quota-in 220ms ease-out; }
    .t3e-quota-title { min-width: 0; font-size: 13px; line-height: 18px; font-weight: 600; color: var(--foreground); }
    .t3e-quota-legend {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-width: 0;
      font-size: 12px;
      line-height: 18px;
      font-variant-numeric: tabular-nums;
    }
    .t3e-quota-left {
      display: inline-flex;
      flex: none;
      align-items: center;
      gap: 4px;
      color: var(--muted-foreground);
      white-space: nowrap;
    }
    .t3e-quota-dot { width: 6px; height: 6px; flex: none; border-radius: 9999px; }
    .t3e-quota-label { min-width: 24px; font-size: 12px; line-height: 18px; color: var(--muted-foreground); white-space: nowrap; }
    .t3e-quota-pct {
      font-size: 12px;
      line-height: 18px;
      font-weight: 600;
      color: var(--foreground);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .t3e-quota-reset {
      min-width: 0;
      font-size: 11.5px;
      line-height: 16px;
      color: var(--muted-foreground);
      text-align: right;
      font-variant-numeric: tabular-nums;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .t3e-detail-quota-line {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      font-size: 12px;
      line-height: 16px;
      color: var(--muted-foreground);
      font-variant-numeric: tabular-nums;
    }
    .t3e-detail-quota-item {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
      white-space: nowrap;
    }
    .t3e-detail-quota-pct {
      font-size: 12px;
      line-height: 16px;
      font-weight: 600;
      color: var(--foreground);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .t3e-detail-ctx-pct {
      font-size: 13px;
      line-height: 18px;
      font-weight: 600;
      color: var(--foreground);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    @keyframes t3e-quota-in { from { opacity: 0; transform: scale(0.86) rotate(-24deg); } to { opacity: 1; transform: none; } }
    .t3e-detail-tile.t3e-row { --c: var(--t3e-accent); display: flex; min-height: 56px; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--c) 10%, transparent); }
    .t3e-detail-tile .t3e-num { font-size: 17px; line-height: 20px; }

    .t3e-context-card .t3e-context-meter { border: 0; border-radius: 12px; padding: 12px; background: color-mix(in srgb, var(--t3e-accent) 10%, transparent); }
    .t3e-context-card .t3e-context-meter[data-low="true"] { background: color-mix(in srgb, var(--t3e-low) 12%, transparent); }
    .t3e-context-meter[data-low="true"] .t3e-context-meter-value { color: var(--t3e-low); }
    .t3e-context-card .t3e-context-meter-value { font-size: 26px; line-height: 30px; font-weight: 650; letter-spacing: -0.02em; }
    .t3e-context-card .t3e-context-metric { border: 0; border-radius: 10px; padding: 10px; }
    .t3e-context-card .t3e-context-metric-value { font-size: 17px; line-height: 22px; }

    /* 权限 / 思考深度 / 模型面板 */
    .t3e-perm-card { gap: 4px; }
    .t3e-perm-hdr { padding: 2px 8px 4px; }
    .t3e-card :is(.t3e-perm-opt, .t3e-model-row, .t3e-harness-chip) {
      position: relative;
      isolation: isolate;
      border-radius: 10px;
      transition: transform 140ms ease, opacity 140ms ease;
    }
    .t3e-card :is(.t3e-perm-opt, .t3e-model-row, .t3e-harness-chip)::before {
      content: "";
      position: absolute;
      inset: 0;
      z-index: -1;
      border-radius: inherit;
      background: color-mix(in srgb, var(--c, var(--t3e-accent)) 14%, transparent);
      opacity: 0;
      pointer-events: none;
      transition: opacity 140ms ease;
    }
    .t3e-card :is(.t3e-perm-opt, .t3e-model-row, .t3e-harness-chip)[data-selected="true"]::before { opacity: 1; }
    .t3e-card :is(.t3e-perm-opt, .t3e-model-row, .t3e-harness-chip):active:not(:disabled) { transform: scale(0.97); }
    .t3e-card .t3e-model-row[data-selected="true"] { background-color: transparent; }
    .t3e-card .t3e-perm-opt { padding: 8px; gap: 10px; }
    .t3e-card .t3e-perm-opt[data-danger="true"] { --c: #d97706; }
    .t3e-card .t3e-perm-opt-icon {
      width: 30px;
      height: 30px;
      border-radius: 9px;
      background: color-mix(in srgb, var(--muted-foreground) 12%, transparent);
      opacity: 1;
    }
    .t3e-card .t3e-perm-opt[data-selected="true"] .t3e-perm-opt-icon { background: color-mix(in srgb, var(--c, var(--t3e-accent)) 20%, transparent); }
    .t3e-card .t3e-perm-check { color: var(--c, var(--t3e-accent)); }
    .t3e-effort-card { gap: 14px; padding-bottom: 12px; }
    .t3e-card .t3e-effort-heading { font-size: 18px; line-height: 24px; }
    .t3e-card .t3e-speed-group { border-radius: 10px; padding: 3px; }
    .t3e-card .t3e-speed-opt { height: 28px; border-radius: 8px; transition: transform 140ms ease, opacity 140ms ease; }
    .t3e-card .t3e-speed-opt:active:not(:disabled) { transform: scale(0.94); }
    .t3e-card .t3e-harness-chip { --c: var(--t3e-accent); height: 46px; padding: 0 6px 0 8px; border-radius: 10px; animation: t3e-enter 140ms ease-out; }
    .t3e-card .t3e-harness-chip[data-selected="true"] { background-color: transparent; border-color: color-mix(in srgb, var(--c) 60%, transparent); }
    .t3e-chip-text { display: flex; min-width: 0; flex: 1; flex-direction: column; text-align: left; }
    .t3e-chip-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; line-height: 17px; color: var(--foreground); }
    .t3e-chip-sub { font-size: 11px; line-height: 14px; font-weight: 400; color: var(--muted-foreground); font-variant-numeric: tabular-nums; }
    .t3e-chip-sub[data-current="true"] { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; color: var(--foreground); }
    .t3e-chip-sub[data-current="true"]::before { content: ""; width: 6px; height: 6px; border-radius: 9999px; background: var(--c); }
    @keyframes t3e-enter { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
    @keyframes t3e-card-pop {
      from { opacity: 0; transform: translateY(6px) scale(0.96); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes t3e-view-models {
      from { opacity: 0; transform: translateY(5px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes t3e-view-effort {
      from { opacity: 0; transform: translateY(-4px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes t3e-check-pop {
      0% { opacity: 0; transform: scale(0.5); }
      65% { opacity: 1; transform: scale(1.14); }
      100% { opacity: 1; transform: scale(1); }
    }
    @media (prefers-reduced-motion: reduce) {
      .t3e-card, .t3e-card *, .t3e-card *::before, .t3e-tile, .t3e-quota-ring { animation: none !important; transition: none !important; }
    }
  `;
  if (typeof document.head.prepend === "function") document.head.prepend(elStyle);
  else if (typeof document.head.insertBefore === "function") document.head.insertBefore(elStyle, document.head.firstChild || null);
  else document.head.appendChild(elStyle);
}

// Ensure styles are injected if loaded in browser
if (typeof document !== "undefined") {
  t3EnsureEnhancerStyles();
}

// --- Factory function to create the usage rings runtime with host dependencies ---

export function createUsageRingsRuntime(host) {
  const {
    React,
    jsx,
    jsxs,
    Fragment,
    useI18n,
    useFormatMessage,
    useLocale,
    useMinuteNow,
    useSettingsSelector,
    timestampFormatSelector,
    formatCompactTokens,
    formatDuration,
    formatTimestamp,
    paceLabels,
    resolveAccountLimits,
    getLimitsUnavailable,
    getWindowLeftPct,
    getWindowPace,
    getWindowTimeLeft,
    DetailsSection,
    DetailsRow,
    Link,
    Tooltip,
    TooltipTrigger,
    TooltipPopup,
    Popover,
    PopoverTrigger,
    PopoverPopup,
    PlusIcon,
    ProviderIcon,
    composerDraftStore,
    rightPanelStore,
    getPanelState,
    usePreviewState,
    makeThreadContext,
    makeEnvironmentContext,
    makePrReviewComment,
    filterLinkedPrs,
    basename,
    useThreadShells,
    useSearchThreads,
    useFileSearch,
    usePullRequestsQuery,
    useAllEnvironments,
    useEnvironmentMachines,
    canAttachEnvSelector,
    useStore,
    threadAtoms,
    atomRegistry,
    useModelTraits,
    findEffortTrait,
    findSpeedTrait,
    getSelectChoices,
    isProviderReady,
    shouldShowInstanceBadge = null,
    getInstanceBadgeText = null,
    useAtomValue = null,
    liveHostResources = null,
    hostPressureAtom = null,
    connectionPresentationsAtom = null,
    worstHostPressure = null,
    formatHostBytes = null,
    detailsFilterProviders = null,
    detailsUseAtomValue = null,
    detailsProvidersAtom = null,
    detailsEmptyProviders = null,
    preventDefault = (e) => e?.preventDefault?.(),
  } = host;
  // The details* bindings above (all optional) mirror the 0.1.17 host usage-details lookup: that component
  // no longer receives `providers` as a prop and reads filter(useAtomValue(providersValueAtom(env)), cwd)
  // itself. Older hosts still pass `props.providers`, so T3DetailsUsageRings prefers the prop when present.
  // Keep comments out of the destructuring: tests/verify.cjs parses it to check the generated bridge.

  t3EnsureEnhancerStyles();

  const { createContext, memo, useMemo, useCallback, useState, useRef, useContext, useEffect } = React;
  const useIsoLayoutEffect = typeof React.useLayoutEffect === "function" ? React.useLayoutEffect : useEffect;
  const t3Memo = (fn) => (typeof memo === "function" ? memo(fn) : fn);
  let t3NextResetSeq = 0;

  const T3RingsCtx = createContext(null);
  const T3ContextWindowCtx = createContext(null);
  const T3ThreadStatsCtx = createContext(null);
  const T3LiveSpeedCtx = createContext(null);
  const T3ComposerCtx = createContext(null);

  const T3_RUNNING_STATUSES = new Set(["running", "pending", "in_progress", "streaming", "queued"]);
  const T3_SPEED_STAT_INTERVAL_MS = 1000;

  function t3IsRunningStatus(status) {
    return typeof status === "string" && T3_RUNNING_STATUSES.has(status.trim().toLowerCase());
  }

  function t3SameSpeedOutput(a, b) {
    if (a === b) return true;
    if (!a || !b) return false;
    return a.idle === b.idle && a.active === b.active && Math.round(a.value * 10) === Math.round(b.value * 10);
  }

  function t3CollectLiveTurnOutput(providerTurns, activeProviderThreadId, turnItems) {
    if (!Array.isArray(providerTurns) || providerTurns.length === 0) return null;
    const isRunning = (turn) => turn && !turn.promptDropped && t3IsRunningStatus(turn.status);
    const turn =
      providerTurns.findLast(
        (item) => isRunning(item) && (activeProviderThreadId == null || item.providerThreadId === activeProviderThreadId)
      ) ?? providerTurns.findLast(isRunning);
    if (!turn?.id) return null;
    const items = Array.isArray(turnItems) ? turnItems.filter((item) => item?.providerTurnId === turn.id) : [];
    return { turn, turnKey: turn.id, items };
  }

  const T3RingsCtxProvider = t3Memo(function T3RingsCtxProvider({
    threadRef,
    providerInstanceId,
    providers,
    sources,
    contextWindow,
    activeModel,
    runs,
    messages,
    turnItems,
    providerTurns,
    activeProviderThreadId,
    children,
  }) {
    const threadEnvId = threadRef?.environmentId ?? null;
    const threadId = threadRef?.threadId ?? null;
    const hasLiveAtom = Boolean(
      threadEnvId &&
      threadId &&
      threadAtoms &&
      typeof threadAtoms.threadAtom === "function" &&
      atomRegistry &&
      typeof atomRegistry.subscribe === "function"
    );
    const threadKey = hasLiveAtom ? `${threadEnvId}\0${threadId}` : null;
    const [speedCtrl] = useState(() => ({
      tracker: t3CreateSpeedTracker(),
      lastSnapshot: null,
      lastEmitted: null,
      lastEmitAt: 0,
      throttleTimer: null,
    }));
    const [atomSpeedState, setAtomSpeedState] = useState(null);
    const getLiveProjection = useCallback(() => {
      if (!hasLiveAtom || typeof atomRegistry.get !== "function") return null;
      try {
        return atomRegistry.get(threadAtoms.threadAtom({ environmentId: threadEnvId, threadId }))?.projection ?? null;
      } catch {
        return null;
      }
    }, [hasLiveAtom, threadEnvId, threadId]);
    const threadStats = useMemo(
      () => ({ runs, messages, turnItems, providerTurns, activeProviderThreadId, hasLiveAtom, getLiveProjection }),
      [runs, messages, turnItems, providerTurns, activeProviderThreadId, hasLiveAtom, getLiveProjection]
    );
    const fallbackSnapshot = useMemo(
      () => (hasLiveAtom ? null : t3CollectLiveTurnOutput(providerTurns, activeProviderThreadId, turnItems)),
      [hasLiveAtom, providerTurns, activeProviderThreadId, turnItems]
    );
    const fallbackLiveSpeed = useMemo(
      () => (hasLiveAtom ? null : t3UpdateSpeedTracker(speedCtrl.tracker, fallbackSnapshot)),
      [hasLiveAtom, speedCtrl, fallbackSnapshot]
    );
    useEffect(() => {
      if (!hasLiveAtom) return undefined;
      let active = true;
      let unsubscribe = null;
      const clearTimers = () => {
        if (speedCtrl.throttleTimer !== null) {
          if (typeof clearTimeout === "function") clearTimeout(speedCtrl.throttleTimer);
          speedCtrl.throttleTimer = null;
        }
      };
      const resetTracker = () => {
        Object.assign(speedCtrl.tracker, t3CreateSpeedTracker());
        speedCtrl.lastSnapshot = null;
      };
      const commitSpeed = (nextSpeed, nowMs) => {
        if (!active) return;
        if (!nextSpeed) {
          clearTimers();
          speedCtrl.lastEmitted = null;
          speedCtrl.lastEmitAt = nowMs;
          setAtomSpeedState((prev) => (prev === null ? prev : null));
          return;
        }
        if (!t3SameSpeedOutput(speedCtrl.lastEmitted, nextSpeed)) {
          speedCtrl.lastEmitted = nextSpeed;
          speedCtrl.lastEmitAt = nowMs;
          setAtomSpeedState({ key: threadKey, speed: nextSpeed });
        }
      };
      const emitSpeed = (nextSpeed, nowMs) => {
        if (!active) return;
        if (!nextSpeed) {
          commitSpeed(null, nowMs);
          return;
        }
        const prev = speedCtrl.lastEmitted;
        const transition = prev === null || prev.idle !== nextSpeed.idle;
        const elapsed = nowMs - speedCtrl.lastEmitAt;
        if (transition || elapsed >= T3_SPEED_STAT_INTERVAL_MS || typeof setTimeout !== "function") {
          if (speedCtrl.throttleTimer !== null) {
            if (typeof clearTimeout === "function") clearTimeout(speedCtrl.throttleTimer);
            speedCtrl.throttleTimer = null;
          }
          commitSpeed(nextSpeed, nowMs);
        } else if (speedCtrl.throttleTimer === null) {
          const waitMs = Math.max(50, T3_SPEED_STAT_INTERVAL_MS - elapsed);
          const timer = setTimeout(() => {
            speedCtrl.throttleTimer = null;
            if (!active) return;
            const flushNow = Date.now();
            const latest = t3UpdateSpeedTracker(speedCtrl.tracker, speedCtrl.lastSnapshot);
            commitSpeed(latest, flushNow);
          }, waitMs);
          if (timer && typeof timer.unref === "function") timer.unref();
          speedCtrl.throttleTimer = timer;
        }
      };
      const handleLiveThread = (atomValue) => {
        if (!active) return;
        const proj = atomValue?.projection ?? null;
        const snapshot = proj
          ? t3CollectLiveTurnOutput(
              proj.providerTurns,
              proj.thread?.activeProviderThreadId ?? null,
              proj.turnItems
            )
          : null;
        speedCtrl.lastSnapshot = snapshot;
        const nowMs = Date.now();
        const nextSpeed = t3UpdateSpeedTracker(speedCtrl.tracker, snapshot);
        emitSpeed(nextSpeed, nowMs);
      };
      resetTracker();
      speedCtrl.lastEmitted = null;
      speedCtrl.lastEmitAt = 0;
      try {
        const atom = threadAtoms.threadAtom({ environmentId: threadEnvId, threadId });
        unsubscribe = atomRegistry.subscribe(atom, handleLiveThread, { immediate: true });
      } catch {}
      return () => {
        active = false;
        clearTimers();
        try {
          if (typeof unsubscribe === "function") unsubscribe();
        } catch {}
        resetTracker();
        speedCtrl.lastEmitted = null;
      };
    }, [hasLiveAtom, threadEnvId, threadId, threadKey, speedCtrl]);
    const liveSpeed = hasLiveAtom
      ? (atomSpeedState && atomSpeedState.key === threadKey ? atomSpeedState.speed : null)
      : fallbackLiveSpeed;
    const value = useMemo(
      () => ({ providerInstanceId, providers, sources, activeModel }),
      [providerInstanceId, providers, sources, activeModel]
    );
    return jsx(T3RingsCtx.Provider, {
      value,
      children: jsx(T3ContextWindowCtx.Provider, {
        value: contextWindow,
        children: jsx(T3ThreadStatsCtx.Provider, {
          value: threadStats,
          children: jsx(T3LiveSpeedCtx.Provider, { value: liveSpeed, children }),
        }),
      }),
    });
  });

  const T3ComposerCtxProvider = t3Memo(function T3ComposerCtxProvider({
    canAttach,
    addComposerAttachments,
    focusComposer,
    composerRef,
    insertText,
    runtimeMode,
    runtimeModeOptions,
    onRuntimeModeChange,
    composerDraftTarget,
    environmentId,
    routeThreadRef,
    gitCwd,
    pullRequestProjectId,
    activeThreadId,
    linkedEnvironments,
    skills,
    pullRequests,
    children,
  }) {
    const focusAtEnd = useCallback(() => composerRef?.current?.focusAtEnd(), [composerRef]);
    const value = useMemo(
      () => ({
        canAttach,
        addComposerAttachments,
        focusComposer,
        focusAtEnd,
        insertText,
        runtimeMode,
        runtimeModeOptions,
        onRuntimeModeChange,
        composerDraftTarget,
        environmentId,
        routeThreadRef,
        gitCwd,
        pullRequestProjectId,
        activeThreadId,
        linkedEnvironments,
        skills,
        pullRequests,
      }),
      [
        canAttach,
        addComposerAttachments,
        focusComposer,
        focusAtEnd,
        insertText,
        runtimeMode,
        runtimeModeOptions,
        onRuntimeModeChange,
        composerDraftTarget,
        environmentId,
        routeThreadRef,
        gitCwd,
        pullRequestProjectId,
        activeThreadId,
        linkedEnvironments,
        skills,
        pullRequests,
      ]
    );
    return jsx(T3ComposerCtx.Provider, { value, children });
  });

  function t3QuotaColor(pct, isOuter) {
    if (pct <= 10) return "#DC2626";
    if (pct <= 20) return "#D97706";
    return isOuter ? "#D4714E" : "#2F855A";
  }

  function t3ContextColor(pct) {
    if (pct > 85) return "#DC2626";
    if (pct >= 75) return "#D97706";
    return "currentColor";
  }

  const T3_LOW_LEFT_PCT = 15;
  // One tint per provider so accounts of the same driver read as a group; a user-set account colour wins.
  function t3ProviderTint(entry) {
    if (entry?.accentColor) return entry.accentColor;
    const kind = String(entry?.driverKind ?? entry?.driver ?? "");
    return /codex/i.test(kind) ? "#10a37f" : /antigravity/i.test(kind) ? "#7c6fd6" : /claude/i.test(kind) ? "#d97757" : null;
  }

  // One quota pool for the composer popover: compact concentric rings (outer 7d, inner 5h) beside the title
  // and balanced flex legend rows (left: dot + label + %; right: reset countdown).
  function t3QuotaRow({ item, badge = null, now, fmtFn, isZh }) {
    const dual = item.kind === "dual";
    const shortWindow = dual ? item.shortWindow : item.window;
    const pct = getWindowLeftPct(shortWindow);
    const color = t3QuotaColor(pct, false);
    const renderReset = (window) => {
      const resetMs = t3ParseTimestamp(window.resetsAt);
      const duration = resetMs > now ? formatDuration(resetMs - now, fmtFn) : null;
      return duration ? jsx("span", {
        className: "t3e-card-meta t3e-quota-reset",
        children: isZh ? `${duration}后重置` : `Resets in ${duration}`,
      }) : null;
    };
    const renderPct = (value, tone) => jsx("span", {
      className: "t3e-quota-pct",
      style: value <= 20 ? { color: tone } : undefined,
      children: `${value}%`,
    });
    const renderWindow = (window, value, tone, key) => {
      const tag = t3WindowShortTag(window, isZh);
      return jsxs("div", {
        className: "t3e-quota-legend",
        children: [
          jsxs("span", {
            className: "t3e-quota-left",
            children: [
              jsx("span", { className: "t3e-quota-dot", "aria-hidden": true, style: { backgroundColor: tone } }),
              tag ? jsx("span", { className: "t3e-quota-label", children: tag }) : null,
              renderPct(value, tone),
            ],
          }),
          renderReset(window),
        ],
      }, key);
    };
    const title = jsx("span", { className: "t3e-quota-title truncate", children: item.title });
    let ring, details;
    if (dual) {
      const weekPct = getWindowLeftPct(item.longWindow);
      const weekColor = t3QuotaColor(weekPct, true);
      ring = jsx(T3RingSvg, {
        size: 36, outerPct: weekPct, innerPct: pct, outerColor: weekColor, innerColor: color, stroke: 3.2, gap: 2.0,
      });
      details = [
        jsxs("div", { className: "flex min-w-0 items-center gap-1.5", children: [title, badge] }, "title"),
        renderWindow(shortWindow, pct, color, "short"),
        renderWindow(item.longWindow, weekPct, weekColor, "long"),
      ];
    } else {
      ring = jsx(T3RingSvg, { size: 32, outerPct: pct, innerPct: null, outerColor: color, stroke: 3.1 });
      details = [
        jsxs("div", {
          className: "flex items-center justify-between gap-2",
          children: [
            jsxs("span", { className: "inline-flex min-w-0 items-center gap-1.5", children: [title, badge] }),
            renderPct(pct, color),
          ],
        }, "title"),
        jsx(Fragment, { children: renderReset(shortWindow) }, "reset"),
      ];
    }
    return [
      jsx("span", { className: "t3e-quota-ring", children: ring }, "ring"),
      jsx("div", { className: "flex min-w-0 flex-1 flex-col gap-0.5", children: details }, "details"),
    ];
  }

  function t3FormatPct(pct) {
    if (!Number.isFinite(pct)) return null;
    const clamped = Math.max(0, Math.min(100, pct));
    return (clamped > 0 && clamped < 10 ? clamped.toFixed(1) : Math.round(clamped)) + "%";
  }

  const T3RingSvg = t3Memo(function T3RingSvg({
    size = 36,
    outerPct = null,
    innerPct = null,
    outerColor = "#D4714E",
    innerColor = "#2F855A",
    stroke = 3.3,
    gap = null,
    trackOpacity = 0.16,
  }) {
    const c = size / 2;
    const dual = outerPct !== null && innerPct !== null;
    const pad = size <= 20 ? 0.3 : 0.5;
    const ringGap = gap !== null ? gap : (size <= 20 ? 1.4 : 2.2);
    const rOut = c - stroke / 2 - pad;
    const rIn = dual ? Math.max(2.6, rOut - stroke - ringGap) : rOut;
    const ring = (r, pct, color, key) => {
      const p = Math.max(0, Math.min(100, Number(pct) || 0));
      const circ = 2 * Math.PI * r;
      const dash = (p / 100) * circ;
      return jsxs(
        Fragment,
        {
          children: [
            jsx("circle", {
              cx: c,
              cy: c,
              r,
              fill: "none",
              stroke: color === "currentColor" ? "currentColor" : color,
              style: String(color).startsWith("var(") ? { stroke: color } : undefined,
              strokeOpacity: trackOpacity,
              strokeWidth: stroke,
            }),
            p > 0
              ? jsx("circle", {
                  cx: c,
                  cy: c,
                  r,
                  fill: "none",
                  stroke: color,
                  style: String(color).startsWith("var(") ? { stroke: color } : undefined,
                  strokeWidth: stroke,
                  strokeLinecap: "round",
                  strokeDasharray: `${dash.toFixed(2)} ${circ.toFixed(2)}`,
                  transform: `rotate(-90 ${c} ${c})`,
                })
              : null,
          ],
        },
        key
      );
    };
    return jsxs("svg", {
      "data-t3-ring": "true",
      width: size,
      height: size,
      viewBox: `0 0 ${size} ${size}`,
      className: "block shrink-0 overflow-visible",
      "aria-hidden": true,
      children: [
        outerPct !== null ? ring(rOut, outerPct, outerColor, "outer") : null,
        innerPct !== null ? ring(dual ? rIn : rOut, innerPct, innerColor, "inner") : null,
      ],
    });
  });

  function t3WindowTooltipLines(w, now, tFn, fmtFn, tsFmt) {
    const left = getWindowLeftPct(w);
    const pace = getWindowPace(w, now);
    const timeLeft = getWindowTimeLeft(w, now);
    const resetMs = w.resetsAt ? t3ParseTimestamp(w.resetsAt) : NaN;
    const resetStr =
      w.resetsAt && resetMs > now
        ? tFn("Resets in {duration} · {time}", {
            duration: formatDuration(resetMs - now, fmtFn),
            time: formatTimestamp(w.resetsAt, tsFmt, now, void 0, fmtFn),
          })
        : null;
    return jsxs(
      "div",
      {
        className: "flex flex-col gap-0.5",
        children: [
          jsx("span", {
            className: "font-medium text-foreground",
            children: tFn("{label}: {left}% left", { label: w.label, left }),
          }),
          pace && timeLeft !== null
            ? jsxs("span", {
                className: "text-muted-foreground",
                children: [fmtFn(paceLabels[pace]), " · ", tFn("{timeLeft}% of the window left", { timeLeft })],
              })
            : null,
          resetStr ? jsx("span", { className: "text-muted-foreground", children: resetStr }) : null,
        ],
      },
      w.id
    );
  }

  function t3ResolveLimits(ctx, now, instanceId = ctx?.providerInstanceId) {
    if (!ctx || instanceId == null) return null;
    const { providers } = ctx;
    // The host can change what it passes down between releases (0.1.17 dropped `providers` from the
    // details props). A decorative quota readout must never take the whole thread view down, so
    // bail out on non-arrays and swallow resolver failures instead of throwing during render.
    if (!Array.isArray(providers)) return null;
    const sources = Array.isArray(ctx.sources) ? ctx.sources : T3_EMPTY_ARR;
    let resolved = null;
    try {
      // 0.1.14: resolveAccountLimits takes the active model as its 5th argument so quota
      // accounts and `{kind:"pool"}` windows are filtered the same way the host does.
      resolved = resolveAccountLimits(instanceId, providers, sources, now, ctx?.activeModel ?? null);
    } catch {
      resolved = null;
    }
    const account = resolved?.accounts?.find((a) => a.instanceId === instanceId);
    return (
      account?.limits ??
      resolved?.accounts?.find((a) => a?.limits?.kind === "pool")?.limits ??
      providers?.find((p) => p.instanceId === instanceId)?.usageLimits ??
      null
    );
  }

  function t3ReadQuota(ctx, instanceId, now, formatMessage) {
    const limits = t3ResolveLimits(ctx, now, instanceId);
    const unavailable = limits ? getLimitsUnavailable(limits, formatMessage) : null;
    const windows = !unavailable && Array.isArray(limits?.windows) ? limits.windows : T3_EMPTY_ARR;
    return { unavailable, windows, paired: t3PairUsageWindows(windows) };
  }

  function t3UrIsZh() {
    return (
      typeof document !== "undefined" &&
      /^zh/i.test(document.documentElement?.lang || (typeof navigator !== "undefined" ? navigator.language : "") || "")
    );
  }

  function t3FormatDurationMs(ms) {
    if (ms === null || ms === undefined || !Number.isFinite(ms) || ms <= 0) return null;
    if (ms < 1000) return Math.round(ms) + " ms";
    const sec = ms / 1000;
    const isZh = t3UrIsZh();
    if (sec < 60) return (sec < 10 ? sec.toFixed(1) : Math.round(sec)) + (isZh ? " 秒" : "s");
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    if (isZh) return s > 0 ? `${m} 分 ${s} 秒` : `${m} 分`;
    return s > 0 ? `${m}m ${s}s` : `${m}m`;
  }

  function t3FormatCost(cost) {
    if (!cost || typeof cost.amount !== "number" || !Number.isFinite(cost.amount) || cost.amount <= 0) return null;
    const sym = !cost.currency || cost.currency === "USD" ? "$" : `${cost.currency} `;
    const val = cost.amount < 1 ? cost.amount.toFixed(3) : cost.amount.toFixed(2);
    return `${sym}${val}`;
  }

  function t3HitRate(cached, total) {
    if (!Number.isFinite(cached) || !Number.isFinite(total) || total <= 0 || cached < 0) return null;
    const pct = Math.max(0, Math.min(100, (cached / total) * 100));
    return pct.toFixed(1) + "%";
  }

  function t3FormatSpeedValue(rate, loc, isLive = false) {
    if (rate === null || rate === undefined || !Number.isFinite(rate)) return null;
    if (rate <= 0) return null;
    if (isLive) {
      return "≈" + (rate >= 10 ? Math.round(rate) : Number(rate.toFixed(1))).toLocaleString(loc);
    }
    return "≈" + rate.toLocaleString(loc, { maximumSignificantDigits: 3 });
  }

  // Only the latest finished turn counts: an older turn's figure would look like the current one.
  function t3LastTurnOutputRate(providerTurns, activeProviderThreadId, turnItems) {
    if (!Array.isArray(providerTurns)) return null;
    let latest = null;
    let latestAt = -Infinity;
    for (const turn of providerTurns) {
      if (
        !turn ||
        turn.promptDropped ||
        t3IsRunningStatus(turn.status) ||
        (activeProviderThreadId && turn.providerThreadId && turn.providerThreadId !== activeProviderThreadId)
      )
        continue;
      const end = t3ParseTimestamp(turn.completedAt);
      if (end > latestAt) {
        latest = turn;
        latestAt = end;
      }
    }
    return latest ? t3TurnOutputRate(latest, turnItems) : null;
  }

  function T3QuotaPopoverCard({ paired, now, tFn, fmtFn, activeQuota, providerName, onClose }) {
    const isZh = t3UrIsZh();
    const activeWindows = activeQuota ? quotaWindows(activeQuota) : T3_EMPTY_ARR;
    const renderPool = (item) => {
      const badge = quotaWindows(item).some((window) => activeWindows.includes(window)) ? jsx("span", {
        className: "t3e-active-badge shrink-0",
        children: isZh ? "当前" : "Active",
      }) : null;
      return jsx(Link, {
        to: "/usage",
        onClick: onClose,
        className: "t3e-row t3e-card-row t3e-quota-row cursor-pointer text-left",
        children: t3QuotaRow({ item, badge, now, fmtFn, isZh }),
      }, item.key);
    };
    return jsxs("div", {
      className: "t3e-card",
      children: [
        jsxs("div", {
          className: "t3e-card-head",
          children: [
            jsx("span", {
              className: "t3e-card-title",
              children: isZh ? "用量" : "Usage",
            }),
            jsx("span", {
              className: "t3e-card-meta truncate",
              children: (() => {
                if (providerName) {
                  return isZh ? `${providerName} · 实时配额` : `${providerName} · Live quota`;
                }
                const dualItems = paired.filter((item) => item.kind === "dual");
                if (dualItems.length > 0) {
                  const pairLabels = new Set(
                    dualItems.map((it) => {
                      const st = t3WindowShortTag(it.shortWindow, isZh);
                      const lt = t3WindowShortTag(it.longWindow, isZh);
                      return st && lt ? `${st} / ${lt}` : "";
                    }).filter(Boolean)
                  );
                  if (pairLabels.size === 1) {
                    const pairTag = [...pairLabels][0];
                    return isZh ? `${pairTag} 实时配额` : `${pairTag} live quota`;
                  }
                }
                return isZh ? "实时配额" : "Live quota";
              })(),
            }),
          ],
        }),
        paired.length > 0
          ? jsxs("div", {
              className: "flex flex-col gap-1",
              children: paired.map(renderPool),
            })
          : jsx("div", { className: "px-1 text-muted-foreground", children: tFn("Unavailable") }),
        jsx("div", {
          className: "t3e-card-section",
          children: jsxs(Link, {
            to: "/usage",
            onClick: onClose,
            className:
              "t3e-row t3e-card-row t3e-text-115 flex w-full cursor-pointer items-center justify-between font-medium text-muted-foreground hover:text-foreground",
            children: [
              jsx("span", { children: isZh ? "查看完整用量" : "View full usage" }),
              jsx(T3Glyph, { name: "arrow-right", className: "t3e-arrow" }),
            ],
          }),
        }),
      ],
    });
  }

  function T3StatRow({ label, value }) {
    return jsxs("div", {
      className: "t3e-text-115 flex items-center justify-between gap-3",
      children: [
        jsx("span", { className: "text-muted-foreground", children: label }),
        jsx("span", { className: "shrink-0 font-medium tabular-nums text-foreground", children: value }),
      ],
    });
  }

  const T3_TOOL_STEP_TYPES = new Set([
    "command_execution",
    "file_change",
    "mcp_tool_call",
    "dynamic_tool_call",
    "collab_agent_tool_call",
    "web_search",
    "image_view",
  ]);

  function T3ContextPopoverCard({ usage, loc }) {
    const stats = useContext(T3ThreadStatsCtx);
    const liveFromCtx = useContext(T3LiveSpeedCtx);
    const isZh = t3UrIsZh();
    const maxT = Number.isFinite(usage?.maxTokens) && usage.maxTokens > 0 ? usage.maxTokens : null;
    const pct =
      maxT !== null && Number.isFinite(usage?.usedPercentage)
        ? Math.max(0, Math.min(100, usage.usedPercentage))
        : null;
    const pctLabel = t3FormatPct(pct);
    const threshold = usage?.autoCompactThreshold ?? null;
    const threshPct =
      maxT !== null && threshold !== null && threshold > 0 && threshold < maxT ? (threshold / maxT) * 100 : null;
    const remaining = maxT !== null && Number.isFinite(usage?.usedTokens) ? Math.max(0, maxT - usage.usedTokens) : null;
    const toCompact =
      threshold !== null && threshold > 0 && Number.isFinite(usage?.usedTokens)
        ? Math.max(0, threshold - usage.usedTokens)
        : null;
    const barCol = pct !== null ? t3ContextColor(pct) : "currentColor";

    const costStr = t3FormatCost(usage?.cost);
    const turnAgg = useMemo(() => {
      if (!Array.isArray(stats?.providerTurns)) return null;
      let completedTurns = 0;
      let ioInput = 0;
      let ioOutput = 0;
      let ioTurns = 0;
      let cacheInput = 0;
      let cacheRead = 0;
      let cacheTurns = 0;
      for (const turn of stats.providerTurns) {
        if (stats.activeProviderThreadId && turn.providerThreadId && turn.providerThreadId !== stats.activeProviderThreadId) {
          continue;
        }
        if (turn.promptDropped === true) continue;
        const st = typeof turn.status === "string" ? turn.status.toLowerCase() : "";
        // Skip running/pending as well as interrupted/failed/cancelled/superseded turns so failed retries never zero out valid turns
        if (st && st !== "completed") continue;
        completedTurns++;
        const tu = turn.turnTokenUsage ?? turn.tokenUsage;
        if (!tu || (tu.usageStatus && tu.usageStatus !== "complete")) {
          continue;
        }
        const hasIn = Number.isFinite(tu.inputTokens) && tu.inputTokens >= 0;
        const hasOut = Number.isFinite(tu.outputTokens) && tu.outputTokens >= 0;
        const hasCached = Number.isFinite(tu.cachedInputTokens) && tu.cachedInputTokens >= 0;
        if (hasIn && hasOut) {
          ioInput += tu.inputTokens;
          ioOutput += tu.outputTokens;
          ioTurns++;
        }
        if (hasIn && hasCached) {
          cacheInput += tu.inputTokens;
          cacheRead += tu.cachedInputTokens;
          cacheTurns++;
        }
      }
      return {
        completedTurns,
        ioTurns,
        cacheTurns,
        ioPartial: ioTurns > 0 && ioTurns < completedTurns,
        cachePartial: cacheTurns > 0 && cacheTurns < completedTurns,
        totalTokens: ioTurns > 0 ? ioInput + ioOutput : null,
        cacheInput: cacheTurns > 0 ? cacheInput : null,
        cacheRead: cacheTurns > 0 ? cacheRead : null,
      };
    }, [stats?.providerTurns, stats?.activeProviderThreadId]);
    const hasTopCache = Number.isFinite(usage?.cachedInputTokens) && Number.isFinite(usage?.inputTokens);
    const hasTurnCache = Number.isFinite(turnAgg?.cacheInput) && Number.isFinite(turnAgg?.cacheRead);
    const useTurnCache = hasTurnCache && (!hasTopCache || turnAgg.cacheTurns > 1);
    const avgCache = t3HitRate(
      useTurnCache ? turnAgg.cacheRead : (hasTopCache ? usage.cachedInputTokens : null),
      useTurnCache ? turnAgg.cacheInput : (hasTopCache ? usage.inputTokens : null)
    );
    const lastCache = t3HitRate(usage?.lastCachedInputTokens, usage?.lastInputTokens);
    const runs = Array.isArray(stats?.runs) ? stats.runs : null;
    const messages = Array.isArray(stats?.messages) ? stats.messages : null;
    const turnItems = Array.isArray(stats?.turnItems) ? stats.turnItems : null;
    const lastRun = runs?.at(-1);
    const lastRunStart = t3ParseTimestamp(lastRun?.startedAt);
    const lastRunEnd = t3ParseTimestamp(lastRun?.completedAt);
    const lastRunMs =
      Number.isFinite(lastRunStart) && Number.isFinite(lastRunEnd) && lastRunEnd > lastRunStart
        ? lastRunEnd - lastRunStart
        : null;
    const durStr = t3FormatDurationMs(usage?.durationMs ?? lastRunMs);
    const toolCount = useMemo(() => {
      if (Number.isFinite(usage?.toolUses)) return usage.toolUses;
      if (!turnItems) return null;
      let count = 0;
      for (const item of turnItems) {
        if (T3_TOOL_STEP_TYPES.has(item.type)) count++;
      }
      return count;
    }, [usage?.toolUses, turnItems]);

    const hasIO = usage?.inputTokens != null || usage?.outputTokens != null;
    const hasLastIO = usage?.lastInputTokens != null || usage?.lastOutputTokens != null;
    const hasTopTotalProcessed = Number.isFinite(usage?.totalProcessedTokens) && usage.totalProcessedTokens > 0;
    const hasTurnTotal = Number.isFinite(turnAgg?.totalTokens);
    const totalTok = hasTopTotalProcessed
      ? usage.totalProcessedTokens
      : hasTurnTotal
      ? turnAgg.totalTokens
      : Number.isFinite(usage?.inputTokens) && Number.isFinite(usage?.outputTokens)
      ? usage.inputTokens + usage.outputTokens
      : null;
    const totalLabel =
      totalTok === null
        ? null
        : totalTok >= 1000 && totalTok < 1e6
        ? `${(totalTok / 1000).toLocaleString(loc, { maximumFractionDigits: 1 })}k`
        : formatCompactTokens(totalTok);
    const liveProj = typeof stats?.getLiveProjection === "function" ? stats.getLiveProjection() : null;
    const effectiveTurnItems = Array.isArray(liveProj?.turnItems) ? liveProj.turnItems : turnItems;
    const effectiveMessages = Array.isArray(liveProj?.messages) ? liveProj.messages : messages;
    const effectiveProviderTurns = Array.isArray(liveProj?.providerTurns) ? liveProj.providerTurns : stats?.providerTurns;
    const effectiveActiveThreadId = liveProj?.thread?.activeProviderThreadId ?? stats?.activeProviderThreadId;
    const liveFromProvider = liveFromCtx && Number.isFinite(liveFromCtx.value) ? liveFromCtx : null;
    const liveFallback = useMemo(
      () =>
        liveFromProvider || stats?.hasLiveAtom
          ? null
          : t3CollectLiveTurnOutput(effectiveProviderTurns, effectiveActiveThreadId, effectiveTurnItems),
      [liveFromProvider, stats?.hasLiveAtom, effectiveProviderTurns, effectiveActiveThreadId, effectiveTurnItems]
    );
    const liveRate = liveFromProvider
      ? liveFromProvider.value
      : (liveFallback ? t3UpdateSpeedTracker(t3CreateSpeedTracker(), liveFallback)?.value ?? null : null);
    const isLive = liveRate !== null && Number.isFinite(liveRate);
    const lastTurnRate = useMemo(
      () => t3LastTurnOutputRate(effectiveProviderTurns, effectiveActiveThreadId, effectiveTurnItems),
      [effectiveProviderTurns, effectiveActiveThreadId, effectiveTurnItems]
    );
    const displayRate = isLive ? liveRate : lastTurnRate;
    const speedValue = t3FormatSpeedValue(displayRate, loc, isLive);
    const missingHint = isZh ? "当前提供方未上报此项明细指标" : "Not reported by current provider";
    const speedTitle = speedValue === null
      ? missingHint
      : isLive
        ? (isZh ? "估算：本轮已完成调用的输出 token ÷ 模型耗时（扣除工具与等待，含首字延迟）" : "Estimate: output tokens of this turn's finished calls ÷ model time (tools and waits excluded, first-token latency included)")
        : (isZh ? "估算：上一轮输出 token（含思考与工具参数）÷ 模型耗时（扣除工具与等待，含首字延迟）" : "Estimate: last turn output tokens (incl. reasoning and tool arguments) ÷ model time (tools and waits excluded, first-token latency included)");
    const tokensTitle = totalTok !== null
      ? (!hasTopTotalProcessed && hasTurnTotal && turnAgg?.ioPartial
          ? (isZh
              ? `${totalTok.toLocaleString(loc)}（已按 ${turnAgg.ioTurns}/${turnAgg.completedTurns} 个有明细的已完成轮次累计）`
              : `${totalTok.toLocaleString(loc)} (summed from ${turnAgg.ioTurns}/${turnAgg.completedTurns} completed turns with details)`)
          : totalTok.toLocaleString(loc))
      : missingHint;
    const cacheTitle = avgCache !== null
      ? (useTurnCache && turnAgg?.cachePartial
          ? (isZh
              ? `已按 ${turnAgg.cacheTurns}/${turnAgg.completedTurns} 个有缓存明细的已完成轮次计算均值`
              : `Averaged across ${turnAgg.cacheTurns}/${turnAgg.completedTurns} completed turns with cache details`)
          : undefined)
      : missingHint;
    const activityParts = [
      runs && (isZh ? `${runs.length.toLocaleString(loc)} 轮` : `${runs.length.toLocaleString(loc)} turns`),
      toolCount !== null && (isZh ? `${toolCount.toLocaleString(loc)} 步` : `${toolCount.toLocaleString(loc)} steps`),
    ].filter(Boolean);
    const metrics = [
      { key: "activity", label: isZh ? "轮次与步骤" : "Turns & steps", value: activityParts.join(" · ") || null },
      {
        key: "speed",
        label: isLive
          ? (isZh ? "实时输出速度" : "Live output rate")
          : (isZh ? "最近轮次平均输出速度" : "Last turn output rate"),
        value: speedValue,
        unit: "tok/s",
        title: speedTitle,
      },
      { key: "tokens", label: isZh ? "累计令牌" : "Total tokens", value: totalLabel, title: tokensTitle },
      { key: "cache", label: isZh ? "平均缓存命中" : "Avg cache hit", value: avgCache, title: cacheTitle },
    ];

    return jsxs("div", {
      className: "t3e-card t3e-context-card",
      children: [
        jsx("h3", { className: "t3e-context-title", children: isZh ? "上下文与统计" : "Context & stats" }),
        usage
          ? jsxs("div", {
              className: "t3e-context-meter",
              "data-low": pct > 85 ? "true" : undefined,
              children: [
                jsxs("div", {
                  className: "t3e-context-meter-head",
                  children: [
                    jsx("span", { className: "t3e-context-label", children: isZh ? "上下文占用" : "Context used" }),
                    jsx("span", {
                      className: "t3e-context-meter-value",
                      style: pct !== null && pct >= 80 ? { color: barCol } : undefined,
                      children: pctLabel ?? formatCompactTokens(usage.usedTokens),
                    }),
                  ],
                }),
                pct !== null
                  ? jsxs("div", {
                      className: "t3e-context-track",
                      role: "meter",
                      "aria-label": isZh ? "上下文占用" : "Context used",
                      "aria-valuemin": 0,
                      "aria-valuemax": 100,
                      "aria-valuenow": pct,
                      children: [
                        jsx("div", {
                          className: "t3e-context-fill",
                          style: { width: `${pct}%`, backgroundColor: barCol === "currentColor" ? "var(--t3e-accent)" : barCol },
                        }),
                        threshPct !== null
                          ? jsx("span", {
                              className: "t3e-context-threshold",
                              style: { left: `${threshPct}%` },
                            })
                          : null,
                      ],
                    })
                  : null,
                maxT !== null
                  ? jsx("span", {
                      className: "t3e-context-label",
                      children: `${formatCompactTokens(usage.usedTokens)} / ${formatCompactTokens(maxT)} ${
                        isZh ? "令牌" : "tokens"
                      }`,
                    })
                  : null,
              ],
            })
          : null,
        jsxs(
          "div",
          {
            className: "t3e-context-metrics",
            children: metrics.map(({ key, label, value, unit, title }) =>
              jsxs(
                "div",
                {
                  className: "t3e-context-metric",
                  "data-metric": key,
                  "data-missing": value === null ? "true" : undefined,
                  title,
                  children: [
                    jsx("span", { className: "t3e-context-label", children: label }),
                    jsxs("div", {
                      className: "t3e-context-metric-value",
                      children: [
                        value ?? "—",
                        value !== null && unit ? jsx("span", { className: "t3e-context-unit", children: unit }) : null,
                      ],
                    }),
                  ],
                },
                key
              )
            ),
          }
        ),
        costStr || lastCache || messages !== null || toCompact !== null
          ? jsxs("div", {
              className: "t3e-context-section",
              children: [
                jsx("span", { className: "t3e-context-section-label", children: isZh ? "会话" : "Session" }),
                costStr ? jsx(T3StatRow, { label: isZh ? "费用估算" : "Estimated cost", value: costStr }) : null,
                lastCache ? jsx(T3StatRow, { label: isZh ? "最近缓存命中" : "Last cache hit", value: lastCache }) : null,
                messages !== null
                  ? jsx(T3StatRow, {
                      label: isZh ? "消息" : "Messages",
                      value: messages.length.toLocaleString(loc),
                    })
                  : null,
                threshold !== null && threshold > 0
                  ? jsx(T3StatRow, {
                      label: isZh ? "自动压缩" : "Auto-compact",
                      value: isZh
                        ? toCompact > 0
                          ? `${formatCompactTokens(threshold)}（余 ${formatCompactTokens(toCompact)}）`
                          : `${formatCompactTokens(threshold)}（已达）`
                        : toCompact > 0
                        ? `${formatCompactTokens(threshold)} (${formatCompactTokens(toCompact)} left)`
                        : `${formatCompactTokens(threshold)} (reached)`,
                    })
                  : null,
              ],
            })
          : null,
        durStr || hasLastIO
          ? jsxs("div", {
              className: "t3e-context-section",
              children: [
                jsx("span", { className: "t3e-context-section-label", children: isZh ? "最近一轮" : "Last turn" }),
                durStr ? jsx(T3StatRow, { label: isZh ? "本轮耗时" : "Turn duration", value: durStr }) : null,
                hasLastIO
                  ? jsx(T3StatRow, {
                      label: isZh ? "输入 / 输出" : "Input / output",
                      value: `${formatCompactTokens(usage.lastInputTokens ?? 0)} / ${formatCompactTokens(
                        usage.lastOutputTokens ?? 0
                      )}`,
                    })
                  : null,
              ],
            })
          : null,
        usage
          ? jsxs("div", {
              className: "t3e-context-section",
              children: [
                jsx("span", { className: "t3e-context-section-label", children: isZh ? "令牌明细" : "Token details" }),
                hasIO
                  ? jsx(T3StatRow, {
                      label: isZh ? "输入 / 输出" : "Input / output",
                      value: `${formatCompactTokens(usage.inputTokens ?? 0)} / ${formatCompactTokens(
                        usage.outputTokens ?? 0
                      )}`,
                    })
                  : jsx(T3StatRow, {
                      label: isZh ? "当前已用" : "Used",
                      value: usage.usedTokens.toLocaleString(loc),
                    }),
                usage?.cachedInputTokens != null && usage.cachedInputTokens > 0
                  ? jsx(T3StatRow, {
                      label: isZh ? "缓存读取" : "Cached input",
                      value: formatCompactTokens(usage.cachedInputTokens),
                    })
                  : null,
                usage?.reasoningOutputTokens != null && usage.reasoningOutputTokens > 0
                  ? jsx(T3StatRow, {
                      label: isZh ? "推理输出" : "Reasoning output",
                      value: formatCompactTokens(usage.reasoningOutputTokens),
                    })
                  : null,
                maxT !== null
                  ? jsx(T3StatRow, {
                      label: isZh ? "窗口上限 / 剩余" : "Limit / remaining",
                      value: `${formatCompactTokens(maxT)} / ${formatCompactTokens(remaining)}`,
                    })
                  : null,
              ],
            })
          : null,
      ],
    });
  }

  function T3DetailsUsageRings(e) {
    const { providerInstanceId: n, providers: propProviders, sources: i, environmentId, cwd, model } = e;
    const tFn = useFormatMessage();
    const fmtFn = useI18n();
    const nowStr = useMinuteNow();
    const tsFmt = useSettingsSelector(timestampFormatSelector);
    const now = Date.parse(`${nowStr}:00Z`);
    // 0.1.17 passes `environmentId`/`cwd` instead of `providers`; older hosts still pass `providers`.
    const providersAtom = useMemo(
      () => (typeof detailsProvidersAtom === "function" ? detailsProvidersAtom(environmentId) : null),
      [environmentId]
    );
    const atomProviders =
      typeof detailsUseAtomValue === "function" && providersAtom ? detailsUseAtomValue(providersAtom) : null;
    let r = propProviders;
    if (!Array.isArray(r)) {
      const base = Array.isArray(atomProviders)
        ? atomProviders
        : Array.isArray(detailsEmptyProviders)
          ? detailsEmptyProviders
          : T3_EMPTY_ARR;
      r = typeof detailsFilterProviders === "function" ? detailsFilterProviders(base, cwd ?? null) : base;
    }
    const limits = t3ResolveLimits({ providerInstanceId: n, providers: r, sources: i, activeModel: model ?? null }, now);
    if (!limits) return null;
    const unavail = getLimitsUnavailable(limits, fmtFn);
    if (unavail) {
      return jsx(DetailsSection, {
        headingId: "thread-details-usage-heading",
        title: tFn("Usage limits"),
        showHeading: false,
        children: jsx("div", {
          className: "grid grid-cols-[auto_minmax(3rem,1fr)_auto] gap-x-3 text-xs",
          children: jsx(DetailsRow, {
            label: tFn("Limits", { $context: "usage limits row label" }),
            fill: null,
            tone: null,
            value: tFn("Unavailable"),
            tooltip: jsx("span", { className: "text-foreground", children: unavail }),
            opensUsage: true,
          }),
        }),
      });
    }
    const paired = t3PairUsageWindows(limits.windows);
    const isZh = t3UrIsZh();
    const renderInlineWindow = (window, pct, col, key) => {
      const tag = t3WindowShortTag(window, isZh);
      return jsxs("span", {
        className: "t3e-detail-quota-item",
        children: [
          jsx("span", { className: "t3e-quota-dot", "aria-hidden": true, style: { backgroundColor: col } }),
          tag ? jsx("span", { children: tag }) : null,
          jsx("span", {
            className: "t3e-detail-quota-pct",
            style: pct <= 20 ? { color: col } : undefined,
            children: `${pct}%`,
          }),
        ],
      }, key);
    };
    return jsx(DetailsSection, {
      headingId: "thread-details-usage-heading",
      title: tFn("Usage limits"),
      showHeading: false,
      children: jsx("div", {
        className: "flex flex-col gap-1.5 py-0.5",
        children: paired.map((item) => {
          const dual = item.kind === "dual";
          const windows = dual ? [item.shortWindow, item.longWindow] : [item.window];
          let rowChildren;
          if (dual) {
            const sPct = getWindowLeftPct(item.shortWindow);
            const lPct = getWindowLeftPct(item.longWindow);
            const sCol = t3QuotaColor(sPct, false);
            const lCol = t3QuotaColor(lPct, true);
            rowChildren = [
              jsx("span", {
                className: "t3e-quota-ring inline-flex w-9 shrink-0 items-center justify-center",
                children: jsx(T3RingSvg, {
                  size: 32,
                  outerPct: lPct,
                  innerPct: sPct,
                  outerColor: lCol,
                  innerColor: sCol,
                  stroke: 3.2,
                  gap: 1.8,
                }),
              }, "ring"),
              jsxs("div", {
                className: "flex min-w-0 flex-1 flex-col gap-0.5",
                children: [
                  jsx("span", {
                    className: "t3e-text-125 truncate font-medium text-foreground",
                    children: item.title,
                  }),
                  jsxs("div", {
                    className: "t3e-detail-quota-line",
                    children: [
                      renderInlineWindow(item.shortWindow, sPct, sCol, "short"),
                      renderInlineWindow(item.longWindow, lPct, lCol, "long"),
                    ],
                  }),
                ],
              }, "details"),
            ];
          } else {
            const pct = getWindowLeftPct(item.window);
            const col = t3QuotaColor(pct, false);
            rowChildren = [
              jsx("span", {
                className: "t3e-quota-ring inline-flex w-9 shrink-0 items-center justify-center",
                children: jsx(T3RingSvg, {
                  size: 32,
                  outerPct: pct,
                  innerPct: null,
                  outerColor: col,
                  stroke: 3.2,
                }),
              }, "ring"),
              jsxs("div", {
                className: "flex min-w-0 flex-1 items-center justify-between gap-2",
                children: [
                  jsx("span", {
                    className: "t3e-text-125 truncate font-medium text-foreground",
                    children: item.title,
                  }),
                  jsx("span", {
                    className: "t3e-detail-quota-pct shrink-0",
                    style: pct <= 20 ? { color: col } : undefined,
                    children: `${pct}%`,
                  }),
                ],
              }, "details"),
            ];
          }
          return jsxs(
            Tooltip,
            {
              children: [
                jsx(TooltipTrigger, {
                  render: jsx(Link, {
                    to: "/usage",
                    className: "t3e-row t3e-detail-row group flex cursor-pointer items-center text-left",
                  }),
                  children: rowChildren,
                }),
                jsx(TooltipPopup, {
                  side: "left",
                  sideOffset: 14,
                  children: jsxs("div", {
                    className: "flex flex-col gap-2 py-0.5",
                    children: [
                      windows.map((window) => t3WindowTooltipLines(window, now, tFn, fmtFn, tsFmt)),
                      jsx("span", { className: "text-[11px] text-muted-foreground", children: tFn("Open usage") }),
                    ],
                  }),
                }),
              ],
            },
            item.key
          );
        }),
      }),
    });
  }

  function T3DetailsContextRing(e) {
    const { usage: n } = e;
    const [open, setOpen] = useState(false);
    const maxT = n.maxTokens != null && n.maxTokens > 0 ? n.maxTokens : null;
    const pct =
      maxT !== null && Number.isFinite(n.usedPercentage)
        ? Math.round(Math.max(0, Math.min(100, n.usedPercentage)))
        : null;
    const tFn = useFormatMessage();
    const loc = useLocale();
    const usedLabel = formatCompactTokens(n.usedTokens);
    const valStr = maxT === null ? usedLabel : `${usedLabel} / ${formatCompactTokens(maxT)}`;
    const col = pct === null ? "currentColor" : t3ContextColor(pct);
    const ringCol = pct !== null && col === "currentColor" ? T3_RING_ACCENT : col;
    return jsx(DetailsSection, {
      headingId: "thread-details-context-heading",
      title: tFn("Context window"),
      showHeading: false,
      children: jsxs(Popover, {
        open,
        onOpenChange: setOpen,
        children: [
          jsx(PopoverTrigger, {
            openOnHover: true,
            delay: 80,
            closeDelay: 160,
            render: jsx("button", {
              type: "button",
              className: "t3e-row t3e-detail-row flex w-full cursor-pointer items-center text-left",
            }),
            children: [
              jsx("span", {
                className: "inline-flex w-9 shrink-0 items-center justify-center",
                children: jsx(T3RingSvg, {
                  size: 32,
                  outerPct: pct ?? 0,
                  innerPct: null,
                  outerColor: ringCol,
                  stroke: 3.2,
                  trackOpacity: 0.18,
                }),
              }),
              jsxs("div", {
                className: "flex min-w-0 flex-1 flex-col gap-0.5",
                children: [
                  jsx("span", {
                    className: "t3e-text-125 truncate font-medium text-foreground",
                    children: tFn("Context", { $context: "context window row label" }),
                  }),
                  jsx("span", { className: "t3e-text-115 tabular-nums text-muted-foreground", children: valStr }),
                ],
              }),
              pct !== null
                ? jsx("span", {
                    className: "t3e-detail-ctx-pct shrink-0",
                    style: pct >= 75 ? { color: col } : undefined,
                    children: `${pct}%`,
                  })
                : null,
            ],
          }),
          jsx(PopoverPopup, {
            side: "left",
            align: "center",
            sideOffset: 12,
            padding: "compact",
            "aria-label": t3UrIsZh() ? "上下文与统计" : "Context & stats",
            children: open ? jsx(T3ContextPopoverCard, { usage: n, loc }) : null,
          }),
        ],
      }),
    });
  }

  function t3MachineLoadTone(level) {
    return level === "severe" ? "error" : level === "elevated" ? "warning" : null;
  }

  function t3MachineLoadColor(pct, tone) {
    if (tone === "error") return "#DC2626";
    if (tone === "warning") return "#D97706";
    if (pct === null) return "currentColor";
    if (pct >= 90) return "#DC2626";
    return pct >= 80 ? "#D97706" : "currentColor";
  }

  function t3FormatBytesSafe(bytes) {
    if (typeof formatHostBytes === "function") return formatHostBytes(bytes);
    const n = Number(bytes);
    if (!Number.isFinite(n) || n < 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let val = n;
    let idx = 0;
    while (val >= 1024 && idx < units.length - 1) {
      val /= 1024;
      idx++;
    }
    return `${val >= 100 || idx === 0 ? Math.round(val) : val.toFixed(1)} ${units[idx]}`;
  }

  function T3DetailsMachineLoadRings(e) {
    const { environmentId } = e || {};
    const tFn = useFormatMessage();
    const resAtom = useMemo(
      () => (typeof liveHostResources === "function" ? liveHostResources({ environmentId, input: {} }) : null),
      [environmentId]
    );
    const pressureSelector = useCallback((m) => m?.get?.(environmentId), [environmentId]);
    const connectedSelector = useCallback(
      (m) => m?.get?.(environmentId)?.connection?.phase === "connected",
      [environmentId]
    );
    const res = typeof useAtomValue === "function" && resAtom ? useAtomValue(resAtom) : null;
    const pressure = typeof useAtomValue === "function" && hostPressureAtom ? useAtomValue(hostPressureAtom, pressureSelector) : undefined;
    const connected = typeof useAtomValue === "function" && connectionPresentationsAtom
      ? useAtomValue(connectionPresentationsAtom, connectedSelector)
      : false;
    const data = res?._tag === "Success" ? res.value : null;
    const [stale, setStale] = useState(null);
    if (!connected && data !== null && data !== stale) setStale(data);
    if (!connected || data === null || data === stale) return null;

    const clampPct = (ratio) => Math.round(Math.max(0, Math.min(1, ratio)) * 100);
    const isZh = t3UrIsZh();
    const cpuPct = data.cpuUtilization === null || data.cpuUtilization === undefined ? null : clampPct(data.cpuUtilization);
    const cpuTone = pressure === undefined
      ? null
      : t3MachineLoadTone(
          typeof worstHostPressure === "function"
            ? worstHostPressure({ ...pressure, memory: "none", disk: "none" })
            : pressure.cpu
        );
    const cpuCountText = Number.isFinite(data.cpuCount)
      ? (isZh ? `${data.cpuCount} 个 CPU` : `${data.cpuCount} ${data.cpuCount === 1 ? "CPU" : "CPUs"}`)
      : null;

    const usedMem = Math.max(0, (data.totalMemoryBytes || 0) - (data.availableMemoryBytes || 0));
    const memPct = data.totalMemoryBytes > 0 ? clampPct(usedMem / data.totalMemoryBytes) : null;
    const memTone = t3MachineLoadTone(pressure?.memory);
    const memSub = `${t3FormatBytesSafe(usedMem)} / ${t3FormatBytesSafe(data.totalMemoryBytes)}`;
    const memTip = !pressure?.memory || pressure.memory === "none"
      ? tFn("{available} available", { available: t3FormatBytesSafe(data.availableMemoryBytes) })
      : tFn("Agents keep waiting while the system frees up memory.");

    const diskFree = data.diskFreeBytes ?? null;
    const diskTotal = data.diskTotalBytes ?? null;
    const hasDisk = diskFree !== null && diskTotal !== null && diskTotal > 0;
    const diskPct = hasDisk ? clampPct((diskTotal - diskFree) / diskTotal) : null;
    const diskTone = t3MachineLoadTone(pressure?.disk);

    const rows = [
      {
        key: "cpu",
        label: tFn("CPU", { $context: "machine load row label" }),
        pct: cpuPct,
        rightText: cpuPct === null ? tFn("Unavailable") : `${cpuPct}%`,
        sub: cpuCountText,
        tone: cpuTone,
        tooltip: cpuTone === null
          ? (cpuCountText || tFn("CPU", { $context: "machine load row label" }))
          : tFn("Work waits for a free CPU or for the disk, so agents run slowly."),
      },
      {
        key: "memory",
        label: tFn("Memory", { $context: "machine load row label" }),
        pct: memPct,
        rightText: memPct === null ? tFn("Unavailable") : `${memPct}%`,
        sub: memSub,
        tone: memTone,
        tooltip: memTip,
      },
    ];

    if (hasDisk) {
      rows.push({
        key: "disk",
        label: tFn("Disk", { $context: "machine load row label" }),
        pct: diskPct,
        rightText: `${diskPct}%`,
        sub: tFn("{free} free", { free: t3FormatBytesSafe(diskFree) }),
        tone: diskTone,
        tooltip: tFn("Where T3 Code keeps its data and worktrees"),
      });
    }

    return jsx(DetailsSection, {
      headingId: "thread-details-machine-load-heading",
      title: tFn("Machine load"),
      showHeading: false,
      children: jsx("div", {
        className: "flex flex-col gap-2",
        children: rows.map((row) => {
          const col = t3MachineLoadColor(row.pct, row.tone);
          const emphasizeRight = row.tone === "error" || row.tone === "warning" || (row.pct !== null && row.pct >= 80);
          return jsxs(
            Tooltip,
            {
              children: [
                jsx(TooltipTrigger, {
                  render: jsx("div", {
                    tabIndex: 0,
                    className: "t3e-row t3e-detail-row t3e-tile t3e-detail-tile flex w-full cursor-default items-center text-left",
                    "data-t3e-tile": "true",
                    style: emphasizeRight ? { "--c": col } : undefined,
                  }),
                  children: [
                    jsx("span", {
                      className: "inline-flex w-9 shrink-0 items-center justify-center",
                      children: jsx(T3RingSvg, {
                        size: 32,
                        outerPct: row.pct ?? 0,
                        innerPct: null,
                        outerColor: row.pct !== null && col === "currentColor" ? T3_RING_ACCENT : col,
                        stroke: 3.2,
                        trackOpacity: 0.18,
                      }),
                    }),
                    jsxs("div", {
                      className: "flex min-w-0 flex-1 flex-col gap-0.5",
                      children: [
                        jsxs("div", {
                          className: "t3e-text-125 flex items-center justify-between gap-2",
                          children: [
                            jsx("span", {
                              className: "truncate font-medium text-foreground",
                              children: row.label,
                            }),
                            jsx("span", {
                              className: "t3e-num shrink-0 text-foreground",
                              style: { color: emphasizeRight ? col : undefined },
                              children: row.rightText,
                            }),
                          ],
                        }),
                        row.sub
                          ? jsx("span", {
                              className: "t3e-text-115 truncate tabular-nums text-muted-foreground",
                              children: row.sub,
                            })
                          : null,
                      ],
                    }),
                  ],
                }),
                jsx(TooltipPopup, {
                  side: "left",
                  sideOffset: 14,
                  children: jsx("span", { className: "text-foreground", children: row.tooltip }),
                }),
              ],
            },
            row.key
          );
        }),
      }),
    });
  }

  const T3_GLYPHS = {
    check: ["M20 6 9 17l-5-5"],
    "chevron-left": ["m15 18-6-6 6-6"],
    "chevron-right": ["m9 18 6-6-6-6"],
    "chevron-down": ["m6 9 6 6 6-6"],
    "chevron-up": ["m18 15-6-6-6 6"],
    "arrow-right": ["M5 12h14", "m12 5 7 7-7 7"],
    search: ["M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z", "m21 21-4.35-4.35"],
    pr: ["M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z", "M18 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z", "M6 9v12", "M13 6h3a2 2 0 0 1 2 2v7"],
    globe: ["M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z", "M2 12h20", "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"],
    folder: ["M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"],
    chat: ["M7.9 20A9 9 0 1 0 4 16.1L2 22Z"],
    file: ["M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z", "M14 2v4a2 2 0 0 0 2 2h4"],
    server: ["M4 4h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z", "M4 14h16a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2Z", "M6 8h.01", "M6 18h.01"],
    paperclip: ["m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"],
    skill: ["M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z", "m3.3 7 8.7 5 8.7-5", "M12 22V12"],
  };

  function T3Glyph({ name, className }) {
    return jsxs("svg", {
      xmlns: "http://www.w3.org/2000/svg",
      width: 15,
      height: 15,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
      className: "lucide lucide-" + name + " t3e-glyph" + (className ? " " + className : ""),
      children: (T3_GLYPHS[name] || []).map((d, i) => jsx("path", { d }, i)),
    });
  }

  function T3FastBoltIcon({ tier, active = false, size = 18, className = "" }) {
    const resolvedTier =
      tier === "ultrafast" || tier === "fast" || tier === "standard"
        ? tier
        : active
        ? "fast"
        : "standard";
    const d =
      "M11.1 1.9a.72.72 0 0 1 1.32.49l-.7 5.51h3.68a.72.72 0 0 1 .56 1.18l-7.06 9.02a.72.72 0 0 1-1.32-.49l.7-5.51H4.6a.72.72 0 0 1-.56-1.18L11.1 1.9Z";
    const cls = className ? "shrink-0 " + className : "shrink-0";
    if (resolvedTier === "ultrafast") {
      const width = Math.round(size * 1.15);
      return jsxs("svg", {
        xmlns: "http://www.w3.org/2000/svg",
        viewBox: "0 0 23 20",
        width,
        height: size,
        fill: "currentColor",
        stroke: "none",
        "data-bolt-tier": "ultrafast",
        "aria-hidden": true,
        className: cls,
        style: { width: width + "px", height: size + "px" },
        children: [
          jsx("path", { d, transform: "translate(6.6 0.2) scale(0.86)", opacity: 0.52 }, "back"),
          jsx("path", { d, transform: "translate(-1.6 1.8) scale(0.86)" }, "front"),
        ],
      });
    }
    const isFast = resolvedTier === "fast";
    return jsx("svg", {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 20 20",
      width: size,
      height: size,
      fill: isFast ? "currentColor" : "none",
      stroke: isFast ? "none" : "currentColor",
      strokeWidth: isFast ? 0 : 1.5,
      strokeLinejoin: "round",
      strokeLinecap: "round",
      "data-bolt-tier": resolvedTier,
      "aria-hidden": true,
      className: cls,
      style: { width: size + "px", height: size + "px" },
      children: jsx("path", { d }),
    });
  }

  function T3ResetArcIcon({ size = 18, className = "" }) {
    return jsxs("svg", {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 20 20",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.45,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
      className: className ? "shrink-0 " + className : "shrink-0",
      style: { width: size + "px", height: size + "px" },
      children: [
        jsx("path", { d: "M3.4 10a6.6 6.6 0 1 0 1.5-4.3" }),
        jsx("path", { d: "M4.9 2.5v3.2h3.2" }),
      ],
    });
  }

  const T3PlusMenuItem = t3Memo(function T3PlusMenuItem({
    icon,
    label,
    hint,
    tag,
    attached = false,
    active = false,
    attachedLabel,
    idx,
    onHover,
    onSelect,
  }) {
    return jsxs("button", {
      type: "button",
      role: "option",
      id: `t3e-plus-opt-${idx}`,
      "aria-selected": active,
      tabIndex: -1,
      "data-t3e-plus-idx": idx,
      "data-active": active ? "true" : undefined,
      "data-attached": attached ? "true" : undefined,
      onMouseEnter: onHover,
      onClick: (ev) => onSelect?.({ keepOpen: ev.shiftKey }),
      className: "t3e-row t3e-menu-row flex w-full cursor-pointer items-center text-left focus-visible:outline-none",
      children: [
        jsx("span", { className: "t3e-menu-icon-slot", children: icon }),
        jsxs("span", {
          className: "flex min-w-0 flex-1 items-baseline gap-2",
          children: [
            jsx("span", {
              className: hint
                ? "max-w-[54%] shrink-0 truncate text-[13px] font-medium leading-5 text-foreground"
                : "min-w-0 flex-1 truncate text-[13px] font-medium leading-5 text-foreground",
              children: label,
            }),
            hint ? jsx("span", { className: "min-w-0 flex-1 truncate text-xs leading-5 text-muted-foreground", children: hint }) : null,
          ],
        }),
        attached
          ? jsxs("span", {
              className: "flex shrink-0 items-center gap-1",
              children: [
                jsx("span", { className: "t3e-active-badge", children: attachedLabel }),
                jsx(T3Glyph, { name: "check", className: "t3e-menu-icon" }),
              ],
            })
          : tag
          ? jsx("span", { className: "t3e-plus-tag", children: tag })
          : null,
      ],
    });
  });

  const T3_EMPTY_ARR = [];
  const T3_TITLES_ONLY = { titlesOnly: true };
  const T3_EMPTY_DRAFT = {
    prompt: "",
    threadContexts: T3_EMPTY_ARR,
    reviewComments: T3_EMPTY_ARR,
    environmentContexts: T3_EMPTY_ARR,
  };

  const T3ComposerPlusMenu = t3Memo(function T3ComposerPlusMenu() {
    const isZh = t3UrIsZh();
    const act = useContext(T3ComposerCtx);
    const [open, setOpen] = useState(false);
    const fileRef = useRef(null);
    const dirRef = useRef(null);

    const handleFileChange = (ev) => {
      const files = Array.from(ev.currentTarget.files ?? []);
      ev.currentTarget.value = "";
      if (!files.length) return;
      Promise.resolve(act?.addComposerAttachments?.(files))
        .then((handled) => {
          if (!handled) act?.focusComposer?.();
        })
        .catch(() => {});
    };

    return jsxs(Fragment, {
      children: [
        jsx("input", {
          ref: fileRef,
          type: "file",
          multiple: true,
          className: "hidden",
          onChange: handleFileChange,
        }),
        jsx("input", {
          ref: dirRef,
          type: "file",
          multiple: true,
          webkitdirectory: "",
          directory: "",
          className: "hidden",
          onChange: handleFileChange,
        }),
        jsxs(Popover, {
          open,
          onOpenChange: setOpen,
          children: [
            jsx(PopoverTrigger, {
              render: jsx("button", {
                type: "button",
                onPointerDown: preventDefault,
                "aria-label": isZh ? "附加文件、对话或上下文" : "Attach files, threads, or context",
                className: "t3e-plus-btn inline-flex shrink-0 cursor-pointer items-center justify-center",
              }),
              children: jsx(PlusIcon, {}),
            }),
            jsx(PopoverPopup, {
              side: "top",
              align: "start",
              sideOffset: 10,
              padding: "none",
              "aria-label": isZh ? "附加内容菜单" : "Attachments menu",
              children: open ? jsx(T3ComposerPlusMenuBody, { open, setOpen, fileRef, dirRef, act }) : null,
            }),
          ],
        }),
      ],
    });
  });

  function T3ComposerPlusMenuBody({ open, setOpen, fileRef, dirRef, act }) {
    const isZh = t3UrIsZh();
    const fmtFn = useI18n();
    const [query, setQuery] = useState("");
    const [activeIdx, setActiveIdx] = useState(0);
    const searchRef = useRef(null);
    const listRef = useRef(null);

    const draftTarget = act?.composerDraftTarget;
    const draftSelector = useCallback(
      (state) => {
        if (!open || !draftTarget) return T3_EMPTY_DRAFT;
        return state.getComposerDraft(draftTarget) || T3_EMPTY_DRAFT;
      },
      [open, draftTarget]
    );
    const draft = composerDraftStore(draftSelector);

    const draftPrompt = typeof draft?.prompt === "string" ? draft.prompt : "";
    const draftThreadContexts = Array.isArray(draft?.threadContexts) ? draft.threadContexts : T3_EMPTY_ARR;
    const draftReviewComments = Array.isArray(draft?.reviewComments) ? draft.reviewComments : T3_EMPTY_ARR;
    const draftEnvContexts = Array.isArray(draft?.environmentContexts) ? draft.environmentContexts : T3_EMPTY_ARR;

    const attachedThreadKeys = useMemo(() => {
      const keys = new Set();
      for (const tc of draftThreadContexts) {
        const k = t3ThreadCtxKey(tc);
        if (k) keys.add(k);
        if (tc?.contextId) keys.add(tc.contextId);
      }
      return keys;
    }, [draftThreadContexts]);

    const attachedPrNums = useMemo(() => {
      const nums = new Set();
      for (const rc of draftReviewComments) {
        const n = t3ReviewCommentPrNum(rc);
        if (n !== null) nums.add(n);
      }
      return nums;
    }, [draftReviewComments]);

    const attachedEnvIds = useMemo(() => {
      const ids = new Set();
      for (const ec of draftEnvContexts) {
        const id = t3EnvCtxId(ec);
        if (id) ids.add(id);
        if (ec?.contextId) ids.add(ec.contextId);
      }
      return ids;
    }, [draftEnvContexts]);

    const defaultThreadTitle = isZh ? "历史对话" : "Thread";

    const isThreadAttached = (th) => {
      if (!th || draftThreadContexts.length === 0) return false;
      if (attachedThreadKeys.has(th.environmentId + ":" + th.id)) return true;
      try {
        const cid = makeThreadContext({ environmentId: th.environmentId, threadId: th.id }, th.title || defaultThreadTitle)?.contextId;
        if (cid && attachedThreadKeys.has(cid)) return true;
      } catch {}
      return false;
    };

    const isEnvAttached = (env) => {
      if (!env || draftEnvContexts.length === 0) return false;
      if (attachedEnvIds.has(env.environmentId)) return true;
      try {
        const cid = makeEnvironmentContext(env.environmentId, env.label)?.contextId;
        if (cid && attachedEnvIds.has(cid)) return true;
      } catch {}
      return false;
    };

    const q = query.trim();
    const qLower = q.toLowerCase();
    const linkedMap = act?.linkedEnvironments;
    const threadEnvIds = useMemo(() => {
      if (!open || !act?.environmentId) return T3_EMPTY_ARR;
      const ids = [act.environmentId];
      if (linkedMap && typeof linkedMap.keys === "function") {
        for (const id of linkedMap.keys()) if (id && id !== act.environmentId) ids.push(id);
      }
      return ids;
    }, [open, act?.environmentId, linkedMap]);
    const threadShells = useThreadShells(open);
    useSearchThreads(threadEnvIds, q, T3_TITLES_ONLY);

    const fileQueryArgs = useMemo(
      () => ({
        environmentId: act?.environmentId || "",
        cwd: open && act?.environmentId ? (act?.gitCwd ?? null) : null,
        query: open && act?.environmentId ? q : null,
      }),
      [open, q, act?.environmentId, act?.gitCwd]
    );
    const fileSearch = useFileSearch(fileQueryArgs, fmtFn);

    const prRequests = useMemo(() => {
      if (!open || !act?.environmentId || !act?.pullRequestProjectId) return T3_EMPTY_ARR;
      return [
        {
          environmentId: act.environmentId,
          input: { state: "open", projectId: act.pullRequestProjectId, limit: 20, ...(q ? { query: q } : {}) },
        },
      ];
    }, [open, act?.environmentId, act?.pullRequestProjectId, q]);
    const prQuery = usePullRequestsQuery(prRequests);

    const allEnvs = useAllEnvironments();
    const envMachines = useEnvironmentMachines();
    const envSelector = useMemo(
      () => canAttachEnvSelector(act?.environmentId ?? ""),
      [act?.environmentId]
    );
    const rawCanAttachEnv = useStore(envSelector);
    const canAttachEnv = Boolean(act?.environmentId && rawCanAttachEnv);

    const threadRef = act?.routeThreadRef ?? null;
    const openSurfaces = rightPanelStore((state) => {
      if (!open || !threadRef) return T3_EMPTY_ARR;
      return getPanelState(state.byThreadKey, threadRef)?.surfaces ?? T3_EMPTY_ARR;
    });
    const previewState = usePreviewState(open ? threadRef : null);

    useEffect(() => {
      if (!open) return;
      setQuery("");
      setActiveIdx(0);
      const rafId = window.requestAnimationFrame?.(() => searchRef.current?.focus());
      return () => {
        if (rafId != null) window.cancelAnimationFrame?.(rafId);
      };
    }, [open]);

    useEffect(() => {
      setActiveIdx(0);
    }, [query]);

    const finishSelect = (opts) => {
      if (opts?.keepOpen) {
        window.requestAnimationFrame?.(() => searchRef.current?.focus());
      } else {
        setOpen(false);
        window.requestAnimationFrame?.(() => act?.focusComposer?.());
      }
    };

    const runInsert = (token, opts) => {
      const keepOpen = Boolean(opts?.keepOpen);
      if (!keepOpen) setOpen(false);
      window.requestAnimationFrame?.(() => {
        act?.insertText?.(token, { ensureLeadingBoundary: true, focus: !keepOpen });
        if (keepOpen) {
          searchRef.current?.focus();
        } else {
          act?.focusAtEnd?.();
        }
      });
    };

    const noteAlreadyAttached = (opts) => {
      if (opts?.keepOpen) return;
      setOpen(false);
      window.requestAnimationFrame?.(() => act?.focusAtEnd?.());
    };

    const toggleThread = (th, opts) => {
      if (!th) return;
      if (act?.composerDraftTarget) {
        try {
          if (isThreadAttached(th)) {
            let targetCid = null;
            try {
              targetCid = makeThreadContext({ environmentId: th.environmentId, threadId: th.id }, th.title || defaultThreadTitle)?.contextId;
            } catch {}
            const targetKey = th.environmentId + ":" + th.id;
            const next = draftThreadContexts.filter(
              (tc) => t3ThreadCtxKey(tc) !== targetKey && (!targetCid || tc?.contextId !== targetCid)
            );
            composerDraftStore.getState().setThreadContexts(act.composerDraftTarget, next);
          } else {
            const ref = { environmentId: th.environmentId, threadId: th.id };
            composerDraftStore.getState().addThreadContexts(
              act.composerDraftTarget,
              [makeThreadContext(ref, th.title || defaultThreadTitle)],
              { insertAtCaret: false }
            );
          }
          finishSelect(opts);
          return;
        } catch {}
      }
      runInsert("@", opts);
    };

    const togglePr = (pr, opts) => {
      if (!pr) return;
      if (act?.composerDraftTarget && attachedPrNums.has(pr.number)) {
        try {
          const next = draftReviewComments.filter((rc) => t3ReviewCommentPrNum(rc) !== pr.number);
          composerDraftStore.getState().setReviewComments(act.composerDraftTarget, next);
          finishSelect(opts);
          return;
        } catch {}
      }
      if (act?.composerDraftTarget && pr.url && pr.title) {
        try {
          const ctx = makePrReviewComment({
            number: pr.number,
            title: pr.title,
            url: pr.url,
            headBranch: pr.headBranch ?? "",
            baseBranch: pr.baseBranch ?? "",
            state: pr.state ?? "open",
            isDraft: pr.isDraft === true,
          });
          composerDraftStore.getState().addReviewComment(act.composerDraftTarget, ctx, { insertAtCaret: false });
          finishSelect(opts);
          return;
        } catch {}
      }
      runInsert("#" + pr.number + " ", opts);
    };

    const toggleEnvironment = (env, opts) => {
      if (!env) return;
      if (act?.composerDraftTarget) {
        try {
          if (isEnvAttached(env)) {
            let targetCid = null;
            try {
              targetCid = makeEnvironmentContext(env.environmentId, env.label)?.contextId;
            } catch {}
            const next = draftEnvContexts.filter(
              (ec) => t3EnvCtxId(ec) !== env.environmentId && (!targetCid || ec?.contextId !== targetCid)
            );
            composerDraftStore.getState().setEnvironmentContexts(act.composerDraftTarget, next);
          } else {
            const ctx = makeEnvironmentContext(env.environmentId, env.label);
            composerDraftStore.getState().addEnvironmentContexts(act.composerDraftTarget, [ctx], { insertAtCaret: false });
          }
          finishSelect(opts);
          return;
        } catch {}
      }
      runInsert("@" + env.label + " ", opts);
    };

    const matchQ = (title, desc = "") => !qLower || (String(title) + " " + String(desc)).toLowerCase().includes(qLower);

    const localAttachItems = act?.canAttach
      ? [
          {
            key: "attach-files",
            icon: jsx(T3Glyph, { name: "paperclip", className: "t3e-menu-icon" }),
            label: isZh ? "本地文件与图片" : "Local files & images",
            hint: isZh ? "从电脑选择代码、文档或截图附加到消息" : "Attach code, docs, or screenshots from computer",
            attached: false,
            onSelect: () => {
              setOpen(false);
              fileRef.current?.click();
            },
          },
          {
            key: "attach-folder",
            icon: jsx(T3Glyph, { name: "folder", className: "t3e-menu-icon" }),
            label: isZh ? "本地文件夹" : "Local folder",
            hint: isZh ? "批量附加整个目录中的文件" : "Attach all files from a directory",
            attached: false,
            onSelect: () => {
              setOpen(false);
              dirRef.current?.click();
            },
          },
        ].filter((it) => matchQ(it.label, it.hint))
      : [];

    const linkedPrs = act?.pullRequestProjectId
      ? filterLinkedPrs(act?.pullRequests ?? T3_EMPTY_ARR, act.pullRequestProjectId)
      : T3_EMPTY_ARR;
    const prByNum = new Map();
    for (const pr of linkedPrs) if (pr && pr.number) prByNum.set(pr.number, pr);
    for (const pr of prQuery?.data?.entries ?? T3_EMPTY_ARR) {
      if (pr && pr.number && !prByNum.has(pr.number)) prByNum.set(pr.number, pr);
    }
    const prItems = Array.from(prByNum.values()).filter((pr) =>
      matchQ("#" + pr.number + " " + (pr.title || ""), pr.repository || "")
    );

    const sessions = previewState?.sessions || {};
    const surfaceItems = (Array.isArray(openSurfaces) ? openSurfaces : [])
      .map((sf) => {
        if (!sf || !sf.id) return null;
        if (sf.kind === "file" && sf.relativePath) {
          const name = basename(sf.relativePath) || sf.relativePath;
          const attached = t3PromptHasToken(draftPrompt, "@", sf.relativePath);
          return {
            key: "sf:" + sf.id,
            icon: jsx(T3Glyph, { name: "file", className: "t3e-menu-icon" }),
            label: name,
            hint: sf.relativePath !== name ? sf.relativePath : "",
            tag: isZh ? "已打开文件" : "Open file",
            attached,
            onSelect: (opts) => (attached ? noteAlreadyAttached(opts) : runInsert("@" + sf.relativePath + " ", opts)),
          };
        }
        if (sf.kind === "preview" && sf.resourceId) {
          const snap = sessions[sf.resourceId];
          const url = snap?.navStatus?._tag === "Success" ? snap.navStatus.url : snap?.url || "";
          const title = snap?.title || snap?.navStatus?.title || sf.title || "";
          if (!url) return null;
          let hostName = url;
          try {
            hostName = new URL(url).host || url;
          } catch {}
          return {
            key: "sf:" + sf.id,
            icon: jsx(T3Glyph, { name: "globe", className: "t3e-menu-icon" }),
            label: title || hostName,
            hint: hostName,
            tag: isZh ? "浏览器标签" : "Browser tab",
            attached: draftPrompt.includes(url),
            onSelect: (opts) =>
              draftPrompt.includes(url)
                ? noteAlreadyAttached(opts)
                : runInsert(title ? "[" + title + "](" + url + ") " : url + " ", opts),
          };
        }
        if (sf.kind === "pull-request" && sf.number) {
          const fullPr = prByNum.get(sf.number) || { number: sf.number, title: sf.title };
          return {
            key: "sf:" + sf.id,
            icon: jsx(T3Glyph, { name: "pr", className: "t3e-menu-icon" }),
            label: "#" + sf.number,
            hint: fullPr.title || "Pull Request",
            tag: isZh ? "已打开 PR" : "Open PR",
            attached: attachedPrNums.has(sf.number),
            onSelect: (opts) => togglePr(fullPr, opts),
          };
        }
        return null;
      })
      .filter((it) => it && matchQ(it.label, it.hint || ""));

    const fileMatches = Array.isArray(fileSearch?.entries)
      ? fileSearch.entries.slice(0, q.length > 0 ? 20 : 12)
      : T3_EMPTY_ARR;

    const envItems =
      canAttachEnv && Array.isArray(allEnvs)
        ? allEnvs.filter(
            (env) =>
              env &&
              env.environmentId &&
              env.environmentId !== act?.environmentId &&
              matchQ(env.label || "", envMachines?.get?.(env.environmentId) || "")
          )
        : T3_EMPTY_ARR;

    const rawSkills = Array.isArray(act?.skills) ? act.skills : T3_EMPTY_ARR;
    const skillItems = rawSkills.filter(
      (sk) => sk && sk.name && matchQ(sk.name, sk.shortDescription || sk.description || "")
    );

    const recentThreads = (Array.isArray(threadShells) ? threadShells : T3_EMPTY_ARR)
      .filter(
        (th) =>
          th &&
          th.id &&
          th.id !== act?.activeThreadId &&
          th.archivedAt === null &&
          th.title &&
          (th.environmentId === act?.environmentId || linkedMap?.has?.(th.environmentId))
      )
      .filter((th) => matchQ(th.title, linkedMap?.get?.(th.environmentId) || ""))
      .sort((a, b) => (t3ParseTimestamp(b.updatedAt ?? b.createdAt) || 0) - (t3ParseTimestamp(a.updatedAt ?? a.createdAt) || 0))
      .slice(0, 40);

    const showFilesSection = Boolean(act?.gitCwd) && (fileMatches.length > 0 || fileSearch?.isPending);

    const sections = [];
    if (localAttachItems.length > 0)
      sections.push({ key: "local", title: isZh ? "添加附件" : "Attachments", items: localAttachItems });
    if (surfaceItems.length > 0)
      sections.push({ key: "surfaces", title: isZh ? "当前标签页" : "Open tabs", items: surfaceItems });
    if (showFilesSection) {
      sections.push({
        key: "files",
        title: isZh ? "工作区文件" : "Workspace files",
        emptyHint:
          fileSearch?.isPending && fileMatches.length === 0
            ? isZh
              ? "正在读取工作区文件..."
              : "Loading workspace files..."
            : null,
        items: fileMatches.map((entry) => {
          const base = basename(entry.path) || entry.path;
          const dir = entry.path.slice(0, Math.max(0, entry.path.lastIndexOf("/")));
          const attached = t3PromptHasToken(draftPrompt, "@", entry.path);
          return {
            key: "file:" + entry.kind + ":" + entry.path,
            icon: jsx(T3Glyph, { name: entry.kind === "directory" ? "folder" : "file", className: "t3e-menu-icon" }),
            label: base,
            hint: dir,
            tag: "@",
            attached,
            onSelect: (opts) => (attached ? noteAlreadyAttached(opts) : runInsert("@" + entry.path + " ", opts)),
          };
        }),
      });
    }
    if (prItems.length > 0) {
      sections.push({
        key: "prs",
        title: "Pull Requests",
        items: prItems.map((pr) => ({
          key: "pr:" + pr.number,
          icon: jsx(T3Glyph, { name: "pr", className: "t3e-menu-icon" }),
          label: "#" + pr.number,
          hint: pr.title || pr.repository || "Pull Request",
          tag: "PR",
          attached: attachedPrNums.has(pr.number),
          onSelect: (opts) => togglePr(pr, opts),
        })),
      });
    }
    if (envItems.length > 0) {
      sections.push({
        key: "envs",
        title: isZh ? "联机环境" : "Environments",
        items: envItems.map((env) => ({
          key: "env:" + env.environmentId,
          icon: jsx(T3Glyph, { name: "server", className: "t3e-menu-icon" }),
          label: env.label,
          tag: isZh ? "远程机器" : "Remote",
          attached: isEnvAttached(env),
          onSelect: (opts) => toggleEnvironment(env, opts),
        })),
      });
    }
    if (skillItems.length > 0) {
      sections.push({
        key: "skills",
        title: isZh ? "技能与插件" : "Skills & plugins",
        items: skillItems.map((sk) => {
          const attached = t3PromptHasToken(draftPrompt, "$", sk.name);
          return {
            key: "skill:" + sk.name,
            icon: jsx(T3Glyph, { name: "skill", className: "t3e-menu-icon" }),
            label: sk.name,
            hint: sk.shortDescription || sk.description || (isZh ? "为本次消息附加技能" : "Attach skill to this message"),
            tag: "$",
            attached,
            onSelect: (opts) => (attached ? noteAlreadyAttached(opts) : runInsert("$" + sk.name + " ", opts)),
          };
        }),
      });
    }
    if (recentThreads.length > 0) {
      sections.push({
        key: "threads",
        title: isZh ? "历史对话" : "Recent threads",
        items: recentThreads.map((th) => {
          const machine = th.environmentId !== act?.environmentId ? linkedMap?.get?.(th.environmentId) : null;
          const tagLabel =
            machine || (th.lineage?.sideChat ? (isZh ? "侧边对话" : "Side chat") : isZh ? "历史对话" : "Thread");
          return {
            key: "th:" + th.environmentId + ":" + th.id,
            icon: jsx(T3Glyph, { name: "chat", className: "t3e-menu-icon" }),
            label: th.title,
            tag: tagLabel,
            attached: isThreadAttached(th),
            onSelect: (opts) => toggleThread(th, opts),
          };
        }),
      });
    }

    const flatItems = [];
    const renderedSections = sections.map((sec) => ({
      ...sec,
      items: sec.items.map((it) => ({ ...it, idx: flatItems.push(it) - 1 })),
    }));
    const hasAny = flatItems.length > 0 || showFilesSection;
    const safeActiveIdx = flatItems.length > 0 ? Math.max(0, Math.min(activeIdx, flatItems.length - 1)) : -1;

    const moveActive = (next) => {
      setActiveIdx(next);
      window.requestAnimationFrame?.(() => {
        listRef.current?.querySelector('[data-t3e-plus-idx="' + next + '"]')?.scrollIntoView({ block: "nearest" });
      });
    };

    const handlePanelKeyDown = (ev) => {
      if (ev.nativeEvent?.isComposing || ev.keyCode === 229) return;
      if (ev.key === "ArrowDown") {
        if (flatItems.length === 0) return;
        ev.preventDefault();
        ev.stopPropagation();
        moveActive((safeActiveIdx + 1) % flatItems.length);
      } else if (ev.key === "ArrowUp") {
        if (flatItems.length === 0) return;
        ev.preventDefault();
        ev.stopPropagation();
        moveActive((safeActiveIdx - 1 + flatItems.length) % flatItems.length);
      } else if (ev.key === "Enter") {
        if (safeActiveIdx < 0 || !flatItems[safeActiveIdx]) return;
        ev.preventDefault();
        ev.stopPropagation();
        flatItems[safeActiveIdx].onSelect?.({ keepOpen: ev.shiftKey });
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        if (query) {
          setQuery("");
          setActiveIdx(0);
        } else {
          setOpen(false);
        }
      }
    };

    const searchPlaceholder = isZh
      ? "搜索要附加的文件、标签页、PR、对话或技能..."
      : "Search files, tabs, PRs, threads, or skills...";
    const attachedLabel = isZh ? "已附加" : "Attached";

    return jsxs("div", {
      className: "t3e-plus-panel",
      onKeyDown: handlePanelKeyDown,
      children: [
        jsxs("div", {
          className: "t3e-plus-search-wrap",
          children: [
            jsx(T3Glyph, { name: "search", className: "t3e-plus-search-icon" }),
            jsx("input", {
              ref: searchRef,
              type: "text",
              role: "combobox",
              "aria-autocomplete": "list",
              "aria-expanded": open && flatItems.length > 0,
              "aria-controls": "t3e-plus-listbox",
              "aria-activedescendant": safeActiveIdx >= 0 ? `t3e-plus-opt-${safeActiveIdx}` : undefined,
              "aria-label": searchPlaceholder,
              value: query,
              onChange: (ev) => setQuery(ev.target.value),
              placeholder: searchPlaceholder,
              className: "t3e-model-search",
            }),
          ],
        }),
        jsxs("div", {
          ref: listRef,
          id: "t3e-plus-listbox",
          role: "listbox",
          className: "t3e-plus-list",
          children: [
            renderedSections.map((sec) =>
              jsxs(
                Fragment,
                {
                  children: [
                    jsx("div", { className: "t3e-plus-sec", children: sec.title }),
                    sec.emptyHint
                      ? jsx("div", { className: "t3e-plus-empty-hint", children: sec.emptyHint })
                      : sec.items.map((item) =>
                          jsx(
                            T3PlusMenuItem,
                            {
                              icon: item.icon,
                              label: item.label,
                              hint: item.hint,
                              tag: item.tag,
                              attached: item.attached,
                              attachedLabel,
                              active: item.idx === safeActiveIdx,
                              idx: item.idx,
                              onHover: () => {
                                if (activeIdx !== item.idx) setActiveIdx(item.idx);
                              },
                              onSelect: item.onSelect,
                            },
                            item.key
                          )
                        ),
                  ],
                },
                sec.key
              )
            ),
            !hasAny
              ? jsx("div", {
                  className: "px-3 py-5 text-center text-xs text-muted-foreground",
                  children: isZh ? "未找到可附加的文件、对话、PR 或技能" : "No matching files, threads, PRs, or skills",
                })
              : null,
          ],
        }),
        jsx("div", {
          className: "t3e-plus-footer",
          children: jsx("span", {
            className: "truncate",
            children: isZh
              ? "↑↓ 选择 · Enter 附加 · Shift+Enter 连续附加 · Esc 关闭"
              : "↑↓ Select · Enter Attach · Shift+Enter Keep open · Esc Close",
          }),
        }),
      ],
    });
  }

  function T3Tip({ label, side = "top", children }) {
    if (!label) return children;
    return jsxs(Tooltip, {
      children: [
        jsx(TooltipTrigger, { render: children }),
        jsx(TooltipPopup, { side, sideOffset: 6, children: label }),
      ],
    });
  }

  const T3_PERM_COPY_ZH = {
    "approval-required": {
      title: "请求批准",
      desc: "编辑外部文件和使用互联网时始终询问",
      short: "请求批准",
    },
    "auto-accept-edits": {
      title: "自动批准编辑",
      desc: "自动批准工作区文件编辑，其他操作请求批准",
      short: "自动编辑",
    },
    auto: {
      title: "帮我批准",
      desc: "仅对检测到的风险操作请求批准",
      short: "帮我批准",
    },
    "full-access": {
      title: "完全访问权限",
      desc: "可不受限制地访问互联网和你电脑上的任何文件",
      short: "完全访问",
    },
  };

  function T3ComposerPermissionsBtn() {
    const isZh = t3UrIsZh();
    const ctx = useContext(T3ComposerCtx);
    const [open, setOpen] = useState(false);
    const options = ctx?.runtimeModeOptions;
    const runtimeMode = ctx?.runtimeMode;
    const onChange = ctx?.onRuntimeModeChange;
    if (!Array.isArray(options) || options.length === 0) return null;
    const current = options.find((o) => o.mode === runtimeMode) || options[0];
    if (!current) return null;
    const Icon = current.icon;
    const isFullAccess = current.mode === "full-access";
    const curCopy = isZh ? T3_PERM_COPY_ZH[current.mode] : null;
    const triggerLabel = curCopy?.short || current.label;

    return jsxs(Popover, {
      open,
      onOpenChange: setOpen,
      children: [
        jsx(PopoverTrigger, {
          render: jsx("button", {
            type: "button",
            onPointerDown: preventDefault,
            "data-composer-permissions-trigger": true,
            "data-t3e-own-perm": "true",
            "data-full-access": isFullAccess ? "true" : "false",
            "aria-label": triggerLabel,
            className: "t3e-perm-btn",
          }),
          children: [
            Icon ? jsx(Icon, { "aria-hidden": "true", className: "size-3.5 shrink-0" }) : null,
            jsx("span", { className: "t3e-permissions-label truncate leading-none", children: triggerLabel }),
          ],
        }),
        jsx(PopoverPopup, {
          side: "top",
          align: "start",
          sideOffset: 10,
          padding: "compact",
          initialFocus: false,
          "aria-label": isZh ? "权限控制" : "Permissions",
          children: open
            ? jsxs("div", {
                className: "t3e-card t3e-perm-card",
                children: [
                  jsx("div", {
                    className: "t3e-perm-hdr",
                    children: isZh ? "应如何批准操作？" : "How should actions be approved?",
                  }),
                  options.map((opt) => {
                    const OptIcon = opt.icon;
                    const copy = isZh ? T3_PERM_COPY_ZH[opt.mode] : null;
                    const isSelected = opt.mode === current.mode;
                    const isDanger = opt.mode === "full-access";
                    const isDisabled = opt.disabledReason !== void 0;
                    return jsxs(
                      "button",
                      {
                        type: "button",
                        disabled: isDisabled,
                        "aria-pressed": isSelected,
                        "data-danger": isDanger ? "true" : "false",
                        "data-selected": isSelected ? "true" : "false",
                        className: "t3e-perm-opt",
                        onClick: () => {
                          if (isDisabled) return;
                          if (opt.mode !== runtimeMode) onChange?.(opt.mode);
                          setOpen(false);
                        },
                        children: [
                          jsx("span", {
                            className: "t3e-perm-opt-icon",
                            children: OptIcon ? jsx(OptIcon, { "aria-hidden": "true", className: "size-4" }) : null,
                          }),
                          jsxs("span", {
                            className: "t3e-perm-opt-body",
                            children: [
                              jsx("span", { className: "t3e-perm-opt-title", children: copy?.title || opt.label }),
                              jsx("span", {
                                className: "t3e-perm-opt-desc",
                                children: opt.disabledReason || copy?.desc || opt.description || "",
                              }),
                            ],
                          }),
                          isSelected ? jsx(T3Glyph, { name: "check", className: "t3e-perm-check" }) : null,
                        ],
                      },
                      opt.mode
                    );
                  }),
                ],
              })
            : null,
        }),
      ],
    });
  }

  function T3ComposerQuotaRing({ providerInstanceId, activeModel } = {}) {
    const ctx = useContext(T3RingsCtx);
    const [open, setOpen] = useState(false);
    const tFn = useFormatMessage();
    const fmtFn = useI18n();
    const nowStr = useMinuteNow();
    const now = Date.parse(`${nowStr}:00Z`);
    const activeInstanceId = providerInstanceId ?? ctx?.providerInstanceId ?? null;
    const { paired, windows } = t3ReadQuota(ctx, activeInstanceId, now, fmtFn);
    if (!paired.length) return null;
    const model = activeModel || (ctx?.providerInstanceId === activeInstanceId ? ctx?.activeModel : "");
    const modelQuota = t3SelectPrimaryQuotaForModel(windows, model);
    const primary = modelQuota ?? paired.find(({ title }) => t3BaseWindowName(title).toLowerCase() === "overall")
      ?? (!model && paired.length === 1 ? paired[0] : null);
    const providerEntry = (ctx?.providers || []).find((p) => p && p.instanceId === activeInstanceId);
    const providerName = providerEntry?.displayName || "";
    const isDual = primary?.kind === "dual";
    const sPct = primary ? getWindowLeftPct(quotaWindows(primary)[0]) : null;
    const lPct = isDual ? getWindowLeftPct(primary.longWindow) : null;
    const sCol = sPct === null ? "currentColor" : t3QuotaColor(sPct, false);
    const lCol = lPct !== null ? t3QuotaColor(lPct, true) : sCol;
    const displayPct = isDual ? Math.min(sPct, lPct) : sPct;
    const textCol = displayPct !== null && displayPct <= 20 ? t3QuotaColor(displayPct, false) : undefined;
    const isZh = t3UrIsZh();
    const quotaAria = !primary
      ? (isZh ? "查看全部额度" : "View all quotas")
      : isZh
      ? providerName
        ? `${providerName} · ${primary.title} 额度剩余 ${sPct}%，悬停查看全部额度`
        : `${primary.title} 额度剩余 ${sPct}%，悬停查看全部额度`
      : providerName
      ? `${providerName} · ${primary.title} ${sPct}% remaining, hover for quota details`
      : `${primary.title} ${sPct}% remaining, hover for quota details`;
    return jsxs(Popover, {
      open,
      onOpenChange: setOpen,
      children: [
        jsx(PopoverTrigger, {
          openOnHover: true,
          delay: 80,
          closeDelay: 160,
          render: jsx("button", {
            type: "button",
            onPointerDown: preventDefault,
            "aria-label": quotaAria,
            className: "t3e-pill inline-flex shrink-0 cursor-pointer items-center gap-1.5 font-medium tabular-nums text-foreground",
          }),
          children: [
            isDual
              ? jsx(T3RingSvg, { size: 16, outerPct: lPct, innerPct: sPct, outerColor: lCol, innerColor: sCol, stroke: 1.8, gap: 1.4 })
              : jsx(T3RingSvg, { size: 16, outerPct: sPct, innerPct: null, outerColor: sCol, stroke: 2.0 }),
            jsx("span", { className: "t3e-q-text leading-none", style: textCol ? { color: textCol } : undefined, children: sPct === null ? (isZh ? "额度" : "Usage") : `${sPct}%` }),
          ],
        }),
        jsx(PopoverPopup, {
          side: "top",
          align: "start",
          sideOffset: 10,
          padding: "compact",
          "aria-label": isZh ? "用量" : "Usage",
          children: open
            ? jsx(T3QuotaPopoverCard, {
                paired,
                now,
                tFn,
                fmtFn,
                activeQuota: modelQuota,
                providerName,
                onClose: () => setOpen(false),
              })
            : null,
        }),
      ],
    });
  }

  function T3ComposerContextRing() {
    const isZh = t3UrIsZh();
    const usage = useContext(T3ContextWindowCtx);
    const stats = useContext(T3ThreadStatsCtx);
    const liveFromCtx = useContext(T3LiveSpeedCtx);
    const [open, setOpen] = useState(false);
    const loc = useLocale();
    const liveProj = typeof stats?.getLiveProjection === "function" ? stats.getLiveProjection() : null;
    const effectiveTurnItems = Array.isArray(liveProj?.turnItems) ? liveProj.turnItems : stats?.turnItems;
    const effectiveMessages = Array.isArray(liveProj?.messages) ? liveProj.messages : stats?.messages;
    const effectiveProviderTurns = Array.isArray(liveProj?.providerTurns) ? liveProj.providerTurns : stats?.providerTurns;
    const effectiveActiveThreadId = liveProj?.thread?.activeProviderThreadId ?? stats?.activeProviderThreadId;
    const liveFromProvider = liveFromCtx && Number.isFinite(liveFromCtx.value) ? liveFromCtx : null;
    const liveFallback = useMemo(
      () =>
        liveFromProvider || stats?.hasLiveAtom
          ? null
          : t3CollectLiveTurnOutput(effectiveProviderTurns, effectiveActiveThreadId, effectiveTurnItems),
      [liveFromProvider, stats?.hasLiveAtom, effectiveProviderTurns, effectiveActiveThreadId, effectiveTurnItems]
    );
    const liveRate = liveFromProvider
      ? liveFromProvider.value
      : (liveFallback ? t3UpdateSpeedTracker(t3CreateSpeedTracker(), liveFallback)?.value ?? null : null);
    const isLive = liveRate !== null && Number.isFinite(liveRate);
    const liveIdle = liveFromProvider ? Boolean(liveFromProvider.idle) : false;
    const lastTurnRate = useMemo(
      () => (isLive ? null : t3LastTurnOutputRate(effectiveProviderTurns, effectiveActiveThreadId, effectiveTurnItems)),
      [isLive, effectiveProviderTurns, effectiveActiveThreadId, effectiveTurnItems]
    );
    const displayRate = isLive ? liveRate : lastTurnRate;
    const speedText = displayRate !== null && Number.isFinite(displayRate) ? t3FormatSpeedValue(displayRate, loc, isLive) : null;
    if (!usage && speedText === null) return null;
    const maxT = usage && usage.maxTokens != null && usage.maxTokens > 0 ? usage.maxTokens : null;
    const rawPct =
      usage && maxT !== null && Number.isFinite(usage.usedPercentage)
        ? Math.max(0, Math.min(100, usage.usedPercentage))
        : null;
    const pct = rawPct !== null ? Math.round(rawPct) : 0;
    const pctText = usage ? t3FormatPct(rawPct) : null;
    const usedText = usage ? formatCompactTokens(usage.usedTokens) : null;
    const costText = usage ? t3FormatCost(usage.cost) : null;
    const ctxSummary = usage ? [pctText ?? usedText, costText].filter(Boolean).join(" · ") : "";
    const speedLabel = speedText !== null ? `${speedText} tok/s` : "";
    const showLiveDot = isLive && !liveIdle;
    const ariaParts = [ctxSummary && (isZh ? `上下文 ${ctxSummary}` : `Context ${ctxSummary}`), speedLabel].filter(Boolean);
    const col = rawPct !== null ? t3ContextColor(pct) : "currentColor";
    return jsxs(Popover, {
      open,
      onOpenChange: setOpen,
      children: [
        jsx(PopoverTrigger, {
          openOnHover: true,
          delay: 80,
          closeDelay: 160,
          render: jsx("button", {
            type: "button",
            onPointerDown: preventDefault,
            "aria-label": ariaParts.length
              ? isZh
                ? `${ariaParts.join("，")}，悬停查看统计详情`
                : `${ariaParts.join(", ")}, hover for details`
              : isZh
              ? "上下文与统计"
              : "Context & stats",
            className:
              "t3e-pill t3e-context-trigger me-1 inline-flex shrink-0 cursor-pointer items-center gap-1.5 font-medium tabular-nums text-muted-foreground",
          }),
          children: [
            ctxSummary
              ? jsx("span", {
                  className: "t3e-ctx-text leading-none",
                  style: rawPct !== null && pct >= 80 ? { color: col } : undefined,
                  children: ctxSummary,
                })
              : null,
            ctxSummary && speedText !== null
              ? jsx("span", { className: "t3e-ctx-text t3e-ctx-speed-sep opacity-45 leading-none", "aria-hidden": true, children: "·" })
              : null,
            speedText !== null
              ? jsxs("span", {
                  className: "t3e-ctx-speed leading-none",
                  "data-idle": !showLiveDot ? "true" : undefined,
                  children: [
                    showLiveDot ? jsx("span", { className: "t3e-ctx-speed-dot", "aria-hidden": true }) : null,
                    speedLabel,
                  ],
                })
              : null,
            usage
              ? jsx(T3RingSvg, { size: 16, outerPct: pct, innerPct: null, outerColor: col, stroke: 2.0, trackOpacity: 0.22 })
              : null,
          ],
        }),
        jsx(PopoverPopup, {
          side: "top",
          align: "end",
          sideOffset: 10,
          padding: "compact",
          "aria-label": isZh ? "上下文与统计" : "Context & stats",
          children: open ? jsx(T3ContextPopoverCard, { usage, loc }) : null,
        }),
      ],
    });
  }

  // Ultra 粒子终点相对球心的偏移（px）与起飞延时（ms）。
  const T3_BURST_SPARKS = [
    [-3,-34,0], [15,-29,8], [30,-19,0], [34,-2,12], [26,20,0], [12,31,10],
    [-6,34,0], [-22,26,14], [-32,9,0], [-32,-10,8], [-21,-26,0], [7,-24,6],
    [24,-9,0], [20,10,10], [-9,21,0], [-25,-5,12],
  ];

  // 18 independently wandering micro-stars: [x%, y%, sizePx, opacity, scale, wxPx, wyPx, wanderSec, twinkleSec, phaseSec]
  const T3_STARFIELD = [
    [6, 30, 2.6, 0.88, 0.92, 4, -3, 2.8, 2.2, -0.4],
    [12, 68, 2.2, 0.62, 0.72, -3, 4, 3.6, 2.9, -1.5],
    [18, 42, 3.0, 0.96, 1.04, 5, 2, 2.4, 1.9, -0.9],
    [24, 78, 2.2, 0.56, 0.68, -4, -3, 4.1, 3.3, -2.2],
    [30, 24, 2.5, 0.82, 0.86, 3, 4, 3.2, 2.6, -0.6],
    [36, 58, 2.9, 0.90, 0.96, -5, -2, 2.7, 2.1, -1.8],
    [42, 34, 2.1, 0.58, 0.65, 4, 3, 4.4, 3.4, -2.7],
    [48, 72, 2.8, 0.86, 0.92, -3, -4, 2.9, 2.3, -1.1],
    [54, 44, 2.4, 0.72, 0.78, 5, -2, 3.7, 2.8, -0.3],
    [60, 22, 3.1, 0.98, 1.06, -4, 3, 2.3, 1.8, -1.6],
    [66, 66, 2.2, 0.60, 0.70, 3, -4, 4.0, 3.1, -2.4],
    [72, 38, 2.6, 0.84, 0.88, -5, 2, 3.1, 2.4, -0.8],
    [78, 76, 2.7, 0.80, 0.90, 4, -3, 3.4, 2.7, -1.9],
    [83, 48, 2.1, 0.64, 0.68, -3, 4, 4.5, 3.5, -2.9],
    [88, 26, 2.9, 0.92, 0.98, 4, 3, 2.6, 2.1, -0.5],
    [93, 64, 2.4, 0.74, 0.80, -4, -3, 3.5, 2.6, -1.3],
    [21, 56, 2.0, 0.50, 0.60, 3, -2, 4.7, 3.6, -3.1],
    [63, 80, 2.3, 0.66, 0.74, -3, -3, 3.8, 2.9, -1.7],
  ];

  const T3_FAST_MOTES = Array.from({ length: 14 }, (_, i) => {
    const duration = 1.9 / (0.8 + 0.4 * t3Hash01(i, 21));
    return [12 + 76 * t3Hash01(i, 23), 3, 0.4 + 0.6 * t3Hash01(i, 11),
      0.5 + 0.45 * t3Hash01(i, 12), duration, i * 1.9 / 14 - duration];
  });

  function t3Hash01(idx, salt) {
    const v = Math.sin((idx + 1) * 12.9898 + salt * 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  function t3Clamp01(v) {
    return v <= 0 ? 0 : v >= 1 ? 1 : v;
  }

  function t3CirclePath(cx, r) {
    return `M${cx.toFixed(2)} ${(-r).toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 0 ${(2 * r).toFixed(2)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 0 ${(-2 * r).toFixed(2)}Z`;
  }

  // Exact 17-sample 2-circle liquid metaball bridge: left thumb at (-gap, 0) radius r1, ∞ button at (0, 0) radius r2.
  function t3BuildLensPath(gap, r1, r2) {
    const neckMax = Math.min(8, gap - Math.abs(r1 - r2));
    if (neckMax <= 0.01) return t3CirclePath(r1 > r2 ? -gap : 0, Math.max(r1, r2));
    const clearGap = gap - r1 - r2;
    if (clearGap >= neckMax) return t3CirclePath(-gap, r1) + t3CirclePath(0, r2);
    const sample = (t) => {
      const ra = r1 + neckMax * t * t;
      const rb = r2 + neckMax * (1 - t) * (1 - t);
      const a = (gap * gap + ra * ra - rb * rb) / (2 * gap);
      return { x: a - gap, y: Math.sqrt(Math.max(0, ra * ra - a * a)) };
    };
    const split = Math.sqrt(Math.max(0, (clearGap / neckMax - 0.5) / 2));
    const poly = (t0, t1, sign) => {
      let pts = "";
      for (let i = 0; i <= 16; i++) {
        const pt = sample(t0 + ((t1 - t0) * i) / 16);
        pts += (i ? " " : "") + pt.x.toFixed(2) + " " + (sign * pt.y).toFixed(2);
      }
      return pts;
    };
    const p0 = sample(0);
    const p1 = sample(1);
    const leftArc = `A${r1.toFixed(2)} ${r1.toFixed(2)} 0 ${p0.x > -gap ? 1 : 0} 1 ${p0.x.toFixed(2)} ${(-p0.y).toFixed(2)}Z`;
    const rightArc = `A${r2.toFixed(2)} ${r2.toFixed(2)} 0 ${p1.x < 0 ? 1 : 0} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
    if (split > 0) {
      return `M${poly(0, 0.5 - split, -1)} L${poly(0.5 - split, 0, 1)} ${leftArc} M${poly(0.5 + split, 1, -1)} ${rightArc} L${poly(1, 0.5 + split, 1)}Z`;
    }
    return `M${poly(0, 1, -1)} ${rightArc} L${poly(1, 0, 1)} ${leftArc}`;
  }

  function t3MountAuroraWebGL(canvas) {
    if (!canvas || typeof window === "undefined") return null;
    let gl = null;
    try {
      gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
    } catch {
      gl = null;
    }
    if (!gl) return null;
    const vsrc = `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }
    `;
    // 每个光斑由中心、振幅、两轴频率、亮度频率和 RGB 定义。
    // 在 CPU 每帧只计算 12 个中心，像素着色器仅做距离加权与亮度混合。
    const fields = [
      [.18,.36,.18,.42,.42,.50,.91, .592,.388,.945],
      [.34,.62,.24,.38,.62,.47,1.07, .831,.710,.953],
      [.52,.30,.28,.36,.38,.58,.76, .286,.000,.404],
      [.70,.68,.24,.36,.54,.41,1.18, .145,.055,.478],
      [.88,.36,.16,.40,.74,.64,1.03, .592,.000,.996],
      [.12,.72,.20,.30,.48,.70,.83, .780,.459,.914],
      [.30,.44,.22,.42,.58,.52,1.24, .725,.576,1.00],
      [.46,.72,.26,.32,.68,.56,.96, .400,.212,.820],
      [.60,.26,.28,.38,.44,.60,1.11, .882,.690,1.00],
      [.76,.54,.22,.40,.50,.66,.72, .498,.345,.957],
      [.92,.66,.15,.30,.70,.46,1.29, .659,.275,.910],
      [.06,.32,.14,.40,.40,.60,.88, .212,.063,.400],
    ];
    const centers = new Float32Array(fields.length * 3);
    const fsrc = `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime, uTint;
      uniform vec2 uRes;
      uniform vec3 centers[12], colors[12];
      void main() {
        vec2 p = vec2(vUv.x, 0.4 + vUv.y * 0.18);
        vec4 sum = vec4(0.0);
        for (int i = 0; i < 12; ++i) {
          vec2 delta = (p - centers[i].xy) * vec2(1.55, 1.0);
          sum += vec4(colors[i], 1.0) * centers[i].z * exp(-12.0 * dot(delta, delta));
        }
        vec3 rgb = mix(colors[3], sum.rgb / max(0.00001, sum.w), 0.96);
        float noise = fract(43758.5453 * sin(dot(vUv * uRes * 0.5 + uTime, vec2(12.9898, 78.233))));
        vec3 shift = vec3(sin(uTime * 0.5), cos(uTime * 0.7), sin(uTime * 0.6));
        rgb = pow(rgb, vec3(0.9)) + (noise - 0.5) * 0.024 + shift * 0.02;
        gl_FragColor = vec4(pow(max(rgb, vec3(0.0)), vec3(0.92)) - 0.16 * uTint, 1.0);
      }
    `;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };
    const vs = compile(gl.VERTEX_SHADER, vsrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "aPos");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const uTint = gl.getUniformLocation(prog, "uTint");
    const uCenters = gl.getUniformLocation(prog, "centers[0]");
    const uRes = gl.getUniformLocation(prog, "uRes");
    gl.useProgram(prog);
    gl.uniform3fv(gl.getUniformLocation(prog, "colors[0]"), new Float32Array(fields.flatMap(f => f.slice(7))));
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const t0 = performance.now();
    return {
      resize(w, h) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const pw = Math.max(1, Math.round(w * dpr));
        const ph = Math.max(1, Math.round(h * dpr));
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        gl.viewport(0, 0, pw, ph);
        gl.uniform2f(uRes, w, h);
      },
      render(now, tint) {
        const t = (now - t0) / 1000;
        for (let i = 0; i < fields.length; i++) {
          const [x, y, ax, ay, fx, fy, rate] = fields[i];
          const horizontal = i % 2 ? Math.cos : Math.sin;
          const vertical = i % 2 ? Math.sin : Math.cos;
          centers[3 * i] = x + ax * horizontal(t * 1.25 * fx);
          centers[3 * i + 1] = y + ay * vertical(t * 1.25 * fy);
          centers[3 * i + 2] = 0.7 + 0.3 * horizontal(t * rate);
        }
        gl.uniform3fv(uCenters, centers);
        gl.uniform1f(uTime, t);
        gl.uniform1f(uTint, tint);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      },
      destroy() {
        try {
          gl.deleteBuffer(buf);
          gl.deleteProgram(prog);
        } catch {}
      },
    };
  }

  // Zero-reflow 2D Canvas 3D-projected orbital starfield + real tick-dot liftoff + 72px collision-synced shimmer sweep.
  function t3CreateOrbitParticles(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const DEG = Math.PI / 180;
    const makeDot = (i, isTick) => {
      const r1 = t3Hash01(i, 1);
      const r2 = t3Hash01(i, 2);
      return {
        x: r1,
        y: (r2 - 0.5) * 16,
        home: r1,
        seed: r1,
        orbitRx: 0.3 + 0.18 * r1,
        phase: 2 * Math.PI * t3Hash01(i, 3),
        radius: isTick ? 1.02 + 0.31 * r2 : 0.47 + 0.78 * t3Hash01(i, 4),
        holdSpeed: (26 + 7 * Math.sin((137.50776 * i + 41) * DEG)) * DEG,
        orbitSpeed: (isTick ? 49 + 3 * i : 53 + 18 * Math.sin(75 * i * DEG)) * DEG,
        angle: 2 * Math.PI * t3Hash01(i, 3),
        height: 5 + 5 * r2,
      };
    };
    const baseStars = Array.from({ length: 29 }, (_, i) => makeDot(i, false));
    const tickMap = new Map();
    let allDots = baseStars;
    let width = 0;
    let dpr = 1;
    let phaseTime = 0;
    let speedMul = 1;
    let orbitBlend = 0;
    let moveBlend = 0;
    let sweepMs = Infinity;
    const easeFactor = (cur, tgt, dt) =>
      tgt === 0 ? Math.pow(Math.max(0, Math.pow(cur, 0.25) - dt / 280), 4) : cur + (tgt - cur) * (1 - Math.exp(-dt / 90));

    return {
      layout(tickCenters, totalWidth) {
        if (!totalWidth) return;
        width = totalWidth;
        dpr = Math.min(2, window.devicePixelRatio || 1);
        const pw = Math.ceil(width * dpr);
        const ph = Math.ceil(24 * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        allDots = baseStars.slice();
        for (let i = 0; i < tickCenters.length - 1; i++) {
          const home = tickCenters[i] / width;
          let dot = tickMap.get(i);
          if (!dot) {
            dot = { ...makeDot(i, true), x: home, y: 0 };
            tickMap.set(i, dot);
          }
          dot.home = home;
          allDots.push(dot);
        }
      },
      resetBlend(locked) {
        orbitBlend = locked ? 1 : 0;
        moveBlend = locked ? 1 : 0;
      },
      triggerSweep() {
        sweepMs = 0;
      },
      isIdle() {
        return orbitBlend < 0.004 && moveBlend < 0.004 && sweepMs > 460;
      },
      draw({ dt, thumbX, targetOrbit, locked, moving, fastActive, isDark }) {
        if (!width) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, 24);
        const tickCol = isDark ? "rgba(212,212,218,0.52)" : "rgba(110,115,125,0.52)";
        speedMul += ((fastActive ? 1.8 : 1) - speedMul) * Math.min(1, dt / 100);
        const stepS = (dt * speedMul) / 1000;
        phaseTime += stepS;
        sweepMs = locked ? (sweepMs < 6000 ? sweepMs + 0.82 * dt : sweepMs) : Infinity;
        const slowDown = t3Clamp01((sweepMs - 620) / 440);
        const orbitDelta = 0.82 * stepS * (1 - 0.35 * slowDown);
        const enteringOrbit = targetOrbit > 0 && orbitBlend === 0;
        orbitBlend = easeFactor(orbitBlend, targetOrbit, dt);
        moveBlend = easeFactor(moveBlend, moving ? 1 : 0, dt);

        if (sweepMs < 430 && thumbX > 24) {
          const sx = thumbX * (1 - (sweepMs - 50) / 300);
          const grad = ctx.createLinearGradient(sx - 36, 0, sx + 36, 0);
          grad.addColorStop(0, "transparent");
          grad.addColorStop(0.5, "#ffffff");
          grad.addColorStop(1, "transparent");
          ctx.save();
          ctx.globalAlpha = 0.15;
          ctx.fillStyle = grad;
          ctx.beginPath();
          if (typeof ctx.roundRect === "function") ctx.roundRect(0, 0, thumbX, 24, [12, 0, 0, 12]);
          else ctx.rect(0, 0, thumbX, 24);
          ctx.fill();
          ctx.restore();
        }

        const filledTickAlpha = fastActive ? 0 : 0.3;
        for (let i = 0; i < allDots.length; i++) {
          const pt = allDots[i];
          if (enteringOrbit) {
            pt.angle = Math.acos(Math.max(-1, Math.min(1, (pt.x - 0.5) / pt.orbitRx))) * (pt.y < 0 ? -1 : 1);
          }
          pt.angle += locked ? orbitDelta * pt.orbitSpeed : stepS * pt.holdSpeed;
          const ph2 = pt.phase + phaseTime * (1 + pt.seed);
          const hx = pt.home + (7 * Math.sin(ph2) * moveBlend) / width;
          const hy = Math.cos(ph2) * pt.height * moveBlend;
          const ob = Math.pow(orbitBlend, 0.7 + 0.6 * pt.seed);
          pt.x = hx + (0.5 + Math.cos(pt.angle) * pt.orbitRx - hx) * ob;
          pt.y = hy + (Math.sin(pt.angle) * pt.height - hy) * ob;
          const isTick = i >= 29;
          const px = pt.x * width;
          const flash = Math.max(0, 1 - Math.abs(sweepMs - (1 - pt.home) * 300 - 50) / 80);
          const clipFade = t3Clamp01((thumbX - 14 - px) / 8);
          const starAlpha = 0.6 + 0.15 * Math.sin(ph2) + 0.25 * flash;
          const rad = (isTick ? 2 + (pt.radius - 2) * moveBlend : pt.radius) * (1 + 0.35 * flash);
          if (isTick) {
            const insideFill = px <= thumbX;
            ctx.fillStyle = insideFill ? "#ffffff" : tickCol;
            ctx.globalAlpha = (insideFill ? filledTickAlpha : 0.5) * (1 - moveBlend) + starAlpha * clipFade * moveBlend;
          } else {
            ctx.fillStyle = "#ffffff";
            ctx.globalAlpha = starAlpha * clipFade * (i < 14 ? moveBlend : orbitBlend);
          }
          if (ctx.globalAlpha <= 0.005) continue;
          ctx.beginPath();
          ctx.arc(px, 12 + pt.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // 弹簧在档位坐标中运动，最后一段到 ∞ 的间距与普通档距不同。
  // 欠阻尼解析解保留中途变向的速度，低帧率时也无须补积分步。
  function t3EffortSpring(value) {
    let velocity = 0;
    return {
      get value() { return value; },
      jump(next) { value = next; velocity = 0; },
      advance(target, seconds, frequency, decay) {
        const offset = value - target;
        if (!offset && !velocity) return false;
        const w = Math.sqrt(frequency ** 2 - decay ** 2);
        const envelope = Math.exp(-decay * seconds);
        const cos = Math.cos(w * seconds);
        const sin = Math.sin(w * seconds) / w;
        value = target + envelope * (offset * cos + (velocity + decay * offset) * sin);
        velocity = envelope * (velocity * cos - (decay * velocity + frequency ** 2 * offset) * sin);
        if (Math.abs(value - target) > 0.0001 || Math.abs(velocity) > 0.001) return true;
        this.jump(target);
        return false;
      },
    };
  }

  function t3MountEffortSlider(row, props) {
    const find = (selector) => row.querySelector(selector);
    const track = find(".t3e-slider-track");
    const thumb = find(".t3e-slider-thumb");
    const fill = find(".t3e-slider-fill");
    const ultra = find(".t3e-slider-fill-ultra");
    const button = find(".t3e-cosmic-btn");
    const lens = find(".t3e-lenses-svg path");
    const ink = find(".t3e-infinity-ink");
    const last = props.count - 1;
    const limit = last + Number(Boolean(button));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const orbit = reduced ? null : t3CreateOrbitParticles(find(".t3e-orbit-canvas"));
    const aurora = reduced ? null : t3MountAuroraWebGL(find(".t3e-aurora-canvas"));
    const position = t3EffortSpring(props.cosmic ? limit : props.index);
    const impact = t3EffortSpring(0);
    const distance = 80, retreat = 7, duration = 1000, unlock = 15;
    let width, end, stride, gapToButton, lastX;
    let drag = null, suppressClick = false;
    let selected = props.index, locked = props.cosmic;
    let tint = Number(locked), impactStart = null;
    let lensUntil = 0, fadeUntil = 0, burstPending = false;
    let raf = 0, previous = null;
    orbit?.resetBlend(locked);

    function measure() {
      width = track.offsetWidth;
      end = width - 13;
      stride = Math.max(1, width - 26) / Math.max(1, last);
      const full = row.offsetWidth;
      gapToButton = button ? full - button.offsetWidth / 2 - end : 0;
      ultra.style.setProperty("--t3e-aurora-w", full + "px");
      aurora?.resize(full, 24);
      orbit?.layout(Array.from({ length: limit + 1 }, (_, i) => pixel(i)), full);
      request();
    }

    function pixel(index) {
      const i = Math.max(0, Math.min(limit, index));
      return i >= last ? end + (i - last) * gapToButton : 13 + i * stride;
    }

    function request() {
      if (raf) return;
      previous ??= performance.now();
      raf = window.requestAnimationFrame(frame);
    }

    function setSelection(index, cosmic) {
      if (locked === cosmic && selected === index) return;
      const wasLit = locked || selected === last;
      if (locked && !cosmic) lensUntil = performance.now() + 280;
      selected = index;
      locked = cosmic;
      const entering = !cosmic && last > 0 && index === last && !wasLit;
      burstPending = entering && !reduced;
      track.dataset.burst = "";
      track.dataset.reveal = entering ? "true" : "";
      if (wasLit && !cosmic && index !== last) fadeUntil = performance.now() + 280;
      request();
    }

    function choose(index, cosmic = false) {
      if (locked === cosmic && selected === index) return;
      setSelection(index, cosmic);
      props.onSelectIndex(index, cosmic);
    }

    function ready(now) {
      return drag?.since != null && now - drag.since >= duration;
    }

    function frame(now) {
      raf = 0;
      const elapsed = Math.max(0, now - previous);
      previous = now;
      if (!width) return;
      const held = ready(now);
      const joined = held || locked;
      const pulling = Boolean(drag?.pulling);
      const progress = reduced || drag?.since == null ? 0 : t3Clamp01((now - drag.since) / duration);
      const target = joined ? limit : selected;
      const dt = elapsed / 1000;
      let moving = false;
      if (drag?.index != null && !held) position.jump(drag.index);
      else if (reduced) position.jump(target);
      else if (held) {
        const frequency = 2 * Math.PI / 0.177;
        moving = position.advance(target, dt, frequency, frequency * 0.7);
      } else moving = position.advance(target, dt, Math.sqrt(300), 27 / 2);

      if (held && impactStart == null && !reduced) impactStart = now;
      if (!held) impactStart = null;
      if (impactStart != null) {
        const frequency = 2 * Math.PI / 0.218;
        const pressed = now - impactStart < 81;
        impact.advance(pressed ? 0.245 : 0, dt, frequency, frequency * 0.52);
      } else impact.jump(0);

      const x = pixel(position.value);
      const gap = Math.max(0, pixel(limit) - x);
      const lit = joined || (last > 0 && selected === last);
      const step = reduced ? 1 : elapsed / 140;
      if (joined && !tint && step > 0) orbit?.triggerSweep();
      tint = t3Clamp01(tint + (joined ? step : -step));
      if (lastX !== x) {
        lastX = x;
        track.style.setProperty("--t3e-x", x.toFixed(3) + "px");
        fill.dataset.empty = last > 0 && x <= 13.01 ? "true" : "";
      }
      if (burstPending && x >= end - Math.max(8, (width - 26) * 0.06)) {
        burstPending = false;
        track.dataset.burst = pulling ? "" : "true";
      }

      const showLens = Boolean(lens && !reduced && (joined || pulling || now < lensUntil));
      if (row.dataset.lenses !== String(showLens)) row.dataset.lenses = String(showLens);
      if (showLens) {
        const lift = t3Clamp01((32 - gap) / 8);
        const stretch = joined || pulling ? Math.min(1, gap / 19.44) * (1 - tint) : 0;
        const pinch = lift * Math.max(0, 1 - progress / 0.18) ** 3;
        const r = 1 + impact.value;
        const path = t3BuildLensPath(gap, 14 * (r + 0.12 * stretch), 14 * (r - 0.095 * pinch * stretch));
        if (lens.getAttribute("d") !== path) lens.setAttribute("d", path);
        lens.parentElement.style.setProperty("--lift", String(lift));
      }
      if (ink && (drag || ink.style.visibility === "visible")) {
        ink.previousElementSibling.style.opacity = String(1 - 0.7 * t3Clamp01(progress / 0.18));
        ink.style.visibility = progress > 0 ? "visible" : "hidden";
        ink.style.strokeDashoffset = String(100 * (1 - progress));
      }

      const glow = lit || now < fadeUntil;
      if (glow) {
        if (pulling && track.dataset.reveal) track.dataset.reveal = "";
        if (ultra.style.getPropertyValue("--t3e-fill-tint") !== String(tint)) {
          ultra.style.setProperty("--t3e-fill-tint", String(tint));
        }
        aurora?.render(now, tint);
      }

      const stars = joined || pulling || (lit && !props.fastActive);
      const draw = Boolean(orbit && (stars || !orbit.isIdle()));
      if (row.dataset.orbitLive !== String(draw)) row.dataset.orbitLive = String(draw);
      if (draw) {
        const charge = (1 - Math.cos(Math.PI * progress)) / 2;
        const approach = 0.42 * t3Clamp01((32 - gap) / 12.56);
        orbit.draw({
          dt: Math.min(50, elapsed), thumbX: x, moving: stars,
          targetOrbit: joined || pulling ? Math.max(tint, charge + (1 - charge) * approach) : 0,
          locked: joined && tint > 0, fastActive: props.fastActive,
          isDark: document.documentElement.classList.contains("dark"),
        });
      }
      if (moving || draw || (aurora && glow) || now < lensUntil || tint !== Number(joined) ||
          (drag?.since != null && !held)) request();
      else previous = null;
    }

    function down(ev) {
      if (props.disabled || drag || ev.button !== 0 || ev.isPrimary === false) return;
      const isButton = ev.currentTarget === button;
      suppressClick = false;
      if (isButton && !locked) return; // 未选中的 ∞ 只响应点击。
      const rect = track.getBoundingClientRect();
      if (!width || !rect.width) return;
      ev.preventDefault();
      const zoom = rect.width / width;
      const onThumb = isButton || ev.target === thumb;
      const local = (ev.clientX - rect.left) / zoom;
      const index = Math.round(Math.max(0, Math.min(last, (local - 13) / stride)));
      // 抓白球时从当前动画位置起算，已选中的独立按钮则以自身圆心为准。
      drag = {
        id: ev.pointerId, start: ev.clientX, zoom, fromLock: locked && onThumb,
        grab: isButton ? pixel(limit) : onThumb ? pixel(position.value) : button ? null : local,
        since: null, pulling: false,
        index: onThumb ? position.value : null,
      };
      track.dataset.pointerDown = "true";
      ev.currentTarget.setPointerCapture(ev.pointerId);
      if (!onThumb) choose(index);
      request();
    }

    function move(ev) {
      if (!drag || ev.pointerId !== drag.id || drag.grab == null) return;
      if (ev.pointerType === "mouse" && !(ev.buttons & 1)) return cancel();
      const dx = ev.clientX - drag.start;
      if (Math.abs(dx) > 4) suppressClick = true;
      track.dataset.dragging = "true";
      if (drag.fromLock && locked && dx > -unlock) {
        drag.index = limit - 5.78 * t3Clamp01(-dx / unlock) / gapToButton;
      } else {
        const raw = drag.grab + dx / drag.zoom;
        // 触发距离用指针的屏幕坐标，拉伸位移用轨道的布局坐标。
        const extra = dx + (drag.grab - end) * drag.zoom;
        const pull = button && !locked ? t3Clamp01(extra / distance) : 0;
        if (drag.pulling && !pull) lensUntil = performance.now() + 280;
        drag.pulling = pull > 0;
        if (!pull || extra <= distance - retreat) drag.since = null;
        else if (extra >= distance) drag.since ??= performance.now();
        drag.index = pull ? last + 26 * pull * (1 - 0.44 * pull) / gapToButton
          : Math.min(last, Math.max(0, (raw - 13) / stride));
        choose(Math.min(last, Math.round(drag.index)));
      }
      request();
    }

    function finish(ev, commit) {
      if (!drag || (ev && ev.pointerId !== drag.id)) return;
      const lock = commit && ready(performance.now());
      if (drag.pulling && !lock) lensUntil = performance.now() + 280;
      drag = null;
      track.dataset.pointerDown = track.dataset.dragging = "";
      if (lock) choose(last, true);
      request();
    }
    const cancel = () => { if (drag) { suppressClick = true; finish(null, false); } };
    const toggle = (ev) => {
      if (!props.disabled && (!ev.detail || !suppressClick)) choose(selected, !locked);
    };

    let delta = 0, lastWheel = 0;
    function wheel(ev) {
      if (ev.ctrlKey || props.disabled || drag || last < 1) return;
      ev.preventDefault();
      ev.stopPropagation();
      const raw = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : -ev.deltaY;
      const amount = (ev.deltaMode ? 30 * Math.sign(raw) : raw) * (ev.webkitDirectionInvertedFromDevice ? -1 : 1);
      if (ev.timeStamp - lastWheel > 160 || Math.sign(delta) !== Math.sign(amount)) delta = 0;
      lastWheel = ev.timeStamp;
      delta += amount;
      if (Math.abs(delta) < 30) return;
      const dir = Math.sign(delta);
      const next = (locked ? limit : selected) + dir;
      delta = next < 0 || next > last ? 0 : delta - dir * 30;
      if (next >= 0 && next <= last) choose(next);
    }
    function key(ev) {
      if (ev.key === "Escape") return cancel();
      if (props.disabled || drag || ev.target !== track) return;
      const index = locked ? limit : selected;
      const next = { ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1,
        ArrowUp: index + 1, Home: 0, End: last }[ev.key];
      if (typeof next !== "number") return;
      ev.preventDefault();
      if (next >= 0 && next <= last) choose(next);
    }

    const events = new AbortController();
    const options = { signal: events.signal };
    for (const element of [track, button].filter(Boolean)) {
      element.addEventListener("pointerdown", down, options);
      element.addEventListener("pointermove", move, options);
      element.addEventListener("pointerup", (ev) => finish(ev, true), options);
      element.addEventListener("pointercancel", (ev) => finish(ev, false), options);
      element.addEventListener("lostpointercapture", (ev) => finish(ev, false), options);
    }
    button?.addEventListener("click", toggle, options);
    row.addEventListener("wheel", wheel, { ...options, passive: false });
    window.addEventListener("keydown", key, { ...options, capture: true });
    window.addEventListener("blur", cancel, options);
    document.addEventListener("visibilitychange", cancel, options);
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    measure();
    return {
      update(next) {
        props = next;
        if (props.disabled && drag) cancel();
        if (!drag) setSelection(props.index, props.cosmic);
        request();
      },
      destroy() {
        events.abort();
        observer.disconnect();
        window.cancelAnimationFrame(raf);
        aurora?.destroy();
      },
    };
  }

  function T3InfinityIcon({ size = 16 }) {
    const d = "M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z";
    return jsxs("svg", {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 24 24",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.9,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
      className: "shrink-0",
      style: { width: size + "px", height: size + "px" },
      children: [
        jsx("path", { d }),
        jsx("path", { d, pathLength: 100, className: "t3e-infinity-ink" }),
      ],
    });
  }

  function T3EffortSlider({ steps, activeIndex, disabled, onSelectIndex, cosmic = false,
    persistentLabel = null, speedTier = "standard" }) {
    const rowRef = useRef(null);
    const motion = useRef(null);
    const count = steps.length;
    const clamped = Math.max(0, Math.min(count - 1, activeIndex));
    const isMax = count > 1 && clamped === count - 1;
    const isEmpty = !cosmic && count > 1 && clamped === 0;
    const hasCosmic = Boolean(persistentLabel);
    const fastMul = speedTier === "ultrafast" ? 1.8 : speedTier === "fast" ? 1 : 0;
    const fastActive = fastMul > 0;
    const props = { count, index: clamped, cosmic, disabled, fastActive, onSelectIndex };
    useIsoLayoutEffect(() => {
      if (!rowRef.current) return;
      const controller = t3MountEffortSlider(rowRef.current, props);
      motion.current = controller;
      return () => {
        motion.current = null;
        controller.destroy();
      };
    }, [count, hasCosmic]);
    useIsoLayoutEffect(() => { motion.current?.update(props); });

    // React 只提供初始位置，拖动、点击与回弹始终共用同一个坐标。
    const rest = cosmic && hasCosmic ? "calc(100% + 22px)" : count <= 1 ? "calc(100% - 13px)"
      : "calc(13px + (100% - 26px) * " + clamped / (count - 1) + ")";
    const left = "var(--t3e-x, " + rest + ")";
    return jsxs("div", {
      ref: rowRef,
      className: "t3e-slider-row",
      "data-has-cosmic": hasCosmic ? "true" : undefined,
      "data-cosmic": String(cosmic),
      children: [
        jsxs("div", {
          role: "slider",
          tabIndex: disabled ? -1 : 0,
          "aria-disabled": disabled ? "true" : undefined,
          "aria-label": t3UrIsZh() ? "思考深度" : "Reasoning effort",
          "aria-valuemin": 0,
          "aria-valuemax": Math.max(0, count - 1),
          "aria-valuenow": clamped,
          "aria-valuetext": cosmic ? persistentLabel : (steps[clamped]?.label ?? ""),
          "data-warm": count >= 5 && clamped === count - 2 && !cosmic ? "true" : undefined,
          "data-max": isMax ? "true" : undefined,
          "data-cosmic": cosmic ? "true" : undefined,
          "data-fast-mode": fastActive ? "true" : undefined,
          className: "t3e-slider-track",
          children: [
            count > 1 &&
              steps.map((step, index) =>
                jsx(
                  "span",
                  {
                    className: "t3e-effort-tick",
                    "data-filled": index <= clamped ? "true" : undefined,
                    "data-active": index === clamped ? "true" : undefined,
                    "data-max-tick": index === count - 1 ? "true" : undefined,
                    "aria-hidden": true,
                    style: { left: "calc(13px + (100% - 26px) * " + index / (count - 1) + ")" },
                  },
                  step.id
                )
              ),
            jsxs("div", {
              className: "t3e-slider-fill",
              "data-empty": isEmpty ? "true" : undefined,
              style: { width: left },
              children: [
                jsx("span", {
                  className: "t3e-slider-fill-ultra",
                  "aria-hidden": true,
                  children: jsx("canvas", { className: "t3e-aurora-canvas", "aria-hidden": true }),
                }),
                jsx("span", {
                  className: "t3e-slider-stars",
                  "aria-hidden": true,
                  children: T3_STARFIELD.map(([x, y, r, o, sc, wx, wy, wd, td, dl], idx) =>
                    jsx(
                      "i",
                      {
                        className: "t3e-star",
                        style: {
                          left: `${x}%`,
                          top: `${y}%`,
                          "--r": `${r}px`,
                          "--o": o,
                          "--sc": sc,
                          "--wx": `${wx}px`,
                          "--wy": `${wy}px`,
                          "--wd": `${wd}s`,
                          "--td": `${td}s`,
                          "--dl": `${dl}s`,
                        },
                      },
                      idx
                    )
                  ),
                }),
                fastActive
                  ? jsx("span", {
                      className: "t3e-fast-motes",
                      "aria-hidden": true,
                      children: T3_FAST_MOTES.map(([y, r, o, sc, d, del], idx) =>
                        jsx(
                          "span",
                          {
                            className: "t3e-fast-mote-path",
                            style: {
                              top: `${y}%`,
                              "--o": o,
                              "--fd": `${(d / fastMul).toFixed(2)}s`,
                              "--fdel": `${(del / fastMul).toFixed(2)}s`,
                            },
                            children: jsx("i", {
                              className: "t3e-fast-mote",
                              style: { "--r": `${r}px`, "--sc": sc },
                            }),
                          },
                          idx
                        )
                      ),
                    })
                  : null,
              ],
            }),
            jsx("div", { className: "t3e-slider-thumb", style: { left } }),
            isMax && !cosmic && jsx("span", {
              className: "t3e-max-burst",
              "aria-hidden": true,
              children: T3_BURST_SPARKS.map(([x, y, delay], i) => jsx("i", {
                className: "t3e-max-spark",
                style: { "--x": x + "px", "--y": y + "px", "--delay": delay + "ms" },
              }, i)),
            }),
          ],
        }),
        jsx("canvas", { className: "t3e-orbit-canvas", "aria-hidden": true }),
        hasCosmic && jsx("svg", {
          className: "t3e-lenses-svg", width: 28, height: 28, viewBox: "-14 -14 28 28",
          "aria-hidden": true, children: jsx("path", { d: "" }),
        }),
        hasCosmic && jsx(T3Tip, {
          label: persistentLabel,
          children: jsx("button", {
            type: "button", role: "switch", disabled,
            "aria-checked": cosmic, "aria-label": persistentLabel,
            "data-checked": String(cosmic),
            className: "t3e-cosmic-btn",
            children: jsx(T3InfinityIcon, {}),
          }),
        }),
      ],
    });
  }

  function T3EffMorphLabel({ text, isMax, isCosmic }) {
    const [pair, setPair] = useState(() => ({ cur: text, prev: null, seq: 0 }));
    if (pair.cur !== text) {
      setPair({ cur: text, prev: pair.cur, seq: pair.seq + 1 });
    }
    useEffect(() => {
      if (!pair.prev) return;
      const tid = window.setTimeout(() => setPair((p) => (p.prev ? { ...p, prev: null } : p)), 180);
      return () => window.clearTimeout(tid);
    }, [pair.seq]);
    return jsxs("span", {
      className: "t3e-eff-text t3e-model-eff-sep t3e-eff-morph-wrap",
      "data-max": isMax && !isCosmic ? "true" : undefined,
      "data-cosmic": isCosmic ? "true" : undefined,
      children: [
        pair.prev ? jsx("span", { className: "t3e-eff-out", "aria-hidden": true, children: pair.prev }, `o-${pair.seq}`) : null,
        jsx("span", { className: pair.seq > 0 ? "t3e-eff-in" : undefined, children: pair.cur }, `i-${pair.seq}`),
      ],
    });
  }

  function t3ResolveDefaultEffortIndex(effort, ctrl, steps, getSelectChoices) {
    if (!effort || !Array.isArray(steps) || steps.length === 0) return 0;
    const capDescriptors = Array.isArray(ctrl?.caps?.optionDescriptors) ? ctrl.caps.optionDescriptors : [];
    const capDesc = capDescriptors.find((d) => d && d.id === effort.descriptor?.id) ?? null;

    if (effort.kind === "select") {
      const promptInjected = new Set(
        Array.isArray(effort.descriptor?.promptInjectedValues) ? effort.descriptor.promptInjectedValues : []
      );
      const findStepIdx = (id) =>
        id == null ? -1 : steps.findIndex((s) => s.id === id && !promptInjected.has(s.id));

      const choices = (typeof getSelectChoices === "function" ? getSelectChoices(effort.descriptor) : null) || [];
      const capOptions = Array.isArray(capDesc?.options) ? capDesc.options : [];
      const candidateIds = [
        effort.descriptor?.defaultValue,
        choices.find((c) => c?.isDefault === true && !promptInjected.has(c.id))?.id,
        capOptions.find((c) => c?.isDefault === true && !promptInjected.has(c.id))?.id,
        capDesc?.defaultValue,
        capDesc?.currentValue,
        "t3:default",
        "default",
        "medium",
      ];
      for (const id of candidateIds) {
        const idx = findStepIdx(id);
        if (idx >= 0) return idx;
      }
      const fallbackIdx = Math.min(1, Math.max(0, steps.length - 1));
      if (!promptInjected.has(steps[fallbackIdx]?.id)) return fallbackIdx;
      const firstRegular = steps.findIndex((s) => !promptInjected.has(s.id));
      return firstRegular >= 0 ? firstRegular : -1;
    }

    if (effort.kind === "boolean") {
      let defBool = null;
      if (typeof effort.descriptor?.defaultValue === "boolean") defBool = effort.descriptor.defaultValue;
      else if (typeof capDesc?.defaultValue === "boolean") defBool = capDesc.defaultValue;
      else if (typeof capDesc?.currentValue === "boolean") defBool = capDesc.currentValue;
      else defBool = effort.descriptor?.id === "thinking";
      return defBool ? 1 : 0;
    }

    return 0;
  }

  function t3ResolveSpeedDefaultOption(speedSelect, ctrl, getSelectChoices) {
    if (!speedSelect) return null;
    const choices = (typeof getSelectChoices === "function" ? getSelectChoices(speedSelect) : null) || [];
    if (choices.length === 0) return null;
    const capDescriptors = Array.isArray(ctrl?.caps?.optionDescriptors) ? ctrl.caps.optionDescriptors : [];
    const capDesc = capDescriptors.find((d) => d && d.id === speedSelect.id) ?? null;
    const capOptions = Array.isArray(capDesc?.options) ? capDesc.options : [];
    const matchChoice = (id) => (id == null ? null : choices.find((c) => c?.id === id) ?? null);
    return (
      matchChoice(speedSelect.defaultValue) ||
      choices.find((c) => c?.isDefault === true) ||
      matchChoice(capOptions.find((c) => c?.isDefault === true)?.id) ||
      matchChoice(capDesc?.defaultValue) ||
      matchChoice(capDesc?.currentValue) ||
      choices.find((c) => c?.id === "t3:default" || c?.id === "default" || c?.id === "standard") ||
      choices.find((c) => t3ClassifySpeedTier(c) === "standard") ||
      choices[0]
    );
  }

  function T3UnifiedModelControls({
    traits,
    instanceEntries,
    modelOptionsByInstance,
    activeInstanceId,
    activeModel,
    lockedProvider,
    disabled,
    open: controlledOpen,
    onOpenChange: controlledOnOpenChange,
    onSelectProviderModel,
    getModelDisabledReason,
  }) {
    const isZh = t3UrIsZh();
    const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
    const panelOpen = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
    const setPanelOpen = (next) => {
      if (controlledOpen === undefined) setUncontrolledOpen(next);
      controlledOnOpenChange?.(next);
    };
    const [view, setView] = useState("effort");
    const [viewedInstanceId, setViewedInstanceId] = useState(activeInstanceId);
    const [searchQuery, setSearchQuery] = useState("");
    const [harnessesExpanded, setHarnessesExpanded] = useState(false);
    const [providerOrder, setProviderOrder] = useState(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(T3_PROVIDER_ORDER_KEY) || "[]");
        return Array.isArray(saved) ? saved : [];
      } catch {
        return [];
      }
    });
    const [providerDrag, setProviderDrag] = useState({ from: null, over: null });
    const [pendingSpeedReset, setPendingSpeedReset] = useState(null);
    const [boltPopSeq, setBoltPopSeq] = useState(0);
    const [resetSpinSeq, setResetSpinSeq] = useState(0);
    const [returnEffort, setReturnEffort] = useState(null);
    const ringsCtx = useContext(T3RingsCtx);
    const fmtFn = useI18n();
    const nowStr = useMinuteNow();
    const now = Date.parse(`${nowStr}:00Z`);
    const wasOpenRef = useRef(false);

    const ctrl = traits ? useModelTraits(traits) : null;
    const effortState =
      ctrl && !ctrl.modelIsUnavailable ? findEffortTrait(ctrl.selectDescriptors, ctrl.booleanDescriptors) : null;
    const speedState =
      ctrl && !ctrl.modelIsUnavailable ? findSpeedTrait(ctrl.selectDescriptors, ctrl.booleanDescriptors) : null;

    const effort = effortState?.effort ?? null;
    let steps = [];
    let curFoundIdx = -1;
    let activeIdx = 0;
    let activeLabel = "";
    let resolvedDefaultIdx = 0;

    if (effort) {
      if (effort.kind === "select") {
        const choices = getSelectChoices(effort.descriptor) || [];
        steps = choices.map((ch) => ({ id: ch.id, label: ch.label || ch.id }));
        const curId = ctrl.selectValue(effort.descriptor);
        curFoundIdx = steps.findIndex((s) => s.id === curId);
        activeIdx = curFoundIdx >= 0 ? curFoundIdx : 0;
        activeLabel = steps[activeIdx]?.label ?? "";
        resolvedDefaultIdx = t3ResolveDefaultEffortIndex(effort, ctrl, steps, getSelectChoices);
      } else if (effort.kind === "boolean") {
        steps = [{ id: "off", label: isZh ? "关" : "Off" }, { id: "on", label: isZh ? "开" : "On" }];
        curFoundIdx = effort.descriptor.currentValue === true ? 1 : 0;
        activeIdx = curFoundIdx;
        activeLabel = isZh ? (activeIdx === 1 ? "开启" : "关闭") : activeIdx === 1 ? "On" : "Off";
        resolvedDefaultIdx = t3ResolveDefaultEffortIndex(effort, ctrl, steps, getSelectChoices);
      }
    }

    const speedSelect = speedState?.speedSelect ?? null;
    const fastToggle = speedState?.fastToggle ?? null;
    const ultracodeToggle = speedState?.ultracodeToggle ?? null;
    // 保留完整的宿主选项用于默认值和重置。只有滑轨把 persistent 独立为 ∞。
    const persistent = effort?.kind === "select" && effort.descriptor.id === "reasoningEffort" && steps.length > 1
      ? steps.find((step) => step.id === "persistent") : null;
    const sliderSteps = persistent ? steps.filter((step) => step !== persistent) : steps;
    const cosmic = Boolean(persistent && steps[activeIdx] === persistent);
    let sliderIndex = activeIdx;
    if (persistent) {
      const saved = returnEffort?.instanceId === activeInstanceId && returnEffort?.model === activeModel
        ? returnEffort?.id : null;
      const index = sliderSteps.findIndex((step) => step.id === (cosmic ? saved : steps[activeIdx].id));
      sliderIndex = index < 0 ? sliderSteps.length - 1 : index;
    }
    const speedChoices = speedSelect ? getSelectChoices(speedSelect) || T3_EMPTY_ARR : T3_EMPTY_ARR;
    const useSpeedSelect = Boolean(speedSelect && speedChoices.length > 1);
    const useFastToggle = Boolean(!useSpeedSelect && fastToggle);
    const hasFast = useSpeedSelect || useFastToggle;
    const capDescriptors = Array.isArray(ctrl?.caps?.optionDescriptors) ? ctrl.caps.optionDescriptors : [];
    const fastCapDesc = useFastToggle ? capDescriptors.find((d) => d && d.id === fastToggle.id) ?? null : null;
    const fastDefaultVal = useFastToggle
      ? typeof fastToggle.defaultValue === "boolean"
        ? fastToggle.defaultValue
        : typeof fastCapDesc?.defaultValue === "boolean"
        ? fastCapDesc.defaultValue
        : typeof fastCapDesc?.currentValue === "boolean"
        ? fastCapDesc.currentValue
        : false
      : false;
    const speedDefaultOpt = useSpeedSelect ? t3ResolveSpeedDefaultOption(speedSelect, ctrl, getSelectChoices) : null;
    const curSpeedVal = useSpeedSelect ? ctrl.selectValue(speedSelect) : "";
    const speedOptions = hasFast
      ? t3ResolveSpeedOptions({
          speedSelect: useSpeedSelect ? speedSelect : null,
          fastToggle: useFastToggle ? fastToggle : null,
          curSpeedVal,
          choices: speedChoices,
          isZh,
        })
      : T3_EMPTY_ARR;
    const activeSpeedOpt = speedOptions.find((o) => o.isSelected) ?? speedOptions[0] ?? null;
    const speedTier = hasFast && activeSpeedOpt ? activeSpeedOpt.tier : "standard";
    const fastActive = speedTier !== "standard";
    const curSpeedLabel =
      activeSpeedOpt?.label ||
      (speedTier === "ultrafast" ? "Ultrafast" : speedTier === "fast" ? (isZh ? "快速" : "Fast") : isZh ? "标准" : "Standard");

    const effortBlockedByBodyUltrathink = Boolean(
      ctrl?.ultrathinkInBodyText && effort?.descriptor?.id === ctrl?.primarySelectDescriptor?.id
    );
    const hasWritableEffort = Boolean(
      effort && steps.length > 0 && !effortBlockedByBodyUltrathink && (effort.kind !== "select" || resolvedDefaultIdx >= 0)
    );
    const effortNeedsReset = Boolean(hasWritableEffort && curFoundIdx !== resolvedDefaultIdx);
    const speedNeedsReset = Boolean(
      (useFastToggle && fastToggle.currentValue !== fastDefaultVal) ||
        (useSpeedSelect && speedDefaultOpt && curSpeedVal !== speedDefaultOpt.id)
    );
    const canResetEffort = Boolean(hasWritableEffort || hasFast);

    const showEffortView = steps.length > 0 || hasFast || Boolean(ultracodeToggle);

    useEffect(() => {
      if (panelOpen && !wasOpenRef.current) {
        setViewedInstanceId(activeInstanceId);
        setSearchQuery("");
        setView(showEffortView ? "effort" : "models");
      }
      wasOpenRef.current = panelOpen;
    }, [panelOpen, activeInstanceId, showEffortView]);

    const applySpeedReset = () => {
      if (!ctrl || disabled) return;
      if (useFastToggle && fastToggle.currentValue !== fastDefaultVal) {
        ctrl.changeBoolean(fastToggle.id, fastDefaultVal);
      } else if (useSpeedSelect && speedDefaultOpt && curSpeedVal !== speedDefaultOpt.id) {
        ctrl.changeSelect(speedSelect, speedDefaultOpt.id);
      }
    };

    useEffect(() => {
      if (!pendingSpeedReset) return;
      const curKeyInst = activeInstanceId || "";
      const curKeyModel = activeModel || "";
      if (
        !panelOpen ||
        disabled ||
        pendingSpeedReset.instanceId !== curKeyInst ||
        pendingSpeedReset.model !== curKeyModel ||
        !speedNeedsReset
      ) {
        setPendingSpeedReset(null);
        return;
      }
      if (effortNeedsReset) {
        // Wait passively without mutating React state so unrelated re-renders cannot burn retry budgets.
        if (typeof setTimeout !== "function") return undefined;
        const seq = pendingSpeedReset.seq;
        const timer = setTimeout(() => {
          setPendingSpeedReset((prev) => (prev?.seq === seq ? null : prev));
        }, 2000);
        if (timer && typeof timer.unref === "function") timer.unref();
        return () => {
          if (typeof clearTimeout === "function") clearTimeout(timer);
        };
      }
      setPendingSpeedReset(null);
      applySpeedReset();
    }, [pendingSpeedReset, panelOpen, disabled, activeInstanceId, activeModel, effortNeedsReset, speedNeedsReset]);

    const handleSelectStep = (idx) => {
      if (!effort || !ctrl || disabled || idx < 0) return;
      if (effort.kind === "select") {
        const target = steps[idx];
        if (target) ctrl.changeSelect(effort.descriptor, target.id);
      } else if (effort.kind === "boolean") {
        ctrl.changeBoolean(effort.descriptor.id, idx === 1);
      }
    };

    const handleToggleFast = () => {
      if (!ctrl || disabled) return;
      if (useFastToggle) {
        ctrl.changeBoolean(fastToggle.id, !fastToggle.currentValue);
      } else if (useSpeedSelect) {
        const curI = speedChoices.findIndex((c) => c.id === curSpeedVal);
        const next = speedChoices[(curI + 1) % speedChoices.length];
        if (next) ctrl.changeSelect(speedSelect, next.id);
      }
    };

    const handleSelectSpeedOption = (opt) => {
      if (!ctrl || disabled || !opt || opt.isSelected) return;
      if (useFastToggle) {
        ctrl.changeBoolean(fastToggle.id, Boolean(opt.boolValue));
      } else if (useSpeedSelect) {
        ctrl.changeSelect(speedSelect, opt.id);
      }
    };

    const handleResetEffort = () => {
      if (!ctrl || disabled || !canResetEffort) return;
      if (effortNeedsReset) {
        // useModelTraits closes over render-time descriptors per call, so wait until
        // effortNeedsReset clears in a subsequent commit before resetting speed.
        if (speedNeedsReset) {
          t3NextResetSeq += 1;
          setPendingSpeedReset({ instanceId: activeInstanceId || "", model: activeModel || "", seq: t3NextResetSeq });
        }
        handleSelectStep(resolvedDefaultIdx);
        return;
      }
      if (speedNeedsReset) {
        setPendingSpeedReset(null);
        applySpeedReset();
      }
    };

    const rawEntries = Array.isArray(instanceEntries) ? instanceEntries : T3_EMPTY_ARR;
    const activeEntry = rawEntries.find((it) => it?.instanceId === activeInstanceId) ?? null;
    // Provider icon props follow the host picker: the host decides whether an instance gets the initials
    // badge (several accounts of one driver, or an accent colour) and what it says, so we only forward them.
    const providerIconProps = (entry, indicatorBackground) => {
      let showBadge = false;
      let badgeText;
      try {
        if (typeof shouldShowInstanceBadge === "function" && shouldShowInstanceBadge(entry, rawEntries)) {
          showBadge = true;
          if (typeof getInstanceBadgeText === "function") badgeText = getInstanceBadgeText(entry, rawEntries);
        }
      } catch {
        showBadge = false;
        badgeText = undefined;
      }
      return {
        driverKind: entry.driverKind,
        displayName: entry.displayName,
        accentColor: entry.accentColor,
        acpRegistryAgentId: entry.acpRegistryAgentId,
        acpRegistryIconUrl: entry.acpRegistryIconUrl,
        showBadge,
        badgeText,
        className: "h-4",
        size: "compact",
        iconClassName: "size-4",
        indicatorBackground,
      };
    };
    const activeModels = modelOptionsByInstance?.get?.(activeInstanceId) ?? [];
    const activeModelObj = activeModels.find((m) => m?.slug === activeModel);
    const modelTitle =
      activeModelObj?.name || activeModel || activeEntry?.displayName || (isZh ? "选择模型" : "Select model");

    const isEffortView = view === "effort" && showEffortView;
    const isMaxEffort = sliderSteps.length >= 3 && sliderIndex === sliderSteps.length - 1;
    const effortTier = cosmic ? "cosmic" : isMaxEffort ? "max" : "normal";
    const effortDirty = Boolean(effortNeedsReset || speedNeedsReset);

    const speedTipBase = !hasFast
      ? isZh
        ? "当前模型不支持速度档位"
        : "Speed tiers unavailable for this model"
      : isZh
      ? `速度：${curSpeedLabel}（点击循环切换）`
      : `Speed: ${curSpeedLabel} (click to cycle)`;
    const speedTooltip =
      hasFast && activeSpeedOpt?.description ? `${speedTipBase} · ${activeSpeedOpt.description}` : speedTipBase;

    const renderPopoverBody = () => {
      if (isEffortView) {
        return jsxs(
          "div",
          {
            className: "t3e-card t3e-effort-card",
            "data-view": "effort",
            "data-tier": effortTier,
            children: [
              jsxs("div", {
                className: "t3e-effort-top",
                children: [
                  !hasFast
                    ? jsx("span", { className: "t3e-icon-btn invisible", "aria-hidden": true })
                    : jsx(T3Tip, {
                    label: speedTooltip,
                    children: jsx("button", {
                      type: "button",
                      "aria-disabled": disabled ? "true" : undefined,
                      "data-active": fastActive ? "true" : "false",
                      "data-speed-tier": speedTier,
                      "aria-label": speedTooltip,
                      onClick: () => {
                        if (!disabled) {
                          setBoltPopSeq((n) => n + 1);
                          handleToggleFast();
                        }
                      },
                      className: "t3e-icon-btn cursor-pointer",
                      children: jsx(
                        T3FastBoltIcon,
                        { tier: speedTier, size: 18, className: boltPopSeq > 0 ? "t3e-bolt-pop" : "" },
                        `bolt-${boltPopSeq}`
                      ),
                    }),
                  }),
                  jsx(T3Tip, {
                    label: isZh ? "切换渠道与模型" : "Switch provider & model",
                    children: jsxs("button", {
                      type: "button",
                      className: "t3e-effort-switch-btn",
                      onClick: () => setView("models"),
                      children: [
                        jsx("span", {
                          className: "t3e-effort-title t3e-effort-heading truncate font-semibold",
                          children:
                            activeLabel ||
                                (steps.length === 0 && hasFast
                                  ? isZh
                                    ? "速度档位"
                                    : "Speed tier"
                                  : isZh
                                  ? "思考深度"
                                  : "Reasoning effort"),
                        }),
                        jsxs("span", {
                          className: "t3e-effort-model-sub",
                          children: [
                            jsx("span", { className: "truncate", children: modelTitle }),
                            jsx(T3Glyph, { name: "chevron-right", className: "t3e-chev" }),
                          ],
                        }),
                      ],
                    }),
                  }),
                  jsx(T3Tip, {
                    label: isZh ? "恢复默认思考深度" : "Reset default effort",
                    children: jsx("button", {
                      type: "button",
                      "aria-disabled": !canResetEffort || disabled ? "true" : undefined,
                      "data-dirty": effortDirty ? "true" : "false",
                      "aria-label": isZh ? "恢复默认思考深度" : "Reset default effort",
                      onClick: () => {
                        if (canResetEffort && !disabled) {
                          setResetSpinSeq((n) => n + 1);
                          handleResetEffort();
                        }
                      },
                      className: "t3e-icon-btn cursor-pointer",
                      children: jsx(
                        T3ResetArcIcon,
                        { size: 18, className: resetSpinSeq > 0 ? "t3e-reset-spin" : "" },
                        `rst-${resetSpinSeq}`
                      ),
                    }),
                  }),
                ],
              }),
              sliderSteps.length >= 3 || persistent
                ? jsx("div", {
                    className: "t3e-effort-warn-wrap",
                    "data-open": isMaxEffort || cosmic ? "true" : "false",
                    children: jsx("span", {
                      className: "t3e-effort-warn",
                      children: isZh ? "使用额度消耗更快" : "Uses quota faster",
                    }),
                  })
                : null,
              steps.length > 0
                ? jsx(T3EffortSlider, {
                    steps: sliderSteps,
                    activeIndex: sliderIndex,
                    disabled,
                    cosmic,
                    speedTier,
                    persistentLabel: persistent?.label,
                    onSelectIndex: persistent ? (index, lock) => {
                      const step = sliderSteps[index];
                      if (disabled || !step) return;
                      if (lock) setReturnEffort({ instanceId: activeInstanceId, model: activeModel, id: step.id });
                      ctrl.changeSelect(effort.descriptor, lock ? persistent.id : step.id);
                    } : handleSelectStep,
                  })
                : null,
            speedOptions.length > 1
              ? jsx("div", {
                  role: "radiogroup",
                  "aria-label": speedSelect?.label || fastToggle?.label || (isZh ? "速度档位" : "Speed"),
                  className: "t3e-speed-group",
                  children: speedOptions.map((opt) => {
                    const btnNode = jsxs(
                      "button",
                      {
                        type: "button",
                        role: "radio",
                        disabled,
                        "aria-checked": opt.isSelected,
                        "data-checked": opt.isSelected ? "true" : "false",
                        "data-speed-tier": opt.tier,
                        onClick: () => handleSelectSpeedOption(opt),
                        className: "t3e-speed-opt",
                        children: [
                          jsx(T3FastBoltIcon, { tier: opt.tier, size: 12 }),
                          jsx("span", { className: "truncate", children: opt.label }),
                        ],
                      },
                      opt.description ? undefined : opt.id
                    );
                    return opt.description
                      ? jsx(T3Tip, { label: opt.description, children: btnNode }, opt.id)
                      : btnNode;
                  }),
                })
              : null,
            ultracodeToggle
              ? jsx("div", {
                  className: "t3e-card-section",
                  children: jsxs("button", {
                    type: "button",
                    role: "switch",
                    disabled,
                    "aria-checked": ultracodeToggle.currentValue === true,
                    "data-checked": ultracodeToggle.currentValue === true ? "true" : "false",
                    className: "t3e-row t3e-card-row t3e-mode-row t3e-ultracode-toggle",
                    onClick: () => {
                      if (!disabled) ctrl.changeBoolean(ultracodeToggle.id, !ultracodeToggle.currentValue);
                    },
                    children: [
                      jsxs("span", {
                        className: "t3e-mode-text",
                        children: [
                          jsx("span", { className: "t3e-mode-title", children: ultracodeToggle.label || "Ultracode" }),
                          jsx("span", { className: "t3e-card-meta", children: isZh ? "多代理工作流编排" : "Multi-agent workflows" }),
                        ],
                      }),
                      jsx("span", { className: "t3e-switch", "aria-hidden": true }),
                    ],
                  }),
                })
              : null,
          ],
        }, "effort");
      }

      const sortedEntries = t3ApplyProviderOrder(rawEntries.filter(Boolean), providerOrder);
      const enabledEntries = sortedEntries.filter((entry) => {
        if (entry.instanceId === activeInstanceId) return true;
        if (entry.enabled !== true) return false;
        try {
          return isProviderReady(entry);
        } catch {
          // A partial snapshot (e.g. missing auth) must not break the other accounts' picker.
          return false;
        }
      });
      const moveProvider = (fromId, toId) => {
        const current = sortedEntries.map((it) => it.instanceId);
        const next = t3MoveProvider(current, fromId, toId);
        if (next === current) return;
        setProviderOrder(next);
        try {
          localStorage.setItem(T3_PROVIDER_ORDER_KEY, JSON.stringify(next));
        } catch {}
      };
      const endProviderDrag = () => setProviderDrag({ from: null, over: null });
      const viewedEntry = enabledEntries.find((it) => it.instanceId === viewedInstanceId) ?? activeEntry;
      const effectiveViewedId = viewedEntry?.instanceId ?? activeInstanceId;
      const normQ = searchQuery.trim().toLowerCase();
      let availableModelCount = 0;
      const viewedModels = (modelOptionsByInstance?.get?.(effectiveViewedId) ?? T3_EMPTY_ARR).filter((model) => {
        if (!model || model.isUnavailable || model.slug === "antigravity-default") return false;
        availableModelCount++;
        return !normQ || ((model.name || "") + " " + (model.slug || "")).toLowerCase().includes(normQ);
      });
      const { unavailable: viewedUnavail, paired: viewedPaired, windows: viewedWindows } =
        t3ReadQuota(ringsCtx, effectiveViewedId, now, fmtFn);

      // The account in use is named as such; the others show their tightest remaining quota.
      const chipNote = (entry) => {
        if (entry.instanceId === activeInstanceId) {
          return jsx("span", { className: "t3e-chip-sub", "data-current": "true", children: isZh ? "当前账号" : "In use" });
        }
        const left = t3ReadQuota(ringsCtx, entry.instanceId, now, fmtFn)
          .windows.map((window) => getWindowLeftPct(window))
          .filter(Number.isFinite);
        if (!left.length) return null;
        const lowest = Math.min(...left);
        return jsx("span", {
          className: "t3e-chip-sub",
          style: lowest < T3_LOW_LEFT_PCT ? { color: "var(--destructive, #dc2626)" } : undefined,
          children: isZh ? `最低余 ${lowest}%` : `${lowest}% left`,
        });
      };
      const collapsedLimit = 4;
      const hasMoreHarnesses = enabledEntries.length > collapsedLimit;
      let orderedEntries = enabledEntries;
      if (hasMoreHarnesses) {
        const pinnedIdx = enabledEntries.indexOf(viewedEntry);
        if (pinnedIdx >= collapsedLimit) {
          orderedEntries = enabledEntries.slice();
          orderedEntries.splice(pinnedIdx, 1);
          orderedEntries.splice(collapsedLimit - 1, 0, viewedEntry);
        }
      }
      const visibleEntries =
        harnessesExpanded || !hasMoreHarnesses ? orderedEntries : orderedEntries.slice(0, collapsedLimit);
      const hiddenCount = orderedEntries.length - visibleEntries.length;

      return jsxs("div", {
        className: "t3e-card t3e-picker",
        children: [
          jsxs("div", {
            className: "t3e-card-head",
            children: [
              jsxs("div", {
                className: "flex items-center gap-1",
                children: [
                  showEffortView
                    ? jsx(T3Tip, {
                        label: isZh ? "返回思考深度" : "Back to effort",
                        children: jsx("button", {
                          type: "button",
                          "aria-label": isZh ? "返回思考深度" : "Back to effort",
                          onClick: () => setView("effort"),
                          className:
                            "t3e-row inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground",
                          children: jsx(T3Glyph, { name: "chevron-left", className: "size-4" }),
                        }),
                      })
                    : null,
                  jsx("span", {
                    className: "t3e-card-title",
                    children: isZh ? "选择模型" : "Select model",
                  }),
                ],
              }),
              lockedProvider
                ? jsx("span", {
                    className: "t3e-card-meta",
                    children: isZh ? "已锁定引擎" : "Provider locked",
                  })
                : hasMoreHarnesses
                ? jsx("button", {
                    type: "button",
                    onClick: () => setHarnessesExpanded((v) => !v),
                    className:
                      "t3e-row t3e-card-meta inline-flex cursor-pointer items-center gap-0.5 px-1.5 py-0.5 font-medium hover:text-foreground",
                    children: harnessesExpanded
                      ? [
                          jsx("span", { children: isZh ? "收起" : "Show less" }, "t"),
                          jsx(T3Glyph, { name: "chevron-up", className: "t3e-chev" }, "g"),
                        ]
                      : [
                          jsx("span", { children: (isZh ? "展开 +" : "More +") + hiddenCount }, "t"),
                          jsx(T3Glyph, { name: "chevron-down", className: "t3e-chev" }, "g"),
                        ],
                  })
                : null,
            ],
          }),
          enabledEntries.length > 1
            ? jsx("div", {
                className: "t3e-harness-grid",
                children: visibleEntries.map((entry) => {
                  const isViewed = entry.instanceId === effectiveViewedId;
                  const isLockedOut = Boolean(
                    lockedProvider && entry.driverKind !== lockedProvider && entry.instanceId !== activeInstanceId
                  );
                  return jsxs(
                    "button",
                    {
                      type: "button",
                      disabled: disabled || isLockedOut,
                      "aria-pressed": isViewed,
                      "data-selected": isViewed ? "true" : "false",
                      draggable: !disabled,
                      "data-dragging": providerDrag.from === entry.instanceId ? "true" : undefined,
                      "data-drop": providerDrag.over === entry.instanceId ? "true" : undefined,
                      "aria-keyshortcuts": "Alt+ArrowLeft Alt+ArrowRight",
                      // The popover is a React portal: stop drag events before the composer's drop target sees them.
                      onDragStart: (ev) => {
                        ev.stopPropagation();
                        ev.dataTransfer.effectAllowed = "move";
                        ev.dataTransfer.setData("application/x-t3e-provider", entry.instanceId);
                        setProviderDrag({ from: entry.instanceId, over: null });
                      },
                      onDragOver: (ev) => {
                        ev.stopPropagation();
                        if (!providerDrag.from || providerDrag.from === entry.instanceId) return;
                        ev.preventDefault();
                        if (providerDrag.over !== entry.instanceId) setProviderDrag({ from: providerDrag.from, over: entry.instanceId });
                      },
                      onDrop: (ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        if (providerDrag.from) moveProvider(providerDrag.from, entry.instanceId);
                        endProviderDrag();
                      },
                      onDragEnd: endProviderDrag,
                      onKeyDown: (ev) => {
                        const step = ev.key === "ArrowLeft" ? -1 : ev.key === "ArrowRight" ? 1 : 0;
                        if (!ev.altKey || !step) return;
                        ev.preventDefault();
                        ev.stopPropagation();
                        const neighbor = visibleEntries[visibleEntries.indexOf(entry) + step];
                        if (neighbor) moveProvider(entry.instanceId, neighbor.instanceId);
                      },
                      onClick: () => {
                        if (isLockedOut) return;
                        setViewedInstanceId(entry.instanceId);
                        setSearchQuery("");
                      },
                      className:
                        "t3e-harness-chip inline-flex cursor-pointer items-center gap-2 font-medium text-muted-foreground",
                      style: t3ProviderTint(entry) ? { "--c": t3ProviderTint(entry) } : undefined,
                      children: [
                        jsx(ProviderIcon, providerIconProps(entry, "var(--popover)")),
                        jsxs("span", {
                          className: "t3e-chip-text",
                          children: [
                            jsx("span", { className: "t3e-chip-name", title: entry.displayName, children: entry.displayName }),
                            chipNote(entry),
                          ],
                        }),
                      ],
                    },
                    entry.instanceId
                  );
                }),
              })
            : null,
          ringsCtx
            ? jsxs("div", {
                className: "t3e-harness-quota",
                "data-harness-id": effectiveViewedId || "",
                children:
                  viewedPaired.length > 0
                    ? viewedPaired.map((item) => {
                        if (item.kind === "dual") {
                          const sPct = getWindowLeftPct(item.shortWindow);
                          const lPct = getWindowLeftPct(item.longWindow);
                          const sCol = t3QuotaColor(sPct, false);
                          const lCol = t3QuotaColor(lPct, true);
                          return jsxs(
                            "span",
                            {
                              className: "t3e-harness-quota-item",
                              children: [
                                viewedPaired.length > 1
                                  ? jsx("span", {
                                      className: "truncate text-muted-foreground",
                                      children: item.title,
                                    })
                                  : viewedEntry?.displayName
                                  ? jsx("span", {
                                      className: "truncate text-muted-foreground",
                                      children: viewedEntry.displayName,
                                    })
                                  : null,
                                jsx("span", {
                                  className: "inline-block size-1.5 shrink-0 rounded-full",
                                  style: { backgroundColor: sCol },
                                }),
                                jsx("span", {
                                  className: "font-medium text-foreground",
                                  style: sPct <= 20 ? { color: sCol } : undefined,
                                  children: (() => {
                                    const sTag = t3WindowShortTag(item.shortWindow, isZh);
                                    return sTag ? `${sTag} ${sPct}%` : `${sPct}%`;
                                  })(),
                                }),
                                jsx("span", { className: "text-muted-foreground", children: "/" }),
                                jsx("span", {
                                  className: "inline-block size-1.5 shrink-0 rounded-full",
                                  style: { backgroundColor: lCol },
                                }),
                                jsx("span", {
                                  className: "text-muted-foreground",
                                  style: lPct <= 20 ? { color: lCol } : undefined,
                                  children: (() => {
                                    const lTag = t3WindowShortTag(item.longWindow, isZh);
                                    return lTag ? `${lTag} ${lPct}%` : `${lPct}%`;
                                  })(),
                                }),
                              ],
                            },
                            item.key
                          );
                        }
                        const pct = getWindowLeftPct(item.window);
                        const col = t3QuotaColor(pct, false);
                        return jsxs(
                          "span",
                          {
                            className: "t3e-harness-quota-item",
                            children: [
                              jsx("span", {
                                className: "inline-block size-1.5 shrink-0 rounded-full",
                                style: { backgroundColor: col },
                              }),
                              jsx("span", {
                                className: "truncate text-muted-foreground",
                                children:
                                  viewedPaired.length > 1 ? item.title : viewedEntry?.displayName || item.title,
                              }),
                              jsx("span", {
                                className: "font-medium text-foreground",
                                style: pct <= 20 ? { color: col } : undefined,
                                children: `${pct}%`,
                              }),
                            ],
                          },
                          item.key
                        );
                      })
                    : jsx("span", {
                        className: "truncate text-muted-foreground",
                        children:
                          viewedUnavail ||
                          (isZh
                            ? viewedEntry?.displayName
                              ? `${viewedEntry.displayName} 暂无配额统计`
                              : "当前渠道暂无配额统计"
                            : viewedEntry?.displayName
                            ? `No quota stats for ${viewedEntry.displayName}`
                            : "No quota stats for this provider"),
                      }),
              })
            : null,
          availableModelCount > 6
            ? jsx("input", {
                type: "text",
                value: searchQuery,
                onChange: (ev) => setSearchQuery(ev.currentTarget.value),
                "aria-label": isZh ? "搜索模型" : "Search models",
                placeholder: isZh ? "搜索模型..." : "Search models...",
                className: "t3e-model-search",
              })
            : null,
          jsx("div", {
            className: "t3e-model-list flex flex-col gap-0.5",
            children:
              viewedModels.length > 0
                ? viewedModels.map((m) => {
                    const isSelected = effectiveViewedId === activeInstanceId && m.slug === activeModel;
                    const disabledReason = getModelDisabledReason?.(effectiveViewedId, m.slug) ?? null;
                    const rowQuota = t3SelectPrimaryQuotaForModel(viewedWindows, m.slug);
                    const rowPct = rowQuota
                      ? rowQuota.kind === "dual"
                        ? getWindowLeftPct(rowQuota.shortWindow)
                        : getWindowLeftPct(rowQuota.window)
                      : null;
                    const rowCol = rowPct !== null ? t3QuotaColor(rowPct, false) : null;
                    return jsxs(
                      "button",
                      {
                        type: "button",
                        disabled: disabled || Boolean(disabledReason),
                        "aria-pressed": isSelected,
                        "data-selected": isSelected ? "true" : "false",
                        onClick: () => {
                          if (disabled || disabledReason) return;
                          setViewedInstanceId(effectiveViewedId);
                          setSearchQuery("");
                          onSelectProviderModel?.(effectiveViewedId, m.slug, { focusComposer: false });
                          setView("effort");
                        },
                        className:
                          "t3e-row t3e-model-row flex w-full cursor-pointer items-center justify-between text-left",
                        children: [
                          jsx("span", {
                            className: isSelected
                              ? "min-w-0 flex-1 truncate text-[13px] font-medium text-foreground"
                              : "min-w-0 flex-1 truncate text-[13px] text-foreground",
                            children: m.name || m.slug,
                          }),
                          rowPct !== null
                            ? jsx("span", {
                                className: "t3e-model-quota shrink-0",
                                style: rowPct <= 20 ? { color: rowCol, fontWeight: 500 } : undefined,
                                children: `${rowPct}%`,
                              })
                            : null,
                          isSelected ? jsx(T3Glyph, { name: "check", className: "t3e-check" }) : null,
                        ],
                      },
                      `${effectiveViewedId}:${m.slug}`
                    );
                  })
                : jsx("div", {
                    className: "px-2 py-2.5 text-center text-[11px] text-muted-foreground",
                    children: isZh ? "未找到匹配模型" : "No matching models",
                  }),
          }),
        ],
      }, "models");
    };

    const triggerAriaLabel = activeLabel
      ? fastActive
        ? `${modelTitle} · ${activeLabel} · ${curSpeedLabel}`
        : `${modelTitle} · ${activeLabel}`
      : fastActive
      ? `${modelTitle} · ${curSpeedLabel}`
      : isZh
      ? `切换模型：${modelTitle}`
      : `Switch model: ${modelTitle}`;

    return jsxs(Popover, {
      open: panelOpen,
      onOpenChange: setPanelOpen,
      children: [
        jsx(PopoverTrigger, {
          render: jsx("button", {
            type: "button",
            disabled,
            onPointerDown: preventDefault,
            "aria-label": triggerAriaLabel,
            className: "t3e-pill t3e-model-trigger inline-flex cursor-pointer items-center font-medium text-foreground",
          }),
          children: [
            fastActive
              ? jsx("span", {
                  className: "t3e-fast-inline",
                  "data-speed-tier": speedTier,
                  title: curSpeedLabel,
                  "aria-hidden": true,
                  children: jsx(T3FastBoltIcon, { tier: speedTier, size: 16 }),
                })
              : null,
            activeEntry
              ? jsx(ProviderIcon, providerIconProps(activeEntry, "var(--contrast-input)"))
              : null,
            jsx("span", { className: "t3e-model-name truncate", children: modelTitle }),
            activeLabel
              ? jsx(T3EffMorphLabel, {
                  text: activeLabel,
                  isMax: isMaxEffort,
                  isCosmic: cosmic,
                })
              : null,
          ],
        }),
        jsx(PopoverPopup, {
          side: "top",
          align: "end",
          sideOffset: 10,
          padding: "compact",
          initialFocus: false,
          "aria-label": isEffortView
            ? isZh
              ? "选择思考深度与模型"
              : "Select reasoning effort & model"
            : isZh
            ? "选择模型与渠道"
            : "Select model & provider",
          children: panelOpen ? renderPopoverBody() : null,
        }),
      ],
    });
  }

  const T3DetailsUsageRingsMemo = t3Memo(T3DetailsUsageRings);
  const T3DetailsContextRingMemo = t3Memo(T3DetailsContextRing);
  const T3DetailsMachineLoadRingsMemo = t3Memo(T3DetailsMachineLoadRings);
  const T3ComposerPermissionsBtnMemo = t3Memo(T3ComposerPermissionsBtn);
  const T3ComposerQuotaRingMemo = t3Memo(T3ComposerQuotaRing);
  const T3ComposerContextRingMemo = t3Memo(T3ComposerContextRing);
  const T3UnifiedModelControlsMemo = t3Memo(T3UnifiedModelControls);

  return {
    T3RingsCtx,
    T3ContextWindowCtx,
    T3ThreadStatsCtx,
    T3LiveSpeedCtx,
    T3ComposerCtx,
    T3RingsCtxProvider,
    T3ComposerCtxProvider,
    T3DetailsUsageRings,
    T3DetailsContextRing,
    T3DetailsMachineLoadRings,
    T3DetailsUsageRingsMemo,
    T3DetailsContextRingMemo,
    T3DetailsMachineLoadRingsMemo,
    T3ComposerPlusMenu,
    T3ComposerPermissionsBtn,
    T3ComposerPermissionsBtnMemo,
    T3ComposerQuotaRing,
    T3ComposerQuotaRingMemo,
    T3QuotaPopoverCard,
    T3ComposerContextRing,
    T3ComposerContextRingMemo,
    T3ContextPopoverCard,
    T3EffortSlider,
    T3UnifiedModelControls,
    T3UnifiedModelControlsMemo,
  };
}
