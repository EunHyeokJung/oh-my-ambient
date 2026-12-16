import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { webkit, chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

const origin = "http://127.0.0.1:49231";
const key = "my-dashboard.widgets.v6";
const types = "clock digitalClock date stock weather music cpu gpu ram battery devices temperature network worldClock photo storage timer".split(" ");
let browser;
before(async () => {
  browser = process.env.UI_ENGINE === "chromium"
    ? await chromium.launch({ channel: process.env.UI_CHANNEL })
    : await webkit.launch();
});
after(async () => { await browser?.close(); });

async function dashboard(t, { width = 1440, height = 900, setup = false, lang = "en", saved, legacy, layoutV4, statusSample, onboardingComplete = !setup, preview = true } = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, serviceWorkers: "block", timezoneId: "Asia/Seoul", reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const errors = [];
  const calls = [];
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (error) => errors.push(error.message));
  // Intercept every request, including localhost. Never inspect or launch an installed app.
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (url.origin !== origin) {
      errors.push("Unexpected external request " + url.origin);
      return route.abort();
    }
    // WebKit also intercepts the in-memory object URL for the selected local file.
    if (url.protocol === "blob:") return route.continue();
    if (path.startsWith("/api/")) {
      calls.push(path);
      if (path === "/api/status" && statusSample) return route.fulfill({ json: statusSample() });
      if (path === "/api/weather") {
        const time = Array.from({ length: 6 }, (_, i) => new Date(Date.now() + i * 3600000).toISOString());
        return route.fulfill({ json: {
          current: { temperature_2m: 17, weather_code: 1 },
          hourly: { time, temperature_2m: [17,18,19,19,20,19], weather_code: [1,0,3,2,1,1] },
          daily: { temperature_2m_max: [20], temperature_2m_min: [11] },
        } });
      }
      if (path === "/api/stocks") return route.fulfill({ json: [{
        symbol: "KOSPI.KS", name: "KOSPI Composite", price: 2457.67, change: -30.43, changePercent: -1.24, history: [2,4,3,6,2],
      }] });
      return route.fulfill({ status: 503, body: "" });
    }
    const file = path === "/" ? "/index.html" : path;
    if (!/^\/(assets\/)?[a-zA-Z0-9_.-]+\.(html|css|js|png)$/.test(file)) return route.abort();
    const contentType = { html: "text/html", js: "application/javascript", css: "text/css", png: "image/png" }[file.split(".").pop()];
    return route.fulfill({ body: await readFile(new URL("../local-dist" + file, import.meta.url)), contentType });
  });
  await page.addInitScript(({ onboardingComplete, lang, saved, legacy, layoutV4, key }) => {
    if (sessionStorage.getItem("initialized")) return;
    if (onboardingComplete) localStorage.setItem("my-dashboard.onboarding.v1", "complete");
    localStorage.setItem("my-dashboard.language.v1", lang);
    if (saved) localStorage.setItem(key, saved);
    if (layoutV4) localStorage.setItem("my-dashboard.widget-layout.v4", layoutV4);
    if (legacy) localStorage.setItem("my-dashboard.widgets.v5", legacy);
    sessionStorage.setItem("initialized", "true");
  }, { onboardingComplete, lang, saved, legacy, layoutV4, key });
  await page.goto(origin + (preview ? "/?preview" : "/"));
  await page.waitForSelector(setup ? ".onboarding-next" : ".widget-shell");
  if (!setup && !saved) await page.waitForFunction((key) => localStorage.getItem(key), key);
  await frames(page);
  return { page, calls };
}

const frames = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
const savedState = page => page.evaluate((key) => localStorage.getItem(key), key);
const clock = '[data-widget-id="clock"]';
const reveal = async page => {
  await page.mouse.move(22, 23);
  await page.mouse.move(24, 22);
};
async function drag(page, selector, dx, dy) {
  const rect = await page.locator(selector).boundingBox();
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 3 });
  await frames(page);
  return rect;
}

