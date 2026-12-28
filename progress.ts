import { healthy, restore } from "./condition";
// Save objective identities, never Rapier handles or transient poses.
const key = "cat-adventures.progress";
const freshRun = () => ({ lives: 9, cubes: 0, toy: false, condition: healthy() });
const initial = () => ({
  version: 2, run: freshRun(),
  meta: { locations: ["room"], achievements: [] as string[] }
});
type Save = ReturnType<typeof initial>;

function valid(value: Save) {
  const run = value?.run;
  return (value?.version === 1 || value?.version === 2) && Number.isInteger(run?.lives) &&
    run.lives >= 1 && run.lives <= 9 && Number.isInteger(run.cubes) &&
    run.cubes >= 0 && run.cubes <= 7 && typeof run.toy === "boolean" &&
    [value.meta?.locations, value.meta?.achievements].every(list =>
      Array.isArray(list) && list.every(id => typeof id === "string"));
}

export function progress(lab: boolean, test: boolean) {
  const slot = test ? key + ".test" : key;
  let data = initial(), writable = !lab, notice = 0;
  if (!lab) {
    try {
      const raw = localStorage.getItem(slot);
      if (raw !== null) {
        const saved = JSON.parse(raw);
        if (valid(saved)) {
          data = saved;
          data.version = 2;
          data.run.condition = restore(data.run.condition);
        }
        else writable = false; // Never overwrite unknown newer formats.
      }
    } catch { writable = false; }
  }
  const counter = document.getElementById("lives")!;
  const info = document.getElementById("saveInfo")!;
  function display(message = "") {
    clearTimeout(notice);
    counter.textContent = "♥ " + data.run.lives + "/9" + (lab ? " · проба" : "") +
      (message ? " · " + message : "");
    info.textContent = lab ? "Проба не затрагивает комнату. R вернёт 9 пробных жизней." :
      (writable ? "Сохраняется на этом устройстве." : "Сохранение недоступно. Только текущая сессия.") +
      " R сбросит задачи, но не вернёт жизни. Опасны падения выше 4,5 м." +
      (data.meta.achievements.includes("room-clear") ? " ★ Комната пройдена." : "");
    if (message) notice = window.setTimeout(() => display(), 3500);
  }
  function checkpoint() {
    if (writable) {
      try { localStorage.setItem(slot, JSON.stringify(data)); }
      catch { writable = false; }
    }
  }
  function save(message = "") {
    checkpoint();
    display(message);
  }
  display();
  let elapsed = 0;
  if (!lab) window.addEventListener("pagehide", checkpoint);
  return {
    autosave(dt: number) {
      if (!lab && (elapsed += dt) >= 5) { elapsed = 0; checkpoint(); }
    },
    get run() { return data.run; },
    objectives(cubes: number, toy: boolean) {
      if (cubes === data.run.cubes && toy === data.run.toy) return;
      Object.assign(data.run, { cubes, toy });
      save();
    },
    finish() {
      if (!data.meta.achievements.includes("room-clear")) data.meta.achievements.push("room-clear");
      save();
    },
    lose() {
      const restart = data.run.lives === 1;
      if (restart) data.run = freshRun();
      else {
        data.run.lives--;
        data.run.condition.health = 75;
        data.run.condition.energy = 85;
      }
      save(restart ? "Новый забег" : lab ? "Пробная потеря" : "Падение · дома");
      return restart;
    },
    resetDemo() {
      if (lab) { data.run = freshRun(); display(); }
    }
  };
}
