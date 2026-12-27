import { playRoom } from "./room-test.mjs";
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
      dispatchEvent(new KeyboardEvent("keyup", { code: "Space" }));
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
    press("KeyW");
    ticks(40);
    checks.tree = mode() === "лазанье" && body.translation().y > 1;
    press("KeyQ");
    ticks(45);
    checks.release = state() && body.translation().y < 0.4;
    start(-5, 2.8);
    press("KeyW");
    ticks(101);
    dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));
    ticks(52);
    checks.branch = state() && body.translation().y > 2.8;
    start(-5, 2.8);
    press("KeyW");
    ticks(15);
    reset();
    ticks(10);
    checks.resetTree = state() && body.translation().z === 5;
    start(-3, -1.3);
    press("KeyW");
    press("Space");
    dispatchEvent(new KeyboardEvent("keyup", { code: "Space" }));
    ticks(10);
    checks.contact = contact();
    press("Space");
    dispatchEvent(new KeyboardEvent("keyup", { code: "Space" }));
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
    const up = (code) => dispatchEvent(new KeyboardEvent("keyup", { code }));
    start(-5, 2.8);
    press("KeyD");
    ticks(15);
    checks.passBy = state() && mode() !== "лазанье";
    start(-5, 3.3);
    press("KeyW");
    ticks(40);
    up("KeyW");
    ticks(40);
    checks.drop = state() && body.translation().y < 0.4;
    press("KeyW");
    ticks(20);
    checks.regrab = mode() === "лазанье";
    press("Space");
    dispatchEvent(new KeyboardEvent("keyup", { code: "Space" }));
    ticks(10);
    checks.treeKick = mode() === "отскок" && body.translation().z > 3.1;
    start(5, 3);
    press("KeyW");
    ticks(50);
    checks.walkGrab = mode() === "хват";
    start(5, 3);
    press("KeyW");
    press("Space");
    dispatchEvent(new KeyboardEvent("keyup", { code: "Space" }));
    ticks(26);
    checks.airGrab = flying();
    start(5, 2.14);
    press("KeyD");
    ticks(10);
    checks.passShelf = !flying();
    const push = (x, i) => {
      start(x, 4.95);
      ticks(70);
      press("KeyW");
      ticks(32);
      return 4 - props[i].b.translation().z;
    };
    const light = push(-1, 0),
      heavy = push(1, 1);
    checks.push = light > 0.2 && heavy >= 0 && heavy < light;
    start(5, 5.75);
    ticks(60);
    press("KeyF");
    ticks(45);
    checks.sweep =
      props[4].b.translation().y < 0.28 && props[4].b.translation().z < 4.5;
    start(5, 6.3);
    ticks(60);
    press("KeyF");
    ticks(20);
    checks.range = Math.abs(props[4].b.translation().z - 5) < 0.02;
    start(7.65, 1);
    press("KeyW");
    ticks(45);
    checks.hinge = Math.abs(props.at(-1).b.rotation().y) > 0.1;
    reset();
    checks.allReset = props.every(
      (p) => p.start.distanceTo(p.b.translation()) < 0.02,
    );
    ticks(300);
    checks.sleep = props.filter((p) => p.b.isSleeping()).length >= 10;
    checks.stable =
      props[9].b.translation().y > 0.93 &&
      props.every((p) => Math.abs(p.b.linvel().y) < 0.1);
    start(2.4, 6.29);
    const toy = props[13];
    press("KeyF");
    ticks(13);
    checks.pendulum = toy.b.translation().z < 5.32;
    const { x, y, z } = toy.b.translation();
    checks.anchor =
      Math.abs(Math.hypot(x - 2.4, y - 1.64, z - 5.6) - 1.2) < 0.035;
    reset();
    ticks(10);
    checks.toyReset = toy.start.distanceTo(toy.b.translation()) < 0.01;
    const { control } = window.lab;
    const tap = (k) => {
      press(k);
      up(k);
    };
    function peak(n) {
      start(0, 5);
      const y = body.translation().y;
      press("Space");
      ticks(n);
      up("Space");
      let h = 0;
      for (let i = 0; i < 90; i++) {
        ticks(1);
        h = Math.max(h, body.translation().y - y);
      }
      return h;
    }
    const low = peak(1),
      high = peak(50);
    checks.power = high > low + 0.9 && Math.abs(peak(140) - high) < 0.01;
    press("Space");
    ticks(9);
    dispatchEvent(new Event("blur"));
    up("Space");
    ticks(4);
    checks.blur = state() && control().charge < 0;
    press("Space");
    ticks(9);
    reset();
    checks.resetCharge = control().charge < 0;
    function stop(x) {
      start(x, 7.8);
      press("ShiftLeft");
      press("KeyW");
      ticks(3);
      const initial = control().velocity;
      ticks(39);
      const z = body.translation().z;
      up("KeyW");
      ticks(60);
      return [initial, z - body.translation().z, control().velocity];
    }
    const dry = stop(0),
      ice = stop(-7.5);
    checks.brake =
      dry[0] > 0 &&
      dry[0] < 2 &&
      dry[1] > 0.1 &&
      ice[1] > dry[1] + 0.5 &&
      ice[2] < 0.01;
    const metrics = { low, high, dry, ice };
    for (const k of ["KeyA", "KeyD"]) {
      start(-3, -1.3);
      press("KeyW");
      tap("Space");
      ticks(10);
      press(k);
      tap("Space");
      ticks(6);
      checks["kick" + k] =
        (body.translation().x + 3) * (k === "KeyA" ? -1 : 1) > 0.3;
      up("KeyW");
      up(k);
      ticks(15);
      metrics[k] = [control(), body.translation()];
      checks["catch" + k] = control().transfer;
      ticks(45);
      checks["land" + k] = state() && body.translation().y > 1.5;
    }
    start(-5, 2.8);
    press("KeyW");
    ticks(12);
    press("KeyA");
    tap("Space");
    ticks(18);
    checks.lowMiss = !control().transfer;
    start(-5, 2.8);
    press("KeyW");
    ticks(45);
    press("KeyD");
    tap("Space");
    ticks(21);
    checks.treeSide = control().transfer;
    start(-5, 2.8);
    press("KeyW");
    ticks(101);
    up("KeyW");
    ticks(55);
    for (const [k, to] of [
      ["KeyD", 2],
      ["KeyA", 0],
      ["KeyW", 3],
      ["KeyW", 4],
    ]) {
      tapBranch(k);
      checks["branch" + to] = control().branch === to;
    }
    function tapBranch(k) {
      press(k);
      tap("KeyE");
      ticks(3);
      up(k);
      ticks(36);
    }
    const summit = body.translation();
    press("KeyD");
    ticks(7);
    up("KeyD");
    ticks(7);
    checks.strafeTop = state() && body.translation().x > summit.x + 0.14;
    press("KeyW");
    ticks(9);
    checks.freeTop = body.translation().z < summit.z - 0.16;
    tap("Space");
    ticks(55);
    up("KeyW");
    ticks(48);
    metrics.summit = [summit, body.translation()];
    checks.dropTop = state() && body.translation().y < 1.6;
    start(3.3, 1);
    press("KeyD");
    tap("Space");
    ticks(26);
    checks.sideGrip = flying();
    ticks(32);
    metrics.side = body.translation();
    checks.sidePull = state() && body.translation().y > 1.95;
    up("KeyD");
    const crate = props[14].b;
    start(-2.5, 7.22);
    tap("KeyH");
    ticks(12);
    const onceZ = crate.translation().z;
    checks.two = onceZ < 6.36;
    start(-2.5, 7.22);
    press("KeyH");
    press("KeyW");
    ticks(55);
    metrics.crate = [onceZ, crate.translation(), control()];
    checks.hold = crate.translation().z < onceZ - 0.45 && control().brace > 0;
    up("KeyH");
    ticks(10);
    checks.detach = !control().brace;
    start(-2.5, 8.5);
    tap("KeyH");
    ticks(15);
    checks.noContact = Math.abs(crate.translation().z - 6.4) < 0.01;
    for (const k of ["KeyF", "KeyG"]) {
      start(5, 5.75);
      ticks(40);
      tap(k);
      ticks(10);
      checks["paw" + k] =
        control().side === (k === "KeyF" ? -1 : 1) &&
        props[4].b.translation().z < 4.8;
    }
    start(4, 5.85);
    tap("KeyG");
    ticks(10);
    metrics.small = props[15].b.translation();
    checks.small = metrics.small.z < 5.19 && metrics.small.z > 5.0;
    reset();
    ticks(20);
    function jumpRange(code, hold, run = false, flip = false) {
      start(0, 8);
      press("Space");
      ticks(hold);
      if (run) press("ShiftLeft");
      press(code);
      if (run) ticks(15);
      const a = body.translation();
      up("Space");
      ticks(1);
      up(code);
      up("ShiftLeft");
      const ys = [];
      for (let i = 0; i < 90 && !state(); i++) {
        if (flip && i === 5) {
          tap("KeyQ");
        }
        if (flip && i === 10) checks.spin = mode() === "переворот";
        if (flip && i === 38) {
          tap("KeyQ");
          ticks(1);
          checks.single = control().spin === 0;
          ys.push(body.translation().y);
          i++;
        }
        ticks(1);
        ys.push(body.translation().y);
      }
      const b = body.translation();
      return { d: Math.hypot(b.x - a.x, b.z - a.z), ys };
    }
    const short = jumpRange("KeyW", 1),
      long = jumpRange("KeyW", 50),
      run = jumpRange("KeyW", 50, true),
      left = jumpRange("KeyA", 1),
      flip = jumpRange("KeyW", 50, false, true);
    metrics.jumps = [short.d, long.d, run.d, left.d];
    checks.ranges =
      short.d > 1.8 &&
      long.d > short.d + 1 &&
      run.d > long.d + 0.5 &&
      left.d > 1.8;
    checks.ballistic =
      JSON.stringify(flip.ys) === JSON.stringify(long.ys) && flip.d === long.d;
    for (const [k, x, z] of [
      ["KeyW", 0, -1],
      ["KeyS", 0, 1],
      ["KeyA", -1, 0],
      ["KeyD", 1, 0],
    ]) {
      start(0, 5);
      press(k);
      press("KeyQ");
      ticks(2);
      up(k);
      ticks(60);
      const b = body.translation();
      const travel = x * b.x + z * (b.z - 5);
      checks["roll" + k] = travel > 1.2 && travel < 1.55 && state();
    }
    start(-3, -1);
    tap("KeyQ");
    ticks(32);
    checks.rollWall =
      body.translation().z > -1.52 && body.translation().z < -1.4;
    start(8.75, -3);
    press("KeyW");
    ticks(40);
    checks.ceiling = body.translation().z > -3.7;
    tap("KeyC");
    ticks(43);
    up("KeyW");
    ticks(6);
    metrics.under = body.translation();
    checks.under = control().low && Math.abs(body.translation().z + 4.5) < 0.45;
    tap("KeyC");
    tap("Space");
    ticks(8);
    checks.noStand = control().low && state();
    press("KeyW");
    ticks(85);
    up("KeyW");
    tap("KeyC");
    ticks(8);
    checks.stand = !control().low && body.translation().z < -5.5;
    tap("KeyX");
    ticks(5);
    checks.rest = control().resting && control().low;
    press("KeyD");
    ticks(5);
    checks.crawl = control().resting && control().low && mode() === "ползёт";
    up("KeyD");
    tap("KeyX");
    checks.wake = !control().resting && !control().low;
    tap("KeyX");
    reset();
    ticks(12);
    checks.postureReset = !control().low && !control().resting && state();
    document.querySelector("canvas").focus();
    for (const [ctrl, k, sign] of [
      ["ControlLeft", "KeyA", -1],
      ["ControlRight", "KeyD", 1],
    ]) {
      start(0, 5);
      press(ctrl);
      ticks(3);
      press(k);
      ticks(6);
      checks[k + "spin"] = control().low && control().spin > 0;
      up(k);
      ticks(32);
      checks[k + "low"] =
        control().low && sign * body.translation().x > 0.72 && !control().spin;
      up(ctrl);
      ticks(4);
      checks[k + "up"] = !control().low;
    }
    start(0, 5);
    tap("KeyX");
    press("ControlLeft");
    press("KeyD");
    ticks(3);
    up("KeyD");
    ticks(35);
    checks.restRoll =
      control().resting &&
      body.translation().x > 0.3 &&
      body.translation().x < 0.6;
    reset();
    ticks(10);
    press("ControlLeft");
    ticks(2);
    dispatchEvent(new Event("blur"));
    ticks(5);
    checks.ctrlBlur = !control().low;
    start(8.75, -3);
    tap("KeyX");
    press("KeyW");
    ticks(146);
    up("KeyW");
    ticks(6);
    tap("KeyX");
    tap("Space");
    ticks(6);
    checks.lowRoof =
      control().resting &&
      control().low &&
      state() &&
      Math.abs(body.translation().z + 4.5) < 0.35;
    const perch = (x, y, z) => {
      reset();
      body.setTranslation({ x, y, z }, true);
      ticks(15);
      press("ControlLeft");
      ticks(3);
    };
    perch(-8, 1.56, -3.4);
    press("KeyW");
    ticks(100);
    checks.beamWalk = state() && body.translation().z < -5;
    press("KeyD");
    ticks(36);
    up("KeyD");
    ticks(100);
    metrics.beam = body.translation();
    checks.beamStop =
      state() &&
      Math.abs(body.translation().x + 8) < 0.21 &&
      body.translation().z < -6.65 &&
      body.translation().z > -7;
    up("KeyW");
    press("KeyS");
    ticks(25);
    up("KeyS");
    checks.reverse = body.translation().z > -6.55;
    up("ControlLeft");
    ticks(4);
    press("KeyD");
    ticks(70);
    checks.unprotected = body.translation().y < 0.45;
    perch(-5, 3.58, -1.92);
    press("KeyW");
    ticks(75);
    checks.branchStop =
      state() && body.translation().y > 3 && body.translation().z > -2.7;
    tap("Space");
    ticks(10);
    checks.edgeJump = !control().low && body.translation().y > 3.95;
    reset();
    ticks(8);
    press("ControlLeft");
    press("KeyA");
    ticks(5);
    reset();
    ticks(10);
    checks.resetLowRoll =
      !control().spin && !control().low && body.translation().x === 0;
    const { idle, choose } = window.lab;
    const focus = () => dispatchEvent(new Event("focus"));
    focus();
    const crawl = (fast) => {
      start(8.75, -3.66);
      tap("KeyX");
      press("KeyW");
      if (fast) press("ShiftLeft");
      ticks(36);
      const d = -3.66 - body.translation().z;
      checks["height" + fast] = control().low && body.translation().y < 0.26;
      up("ShiftLeft");
      ticks(15);
      checks["slow" + fast] = control().velocity < 0.6;
      return d;
    };
    metrics.crawl = [crawl(false), crawl(true)];
    checks.fast = metrics.crawl[1] > metrics.crawl[0] * 2;
    start(0, 5);
    choose(0);
    idle(29.99);
    checks.before = !control().habit;
    idle(0.01);
    checks.stretch = mode() === "потягивается";
    document.dispatchEvent(new MouseEvent("mousemove", { movementX: 4 }));
    checks.mouse = !control().habit && !control().quiet;
    choose(1);
    idle(30);
    checks.groom = mode() === "умывается";
    press("ShiftLeft");
    idle(31);
    checks.held = !control().habit;
    up("ShiftLeft");
    choose(2);
    idle(30);
    ticks(60);
    checks.nap = control().resting && mode() === "отдыхает";
    press("KeyW");
    ticks(4);
    checks.cancelNap = !control().resting && !control().habit;
    start(0, 5);
    tap("KeyX");
    idle(35);
    checks.manual = control().resting && !control().habit;
    start(0, 5);
    dispatchEvent(new Event("blur"));
    idle(31);
    checks.pause = !control().habit;
    focus();
    start(1.4, 7.12);
    choose(0);
    idle(30);
    checks.scratch = mode() === "точит когти";
    reset();
    ticks(20);
    checks.resetIdle = !control().habit;
    start(1.4, 7.12);
    props[0].b.setTranslation({ x: 1.4, y: 0.53, z: 6.78 }, true);
    ticks(1);
    choose(0);
    idle(30);
    checks.blockedPost = mode() !== "точит когти";
    perch(-8, 1.56, -5);
    up("ControlLeft");
    ticks(15);
    choose(0);
    idle(31);
    checks.narrow = !control().habit;
    reset();
    ticks(16);
    return { checks, metrics };
  });
  await page.keyboard.press("r");
  await page.mouse.click(500, 300);
  await page.waitForFunction(() => document.pointerLockElement);
  assert.equal(await page.evaluate(() => window.lab.control().paw), 0);
  for (const [button, side] of [
    ["left", -1],
    ["right", 1],
  ]) {
    await page.mouse.click(500, 300, { button });
    await page.waitForFunction(
      (s) => window.lab.control().paw > 0 && window.lab.control().side === s,
      side,
      { timeout: 2000 },
    );
    await page.waitForTimeout(300);
  }
  for (const [ctrl, k, sign] of [
    ["ControlLeft", "a", -1],
    ["ControlRight", "d", 1],
  ]) {
    await page.keyboard.down(ctrl);
    await page.keyboard.press(k);
    await page.waitForFunction(() => window.lab.control().spin > 0, null, {
      timeout: 1500,
    });
    await page.waitForFunction(() => window.lab.control().spin === 0);
    assert(
      await page.evaluate(
        (s) =>
          window.lab.control().low && window.lab.body.translation().x * s > 0.7,
        sign,
      ),
    );
    await page.keyboard.up(ctrl);
    await page.keyboard.press("r");
    await page.waitForFunction(() => window.lab.state());
  }
  await page.mouse.move(710, 350, { steps: 5 });
  await page.waitForFunction(
    () => Math.abs(window.lab.view().yaw) > 0.35,
    null,
    { timeout: 3000 },
  );
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        document.addEventListener("pointerlockchange", () => resolve(), {
          once: true,
        });
        document.exitPointerLock();
      }),
  );
  await page.keyboard.press("r");
  await page.keyboard.down("ArrowLeft");
  await page.waitForFunction(() => window.lab.body.translation().x < -0.5);
  assert(Math.abs(await page.evaluate(() => window.lab.view().yaw)) < 0.05);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.press("r");
  await page.evaluate(() => {
    window.lab.body.setTranslation({ x: -3, y: 0.36, z: -3 }, true);
  });
  await page.waitForFunction(() => window.lab.view().boom < 1.5, null, {
    timeout: 3000,
  });

  await page.keyboard.press("r");
  await page.locator("#bones").check();
  await page.waitForFunction(() => window.lab.view().boom < 2);
  const verify = () =>
    page.evaluate(() => {
      const { rig } = window.lab;
      rig.root.updateWorldMatrix(true, true);
      return rig.legs.map(({ upper, lower, ankle, foot, a, b, c, front }) => {
        const position = (j) => j.getWorldPosition(j.position.clone());
        const lengths = [
          position(upper).distanceTo(position(lower)) - a,
          position(lower).distanceTo(position(ankle)) - b,
          position(ankle).distanceTo(position(foot)) - c,
        ];
        if (
          !lengths.every((n) => Math.abs(n) < 1e-5) ||
          lower.rotation.x * (front ? 1 : -1) <= 0
        )
          throw Error("Invalid joint");
        return [lower.rotation.x, position(foot).y];
      });
    });
  const idle = await verify();
  assert(idle.every(([, y]) => y > 0.02 && y < 0.085));
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.lab.mode() === "взлёт");
  const flight = await verify();
  assert(flight.some(([angle], i) => Math.abs(angle - idle[i][0]) > 0.04));
  await page.keyboard.press("r");
  const rates = await page.evaluate(() => {
    const { rig } = window.lab;
    return [30, 60, 120].map((rate) => {
      rig.reset();
      for (let i = 0; i < rate; i++)
        rig.pose(
          1 / rate,
          (10 * (i + 1)) / rate,
          2.5,
          true,
          false,
          false,
          0,
          0,
          0,
          0,
          0,
          true,
        );
      return rig.legs.map((l) => l.lower.rotation.x);
    });
  });
  assert(
    rates.every((row) =>
      row.every((angle, i) => Math.abs(angle - rates[0][i]) < 1e-5),
    ),
  );
  await page.keyboard.press("r");
  await page.waitForFunction(() => window.lab.state());
  for (const [key, index] of [
    ["f", 0],
    ["g", 2],
  ]) {
    await page.keyboard.press(key);
    await page.waitForFunction(
      (i) => Math.abs(window.lab.rig.legs[i].upper.rotation.x) > 1.15,
      index,
      { timeout: 1500 },
    );
    await page.waitForTimeout(250);
  }
  const anatomy = await page.evaluate(() => {
    const { rig } = window.lab;
    const bones = [];
    rig.root.traverse((b) => {
      if (b.isBone) bones.push(b);
    });
    const lengths = bones.map((b) => b.position.length());
    const bone = (name) => rig.root.getObjectByName(name);
    const checks = { count: bones.length === 41, finite: true, lengths: true };
    const animate = (ground, climb = false, hang = false, paw = 0) => {
      for (let i = 0; i < 15; i++) {
        rig.pose(1 / 60, 1.4, 2, ground, climb, hang, 4, 0.13, 0, paw, 0, true);
        rig.root.updateWorldMatrix(true, true);
        checks.finite &&= bones.every((b) =>
          b.matrixWorld.elements.every(Number.isFinite),
        );
        checks.lengths &&= bones
          .slice(1)
          .every(
            (b, j) => Math.abs(b.position.length() - lengths[j + 1]) < 1e-6,
          );
      }
    };
    rig.reset();
    const [left, , right] = rig.legs;
    animate(true);
    checks.stride = left.blade.rotation.x * right.blade.rotation.x < 0;
    rig.charge = 1;
    animate(true);
    checks.arch =
      bone("lumbar").rotation.x > 0.15 && bone("thoracic").rotation.x < -0.1;
    rig.charge = 0;
    rig.turn = 1;
    animate(false);
    checks.flight =
      rig.gazeYaw > 0.04 &&
      Math.abs(bone("lumbar").rotation.x) < 0.01 &&
      Math.abs(bone("tail6").rotation.y) > 0.001;
    animate(false, false, true);
    checks.grip = left.digits.rotation.x < -0.5;
    animate(false, true);
    checks.climb = left.blade.rotation.x * right.blade.rotation.x < 0;
    for (const side of [-1, 1]) {
      rig.side = side;
      animate(true, false, false, 0.155);
      checks["paw" + side] =
        (left.digits.rotation.x - right.digits.rotation.x) * side > 0.4;
    }
    rig.brace = 0.12;
    animate(true);
    checks.brace = [left, right].every(
      (l) => l.blade.rotation.x > 0.3 && l.digits.rotation.x < -0.5,
    );
    window.lab.reset();
    checks.reset = bones.every((b) => b.quaternion.w === 1);
    rig.low = 2;
    const pose = (dt, phase, speed) =>
      rig.pose(dt, phase, speed, true, false, false, 0, 0, 0, 0, 0, false);
    pose(1.5, 0, 0);
    checks.blink = bone("eye").scale.y < 0.15;
    pose(0.5, 0, 0);
    checks.open = bone("eye").scale.y > 0.95;
    pose(0.016, 0.5, 0.5);
    const planted = left.anchor.clone();
    pose(0.016, 0.6, 0.5);
    checks.anchor = left.planted && planted.distanceTo(left.anchor) < 1e-6;
    pose(0.016, 4.5, 0.5);
    checks.swing = !left.planted;
    return { checks, count: bones.length };
  });
  console.log(anatomy);
  assert(Object.values(anatomy.checks).every(Boolean));
  console.log(
    Object.keys(result.checks).length,
    JSON.stringify(result.metrics),
    Object.keys(result.checks).filter((k) => !result.checks[k]),
  );
  assert(Object.values(result.checks).every(Boolean));
  await playRoom(page);
} finally {
  await browser.close();
  server.httpServer.close();
}
