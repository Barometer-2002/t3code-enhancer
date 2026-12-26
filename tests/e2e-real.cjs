"use strict";

const assert = require("node:assert/strict");
const { spawn, execFileSync } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { getArchiveTargetPaths } = require("../lib/engine.cjs");

const repo = path.join(__dirname, "..");
const archive = getArchiveTargetPaths()[0].source;
const electron = process.env.T3E_ELECTRON || path.join(path.dirname(archive), "..", "T3 Code (Beta).exe");
const chrome = process.env.T3E_CHROME || path.join(process.env.ProgramFiles || "", "Google/Chrome/Application/chrome.exe");

async function availablePort() {
  const socket = net.createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  return port;
}

async function until(label, test) {
  const end = Date.now() + 30000;
  do {
    if (await test()) return;
    await delay(120);
  } while (Date.now() < end);
  throw new Error("Timed out: " + label);
}

// Chrome's debugging pipe carries NUL-delimited UTF-8 JSON on descriptors 3/4.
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
      if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") errors.push(message.params.args.map(arg => arg.value ?? arg.description ?? "").join(" ").slice(0, 900) || "console.error");
    }
  });
  return (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++serial;
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error("Chrome timeout: " + method)); }, 15000);
    pending.set(id, message => {
      clearTimeout(timeout);
      pending.delete(id);
      if (message.error) reject(new Error(method + ": " + message.error.message));
      else resolve(message.result);
    });
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
  });
}

async function run() {
  for (const file of [electron, chrome, archive]) assert(fs.existsSync(file), "Missing " + file);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "t3e-e2e-"));
  const processes = [];
  let failed = false;
  function launch(exe, args, options) {
    const child = spawn(exe, args, { windowsHide: true, ...options });
    processes.push(child);
    return child;
  }
  try {
    const copy = path.join(root, "server.asar");
    const built = execFileSync(process.execPath, [path.join(repo, "cli.cjs"), "build", copy, "--asar", archive, "--preset", "full"], { encoding: "utf8" });
    console.log("Built isolated T3 Code", JSON.parse(built).appVersion);
    if (fs.existsSync(archive + ".unpacked")) fs.cpSync(archive + ".unpacked", copy + ".unpacked", { recursive: true });
    const home = path.join(root, "home");
    const themes = path.join(home, "userdata", "themes");
    const project = path.join(root, "project");
    fs.mkdirSync(themes, { recursive: true });
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project, "sample-e2e.txt"), "hello t3code-enhancer\n");
    // A real Git workspace with one modified and one untracked file exercises the
    // three-section file explorer instead of an empty, non-repository directory.
    const git = (...args) => execFileSync("git", args, { cwd: project });
    git("init", "-q", "-b", "main");
    git("config", "user.email", "e2e@example.invalid");
    git("config", "user.name", "E2E");
    git("config", "core.autocrlf", "false");
    const branchLines = ["# Branch coverage", ...Array.from({ length: 8 }, (_, i) => `Unchanged line ${i + 1}`), "Previous branch text."];
    fs.writeFileSync(path.join(project, "branch-only.md"), branchLines.join("\n") + "\n");
    fs.writeFileSync(path.join(project, "unchanged.md"), "# Unchanged preview\n\nThis file has no Git changes.\n");
    fs.writeFileSync(path.join(project, "unchanged.ts"), "export const unchanged = true;\n");
    fs.writeFileSync(path.join(project, "changed.gif"), Buffer.from("R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==", "base64"));
    for (const [name, contents] of Object.entries({
      "deleted-worktree.md": "# Removed working file\nWorking deletion text.\n",
      "emptied.md": "# Emptied file\nAll previous text removed.\n",
      "deleted-index.md": "# Removed staged file\nStaged deletion text.\n",
      "deleted-branch.md": "# Removed branch file\nCommitted deletion text.\n",
      "deleted-empty.txt": "",
    })) fs.writeFileSync(path.join(project, name), contents);
    git("add", ".");
    git("commit", "-qm", "init");
    git("switch", "-qc", "feature/e2e");
    branchLines.splice(-1, 1, "Committed on the feature branch.", ...Array.from({ length: 80 }, (_, i) => `New branch line ${i + 1}`));
    fs.writeFileSync(path.join(project, "branch-only.md"), branchLines.join("\n") + "\n");
    git("commit", "-qam", "branch edit");
    fs.writeFileSync(path.join(project, "sample-e2e.txt"), "hello t3code-enhancer\nchanged line\n");
    fs.writeFileSync(path.join(project, "new-feature.ts"), "export const e2e = true;\n");
    // 与安装器一致：写入压缩后的主题（宿主有 100000 字符上限），不是直接拷源文件。
    fs.writeFileSync(path.join(themes, "chatgpt-app.json"), require(path.join(repo, "lib", "theme-manager.cjs")).getBundledThemeTexts().fullText);
    fs.writeFileSync(path.join(themes, "..", "environment-id"), randomUUID() + "\n");
    const codexHome = path.join(home, ".codex");
    const codexFixture = path.join(root, "codex.cmd");
    fs.mkdirSync(codexHome);
    fs.writeFileSync(path.join(codexHome, "models_cache.json"), JSON.stringify({ fetched_at: "2099-01-01T00:00:00Z", models: [] }));
    fs.writeFileSync(codexFixture, `@echo off\r\n"${process.execPath}" "${path.join(__dirname, "fixtures", "codex-app-server.cjs")}" %*\r\n`);
    fs.writeFileSync(path.join(home, "userdata", "settings.json"), JSON.stringify({
      providers: { codex: { binaryPath: codexFixture, homePath: codexHome } },
      // A second Codex account: two instances share one driver icon, so the picker must tag both.
      providerInstances: {
        codex_baro: { driver: "codex", displayName: "baro", enabled: true, config: { binaryPath: codexFixture, homePath: codexHome } },
      },
    }));
    const port = await availablePort();
    const origin = "http://127.0.0.1:" + port;
    const bin = path.join(copy, "apps/server/dist/bin.mjs");
    // Start with the OS essentials. A developer shell can carry real provider
    // tokens, gateway endpoints and a T3 parent session in its environment.
    const env = {};
    for (const key of ["SystemRoot", "ComSpec", "WINDIR", "TEMP", "TMP", "LANG"]) {
      if (process.env[key]) env[key] = process.env[key];
    }
    const gitDir = path.dirname(execFileSync("where.exe", ["git"], { encoding: "utf8" }).trim().split(/\r?\n/)[0]);
    Object.assign(env, { PATH: [path.join(process.env.SystemRoot, "System32"), gitDir].join(path.delimiter), PATHEXT: ".COM;.EXE;.BAT;.CMD", USERPROFILE: home, HOME: home,
      LOCALAPPDATA: path.join(home, "local"), APPDATA: path.join(home, "roaming"),
      CODEX_HOME: codexHome, CLAUDE_CONFIG_DIR: path.join(home, ".claude"), T3E_FIXTURE_PROJECT: project,
      ELECTRON_RUN_AS_NODE: "1", T3CODE_HOME: home, T3CODE_HOST: "127.0.0.1", T3CODE_PORT: String(port),
      T3CODE_NO_BROWSER: "1", T3CODE_AUTO_BOOTSTRAP_PROJECT_FROM_CWD: "1", T3CODE_TELEMETRY_ENABLED: "false", T3CODE_OTEL_SDK_DISABLED: "true" });
    const server = launch(electron, [bin, "--base-dir", home, "--host", "127.0.0.1", "--port", String(port)], { cwd: project, env, stdio: ["ignore","ignore","pipe"] });
    let stderr = "";
    server.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-3000); });
    await until("isolated server", async () => {
      assert.equal(server.exitCode, null, "Isolated server exited: " + stderr.replace(/https?:\/\/\S+/g, "[URL]"));
      return fetch(origin, { signal: AbortSignal.timeout(1200) }).then(r => r.ok, () => false);
    });
    const pairing = execFileSync(electron, [bin, "pair", "--base-dir", home], { cwd: project, env, encoding: "utf8", timeout: 20000 });
    const url = pairing.match(/http:\/\/(?:localhost|127\.0\.0\.1):\d+\/\S+/g)?.find(s => /pair|token/i.test(s));
    assert(url && Number(new URL(url).port) === port, "Missing isolated pairing URL");
    const browser = launch(chrome, ["--headless=new", "--lang=en-US", "--disable-gpu", "--no-first-run", "--disable-background-networking",
      "--remote-debugging-pipe", "--user-data-dir=" + path.join(root, "chrome"), "about:blank"], { stdio: ["ignore","ignore","ignore","pipe","pipe"] });
    const errors = [];
    const send = connect(browser, errors);
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const page = (method, args) => send(method, args, sessionId);
    const evaluate = async expression => {
      const result = await page("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      return result.result.value;
    };
    await page("Runtime.enable");
    // Client settings, off by default: real users turn them on, and they are what mount the usage and machine
    // load cards in the thread details panel (the 0.1.17 crash only happened with usage on). Seed them before
    // the app reads localStorage.
    await page("Page.enable");
    await page("Page.addScriptToEvaluateOnNewDocument", { source: `try {
      const key = "t3code:client-settings:v1";
      const settings = JSON.parse(localStorage.getItem(key) || "{}");
      if (settings.threadDetailsUsageEnabled !== true || settings.threadDetailsItems?.machineLoad !== true) {
        settings.threadDetailsUsageEnabled = true;
        settings.threadDetailsItems = { ...(settings.threadDetailsItems || {}), machineLoad: true };
        localStorage.setItem(key, JSON.stringify(settings));
      }
    } catch {}` });
    await page("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await page("Page.navigate", { url });
    // 0.1.15 shows a first-run agent setup screen before the app shell.
    await until("first-run screen or sidebar", () => evaluate(`(() => {
      if (document.querySelector('.t3e-new-chat-btn')) return true;
      const start = Array.from(document.querySelectorAll('button')).find(el => el.textContent.trim() === 'Start');
      start?.click();
      return false;
    })()`)).catch(() => {});
    await until("sidebar", () => evaluate("!!document.querySelector('.t3e-new-chat-btn')")).catch(async error => {
      console.error("Page errors:", JSON.stringify(errors.slice(0, 6)));
      console.error("Page text:", JSON.stringify(await evaluate("document.body.innerText.slice(0, 600)").catch(() => null)));
      throw error;
    });
    await evaluate("document.querySelector('.t3e-new-chat-btn').click()");
    await until("new chat", () => evaluate("!!document.querySelector('.t3e-nc-hero-icon')"));
    try {
      await checkWorkspace(evaluate, page, project);
    } catch (error) {
      const state = await evaluate(`({
        model: document.querySelector('.t3e-model-trigger')?.textContent.trim(),
        usage: document.querySelector('[data-workspace-area="details"]')?.innerText.slice(0, 240),
        popup: document.querySelector('[data-slot="popover-popup"]')?.innerText.slice(0, 240),
        alerts: Array.from(document.querySelectorAll('[role="alert"]'), el => el.innerText.slice(0, 240)),
        timeline: Array.from(document.querySelectorAll('[data-timeline-row-kind]'), el =>
          [el.dataset.timelineRowKind, el.innerText.slice(0, 160)]).slice(-12),
        panel: document.querySelector('[data-right-panel-tabbar]')?.closest('[data-preview-panel-mode]')?.textContent.slice(0, 300),
      })`).catch(() => null);
      if (state) console.error("Isolated UI state:", JSON.stringify(state));
      if (errors.length) console.error("Page errors:", JSON.stringify(errors.slice(0, 6)));
      if (process.env.T3E_SCREENSHOTS) {
        const shot = await page("Page.captureScreenshot", { format: "png" }).catch(() => null);
        if (shot) fs.writeFileSync(path.join(process.env.T3E_SCREENSHOTS, "failure.png"), Buffer.from(shot.data, "base64"));
      }
      throw error;
    } finally {
      await send("Browser.close").catch(() => {});
    }
    assert.deepEqual(errors, [], "Browser errors: " + errors.join(", "));
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    for (const child of processes.reverse()) {
      if (child.exitCode !== null || child.signalCode) continue;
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
      await exited;
    }
    try {
      await fs.promises.rm(root, { recursive: true, force: true, maxRetries: 12, retryDelay: 250 });
    } catch (error) {
      if (!failed) throw error;
      console.error("Could not clean isolated test directory:", error.message);
    }
  }
}

