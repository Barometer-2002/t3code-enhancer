const MINUTE = 60_000;
const LOW_REMAINING_PERCENT = 15;
const RING_RADIUS = 18;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const DRIVER_DISPLAY = new Map([
  ["codex", { label: "Codex", color: "#10a37f" }],
  ["antigravity", { label: "反重力", color: "#7c6fd6" }],
  ["claudeAgent", { label: "Claude", color: "#d97757" }],
]);

function resetTime(value) {
  const time = value?.epochMilliseconds ?? value?.epochMillis ?? value?.getTime?.() ??
    Date.parse(value?.toJSON?.() ?? value);
  return Number.isFinite(time) ? time : null;
}

function remainingPercent(window) {
  return Math.max(0, Math.min(100, 100 - window.usedPercent));
}

function primaryWindow(windows, driver, kind, duration) {
  const candidates = windows.filter((window) => window.kind === kind &&
    (window.windowDurationMins == null || window.windowDurationMins === duration));
  if (driver === "antigravity") {
    // The provider reports independent Gemini and Claude/GPT buckets with the same durations.
    return candidates.find((window) => /^gemini-/i.test(window.id) ||
      /^gemini\b/i.test(window.label)) ??
      candidates.find((window) => /^(?:Session|Weekly)$/i.test(window.label)) ?? null;
  }
  const unscoped = candidates.filter((window) => !window.modelIds?.length && !window.providerIds?.length);
  return unscoped.find((window) => /^(?:weekly|session|five_hour|seven_day)$/i.test(window.id)) ??
    unscoped.find((window) => /^(?:Session|Weekly)$/i.test(window.label)) ??
    // Claude's model-specific weekly windows can exist without an overall weekly window.
    (driver === "claudeAgent" ? null : unscoped[0] ?? null);
}

function limitNotice(limits) {
  const unavailable = limits?.unavailable;
  if (unavailable?.reason === "probeFailed") {
    return unavailable.message ? `读取失败 · ${unavailable.message}` : "读取额度失败";
  }
  if (limits?.needsUsageAccess) return "需要授权读取用量";
  if (unavailable) return unavailable.message || "此账号未提供订阅额度";
  return limits?.windows?.length ? null : "暂无额度数据";
}

export function recommendUsageAccount(accounts, now) {
  if (accounts.length < 2) return null;
  let best = null;
  let bestReset = Infinity;
  for (const account of accounts) {
    const { fiveHours, week, notice } = account;
    if (notice || !fiveHours || !week || !(remainingPercent(fiveHours) > 0) ||
        !(remainingPercent(week) > 10)) continue;
    const weeklyReset = resetTime(week.resetsAt);
    const sessionReset = resetTime(fiveHours.resetsAt);
    if (weeklyReset === null || weeklyReset <= now || (sessionReset !== null && sessionReset <= now)) continue;
    if (weeklyReset < bestReset ||
        (weeklyReset === bestReset && remainingPercent(week) > remainingPercent(best.week))) {
      best = account;
      bestReset = weeklyReset;
    }
  }
  return best;
}

