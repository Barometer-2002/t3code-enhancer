"use strict";

const assert = require("node:assert/strict");
const { mountRuntime } = require("../runtime-loader.cjs");
const { createPatchContext } = require("../resolver.cjs");

const MARKER = "T3_USAGE_BY_ACCOUNT_V1";
const TARGET_REGEX = /^apps\/server\/dist\/client\/assets\/usagePagePreferences-[^/]+\.js$/;
const TARGET_SPEC = {
  preferredRegex: TARGET_REGEX,
  pathRegex: /^apps\/server\/dist\/client\/assets\/[^/]+\.js$/,
  includes: ["t3code:usage-page-preferences", "presentationsWithProvidersAtom", "subscription limits."],
};
const ID = "[A-Za-z_$][\\w$]*";

function apply(source, ctx = createPatchContext(null, null, source)) {
  const limits = ctx.findUniqueFunction(
    (_, body) => ["selectedEnvironmentIds", "hiddenProviders", "presentationsWithProvidersAtom", "usageLimitSources"]
      .every((anchor) => body.includes(anchor)),
    "Usage Limits filters"
  );
  const native = ctx.findUniqueFunction(
    (_, body) => body.includes("No provider on the selected environments reports subscription limits.") &&
      body.includes("quotaAccounts"),
    "native Limits list"
  );
  const nativeName = native.name.replace(/\$/g, "\\$");
  const calls = [...limits.source.matchAll(new RegExp(
    `(\\(0,\\s*(${ID})\\.jsx\\)\\(\\s*)${nativeName}(?=\\s*,\\s*\\{\\s*presentations:\\s*${ID}\\s*,\\s*now:\\s*${ID}\\s*\\})`,
    "g"
  ))];
  assert.equal(calls.length, 1, "Could not uniquely locate the filtered native Limits list call");
  const [call] = calls;
  const ownerWindow = /^\.\/ownerWindow-[^/]+\.js$/;
  const { local: pace } = ctx.resolveImportedAlias(ownerWindow, (name, _, exp, decl) =>
    /return \w+===null\?null:[\w$]+\(\w+\.usedPercent,\w+\)/.test(decl(name)), "usage-window pace");
  const { local: instanceLabel } = ctx.resolveImportedAlias(ownerWindow, (name, _, exp, decl) =>
    decl(name).includes("displayName?.trim()") && decl(name).includes(".instanceId!==") &&
      decl(name).includes(".driver"), "provider instance label");
  const { local: usageProviders } = ctx.resolveImportedAlias(/^\.\/usageProviders-[^/]+\.js$/, null, "usage provider labels");
  assert(pace && instanceLabel && usageProviders, "Missing Usage Limits host binding");

  const start = limits.start + call.index + call[1].length;
  const patched = source.slice(0, start) + "T3UsageByAccount" + source.slice(start + native.name.length);
  const [, , jsxRuntime] = call;
  const bridge = `/* ${MARKER} */
var T3UsageByAccount = createUsageByAccountRuntime({
  jsx: ${jsxRuntime}.jsx, originalLimits: ${native.name},
  pace: ${pace}, instanceLabel: ${instanceLabel}, usageProviders: ${usageProviders}
});`;
  return mountRuntime(patched, ctx, "usage-by-account-ui", ["createUsageByAccountRuntime"], bridge);
}

module.exports = {
  id: "usage-by-account",
  name: "Usage 额度按账号显示",
  marker: MARKER,
  legacyMarkers: [],
  targetRegex: TARGET_REGEX,
  targetSpec: TARGET_SPEC,
  originalHash: "8c6607e775f3404c2958c1d36fe42930bc867fee27428673288820b7683eef71",
  apply,
};
