import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import type { playground } from "./playground";
const V = T.Vector3;
type Subject = {
  b?: R.RigidBody;
  point: T.Vector3;
  prey: boolean;
  score: number;
};
export function instincts(
  world: R.World,
  col: R.Collider,
  lab: ReturnType<typeof playground>,
  props: { b: R.RigidBody }[],
) {
  let now = 0,
    next = 0,
    play = 0.72,
    alertUntil = 0,
    listenUntil = 0,
    mealAt = -1,
    autoCatch = false;
  let target: Subject | undefined, notice: Subject | undefined;
  let sound: Subject | undefined,
    taps = 0,
    struck = -10;
  let checkAt = 0,
    steerAt = 0,
    avoid = 0,
    stalled = 0,
    retreatUntil = 0;
  const lastMouse = lab.mouse.clone(),
    mouseSpeed = new V(),
    desired = new V(),
    probe = new V(),
    lastPoint = new V(),
    up = new V(0, 1, 0);
  const shape = new R.Ball(0.21),
    rotation = new T.Quaternion();
  function clear(p: T.Vector3, d: T.Vector3, range: number) {
    return !world.castShape(
      p,
      rotation,
      d,
      shape,
      range,
      true,
      undefined,
      undefined,
      col,
      undefined,
      (c) => c.parent()?.isFixed() ?? false,
    );
  }
  function evade(p: T.Vector3, velocity: T.Vector3) {
    if (now < alertUntil || now >= retreatUntil || p.y > 0.39) return;
    desired.subVectors(p, watch).setY(0).normalize();
    if (clear(p, desired, 0.34)) velocity.copy(desired).multiplyScalar(0.49);
  }
  const seen = new Map<number, number>(),
    recent = new Map<string, number>();
  const watch = new V(),
    origin = new V(),
    v = new V();
  const state = {
    label: "",
    look: 0,
    alarm: 0,
    hunt: 0,
    sniff: 0,
    paw: 0,
    tapSide: 1,
    lick: 0,
    reason: "",
  };
  function stop() {
    if (autoCatch) lab.freeMouse();
    autoCatch = false;
    target = sound = undefined;
    taps = 0;
    struck = -10;
    state.tapSide = 1;
    mealAt = -1;
    checkAt = steerAt = avoid = stalled = retreatUntil = 0;
    state.hunt = state.sniff = state.paw = state.lick = 0;
    state.reason = state.label = "";
  }
  function reset() {
    stop();
    lastMouse.copy(lab.mouse);
    mouseSpeed.setScalar(0);
    seen.clear();
    recent.clear();
    now = next = alertUntil = listenUntil = state.look = state.alarm = 0;
    notice = undefined;
    play = 0.72;
  }
  function visible(p: T.Vector3, s: Subject) {
    const d = v.subVectors(s.point, p).length();
    if (d < 0.01) return false;
    const hit = world.castRay(
      new R.Ray(p, v.normalize()),
      d,
      true,
      undefined,
      undefined,
      col,
    );
    return !hit || hit.collider.parent()?.handle === s.b?.handle;
  }
  // Rank nearby signals four times per second, keeping the selected target stable.
  function observe(p: T.Vector3, f: T.Vector3, dt: number, quiet: number) {
    now += dt;
    play = Math.min(1, play + dt * 0.009);
    if (lab.station.takeMeal()) mealAt = now;
    if (now >= next) {
      next = now + 0.25;
      mouseSpeed
        .subVectors(lab.mouse, lastMouse)
        .multiplyScalar(4)
        .clampLength(0, 1.7);
      lastMouse.copy(lab.mouse);
      let best: Subject | undefined;
      const consider = (s: Subject) => {
        if (s.score > (best?.score ?? 0) && visible(p, s)) best = s;
      };
      if (!lab.mouseHeld() && p.distanceTo(lab.mouse) < 2.25)
        consider({ point: lab.mouse, prey: true, score: 1.25 + play });
      for (const { b } of props) {
        if (!b.isEnabled()) continue;
        const point = new V().copy(b.translation()),
          dist = p.distanceTo(point);
        if (dist > 2.05 || point.y > 0.88) continue;
        const speed = new V().copy(b.linvel()).length(),
          ball = b === lab.station.ball;
        const score =
          (ball ? 0.85 + play : 0.94) +
          Math.min(1, speed) * 0.6 -
          dist * 0.17 -
          ((seen.get(b.handle) ?? 0) > now ? 0.95 : 0);
        consider({ point, b, score, prey: ball });
        if (
          now > 0.8 &&
          now > alertUntil + 2 &&
          !b.isSleeping() &&
          lab.impact(b) > 1.55
        ) {
          watch.copy(point);
          alertUntil = now + 0.56;
          if (quiet > 1 && !target) {
            retreatUntil = alertUntil + 0.47;
            sound = { point: point.clone(), b, score: 4, prey: false };
          }
          listenUntil = now + 1.15;
        }
      }
      notice = best;
      if (
        best &&
        now > listenUntil &&
        (best.prey ||
          quiet > 1 ||
          (best.b && new V().copy(best.b.linvel()).length() > 0.24)) &&
        now > listenUntil + 3
      ) {
        watch.copy(best.point);
        listenUntil = now + 1.2;
      }
    }
    state.alarm = now < alertUntil ? 1 : 0;
    const aim = target?.point ?? (now < listenUntil ? watch : undefined);
    if (aim) {
      v.subVectors(aim, p).setY(0).normalize();
      state.look = T.MathUtils.clamp(
        Math.atan2(f.z * v.x - f.x * v.z, f.dot(v)),
        -0.65,
        0.65,
      );
    } else state.look = 0;
    if (!target)
      state.label =
        now < alertUntil ? "Вздрогнул" : now < listenUntil ? "Прислушался" : "";
  }
  function choose(p: T.Vector3, f: T.Vector3, scratch: boolean, hot: boolean, soaked: boolean) {
    if (
      sound &&
      now >= retreatUntil &&
      now < retreatUntil + 1 &&
      sound.b?.isEnabled()
    ) {
      sound.point.copy(sound.b.translation());
      if (
        p.y < 0.4 &&
        sound.point.y < 0.72 &&
        p.distanceTo(sound.point) < 2 &&
        visible(p, sound)
      ) {
        target = sound;
        origin.copy(p);
        lastPoint.copy(p);
        seen.set(sound.b.handle, now + 55);
        return "интерес";
      }
    }
    const options: [number, string][] = [
      [0.62, "потягивается"],
      [0.53, "умывается"],
      [0.65, "сидит"],
      [0.61, "поджал лапы"],
      [hot ? 4 : 0.48, "отдыхает"],
    ];
    const boxed = lab.sheltered(p);
    const available = (action: string, delay: number) =>
      now - (recent.get(action) ?? -Infinity) >= delay;
    if (boxed) options.push([3.3, "отдыхает"]);
    else if (soaked && available("отряхивается", 90))
      options.push([1.85, "отряхивается"]);
    else if (!soaked && !hot && p.y < 0.39 && play > 0.91 &&
             available("ловит хвост", 125) && !lab.station.carrying &&
             !world.intersectionWithShape(p.clone().setY(p.y + 0.07),
               new T.Quaternion(), new R.Cylinder(0.21, 0.72), undefined, undefined, col))
      options.push([0.86, "ловит хвост"]);
    if (scratch) options.push([2.7, "точит когти"]);
    const need = lab.station.need(p, f);
    if (need) options.push([2.9, need]);
    if (
      p.y < 0.4 &&
      notice &&
      notice.score > 0.25 &&
      p.distanceTo(notice.point) < 2.05 &&
      visible(p, notice)
    )
      options.push([notice.score, notice.prey ? "охота" : "интерес"]);
    const score = ([weight, name]: [number, string]) =>
      weight - Math.max(0, 1 - (now - (recent.get(name) ?? -100)) / 60) * 2.4;
    const name = options.sort((a, b) => score(b) - score(a))[0][1];
    recent.set(name, now);
    if (name === "ловит хвост") play = 0.25;
    if (boxed && name === "отдыхает") state.reason = "Устроился в коробке";
    if (name === "пить" || name === "поесть") {
      lab.station.interact(p, f);
      return "";
    }
    if (name === "интерес" || name === "охота") {
      target = notice;
      origin.copy(p);
      lastPoint.copy(p);
      if (target?.b) seen.set(target.b.handle, now + 55);
      if (target?.prey) play = 0;
    }
    if (hot && name === "отдыхает") state.reason = "Отдых в тепле";

    return name;
  }
  function move(p: T.Vector3, f: T.Vector3, velocity: T.Vector3, age: number) {
    if (!target) return;
    if (state.reason === "Потерял след") return;
    if (target.b && !target.b.isEnabled()) {
      state.reason = "Потерял след";
      return;
    }
    if (target.b) target.point.copy(target.b.translation());
    const distance = v.subVectors(target.point, p).setY(0).length();
    if (
      distance > 2.4 ||
      distance < 0.01 ||
      (now >= checkAt && !visible(p, target))
    ) {
      state.reason = "Потерял след";
      state.hunt = 0;
      return;
    }
    if (now >= checkAt) checkAt = now + 0.2;
    const direction = v.subVectors(target.point, p).setY(0).normalize();
    f.copy(direction);
    const prey = target.prey,
      burst = prey && age >= 1.95 && age < 2.25;
    state.hunt = prey && age < 1.95 ? 1 : 0;
    state.reason = prey
      ? age < 0.48
        ? target.b
          ? "Интерес к мячу"
          : "Следит за мышью"
        : age < 1.55
          ? "Крадётся"
          : age < 1.95
            ? "Замер"
            : age < 2.25
              ? "Бросок"
              : "Наблюдает"
      : age < 0.55
        ? "Заметил предмет"
        : distance > 0.78
          ? "Подходит"
          : "Принюхивается";
    if (target === sound && distance > 0.78)
      state.reason = "Проверяет источник шума";
    const playing = prey && !!target.b && taps > 0;
    if (playing) {
      state.paw = Math.max(0, 1 - (now - struck) * 4);
      state.reason = taps >= 3 ? "Передышка" : "Догоняет мяч";
      if (now - struck < 0.21) {
        desired.copy(direction).negate();
        if (p.y < 0.4 && clear(p, desired, 0.35))
          velocity.copy(desired).multiplyScalar(0.67);
        return;
      }
      if (taps >= 3) return;
    }
    if (!prey && distance < 0.79 && age > 1.1) {
      state.sniff = 1;
      state.paw = Math.max(0, 1 - Math.abs(age - 2.65) * 4);
      if (state.paw > 0) state.reason = "Пробует лапой";
    }
    if (prey && age >= 1.95 && distance < 0.69 && !autoCatch) {
      if (target.b) {
        if (
          now - struck > 0.72 &&
          p.distanceTo(target.point) < 0.77 &&
          visible(p, target)
        ) {
          target.b.applyImpulse(
            new V()
              .copy(f)
              .applyAxisAngle(up, taps % 2 ? -0.26 : 0.26)
              .multiplyScalar(target.b.mass() * 0.87)
              .setY(target.b.mass() * 0.24),
            true,
          );
          state.tapSide = taps++ % 2 ? -1 : 1;
          struck = now;
          state.paw = 1;
          return;
        }
      } else autoCatch = lab.catchMouse(p);
    }
    if (autoCatch) state.reason = "Поймал мышь";
    if (
      autoCatch ||
      age < 0.48 ||
      age > (playing ? 5.3 : prey ? 2.25 : 2.2) ||
      (prey && !playing && age >= 1.55 && !burst) ||
      distance < (prey ? 0.55 : 0.68) ||
      p.distanceTo(origin) > 1.32
    )
      return;
    // Short floor-only approaches. KCC performs the actual sweep and slide.
    if (p.y > 0.4 || Math.abs(p.y - origin.y) > 0.045) return;
    if (stalled >= 3) {
      state.reason = "Путь закрыт";
      return;
    }
    desired.copy(target.point);
    if (prey)
      desired.addScaledVector(
        target.b ? probe.copy(target.b.linvel()) : mouseSpeed,
        Math.min(0.32, distance * 0.18),
      );
    desired.sub(p).setY(0).normalize();
    if (now >= steerAt) {
      steerAt = now + 0.2;
      stalled = lastPoint.distanceToSquared(p) < 0.00012 ? stalled + 1 : 0;
      lastPoint.copy(p);
      avoid = 0;
      if (!clear(p, desired, 0.49)) {
        avoid = 1;
        if (!clear(p, probe.copy(desired).applyAxisAngle(up, 0.84), 0.48)) {
          avoid = -1;
          if (!clear(p, probe.copy(desired).applyAxisAngle(up, -0.84), 0.48)) {
            stalled = 3;
            return;
          }
        }
      }
    }
    desired.applyAxisAngle(
      up,
      avoid * 0.84 + (prey ? 0 : 0.09 * Math.sin(age * 4)),
    );
    const step = playing
      ? Math.min(1.3, distance)
      : burst
        ? 3.3
        : Math.min(
            prey ? 0.48 : 0.6,
            Math.max(0.19, (distance - (prey ? 0.5 : 0.64)) * 3),
          );
    velocity.copy(desired).multiplyScalar(step);
  }
  return {
    state,
    choose,
    observe,
    evade,
    get retreating() {
      return now < retreatUntil;
    },
    move,
    reset,
    stop,
    get approaching() {
      return !!target;
    },
    get playing() {
      return taps > 0;
    },
    get investigating() {
      return !!sound && now >= retreatUntil && now < retreatUntil + 1;
    },
    get meal() {
      return mealAt >= 0 && now - mealAt > 0.32;
    },
    afterMeal() {
      mealAt = -1;
      state.reason = "Умывается после еды";
      recent.set("умывается", now);
    },
    get startled() {
      return now < alertUntil;
    },
  };
}
