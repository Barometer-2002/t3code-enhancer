"use strict";

// 录制 README 的前后对比动图：同一套操作分别在原版实例和增强版实例上执行，逐步配对后合成。
//
//   node scripts/showcase/record.cjs [--only theme,composer] [--out <目录>] [--work <目录>] [--compose-only]
//
// 需要本机 T3 Code（只读它的原版归档，不改生产文件）、Google Chrome、ffmpeg。
// --work 保留逐帧截图，--compose-only 用已有截图重新合成。
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { VIEW, until, delay, startInstance, launchChrome, killTree, removeDirectory } = require("./instance.cjs");

const repo = path.join(__dirname, "..", "..");

// pane 是每一侧从 1280×800 页面里裁出的 CSS 像素尺寸，width 是它在动图里的显示宽度。
const GIFS = {
  theme: { layout: "wipe", pane: { w: 1280, h: 800 }, width: 1100 },
  // 这三个要放得下整个输入框和对话区（CSS x 305–955）。
  composer: { layout: "side", pane: { w: 668, h: 600 }, width: 600 },
  usage: { layout: "side", pane: { w: 668, h: 680 }, width: 600 },
  chat: { layout: "side", pane: { w: 668, h: 800 }, width: 600 },
  files: { layout: "side", pane: { w: 548, h: 600 }, width: 560 },
  workspace: { layout: "stack", pane: { w: 1280, h: 800 }, width: 960 },
  privacy: { layout: "wipe", pane: { w: 880, h: 180 }, width: 880 },
};

const PROMPT = "把结账页的合计金额改成千分位、两位小数显示。";
const MOVE_MS = 60;
const SETTLE_MS = 550;

