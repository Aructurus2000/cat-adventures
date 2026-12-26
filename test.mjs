import { preview } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0] + "?test");
  await page.waitForFunction(() => window.lab);
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.lab.body.translation().z < 4.6);
  await page.keyboard.up("w");
  const result = await page.evaluate(() => {
    const { reset, advance, body, state } = window.lab;
    const press = (code) =>
      dispatchEvent(new KeyboardEvent("keydown", { code }));
    const ticks = (n) => {
      while (n--) advance(1 / 60);
    };
    const start = (x, z) => {
      reset();
      body.setTranslation({ x, y: 0.36, z }, true);
      ticks(20);
    };
    const checks = {};
    for (const rate of [30, 60, 120]) {
      start(0, 5);
      press("Space");
      let peak = 0;
      for (let i = 0; i < rate; i++) {
        advance(1 / rate);
        peak = Math.max(peak, body.translation().y);
      }
      checks[rate] = peak > 1.18 && peak < 1.22 && state();
    }
    start(-3, 1);
    press("KeyW");
    ticks(90);
    checks.wall = Math.abs(body.translation().z + 1.49) < 0.03;
    start(0, 1.65);
    press("KeyW");
    ticks(110);
    checks.steps = body.translation().y > 1.28;
    reset();
    checks.reset = body.translation().z === 5;
    const { available, flying, props } = window.lab;
    start(0, 5);
    press("KeyE");
    ticks(4);
    checks.distance = !flying() && !available();
    start(-3, -0.3);
    press("KeyE");
    ticks(4);
    checks.high = !flying() && !available();
    start(-2, 3.6);
    checks.marker = available();
    press("KeyE");
    ticks(10);
    checks.arc = flying() && body.translation().y > 1;
    reset();
    ticks(15);
    checks.cancel = !flying() && body.translation().z === 5;
    start(-2, 3.6);
    press("KeyE");
    ticks(48);
    checks.landing = state() && Math.abs(body.translation().y - 1.18) < 0.03;
    start(-2, 3.6);
    press("KeyE");
    ticks(8);
    props[0].b.setTranslation({ x: -2, y: 1.67, z: 2.7 }, true);
    ticks(8);
    checks.interrupt = !flying();
    const { mode, contact } = window.lab;
    start(5, 3.45);
    press("KeyE");
    ticks(26);
    checks.hang = mode() === "хват";
    ticks(14);
    checks.pull = mode() === "подъём";
    ticks(40);
    checks.shelf = state() && body.translation().y > 1.97;
    start(5, 4.6);
    press("KeyE");
    ticks(4);
    checks.outOfReach = !flying();
    start(5, 3.45);
    press("KeyE");
    ticks(26);
    reset();
    ticks(5);
    checks.resetHang = !flying() && state();
    start(-5, 2.8);
    press("KeyQ");
    press("KeyW");
    ticks(40);
    checks.tree = mode() === "лазанье" && body.translation().y > 1;
    press("KeyQ");
    ticks(45);
    checks.release = state() && body.translation().y < 0.4;
    start(-5, 2.8);
    press("KeyQ");
    press("KeyW");
    ticks(95);
    dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));
    ticks(52);
    checks.branch = state() && body.translation().y > 2.8;
    start(-5, 2.8);
    press("KeyQ");
    ticks(15);
    reset();
    ticks(10);
    checks.resetTree = state() && body.translation().z === 5;
    start(-3, -1.3);
    press("KeyW");
    press("Space");
    ticks(10);
    checks.contact = contact();
    press("KeyQ");
    ticks(6);
    checks.kick = mode() === "отскок" && body.translation().z > -1.2;
    ticks(12);
    const before = body.translation().y;
    press("KeyQ");
    ticks(5);
    checks.once = body.translation().y - before < 0.19;
    reset();
    ticks(10);
    checks.resetKick = state() && body.translation().z === 5;
    return checks;
  });
  await page.mouse.move(500, 300);
  await page.mouse.down();
  await page.mouse.move(710, 350, { steps: 5 });
  await page.mouse.up();
  await page.waitForFunction(() => Math.abs(window.lab.view().yaw) > 1);
  await page.keyboard.press("r");
  await page.evaluate(() => {
    window.lab.body.setTranslation({ x: -3, y: 0.36, z: -3 }, true);
  });
  await page.waitForFunction(() => window.lab.view().boom < 1.5, null, {
    timeout: 3000,
  });
  console.log(await page.evaluate(() => window.lab.view()), result);
  assert(Object.values(result).every(Boolean));
} finally {
  await browser.close();
  server.httpServer.close();
}