export function groupUsageAccounts(presentations, instanceLabel) {
  const groups = new Map();
  function add(groupId, sourceLabel, id, name, context, limits, accentColor) {
    if (!groups.has(groupId)) groups.set(groupId, { id: groupId, sourceLabel, accounts: [] });
    const group = groups.get(groupId);
    if (!group.accentColor && /^#[0-9a-f]{6}$/i.test(accentColor?.trim())) {
      group.accentColor = accentColor.trim();
    }
    const windows = limits?.windows ?? [];
    const fiveHours = primaryWindow(windows, groupId, "session", 300);
    const week = primaryWindow(windows, groupId, "weekly", 10_080);
    group.accounts.push({
      id, name, context, fiveHours, week,
      extraWindows: windows.filter((window) => window !== fiveHours && window !== week),
      notice: limitNotice(limits),
    });
  }

  for (const [environmentId, presentation] of presentations) {
    const config = presentation.serverConfig;
    if (!config) continue;
    const environment = presentations.size > 1 ? presentation.entry.target.label : null;
    const enabled = new Map();
    for (const provider of config.providers) {
      if (!provider.enabled) continue;
      enabled.set(provider.instanceId, provider);
      add(provider.driver, null, JSON.stringify([environmentId, provider.instanceId]), instanceLabel(provider),
        environment, provider.usageLimits, provider.accentColor);
    }
    for (const source of config.usageLimitSources ?? []) {
      const context = [environment, source.label].filter(Boolean).join(" · ");
      for (const account of source.accounts) {
        const limits = source.error
          ? { ...account.usageLimits, unavailable: { reason: "probeFailed", message: source.error } }
          : account.usageLimits;
        add(account.driver, null, JSON.stringify([environmentId, source.id, account.id]),
          account.id.replace(/\.json$/i, ""), context, limits);
      }
      for (const account of source.quotaAccounts ?? []) {
        const provider = enabled.get(account.providerInstanceId);
        if (account.providerInstanceId != null && !provider) continue;
        add(provider?.driver ?? `source:${source.id}`, source.label,
          JSON.stringify([environmentId, source.id, account.id]), account.label, context,
          { windows: account.windows, unavailable: source.error ? { reason: "probeFailed", message: source.error } : null });
      }
      if (source.error && source.accounts.length === 0 && !source.quotaAccounts?.length) {
        add("source-errors", "额度来源", JSON.stringify([environmentId, source.id]), source.label,
          environment, { unavailable: { reason: "probeFailed", message: source.error } });
      }
    }
  }
  return [...groups.values()];
}

function resetDuration(value, now) {
  const time = resetTime(value);
  if (time === null || time <= now) return null;
  const minutes = Math.ceil((time - now) / MINUTE);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  const remainder = minutes % 60;
  if (days) return hours ? `${days}天${hours}时` : `${days}天`;
  if (hours) return remainder ? `${hours}时${remainder}分` : `${hours}时`;
  return `${minutes}分`;
}

function windowLabel(window) {
  if (!/^Claude and GPT(?:\s|$)/i.test(window.label)) return window.label;
  if (window.kind === "session") return "Claude and GPT · 会话";
  if (window.kind === "weekly") return "Claude and GPT · 7d";
  return window.label;
}

function percentLabel(remaining) {
  return `${Number(remaining.toFixed(1))}%`;
}

