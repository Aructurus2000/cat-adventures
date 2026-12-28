# Cat Adventures

A third-person cat game built with TypeScript, Three.js and Rapier.
A kinematic capsule handles stairs and slopes at 60 Hz. In the training sandbox, twenty-five dynamic bodies
respond to paw impulses. Rendering interpolates between simulation steps.

Use Node 22.13+, run `npm ci` and `npm run dev`, then open the local URL.
Click the game to capture the mouse. Esc releases it. WASD moves relative to the camera. Arrow keys also work. Hold Shift to run.
Hold Space on the ground for up to 0.78 s and release to jump. The HUD shows
charge. Test braking on the blue strip at the left edge. R resets the course. The HUD exposes physics timing and collider outlines.

Run `npm run typecheck` and `npm run build` to validate the static build.

## Apartment

The default room has 15 movable objects. Swipe the three red cubes off
their tables with F or G, or bump them. Each earns 10 points once it
falls. Follow the turquoise steps with E and land beside the golden
mouse for 20 points. Do these in any order. At 50 points, approach the
green light beside the window and press E to finish. Replay with R.
Use Esc and the mode links to switch between the room and the original
training sandbox (?lab). Switching starts a new session.
The Chrome room test walks from spawn to the exit with ordinary game
inputs, advancing the simulation at 60 Hz without moving the cat directly.

## Assisted jump

Approach the mint block to the left of the stairs. Face it from roughly
1.8 m away and press E when the yellow ring appears. Space still jumps freely.
The planner samples upward steps with a flat landing area and sweeps the
capsule through 36 fixed ticks. A new obstruction cancels guidance and
restores gravity. Assisted jumps only target fixed surfaces.

Run `npm test` after building with Google Chrome installed. The workflow checks
pull requests and deploys the main build to GitHub Pages via Actions.

## Traversal course

Look around even while stationary. Drag to orbit if pointer lock is unavailable.
The body can turn separately. Camera damping uses elapsed time and a sphere
sweep shortens the boom near solid surfaces.

- Right, blue shelf with a gold lip. Walk or jump straight into it with W, or aim and press E to hang
  briefly and pull up. The approach, lift and crossing are swept separately.
- Left, tree with a mint band. Hold W against the front of the trunk to climb onto the branch. S descends. Release W to drop or press Space to spring away. Q also releases the grip.
- Red wall past the mint block. Jump against it and press Space again during contact.
  A second rebound requires a landing.

R resets any state. Traversal tuning lives in traversal.ts. Only the marked
features support these actions. Paw poses are visual, with one capsule for
the body. The automated browser checks cover the production build.

## Contact lab

Walk into the yellow and blue crates near spawn to compare their resistance.
On the right, approach the low shelf from the front and tap F to knock a
box off. A short sphere sweep stops the paw at the first obstacle. Walk into
the stack or push the outer end of the teal gate to swing it on its hinge.
R restores the entire course. Body pushes use a capped impulse at each
distinct contact with a closing velocity. Automatic controller impulses stay
disabled to avoid applying the same push twice.

## Joint inspection and pendulum

Check **Кости** for a closer camera and a skeleton overlay. Drag sideways to
inspect the gait in profile. Each limb uses a planar two-link solve with a
fixed bend direction and a separate wrist or hock. Short ground probes
sample at most 32 times per second per paw. The pose follows the capsule,
so paw contacts are approximate, especially on sharp edges. The HUD reports
pose time per frame separately from simulation time per step.

Find the red ball to the right of spawn. Tap F within reach to strike it.
A spherical joint holds the ball under a fixed pivot. The stem is visual.
R resets the pendulum and the gait.

## Rebounds and branches

At the red wall or on the trunk press Space alone to spring back, or with
A/D to kick sideways. The adjacent ledges catch a close approach with a
clear path. A low jump can miss. Walk freely on the branches. From the fork with the default view, use D+E, A+E, W+E, W+E. Release movement after each launch. Walk or jump off the last platform. E samples nearby surfaces along movement or view and checks clearance before committing.

