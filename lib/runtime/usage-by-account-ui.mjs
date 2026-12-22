const MINUTE = 60_000;
const PACE_LABELS = new Map([["under", "够用"], ["on", "正常"], ["ahead", "省着点"]]);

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

export function usageStatusLabel(week, fiveHours, now, pace) {
  const window = week ?? fiveHours;
  if (!window) return null;
  const reset = resetTime(window.resetsAt);
  // The host pace helper consumes ISO timestamps. Normalize DateTime values as well.
  const normalized = reset === null ? window : { ...window, resetsAt: new Date(reset).toISOString() };
  return PACE_LABELS.get(pace(normalized, now)) ?? null;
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
  function add(groupId, sourceLabel, id, name, context, limits) {
    if (!groups.has(groupId)) groups.set(groupId, { id: groupId, sourceLabel, accounts: [] });
    const windows = limits?.windows ?? [];
    const fiveHours = primaryWindow(windows, groupId, "session", 300);
    const week = primaryWindow(windows, groupId, "weekly", 10_080);
    groups.get(groupId).accounts.push({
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
        environment, provider.usageLimits);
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

function resetLabel(value, now) {
  const time = resetTime(value);
  if (time === null) return "重置时间未知";
  if (time <= now) return "等待刷新";
  const minutes = Math.ceil((time - now) / MINUTE);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  const duration = days ? `${days} 天 ${hours} 小时` :
    hours ? `${hours} 小时 ${minutes % 60} 分钟` : `${minutes} 分钟`;
  return `${duration}后重置`;
}

const STYLES = `
.t3e-account-limits {
  container: t3e-account-limits / inline-size;
  display: grid; gap: 1rem; min-width: 0; color: var(--foreground);
  font-size: .875rem; line-height: 1.45; overflow-wrap: anywhere;
}
.t3e-account-limits :where(h2, p) { margin: 0; }
.t3e-account-limits .t3e-limits-card, .t3e-account-limits > details {
  min-width: 0; border: 1px solid var(--border); border-radius: .875rem;
  background: var(--card, var(--background));
}
.t3e-account-limits .t3e-limits-header {
  display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between;
  gap: .25rem 1rem; padding: .75rem 1rem; background: color-mix(in srgb, var(--muted) 45%, transparent);
  border-radius: inherit; border-end-start-radius: 0; border-end-end-radius: 0;
}
.t3e-account-limits h2 { font-size: .9375rem; font-weight: 600; }
.t3e-account-limits .t3e-limits-recommendation,
.t3e-account-limits .t3e-limits-meta { color: var(--muted-foreground); font-size: .8125rem; }
.t3e-account-limits .t3e-limits-recommendation strong { color: var(--foreground); font-weight: 600; }
.t3e-account-limits .t3e-limits-row {
  display: grid; align-items: start; grid-template-columns: minmax(0, 1fr) repeat(2, minmax(0, 1.4fr));
  gap: .625rem 1rem; border-top: 1px solid var(--border); padding: .75rem 1rem;
}
.t3e-account-limits .t3e-limits-name { font-weight: 600; }
.t3e-account-limits .t3e-limits-status {
  display: inline-block; margin-block-start: .25rem; padding: .125rem .5rem; border-radius: .5rem;
  color: var(--foreground); background: var(--muted); font-size: .75rem;
}
.t3e-account-limits .t3e-limits-window-heading {
  display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 .5rem;
}
.t3e-account-limits .t3e-limits-percent { font-weight: 600; font-variant-numeric: tabular-nums; }
.t3e-account-limits .t3e-limits-track {
  display: block; height: .3125rem; overflow: hidden; margin-block: .3125rem;
  background: var(--muted); border-radius: 999px;
}
.t3e-account-limits .t3e-limits-fill {
  display: block; height: 100%; border-radius: inherit; background: var(--cx-accent, var(--primary));
}
.t3e-account-limits .t3e-limits-extra {
  grid-column: 2 / -1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .5rem 1rem; border-top: 1px solid var(--border); padding-block-start: .5rem;
  font-size: .8125rem;
}
.t3e-account-limits .t3e-limits-notice { grid-column: 2 / -1; }
.t3e-account-limits > details > summary { cursor: pointer; padding: .75rem 1rem; font-weight: 500; }
.t3e-account-limits > details > summary:focus-visible { outline: 2px solid var(--ring); border-radius: inherit; }
.t3e-account-limits .t3e-limits-native { min-width: 0; padding: 0 1rem 1rem; overflow-x: auto; }
@container t3e-account-limits (max-width: 34rem) {
  .t3e-account-limits .t3e-limits-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .t3e-account-limits :is(.t3e-limits-account, .t3e-limits-extra, .t3e-limits-notice) { grid-column: 1 / -1; }
}
@container t3e-account-limits (max-width: 19rem) {
  .t3e-account-limits :is(.t3e-limits-row, .t3e-limits-extra) { grid-template-columns: minmax(0, 1fr); }
}
`;

export function createUsageByAccountRuntime({ jsx, originalLimits, pace, instanceLabel, usageProviders }) {
  const driverLabels = new Map(Object.values(usageProviders).map(({ driverKind, label }) => [driverKind, label]));

  function windowCell(window, label, now, key) {
    const remaining = window && remainingPercent(window);
    return jsx("div", {
      children: [
        jsx("div", {
          className: "t3e-limits-window-heading",
          children: [
            jsx("span", { className: "t3e-limits-meta", children: label }),
            jsx("span", {
              className: "t3e-limits-percent",
              children: window ? `剩余 ${Number(remaining.toFixed(1))}%` : "—",
            }),
          ],
        }),
        window && jsx("span", {
          className: "t3e-limits-track",
          "aria-hidden": true,
          children: jsx("span", { className: "t3e-limits-fill", style: { width: `${remaining}%` } }),
        }),
        window && jsx("p", { className: "t3e-limits-meta", children: resetLabel(window.resetsAt, now) }),
      ],
    }, key);
  }

  function accountRow(account, now) {
    const { id, name, context, fiveHours, week, extraWindows, notice } = account;
    const status = usageStatusLabel(week, fiveHours, now, pace);
    return jsx("div", {
      className: "t3e-limits-row",
      children: [
        jsx("div", {
          className: "t3e-limits-account",
          children: [
            jsx("p", { className: "t3e-limits-name", children: name }),
            context && jsx("p", { className: "t3e-limits-meta", children: context }),
            status && jsx("span", { className: "t3e-limits-status", children: status }),
          ],
        }),
        notice && jsx("p", { className: "t3e-limits-meta t3e-limits-notice", children: notice }),
        (!notice || fiveHours || week) && windowCell(fiveHours, "5 小时", now),
        (!notice || fiveHours || week) && windowCell(week, "本周", now),
        extraWindows.length > 0 && jsx("div", {
          className: "t3e-limits-extra",
          children: extraWindows.map((window) => windowCell(window, window.label, now, window.id)),
        }),
      ],
    }, id);
  }

  return function T3UsageByAccount(props) {
    const { presentations, now } = props;
    const groups = groupUsageAccounts(presentations, instanceLabel);
    return jsx("div", {
      className: "t3e-account-limits",
      children: [
        jsx("style", { children: STYLES }),
        groups.length === 0 && jsx("p", { className: "t3e-limits-meta", children: "所选环境暂无账号额度" }),
        ...groups.map(({ id, sourceLabel, accounts }) => {
          const recommended = recommendUsageAccount(accounts, now);
          return jsx("section", {
            className: "t3e-limits-card",
            children: [
              jsx("header", {
                className: "t3e-limits-header",
                children: [
                  jsx("h2", { children: driverLabels.get(id) ?? sourceLabel ?? id }),
                  accounts.length > 1 && jsx("p", {
                    className: "t3e-limits-recommendation",
                    children: [
                      "现在建议用：",
                      recommended ? jsx("strong", {
                        children: [recommended.name, recommended.context && ` · ${recommended.context}`],
                      }) : "暂无合适账号",
                    ],
                  }),
                ],
              }),
              ...accounts.map((account) => accountRow(account, now)),
            ],
          }, id);
        }),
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