const STYLES = `
.t3e-account-limits {
  container: t3e-account-limits / inline-size;
  min-width: 0; color: var(--foreground); font-size: 13px; overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.t3e-account-limits .t3e-limits-meta { color: var(--muted-foreground); font-size: 12px; line-height: 18px; }
.t3e-account-limits .t3e-limits-card {
  border: 1px solid var(--border); border-radius: 16px; margin-bottom: 12px; overflow: hidden;
  animation: t3e-limits-in 200ms ease-out;
}
.t3e-account-limits .t3e-limits-header {
  display: flex; align-items: center; gap: 8px; padding: 11px 16px; font-weight: 600;
}
.t3e-account-limits .t3e-limits-header h2 { margin: 0; font: inherit; }
.t3e-account-limits .t3e-limits-header .t3e-limits-meta { font-weight: 400; }
.t3e-account-limits .t3e-limits-dot {
  width: 8px; height: 8px; flex: none; border-radius: 50%; background: var(--t3e-limits-color);
}
.t3e-account-limits .t3e-limits-row {
  display: grid; grid-template-columns: minmax(90px, 1fr) repeat(2, minmax(0, 1fr));
  align-items: center; gap: 10px 16px; padding: 12px 16px; border-top: 1px solid var(--border);
}
.t3e-account-limits .t3e-limits-picked {
  background: color-mix(in srgb, var(--t3e-limits-color) 8%, transparent);
}
.t3e-account-limits .t3e-limits-account { min-width: 0; }
.t3e-account-limits .t3e-limits-name {
  display: flex; align-items: center; gap: 6px; min-width: 0;
  font-size: 14px; font-weight: 600; line-height: 20px;
}
.t3e-account-limits .t3e-limits-name > span:first-child {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.t3e-account-limits .t3e-limits-badge {
  flex: none; padding: 0 6px; border-radius: 9999px; font-size: 11px; font-weight: 500; line-height: 16px;
  background: color-mix(in srgb, var(--t3e-limits-color) 16%, transparent);
}
.t3e-account-limits .t3e-limits-cell { display: flex; align-items: center; gap: 10px; min-width: 0; }
.t3e-account-limits .t3e-limits-ring { flex: none; display: block; }
.t3e-account-limits .t3e-limits-cell-body { min-width: 0; }
.t3e-account-limits .t3e-limits-percent {
  display: block; font-size: 22px; font-weight: 700; line-height: 1.1; letter-spacing: -.02em;
  font-variant-numeric: tabular-nums; color: var(--foreground);
}
.t3e-account-limits .t3e-limits-sub {
  display: block; margin-top: 2px; font-size: 11px; line-height: 15px; color: var(--muted-foreground);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.t3e-account-limits .t3e-limits-low .t3e-limits-percent { color: var(--destructive); }
.t3e-account-limits .t3e-limits-missing .t3e-limits-percent { color: var(--muted-foreground); font-weight: 600; }
.t3e-account-limits .t3e-limits-extra {
  grid-column: 2 / -1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px; padding-top: 8px; border-top: 1px dashed var(--border);
}
.t3e-account-limits .t3e-limits-extra .t3e-limits-percent { font-size: 17px; }
.t3e-account-limits .t3e-limits-notice { grid-column: 2 / -1; }
.t3e-account-limits > details { min-width: 0; border: 1px solid var(--border); border-radius: 16px; }
.t3e-account-limits > details > summary { cursor: pointer; padding: 11px 16px; }
.t3e-account-limits > details > summary:focus-visible { outline: 2px solid var(--ring); border-radius: inherit; }
.t3e-account-limits .t3e-limits-native { min-width: 0; padding: 0 16px 11px; overflow-x: auto; }
@container t3e-account-limits (max-width: 540px) {
  .t3e-account-limits .t3e-limits-row { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 14px; }
  .t3e-account-limits :is(.t3e-limits-account, .t3e-limits-extra, .t3e-limits-notice) { grid-column: 1 / -1; }
}
@keyframes t3e-limits-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .t3e-account-limits .t3e-limits-card { animation: none; } }
`;

