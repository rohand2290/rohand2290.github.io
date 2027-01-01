# Overcast Archipelago

Floating voxel islands in a rainstorm. 

```sh
npm install
npm run dev       # http://localhost:5173  (plain resume at /resume/)
npm run build     # static site in dist/, deploy anywhere 
npm run preview
```

## Editing content

All copy lives in `content/`; no code changes needed.

- `content/site.json`: name, full name, tagline.
- `content/islands.json`: islands (position, phone position, footprint, label anchor, props) and bridges (weight 1–3).
- `content/<island>/<item>.md`: one note per file. Front matter feeds the note card, and the body feeds the
  Read note panel. Add a file to add an item; `order` sorts items. Links whose href is still a
  `[PLACEHOLDER]` show as dashed, unclickable buttons until you fill them in.

### Adding a project

```sh
npm run new-project
```

It asks for the island, title, summary, kind, repo link, stack and one paragraph. Then it writes
`content/<island>/<title>.md` and places an object that opens the note: a small cabinet in the Arcade, a glowing
mushroom in the Grove or a terminal in the Lab. The project also appears on `/resume/`. Nothing is written until
the last question is answered, so Ctrl+C is safe.

The Arcade, Grove and Lab have three spare spots each, listed as `spares` in `content/islands.json`. They are clear
of trails, water and bridges in both the desktop and phone layouts, and `npm test` checks that they stay that way.
When an island is full the command says so and stops. To free a spot, delete the project's note and its line in that
island's `props`. To add a spot, add its `[x, z]` to `spares` and run `npm test`.

`/resume/` is generated at build time from the same files, so it never drifts and works without JavaScript.
Drop a `public/resume.pdf` in and the resume page grows a "Download PDF" button automatically.

## Audio

Thunder and rain are synthesized with Web Audio by default. To use recordings instead, add
`public/audio/thunder-1.ogg`, `thunder-2.ogg` and `rain-loop.ogg`, and they're picked up automatically.

Interface cues are synthesized too: each is a short tick plus FM plucks in D major, with a small
room reverb and a limiter. Opening cues rise and closing cues fall. Tune them in `play()` in `src/weather/audio.ts`.

## Layout

```
src/
  main.ts           wires the HTML layer, input, routing; lazy-loads the 3D world
  scene/            camera.ts (fixed iso ortho), voxels.ts (instanced batches), islands.ts, bridges.ts, props/
                    lighting.ts (shared material, shadows, lamps), sky.ts (clouds), postfx.ts (reflections, bloom, tone), foliage.ts, waterfall.ts
  weather/          rain.ts (GPU streaks), lightning.ts, lights.ts (lamps, smoke, beam, puddles), audio.ts
  ui/               labels.ts, note.ts (note + Read panel), nav.ts, header.ts, router.ts
  content/          load.ts (browser), frontmatter.ts (shared with the build), types.ts
plugins/resume.ts   builds /resume/index.html
```
