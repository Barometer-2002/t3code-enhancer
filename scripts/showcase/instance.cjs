"use strict";

// 起一套与本机 T3 Code 完全隔离的实例（临时归档、临时 home、假 Codex 后端、无头 Chrome）。
// variant="before" 用同版本原版备份和默认主题；variant="after" 用 full 方案重新构建并启用 chatgpt-app 主题。
const assert = require("node:assert/strict");
const { spawn, execFileSync } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { getArchiveTargetPaths, resolvePristineBaseline } = require("../../lib/engine.cjs");

const repo = path.join(__dirname, "..", "..");
const VIEW = { width: 1280, height: 800, scale: 2 };

async function availablePort() {
  const socket = net.createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  return port;
}

async function until(label, test, timeout = 30000) {
  const end = Date.now() + timeout;
  do {
    if (await test()) return;
    await delay(120);
  } while (Date.now() < end);
  throw new Error("Timed out: " + label);
}

async function removeDirectory(directory, container) {
  if (!fs.existsSync(directory)) return;
  const target = fs.realpathSync(directory);
  const parent = fs.realpathSync(container);
  const relative = path.relative(parent, target);
  assert(relative && !relative.startsWith("..") && !path.isAbsolute(relative), "Unsafe cleanup target: " + target);
  await fs.promises.rm(target, { recursive: true, force: true, maxRetries: 20, retryDelay: 300 });
}

// Chrome 调试管道：描述符 3/4 上以 NUL 分隔的 UTF-8 JSON。
function connect(browser, errors) {
  let serial = 0, buffer = Buffer.alloc(0);
  const pending = new Map();
  browser.stdio[4].on("data", chunk => {
    buffer = Buffer.concat([buffer, chunk]);
    let end;
    while ((end = buffer.indexOf(0)) >= 0) {
      const message = JSON.parse(buffer.toString("utf8", 0, end));
      buffer = buffer.subarray(end + 1);
      pending.get(message.id)?.(message);
      if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description?.slice(0, 300) || message.params.exceptionDetails.text);
    }
  });
  return (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++serial;
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error("Chrome timeout: " + method)); }, 30000);
    pending.set(id, message => {
      clearTimeout(timeout);
      pending.delete(id);
      if (message.error) reject(new Error(method + ": " + message.error.message));
      else resolve(message.result);
    });
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
  });
}

function killTree(child) {
  if (child.exitCode !== null || child.signalCode) return Promise.resolve();
  const exited = once(child, "exit");
  if (process.platform === "win32" && child.pid) {
    try {
      execFileSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", timeout: 10000 });
    } catch {
      child.kill();
    }
  } else {
    child.kill();
  }
  return exited;
}

function chromePath() {
  return process.env.T3E_CHROME || path.join(process.env.ProgramFiles || "", "Google/Chrome/Application/chrome.exe");
}

