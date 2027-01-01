# Storybook loop: scores

Plan and rules: `LOOP2.md`. Branch `storybook`, never pushed. Before any change: `shots/s2-0` (all views, git-ignored).
The Zelda reference images sit in `references/` itself (the four `.jpg` files), not `references/totk/`. They are studied each round and never committed.

| Round | State |
| --- | --- |
| 1. Quire | kept, 6.0 (was 5.2) |
| 2. Shading and light | kept, 6.2 (was 4.8) |
| 3. Framing and sky | kept, 6.3 (was 4.8) |
| 4. Land | kept, 6.7 (was 5.3) |
| 5. Grove and Campus | kept, 6.8 (was 5.0) |
| 6. Arcade, Lab and Lighthouse | kept, 6.7 (was 5.4) |
| 7. Water | kept, 6.8 (was 5.1) |
| 8. Life | kept, 6.8 (was 6.0) |
| 9. Interface | kept, 6.6 (was 5.2) |
| 10. Projects | kept, no visual change to score |
| Final check | kept, 7.0 (was 6.3) |
| 11. Loading page | kept, 7.5 against 2.2 |

## Round 1: Quire. Kept.

- The note and the Rust, wgpu and SQLite logos were already in from "Add Quire". New: a slanted reading desk with a large open book, light coming out of its fold, and loose pages and gold dust carried off on the wind. It opens the Quire note. Under reduced motion the pages hang still.
- The vending machine no longer opens Quire, and stands in the open on the right with a lit header. Cleared away: both strings of lights and their poles, and two clumps of shrubs. The cabinets are spaced out and the signpost is clear of them.
- Fixed: walking to the Low-Level cabinet could open the island sign instead, because it was nearer. Desk and cabinets are now read from straight in front, and a test checks every sign and object in both layouts.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| 1 | 5.4 | 5.75 | new, moderately |
| 2 | 5.1 | 5.9 | new, clearly |
| 3 | 5.2 | 6.0 | new, clearly on wonder and layout |

Last critic, new version: shape 6, shading 5, light 6, color 6, composition 6, wonder 7. No score reached 8; the three tries are used.

- Flaws left: (1) the book competes with the neon arch for attention. (2) The flying pages are few and similar, and turn to chips at overview size. (3) Flat teal grass, low-contrast rock, no golden light or warm rim, in old and new alike: rounds 2 to 4.
- Critics judged stills only, so nobody has judged the pages' motion.
- Before `shots/s2-0`, after `shots/s2-1c` (`arcade`, `deskclose`, `overview`). JS 261 KB gzipped.
- To do at the end: rerun `scripts/banner.mjs`, so the note and resume pictures show the new world.

## Round 2: Shading and light. Kept.

- One low golden sun from the left, in storm and clear, with long drawn-edged shadows. Three tones per surface, violet shade, a thin warm rim, everything matte except water. Brush marks replace the old noise. Lamps lie in stepped pools and lift grass toward yellow-green. Lit surfaces stop short of blooming.
- Blossom and mushroom caps are shaded as plain round forms. Lawns have blended normals, so no triangles show. Greener grass and pines, duller bridges, cooler blossom.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| 1 | 5.3 | 6.1 | new, clearly |
| 2 | 5.3 | 6.3 | new, clearly |
| 3 | 4.8 | 6.2 | new, clearly |

Last critic, new version: shape 5.5, shading 6.5, light 6.5, color 6.5, composition 6, wonder 6. No score reached 8; the three tries are used.

- Flaws left: (1) grass is a smooth sheet with isolated tufts (round 4). (2) Cliffs are a patchwork of triangles (round 4). (3) Islands are evenly sunlit under a black storm sky, with no shafts (round 3). Also: some olive in shade near lamps, and little rim light on the character (round 8).
- The old version kept one advantage with every critic: a moodier, wetter night.
- After the last critic, one bug fix nobody has judged: softer shadow edges, which were stair-stepped on phones (8 shadow samples there, was 5).
- Grayscale: in the storm all five islands stand out, modestly; before, they did not.
- Before `shots/s2-2-before`, after `shots/s2-2c` (the bug fix shows in `shots/s2-3-before`). JS 263 KB gzipped.

## Round 3: Framing and sky. Kept.

- Islands sit closer together and the first view comes in about a quarter closer on desktop. Choosing an island moves the camera in until it fills the space beside the note.
- Clouds are fewer and larger, lit in soft steps with gold crests toward a low sun on the left. Storm shafts land on Campus, Grove, Arcade and Lighthouse and mostly stay behind the islands. Small islets hang in the haze.
- Fixed on the way: the Lighthouse label vanished on desktop; mist from a waterfall out of view hung as a stray smudge; the Read hint could poke out under the nav.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| 1 | 5.0 | 6.5 | new, clearly |
| 2 | 5.1 | 6.5 | new, clearly |
| 3 | 4.8 | 6.3 | new, clearly |

