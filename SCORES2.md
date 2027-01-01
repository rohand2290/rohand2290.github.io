# Storybook loop: scores

Plan and rules: `LOOP2.md`. Branch `storybook`, never pushed. Before any change: `shots/s2-0` (all views, git-ignored).
The Zelda reference images sit in `references/` itself (the four `.jpg` files), not `references/totk/`. They are studied each round and never committed.

| Round | State |
| --- | --- |
| 1. Quire | kept, 6.0 (was 5.2) |
| 2. Shading and light | kept, 6.2 (was 4.8) |
| 3. Framing and sky | |
| 4. Land | |
| 5. Grove and Campus | |
| 6. Arcade, Lab and Lighthouse | |
| 7. Water | |
| 8. Life | |
| 9. Interface | |
| 10. Projects | |
| Final check | |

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