export function createUsageByAccountRuntime({ jsx, originalLimits, instanceLabel, usageProviders }) {
  const drivers = new Map(Object.values(usageProviders).map((provider) => [provider.driverKind, provider]));

  function singleRing(remaining, stroke, ariaLabel) {
    const circle = { cx: 22, cy: 22, r: RING_RADIUS, fill: "none", stroke, strokeWidth: 5 };
    return jsx("svg", {
      className: "t3e-limits-ring", width: 44, height: 44, viewBox: "0 0 44 44", role: "img", "aria-label": ariaLabel,
      children: [
        jsx("circle", { ...circle, strokeOpacity: 0.16 }, "track"),
        remaining !== null && remaining > 0 && jsx("circle", {
          ...circle, strokeLinecap: "round", transform: "rotate(-90 22 22)",
          strokeDasharray: `${(remaining / 100 * RING_CIRCUMFERENCE).toFixed(2)} ${RING_CIRCUMFERENCE.toFixed(2)}`,
        }, "value"),
      ],
    });
  }

  function windowCell(window, label, now, key) {
    const remaining = window ? remainingPercent(window) : null;
    const low = remaining !== null && remaining < LOW_REMAINING_PERCENT;
    const stroke = !window ? "var(--muted-foreground)" : low ? "var(--destructive)" : "var(--t3e-limits-color)";
    const duration = window && resetDuration(window.resetsAt, now);
    const suffix = !window
      ? "暂无数据"
      : duration ? `${duration}后` : resetTime(window.resetsAt) === null ? "重置时间未知" : "等待刷新";
    const sub = `${label} · ${suffix}`;
    const ariaLabel = window ? `${label} 剩余 ${percentLabel(remaining)}` : `${label} 暂无数据`;
    const className = !window
      ? "t3e-limits-cell t3e-limits-missing"
      : low ? "t3e-limits-cell t3e-limits-low" : "t3e-limits-cell";
    return jsx("div", {
      className,
      children: [
        singleRing(remaining, stroke, ariaLabel),
        jsx("div", {
          className: "t3e-limits-cell-body",
          children: [
            jsx("b", { className: "t3e-limits-percent", children: window ? percentLabel(remaining) : "—" }),
            jsx("span", { className: "t3e-limits-sub", title: sub, children: sub }),
          ],
        }),
      ],
    }, key);
  }

  function accountRow(account, picked, now) {
    const { id, name, context, fiveHours, week, extraWindows, notice } = account;
    return jsx("div", {
      className: picked ? "t3e-limits-row t3e-limits-picked" : "t3e-limits-row",
      children: [
        jsx("div", {
          className: "t3e-limits-account",
          children: [
            jsx("div", {
              className: "t3e-limits-name",
              children: [
                jsx("span", { title: name, children: name }),
                picked && jsx("span", { className: "t3e-limits-badge", children: "建议用" }),
              ],
            }),
            context && jsx("div", { className: "t3e-limits-meta", children: context }),
          ],
        }),
        notice && jsx("div", { className: "t3e-limits-meta t3e-limits-notice", children: notice }),
        !notice && windowCell(fiveHours, "会话", now, "session"),
        !notice && windowCell(week, "7d", now, "week"),
        !notice && extraWindows.length > 0 && jsx("div", {
          className: "t3e-limits-extra",
          children: extraWindows.map((window) => windowCell(window, windowLabel(window), now, window.id)),
        }),
      ],
    }, id);
  }

  return function T3UsageByAccount(props) {
    const { presentations, now } = props;
    const groups = groupUsageAccounts(presentations, instanceLabel).map((group) => {
      const host = drivers.get(group.id);
      const fallback = DRIVER_DISPLAY.get(group.id);
      return {
        ...group,
        label: fallback?.label ?? host?.label ?? group.sourceLabel ?? group.id,
        color: group.accentColor ?? host?.color ?? fallback?.color ?? "var(--foreground)",
        recommended: recommendUsageAccount(group.accounts, now),
      };
    });
    return jsx("div", {
      className: "t3e-account-limits",
      children: [
        jsx("style", { children: STYLES }),
        !groups.length && jsx("div", { className: "t3e-limits-meta", children: "所选环境暂无账号额度" }),
        ...groups.map(({ id, label, color, accounts, recommended }) =>
          jsx("section", {
            className: "t3e-limits-card",
            style: { "--t3e-limits-color": color },
            children: [
              jsx("header", {
                className: "t3e-limits-header",
                children: [
                  jsx("span", { className: "t3e-limits-dot", "aria-hidden": true }),
                  jsx("h2", { children: label }),
                  jsx("span", { className: "t3e-limits-meta", children: `${accounts.length} 个账号` }),
                ],
              }),
              ...accounts.map((account) => accountRow(account, account === recommended, now)),
            ],
          }, id)),
        jsx("details", {
          children: [
            jsx("summary", { children: "原版视图" }),
            jsx("div", { className: "t3e-limits-native", children: jsx(originalLimits, props) }),
          ],
        }),
      ],
    });
  };
}
