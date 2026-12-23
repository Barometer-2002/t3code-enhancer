"use strict";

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

// Only write to the fixture repository provided by the E2E runner.
const project = fs.realpathSync(process.env.T3E_FIXTURE_PROJECT);
const home = process.env.CODEX_HOME;
const model = "gpt-5.5-codex";
const threadId = "thread-e2e";
const turnId = "turn-e2e";
const clock = () => Math.floor(Date.now() / 1000);
const send = message => process.stdout.write(JSON.stringify(message) + "\n");
const notify = (method, params) => send({ method, params });
const turn = { id: turnId, items: [], status: "inProgress", startedAt: clock() };
// A second, tool-body turn ("Run the fixture tool-bodies turn.") produces the expanded bodies the theme must card.
const bodiesTurn = { id: "turn-e2e-bodies", items: [], status: "inProgress", startedAt: clock() };

async function emitItem(item, done = {}, changeFile, itemTurnId = turnId) {
  notify("item/started", { threadId, turnId: itemTurnId, startedAtMs: Date.now(), item });
  await delay(90);
  changeFile?.();
  notify("item/completed", { threadId, turnId: itemTurnId, completedAtMs: Date.now(), item: { ...item, ...done } });
}

async function runTurn() {
  notify("turn/started", { threadId, turn });
  // Keep the working row visible long enough for the browser to measure it.
  await delay(1500);
  const target = path.join(project, "sample-e2e.txt");
  for (const id of ["read-first", "read-second"]) {
    const command = `Get-Content -LiteralPath sample-e2e.txt${id === "read-second" ? " -Tail 1" : ""}`;
    await emitItem({ type: "commandExecution", id, command, cwd: project, status: "inProgress",
      commandActions: [{ type: "read", command, name: "sample-e2e.txt", path: target }] },
    { status: "completed", exitCode: 0, durationMs: 90, aggregatedOutput: "hello t3code-enhancer\n" });
  }
  const changes = [
    ["edit-first", "hello t3code-enhancer", "hello updated"],
    ["edit-second", "hello updated", "hello finished"],
  ];
  for (const [id, before, after] of changes) {
    const diff = `@@ -1,2 +1,2 @@\n-${before}\n+${after}\n changed line\n`;
    await emitItem({ type: "fileChange", id, status: "inProgress", changes: [{ path: target, kind: { type: "update" }, diff }] },
      { status: "completed" }, () => {
        const source = fs.readFileSync(target, "utf8");
        if (!source.includes(before)) throw new Error("Unexpected fixture contents");
        fs.writeFileSync(target, source.replace(before, after));
      });
  }
  const usage = { inputTokens: 4200, cachedInputTokens: 3000, outputTokens: 660, reasoningOutputTokens: 120, totalTokens: 4860 };
  notify("thread/tokenUsage/updated", { threadId, turnId, tokenUsage: { last: usage, total: usage, modelContextWindow: 258400 } });
  const id = "final-e2e";
  const text = "Fixture edit completed.";
  notify("item/started", { threadId, turnId, item: { type: "agentMessage", id, text: "" } });
  for (const delta of ["Fixture edit ", "completed."]) {
    notify("item/agentMessage/delta", { threadId, turnId, itemId: id, delta });
    await delay(90);
  }
  notify("item/completed", { threadId, turnId, item: { type: "agentMessage", id, text } });
  notify("turn/completed", { threadId, turn: { ...turn, status: "completed", completedAt: clock() } });
}