test("setup, language and modal focus remain reversible until applied", async (t) => {
  const { page, calls } = await dashboard(t, { setup: true, preview: false, width: 793, height: 581 });
  assert.deepEqual(calls, []);
  await page.getByRole("button", { name: "한국어" }).click();
  await page.click(".onboarding-next");
  await page.click(".setup-themes button:nth-child(2)");
  await page.click(".onboarding-next");
  assert.equal(await page.locator(".widget-gallery-grid button").count(), 17);
  await page.click(".setup-selection button");
  assert.ok(await page.locator(".onboarding-next").isDisabled());
  await page.click('[data-kind="clock"]');
  await page.click(".onboarding-next");
  await page.waitForSelector(".onboarding-panel", { state: "hidden" });
  assert.equal(await page.locator("html").getAttribute("lang"), "ko");
  assert.deepEqual(calls, []);
  const previous = await savedState(page);
  await reveal(page);
  await page.click(".language-toggle");
  await page.keyboard.press("Shift+Tab");
  assert.ok(await page.locator(".onboarding-reset-section button").evaluate(el => el === document.activeElement));
  await page.click(".onboarding-reset-section button");
  await page.click(".language-picker button:first-child");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".preferences-modal");
  await page.keyboard.press("Escape");
  assert.equal(await savedState(page), previous);
  assert.equal(await page.locator("html").getAttribute("lang"), "ko");
  assert.deepEqual(calls, []);
});

test("free motion, snap, undo, resize and pins use committed layout coordinates", async (t) => {
  const { page } = await dashboard(t);
  const before = await savedState(page);
  const unit = await page.locator(".widget-canvas").evaluate(el => parseFloat(el.style.getPropertyValue("--grid-cell")));
  const rect = await drag(page, clock, 7 * unit, 0);
  const active = await page.locator(clock).boundingBox();
  assert.ok(Math.abs(active.x - rect.x - 7 * unit) < 1.1);
  assert.equal(await savedState(page), before);
  await page.mouse.up();
  await frames(page);
  assert.notEqual(await savedState(page), before);
  await page.click(clock);
  await page.keyboard.press("Meta+z");
  await frames(page);
  assert.equal(await savedState(page), before);
  await drag(page, clock + " .resize-handle", -2 * unit, 0);
  await page.mouse.up();
  await frames(page);
  assert.equal(JSON.parse(await savedState(page)).layouts.wide[0].w, 5);
  await page.click('[title="Undo"]');
  await frames(page);
  assert.equal(await savedState(page), before);
  await page.click(clock + " .pin-widget-button");
  const pinned = await savedState(page);
  await drag(page, '[data-widget-id="stock"]', -7 * unit, 0);
  assert.equal(await page.locator(".drop-placeholder.is-blocked").count(), 1);
  await page.mouse.up();
  await frames(page);
  assert.equal(await savedState(page), pinned);
  await page.click(clock + " .remove-widget-button");
  await page.keyboard.press("Escape");
  assert.equal(await savedState(page), pinned);
});

test("Escape, blur, capture loss, pointer cancellation and resize never save an interrupted move", async (t) => {
  const { page } = await dashboard(t);
  const original = await savedState(page);
  await page.evaluate(() => document.addEventListener("pointerdown", e => { window.lastPointer = e.pointerId; }, true));
  for (const action of ["escape", "blur", "pointercancel", "lostpointercapture", "resize"]) {
    await drag(page, clock, 81, 33);
    assert.ok(await page.locator(".widget-shell.is-active").count(), action);
    if (action === "escape") await page.keyboard.press("Escape");
    else if (action === "blur") await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    else if (action === "resize") await page.setViewportSize({ width: 920, height: 670 });
    else await page.locator(clock).evaluate((el, type) => {
      if (type === "lostpointercapture") el.releasePointerCapture(window.lastPointer);
      else el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: window.lastPointer }));
    }, action);
    await page.mouse.move(252, 245);
    await page.mouse.up();
    await frames(page);
    assert.equal(await page.locator(".widget-shell.is-active, .drop-placeholder").count(), 0, action);
    assert.equal(await savedState(page), original, action);
  }
});

test("corrupted preferences remain available for recovery", async (t) => {
  const { page } = await dashboard(t, { saved: "{broken" });
  assert.equal(await savedState(page), "{broken");
});

test("setup has named controls and keyboard accessible navigation", async t => {
  const { page } = await dashboard(t, { setup: true, width: 390, height: 844 });
  for (let step = 0; step < 3; step++) {
    const report = await new AxeBuilder({ page }).include(".onboarding-panel").withTags(["wcag2a", "wcag2aa"]).analyze();
    assert.deepEqual(report.violations.map(v => [v.id, v.nodes[0].target]), []);
    await page.click(".onboarding-next");
  }
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 810 });
    await frames(page);
    await reveal(page);
    if (!await page.locator(".edit-toolbar").count()) await page.click(".edit-toggle");
    const invalid = await page.locator(".layout-controls button, .widget-shell").evaluateAll(elements => elements.flatMap(el => {
      const b = el.getBoundingClientRect();
      return b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1 ? [el.className] : [];
    }));
    assert.deepEqual(invalid, []);
  }
});

