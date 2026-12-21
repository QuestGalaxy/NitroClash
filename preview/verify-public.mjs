import assert from "node:assert/strict";
import { chromium } from "playwright";
import sharp from "sharp";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
const folder = "../design/playtest/public";
await mkdir(folder, { recursive: true });
const server = await preview({
  build: { outDir: "dist-public" },
  preview: { host: "127.0.0.1", port: 0 },
});
// Measure the visible vehicle silhouette without the scene artwork or menu.
async function checkShowroom(page) {
  const plate = await page.locator("#workshop").boundingBox();
  const dock = await page.locator(".bottom").boundingBox();
  const panel = await page.locator(".panel").boundingBox();
  const { width, height } = page.viewportSize();
  const png = await page.screenshot({
    omitBackground: true,
    scale: "css",
    style:
      "body {background: transparent!important} .backdrop, #screen {visibility:hidden}",
  });
  const pixels = await sharp(png)
    .ensureAlpha()
    .extractChannel("alpha")
    .raw()
    .toBuffer();
  let left = width,
    right = 0,
    bottom = 0;
  for (let i = 0; i < pixels.length; i++) {
    if (pixels[i] < 245) continue;
    left = Math.min(left, i % width);
    right = Math.max(right, i % width);
    bottom = Math.floor(i / width);
  }
  const center = plate.x + plate.width * 0.35;
  const depth = (bottom - plate.y) / plate.height;
  console.log({ width, left, right, bottom, center, depth });
  assert.ok(left > 0 && right < width - 1 && left < right);
  assert.ok(Math.abs((left + right) / 2 - center) < width * 0.07);
  assert.ok(depth > 0.74 && depth < 0.95, "Vehicle must sit on platform");
  assert.ok(bottom < dock.y, "Navigation must clear the vehicle");
  assert.ok(dock.y + dock.height <= panel.y || dock.x + dock.width <= panel.x);
  assert.ok(
    await page
      .locator(".panel")
      .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
  );
}
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    args: ["--enable-unsafe-swiftshader"],
  });
  const root = server.resolvedUrls.local[0];
  for (const [width, height, mode] of [
    [320, 568, "pure"],
    [390, 844, "race"],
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
      mode === "pure"
        ? /PURE RACE/i
        : mode === "race"
          ? /COMBAT RACE/i
          : /DUST CITY/i,
    );
    assert.equal(await p.locator("[data-action=lan]").count(), 0);
    await p.waitForTimeout(500);
    await checkShowroom(p);
    await p.locator("[data-action=garage]").click();
    await p.locator("[data-action=inspect]").click();
    await p.waitForTimeout(550);
    assert.equal(
      await p.locator("[data-action=inspect]").getAttribute("aria-pressed"),
      "true",
    );
    await checkShowroom(p);
    await p.screenshot({ path: folder + "/garage-" + width + ".png" });
    await p.locator("[data-action=home]").click();
    await p.locator("[data-action=play]").click();
    await p.waitForFunction(() =>
      /^[1-9]/.test(document.querySelector("#speed").textContent),
    );
    await p.screenshot({ path: folder + "/game-" + width + ".png" });
    assert.equal(await p.locator("#weapon").isVisible(), mode !== "pure");
    assert.equal(
      await p.locator("[data-code=KeyF]").isVisible(),
      mode !== "pure",
    );
    if (mode !== "pure") assert.ok(await p.locator("#weapon").isDisabled());
    await p.locator("#pause").click();
    await p.locator("[data-action=hand]").click();
    await p.locator("[data-action=graphics]").click();
    await p.locator("[data-action=resume]").click();
    await p.waitForTimeout(380);
    const stick = await p.locator("#steering").boundingBox();
    const buttons = await p.locator(".drive.right").boundingBox();
    assert.ok(
      stick.x > buttons.x + buttons.width,
      "Mirrored touch controls must stay separate",
    );
    await p.locator("#pause").click();
    assert.match(
      await p.locator("[data-action=graphics]").textContent(),
      /Ultra/,
    );
    await p.locator("[data-action=hand]").click();
    await p.locator("[data-action=home]").click();
    if (width === 390 && mode === "race") {
      await p.setViewportSize({ width: height, height: width });
      await p.waitForFunction(
        () =>
          innerWidth === 844 &&
          Math.abs((window.visualViewport?.scale ?? 1) - 1) < 0.01,
        null,
        { timeout: 5000 },
      );
      await p.locator("[data-action=shop]").tap();
      await p.locator("[data-action=career]").tap();
      assert.equal(await p.locator(".licence span").count(), 12);
      await p.locator("[data-action=shop]").tap();
      await p.locator("[data-action=home]").tap();
    }
    assert.deepEqual(errors, []);
    console.log("PASS", width, height, mode);
    await p.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
