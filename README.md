# Cat Adventures

A third-person movement sandbox built with TypeScript, Three.js and Rapier.
A kinematic capsule handles stairs and slopes at 60 Hz. Four dynamic props
respond to paw impulses. Rendering interpolates between simulation steps.

Use Node 22.13+, run `npm ci` and `npm run dev`, then open the local URL.
Move with WASD, sprint with Shift, drag to orbit, jump with Space, strike
with F and reset with R. The HUD exposes physics timing and collider outlines.

Run `npm run typecheck` and `npm run build` to validate the static build.
