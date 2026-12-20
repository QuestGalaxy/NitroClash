import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const folder = "../design/playtest";
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
const url = process.env.PREVIEW_URL || "http://127.0.0.1:4187/";
async function open(width, height) {
  const p = await browser.newPage({
    viewport: { width, height },
    hasTouch: true,
  });
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 500));
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.goto(url);
  await p.locator("[data-action=play]").waitFor();
  return p;
}
const tap = (p, a) =>
  p
    .locator("[data-action=" + a + "]")
    .first()
    .tap({ timeout: 15000 });
const shot = async (p, n) => {
  await p.waitForTimeout(500);
  await p.screenshot({ path: folder + "/" + n + ".png" });
};
try {
  const p = await open(1024, 512);
  await shot(p, "menu");
  await tap(p, "garage");
  await tap(p, "inspect");
  assert.equal(
    await p.locator("[data-action=inspect]").getAttribute("aria-pressed"),
    "true",
  );
  await shot(p, "inspect");
  await tap(p, "inspect");
  await tap(p, "kits");
  await tap(p, "kit1");
  await tap(p, "paint1");
  await tap(p, "rotate");
  await shot(p, "garage");
  await tap(p, "paint0");
  await tap(p, "kits");
  await tap(p, "kit0");
  await tap(p, "home");
  await tap(p, "play");
  await p.locator("#notice.counting").waitFor({ state: "visible" });
  await shot(p, "grid");
  assert.equal(await p.locator("#gridTitle").textContent(), "SKULL PASS");
  await p.waitForFunction(() =>
    document.querySelector("#speed").textContent.match(/^[1-9]/),
  );
  await p.waitForFunction(
    () => !document.querySelector("#notice").textContent.includes("GO!"),
  );
  await p.keyboard.down("Space");
  await p.keyboard.down("KeyF");
  await shot(p, "race");
  await p.keyboard.up("Space");
  await p.keyboard.down("ShiftLeft");
  const pad = p.locator("#steering"),
    rect = await pad.boundingBox();
  const touch = await p.context().newCDPSession(p);
  const dispatch = (type, ...touchPoints) =>
    touch.send("Input.dispatchTouchEvent", { type, touchPoints });
  const finger = (offset) => ({
    id: 1,
    x: rect.x + rect.width * (0.5 + offset),
    y: rect.y + rect.height / 2,
  });
  const axis = async () => Number(await pad.getAttribute("aria-valuenow"));
  await dispatch("touchStart", finger(0));
  assert.equal(await axis(), 0);
  await dispatch("touchMove", finger(-0.16));
  await p.locator('#steering[aria-valuenow^="-"]').waitFor({ timeout: 4500 });
  assert.ok((await axis()) < -20 && (await axis()) > -50);
  const fire = await p.locator('[data-code="KeyF"]').boundingBox();
  const second = {
    id: 2,
    x: fire.x + fire.width / 2,
    y: fire.y + fire.height / 2,
  };
  await dispatch("touchStart", finger(-0.16), second);
  await dispatch("touchMove", finger(0.7), second);
  await p.locator('#steering[aria-valuenow="100"]').waitFor({ timeout: 4500 });
  assert.equal(await axis(), 100);
  assert.ok(await p.locator('[data-code="KeyF"].down').count());
  await shot(p, "joystick");
  await dispatch("touchCancel");
  await p.locator('#steering[aria-valuenow="0"]').waitFor({ timeout: 4500 });
  assert.equal(await axis(), 0);
  await p.mouse.move(finger(0).x, finger(0).y);
  await p.mouse.down();
  await p.mouse.move(finger(-0.4).x, finger(0).y);
  assert.equal(await axis(), -100);
  await p.mouse.up();
  assert.equal(await axis(), 0);
  await p.keyboard.down("ArrowRight");
  await p.waitForFunction(() =>
    document.querySelector("#hud").classList.contains("drifting"),
  );
  await shot(p, "drift");
  await p.keyboard.up("ArrowRight");
  await p.keyboard.up("ShiftLeft");
  await p.keyboard.up("KeyF");
  await p.keyboard.press("Escape");
  await tap(p, "home");
  await tap(p, "deathmatch");
  await tap(p, "play");
  await p.waitForFunction(
    () => document.querySelector("#lap").textContent === "02:28",
  );
  await shot(p, "dust-city");
  await p.locator("#weapon").tap();
  for (const name of ["ROCKET", "MINE", "EMP"]) {
    await p.waitForFunction(
      (n) => document.querySelector("#weapon").textContent.startsWith(n),
      name,
    );
    await p.keyboard.down("KeyF");
    await p.waitForFunction(() =>
      /\d/.test(document.querySelector("#weapon").textContent),
    );
    await p.keyboard.up("KeyF");
    await p.keyboard.press("KeyQ");
  }
  await p.waitForFunction(() =>
    document.querySelector("#weapon").textContent.startsWith("GUN"),
  );
  await p.locator("#pause").tap();
  await tap(p, "home");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot(p, "portrait");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await tap(p, "garage");
  await tap(p, "inspect");
  await shot(p, "garage-portrait");
  for (const action of ["rotate", "inspect", "kits", "home"]) {
    const box = await p
      .locator("[data-action=" + action + "]")
      .first()
      .boundingBox();
    assert.ok(
      box &&
        box.x >= 0 &&
        box.y >= 0 &&
        box.x + box.width <= 391 &&
        box.y + box.height <= 845,
      action,
    );
  }
  await tap(p, "home");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.setViewportSize({ width: 812, height: 375 });
  await tap(p, "race");
  await tap(p, "lan");
  await p.locator("[data-action=start]").waitFor();
  const q = await open(740, 360);
  await tap(q, "lan");
  await p.getByText(/2 .*4 .*you are/i).waitFor();
  await shot(p, "squad");
  await tap(p, "start");
  await Promise.all(
    [p, q].map((s) =>
      s.waitForFunction(() =>
        document.querySelector("#speed").textContent.match(/^[1-9]/),
      ),
    ),
  );
  await q.close();
  await p.waitForTimeout(400);
  assert.ok(await p.locator("#hud").isVisible());
  await p.locator("#pause").tap();
  await tap(p, "home");
  assert.deepEqual(errors, []);
  console.log(
    "OK: garage, touch, keyboard, race, combat, pause, LAN host + guest + guest leave",
  );
} finally {
  await browser.close();
}
