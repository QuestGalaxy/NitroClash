import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
const folder = "../design/playtest/public";
await mkdir(folder, { recursive: true });
const server = await preview({
  build: { outDir: "dist-public" },
  preview: { host: "127.0.0.1", port: 0 },
});
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ["--enable-unsafe-swiftshader"],
  });
  const root = server.resolvedUrls.local[0];
  for (const [width, height, mode] of [
    [320, 568, "race"],
    [390, 844, "deathmatch"],
    [844, 390, "race"],
    [1280, 720, "race"],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 1000,
      isMobile: width < 1000,
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    const errors = [];
    p.on("pageerror", (error) => errors.push(error.message));
    p.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text().slice(0, 250));
    });
    p.on("response", (response) => {
      if (response.status() >= 400) errors.push(response.url());
    });
    await p.goto(root + "?mode=" + mode);
    await p.locator("[data-action=play]").waitFor({ timeout: 60000 });
    assert.match(
      await p.locator(".mode.selected").innerText(),
      mode === "race" ? /SKULL PASS/i : /DUST CITY/i,
    );
    assert.equal(await p.locator("[data-action=lan]").count(), 0);
    await p.locator("[data-action=garage]").click();
    await p.locator("[data-action=inspect]").click();
    await p.waitForTimeout(550);
    assert.equal(
      await p.locator("[data-action=inspect]").getAttribute("aria-pressed"),
      "true",
    );
    await p.screenshot({ path: folder + "/garage-" + width + ".png" });
    await p.locator("[data-action=home]").click();
    await p.locator("[data-action=play]").click();
    await p.waitForFunction(() =>
      /^[1-9]/.test(document.querySelector("#speed").textContent),
    );
    await p.screenshot({ path: folder + "/game-" + width + ".png" });
    await p.locator("#weapon").click();
    await p.waitForFunction(() =>
      document.querySelector("#weapon").textContent.includes("ROCKET"),
    );
    await p.locator("#pause").click();
    await p.locator("[data-action=home]").click();
    assert.deepEqual(errors, []);
    console.log("PASS", width, height, mode);
    await p.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