## Paws

F / left click uses the left paw, G / right click the right. Try the pink
piece at the front of the shelf. Behind and left of spawn, face the wide
brown crate. Tap H to shove or hold H and W to lean in and push. Only this
crate supports the two-paw stance. Ground steering uses a bounded velocity
change independent of the collision solver.

The 50-bone rig uses lumbar and thoracic flexion, sliding shoulder arcs, articulated toes, ears, jaw, paired eye pivots and a ten-link tail. The Bones toggle reveals the hierarchy. Ground probes and two-link IK place the feet without adding rigid bodies.

## Agility lane

On the right, sprint toward the yellow hurdle. Release Space with a direction
to launch. Hold longer for height and range. Release movement after takeoff
to coast, or steer gently in the air. Space alone jumps vertically.

Tap Q to roll along WASD or forward by default. Early in flight Q rotates
the pose once without changing velocity. Late presses tuck instead. On the
trunk Q still releases the grip. The camera stays level.

## Low movement and balance

Click the canvas first. Hold either Control key to crouch. W/S move cautiously.
Press A or D while holding Control for one short roll. Release Control to stand
when clear. C toggles crouch and Q plus arrows works if the browser reserves
Control shortcuts. Command shortcuts are left alone.

X toggles prone movement. WASD crawls without standing up. Control with A/D
shifts the body sideways. The capsule shrinks from 0.68 to 0.46 m. X or Space
can stand up only with room overhead. Only crouching guards against drops.
Test the narrow mint beam on the far left. Jump or stand to leave the edge.

## Motion references

Independent implementation, no imported modules or assets. Both references
are MIT licensed. The spider demo targets Three 0.169, while this project uses
0.178 and the animal package accepts 0.160 or later.