async function checkWorkspace(evaluate, page, project) {
  const ids = [null, "t3-chat", "grove", "ocean", "ember", "iris", "chatgpt-app"];
  const rect = selector => evaluate(`document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect().toJSON()`);
  const exists = selector => evaluate(`!!document.querySelector(${JSON.stringify(selector)})`);
  const key = async (name, code, virtualKey, modifiers = 0) => {
    for (const type of ["keyDown", "keyUp"]) {
      await page("Input.dispatchKeyEvent", { type, key: name, code, windowsVirtualKeyCode: virtualKey, modifiers });
    }
  };
  const clickAt = async (point, clickCount = 1) => {
    await page("Input.dispatchMouseEvent", { type: "mouseMoved", ...point });
    for (const type of ["mousePressed", "mouseReleased"]) {
      await page("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount });
    }
  };
  async function click(selector, { scroll = false } = {}) {
    if (scroll) {
      await evaluate(`document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: "center", behavior: "instant" })`);
    }
    const box = await rect(selector);
    assert(box?.width && box.height, "Missing button " + selector);
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const hit = await evaluate(`(() => {
      const element = document.elementFromPoint(${point.x},${point.y});
      return { target: element?.closest(${JSON.stringify(selector)}) != null, by: element?.outerHTML.split(">")[0].slice(0, 180) };
    })()`);
    assert(hit.target, "Covered button " + selector + " at " + JSON.stringify(point) + " by " + (hit.by || "viewport edge"));
    await clickAt(point);
  }
  async function drag(selector, dx, dy, holdMs = 0) {
    const box = await rect(selector);
    assert(box?.width && box.height, "Missing drag target " + selector);
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const end = { x: start.x + dx, y: start.y + dy };
    await page("Input.dispatchMouseEvent", { type: "mouseMoved", ...start });
    await page("Input.dispatchMouseEvent", { type: "mousePressed", ...start, button: "left", buttons: 1, clickCount: 1 });
    for (const fraction of [0.25, 0.5, 0.75, 1]) {
      await page("Input.dispatchMouseEvent", { type: "mouseMoved", x: start.x + dx * fraction, y: start.y + dy * fraction, button: "left", buttons: 1 });
    }
    if (holdMs) await delay(holdMs);
    await page("Input.dispatchMouseEvent", { type: "mouseReleased", ...end, button: "left", clickCount: 1 });
  }
  async function theme(id, mode) {
    await evaluate(`(() => {
      localStorage.removeItem("t3code:theme-halves:v1");
      localStorage.setItem("t3code:theme", ${JSON.stringify(id || mode)});
      localStorage.setItem("t3code:theme-appearance-mode", ${JSON.stringify(mode)});
      window.dispatchEvent(new StorageEvent("storage", {key:"t3code:theme"}));
    })()`);
    await until("theme " + id + " " + mode, () => evaluate(`(document.documentElement.dataset.themeId || null) === ${JSON.stringify(id)} && document.documentElement.classList.contains("dark") === ${mode === "dark"}`));
  }
  async function clearance(selector, label) {
    const box = await rect(selector);
    const viewportWidth = await evaluate("innerWidth");
    assert(box?.width > 0 && box.height > 0 && box.left >= -1 && box.right <= viewportWidth + 1 &&
      (box.top >= 33 || box.right <= viewportWidth - 144 + 1),
      label + " toolbar overlaps simulated title buttons: " + JSON.stringify(box));
  }
  // Chromium renders the web branch. Supply the two layout hooks Electron adds
  // to its document and headers, including headers mounted after a panel opens.
  await evaluate(`(() => {
    const root = document.documentElement;
    root.classList.add("wco");
    root.style.setProperty("--workspace-native-controls-inset", "144px");
    const markHeaders = () => document.querySelectorAll("[data-chat-header],[data-right-panel-tabbar]").forEach(h => h.classList.add("drag-region"));
    markHeaders();
    new MutationObserver(markHeaders).observe(root, {subtree:true,childList:true});
  })()`);
  const chat = "[data-chat-header] .t3e-chat-toolbar";
  const panel = "[data-right-panel-tabbar] .t3e-chat-toolbar";
  async function dismissProviderWarning() {
    const dismiss = '[aria-label="Dismiss Codex provider warning"]';
    if ((await rect(dismiss))?.width) await click(dismiss);
  }
  async function capture(name, { dismissBanner = true, clip } = {}) {
    if (!process.env.T3E_SCREENSHOTS) return;
    if (dismissBanner) await dismissProviderWarning();
    await page("Input.dispatchMouseEvent", { type: "mouseMoved", x: 10, y: 300 });
    fs.mkdirSync(process.env.T3E_SCREENSHOTS, { recursive: true });
    const { data } = await page("Page.captureScreenshot", { format: "png", clip });
    fs.writeFileSync(path.join(process.env.T3E_SCREENSHOTS, name + ".png"), Buffer.from(data, "base64"));
  }
  async function matrix(layout) {
    for (const id of ids) for (const mode of ["light", "dark"]) {
      await theme(id, mode);
      const label = [layout, id || "default", mode].join("-");
      if (layout === "single") {
        const icon = await rect(".t3e-nc-hero-icon");
        assert(icon?.width > 0 && icon.width <= 64 && icon.width === icon.height, label + " hero size");
        const search = await rect(".t3e-sb-search-box");
        const actions = await rect(".t3e-sb-actions");
        assert(search?.width && actions?.width && search.right <= actions.left + 1 && actions.top < search.bottom && search.top < actions.bottom, label + " sidebar row");
        const button = await rect(".t3e-new-chat-btn");
        assert(button?.height >= 20 && button.height <= 48, label + " sidebar button");
        const tray = await rect(".t3e-nc-tray");
        const host = await rect('[data-slot="composer-host"]');
        assert(
          tray && host && Math.abs(tray.bottom - host.top) <= 1.5,
          label + " new-chat tray must sit flush on composer top without bleeding behind glass: " + JSON.stringify({ trayBottom: tray?.bottom, hostTop: host?.top })
        );
      } else {
        const pill = await rect('.t3e-new-tab-pill[data-active-tab="true"]');
        const cards = await evaluate("Array.from(document.querySelectorAll('.t3e-launcher-card')).slice(0,2).map(b=>b.getBoundingClientRect().toJSON())");
        assert(pill?.height >= 20 && pill.height <= 40 && cards.length === 2 && Math.abs(cards[0].top - cards[1].top) < 2 && cards[0].right <= cards[1].left + 1, label + " launcher layout");
      }
      await clearance(layout === "single" ? chat : panel, label);
      const badIcons = await evaluate(`Array.from(document.querySelectorAll('svg[class*="t3e-"], [class^="t3e-"] svg'))
        .filter(svg => { const r = svg.getBoundingClientRect(); return r.width > 64 || r.height > 64; })
        .map(svg => svg.getAttribute("class"))`);
      assert.deepEqual(badIcons, [], label + " oversized icons");
      if (id === "ocean" && mode === "dark" || id === "chatgpt-app" && mode === "light") await capture(label);
    }
    console.log(layout + ": 14 theme/appearance combinations passed");
  }
  await matrix("single");
  // 0.1.17 regression (real desktop crash): the host usage-details component stopped receiving `providers`, so
  // the replaced T3DetailsUsageRings threw "Cannot read properties of undefined (reading 'find')" on first
  // render and blanked the thread view. The details panel is open on a new chat; with threadDetailsUsageEnabled
  // it must mount the usage card (session and 7d windows with percentages) instead of crashing.
  await until("thread details usage card", () => evaluate(`(() => {
    const details = document.querySelector('[data-workspace-area="details"]');
    // Adjacent label and percentage spans concatenate to "7d36%" in textContent.
    const windows = Array.from(details?.querySelectorAll(".t3e-detail-quota-item .t3e-detail-quota-pct") || [],
      el => [el.previousElementSibling?.textContent, el.textContent]);
    return !!details?.querySelector(".t3e-quota-ring svg")
      && windows.some(([label, left]) => label === "Session" && left === "62%")
      && windows.some(([label, left]) => label === "7d" && left === "36%");
  })()`));
  // The machine-load card reads host resource atoms whose shape changed in 0.1.17 (cpu/io pressure split).
  await until("thread details machine load card", () => exists("#thread-details-machine-load-heading"));
  assert(
    await evaluate("!document.body.innerText.includes('Something went wrong')"),
    "Thread details crashed the thread view (usage limits or machine load)"
  );
  // The tray reuses the host project dropdown: it must open from the pill, list the project and close again.
  await click(".t3e-nc-tray [data-draft-project-trigger]");
  await until("project dropdown", () => evaluate(`(() => {
    const popup = Array.from(document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"]'))
      .find(el => el.getBoundingClientRect().height > 0);
    return !!popup && popup.textContent.includes("project");
  })()`));
  await capture("new-chat-project-dropdown");
  for (const type of ["keyDown", "keyUp"]) await page("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await until("project dropdown closed", () => evaluate(`!Array.from(document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"]'))
    .some(el => el.getBoundingClientRect().height > 0)`));
  // Regression #9: clicking '+' attachment menu and permissions button on /draft must open cleanly with zero runtime errors
  await dismissProviderWarning();
  await theme("chatgpt-app", "light");
  await click(".t3e-plus-btn");
  await until("plus menu panel", () => evaluate("!!document.querySelector('.t3e-plus-panel')"));
  await until("plus menu settled", () => evaluate(`(() => {
    const p = document.querySelector('[data-slot="popover-popup"]:has(.t3e-plus-panel)');
    return !!p && parseFloat(getComputedStyle(p).opacity) >= 0.99;
  })()`));
  await capture("composer-plus-menu-chatgpt-app-light", { dismissBanner: false });
  await page("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await page("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await until("plus menu closed", () => evaluate("!document.querySelector('.t3e-plus-panel')"));
  await click(".t3e-perm-btn");
  await until("permissions popover", () => evaluate("!!document.querySelector('.t3e-perm-card')"));
  await page("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await page("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await until("permissions popover closed", () => evaluate("!document.querySelector('.t3e-perm-card')"));
  // Also verify '+' menu in Ocean dark translucent theme (no glass bleed / contrast issues)
  await dismissProviderWarning();
  await theme("ocean", "dark");
  await click(".t3e-plus-btn");
  await until("ocean dark plus menu panel", () => evaluate("!!document.querySelector('.t3e-plus-panel')"));
  await until("ocean dark plus menu settled", () => evaluate(`(() => {
    const p = document.querySelector('[data-slot="popover-popup"]:has(.t3e-plus-panel)');
    return !!p && parseFloat(getComputedStyle(p).opacity) >= 0.99;
  })()`));
  await capture("composer-plus-menu-ocean-dark", { dismissBanner: false });
  await page("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await page("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await until("ocean dark plus menu closed", () => evaluate("!document.querySelector('.t3e-plus-panel')"));
  console.log("Composer '+' menu and permissions popover passed");
  await theme("ocean", "dark");
  await click('[aria-label="Toggle right panel"]');
  await until("right panel", () => evaluate("!!document.querySelector('[data-right-panel-tabbar]')"));
  if (!await rect(".t3e-launcher-grid")) await click(".t3e-new-tab-add");
  await until("launcher", () => evaluate("!!document.querySelector('.t3e-launcher-card')"));
  await matrix("split");
  // Regression: FilePreviewPanel breadcrumb pill must be left-aligned (not centered with empty left gap)
  await theme("chatgpt-app", "light");
  const filesCardInfo = await evaluate(`(() => {
    const cards = Array.from(document.querySelectorAll(".t3e-launcher-card")).map((el) => ({
      kbd: el.querySelector(".t3e-launcher-card-kbd")?.textContent?.trim() || "",
      label: el.querySelector(".t3e-launcher-card-label")?.textContent?.trim() || "",
      disabled: !!el.disabled,
    }));
    const card = Array.from(document.querySelectorAll(".t3e-launcher-card"))
      .find((el) => el.querySelector(".t3e-launcher-card-kbd")?.textContent?.trim() === "F");
    if (card && !card.disabled) card.click();
    return { found: !!card, disabled: !!card?.disabled, cards };
  })()`);
  assert(filesCardInfo.found && !filesCardInfo.disabled, "Missing/disabled Files launcher card: " + JSON.stringify(filesCardInfo));
  await until("file browser panel", () => evaluate("!!document.querySelector('[data-file-browser-panel]') || !!document.querySelector('[data-file-breadcrumbs]')"));
  // Drafts lack a threadRef. Exercise their full-file tree here and the changed-file tree after the fixture turn.
  const findFileBox = name => evaluate(`(() => {
    const walk = (root) => {
      const hit = root.querySelector(${JSON.stringify('[role="treeitem"][data-item-path$=')} + JSON.stringify(${JSON.stringify(name)}) + ']');
      if (hit) return hit;
      for (const el of root.querySelectorAll("*")) {
        if (el.shadowRoot) {
          const inner = walk(el.shadowRoot);
          if (inner) return inner;
        }
      }
      return null;
    };
    const host = document.querySelector("[data-file-browser-panel]") || document;
    const item = walk(host);
    if (!item) return null;
    const r = item.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
  })()`);
  if (!await evaluate("!!document.querySelector('[data-file-breadcrumbs]')")) {
    let pt = null;
    await until("file tree item", async () => { pt = await findFileBox("sample-e2e.txt"); return !!pt; });
    for (const type of ["mousePressed", "mouseReleased"]) {
      await page("Input.dispatchMouseEvent", { type, ...pt, button: "left", clickCount: 1 });
    }
  }
  await until("file preview breadcrumbs", () => evaluate("!!document.querySelector('[data-file-breadcrumbs]')"));
  const crumbAlign = await evaluate(`(() => {
    const sub = document.querySelector("[data-surface-subheader]:has([data-file-breadcrumbs])")?.getBoundingClientRect();
    const crumb = document.querySelector("[data-file-breadcrumbs]")?.getBoundingClientRect();
    if (!sub || !crumb) return null;
    return { subLeft: sub.left, crumbLeft: crumb.left, gapLeft: crumb.left - sub.left, crumbRight: crumb.right, subRight: sub.right };
  })()`);
  assert(crumbAlign && crumbAlign.gapLeft >= 0 && crumbAlign.gapLeft <= 24, "File breadcrumbs must stay left-aligned: " + JSON.stringify(crumbAlign));
  await capture("file-breadcrumbs-chatgpt-app-light");
  console.log("File preview breadcrumb left-alignment passed (left gap: " + Math.round(crumbAlign.gapLeft) + "px)");
  const fileTab = '[data-right-panel-tabbar] [data-active-tab="true"]';
  const floatAction = fileTab + ' .t3e-tab-float-btn';
  const floating = '.t3e-floating-window[data-t3e-floating-id]';
  await click(floatAction);
  await until("file tab floating with its preview", () => exists(floating + ' [data-file-breadcrumbs]'));
  const windowId = await evaluate(`document.querySelector(${JSON.stringify(floating)}).dataset.t3eFloatingId`);
  await until("settled file float", () => evaluate(`document.querySelector(${JSON.stringify(floating)}).getAnimations().length === 0`));
  const original = await rect(floating);
  await drag(floating + ' .t3e-floating-title', -120, 32);
  await until("dragged file float", async () => Math.abs((await rect(floating)).x - original.x) > 40);
  const moved = await rect(floating);
  assert(Math.abs(moved.y - original.y) >= 15, "Floating window should move on both axes");
  await drag(floating + ' [data-edge="se"]', 42, 24);
  await until("resized file float", async () => (await rect(floating)).width >= moved.width + 30);
  assert((await rect(floating)).height >= moved.height + 12, "Floating window should resize on both axes");
  const deck = await rect('.t3e-floating-deck');
  const frame = await rect(floating);
  await drag(floating + ' .t3e-floating-title', deck.left - frame.left + 18, 0);
  await until("edge snap", async () => Math.abs((await rect(floating)).left - deck.left - 8) <= 1);
  await capture("workspace-file-float-snapped");
  await click(floating + ' .t3e-floating-header-actions [aria-label="Dock in panel"]');
  await until("same file tab docked with its preview", async () =>
    !await exists(floating) && await exists('[data-file-breadcrumbs]'));
  assert(windowId, "Floating tab should have a stable surface ID");
  console.log("File tab float, pointer drag, corner resize, edge snap and dock passed");
  await theme("ocean", "dark");
  await click("[data-t3e-panel-actions] [data-t3e-swap-btn]");
  await until("swapped", () => evaluate("!!document.querySelector('[data-t3e-workspace][data-t3e-swap=true]')"));
  await clearance(chat, "swapped");
  await click('[data-t3e-panel-actions] [aria-label="Maximize panel"]');
  await until("maximized panel with floating chat", () => evaluate("!!document.querySelector('[data-preview-panel-maximized=true]') && !!document.querySelector('[data-t3e-chat-floating=true]')"));
  await clearance(panel, "maximized panel");
  await click('.t3e-chat-float-btn');
  await until("minimized chat", () => evaluate("!!document.querySelector('[data-t3e-chat-minimized=true] .t3e-chat-pill')"));
  await clearance(panel, "minimized chat");
  await click('.t3e-chat-pill');
  await until("restored floating chat", () => evaluate("!!document.querySelector('[data-t3e-chat-floating=true]:not([data-t3e-chat-minimized])')"));
  await capture("floating-ocean-dark");
  await click('[data-t3e-panel-actions] [aria-label="Toggle right panel"]');
  await until("closed panel", () => evaluate("!document.querySelector('[data-right-panel-tabbar]')"));
  await page("Emulation.setDeviceMetricsOverride", { width: 720, height: 800, deviceScaleFactor: 1, mobile: false });
  await until("720px viewport", () => evaluate("innerWidth === 720"));
  for (const id of ["ocean", "chatgpt-app"]) {
    await theme(id, "light");
    await clearance(chat, "narrow " + id);
  }
  await capture("narrow-chatgpt-app-light");
  console.log("Swapped, maximized, floating, minimized, restored and narrow layouts passed");

  await page("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await until("wide viewport restored", () => evaluate("innerWidth === 1440"));
  await click('.t3e-model-trigger');
  await until("model controls popup", () => exists('[data-slot="popover-popup"]'));
  if (!await evaluate(`document.querySelector('.t3e-model-trigger')?.textContent.includes('GPT-5.5-Codex')`)) {
    const switchModel = '[aria-label="Switch provider & model"]';
    if (await exists(switchModel)) await click(switchModel);
    await until("fixture model in picker", () => evaluate(`
      document.querySelectorAll('.t3e-model-row').length === 1 &&
      document.querySelector('.t3e-model-row').textContent.includes('GPT-5.5-Codex')
    `));
    await click('.t3e-model-row');
  }
  await until("three speed tiers", () => evaluate("document.querySelectorAll('.t3e-speed-opt').length === 3"));
  const slider = ".t3e-slider-track";
  await drag(".t3e-slider-thumb", (await rect(slider)).width, 0);
  await until("effort scrub to max", () => exists(slider + '[data-max="true"]'));
  const infinity = '.t3e-cosmic-btn[aria-label="Persistent"]';
  const effortIs = label => evaluate(`document.querySelector('.t3e-effort-heading')?.textContent === ${JSON.stringify(label)}`);
  assert(await effortIs("Ultra") && await exists(infinity), "Persistent must be a separate ∞ button after Ultra");
  await capture("composer-ultra", { dismissBanner: false });
  await drag(".t3e-slider-thumb", 90, 0, 1150);
  await until("native persistent effort", async () => await effortIs("Persistent") &&
    await exists(infinity + '[aria-checked="true"]') && await exists('.t3e-model-trigger [data-cosmic="true"]'));
  await capture("composer-persistent", { dismissBanner: false });
  await drag(infinity, -35, 0);
  await until("drag out of Persistent", () => effortIs("Ultra"));
  await evaluate("document.querySelector('.t3e-slider-track').focus()");
  await key("Home", "Home", 36);
  await until("effort keyboard home", () => exists(slider + '[aria-valuenow="0"]'));
  await key("ArrowRight", "ArrowRight", 39);
  await until("effort restored to medium", () => exists(slider + '[aria-valuenow="1"]'));
  await click(infinity);
  await until("click into Persistent", () => effortIs("Persistent"));
  await click(infinity);
  await until("restore previous effort", () => effortIs("Medium"));
  console.log("Native Codex Ultra ↔ Persistent drag and click-to-restore passed");
  const speeds = await evaluate(`Array.from(document.querySelectorAll('.t3e-speed-opt')).map(el => ({
    height: el.getBoundingClientRect().height,
    textFits: el.lastElementChild.scrollWidth <= el.lastElementChild.clientWidth + 1,
  }))`);
  assert(speeds.every(({ height, textFits }) => Math.abs(height - 28) <= 1 && textFits), "Speed options should fit in the compact radio group: " + JSON.stringify(speeds));
  await click('.t3e-speed-opt[data-speed-tier="fast"]');
  await until("Fast tier selected in popup and composer", async () =>
    await exists('.t3e-speed-opt[data-speed-tier="fast"][aria-checked="true"]') &&
    await exists('.t3e-model-trigger [data-speed-tier="fast"]'));
  await capture("composer-speed-tiers", { dismissBanner: false });
  await click('.t3e-speed-opt[data-speed-tier="standard"]');
  await until("standard speed restored", () => exists('.t3e-speed-opt[data-speed-tier="standard"][aria-checked="true"]'));
  console.log("Three compact speed tiers and active Fast indicator passed");
  // Multi-account marker is the host's own ProviderIcon badge (initials, inline), not an enhancer element.
  const hostBadge = 'span.pointer-events-none.font-bold.tracking-wide';
  const accountTags = await evaluate(`({
    trigger: document.querySelector('.t3e-model-trigger ${hostBadge}')?.textContent ?? null,
    visible: (() => { const el = document.querySelector('.t3e-model-trigger ${hostBadge}'); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })(),
    custom: document.querySelectorAll('.t3e-acct-tag').length,
  })`);
  assert(/^[A-Z0-9]{2}$/.test(accountTags.trigger || "") && accountTags.visible, "Two accounts of one provider must show the host initials badge on the model trigger: " + JSON.stringify(accountTags));
  assert.equal(accountTags.custom, 0, "the enhancer must not render its own account tag");
  // The "Switch provider & model" label is only a tooltip; the effort header itself is the switch button.
  await click('.t3e-effort-switch-btn');
  await until("harness chips carry the host initials badge", () => evaluate(`(() => {
    const chips = Array.from(document.querySelectorAll('.t3e-harness-chip'));
    const tag = (chip) => chip.querySelector('${hostBadge}')?.textContent;
    return chips.length >= 2 && chips.every((chip) => /^[A-Z0-9]{2}$/.test(tag(chip) || '')) &&
      chips.some((chip) => chip.textContent.includes('baro') && tag(chip) === 'BA') &&
      chips.some((chip) => chip.textContent.includes('Codex') && tag(chip) === 'CO');
  })()`));
  await capture("harness-account-tags", { dismissBanner: false });
  // Both fixture accounts offer the same model. Check the account, not just the model label.
  const otherBadge = accountTags.trigger === "CO" ? "BA" : "CO";
  for (const badge of [otherBadge, accountTags.trigger]) {
    await click('.t3e-harness-chip[aria-pressed="false"]');
    await until("model list for account " + badge, () => evaluate(`
      document.querySelector('.t3e-harness-chip[aria-pressed="true"] ${hostBadge}')?.textContent === ${JSON.stringify(badge)} &&
      document.querySelector('.t3e-model-row[aria-pressed="false"]:not(:disabled)')?.textContent.includes('GPT-5.5-Codex')
    `));
    await click('.t3e-model-row[aria-pressed="false"]:not(:disabled)');
    await until("selected account " + badge + " in composer", () => evaluate(`
      document.querySelector('.t3e-model-trigger ${hostBadge}')?.textContent === ${JSON.stringify(badge)} &&
      !!document.querySelector('.t3e-effort-switch-btn')
    `));
    if (badge === otherBadge) await click('.t3e-effort-switch-btn');
  }
  console.log("Multi-account host icon badges and model selection round trip passed");
  await key("Escape", "Escape", 27);
  await click('.t3e-plus-btn');
  await until("attachment search input", () => exists('.t3e-plus-panel input'));
  await click('.t3e-plus-panel input');
  await page("Input.insertText", { text: "sample-e2e" });
  const workspaceOption = 'Array.from(document.querySelectorAll(".t3e-plus-panel [role=option]")).find(el => el.textContent.includes("sample-e2e.txt") && el.textContent.includes("@"))';
  await until("workspace attachment search result", () => evaluate(`Boolean(${workspaceOption})`));
  if (!await evaluate(`(${workspaceOption}).id === document.querySelector('.t3e-plus-panel input').getAttribute('aria-activedescendant')`)) {
    await key("ArrowDown", "ArrowDown", 40);
    await until("workspace result selected by keyboard", () => evaluate(`(${workspaceOption}).id === document.querySelector('.t3e-plus-panel input').getAttribute('aria-activedescendant')`));
  }
  await key("Enter", "Enter", 13, 8);
  await until("attachment inserted", () => evaluate(`document.querySelector('[data-slot="composer-host"]')?.textContent.includes('sample-e2e.txt')`));
  await until("attachment search refocused after Shift+Enter", () => evaluate(`
    document.activeElement === document.querySelector('.t3e-plus-panel input')
  `));
  await key("Escape", "Escape", 27);
  await until("first Escape clears attachment search", () => evaluate(`document.querySelector('.t3e-plus-panel input')?.value === ''`));
  await key("Escape", "Escape", 27);
  await until("attachment menu closed", async () => !await exists('.t3e-plus-panel'));
  await capture("workspace-attachment-added");
  await click('[contenteditable="true"]');
  await page("Input.insertText", { text: "Run the fixture file-edit turn." });
  await key("Enter", "Enter", 13);
  const workingSelector = '[data-timeline-row-kind="working"] .tabular-nums > span';
  let workingLabel;
  await until("working duration visible", async () => {
    workingLabel = await rect(workingSelector);
    return workingLabel?.width > 0;
  });
  if (process.env.T3E_SCREENSHOTS) {
    await capture("timeline-working-duration", { dismissBanner: false, clip: {
      x: Math.max(0, Math.floor(workingLabel.left) - 8),
      y: Math.max(0, Math.floor(workingLabel.top) - 6),
      width: 600, height: 36, scale: 1,
    } });
  }
  await until("completed fixture turn", () => evaluate("document.body.textContent.includes('Fixture edit completed.')"));
  const turnToggle = '[data-timeline-row-kind="turn-fold"] button[aria-expanded]';
  await until("finished turn toggle", () => exists(turnToggle));
  const turnCard = '.t3e-turn-changes';
  await until("finished turn changes card", () => exists(turnCard + ' button[aria-expanded="false"]'));
  assert.equal(await evaluate(`document.querySelectorAll('${turnCard}').length`), 1);
  assert.equal(await evaluate(`document.querySelector('${turnCard} .t3e-turn-changes-name').textContent`), "1 changed file");
  assert.equal(await evaluate(`document.querySelector('${turnCard} .t3e-turn-changes-stats').textContent`), "+1−1");
  await click(turnCard + ' button[aria-expanded="false"]', { scroll: true });
  const changedFile = turnCard + ' button[title="sample-e2e.txt"]';
  await until("expanded turn changes file", () => exists(changedFile));
  assert.equal(await evaluate(`document.querySelectorAll('${turnCard} button[title]').length`), 1);
  assert.equal(await evaluate(`document.querySelector('${changedFile} .t3e-turn-changes-stats').textContent`), "+1−1");
  await capture("conversation-turn-changes");
  await click(changedFile, { scroll: true });
  await until("turn file opened in Diff", () => evaluate(`(() => {
    const panel = document.querySelector('[data-right-panel-tabbar]')?.closest('[data-preview-panel-mode]');
    return panel?.textContent.includes('Latest turn') && panel.textContent.includes('sample-e2e.txt');
  })()`));
  await click('[aria-label="Toggle right panel"]');
  await until("turn diff closed", async () => !await exists('[data-right-panel-tabbar]'));
  console.log("Turn changes card shows net line totals, expands, and opens the file in Latest turn Diff");
  if (await exists(turnToggle + '[aria-expanded="false"]')) await click(turnToggle, { scroll: true });
  const workIcon = ':is([data-timeline-row-kind="work-toggle"], [data-timeline-row-kind="work"]) svg:not(.lucide-chevron-right)';
  await until("first work row icon visible", () => exists(workIcon));
  const workedLabel = await rect(turnToggle + ' > span');
  const icon = await rect(workIcon);
  assert(workedLabel?.width && icon?.width, "Missing completed duration label or work icon");
  const workingOffset = workingLabel.left - icon.left;
  const workedOffset = workedLabel.left - icon.left;
  assert(Math.abs(workingOffset) <= 0.5 && Math.abs(workedOffset) <= 0.5,
    `Duration label offsets from the first work icon: working ${workingOffset}px, completed ${workedOffset}px`);
  console.log(`Duration labels align with the first work icon (working: ${workingOffset}px, completed: ${workedOffset}px)`);
  if (process.env.T3E_SCREENSHOTS) {
    await capture("timeline-worked-duration", { dismissBanner: false, clip: {
      x: Math.max(0, Math.floor(icon.left) - 8),
      y: Math.max(0, Math.floor(workedLabel.top) - 6),
      width: 600, height: 64, scale: 1,
    } });
  }
  const editGroup = '[data-t3e-same-file-group="edit"]';
  const toggle = '[data-timeline-row-kind="work-toggle"] button[aria-expanded="false"]';
  await until("work group visible", async () => await exists(toggle) || await exists(editGroup));
  for (let index = 0; index < 4 && await exists(toggle); index++) {
    const rowId = await evaluate(`document.querySelector(${JSON.stringify(toggle)}).closest('[data-timeline-row-id]').dataset.timelineRowId`);
    const button = '[data-timeline-row-id=' + JSON.stringify(rowId) + '] button[aria-expanded="false"]';
    await click(button, { scroll: true });
    await until("work group expanded", async () => !await exists(button));
  }
  await until("same-file edit group", () => exists(editGroup));
  assert.equal(await evaluate(`document.querySelectorAll(${JSON.stringify(editGroup)}).length`), 1);
  await click(editGroup + ' [role="button"][aria-expanded="false"]', { scroll: true });
  await until("expanded edit group children", () => exists(editGroup + ' .t3e-same-file-children'));
  assert.equal(await evaluate(`document.querySelectorAll(${JSON.stringify(editGroup + ' .t3e-same-file-children > *')}).length`), 2);
  for (const [railSelector, iconSelector] of [
    [".t3e-tool-group-flat", workIcon],
    [editGroup + " .t3e-same-file-children", editGroup + " svg"],
  ]) {
    const rail = await rect(railSelector);
    const parent = await rect(iconSelector);
    const offset = rail.left + 0.5 - (parent.left + parent.width / 2);
    console.log(railSelector, "rail center offset", offset, "px");
    assert(Math.abs(offset) <= 0.5, "Tool rail must align with its parent icon");
  }
  await capture("conversation-repeated-file-edits");

  // Inline diff card, then "Open in side Diff panel": this path mounts DiffPanel with a tool-call fallback.
  await click(editGroup + ' .t3e-same-file-children .t3e-fc-row');
  await until("inline diff card", () => exists('.t3e-diff-card .t3e-diff-sign'));
  await capture("conversation-inline-diff");
  await click('[aria-label="Open in side Diff panel"]');
  await until("side diff panel", () => evaluate(`(() => {
    const panel = document.querySelector('[data-right-panel-tabbar]')?.closest('[data-preview-panel-mode]');
    return Boolean(panel) && /\\+\\d/.test(panel.textContent) && !document.body.innerText.includes('Something went wrong');
  })()`));
  await capture("conversation-side-diff");
  await click('[aria-label="Toggle right panel"]');
  await until("right panel closed", async () => !await exists('[data-right-panel-tabbar]'));

  // Expanded bodies (0.1.17). A task list and an MCP call (arguments plus JSON result) have no card of their own, so the
  // theme frames them; the host's own command-output card keeps its single frame. Cards start on the row icon column
  // and thinking text on the label column, so every expanded row reads as one aligned stack.
  await click('[contenteditable="true"]');
  await page("Input.insertText", { text: "Run the fixture tool-bodies turn." });
  await key("Enter", "Enter", 13);
  await until("completed tool-bodies turn", () => evaluate("document.body.textContent.includes('Tool bodies completed.')"));
  await theme("chatgpt-app", "light");
  // One probe both expands the rows (each pass clicks whatever is still closed) and reports their frames and text edges.
  const bodiesProbe = `async expand => {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const r1 = n => Math.round(n * 10) / 10;
    const textLeft = el => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node; (node = walker.nextNode());) {
        if (!node.nodeValue.trim()) continue;
        const range = document.createRange();
        range.setStart(node, 0);
        range.setEnd(node, 1);
        const box = range.getBoundingClientRect();
        if (box.width > 0) return r1(box.left);
      }
      return null;
    };
    const types = ["todo_list", "dynamic_tool", "reasoning", "command_execution"];
    const pick = type => Array.from(document.querySelectorAll('[data-v2-item-type="' + type + '"]'))
      .find(row => type !== "command_execution" || row.textContent.includes("git status"));
    const closed = 'button[aria-expanded="false"], [role="button"][aria-expanded="false"]';
    if (expand) {
      const folds = Array.from(document.querySelectorAll('[data-timeline-row-kind="turn-fold"] button[aria-expanded]'));
      const last = folds[folds.length - 1];
      if (last?.getAttribute("aria-expanded") === "false") { last.click(); await sleep(500); }
      const toggles = [
        ...document.querySelectorAll('[data-timeline-row-kind="work-toggle"] button[aria-expanded="false"]'),
        ...types.flatMap(type => Array.from(pick(type)?.querySelectorAll(closed) ?? [])),
      ];
      for (const toggle of toggles) { toggle.click(); await sleep(250); }
    }
    const rows = {};
    for (const type of types) {
      pick(type)?.scrollIntoView({ block: "center", behavior: "instant" });
      await sleep(120);
      const row = pick(type);
      if (!row) continue;
      const panel = row.querySelector("div.pb-2.ms-1");
      const body = row.querySelector("div.ms-7");
      const card = panel?.querySelector(".rounded-lg.border");
      const label = row.querySelector("p, .truncate");
      const icon = row.querySelector("svg");
      const style = panel && getComputedStyle(panel);
      rows[type] = {
        icon: icon ? r1(icon.getBoundingClientRect().left) : null,
        label: label ? textLeft(label) : null,
        body: body ? textLeft(body) : null,
        panel: panel ? { left: r1(panel.getBoundingClientRect().left), border: style.borderTopWidth, radius: style.borderTopLeftRadius,
          background: style.backgroundColor, font: style.fontFamily } : null,
        card: card ? { left: r1(card.getBoundingClientRect().left), border: getComputedStyle(card).borderTopWidth } : null,
      };
    }
    const ready = types.every(type => rows[type] && (type === "reasoning" ? rows[type].body !== null : rows[type].panel));
    return { ready, rows };
  }`;
  await until("tool-bodies rows expanded", async () => (await evaluate("(" + bodiesProbe + ")(true)")).ready);
  const bodyRows = (await evaluate("(" + bodiesProbe + ")(false)")).rows;
  for (const type of ["todo_list", "dynamic_tool"]) {
    const { icon, panel } = bodyRows[type];
    assert.equal(panel.border, "1px", type + " body has no host card, so the theme must frame it: " + JSON.stringify(bodyRows[type]));
    assert.equal(panel.radius, "12px", type + " card radius");
    assert.notEqual(panel.background, "rgba(0, 0, 0, 0)", type + " card background");
    assert(/Consolas|Menlo|monospace/.test(panel.font), type + " body must keep the code typeface: " + panel.font);
    assert(Math.abs(panel.left - icon) <= 1.5, type + " card edge " + panel.left + " must sit on the row icon column " + icon);
  }
  const command = bodyRows.command_execution;
  assert.equal(command.panel.border, "0px", "the host's own command card must keep a single frame: " + JSON.stringify(command));
  assert.equal(command.card?.border, "1px", "the host's own command card keeps its frame: " + JSON.stringify(command));
  assert(Math.abs(command.card.left - command.icon) <= 1.5, "command card edge " + command.card.left + " must sit on the row icon column " + command.icon);
  const thought = bodyRows.reasoning;
  assert(thought.label !== null && Math.abs(thought.body - thought.label) <= 1.5, "thinking text " + thought.body + " must sit on the label column " + thought.label);
  await capture("conversation-tool-bodies");
  console.log("Task list and MCP bodies are carded, the host command card keeps one frame, and card and text edges align");

  await click('[aria-label="Toggle right panel"]');
  await until("conversation right panel", () => exists('[data-right-panel-tabbar]'));
  if (!await exists('.t3e-launcher-grid')) await click('.t3e-new-tab-add');
  await until("conversation launcher", () => exists('.t3e-launcher-card'));
  await evaluate("document.activeElement?.blur()");
  await key("f", "KeyF", 70);
  await until("working-tree and branch-only rows", () => evaluate(`(() => {
    const files = Array.from(document.querySelectorAll('.t3e-fe-file-name'), el => el.textContent);
    return ['sample-e2e.txt', 'new-feature.ts', 'branch-only.md'].every(name => files.includes(name));
  })()`));
  assert.equal(await evaluate(`document.querySelectorAll('.t3e-fe-sec-hdr[aria-expanded="true"]').length`), 2);
  assert.equal(await evaluate(`document.querySelector('.t3e-fe-count').textContent`), "3");
  assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('.t3e-fe-file-name'), el => [
    el.textContent, el.classList.contains('is-add'),
  ]).sort(([left], [right]) => left.localeCompare(right))`), [
    ["branch-only.md", false],
    ["new-feature.ts", true],
    ["sample-e2e.txt", false],
  ]);
  await capture("workspace-branch-and-working-tree");
  async function clickChangedFile(name, target, doubleClick = false) {
    const point = await evaluate(`(() => {
      const row = Array.from(document.querySelectorAll('.t3e-fe-file-row')).find(el =>
        el.getClientRects().length && el.querySelector('.t3e-fe-file-name').textContent === ${JSON.stringify(name)});
      const control = row.querySelector(${JSON.stringify(target)});
      control.scrollIntoView({ block: 'nearest' });
      const r = control.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      return { x, y, hit: control.contains(hit), coveredBy: hit?.tagName };
    })()`);
    assert(point.hit, "Changed-file control not clickable: " + JSON.stringify({ name, target, ...point }));
    await clickAt(point);
    if (doubleClick) await clickAt(point, 2);
  }
  const readFileTabs = () => evaluate(`(() => {
    const entry = Object.entries(localStorage).find(([key]) => key.startsWith('t3code:right-panel-state:'));
    const state = JSON.parse(entry[1]).state.byThreadKey;
    const threadId = location.pathname.split('/').at(-1);
    return Object.entries(state).find(([key]) => key.endsWith(':' + threadId))[1].surfaces.filter(surface => surface.kind === 'file');
  })()`);
  const readFileDiff = `(() => {
    const panel = document.querySelector('[data-t3e-file-diff="branch-only.md"]');
    const viewport = panel?.querySelector('[data-t3e-file-diff-scroll]');
    const shadow = Array.from(viewport?.querySelectorAll('*') ?? [], el => el.shadowRoot).find(Boolean);
    const removed = shadow?.querySelector('[data-line][data-line-type="change-deletion"]');
    const added = shadow?.querySelector('[data-line][data-line-type="change-addition"]');
    if (!added || !removed) return null;
    const first = shadow.querySelector('[data-line][data-line-type^="change-"]');
    return {
      branch: panel.textContent.includes('main'),
      added: added.textContent,
      removed: removed.textContent,
      offset: first.getBoundingClientRect().top - viewport.getBoundingClientRect().top,
      lineHeight: first.getBoundingClientRect().height,
      viewportHeight: viewport.clientHeight,
      scrollTop: viewport.scrollTop,
      maxScrollTop: viewport.scrollHeight - viewport.clientHeight,
      trees: Array.from(document.querySelectorAll('[data-file-browser-panel] .t3e-fe-sec-hdr[aria-expanded="true"]'))
        .filter(el => el.getClientRects().length).length,
    };
  })()`;
  await clickChangedFile("new-feature.ts", ".t3e-fe-file-main");
  await until("source-only diff mode", () => exists('[data-t3e-file-diff="new-feature.ts"]'));
  const firstTabs = await readFileTabs();
  assert.equal(firstTabs.find(tab => tab.relativePath === "new-feature.ts").tabMode, "preview");
  assert(!await exists('[data-t3e-file-view="preview"]'), "A plain code file must not offer rendered preview");
  await clickChangedFile("branch-only.md", ".t3e-fe-file-main");
  await until("branch diff in Files with both trees", async () => {
    const diff = await evaluate(readFileDiff);
    return diff?.branch && diff.trees === 2 && diff.added.includes("Committed on the feature branch")
      && diff.removed.includes("Previous branch text") && diff.offset > 10 && diff.scrollTop === 0;
  });
  const branchTabs = await readFileTabs();
  assert.equal(branchTabs.length, firstTabs.length, "Single clicks must reuse the temporary file tab");
  assert(!branchTabs.some(tab => tab.relativePath === "new-feature.ts"));
  assert.equal(branchTabs.find(tab => tab.relativePath === "branch-only.md").tabMode, "preview");
  const initialDiff = await evaluate(readFileDiff);
  const preScrollTop = Math.min(initialDiff.maxScrollTop, Math.ceil(initialDiff.offset + initialDiff.lineHeight + 24));
  assert(preScrollTop > initialDiff.offset + initialDiff.lineHeight, "Fixture must allow scrolling past the first changed line");
  await evaluate(`document.querySelector('[data-t3e-file-diff-scroll]').scrollTo({ top: ${preScrollTop}, behavior: 'instant' })`);
  await until("first changed line is above the visible diff before the badge click", async () => {
    const diff = await evaluate(readFileDiff);
    return diff?.offset + diff?.lineHeight < -10 && Math.abs(diff.scrollTop - preScrollTop) <= 2;
  });
  const beforeReveal = await evaluate(readFileDiff);
  const expectedTop = Math.max(0, Math.min(beforeReveal.maxScrollTop, beforeReveal.scrollTop + beforeReveal.offset));
  await clickChangedFile("branch-only.md", ".t3e-fe-badge");
  let revealed;
  await until("badge scrolls the same Files pane to the first changed line", async () => {
    revealed = await evaluate(readFileDiff);
    return revealed?.trees === 2 && Math.abs(revealed.scrollTop - expectedTop) <= 2 &&
      revealed.offset >= -2 && revealed.offset + revealed.lineHeight <= revealed.viewportHeight + 2;
  }).catch(error => {
    throw new Error(error.message + ": " + JSON.stringify({ beforeReveal, expectedTop, revealed }));
  });
  console.log("Files badge revealed the first changed line with both trees preserved");
  await capture("workspace-file-branch-diff");
  const tabsBeforeModes = await readFileTabs();
  for (const mode of ["preview", "source", "diff", "preview", "diff"]) {
    await click('[data-t3e-file-view=' + JSON.stringify(mode) + ']');
    await until("file view mode " + mode, () => evaluate(`(() => {
      if (document.querySelector('[data-t3e-file-view-mode]')?.dataset.t3eFileViewMode !== ${JSON.stringify(mode)}) return false;
      if (document.querySelectorAll('[data-file-browser-panel] .t3e-fe-sec-hdr[aria-expanded="true"]').length !== 2) return false;
      if (${JSON.stringify(mode)} === 'diff') return !!document.querySelector('[data-t3e-file-diff]');
      if (document.querySelector('[data-t3e-file-diff]')) return false;
      if (${JSON.stringify(mode)} === 'preview') return Array.from(document.querySelectorAll('h1')).some(el => el.textContent === 'Branch coverage');
      const editor = document.querySelector('[data-file-content-focus]')?.parentElement;
      const deepText = node => !node || node.nodeName === 'STYLE' ? '' :
        (node.shadowRoot ? deepText(node.shadowRoot) : '') +
        (node.nodeType === 3 ? node.textContent : Array.from(node.childNodes, deepText).join(''));
      return deepText(editor).includes('# Branch coverage') && !editor?.querySelector('h1');
    })()`));
    assert.deepEqual(await readFileTabs(), tabsBeforeModes, "View switching must not pin, reopen, or replace the file tab");
    await capture("workspace-file-" + mode);
  }
  await clickChangedFile("branch-only.md", ".t3e-fe-file-main", true);
  await until("double click pins the current file", async () =>
    (await readFileTabs()).find(tab => tab.relativePath === "branch-only.md")?.tabMode !== "preview");
  assert(await exists('[data-t3e-file-diff="branch-only.md"]'), "Pinning must preserve comparison mode");
  await clickChangedFile("new-feature.ts", ".t3e-fe-file-main");
  const pinnedTabs = await readFileTabs();
  assert.equal(pinnedTabs.length, tabsBeforeModes.length + 1, "A new preview must preserve the pinned file");
  assert.equal(pinnedTabs.find(tab => tab.relativePath === "new-feature.ts").tabMode, "preview");
  assert.notEqual(pinnedTabs.find(tab => tab.relativePath === "branch-only.md").tabMode, "preview");
  console.log("Changed files reuse preview tabs, pin on double-click and switch changes/rendered/source without reopening");
  // A previous source selection must not make the next unchanged Markdown open
  // as source. Within one open request, however, a manual source choice sticks.
  await clickChangedFile("branch-only.md", ".t3e-fe-file-main");
  await until("changed Markdown controls before ordinary preview", () => exists('[data-t3e-file-view="source"]'));
  await click('[data-t3e-file-view="source"]');
  async function openOrdinaryFile(name) {
    let point;
    await until("ordinary file " + name, async () => { point = await findFileBox(name); return !!point; });
    await clickAt(point);
  }
  const renderedUnchanged = () => evaluate(`Array.from(document.querySelectorAll('h1')).some(el=>el.textContent==='Unchanged preview')`);
  await openOrdinaryFile("unchanged.md");
  await until("unchanged Markdown defaults to rendered preview", renderedUnchanged);
  assert(!await exists('[data-t3e-file-diff]'));
  assert(!await exists('[data-t3e-file-view="diff"]'), "Unchanged files must not show an empty Changes mode");
  const sourceToggle = 'button[aria-label="Show markdown source"], button[title="Show markdown source"]';
  await until("native Markdown source toggle", () => exists(sourceToggle));
  await click(sourceToggle);
  await until("manual source mode is retained", async () => !await renderedUnchanged() &&
    await exists('button[aria-label="Show rendered markdown"], button[title="Show rendered markdown"]'));
  await openOrdinaryFile("unchanged.ts");
  await until("unchanged code preview", () => evaluate(`document.querySelector('[data-file-breadcrumbs]')?.textContent.includes('unchanged.ts')`));
  assert(!await exists('[data-t3e-file-diff]'));
  await openOrdinaryFile("unchanged.md");
  await until("new unchanged file request defaults to rendered preview again", renderedUnchanged);
  assert.equal((await readFileTabs()).filter(tab=>tab.tabMode==='preview').length, 1);
  await capture("workspace-unchanged-default-preview");
  console.log("Unchanged Markdown defaults to rendered preview, manual source stays selected, and ordinary files reuse the preview tab");
  await click('.t3e-fe-all-changes-btn');
  const diffScope = '[aria-label^="Diff scope: "]';
  await until("All changes opens the separate Changes panel", async () => await exists(diffScope) &&
    !await evaluate(`Array.from(document.querySelectorAll('[data-file-browser-panel]')).some(el => el.getClientRects().length)`));
  if (!await exists('[aria-label="Diff scope: Changes"]')) {
    await click(diffScope);
    const branchScopePoint = `(() => {
      const option = Array.from(document.querySelectorAll('[role="menuitemradio"]'))
        .find(el => el.textContent.trim() === 'Changes' && el.getClientRects().length);
      if (!option) return null;
      const r = option.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`;
    await until("branch scope menu", () => evaluate(branchScopePoint));
    await clickAt(await evaluate(branchScopePoint));
  }
  await until("branch comparison and line totals in Changes", () => evaluate(`(() => {
    const panel = document.querySelector('[data-right-panel-tabbar]')?.closest('[data-preview-panel-mode]');
    const deepText = node => node ? (node.shadowRoot ? deepText(node.shadowRoot) : '') +
      (node.nodeType === 3 ? node.textContent : Array.from(node.childNodes, deepText).join('')) : '';
    const text = deepText(panel);
    return ['main', 'branch-only.md', '+84', '-2'].every(value => text.includes(value));
  })()`));
  console.log("Three speed tiers, keyboard attachment, repeated-file grouping and in-place file diff and reveal passed");

  // Binary content and a pure Markdown rename have Git changes but no text
  // hunks. Both default to their native preview without losing Changes access.
  const changedGif = fs.readFileSync(path.join(project, "changed.gif"));
  changedGif[13] = 128;
  fs.writeFileSync(path.join(project, "changed.gif"), changedGif);
  execFileSync("git", ["mv", "--", "unchanged.md", "renamed.md"], { cwd: project });
  await click('.t3e-new-tab-add');
  await until("files launcher for non-text changes", () => exists('.t3e-launcher-card'));
  await evaluate("document.activeElement?.blur()");
  await key("f", "KeyF", 70);
  await until("workspace refresh for non-text changes", () => exists('[aria-label="Refresh workspace files"]'));
  await click('[aria-label="Refresh workspace files"]');
  await until("binary and renamed Markdown in changed files", () => evaluate(`['changed.gif','renamed.md'].every(name=>Array.from(document.querySelectorAll('.t3e-fe-file-name')).some(el=>el.textContent===name))`));
  const gifPreview = () => evaluate(`(() => {
    const body=document.querySelector('[data-right-panel-tabbar]')?.closest('[data-preview-panel-mode]');
    return document.querySelector('[data-file-breadcrumbs]')?.textContent.includes('changed.gif') &&
      document.querySelector('[data-t3e-file-view-mode]')?.dataset.t3eFileViewMode==='preview' &&
      Array.from(body?.querySelectorAll('img')??[]).some(img=>img.complete&&img.naturalWidth===1&&img.getClientRects().length>0);
  })()`);
  await clickChangedFile("changed.gif", ".t3e-fe-file-main");
  await until("changed GIF defaults to its loaded image preview", gifPreview);
  const gifTabs = await readFileTabs();
  assert(!await exists('[data-t3e-file-view="source"]'), "A binary image must not offer unusable source mode");
  await click('[data-t3e-file-view="diff"]');
  await until("manual binary Changes view stays selected", () => evaluate(`document.querySelector('[data-t3e-file-diff="changed.gif"] [role="status"]')?.textContent.includes('no text diff')`));
  await click('[data-t3e-file-view="preview"]');
  await until("binary preview can be restored", gifPreview);
  assert.deepEqual(await readFileTabs(), gifTabs, "Binary view switching must preserve the current preview tab");
  await capture("workspace-changed-gif-default-preview");
  await clickChangedFile("renamed.md", ".t3e-fe-file-main");
  await until("Markdown without text hunks defaults to rendered preview", async () => await renderedUnchanged() &&
    await exists('[data-t3e-file-view="preview"][aria-pressed="true"]'));
  assert(!await exists('[data-t3e-file-diff]'));
  assert(await exists('[data-t3e-file-view="diff"]'), "A Markdown rename remains a Git change");
  await capture("workspace-renamed-markdown-default-preview");
  console.log("Changed GIF and Markdown without text hunks default to preview, preserving Changes and the temporary tab");

  // Deleted paths no longer exist on disk. They must still show the old content
  // from Git, including staged and committed removals and a deletion with 0 lines.
  const git = (...args) => execFileSync("git", args, { cwd: project });
  git("rm", "--", "deleted-branch.md");
  git("commit", "-qm", "Committed deletion fixture");
  git("rm", "--", "deleted-index.md");
  fs.unlinkSync(path.join(project, "deleted-worktree.md"));
  fs.unlinkSync(path.join(project, "deleted-empty.txt"));
  fs.writeFileSync(path.join(project, "emptied.md"), "");
  await click('.t3e-new-tab-add');
  await until("files launcher for deletions", () => exists('.t3e-launcher-card'));
  await evaluate("document.activeElement?.blur()");
  await key("f", "KeyF", 70);
  await until("workspace refresh control for deletions", () => exists('[aria-label="Refresh workspace files"]'));
  await click('[aria-label="Refresh workspace files"]');
  await until("deleted and emptied files in the changes tree", () => evaluate(`['deleted-worktree.md','deleted-index.md','deleted-branch.md','deleted-empty.txt','emptied.md'].every(name=>Array.from(document.querySelectorAll('.t3e-fe-file-name')).some(el=>el.textContent===name))`));
  for (const [name, oldText] of [
    ["deleted-worktree.md", "Working deletion text."],
    ["deleted-index.md", "Staged deletion text."],
    ["deleted-branch.md", "Committed deletion text."],
    ["emptied.md", "All previous text removed."],
    ["deleted-empty.txt", null],
  ]) {
    await clickChangedFile(name, '.t3e-fe-file-main');
    await until("deleted-file diff " + name, () => evaluate(`(() => {
      const panel=document.querySelector('[data-t3e-file-diff='+${JSON.stringify(JSON.stringify(name))}+']');
      if(!panel||!panel.getClientRects().length||getComputedStyle(panel).display==='none')return false;
      const walk=node=>!node||node.nodeName==='STYLE'?'':(node.shadowRoot?walk(node.shadowRoot):'')+(node.nodeType===3?node.textContent:Array.from(node.childNodes,walk).join(''));
      if(${JSON.stringify(oldText)}===null)return /File deleted\. No text content|文件已删除，没有可显示的文本内容/i.test(walk(panel));
      const shadows=Array.from(panel.querySelectorAll('*')).flatMap(el=>el.shadowRoot?[el.shadowRoot]:[]);
      return shadows.some(root=>Array.from(root.querySelectorAll('[data-line-type="change-deletion"]')).some(line=>line.textContent.includes(${JSON.stringify(oldText)})));
    })()`));
    const deleted = name !== "emptied.md";
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('.t3e-fe-file-name')).find(el=>el.textContent===${JSON.stringify(name)}).classList.contains('is-del')`), deleted);
    assert.equal(await exists('[data-t3e-file-deleted]'), deleted);
    assert.equal(await exists('[data-t3e-file-view="source"]'), !deleted, "Only an existing file may switch to working-tree source");
    assert.equal(await exists('[data-t3e-file-view="preview"]'), !deleted, "Deleted Markdown must not offer a broken rendered preview");
    await capture('workspace-deletion-' + name.replace(/\W/g,'-'));
  }
  console.log("Working, staged and branch file deletions, emptied contents and an empty deleted file remain visible");
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
