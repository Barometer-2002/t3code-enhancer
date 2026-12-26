"use strict";

const assert = require("node:assert/strict");
const { mountRuntime } = require("../runtime-loader.cjs");
const { createPatchContext } = require("../resolver.cjs");

const MARKER = "T3_USAGE_BY_ACCOUNT_V3";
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
  // 0.1.18 起额度页自己不再导入实例名称函数，从导出它的 chunk 补一条导入。
  const isInstanceLabel = (name, _, exp, decl) => {
    const body = decl(name) || "";
    return body.length < 400 && body.includes("displayName?.trim()") && body.includes(".instanceId!==") && body.includes(".driver");
  };
  const { local: instanceLabel } = ctx.asar && ctx.entry
    ? ctx.ensureChunkImport({
        pathRegex: /^apps\/server\/dist\/client\/assets\/[^/]+\.js$/,
        preferredRegex: /^apps\/server\/dist\/client\/assets\/ownerWindow-[^/]+\.js$/,
        includes: ["displayName?.trim()", ".instanceId!=="],
      }, isInstanceLabel, "T3ProviderInstanceLabel", "provider instance label")
    : ctx.resolveImportedAlias(/^\.\/ownerWindow-[^/]+\.js$/, isInstanceLabel, "provider instance label");
  const { local: usageProviders } = ctx.resolveImportedAlias(/^\.\/usageProviders-[^/]+\.js$/, null, "usage provider labels");
  assert(instanceLabel && usageProviders, "Missing Usage Limits host binding");

  const start = limits.start + call.index + call[1].length;
  const patched = source.slice(0, start) + "T3UsageByAccount" + source.slice(start + native.name.length);
  const [, , jsxRuntime] = call;
  const bridge = `/* ${MARKER} */
var T3UsageByAccount = createUsageByAccountRuntime({
  jsx: ${jsxRuntime}.jsx, originalLimits: ${native.name},
  instanceLabel: ${instanceLabel}, usageProviders: ${usageProviders}
});`;
  return mountRuntime(patched, ctx, "usage-by-account-ui", ["createUsageByAccountRuntime"], bridge);
}

module.exports = {
  id: "usage-by-account",
  // 0.1.18 起宿主编译器把组件内的闭包外提为模块函数，先还原再匹配。
  restoreClosures: true,
  name: "Usage 额度按账号显示",
  marker: MARKER,
  legacyMarkers: ["T3_USAGE_BY_ACCOUNT_V1", "T3_USAGE_BY_ACCOUNT_V2"],
  targetRegex: TARGET_REGEX,
  targetSpec: TARGET_SPEC,
  originalHash: "36ff666b03d45070df511a9c345041157d90006404c69d552da52acc4108d392",
  apply,
};