- [Cat behaviour](https://github.com/majidmanzarpour/threejs-procedural-animals/blob/c95ae49346aa8e140a924376cec6cf0073d99512/src/species/cat/behaviour.js) informed slow blinking during quiet poses.
- [Spider stance](https://github.com/majidmanzarpour/threejs-procedural-spider/blob/763f814a8e5b584630a70e911236544f2e5b88e3/src/spider/Spider.js) informed world-space paw targets during slow steps. The two-link solver still works in the sagittal plane.

## Proposed milestones

1. Stabilize controls, collision handling and foot IK across narrow supports.
2. Add expressive cat actions and object interactions.
3. Build one playable room with small goals.
4. Expand the world and progression. Consider NPCs and networking afterwards.

Hold Shift while crawling to accelerate without standing. After 30 active
seconds without input on broad, level ground, the cat stretches, washes or
naps. Face the striped post at paw distance to scratch it. Input cancels
automatic actions. Manual X stays prone. Hidden tabs pause the timer.

## Living sandbox (?lab)

The action button previews the next idle pose on stable ground. Stop on
the orange patch for a nap. Press E facing the blue bowl to drink. Crawl through
the blue tunnel with X, jump into the open carton with Space, or swipe
the cup and parcel off the back shelf. Hard impacts leave a dent or six
temporary visual fragments. Beyond the stairs, E catches the mouse at
close range and releases it. Moving away releases it too. R restores props.

Design references only, implemented independently without imported assets or code
- [Procedural Animals](https://github.com/majidmanzarpour/threejs-procedural-animals/tree/main/src/species/cat) for the ten-link tail, whiskers and grooming
- [Yuka](https://github.com/Mugen87/yuka) for wander and flee steering
- [Rapier](https://rapier.rs/docs/user_guides/javascript/advanced_collision_detection_js/) for contact impulses

### Care and materials update

Face a bowl on the right and tap E. Three servings of food and six
drinks are available. E refills empty bowls. The small treat is single-use.
Satiety and hydration are informational. Stand on the warm cushion to
knead with E, or stand sideways next to the ringed post to rub against it.
E picks up and drops the striped rubber ball. Losing support releases it.
Use F/G on the wooden dominoes behind the swing gate. The metal can
dents visually on a hard impact. R restores everything.

Independent implementations inspired by [Pet Simulator](https://github.com/Vuena/godot-pet-simulator-template)
for portions and needs, [Cheapwater](https://github.com/mqnc/cheapwater) and
[analytic water shaders](https://github.com/boona13/threejs-grass-water-shaders)
for localized wave effects. No code or assets imported.

### Contextual behaviour (lab)

Leave the controls untouched for 30 seconds on clear ground, or click
«Действие» near a prop. The label explains the current reaction. The cat
samples nearby movement and collisions four times a second. Recent actions
lose priority. Food and water are options only within reach. A completed
meal can lead to grooming and rest. The cat investigates objects and can
stalk the striped ball or mouse on level ground. Input interrupts the sequence.
The apartment has no autonomous pursuit.

Behaviour references, independently implemented with the existing skeleton:
[Cats Protection on play](https://www.cats.org.uk/help-and-advice/cat-behaviour/cats-and-play),
[tail signals](https://www.cats.org.uk/cats-blog/why-do-cats-have-tails),
[FelineVMA](https://catvets.com/resource/setting-up-for-success/) and
[Procedural Animals](https://github.com/majidmanzarpour/threejs-procedural-animals/blob/main/src/species/cat/behaviour.js).

### Lab motion and water

Use «Действие» on clear ground to sample a context-dependent pose. The cat
can sit with a wrapped tail, tuck its paws or curl up during a longer nap.
Slow steps use planted foot targets and a limited body tilt. Short pursuits
predict the target and stop when blocked. Bowl reflections use up to three
fading normal disturbances from lapping, paw swipes and object contact.

Design references (MIT, independent implementations, no imported code or assets):
- [Procedural Animals](https://github.com/majidmanzarpour/threejs-procedural-animals/tree/c95ae49346aa8e140a924376cec6cf0073d99512/src/species/cat) — posture and gait blending
- [Procedural Spider](https://github.com/majidmanzarpour/threejs-procedural-spider/tree/763f814a8e5b584630a70e911236544f2e5b88e3) — world-space footholds and support plane
- [Yuka](https://github.com/Mugen87/yuka/tree/10591304811222d6856020d5de129b39ef43b58d/src/steering/behaviors) — arrival, pursuit and avoidance
- [Cheapwater](https://github.com/mqnc/cheapwater/tree/f892228d701522fb26d8cdbcf0b360767705aedf) — combining local ripple normals

### Nine lives

Room objectives and lives persist locally. R replays the room without restoring lives.
A severe landing (impact speed above 11.22 m/s, roughly a 4.5 m free fall)
costs one life. The ninth loss starts a fresh run, preserving achievements
and unlocked locations. Sandbox trials in the controls panel are isolated.
R restores the sandbox counter. Low food or water can reduce sandbox sprint
speed by up to 10%, without costing lives.

### Finds and caches

Pick up the teal backpack on the left with E, then turn around at spawn. Use E on a small find, the teal cache or the soil patch. Each spot holds one item. The last item picked up goes in first. Use E on its original pad to put it back. The prototype limit is two items and 60 g. Large toys still travel in the cat's mouth. In the room, use E by the food or water bowl. The controls panel shows contents and discoveries.

Use the key on the optional chest left of spawn. Press E again to pack the snack. While standing still, B eats the snack and T plays with the bell. Retrieving a cache extends pickup reach by 10 cm. Digging up a find adds five points to snack nutrition. Each discovery applies once, with no stacking.

Save v4 imports v1–v3 and equips the backpack for existing v3 inventories with stored items. The room keeps finds, caches and nutrition for the current run. Discoveries persist across runs. The playground remains isolated and R clears its trial inventory.