Last critic, new version: shape 6, shading 6, light 6.5, color 6, composition 7, wonder 6.5. No score reached 8; the three tries are used.

- Flaws left: (1) storm sky, clouds and rock undersides are close in value. (2) Clouds are large and soft, with a flat-bottomed one at the top center. (3) Islets and shafts are still not fully convincing. Also: gulls and the lighthouse beam nearly vanish in the clear evening; on phones the Arcade label covers its bridge (round 9).
- After the last critic, one change nobody has judged: a darker, cooler storm haze and more solid islets, for flaws 1 and 3.
- Grayscale: all five islands can be found in the storm, but less cleanly than against the old dark sky. Clear evening is the stronger of the two.
- Before `shots/s2-3-before`, after `shots/s2-3c` (the last change shows in `shots/s2-4-before`). JS 264 KB gzipped.

## Round 4: Land. Kept.

- Lawns are covered in layered clumps of grass with lighter tips, short in the open and gathering into tall drifts. Waves of wind bend and lighten them. Flowers grow in beds of one color.
- A worn earth trail with stepping stones runs from every bridge toward the island's main object, found on the walking grid so it fits both layouts. It replaces the hand-laid paths.
- Cliffs are broad faces that step in and out, in place of a patchwork of triangles. Lawns roll over a grassy lip.
- Fixed on the way: rain splashes that I had put at the wrong height, black pixels in the grass, trails that were cut off on the last island. Four new tests cover the trails.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| 1 | 5.7 | 6.3 | new, clearly |
| 2 | 5.4 | 6.4 | new, clearly |
| 3 | 5.3 | 6.7 | new, clearly |

Last critic, new version: shape 6.5, shading 6.5, light 6.5, color 6.5, composition 7, wonder 7. No score reached 8; the three tries are used.

- Flaws left: (1) rock faces meet at hard vertical seams. (2) Undersides are flat and murky. (3) Grass is still even and spiky in places, and back slopes stay one dark green. Also: the back-left rim has a hard fold, and puddles look like decals (round 7).
- After the last critic, one change nobody has judged, for flaws 1 and 2: rounder corners between rock faces, a gold edge toward the sun and cool light from below.
- Grayscale: all five tops read in both weathers. The Lab's and Arcade's back edges and all undersides are weakest in the storm.
- Before `shots/s2-4-before`, after `shots/s2-4c` (the last change shows in `shots/s2-5-before`). JS 267 KB gzipped.
- To check on real devices: this adds far more grass. If walking around Campus stutters on a phone, thin the grass first (`step` in `src/scene/foliage.ts`).

## Round 5: Grove and Campus. Kept.

- Grove: one giant glowing mushroom (ProteinLens) stands over the rest, with drops of light round its rim. The others are smaller and come in domed, flat and pointed caps with different tints. Trails lead to the giant.
- Campus: a great blossom tree leans and sweeps with the wind. Its canopy is made of petals, and a ribbon of them drifts past the hall and off the island. Reduced motion holds them still.
- Pines have soft layered skirts. Ground under trees is no longer darkened twice.
- Removed: three mushrooms at the giant's foot, one decorative mushroom in front of its stem, the dark stubs in the Grove's grass.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| 1 | 4.6 | 6.3 | new, clearly |
| 2 | 5.0 | 6.9 | new, clearly |
| 3 | 5.0 | 6.8 | new, clearly |

Last critic, new version: shape 7, shading 6.5, light 6.5, color 6.5, composition 7, wonder 7. No score reached 8; the three tries are used.

- Flaws left: (1) the giant still lights its surroundings too little. (2) Blossom looks like flakes up close. (3) Glowing threads were flat zigzags. Also: the tree hides the Campus end of the Lab bridge, and the giant hides part of the Grove's; the Arcade label touches the giant on phones (round 9).
- After the last critic, unjudged: curved, tapering threads, uneven drops of light, and inner blossom closer in color to the petals.
- Grayscale: all five islands read in both weathers, the Lab weakest in the storm.
- Before `shots/s2-5-before`, after `shots/s2-5c` (the last changes show in `shots/s2-6-before`). JS 269 KB gzipped.

## Round 6: Arcade, Lab and Lighthouse. Kept.