for (const lang of ["en", "ko"]) {
  test(`all widgets and clock/timer styles fit their containers (${lang})`, async t => {
    const fixtures = types.map(type => ({ type, id: type }));
    for (const style of ["digital-focus", "digital-led", "digital-split", "digital-minimal", "analog-classic", "analog-arc", "analog-orbit", "analog-sector"]) {
      fixtures.push({ type: "timer", id: "timer--" + style, timerStyle: "timer-" + style, timerOptions: { mode: "pomodoro" } });
    }
    for (const theme of ["classic", "midnight", "ivory", "forest", "solar", "neon", "studio", "ocean", "rose", "mono"]) {
      fixtures.push({ type: "clock", id: "clock--" + theme, clockTheme: "analog-" + theme });
    }
    for (const theme of ["clean", "midnight", "terminal", "flip", "ivory", "neon", "glass", "amber", "mono", "aurora"]) {
      fixtures.push({ type: "digitalClock", id: "digitalClock--" + theme, clockTheme: "digital-" + theme });
    }
    const { page } = await dashboard(t, { lang, saved: JSON.stringify({ instances: fixtures }) });
    await page.waitForSelector('[data-widget-id="digitalClock--aurora"]', { state: "attached" });
    await page.waitForSelector(".weather-temperature");
    assert.equal(await page.locator(".widget-shell").count(), fixtures.length);
    assert.equal(await page.locator('[data-widget-id^="timer--"] .timer-mode-pomodoro').count(), 8);
    const violations = await page.evaluate(() => {
      const errors = [];
      const shells = Array.from(document.querySelectorAll(".widget-shell"));
      const sizes = [
        [56,56], [64,64], [72,72], [78,78], [84,84], [98,98], [115,115], [126,126], [138,138], [160,160], [175,175], [196,196],
        [256,98], [320,116], [232,146], [132,272], [188,235], [336,219], [450,178], [512,288],
      ];
      const wide = ["weather", "music", "network", "worldClock"];
      const edges = [[64,82], [119.5,80.2], [151,151], [133.4,171], [146,187], [199,199], [232,232]];
      for (const size of [...sizes, ...edges]) {
        const [w, h] = size;
        for (const shell of shells) {
          shell.style.width = (wide.includes(shell.dataset.widgetType) && (w < 121 || (w < 200 && w === h && !edges.includes(size))) ? 2*w + 12 : w) + "px";
          shell.style.height = h + "px";
          shell.style.transform = "none";
        }
        for (const shell of shells) {
          const frame = shell.getBoundingClientRect();
          const fail = (issue) => errors.push([shell.dataset.widgetId, frame.width, h, issue]);
          for (const node of shell.querySelectorAll(".gauge-ring,.device-ring,.temperature-gauge,.world-analog-face")) {
            const rect = node.getBoundingClientRect();
            if (Math.abs(rect.width - rect.height) > 1) fail("unsquare " + node.className);
          }
          for (const node of shell.querySelectorAll(".widget-card button,.temperature-values b,.network-rates strong,.network-widget footer,.stock-price,.world-digital-time,.gauge-ring,.timer-small-readout,.timer-face,.digital-face,.hourly-forecast,.music-timeline,.device-gauge-footer,.value-list,.legend-list")) {
            if (!node.getClientRects().length) continue;
            const box = node.getBoundingClientRect();
            if (box.left < frame.left-1 || box.right > frame.right+1 || box.top < frame.top-1 || box.bottom > frame.bottom+1) fail("clipped " + node.className);
            if (node.matches("button") && Math.min(box.width, box.height) < 23.9) fail("small button");
            if (node.matches(".temperature-values b,.network-rates strong,.stock-price") && node.scrollWidth > node.clientWidth+1) fail("truncated metric");
          }
          for (const pair of [
            [".temperature-gauge",".temperature-values"], [".temperature-gauge","header"],
            [".stock-subheading",".stock-chart"], [".stock-chart",".stock-price"],
            [".gauge-ring",".value-list,.legend-list"], [".network-widget footer",".network-rates"],
            [".timer-controls",".timer-face"], [".timer-controls",".timer-small-readout"],
            [".music-progress",".music-controls"], [".hourly-forecast",".weather-current"],
          ]) {
            const [a, b] = pair.map(selector => shell.querySelector(selector)?.getBoundingClientRect());
            if (a && b && Math.min(a.right,b.right) - Math.max(a.left,b.left) > 1 &&
                Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > 1) fail("overlap " + pair.join(","));
          }
        }
      }
      return errors;
    });
    assert.deepEqual(violations, [], JSON.stringify(violations.slice(0, 20)));
  });
}

