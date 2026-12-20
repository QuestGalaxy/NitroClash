import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const folder = "../design/playtest";
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
  });
  p.on("pageerror", console.error);
  await p.goto(process.env.PREVIEW_URL || "http://127.0.0.1:4187");
  const click = (a) =>
    p
      .locator("[data-action=" + a + "]")
      .first()
      .tap();
  await click("deathmatch");
  await click("lan");
  await click("start");
  await p.locator("#hud").waitFor({ state: "visible" });
  await p.keyboard.down("KeyF");
  await p
    .getByRole("button", { name: "Continue" })
    .waitFor({ timeout: 170000 });
  await p.keyboard.up("KeyF");
  await p.waitForTimeout(820);
  await p.screenshot({ path: folder + "/results.png" });
  await click("home");
  const coins = () => p.locator(".actions .slab").first().innerText();
  const balance = Number(await coins());
  assert.ok(balance >= 200);
  await p.reload();
  await p.locator("[data-action=play]").waitFor();
  assert.equal(Number(await coins()), balance);
  if (balance >= 400) {
    await click("garage");
    await click("upgrade");
    assert.equal(Number(await coins()), balance - 400);
  }
  console.log("OK results and persisted coins", balance);
} finally {
  await browser.close();
}