- Lab: a tall double helix (the Drexel note) of two thick strands, gold and blue, on a dark base with a gold ring and a few sparks. Its coil is loose enough that the bends stay round from the camera's angle.
- Arcade: the Chip-8 cabinet is now a giant under a round neon sign with the pixel invader, with a small game on its screen. Removed: the neon gate and the vending machine.
- Lighthouse: a third taller and a fifth wider, with a red door, a longer, softer beam, and gulls circling clear of the roof.
- Fixed on the way: the larger helix cut off one Lab bridge in the phone layout (the trail test caught it), grass through the dock, rocks that seemed to sit on the cottage roof.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| 1 | 5.8 | 6.7 | new, clearly |
| 2 | 5.5 | 6.8 | new, clearly |
| 3 | 5.4 | 6.7 | new, clearly |

Last critic, new version: shape 7, shading 6, light 6.5, color 6.5, composition 7, wonder 7. No score reached 8; the three tries are used.

- Flaws left: (1) the helix looks like smooth plastic tubing. (2) The big cabinet is a plain box with a sign on top. (3) The factory competes with the helix. Large surfaces have little painterly variation.
- After the last critic, unjudged: deeper blue strand, darker rungs and cabinet steps, a smaller floor, a violet VetsEZ terminal.
- Grayscale: all five islands read in both weathers; the Lab's and Arcade's back edges are weakest in the storm.
- Before `shots/s2-6-before`, after `shots/s2-6c` (the last changes show in `shots/s2-7-before`). JS 269 KB gzipped.

## Round 7: Water. Kept.

- Ponds and streams: clear teal in three soft depth bands, with slow light on the bed and short foam marks at the edge, instead of mirrors of a gray sky.
- Puddles: two or three small rounded ones an island, each placed where it fits. The old ones came from noise and were cut into triangles by paths and rims.
- Waterfalls: half as long again, widening as they drop, with foam at the lip and mist in the clouds' colors at the foot.
- Rain: rings only on water, small droplets on grass. (The old marks looked like little faces.)
- Fixed on the way: mist pushed to one side of each fall, and mist puffs with square edges.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| 1 | 5.6 | 6.7 | new, clearly |
| 2 | 5.8 | 6.9 | new, clearly |
| 3 | 5.1 | 6.8 | new, clearly |

Last critic, new version: shape 6.5, shading 6.5, light 6.5, color 7, composition 7, wonder 7. No score reached 8; the three tries are used.

- Flaws left: (1) puddles still look a little like stickers. (2) Stream and fall meet at a visible line. (3) The Lab and the back of the Arcade are the weakest in grayscale in the storm.
- After the last critic, unjudged: thicker, paler mist in clear weather, a more broken foam line, less halo round the puddles.
- Before `shots/s2-7-before`, after `shots/s2-7c` (the last changes show in `shots/s2-8-before`).

## Round 8: Life. Kept.

- Movement: a real run (lean, long strides, umbrella dragged back), a stretch in the air and a squash on landing, turning in mid-air, and legs that ease in and out of a walk. The shadow stays on the ground.
- Ground: dust from running and landing, splashes in puddles and streams, and grass that parts round the feet.
- Motes: soft round lights that wander, where there were flat hexagons. A few fireflies by each pond.
- Creatures: larger gulls with arched, darker wings that keep apart; a smooth fish that curves with its leap and stays over its pond.
- Camera: a damped spring, so it gathers speed as softly as it loses it.
- Fixed on the way: the umbrella's red hook sat at the mouth in profile and looked like a tongue.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| 1 | 5.9 | 6.6 | new, clearly |
| 2 | 6.3 | 6.8 | new, clearly |
| 3 | 6.0 | 6.8 | new, clearly |

Last critic, new version: shape 6.5, shading 6.5, light 7, color 7, composition 6.5, wonder 7. No score reached 8; the three tries are used.

- Flaws left: (1) the long coat hides most of the legs, so the walk and the landing look mild. (2) A gull sometimes passes behind a label. (3) The cat mostly sits still.
- After the last critic, unjudged: crisper two-tone dust, splashes in streams, a shadow that leans away from the sun.
- Critics saw only stills. How the movement and camera feel has to be checked by hand.
- Before `shots/s2-8-before`, after `shots/s2-8c` (the last changes show in `shots/s2-9-before`).

## Round 9: Interface. Kept.

- Text: the pixel font is only for the name and titles. Buttons, signs, hints and key caps use IBM Plex Mono at medium weight.
- Look: thick-lipped keys became soft matte shapes with a warm edge along the top, a shaded base and faint brush strokes on the cards.
- Signs: hang on two ropes pinned to the rock. On phones they stay clear of bridges, the joystick and the Read button, and go completely behind an open note.
- Reading: the role has its own line, dates and places don't split, and the header buttons and bottom bar fade out behind the panel.
- Note pictures and the resume banner were retaken from the new world.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| 1 | 5.0 | 6.4 | new, clearly |
| 2 | 4.8 | 6.3 | new, clearly |
| 3 | 5.2 | 6.6 | new, clearly |

Last critic, new version: shape 6.5, shading 6.5, light 6.5, color 7, composition 7, wonder 6. No score reached 8; the three tries are used.

