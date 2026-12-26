# Cat Adventures

A third-person movement sandbox built with TypeScript, Three.js and Rapier.
A kinematic capsule handles stairs and slopes at 60 Hz. Four dynamic props
respond to paw impulses. Rendering interpolates between simulation steps.

Use Node 22.13+, run `npm ci` and `npm run dev`, then open the local URL.
Move with WASD, sprint with Shift, drag to orbit, jump with Space, strike
with F and reset with R. The HUD exposes physics timing and collider outlines.

Run `npm run typecheck` and `npm run build` to validate the static build.

## Assisted jump

Approach the mint block to the left of the stairs. Face it from roughly
1.8 m away and press E when the yellow ring appears. Space still jumps freely.
The planner samples upward steps with a flat landing area and sweeps the
capsule through 36 fixed ticks. A new obstruction cancels guidance and
restores gravity. Ledge grabs and moving targets are outside this prototype.

Run `npm test` after building with Google Chrome installed. The workflow checks
pull requests and deploys the main build to GitHub Pages via Actions.
