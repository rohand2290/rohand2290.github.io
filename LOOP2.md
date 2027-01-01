GOAL
Make this the most beautiful stylized floating-island world it can be. The
reference is the art direction of Zelda: Tears of the Kingdom: painterly
cel-shading, sky islands above a sea of clouds, glowing haze and a sense of wonder.
Apply that to my own world in Rosé Pine. Not photorealistic. Take techniques from
the game, never its characters, symbols, architecture, music or assets.

KEEP
- Five islands, walking, bridges, notes, weather modes, /resume/, reduced motion,
  keyboard access and my copy in content/.
- No Blender, downloaded models or new packages.
- Work on a branch called storybook. Never push or merge to main, it auto-deploys.
- If references/totk/ has images, study them before each round. Never commit them.

STYLE RULES (these settle every argument, including with critics)
- Shading: soft cel-shading. Two or three clean tones per surface with a slightly
  soft edge between them, cool tinted shadows and a thin warm rim light. Matte,
  never glossy plastic.
- Surfaces: painterly. Subtle brush-like color variation on grass, rock, wood and
  plaster, made in shaders. No noise, speckle or photo textures.
- Shapes: clear, rounded silhouettes that read at a glance. Broad planes on rock.
  No stacked blocks.
- Grass: lush and layered, moving in visible waves of wind, with lighter tips.
- Sky: tall, sculpted clouds with warm lit edges and cool undersides, fading into
  haze. Quieter than the islands. Small distant islets add scale.
- Light: one low golden light from one direction. In the storm, shafts of it break
  through the clouds. Lamps and windows glow gold and never turn grass brown.
- Color: Rosé Pine dusk. Iris and base for sky and shadow, pine and foam for plants
  and water, gold for light, rose and love for accents. Bright enough to feel
  magical, not murky. Vary the greens, and don't let it all become purple and teal.
- Value: the islands are the clearest thing on screen. In a small grayscale copy,
  all five still stand out from the sky.
- Magic: a few drifting motes, glowing plants and soft light trails. Restrained.
- Detail: one hero object per island with calm space around it. Remove clutter
  before adding anything.

QUIRE (round 1)
If content/arcade/quire.md is missing, create it exactly like this:

---
island: arcade
title: Quire
eyebrow: Arcade · Tools
summary: A fast, keyboard-driven PDF reader for macOS, written in Rust.
links:
  - { label: Repo, href: "https://github.com/rohand2290/quire" }
  - { label: Download, href: "https://github.com/rohand2290/quire/releases" }
order: 0
---
Quire is a PDF reader for papers and problem sets, driven by vim-style keys. Pressing `gd` on a citation, figure, or theorem previews it without losing your place. It also has split view, a reading ruler, and highlights that export to Markdown. When a PDF changes on disk it reloads on its own, which helps with LaTeX and Typst builds.

PDFKit handles the PDFs, AppKit the window, and wgpu on Metal the drawing, so dark mode is a recolor on the GPU. The core is a state machine that takes events and returns effects and a frame to draw. That keeps most of the logic separate from macOS, so it builds and tests on any OS. CI requires 80% line coverage on those platform-independent crates.

Stack: Rust, wgpu, Metal, AppKit, PDFKit, SQLite

Add Rust, wgpu and SQLite logos in src/content/stack.ts if missing. The tests need
every Arcade project to have its own object, so build Quire one: a reading desk
with a large open book, its pages glowing and a few lifting off in the wind. It
opens the Quire note. Remove "item": "quire" from the vending machine if it's there.

ROUNDS, in this order
1. Quire, as above.
2. Shading and light: the cel-shading, rim light, shadow color and golden light,
   applied to everything at once.
3. Framing and sky: larger islands on screen, a closer camera when visiting one,
   sculpted clouds, haze, light shafts and distant islets.
4. Land: painterly terrain, rock undersides, wind-blown grass, flowers and paths
   that link each bridge to the hero object.
5. Grove and Campus: one giant glowing mushroom with smaller varied ones, and a
   sweeping blossom tree with petals drifting off the island.
6. Arcade, Lab and Lighthouse: a strong hero object and silhouette for each.
7. Water: clear stylized water, a few soft puddles, and long waterfalls that
   dissolve into mist and cloud.
8. Life: the player's walk, run and landing, creatures, motes and camera easing.
9. Interface: match the new look, fix any overlaps on phones, and keep text crisp.
10. Projects: add `npm run new-project`, which asks for the details, writes the
    note and places an object in a free, walkable spot. Give Arcade, Grove and Lab
    3 spare spots each. It fails clearly when an island is full. Explain it in the
    README.

EACH ROUND
1. Capture the affected views on desktop and phone before changing anything.
2. Make the change. Fix shape and color first, then light, then effects.
3. Show a fresh critic the old and new shots as X and Y in random order, with the
   style rules and references/totk/ if it has images. It acts as a harsh art
   director: it picks a winner, scores both from 1 to 10 on shape, shading, light,
   color, composition and wonder, and names the 3 worst flaws.
4. Fix those flaws and judge again with a new critic. Do this up to 3 times, and
   stop early once every score is 8 or higher.
5. Keep the best version only if it beats the old one and tests and build pass.
   Otherwise revert it and say why.
6. Commit, log scores, flaws and before and after shots in SCORES2.md, and continue.

After round 10, have a new critic view the whole site and name the 5 things that
least look like one artist made them. Fix those, then end the loop. Finish with
before and after shots, final scores and an honest list of what's still weak.

SITE LIMITS
- Target 60 fps on a normal laptop and 30+ on a mid-range phone. Slow devices get
  simpler effects automatically. Pause rendering in hidden tabs.
- JS stays under 300 KB gzipped. Text meets WCAG AA. No console errors.
- Headless frame rates aren't real. Tell me what to check on my own devices.
- If usage runs low, commit, update SCORES2.md and stop cleanly.