- Flaws left: (1) it is still a tidy web interface over a better-crafted world. (2) On phones, the Arcade sign's pins can miss the rock when zoomed in. (3) Gulls sometimes cross a sign.
- After the last critic, unjudged: softer brush strokes and lighter secondary buttons.
- Before `shots/s2-9-before`, after `shots/s2-9c` (the last changes show in `shots/s2-final-before`).

## Round 10: Projects. Kept.

- `npm run new-project` asks seven questions, writes the note and places a cabinet (Arcade), mushroom (Grove) or terminal (Lab) on a free spot. Three spare spots each.
- Refuses a title already in use, a bad link and a full island, and writes nothing until the last answer.
- Tests fill every spot in both layouts: each object can be reached from every bridge, opens its own note, and stays off trails and water.
- Filling the spots by hand found one Lab spot that stole the signpost's prompt. It was moved and now has a test.
- No critic: nothing changes on screen until a project is added. All nine spots filled: `shots/s2-10-full`.

## Final check: one artist. Kept.

A new critic viewed the whole site and named the five things that least looked like one artist made them. All five were changed:

1. Back banks like clipped hedges: half the height, gentle slopes, and they sink away well before each bridge.
2. Faceted rocks and octagonal stepping stones: worn round, with irregular slabs on the trails.
3. Pines against the blossom tree: drooping, scalloped boughs on the pines, and a calmer middle on the blossom.
4. Flat teal islets: firs, uneven rock with a lit side, more haze.
5. Puddles like decals: one an island, two in the Grove, with a thin wet edge.

Also fixed: glowing threads that broke into dots, and pale wet streaks on the grass under lamps.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| Final | 6.3 | 7.0 | new, clearly |

Final scores: shape 7, shading 7, light 7, color 7, composition 7, wonder 7. No score reached 8.

- After this critic, unjudged: a blocky pale reflection in the puddles was removed.
- Triangles drawn per frame: 746,000, up 9% from 681,000 before the final check. JS about 274 KB gzipped.
- Before `shots/s2-final-before`, after `shots/s2-final`. The whole loop: before `shots/s2-0`, after `shots/s2-final`.

### Still weak

- In the storm, the Lab and the right side of the Arcade are close in tone to the clouds behind them.
- Cliffs are big flat planes that now look harder than the rounded rocks on top.
- Puddles still look a little like decals, and the distant islets are thin and faint, most of all in clear weather.
- Storm light shafts cross the scene without brightening the land they hit.
- Grass is separate tufts over smooth green when seen up close.
- Gulls sometimes cross a sign. Bridge planks look loose up close.
- The long coat hides most of the walk, and the cat mostly sits still.
- The interface is tidy but less crafted than the world behind it.

## Round 11: Loading page. Kept.

Asked for after the loop. The page used to be an empty purple screen with the header and bar floating on it, then the whole world faded in.

- While it loads: the world's own sky, slightly out of focus, with the name large in the middle and a rope of five lanterns strung between two clouds. A lantern lights for each real step (page, world code, world built, character, first frames drawn).
- Then the name goes up to the header, the clouds slide off the islands while the camera settles, and the signs and buttons come in last.
- The pictures come from the real sky (`node scripts/loading-art.mjs`, run it again if the sky changes). Nothing but CSS moves, so it stays smooth while the world is being built.
- "Plain resume" and the skip link work from the start. Reduced motion gets one short fade. No JavaScript, no WebGL and links straight to a note still work.

| Blind critic | Old | New | Winner |
| --- | --- | --- | --- |
| 1 | 2.2 | 6.5 | new, clearly |
| 2 | 2.3 | 7.5 | new, clearly |
| 3 | 2.2 | 7.5 | new, clearly |

Last scores: shape 7, shading 7, light 8, color 7, composition 8, wonder 8. Smoothness of the transition, asked separately: 7.

- Fixed between critics: the name crossing the islands, lanterns never all lit, clouds with hard or dark edges, a rope hanging from nothing, clouds dissolving over the Campus, a muddy crossfade, and a white blank tab before the first paint.
- Flaws left: (1) the sky behind is softer and grayer than the clouds in front, which can look like a low-resolution placeholder. (2) Almost everything is mauve until the islands appear. (3) It costs time: on a simulated 4G connection the islands show at about 2.0 s and everything is in by about 2.7 s, against about 1.1 to 1.4 s before.
- After the last critic, unjudged: the rope fades before its clouds leave, the islands turn solid faster, and phones held sideways get their own layout.
- Adds about 60 KB of pictures. JS still about 274 KB gzipped.
- Before `shots/s2-11-before`, after `shots/s2-11` (films of the page loading, `node scripts/load-shots.mjs`).