test("keyboard changes persist, while inner controls keep their own key bindings", async t => {
  const { page } = await dashboard(t);
  const original = await savedState(page);
  await reveal(page);
  await page.click(".edit-toggle");
  await page.locator(clock).focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await frames(page);
  const saved = await savedState(page);
  assert.notEqual(saved, original);
  await page.locator(clock + " .pin-widget-button").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await savedState(page), saved);
  await page.reload();
  await frames(page);
  assert.equal(await savedState(page), saved);
});

test("a pending hold is cancelled on resize and a completed hold enters edit mode without moving", async t => {
  const { page } = await dashboard(t);
  const before = await savedState(page);
  await drag(page, clock, 1, 0);
  await page.setViewportSize({ width: 900, height: 720 });
  await page.waitForTimeout(1100);
  await page.mouse.up();
  assert.equal(await page.locator(".edit-toolbar, .is-long-pressing").count(), 0);
  await drag(page, clock, 0, 0);
  await page.waitForSelector(".edit-toolbar");
  await page.mouse.up();
  await frames(page);
  assert.equal(await savedState(page), before);
});

test("arrow keys preview clock styles and Escape discards the draft", async t => {
  const { page } = await dashboard(t);
  const before = await savedState(page);
  await page.locator(clock).click({ button: "right" });
  await page.getByRole("menuitem").nth(1).click();
  const selected = page.getByRole("radio", { checked: true });
  const initial = await selected.innerText();
  await selected.focus();
  await page.keyboard.press("ArrowRight");
  assert.notEqual(await selected.innerText(), initial);
  assert.ok(await selected.evaluate(el => el === document.activeElement));
  await page.keyboard.press("Escape");
  await frames(page);
  assert.equal(await savedState(page), before);
});

