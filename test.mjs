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
    return checks;
  });
  console.log(result);
  assert(Object.values(result).every(Boolean));
} finally {
  await browser.close();
  server.httpServer.close();
}
