// Run after build:local. A single browser alternates builds to reduce thermal bias.
// All assets and measurements are local. No installed app or live services are used.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const builds = process.argv.slice(2);
if (!builds.length) builds.push("local-dist");
const rounds = Number(process.env.ROUNDS ?? 3);
const types = "clock digitalClock date stock weather music cpu gpu ram battery devices temperature network worldClock photo storage timer".split(" ");
const origin = "http://127.0.0.1:49231";
const browser = await chromium.launch({ channel: process.env.UI_CHANNEL ?? "chrome" });

async function measure(build, run) {
  const page = await browser.newPage({ viewport: { width: 1512, height: 982 }, serviceWorkers: "block" });
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  await page.route("**/*", async route => {
    const { origin: host, pathname } = new URL(route.request().url());
    const path = pathname === "/" ? "/index.html" : pathname;
    if (host !== origin || !/^\/(assets\/)?[\w.-]+\.(html|js|css|png)$/.test(path)) {
      errors.push(path);
      return route.abort();
    }
    const contentType = { html: "text/html", js: "application/javascript", css: "text/css", png: "image/png" }[path.split(".").pop()];
    return route.fulfill({ contentType, body: await readFile(resolve(build, "." + path)) });
  });
  await page.addInitScript(types => {
    const instances = types.map(type => ({ id: type, type }));
    localStorage.setItem("my-dashboard.onboarding.v1", "complete");
    localStorage.setItem("my-dashboard.widgets.v6", JSON.stringify({ instances }));
    const time = Array.from({ length: 6 }, (_, i) => new Date(Date.now() + i * 3600000).toISOString());
    window.samples = 0;
    window.fetch = async url => {
      const path = new URL(url, location.href).pathname;
      if (path === "/api/weather") return Response.json({
        current: { temperature_2m: 17, weather_code: 1 },
        hourly: { time, temperature_2m: [17,18,19,19,20,19], weather_code: [1,0,3,2,1,1] },
      });
      if (path === "/api/stocks") return Response.json([{
        symbol: "KOSPI.KS", name: "KOSPI", price: 2457.67, change: -30.43, changePercent: -1.24, history: [2,4,3,6,2],
      }]);
      if (path !== "/api/status") throw new Error("Unexpected request");
      // A new playback position every second and a new CPU reading every other sample.
      const n = window.samples++;
      return Response.json({
        timestamp: Math.floor(n / 2), host: { name: "Mac", model: "Test" },
        cpu: { usage: 15 + Math.floor(n / 2) % 30, systemUsage: 7, userUsage: 8, cores: 10, loadAverage: 2 },
        gpu: { usage: 11, renderUsage: 5, tilerUsage: 3, model: "GPU" },
        memory: { usage: 50, usedBytes: 8e9, totalBytes: 16e9, appBytes: 5e9, wiredBytes: 2e9, compressedBytes: 1e9, pressureLevel: 1, swapUsedBytes: 0 },
        temperature: { cpuCelsius: 48, gpuCelsius: 51, thermalState: "nominal" },
        battery: { percentage: 78, charging: false },
        network: { connected: true, interfaceName: "en0", localAddress: "192.0.2.1", downloadBytesPerSecond: 210000, uploadBytesPerSecond: 1600, totalReceivedBytes: 6e9, totalSentBytes: 3e9 },
        storage: { usedBytes: 300e9, totalBytes: 500e9, freeBytes: 200e9, usage: 60 },
        bluetooth: [{ id: "mouse", name: "Wireless Mouse", connected: true, battery: 80 }],
        nowPlaying: { available: true, playing: true, title: "Daybreak", artist: "Sample", album: "Album", duration: 600, elapsedTime: n + 5, updatedAt: Date.now(), app: "Music" },
      });
    };
  }, types);
  const client = await page.context().newCDPSession(page);
  await client.send("Performance.enable");
  async function read() {
    const { metrics } = await client.send("Performance.getMetrics");
    return Object.fromEntries(metrics.map(({ name, value }) => [name, value]));
  }
  await page.goto(origin);
  await page.waitForFunction(() => document.querySelectorAll(".widget-shell").length === 17 && window.samples > 2);
  await page.waitForTimeout(800);
  for (const scenario of ["visible", "refresh"]) {
    await client.send("HeapProfiler.collectGarbage");
    const count = await page.evaluate(() => window.samples);
    const start = await read();
    if (scenario === "visible") await page.waitForTimeout(12000);
    else await page.evaluate(async () => {
      for (let i = 0; i < 120; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        dispatchEvent(new Event("dashboard-status-refresh"));
      }
      await new Promise(resolve => requestAnimationFrame(resolve));
    });
    const end = await read();
    const samples = await page.evaluate(() => window.samples) - count;
    await client.send("HeapProfiler.collectGarbage");
    const heap = (await read()).JSHeapUsedSize;
    const ms = key => Math.round((end[key] - start[key]) * 10000) / 10;
    assert.deepEqual(errors, []);
    assert.ok(samples >= (scenario === "visible" ? 11 : 119));
    console.log(JSON.stringify({ build, run, scenario, samples, taskMs: ms("TaskDuration"), scriptMs: ms("ScriptDuration"),
      layoutMs: ms("LayoutDuration"), heapKiB: Math.round(heap / 1024) }));
  }
  await page.close();
}

try {
  for (let i = 1; i <= rounds; i++) {
    for (const build of builds) await measure(build, i);
    builds.reverse();
  }
} finally {
  await browser.close();
}