function createSession(instance, work) {
  const { page, evaluate, variant } = instance;
  const beats = [];
  let current = null, cursor = { x: 640, y: 420 }, crop = { x: 0, y: 0 }, serial = 0;
  const directory = path.join(work, variant);
  fs.mkdirSync(directory, { recursive: true });

  const mouse = (type, point, extra = {}) => page("Input.dispatchMouseEvent", { type, x: point.x, y: point.y, ...extra });
  const paintCursor = (point, pressed = false) => evaluate(`(() => {
    let el = document.getElementById("t3e-demo-cursor");
    if (!el) {
      el = document.createElement("div");
      el.id = "t3e-demo-cursor";
      el.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:22px;height:28px";
      el.innerHTML = '<svg width="22" height="28" viewBox="0 0 22 28"><circle class="ring" cx="3" cy="3" r="11" fill="rgba(37,99,235,.28)"/><path d="M3 3v19l4.8-4.4 3.1 7.4 3.7-1.6-3.1-7.2h6.7z" fill="#111" stroke="#fff" stroke-width="1.6"/></svg>';
      el.firstChild.style.overflow = "visible";
      document.documentElement.appendChild(el);
    }
    el.style.transform = "translate(${point.x - 3}px, ${point.y - 3}px)";
    el.querySelector(".ring").style.display = ${pressed} ? "" : "none";
  })()`);

  async function shot(ms) {
    assert(current, "shot() outside a beat");
    await paintCursor(cursor);
    const { data } = await page("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
    const file = path.join(directory, String(++serial).padStart(5, "0") + ".png");
    fs.writeFileSync(file, Buffer.from(data, "base64"));
    current.frames.push({ file, ms, crop: { ...crop } });
  }

  // target：{x,y}，或返回 {x,y} 的页面表达式，或 CSS 选择器。
  async function locate(target) {
    if (typeof target === "object") return target;
    const expression = target.startsWith("js:") ? target.slice(3)
      : `(() => { const el = Array.from(document.querySelectorAll(${JSON.stringify(target)})).find(e => e.getBoundingClientRect().width > 0);
          if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`;
    let point = null;
    await until(`${variant}: ${target.slice(0, 90)}`, async () => !!(point = await evaluate(expression)), 12000);
    return point;
  }

  async function move(target, steps = 8) {
    const to = await locate(target);
    const from = { ...cursor };
    for (let index = 1; index <= steps; index++) {
      const t = index / steps, eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      cursor = { x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased };
      await mouse("mouseMoved", cursor);
      await shot(MOVE_MS);
    }
    return to;
  }

  async function press(point) {
    await mouse("mousePressed", point, { button: "left", buttons: 1, clickCount: 1 });
    await mouse("mouseReleased", point, { button: "left", clickCount: 1 });
  }

  async function click(target, { steps = 8 } = {}) {
    const point = await move(target, steps);
    await paintCursor(point, true);
    const { data } = await page("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
    const file = path.join(directory, String(++serial).padStart(5, "0") + ".png");
    fs.writeFileSync(file, Buffer.from(data, "base64"));
    current.frames.push({ file, ms: 140, crop: { ...crop } });
    await press(point);
    await delay(SETTLE_MS);
  }

  async function drag(target, dx, dy, steps = 10) {
    const start = await move(target, 6);
    await mouse("mousePressed", start, { button: "left", buttons: 1, clickCount: 1 });
    for (let index = 1; index <= steps; index++) {
      cursor = { x: start.x + dx * index / steps, y: start.y + dy * index / steps };
      await mouse("mouseMoved", cursor, { button: "left", buttons: 1 });
      await shot(MOVE_MS);
    }
    await mouse("mouseReleased", cursor, { button: "left", clickCount: 1 });
    await delay(350);
  }

  const KEYS = { Escape: ["Escape", 27], Enter: ["Enter", 13], f: ["KeyF", 70], s: ["KeyS", 83] };
  async function key(name, modifiers = 0) {
    const [code, windowsVirtualKeyCode] = KEYS[name];
    for (const type of ["keyDown", "keyUp"]) {
      await page("Input.dispatchKeyEvent", { type, key: name, code, windowsVirtualKeyCode, modifiers,
        ...(type === "keyDown" && name.length === 1 && !modifiers ? { text: name } : {}) });
    }
    await delay(250);
  }

  return {
    variant, before: variant === "before", beats, evaluate, page,
    shot, locate, move, click, drag, key, press,
    async beat(gif, id, caption, cropAt, action) {
      if (typeof cropAt === "function") { action = cropAt; cropAt = { x: 0, y: 0 }; }
      const { pane } = GIFS[gif];
      crop = {
        x: Math.max(0, Math.min(VIEW.width - pane.w, cropAt.x)),
        y: Math.max(0, Math.min(VIEW.height - pane.h, cropAt.y)),
      };
      current = { gif, id, caption, frames: [] };
      beats.push(current);
      try {
        await action();
      } catch (error) {
        error.message = `[${variant} ${gif}/${id}] ${error.message}`;
        throw error;
      }
      current = null;
    },
    async quiet(action) { await action(); await delay(SETTLE_MS); },
    hover: async target => { await mouse("mouseMoved", await locate(target)); },
    park: async point => { cursor = point; await mouse("mouseMoved", point); },
    type: text => page("Input.insertText", { text }),
    exists: selector => evaluate(`Array.from(document.querySelectorAll(${JSON.stringify(selector)})).some(e => e.getBoundingClientRect().width > 0)`),
    async theme(mode) {
      const id = variant === "after" ? "chatgpt-app" : null;
      await evaluate(`(() => {
        localStorage.removeItem("t3code:theme-halves:v1");
        localStorage.setItem("t3code:theme", ${JSON.stringify(id || mode)});
        localStorage.setItem("t3code:theme-appearance-mode", ${JSON.stringify(mode)});
        window.dispatchEvent(new StorageEvent("storage", { key: "t3code:theme" }));
      })()`);
      await until("theme " + mode, () => evaluate(`document.documentElement.classList.contains("dark") === ${mode === "dark"}`));
      await delay(700);
    },
  };
}

// 按可见文字找元素中心。scope 是限定范围的选择器。
const byText = (selector, texts) => `js:(() => {
  const el = Array.from(document.querySelectorAll(${JSON.stringify(selector)})).find(e => e.getBoundingClientRect().width > 0 && ${JSON.stringify(texts)}.includes(e.textContent.trim()));
  if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
})()`;
const byLabel = label => `button[aria-label=${JSON.stringify(label)}]`;
// 文件树在 shadow DOM 里。
const treeItem = name => `js:(() => {
  const walk = root => {
    const hit = Array.from(root.querySelectorAll('[role="treeitem"]')).find(e => (e.getAttribute("data-item-path") || "").replace(/\\/$/, "").endsWith(${JSON.stringify(name)}) && e.getBoundingClientRect().width > 0);
    if (hit) return hit;
    for (const el of root.querySelectorAll("*")) if (el.shadowRoot) { const inner = walk(el.shadowRoot); if (inner) return inner; }
    return null;
  };
  const el = walk(document); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + 60, y: r.y + r.height / 2 };
})()`;

async function tour(s) {
  const { before } = s;
  const MODEL = before ? byLabel("GPT-5.5-Codex, Medium") : ".t3e-model-trigger";
  const closePopups = () => s.quiet(async () => { await s.key("Escape"); await s.key("Escape"); });
  await s.evaluate("document.activeElement?.blur()");
  await s.park({ x: 760, y: 220 });
  await delay(1500);

  // ── 整体界面：新建页明暗 ──
  await s.beat("theme", "new-light", "新建对话 · 浅色", () => s.shot(100));
  await s.theme("dark");
  await s.beat("theme", "new-dark", "新建对话 · 深色", () => s.shot(100));
  await s.theme("light");

  // ── 输入框与模型面板 ──
  // 原版的新建页输入框在页面中部，增强版贴底，所以纵向位置不同。
  const composer = { x: 296, y: before ? 100 : 200 };
  const picker = { x: 296, y: before ? 0 : 200 };
  await s.beat("composer", "idle", "输入框", composer, () => s.shot(1200));
  await s.beat("composer", "attach", "附加内容：回形针 → ＋ 菜单", composer, async () => {
    if (before) { await s.move(byLabel("添加附件")); await delay(700); await s.shot(1800); return; }
    await s.click(".t3e-plus-btn");
    await until("workspace files listed", () => s.evaluate(`!document.querySelector(".t3e-plus-panel")?.innerText.includes("正在读取")`));
    await s.shot(1800);
  });
  await closePopups();
  await s.beat("composer", "permission", "权限模式", composer, async () => {
    await s.click(before ? byLabel("权限：完全访问") : ".t3e-perm-btn");
    await s.shot(1800);
  });
  await closePopups();
  await s.beat("composer", "model", "模型与思考深度", picker, async () => {
    await s.click(MODEL);
    await s.shot(1600);
  });
  await s.beat("composer", "effort", "思考深度拉到最高", picker, async () => {
    if (before) await s.click(byText('[data-slot="popover-popup"] *', ["Extra High"]));
    else await s.click(`js:(() => { const r = document.querySelector(".t3e-slider-track").getBoundingClientRect(); return { x: r.right - 8, y: r.y + r.height / 2 }; })()`);
    if (before && !await s.exists('[data-slot="popover-popup"]')) await s.click(byLabel("GPT-5.5-Codex, Extra High"));
    for (let index = 0; index < 10; index++) { await delay(90); await s.shot(130); }
    await s.shot(900);
  });
  await s.beat("composer", "speed", "速度档位", picker, async () => {
    if (before && !await s.exists('[data-slot="popover-popup"]')) await s.click(MODEL.replace("Medium", "Extra High"));
    for (const [tier, name] of [["fast", "Fast"], ["ultrafast", "Ultrafast"]]) {
      await s.click(before ? byText('[data-slot="popover-popup"] *', [name]) : `.t3e-speed-opt[data-speed-tier="${tier}"]`);
      await s.shot(1100);
    }
  });
  // 复位成 Standard + Medium，后面的对话和面板都用默认值。
  await closePopups();
  await s.quiet(async () => {
    const open = before ? `button[aria-label^="GPT-5.5-Codex"]` : ".t3e-model-trigger";
    await s.press(await s.locate(open));
    await delay(700);
    await s.press(await s.locate(before ? byText('[data-slot="popover-popup"] *', ["Standard"]) : '.t3e-speed-opt[data-speed-tier="standard"]'));
    await delay(400);
    if (before) {
      if (!await s.exists('[data-slot="popover-popup"]')) { await s.press(await s.locate(open)); await delay(700); }
      await s.press(await s.locate(byText('[data-slot="popover-popup"] *', ["Medium"])));
    } else {
      await s.press(await s.locate(`js:(() => { const r = document.querySelector(".t3e-slider-track").getBoundingClientRect(); return { x: r.x + r.width / 3, y: r.y + r.height / 2 }; })()`));
    }
    await delay(500);
  });
  await closePopups();
  await s.park({ x: 900, y: 300 });
  await delay(600);

  // 各组场景独立：模型选项演示结束后重新加载已保存的 draft，再开始首轮生成。
  await s.page("Page.reload");
  await until("composer after reload", () => s.exists('[contenteditable="true"]'));
  await delay(1500);

  // ── 额度与实时统计 ──
  const low = { x: 296, y: before ? 0 : 120 };
  const turn = { x: 296, y: 120 };
  const QUOTA = 'button[aria-label^="Codex"]';
  await s.beat("usage", "quota", "账户额度：输入框里直接看 5h / 7d", low, async () => {
    if (before) { await s.move({ x: 470, y: 433 }); await delay(900); await s.shot(2000); }
    else { await s.move(QUOTA); await delay(900); await s.shot(2200); }
  });
  await s.park({ x: 900, y: 300 });
  await delay(700);
  await s.quiet(async () => {
    await s.press(await s.locate('[contenteditable="true"]'));
    await s.type(PROMPT);
  });
  await s.park({ x: 1000, y: 330 });
  await s.beat("usage", "stream", "生成中：上下文占比与实时 tok/s", turn, async () => {
    await s.shot(900);
    await s.key("Enter");
    // 本段展示实际生成。首轮启动和乐观工作行的等待时间不用于配对两端的模型输出。
    await until("provider output", () => s.evaluate(`!!document.querySelector('button[aria-label="停止生成"]') &&
      !!document.querySelector('[data-timeline-row-kind="work-live"], [data-timeline-row-kind="work-toggle"], [data-timeline-row-kind="message"] + [data-timeline-row-kind="message"]')`), 45000);
    const started = Date.now();
    let sawLiveSpeed = false, sawAssistantText = false;
    for (let index = 0; index < 44; index++) {
      await delay(Math.max(0, index * 260 - (Date.now() - started)));
      await s.shot(170);
      const state = await s.evaluate(`({
        running: !!document.querySelector('button[aria-label="停止生成"]'),
        speed: /[0-9]+(?:\\.[0-9]+)?\\s*tok\\/s/.test(document.querySelector('.t3e-context-trigger')?.getAttribute('aria-label') || ''),
        assistant: Array.from(document.querySelectorAll('[data-timeline-row-kind="message"]')).slice(1).some(e => e.innerText.includes('合计金额现在'))
      })`);
      sawLiveSpeed ||= state.running && state.speed;
      sawAssistantText ||= state.running && state.assistant;
    }
    assert(sawAssistantText, "recording did not capture streaming assistant text");
    if (!before) assert(sawLiveSpeed, "recording did not capture a live tok/s reading");
  });
  await until("turn finished", () => s.evaluate(`document.body.innerText.includes("需要改成报错的话告诉我")`), 40000);
  if (!before) await until("turn change card", () => s.exists(".t3e-turn-changes"));
  await delay(1500);
  await s.beat("usage", "context", "上下文与本轮统计", turn, async () => {
    if (before) { await s.move({ x: 620, y: 755 }); await delay(900); await s.shot(2200); return; }
    const chip = await s.move(".t3e-context-trigger");
    // 弹出动画开头会短暂盖住按钮，逐帧截图时可能被当成移开而关掉，没开着就再悬停一次。
    const open = () => s.evaluate(`!!document.querySelector('[data-slot="popover-popup"] .t3e-card')`);
    await delay(900);
    for (let attempt = 0; attempt < 3 && !await open(); attempt++) {
      await s.hover({ x: chip.x, y: chip.y + 40 });
      await delay(300);
      await s.hover(chip);
      await delay(900);
    }
    assert(await open(), "stats popup did not stay open");
    await s.shot(2600);
    assert(await open(), "stats popup closed during the screenshot");
  });
  await s.park({ x: 900, y: 200 });
  await delay(700);
  await s.beat("usage", "details", "会话详情：额度、上下文、机器负载", { x: 612, y: 0 }, () => s.shot(2800));

  // ── 对话时间线与 Diff ──
  const chat = { x: 296, y: 0 };
  await s.park({ x: 900, y: 600 });
  await s.beat("chat", "done", "回合结束", chat, () => s.shot(1800));
  await s.beat("chat", "fold", "展开本轮过程", chat, async () => {
    await s.click('[data-timeline-row-kind="turn-fold"] button[aria-expanded]');
    await s.shot(900);
    if (await s.exists('[data-timeline-row-kind="work-toggle"] button[aria-expanded="false"]')) {
      await s.click('[data-timeline-row-kind="work-toggle"] button[aria-expanded="false"]');
    }
    await s.shot(2200);
  });
  await s.beat("chat", "diff", "查看某次改动", chat, async () => {
    if (before) {
      await s.click(`js:(() => { const el = Array.from(document.querySelectorAll('[data-timeline-row-kind] *')).find(e => e.childElementCount === 0 && e.textContent.includes("demo-shop/src/checkout.ts"));
        if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    } else {
      await s.click('[data-t3e-same-file-group="edit"] [role="button"][aria-expanded="false"]');
      await s.shot(700);
      await s.click('[data-t3e-same-file-group="edit"] .t3e-same-file-children .t3e-fc-row');
      await delay(700);
    }
    await s.shot(2800);
  });
  await s.beat("chat", "changes", "本轮改动汇总", chat, async () => {
    await s.quiet(() => s.evaluate(`(() => {
      const row = document.querySelector('[data-timeline-row-kind="message"]');
      let node = row?.parentElement;
      while (node && !(node.scrollHeight > node.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(node).overflowY))) node = node.parentElement;
      node?.scrollTo({ top: node.scrollHeight, behavior: "instant" });
    })()`));
    await s.shot(900);
    if (!before) await s.click('.t3e-turn-changes button[aria-expanded="false"]');
    await s.shot(2600);
  });

  // ── 右侧面板：启动台 ──
  await s.park({ x: 900, y: 400 });
  await s.beat("workspace", "closed", "打开右侧面板", () => s.shot(900));
  await s.beat("workspace", "launcher", "新标签页", async () => {
    await s.click(byLabel("切换右侧面板"));
    await s.move({ x: 1000, y: 700 }, 5);
    await s.shot(2200);
  });

  // ── 文件栏 ──
  await s.evaluate("document.activeElement?.blur()");
  await s.quiet(() => s.key("f"));
  await delay(1800);
  await s.park({ x: 1200, y: 640 });
  const files = { x: 732, y: 0 };
  await s.beat("files", "tree", "文件面板：改了哪些一眼可见", files, () => s.shot(2400));
  await s.beat("files", "diff", "点开改过的文件", files, async () => {
    if (before) {
      await s.click(treeItem("src"));
      await s.shot(500);
      await s.click(treeItem("checkout.ts"));
    } else {
      await s.click(`js:(() => { const row = Array.from(document.querySelectorAll(".t3e-fe-file-row")).find(e => e.querySelector(".t3e-fe-file-name")?.textContent === "checkout.ts");
        if (!row) return null; const r = row.querySelector(".t3e-fe-file-main").getBoundingClientRect(); return { x: r.x + 90, y: r.y + r.height / 2 }; })()`);
    }
    await delay(1200);
    await s.shot(2800);
  });

  // ── 工作区：浮窗、互换、全屏对话 ──
  await s.park({ x: 1000, y: 600 });
  await s.beat("workspace", "file", "右侧打开文件", () => s.shot(1200));
  await s.beat("workspace", "float", "标签变浮窗，可拖动缩放", async () => {
    if (before) {
      await s.move('[role="tab"], [data-right-panel-tabbar] button');
      await delay(500);
      await s.shot(4200);
      return;
    }
    await s.click('[data-right-panel-tabbar] [data-active-tab="true"] .t3e-tab-float-btn');
    await s.shot(900);
    await s.drag(".t3e-floating-window .t3e-floating-title", -330, 150);
    await s.drag('.t3e-floating-window [data-edge="se"]', 90, 70);
    await s.shot(1500);
  });
  if (!before) {
    await s.quiet(() => s.evaluate(`document.querySelector(".t3e-floating-header-actions button").click()`));
    await delay(600);
  }
  await s.park({ x: 900, y: 600 });
  await s.beat("workspace", "swap", "左右互换（Alt+S）", async () => {
    if (before) { await s.key("s", 1); await s.shot(2600); return; }
    await s.click("[data-t3e-swap-btn]");
    await s.shot(1800);
    await s.click("[data-t3e-swap-btn]");
    await s.shot(500);
  });
  await s.beat("workspace", "maximize", "面板最大化，对话不消失", async () => {
    await s.click(byLabel("最大化面板"));
    await s.move({ x: 600, y: 600 }, 5);
    await s.shot(2200);
  });
  await s.beat("workspace", "pill", "对话收成状态胶囊", async () => {
    if (before) { await s.shot(3200); return; }
    await s.click(".t3e-chat-float-btn");
    await s.shot(1600);
    await s.click(".t3e-chat-pill");
    await s.shot(1000);
  });

  // ── 整体界面：对话页明暗 ──
  await s.quiet(async () => {
    await s.press(await s.locate(byLabel("恢复面板大小")));
  });
  await s.park({ x: 700, y: 760 });
  await delay(900);
  await s.beat("theme", "chat-light", "对话与工作区 · 浅色", () => s.shot(100));
  await s.theme("dark");
  await s.beat("theme", "chat-dark", "对话与工作区 · 深色", () => s.shot(100));
  await s.theme("light");

  // ── 隐私说明 ──
  await s.quiet(async () => { await s.press(await s.locate(byLabel("设置"))); });
  // “关于”在设置侧栏的可视区域之外，直接触发点击。
  await s.evaluate(`Array.from(document.querySelectorAll("a, button")).find(e => e.textContent.trim() === "关于").click()`);
  await until("about page", () => s.evaluate(`document.body.innerText.includes("我们如何处理你的数据")`));
  await delay(800);
  const row = await s.evaluate(`(() => {
    const el = Array.from(document.querySelectorAll("p, span, div")).filter(e => e.textContent.startsWith("我们如何处理你的数据") && e.textContent.length < 120).pop();
    const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height };
  })()`);
  await s.park({ x: row.x + 600, y: row.y + 60 });
  await s.beat("privacy", "about", "设置 → 关于：数据说明", { x: row.x - 24, y: row.y - 82 }, () => s.shot(2600));
}

// 在空白页里用 canvas 合成，字体和缩放都交给 Chrome。
const COMPOSER = `
window.compose = async spec => {
  // 解码后的位图每张约 16MB，用完立刻 close，否则几百帧后页面会卡死。
  const load = async src => createImageBitmap(await (await fetch(src)).blob());
  const [a, b] = await Promise.all([load(spec.before), load(spec.after)]);
  const { layout, pane, width, scale } = spec;
  const w = width, h = Math.round(pane.h * width / pane.w), gap = 12, head = 38, foot = 34;
  const total = layout === "side" ? [w * 2 + gap * 3, head + h + foot]
    : layout === "stack" ? [w + gap * 2, (head + h) * 2 + foot]
    : [w, head + h];
  const canvas = document.createElement("canvas");
  canvas.width = total[0] + (total[0] % 2); canvas.height = total[1] + (total[1] % 2);
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.fillStyle = "#1b1b1f"; g.fillRect(0, 0, canvas.width, canvas.height);
  const font = (size, bold) => (bold ? "600 " : "") + size + 'px "Microsoft YaHei UI", "Segoe UI", sans-serif';
  const text = (value, x, y, color, size, bold, align) => { g.font = font(size, bold); g.fillStyle = color; g.textAlign = align || "center"; g.textBaseline = "middle"; g.fillText(value, x, y); };
  const draw = (img, crop, x, y) => g.drawImage(img, crop.x * scale, crop.y * scale, pane.w * scale, pane.h * scale, x, y, w, h);
  const BEFORE = "#a1a1aa", AFTER = "#7dd3a8";
  if (layout === "side") {
    text("原版 T3 Code", gap + w / 2, head / 2, BEFORE, 17, true);
    text("增强后", gap * 2 + w * 1.5, head / 2, AFTER, 17, true);
    draw(a, spec.cropBefore, gap, head); draw(b, spec.cropAfter, gap * 2 + w, head);
    text(spec.caption, canvas.width / 2, head + h + foot / 2, "#f4f4f5", 16);
  } else if (layout === "stack") {
    text("原版 T3 Code", gap + 4, head / 2, BEFORE, 17, true, "left");
    draw(a, spec.cropBefore, gap, head);
    text("增强后", gap + 4, head + h + head / 2, AFTER, 17, true, "left");
    draw(b, spec.cropAfter, gap, head * 2 + h);
    text(spec.caption, canvas.width / 2, (head + h) * 2 + foot / 2, "#f4f4f5", 16);
  } else {
    // 分割线左侧是原版，右侧是增强后。
    const split = Math.round(w * spec.split);
    draw(b, spec.cropAfter, 0, head);
    g.save(); g.beginPath(); g.rect(0, head, split, h); g.clip(); draw(a, spec.cropBefore, 0, head); g.restore();
    if (split > 0 && split < w) {
      g.fillStyle = "#3b82f6"; g.fillRect(split - 1.5, head, 3, h);
      g.beginPath(); g.arc(split, head + h / 2, 15, 0, Math.PI * 2); g.fill();
      text("‹ ›", split, head + h / 2, "#fff", 15, true);
    }
    text("原版 T3 Code", 14, head / 2, BEFORE, 17, true, "left");
    text("增强后", w - 14, head / 2, AFTER, 17, true, "right");
    text(spec.caption, w / 2, head / 2, "#f4f4f5", 16);
  }
  a.close(); b.close();
  const result = canvas.toDataURL("image/png").split(",")[1];
  canvas.width = canvas.height = 0;
  return result;
};`;

function pairBeats(before, after, gif) {
  const left = before.filter(beat => beat.gif === gif), right = after.filter(beat => beat.gif === gif);
  assert.deepEqual(left.map(b => b.id), right.map(b => b.id), `Beat mismatch in ${gif}`);
  return left.map((beat, index) => [beat, right[index]]);
}

// 返回合成帧清单：[{ before, after, cropBefore, cropAfter, caption, split, ms }]
function timeline(pairs, layout) {
  const frames = [];
  const push = (a, b, caption, ms, split = 0.5) =>
    frames.push({ before: a.file, after: b.file, cropBefore: a.crop, cropAfter: b.crop, caption, ms, split });
  for (const [left, right] of pairs) {
    if (layout === "wipe") {
      const a = left.frames[0], b = right.frames[0];
      const sweep = (from, to, steps) => { for (let i = 1; i <= steps; i++) push(a, b, left.caption, 50, from + (to - from) * (i / steps)); };
      push(a, b, left.caption, 800, 1);
      sweep(1, 0, 22);
      push(a, b, left.caption, 1100, 0);
      sweep(0, 0.5, 11);
      push(a, b, left.caption, 1300, 0.5);
      continue;
    }
    // 两侧步骤长短不同，短的一侧停在最后一帧等另一侧。
    const count = Math.max(left.frames.length, right.frames.length);
    for (let i = 0; i < count; i++) {
      const a = left.frames[Math.min(i, left.frames.length - 1)], b = right.frames[Math.min(i, right.frames.length - 1)];
      const ms = i < left.frames.length && i < right.frames.length ? Math.max(a.ms, b.ms) : (i < left.frames.length ? a.ms : b.ms);
      push(a, b, left.caption, ms);
    }
  }
  return frames;
}

// winget 装的 ffmpeg 在 PATH 里只是符号链接，有些会话（如 SSH）跟不过去，所以同时找它的安装目录。
function ffmpegPath() {
  if (process.env.T3E_FFMPEG) return process.env.T3E_FFMPEG;
  const name = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
  const candidates = (process.env.PATH || "").split(path.delimiter).map(dir => path.join(dir, name));
  const packages = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages");
  if (process.platform === "win32" && fs.existsSync(packages)) {
    for (const entry of fs.readdirSync(packages).filter(item => /ffmpeg/i.test(item))) {
      for (const build of fs.readdirSync(path.join(packages, entry))) candidates.push(path.join(packages, entry, build, "bin", name));
    }
  }
  const found = candidates.find(file => { try { return fs.statSync(file).isFile(); } catch { return false; } });
  assert(found, "找不到 ffmpeg：请先安装，或用环境变量 T3E_FFMPEG 指定路径");
  return fs.realpathSync(found);
}

async function compose(names, results, work, out) {
  const processes = [];
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "t3e-compose-"));
  try {
    const { evaluate } = await launchChrome(profile, processes, []);
    await evaluate(COMPOSER);
    const ffmpeg = ffmpegPath();
    const data = file => "data:image/png;base64," + fs.readFileSync(file).toString("base64");
    fs.mkdirSync(out, { recursive: true });
    for (const name of names) {
      const config = GIFS[name];
      const directory = path.join(work, "compose", name);
      await removeDirectory(directory, work);
      fs.mkdirSync(directory, { recursive: true });
      const frames = timeline(pairBeats(results.before, results.after, name), config.layout);
      const list = ["ffconcat version 1.0"];
      for (let i = 0; i < frames.length; i++) {
        const frame = frames[i];
        const png = await evaluate(`compose(${JSON.stringify({ ...frame, before: data(frame.before), after: data(frame.after),
          layout: config.layout, pane: config.pane, width: config.width, scale: VIEW.scale })})`);
        const file = `frame-${String(i).padStart(5, "0")}.png`;
        fs.writeFileSync(path.join(directory, file), Buffer.from(png, "base64"));
        list.push(`file '${file}'`, `duration ${(frame.ms / 1000).toFixed(3)}`);
      }
      fs.writeFileSync(path.join(directory, "list.txt"), list.join("\n") + "\n");
      const target = path.join(out, name + ".gif");
      execFileSync(ffmpeg, ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(directory, "list.txt"),
        "-filter_complex", "split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
        "-fps_mode", "vfr", "-loop", "0", "-final_delay", String(Math.round(frames.at(-1).ms / 10)), target], { stdio: ["ignore", "inherit", "inherit"] });
      const seconds = frames.reduce((sum, frame) => sum + frame.ms, 0) / 1000;
      console.log(`${name}.gif  ${frames.length} 帧  ${seconds.toFixed(1)}s  ${(fs.statSync(target).size / 1024).toFixed(0)} KB`);
    }
  } finally {
    for (const child of processes.reverse()) await killTree(child);
    await removeDirectory(profile, os.tmpdir());
  }
}

async function main() {
  const args = process.argv.slice(2);
  const option = name => args.includes(name) ? args[args.indexOf(name) + 1] : null;
  const names = option("--only")?.split(",") || Object.keys(GIFS);
  for (const name of names) assert(GIFS[name], "Unknown gif: " + name);
  const out = path.resolve(option("--out") || path.join(repo, "assets", "showcase"));
  const kept = option("--work");
  const work = kept ? path.resolve(kept) : fs.mkdtempSync(path.join(os.tmpdir(), "t3e-frames-"));
  fs.mkdirSync(work, { recursive: true });
  const manifest = path.join(work, "beats.json");
  try {
    let results = {};
    if (args.includes("--compose-only")) {
      results = JSON.parse(fs.readFileSync(manifest, "utf8"));
    } else {
      const variants = option("--variant") ? [option("--variant")] : ["before", "after"];
      for (const variant of variants) assert(variant === "before" || variant === "after", "Unknown variant: " + variant);
      if (variants.length === 1 && fs.existsSync(manifest)) results = JSON.parse(fs.readFileSync(manifest, "utf8"));
      for (const variant of variants) {
        console.log("录制", variant === "before" ? "原版" : "增强版");
        const instance = await startInstance(variant);
        const session = createSession(instance, work);
        try {
          await tour(session);
          assert.equal(instance.errors.length, 0, "showcase page raised a runtime exception");
        } catch (error) {
          const { data } = await instance.page("Page.captureScreenshot", { format: "png" });
          fs.writeFileSync(path.join(work, `failure-${variant}.png`), Buffer.from(data, "base64"));
          if (instance.errors.length) console.error("页面错误：", instance.errors.slice(-5));
          throw error;
        } finally {
          await instance.dispose();
        }
        results[variant] = session.beats;
        fs.writeFileSync(manifest, JSON.stringify(results));
      }
    }
    await compose(names, results, work, out);
  } catch (error) {
    if (!kept) console.error("帧目录保留用于排查：" + work);
    throw error;
  }
  if (!kept) await removeDirectory(work, os.tmpdir());
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