test("duplicate widgets share system and weather requests, and hidden windows stop polling", async t => {
  const saved = JSON.stringify({ instances: ["weather", "weather--2", "cpu", "ram"].map(id => ({ id, type: id.split("--")[0] })) });
  const { page, calls } = await dashboard(t, { saved, preview: false });
  await page.waitForFunction(() => document.querySelectorAll(".weather-temperature").length === 2);
  const hide = hidden => page.evaluate(value => {
    Object.defineProperty(document, "hidden", { value, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
  await hide(true);
  const count = calls.length;
  assert.equal(calls.filter(path => path === "/api/weather").length, 1);
  assert.equal(calls.filter(path => path === "/api/status").length, 1);
  await page.waitForTimeout(1200);
  assert.equal(calls.length, count);
  const refreshed = page.waitForRequest(request => new URL(request.url()).pathname === "/api/status");
  await hide(false);
  const url = new URL((await refreshed).url());
  assert.deepEqual(Object.fromEntries(url.searchParams), { system: "1", music: "0", devices: "0", metrics: "cpu,memory" });
  assert.equal(calls.filter(path => path === "/api/weather").length, 1);
});

test("sensor readings update independently and omitted native values stay unavailable", async t => {
  const ids = ["cpu", "cpu--2", "gpu", "temperature", "battery", "music"];
  const saved = JSON.stringify({ instances: ids.map(id => ({ id, type: id.split("--")[0] })) });
  let usage = 35;
  const { page } = await dashboard(t, { saved, preview: false, statusSample: () => ({
    timestamp: Date.now(), host: { name: "Test", model: "Mac" },
    cpu: { usage, systemUsage: 5, userUsage: usage - 5, cores: 8, loadAverage: 1 },
    memory: {}, storage: {}, network: {}, bluetooth: [],
    gpu: { model: "GPU" }, battery: { charging: false }, temperature: { thermalState: "unknown" },
    nowPlaying: { available: false, playing: false, updatedAt: Date.now() },
  }) });
  await page.waitForFunction(() => document.querySelector(".cpu-widget .gauge-center strong")?.textContent === "35%");
  assert.deepEqual(await page.locator(".gpu-widget .value-list b, .temperature-values b").allTextContents(), ["—", "—", "—", "—"]);
  assert.equal(await page.locator(".battery-widget .gauge-center strong").textContent(), "—");
  usage = 62;
  await page.evaluate(() => window.dispatchEvent(new Event("dashboard-status-refresh")));
  await page.waitForFunction(() => [...document.querySelectorAll(".cpu-widget .gauge-center strong")].every(el => el.textContent === "62%"));
  assert.deepEqual(await page.locator(".cpu-widget .gauge-center strong").allTextContents(), ["62%", "62%"]);
  assert.ok(!(await page.locator(".widget-canvas").innerText()).includes("NaN"));
});

test("a crowded dashboard can enlarge a widget without replacing it or writing its layout", async t => {
  const instances = types.map(type => ({ id: type, type }));
  const { page } = await dashboard(t, { width: 740, height: 558, saved: JSON.stringify({ instances }) });
  const before = await savedState(page);
  const timer = page.locator('[data-widget-id="timer"]');
  const toggle = timer.locator(".widget-expand");
  const original = await timer.boundingBox();
  assert.ok(original.height < 80);
  await timer.evaluate(el => { window.originalTimer = el.querySelector(".timer-widget"); });
  await timer.hover();
  await toggle.click();
  await frames(page);
  assert.ok((await timer.boundingBox()).height >= 250);
  assert.equal(await timer.locator(".timer-controls button:visible").count(), 3);
  await timer.locator(".timer-alarm-control").click();
  await page.waitForSelector(".timer-alarm-popover");
  await page.keyboard.press("Escape");
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  await frames(page);
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  assert.deepEqual(await timer.boundingBox(), original);
  assert.ok(await timer.evaluate(el => window.originalTimer === el.querySelector(".timer-widget")));
  assert.equal(await savedState(page), before);
});

test("v4 layouts migrate without replacing the old preferences", async t => {
  const position = { id: "clock", x: 5, y: 2, w: 8, h: 7 };
  for (const value of [[position], { layouts: { wide: [position] } }]) {
    const layoutV4 = JSON.stringify(value);
    const { page } = await dashboard(t, { layoutV4, onboardingComplete: false });
    const stored = JSON.parse(await savedState(page));
    assert.deepEqual(stored.layouts.wide.find(item => item.id === "clock"), position);
    assert.equal(await page.evaluate(() => localStorage.getItem("my-dashboard.widget-layout.v4")), layoutV4);
  }
});

test("an existing dashboard skips first-run setup and retains the v5 layout", async t => {
  const clock = { id: "clock", type: "clock", name: "Desk clock" };
  const position = { id: "clock", x: 6, y: 3, w: 10, h: 9 };
  const legacy = JSON.stringify({ instances: [clock], layouts: { wide: [position] }, canvasSpacing: { wide: { left: 7 } } });
  const { page } = await dashboard(t, { legacy, onboardingComplete: false });
  assert.equal(await page.locator(".onboarding-panel").count(), 0);
  const saved = JSON.parse(await savedState(page));
  assert.deepEqual(saved.layouts.wide, [position]);
  assert.equal(saved.canvasSpacing.wide.left, 7);
  assert.equal(saved.instances[0].name, clock.name);
  assert.equal(await page.evaluate(() => localStorage.getItem("my-dashboard.widgets.v5")), legacy);
});

test("a partly unreadable dashboard never silently overwrites unknown records", async t => {
  const saved = JSON.stringify({ instances: [{ type: "clock", id: "clock" }, { type: "photo", id: "photo" }, { type: "unknown", id: "future--1" }] });
  const { page } = await dashboard(t, { saved });
  await page.waitForSelector(clock);
  await page.waitForSelector(".storage-warning");
  await page.locator('[data-widget-id="photo"]').click({ button: "right" });
  await page.getByRole("menuitem").first().click();
  await page.locator(".photo-settings input[type=file]").setInputFiles({
    name: "sample.png", mimeType: "image/png", buffer: await readFile(new URL("../public/favicon.png", import.meta.url)),
  });
  await page.waitForSelector(".drawer-widget-preview img");
  await page.locator(".drawer-actions .primary").click();
  await page.waitForSelector(".photo-picker-error");
  await page.keyboard.press("Escape");
  await page.reload();
  await page.waitForSelector(".storage-warning");
  await frames(page);
  assert.equal(await page.locator('[data-widget-id="photo"] img').count(), 0);
  assert.equal(await savedState(page), saved);
});

test("cancelling a slow photo import cannot populate the next widget", async t => {
  const saved = JSON.stringify({ instances: ["photo", "photo--2"].map(id => ({ id, type: "photo" })) });
  const { page } = await dashboard(t, { saved });
  const openPhoto = async id => {
    await page.locator('[data-widget-id="' + id + '"]').click({ button: "right" });
    await page.getByRole("menuitem").first().click();
    await page.waitForSelector(".photo-settings");
  };
  await page.evaluate(() => {
    const NativeImage = window.Image;
    window.Image = class extends NativeImage {
      set src(value) { window.completeLoad = () => { super.src = value; }; }
    };
  });
  await openPhoto("photo");
  await page.locator('.photo-settings input[type=file]').setInputFiles({
    name: "one.png", mimeType: "image/png", buffer: await readFile(new URL("../public/favicon.png", import.meta.url)),
  });
  await page.waitForFunction(() => Boolean(window.completeLoad));
  const blocked = await page.locator(".drawer-actions .primary").isDisabled();
  await page.keyboard.press("Escape");
  await openPhoto("photo--2");
  await page.evaluate(() => window.completeLoad());
  await page.waitForFunction(() => !document.querySelector(".photo-settings input[type=file]").disabled);
  await frames(page);
  assert.equal(await page.locator(".photo-remove-button").count(), 0);
  assert.equal(blocked, true);
  await page.keyboard.press("Escape");
  assert.equal(JSON.parse(await savedState(page)).instances[1].photoOptions.fileName, undefined);
});

test("a local photo survives reload and can be removed without leaving a stale asset", async t => {
  const saved = JSON.stringify({ instances: [{ id: "photo", type: "photo" }] });
  const { page } = await dashboard(t, { saved, preview: false });
  const card = page.locator('[data-widget-id="photo"]');
  const edit = async () => {
    await card.click({ button: "right" });
    await page.getByRole("menuitem").first().click();
  };
  await edit();
  await page.locator(".photo-settings input[type=file]").setInputFiles({
    name: "sample.png", mimeType: "image/png", buffer: await readFile(new URL("../public/favicon.png", import.meta.url)),
  });
  await page.waitForSelector(".drawer-widget-preview img");
  await page.locator(".drawer-actions .primary").click();
  await card.locator("img").waitFor();
  await page.reload();
  await card.locator("img").waitFor();
  assert.equal(await card.locator("img").getAttribute("alt"), "sample.png");
  await edit();
  await page.locator(".photo-remove-button").click();
  await page.locator(".drawer-actions .primary").click();
  await card.locator(".photo-empty").waitFor();
  await page.reload();
  await card.locator(".photo-empty").waitFor();
  await frames(page);
  assert.equal(await card.locator("img").count(), 0);
  assert.equal(JSON.parse(await savedState(page)).instances[0].photoOptions.fileName, undefined);
});

for (const lang of ["en", "ko"]) {
  test(`a keyboard-set focus alert still fires with the dashboard hidden (${lang})`, async t => {
    const saved = JSON.stringify({ instances: [{ id: "timer", type: "timer", timerOptions: { mode: "pomodoro", alarmBehavior: "flashOnly" } }] });
    const { page } = await dashboard(t, { saved, preview: false, lang });
    const trigger = page.locator(".timer-alarm-control");
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.locator(".timer-alarm-popover");
    await menu.waitFor();
    await frames(page);
    assert.equal(await menu.locator("header button:focus").count(), 1);
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter");
    const form = menu.locator("form");
    await form.locator("input").fill("1");
    assert.deepEqual(await form.locator("option").allTextContents(), lang === "ko" ? ["시간", "분", "초"] : ["hr", "min", "sec"]);
    await form.locator("select").selectOption("sec");
    await form.locator("button").click();
    await menu.waitFor({ state: "hidden" });
    assert.equal(await trigger.evaluate(el => document.activeElement === el), true);
    await page.locator(".timer-primary-control").click();
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForSelector(".timer-alarm-control.is-ringing");
    await trigger.click();
    assert.equal(await page.locator(".timer-alarm-live").count(), 0);
  });
}
