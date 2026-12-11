"use strict";

// 录制 README 动图用的 Codex app-server 替身：账号、额度、模型和一轮固定对话都是假数据。
// 只在 scripts/showcase/record.cjs 建的临时项目里读写。
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const { setTimeout: delay } = require("node:timers/promises");

const version = "0.170.0";
if (process.argv.includes("--version")) {
  console.log("codex-cli " + version);
  process.exit(0);
}
if (!process.argv.includes("app-server")) process.exit(1);

const project = fs.realpathSync(process.env.T3E_FIXTURE_PROJECT);
const home = process.env.CODEX_HOME;
const model = "gpt-5.5-codex";
const threadId = "thread-showcase";
const turnId = "turn-showcase";
const clock = () => Math.floor(Date.now() / 1000);
const trace = (direction, method) => {
  if (process.env.T3E_FIXTURE_TRACE) fs.appendFileSync(process.env.T3E_FIXTURE_TRACE, `${Date.now()} ${direction} ${method}\n`);
};
const send = message => { trace("out", message.method || "response"); process.stdout.write(JSON.stringify(message) + "\n"); };
const notify = (method, params) => send({ method, params });
const turn = { id: turnId, items: [], status: "inProgress", startedAt: clock() };

async function emitItem(item, done = {}, apply) {
  notify("item/started", { threadId, turnId, startedAtMs: Date.now(), item });
  await delay(260);
  apply?.();
  notify("item/completed", { threadId, turnId, completedAtMs: Date.now(), item: { ...item, ...done } });
  await delay(120);
}

function usage(outputTokens) {
  const last = { inputTokens: 48200, cachedInputTokens: 41600, outputTokens, reasoningOutputTokens: 180, totalTokens: 48200 + outputTokens };
  notify("thread/tokenUsage/updated", { threadId, turnId, tokenUsage: { last, total: last, modelContextWindow: 258400 } });
}

async function read(id, file) {
  const target = path.join(project, file);
  const command = `Get-Content -LiteralPath ${file}`;
  await emitItem({ type: "commandExecution", id, command, cwd: project, status: "inProgress",
    commandActions: [{ type: "read", command, name: path.basename(file), path: target }] },
  { status: "completed", exitCode: 0, durationMs: 90, aggregatedOutput: fs.readFileSync(target, "utf8") });
}

async function edit(id, file, before, after, diff, kind = "update") {
  const target = path.join(project, file);
  await emitItem({ type: "fileChange", id, status: "inProgress", changes: [{ path: target, kind: { type: kind }, diff }] },
    { status: "completed" }, () => {
      if (kind === "add") return fs.writeFileSync(target, after);
      const source = fs.readFileSync(target, "utf8");
      if (!source.includes(before)) throw new Error("Unexpected fixture contents in " + file);
      fs.writeFileSync(target, source.replace(before, after));
    });
}

const answer = [
  "合计金额现在按千分位、两位小数显示。",
  "",
  "### 改了什么",
  "- 新增 `src/money.ts`，金额格式只在一处处理",
  "- `src/checkout.ts` 改用 `formatMoney`，并补上货币符号",
  "",
  "```ts",
  'formatMoney(12800.5); // "¥12,800.50"',
  "```",
  "",
  "`NaN` 会按 `¥0.00` 处理；需要改成报错的话告诉我。",
].join("\n");