// Task list (plan update), a command with the host's own output card, an MCP tool call with arguments and a JSON
// result, and a reasoning body: the four kinds of expanded body whose frame and edge the theme has to get right.
async function runBodiesTurn() {
  const id = bodiesTurn.id;
  notify("turn/started", { threadId, turn: bodiesTurn });
  await delay(300);
  notify("turn/plan/updated", { threadId, turnId: id, explanation: null, plan: [
    { step: "Frame bodies without a card", status: "completed" },
    { step: "Align every card on the same edge", status: "inProgress" },
    { step: "Keep one frame around host cards", status: "pending" },
  ] });
  await delay(150);
  await emitItem({ type: "commandExecution", id: "bodies-command", command: "git status --short", cwd: project, status: "inProgress",
    commandActions: [{ type: "unknown", command: "git status --short" }] },
  { status: "completed", exitCode: 0, durationMs: 80, aggregatedOutput: " M sample-e2e.txt\n" }, undefined, id);
  await emitItem({ type: "mcpToolCall", id: "bodies-mcp", server: "workspace", tool: "grep", status: "inProgress",
    arguments: { pattern: "ms-1", path: "docs/modules/theme.md", output_mode: "content" }, result: null, error: null },
  { status: "completed", durationMs: 40, result: { content: [{ type: "text", text: JSON.stringify({ numFiles: 0, numLines: 2 }, null, 2) }], structuredContent: null } }, undefined, id);
  const thought = "**Checking the edges**\n\nThe card starts at the icon column and the thinking text at the label column.";
  notify("item/started", { threadId, turnId: id, startedAtMs: Date.now(), item: { type: "reasoning", id: "bodies-thought", summary: [], content: [] } });
  notify("item/reasoning/summaryTextDelta", { threadId, turnId: id, itemId: "bodies-thought", summaryIndex: 0, delta: thought });
  notify("item/completed", { threadId, turnId: id, completedAtMs: Date.now(), item: { type: "reasoning", id: "bodies-thought", summary: [thought], content: [] } });
  await delay(150);
  const finalId = "final-bodies";
  const text = "Tool bodies completed.";
  notify("item/started", { threadId, turnId: id, item: { type: "agentMessage", id: finalId, text: "" } });
  notify("item/agentMessage/delta", { threadId, turnId: id, itemId: finalId, delta: text });
  notify("item/completed", { threadId, turnId: id, item: { type: "agentMessage", id: finalId, text } });
  notify("turn/completed", { threadId, turn: { ...bodiesTurn, status: "completed", completedAt: clock() } });
}

function threadResult(params) {
  if (fs.realpathSync(params.cwd || project) !== project) throw new Error("Unexpected fixture working directory");
  return {
    thread: { id: threadId, sessionId: threadId, cliVersion: version, createdAt: clock(), updatedAt: clock(), cwd: project,
      ephemeral: false, modelProvider: "openai", preview: "", projectId: null, source: "appServer", status: { type: "idle" }, turns: [] },
    model, modelProvider: "openai", cwd: project, approvalPolicy: "on-request", approvalsReviewer: "user",
    sandbox: { type: "dangerFullAccess" },
  };
}

const methods = {
  initialize: () => ({ userAgent: "e2e/" + version, codexHome: home, platformFamily: "windows", platformOs: "windows" }),
  "account/read": () => ({ account: { type: "chatgpt", email: "e2e@example.invalid", planType: "plus" }, requiresOpenaiAuth: true }),
  "account/rateLimits/read": () => ({ rateLimits: {
    primary: { usedPercent: 38, windowDurationMins: 300, resetsAt: clock() + 7200 },
    secondary: { usedPercent: 64, windowDurationMins: 10080, resetsAt: clock() + 172800 }, planType: "plus",
  } }),
  "config/read": () => ({ config: {}, origins: {} }),
  "model/list": () => ({ data: [{ id: model, model, displayName: "GPT-5.5-Codex", description: "E2E model", hidden: false, isDefault: true,
    defaultReasoningEffort: "medium", supportedReasoningEfforts: ["low", "medium", "high", "xhigh", "ultra", "persistent"].map(reasoningEffort => ({ reasoningEffort, description: reasoningEffort })),
    serviceTiers: [{ id: "priority", name: "Fast", description: "Fast tier" }, { id: "ultrafast", name: "Ultrafast", description: "Ultrafast tier" }],
  }] }),
  "skills/list": () => ({ data: [{ cwd: project, errors: [], skills: [] }] }),
  "thread/start": threadResult,
  "thread/resume": threadResult,
  "turn/start": params => {
    const bodies = /tool-bodies/i.test(JSON.stringify(params?.input ?? ""));
    setTimeout(() => (bodies ? runBodiesTurn() : runTurn()).catch(error => {
      console.error(error.message);
      process.exit(1);
    }), 100);
    return { turn: bodies ? bodiesTurn : turn };
  },
};

readline.createInterface({ input: process.stdin }).on("line", line => {
  const { id, method, params } = JSON.parse(line);
  if (id === undefined || typeof method !== "string") return;
  try {
    send({ id, result: methods[method]?.(params ?? {}) ?? {} });
  } catch (error) {
    send({ id, error: { code: -32603, message: error.message } });
  }
});
