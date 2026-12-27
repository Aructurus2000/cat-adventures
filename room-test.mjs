import assert from "node:assert/strict";
export async function playRoom(page) {
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto(new URL("?room&test", page.url()).href);
  await page.waitForFunction(() => window.lab, null, { timeout: 5000 });
  const route = await page.evaluate(() => {
    const { reset, advance, body } = window.lab;
    const log = [];
    function ticks(n) {
      while (n--) advance(1 / 60);
    }
    function record() {
      const { x, y, z } = body.translation();
      log.push(
        [x, y, z].map((a) => a.toFixed(2)).join(",") +
          " " +
          parseInt(document.querySelector("#tasks").textContent),
      );
    }
    function key(k, down) {
      dispatchEvent(
        new KeyboardEvent(down ? "keydown" : "keyup", { code: "Key" + k }),
      );
    }
    function tap(k) {
      key(k, true);
      ticks(2);
      key(k, false);
      ticks(65);
      record();
    }
    function walk(k, d) {
      const axis = "AD".includes(k) ? "x" : "z",
        sign = "DS".includes(k) ? 1 : -1;
      key(k, true);
      for (
        let i = 0;
        i < 220 && sign * (d - body.translation()[axis]) > 0.1;
        i++
      )
        ticks(1);
      key(k, false);
      ticks(25);
      record();
    }
    reset();
    ticks(1850);
    tap("F");
    for (const s of [1, -1]) {
      walk(s > 0 ? "D" : "A", 3.4 * s);
      walk("W", 3.4);
      tap(s > 0 ? "F" : "G");
      tap("F");
      walk("S", 5);
    }
    walk("D", 0);
    tap("E");
    tap("E");
    tap("E");
    walk("W", -2.7);
    tap("F");
    walk("D", 4.4);
    walk("W", -6.7);
    tap("E");
    return log;
  });
  assert.deepEqual(
    route.map((line) => Number(line.split(" ")[1])),
    [
      0, 0, 0, 10, 10, 10, 10, 10, 20, 20, 20, 20, 20, 20, 40, 40, 50, 50, 50,
      50,
    ],
  );
  assert(await page.locator("#ending").isVisible());
  await page.click("#again");
  assert.match(await page.innerText("#tasks"), /^0 /);
  await page.evaluate(() => {
    const { advance } = window.lab;
    // Wait for ground contact after spawning just above the rug.
    for (let j = 0; j < 20; j++) advance(1 / 60);
    for (let i = 0; i < 3; i++) {
      dispatchEvent(new KeyboardEvent("keydown", { code: "KeyE" }));
      advance(1 / 60);
      dispatchEvent(new KeyboardEvent("keyup", { code: "KeyE" }));
      for (let j = 0; j < 60; j++) advance(1 / 60);
    }
  });
  assert.match(await page.innerText("#tasks"), /^20 /);
  console.log("Room completion, scoring, replay and mouse-first route passed");
}