async function runTurn() {
  notify("turn/started", { threadId, turn });
  await delay(1600);
  await read("read-checkout", "src/checkout.ts");
  await read("read-checkout-again", "src/checkout.ts");
  await read("read-cart", "src/cart.ts");
  const money = [
    "export function formatMoney(value: number) {",
    "  const safe = Number.isFinite(value) ? value : 0;",
    '  return safe.toLocaleString("zh-CN", { minimumFractionDigits: 2 });',
    "}",
    "",
  ].join("\n");
  await edit("add-money", "src/money.ts", "", money,
    "@@ -0,0 +1,4 @@\n" + money.trimEnd().split("\n").map(line => "+" + line).join("\n") + "\n", "add");
  await edit("edit-import", "src/checkout.ts", "export function renderTotal",
    'import { formatMoney } from "./money";\n\nexport function renderTotal',
    '@@ -1,2 +1,4 @@\n+import { formatMoney } from "./money";\n+\n export function renderTotal(total: number) {\n   return `合计 ${total} 元`;\n');
  await edit("edit-total", "src/checkout.ts", "return `合计 ${total} 元`;", "return `合计 ¥${formatMoney(total)}`;",
    "@@ -3,3 +3,3 @@\n export function renderTotal(total: number) {\n-  return `合计 ${total} 元`;\n+  return `合计 ¥${formatMoney(total)}`;\n }\n");
  const id = "final-showcase";
  notify("item/started", { threadId, turnId, item: { type: "agentMessage", id, text: "" } });
  const chunks = answer.match(/[\s\S]{1,6}/g);
  for (let index = 0; index < chunks.length; index++) {
    notify("item/agentMessage/delta", { threadId, turnId, itemId: id, delta: chunks[index] });
    if (index % 4 === 0) usage(240 + index * 52);
    await delay(150);
  }
  usage(1860);
  notify("item/completed", { threadId, turnId, item: { type: "agentMessage", id, text: answer } });
  notify("turn/completed", { threadId, turn: { ...turn, status: "completed", completedAt: clock() } });
}

function threadResult() {
  return {
    thread: { id: threadId, sessionId: threadId, cliVersion: version, createdAt: clock(), updatedAt: clock(), cwd: project,
      ephemeral: false, modelProvider: "openai", preview: "", projectId: null, source: "appServer", status: { type: "idle" }, turns: [] },
    model, modelProvider: "openai", cwd: project, approvalPolicy: "on-request", approvalsReviewer: "user",
    sandbox: { type: "dangerFullAccess" },
  };
}

const methods = {
  initialize: () => ({ userAgent: "showcase/" + version, codexHome: home, platformFamily: "windows", platformOs: "windows" }),
  "account/read": () => ({ account: { type: "chatgpt", email: "demo@example.invalid", planType: "plus" }, requiresOpenaiAuth: true }),
  "account/rateLimits/read": () => ({ rateLimits: {
    primary: { usedPercent: 38, windowDurationMins: 300, resetsAt: clock() + 7200 },
    secondary: { usedPercent: 64, windowDurationMins: 10080, resetsAt: clock() + 172800 }, planType: "plus",
  } }),
  "config/read": () => ({ config: {}, origins: {} }),
  "model/list": () => ({ data: [{ id: model, model, displayName: "GPT-5.5-Codex", description: "Demo model", hidden: false, isDefault: true,
    defaultReasoningEffort: "medium", supportedReasoningEfforts: ["low", "medium", "high", "xhigh"].map(reasoningEffort => ({ reasoningEffort, description: reasoningEffort })),
    serviceTiers: [{ id: "priority", name: "Fast", description: "Fast tier" }, { id: "ultrafast", name: "Ultrafast", description: "Ultrafast tier" }],
  }] }),
  "skills/list": () => ({ data: [{ cwd: project, errors: [], skills: [] }] }),
  "thread/start": threadResult,
  "thread/resume": threadResult,
  "turn/start": () => {
    setTimeout(() => runTurn().catch(error => {
      console.error(error.message);
      process.exit(1);
    }), 100);
    return { turn };
  },
};

readline.createInterface({ input: process.stdin }).on("line", line => {
  const { id, method, params } = JSON.parse(line);
  trace("in", method);
  if (id === undefined || typeof method !== "string") return;
  try {
    send({ id, result: methods[method]?.(params ?? {}) ?? {} });
  } catch (error) {
    send({ id, error: { code: -32603, message: error.message } });
  }
});
