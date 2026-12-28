export const healthy = () => ({
  health: 100, energy: 100, mood: 75, clean: 95, wet: 0, claws: 90
});
type Condition = ReturnType<typeof healthy>;
const clamp = (n: number) => Math.max(0, Math.min(100, n));

export function restore(value?: Partial<Condition>) {
  const state = healthy();
  for (const key of Object.keys(state) as (keyof Condition)[]) {
    const n = value?.[key];
    if (typeof n === "number" && Number.isFinite(n)) state[key] = clamp(n);
  }
  return state;
}

export function updateCondition(c: Condition, dt: number, a: {
  running: boolean; climbing: boolean; swimming: boolean; moving: boolean;
  resting: boolean; warm: boolean; sheltered: boolean; rain: boolean;
  soaked: boolean; washing: boolean; shaking: boolean; scratching: boolean;
  pleasure: boolean; nutrition: number;
}) {
  const effort = a.swimming ? (a.moving ? 2.4 : .4) : a.climbing ? 3 : a.running ? 4 : 0;
  const recovery = a.resting ? 11 : a.moving ? 1 : 5;
  c.energy = clamp(c.energy + dt * (effort ? -effort : recovery * (.55 + .45*a.nutrition)));
  const drying = a.shaking ? 16 : a.warm ? 6 : 1.2;
  c.wet = clamp(c.wet + dt * (a.soaked ? 35 : a.rain ? 4 : -drying));
  c.clean = clamp(c.clean + dt * (a.washing ? 10 : a.moving ? -.06 - c.wet*.002 : 0));
  c.claws = clamp(c.claws + dt * (a.scratching ? 12 : a.climbing ? -.65 : 0));
  const comfort = a.warm || a.sheltered;
  const target = clamp(70 + (comfort ? 16 : 0) + (a.resting ? 8 : 0)
    - .22*c.wet - .15*(100-c.clean) - 16*(1-a.nutrition) - .1*(100-c.energy));
  c.mood = clamp(c.mood + dt * ((target-c.mood)/24 + (a.pleasure ? 3 : 0)));
  if (!a.moving && !effort)
    c.health = clamp(c.health + dt * (a.resting ? 2 : .35) * (.5+.5*a.nutrition) * (comfort ? 1.5 : 1));
}

export function describe(c: Condition) {
  const n = Math.round;
  return 'Здоровье '+n(c.health)+' · Силы '+n(c.energy)+' · Настроение '+n(c.mood)+
    '\nЧистота '+n(c.clean)+' · Влага '+n(c.wet)+' · Когти '+n(c.claws);
}