async function launchChrome(profile, processes, errors) {
  const browser = spawn(chromePath(), ["--headless=new", "--lang=zh-CN", "--disable-gpu", "--no-first-run", "--disable-background-networking",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
    "--hide-scrollbars", "--remote-debugging-pipe", "--user-data-dir=" + profile, "about:blank"],
  { windowsHide: true, stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  processes.push(browser);
  const send = connect(browser, errors);
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Target.activateTarget", { targetId });
  const page = (method, args) => send(method, args, sessionId);
  const evaluate = async expression => {
    const result = await page("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  await page("Runtime.enable");
  return { send, page, evaluate };
}

function makeProject(project) {
  const write = (file, lines) => {
    fs.mkdirSync(path.dirname(path.join(project, file)), { recursive: true });
    fs.writeFileSync(path.join(project, file), lines.join("\n") + "\n");
  };
  const git = (...args) => execFileSync("git", args, { cwd: project, stdio: "ignore" });
  write("README.md", ["# demo-shop", "", "一个演示用的小商店。"]);
  write("package.json", ['{ "name": "demo-shop", "private": true }']);
  write("src/checkout.ts", ["export function renderTotal(total: number) {", "  return `合计 ${total} 元`;", "}"]);
  write("src/cart.ts", ["export type Item = { price: number; count: number };", "", "export function total(items: Item[]) {",
    "  return items.reduce((sum, item) => sum + item.price * item.count, 0);", "}"]);
  git("init", "-q", "-b", "main");
  git("config", "user.email", "demo@example.invalid");
  git("config", "user.name", "Demo");
  git("config", "core.autocrlf", "false");
  git("add", ".");
  git("commit", "-qm", "init");
  git("switch", "-qc", "feature/checkout-format");
  write("README.md", ["# demo-shop", "", "一个演示用的小商店。", "", "## 结账页", "金额统一格式化后显示。",
    ...Array.from({ length: 24 }, (_, index) => `- 说明条目 ${index + 1}`)]);
  git("commit", "-qam", "docs: checkout notes");
  write("src/cart.ts", ["export type Item = { price: number; count: number };", "", "export function total(items: Item[]) {",
    "  if (items.length === 0) return 0;", "  return items.reduce((sum, item) => sum + item.price * item.count, 0);", "}"]);
  write("src/coupon.ts", ["export const applyCoupon = (total: number, off = 0) => Math.max(0, total - off);"]);
}

// 两边用同一份客户端设置：中文界面、详情面板显示用量/上下文/机器负载。
const CLIENT_SETTINGS = { language: "zh", threadDetailsUsageEnabled: true, threadDetailsItems: { usage: true, context: true, machineLoad: true } };

// 页面脚本：写入设置和主题；把主机名、临时目录这类本机信息换成演示值，避免进入公开的动图。
function pageBootstrap(variant, replacements) {
  return `(() => {
    try {
      if (!localStorage.getItem("t3e-showcase")) {
        localStorage.setItem("t3e-showcase", "1");
        localStorage.setItem("t3code:client-settings:v1", ${JSON.stringify(JSON.stringify(CLIENT_SETTINGS))});
        localStorage.setItem("t3code:theme", ${JSON.stringify(variant === "after" ? "chatgpt-app" : "light")});
        localStorage.setItem("t3code:theme-appearance-mode", "light");
      }
    } catch {}
    const rules = ${JSON.stringify(replacements)};
    const fix = node => {
      let value = node.nodeValue;
      for (const [from, to] of rules) value = value.split(from).join(to);
      if (value !== node.nodeValue) node.nodeValue = value;
    };
    const walk = root => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) fix(node);
    };
    const start = () => {
      walk(document.documentElement);
      new MutationObserver(list => {
        for (const mutation of list) {
          if (mutation.type === "characterData") fix(mutation.target);
          else for (const node of mutation.addedNodes) node.nodeType === 3 ? fix(node) : node.nodeType === 1 && walk(node);
        }
      }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
    };
    document.readyState === "loading" ? addEventListener("DOMContentLoaded", start) : start();
  })()`;
}

async function startInstance(variant, options = {}) {
  assert(variant === "before" || variant === "after", "variant must be before|after");
  const [target] = getArchiveTargetPaths();
  const electron = process.env.T3E_ELECTRON || path.join(path.dirname(target.source), "..", "T3 Code (Beta).exe");
  for (const file of [electron, chromePath(), target.source]) assert(fs.existsSync(file), "Missing " + file);
  // 真实目录只在临时区读写；公开画面里的路径由 pageBootstrap 换成演示值。
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `t3e-showcase-${variant}-`)));
  const processes = [];
  const dispose = async () => {
    for (const child of processes.splice(0).reverse()) await killTree(child);
    await removeDirectory(root, os.tmpdir());
  };
  try {
    const copy = path.join(root, "server.asar");
    if (variant === "after") {
      execFileSync(process.execPath, [path.join(repo, "cli.cjs"), "build", copy, "--asar", target.source, "--preset", "full", ...(options.buildArgs || [])], { stdio: "ignore" });
    } else {
      fs.copyFileSync(resolvePristineBaseline(target).path, copy);
    }
    if (fs.existsSync(target.source + ".unpacked")) fs.cpSync(target.source + ".unpacked", copy + ".unpacked", { recursive: true });

    const home = path.join(root, "home");
    const themes = path.join(home, "userdata", "themes");
    const project = path.join(root, "demo-shop");
    fs.mkdirSync(themes, { recursive: true });
    fs.mkdirSync(project);
    makeProject(project);
    // 与安装器一致：写入压缩后的主题（宿主有 100000 字符上限），不是直接拷源文件。
    if (variant === "after") fs.writeFileSync(path.join(themes, "chatgpt-app.json"), require(path.join(repo, "lib", "theme-manager.cjs")).getBundledThemeTexts().fullText);
    fs.writeFileSync(path.join(home, "userdata", "environment-id"), randomUUID() + "\n");
    const codexHome = path.join(home, ".codex");
    const codexFixture = path.join(root, "codex.cmd");
    fs.mkdirSync(codexHome);
    fs.writeFileSync(path.join(codexHome, "models_cache.json"), JSON.stringify({ fetched_at: "2099-01-01T00:00:00Z", models: [] }));
    fs.writeFileSync(codexFixture, `@echo off\r\n"${process.execPath}" "${path.join(__dirname, "codex-fixture.cjs")}" %*\r\n`);
    fs.writeFileSync(path.join(home, "userdata", "settings.json"), JSON.stringify({
      providers: { codex: { binaryPath: codexFixture, homePath: codexHome } },
    }));

    const port = await availablePort();
    const origin = "http://127.0.0.1:" + port;
    const bin = path.join(copy, "apps/server/dist/bin.mjs");
    // 只带系统必需的环境变量：开发终端里可能有真实令牌、网关地址和父会话信息。
    const env = {};
    for (const key of ["SystemRoot", "ComSpec", "WINDIR", "TEMP", "TMP"]) {
      if (process.env[key]) env[key] = process.env[key];
    }
    const gitDir = path.dirname(execFileSync("where.exe", ["git"], { encoding: "utf8" }).trim().split(/\r?\n/)[0]);
    Object.assign(env, {
      PATH: [path.join(process.env.SystemRoot, "System32"), gitDir].join(path.delimiter), PATHEXT: ".COM;.EXE;.BAT;.CMD",
      USERPROFILE: home, HOME: home, LOCALAPPDATA: path.join(home, "local"), APPDATA: path.join(home, "roaming"),
      CODEX_HOME: codexHome, CLAUDE_CONFIG_DIR: path.join(home, ".claude"), T3E_FIXTURE_PROJECT: project,
      ...(options.trace ? { T3E_FIXTURE_TRACE: options.trace } : {}),
      ELECTRON_RUN_AS_NODE: "1", T3CODE_HOME: home, T3CODE_HOST: "127.0.0.1", T3CODE_PORT: String(port),
      T3CODE_NO_BROWSER: "1", T3CODE_AUTO_BOOTSTRAP_PROJECT_FROM_CWD: "1", T3CODE_TELEMETRY_ENABLED: "false", T3CODE_OTEL_SDK_DISABLED: "true",
    });
    const server = spawn(electron, [bin, "--base-dir", home, "--host", "127.0.0.1", "--port", String(port)],
      { cwd: project, env, windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    processes.push(server);
    let stderr = "";
    server.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-3000); });
    await until("isolated server", async () => {
      assert.equal(server.exitCode, null, "Isolated server exited: " + stderr.replace(/https?:\/\/\S+/g, "[URL]"));
      return fetch(origin, { signal: AbortSignal.timeout(1200) }).then(r => r.ok, () => false);
    });
    const pairing = execFileSync(electron, [bin, "pair", "--base-dir", home], { cwd: project, env, encoding: "utf8", timeout: 20000 });
    const url = pairing.match(/http:\/\/(?:localhost|127\.0\.0\.1):\d+\/\S+/g)?.find(s => /pair|token/i.test(s));
    assert(url && Number(new URL(url).port) === port, "Missing isolated pairing URL");

    const errors = [];
    const bootstrap = pageBootstrap(variant, [
      [os.hostname(), "DEMO-PC"], [root, "C:\\demo"], [root.replaceAll("\\", "/"), "C:/demo"],
      [root.toLowerCase(), "C:\\demo"], [root.replaceAll("\\", "/").toLowerCase(), "C:/demo"],
    ]);
    if (options.browser === false) return { variant, root, project, origin, url, bootstrap, errors, dispose };
    const chrome = await launchChrome(path.join(root, "chrome"), processes, errors);
    const { page, evaluate } = chrome;
    const { userAgent } = await chrome.send("Browser.getVersion");
    await page("Network.setUserAgentOverride", { userAgent, acceptLanguage: "zh-CN" });
    await page("Emulation.setDeviceMetricsOverride", { width: VIEW.width, height: VIEW.height, deviceScaleFactor: VIEW.scale, mobile: false });
    await page("Page.enable");
    await page("Page.addScriptToEvaluateOnNewDocument", { source: bootstrap });
    await page("Page.navigate", { url });
    // 首次启动有一个智能体设置页，点“开始”后进入主界面。
    await until("app shell", () => evaluate(`(() => {
      if (document.querySelector('[contenteditable="true"]')) return true;
      Array.from(document.querySelectorAll('button')).find(el => ['开始', 'Start'].includes(el.textContent.trim()))?.click();
      return false;
    })()`), 60000);
    return { variant, root, project, origin, page, evaluate, errors, dispose };
  } catch (error) {
    await dispose().catch(() => {});
    throw error;
  }
}

module.exports = { VIEW, until, delay, startInstance, launchChrome, killTree, removeDirectory };
