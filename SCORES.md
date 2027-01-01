# Loop scores

Branch `polish-2`, never pushed. Baseline `shots/loop-0`. Rules are in LOOP.md.

| # | Area | Baseline | Latest accepted | Rounds | 8+ in a row | State |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Mushrooms, lighthouse roof, rocks | 4.8 | 7.1 | 1 | 0 | open |
| 2 | Clouds and sky | 5.5 | 7.2 | 4 | 0 | parked |
| 3 | Light, shadow, color separation | 6.0 | 7.2 | 2 | 0 | open |
| 4 | Water, waterfalls, puddles, rain | 5.2 | 7.0 | 5 | 0 | parked |
| 5 | Island composition, props, focal points | 6.3 | 7.3 | 1 | 0 | open |
| 6 | Player, creatures, motion | 4.5 | 7.3 | 1 | 0 | open |
| 7 | Interface and phones | 6.2 | 7.6 | 2 | 0 | open |

## Baseline flaws (fresh critic, loop-0)

1. Caps are stepped discs with no dome or underside, and the broken top ring looks like a smile. The lighthouse roof is a pile of rings. Rim rocks are perched balls, tower rocks are cubes.
2. Clouds are blurry smears with no authored shapes. The phone sky is near empty. Clear weather is still a muddy overcast.
3. Lamp light lands as blotchy stains. The reflection below the helix is a ragged patch. Purple rock sinks into purple sky.
4. Puddles are flat decals with no bank. Waterfalls start abruptly at the lip with no stream, and end in a grey puff.
5. Empty lawn between props, no path linking the Lab's props. The dock has grass poking through it. The marquee crowds the small cabinet.
6. Player is a box head with two square eyes. The umbrella is a tilted stack of slabs with no visible handle. Gulls are plank crosses that overlap and hide the lamp.
7. Header covers the Lab on phones. The Arcade label is cut off. The note covers its island. The phone's bottom third is a wall of controls. Resume uses another font.

## Rounds

### Round 1: area 6, player, creatures, motion. Accepted.

- Change: the player is now a rounded figure in a flared raincoat with a peaked hood, face, wellies and a striped umbrella over the shoulder. Gulls and cat resculpted to match, and gulls now circle above the lighthouse roof.
- Critic: new 7.3, old 3.4, "decisively". It judged motion from six stills, so timing and easing are unjudged.
- Flaws: (1) stiff walk, only the boots and far arm change across `walk-strip`. (2) The umbrella hides the head from the side and back, and sits too far left to shelter them. (3) Gull wings are flat creased strips with tips that vanish into the sky, and the cat is a small orange blob against a glowing facade. Minor: the contact shadow is a hard disc.
- Next idea for this area: bob, squash, lean and roll per footfall, coat hem swing, umbrella lag; raise and center the canopy; curved wings with paler tips; soft contact shadow.
- Tools: `node scripts/strip.mjs <out.jpg>` makes the walk strip. New shots: hero, heroside, heroback, gulls. The matching "before" set is `shots/loop-0x`. The accepted set is `shots/r1`.
- Next round: area 1 (4.8) is now the lowest.

### Round 2: area 1, mushrooms, lighthouse, rocks. Accepted.

- Change: `src/scene/forms.ts` adds sculpted shapes. Mushrooms have domed spotted caps, a lit rim and curved stems. The lighthouse is one smooth banded shaft with a railed gallery and a swept cone roof. All rocks are plane-cut boulders, sunk in at the foot of the banks.
- Critic: new 7.1, old 4.8.
- Flaws: (1) caps look like shiny plastic near-clones, with faint banding on the lower domes, and the small ones stand in even rows of three. (2) Rocks are scattered, not composed: round ones perch on the Lighthouse ridge, one cluster collides with the cottage chimney, one hangs off Campus's left rim. (3) The lighthouse door is a black hole, the window is a pale block, and the roof has faint streaks where it needs clear panels and a crisp eave.
- Next idea for this area: matte two or three tone caps with no grooves; three or four silhouettes (flat parasol, tall bell, tilted dome, young button) with varied lean and height; uneven clusters; place rim rocks by hand; panelled door and framed window.
- Also seen: two gulls still overlap above the roof in some frames.
- New shots: shroomclose, towerclose. Before set `shots/r2-before`, accepted set `shots/r2` (all views).
- Next round: area 4 (5.2) is now the lowest. The whole-site check is due after round 4.

### Round 3: area 4, water. Accepted.

- Change: streams (a new `stream` prop in `content/islands.json`) run from a pond to each waterfall. Ponds have sunken earth banks, shallow and deep water, stones, reeds and lily pads. The falls leave the stream clear, whiten over the lip and tear into spray. The shoreline is baked into the ground map's alpha channel.
- Critic: new 6.7, old 4.6. It could not judge flow speed, ripple timing or whether the speckle crawls.
- Flaws: (1) noisy speckled reflections in the Grove stream, its right pond, and on wet ground right of the small arcade cabinet. (2) The stream-to-fall join shows: color change at the lip, a grass tuft poking through, a sharp kink above it in the Grove, no lip foam or thickness. (3) Hard white smears on the surface, weak depth gradient, windows and lamps barely register, and the even brown bank reads as an outline. Minor: Arcade pond is cramped by the sign and tiles, and storm ground has no real puddles.
- Next idea for this area: replace the per-pixel noise in the reflection pass with smooth, vertically stretched blur; one material and foam carried over the lip; vary the bank width; keep grass off the falls.
- Note: terrain albedo now has an explicit 0.604 factor. The old puddle code applied it by accident, and removing it brightens every lawn.
- New shots: pondclose, fallclose. Before set `shots/r3-before`, accepted set `shots/r3` (all views).
- Next round: area 2 (5.5) is now the lowest. The whole-site check follows it, after round 4.

### Round 4: area 2, clouds and sky. Accepted.

- Change: `sky.ts` paints rows of cumulus with drawn outlines, lit crowns and shaded bellies: two rows of loose banks high up, three rows of cloud sea below. Clear evening is a pink and violet sunset. Less mist over the bottom of the frame. The sky is drawn at a higher resolution, so it costs more: check on a real phone.
- Critic: new 7.1, old 4.8. It could not judge drift, parallax, flash timing or shimmer.
- Flaws: (1) lightning barely lights the sky: no hot core or falloff, and on phones the bolt lands behind the name with no cloud near it. (2) The upper bank (top right) breaks into lumpy columns with ragged bottoms and stray specks. (3) Lopsided: upper left is empty, so the storm has no ceiling. The near clouds on phones are smooth dough, with a pointed artifact at lower right of `lighthouse-phone` (570, 1520). Island undersides are close in value to storm clouds.
- Next idea for this area: lightning as a local light inside the clouds, near white by the bolt and falling to dark silhouettes; a dark storm ceiling across the top that the bolt comes out of; more small heads on the near clouds on phones.
- Before set `shots/r3`, accepted set `shots/r4` (all views).

### Whole-site check after round 4: one artist? No, but close (6.5 of 10).

- Unified: palette, lighting, terrain. Not unified: smooth toy forms, faceted low-poly and stepped blocks share the same frames.
- Doesn't fit, worst first: (1) Campus hall, stair-stepped roofs and notched windows [area 5]. (2) Resume page, no display font or scene art [7]. (3) Yellow pond creatures, unreadable block stacks [6]. (4) Blossom tree, coarse balls on a square post [5]. (5) Chimney smoke, hard rocks [2]. (6) Clouds softer than the crisp islands [2]. (7) Arcade cabinets and Lab data props, plain boxes [5]. (8) Blotchy lamp pools, a stray light sliver and speckle on wet ground [3]. The player is large next to the hall.
- Rule to adopt: lighthouse and cottage are the reference. Sloped planes or smooth curves, soft bevels, facets only on rock and terrain, no stair-stepping. Start with the Campus hall.
- This critic's own area scores, for reference only (not blind pairs, so not counted toward "done"): 1: 7.5, 2: 6.5, 3: 7, 4: 6.5, 5: 7, 6: 7, 7: 6.5.
- Nothing to reopen: every area is still open.
- Next round: area 3 (6.0) is now the lowest, then 7 (6.2) and 5 (6.3). Next whole-site check is due after round 8.

### Round 5: area 3, light, shadow, color separation. Accepted, narrowly.

- Change: smooth lamp pools in each lamp's own hue, centered under the lamp. Stronger key light with cooler shadows, broad cloud shade and a brighter middle on each island. Darker rock with a lit lip. Turf no longer mirrors anything. Level lawn shares one normal, which removed the stray sliver. Evenly spread reflection rays in place of random ones.
- Critic: new 6.6, old 6.3, "narrowly". It could not judge shimmer, reflection stability in motion, beam sweep or flicker.
- Flaws: (1) lamplight turns teal grass a chalky khaki, and shadows inside the pool go rusty brown (`heroside`). (2) The Arcade ground looks dry in heavy rain: neon leaves almost no reflection. The old version was better on wet ground. (3) The Campus plinth, steps and cat clip to white, and a blue-violet wash merges the Grove's ground, shadows and mushrooms.
- Own note: evenly spread rays leave a faint regular pattern in the Grove stream and right pond, up close.
- Next idea for this area: keep the pools, and add storm-only wet reflections as soft vertical streaks below each lamp, window and neon tube, blurred in their own pass and fading with distance. Less scatter where ground is in shadow, lower lamp power on white walls, less violet scatter in the Grove.
- Before set `shots/r4`, accepted set `shots/r5` (all views).
- Next round: area 7 (6.2) is now the lowest, then 5 (6.3).

### Round 6: area 7, interface and phones. Accepted.

- Change: raised key buttons, island names as signs hung on ropes, an island dock with drawn icons that is a tab bar on phones, a one-row phone header, rounded note and reading boards with a cloud foot, and a resume page with the game's fonts and a rendered picture of the islands. On phones the three toggles show icons only; their text stays for screen readers.
- Critic: new 6.9, old 4.9. It could not judge hover, press, focus, motion, joystick feel, or whether icon-only buttons are understood.
- Flaws: (1) Too much interface at rest, and island names appear twice (signs and dock). The hint strip looks like debug text. (2) On phones the tagline runs across the Lab when it is under the header, and sits away from the name. (3) The reading panel is a slab of text with an empty lower half, an orphaned "CA", no picture of the island, and flat clip-art clouds. Minor: sign ropes barely meet the rock, and the name overlaps the lighthouse on the phone resume.
- Next idea for this area: show the hint, then fade it once the visitor has moved (keep the copy reachable); pull the tagline up under the name; a rendered picture of the island at the top of the panel; softer clouds to match the sky. A single settings menu would change the controls, so ask the user first.
- `node scripts/banner.mjs` renders `public/islands.webp`. Run it again after the last round so it matches the final islands.
- Before set `shots/r5`, accepted set `shots/r6` (all views).
- Next round: area 5 (6.3) is now the lowest. Start with the Campus hall, per the whole-site check.

### Round 7: area 5, island composition, props, focal points. Accepted.

- Change: Campus hall rebuilt with sloped tile roofs, round arches, pale trim, a round apse and tower spires. Blossom tree with a curved trunk and full round heads. Arcade cabinets with cut-out side panels, leaning screens, decks and lit signs. Lab helix as two bead strands joined by rungs, a stone path past the Lab's props, and puffy chimney smoke. Shrubs and a bench on Campus, the Lab and the Arcade. The Arcade pond's basin now lines up with its stream.
- Critic: new 7.3, old 6.2, "clearly". The Grove's and Lighthouse's own props did not change this round.
- Flaws: (1) Arcade: the marquee frames bare grass with the cabinets off to one side, the bench and shrub look dropped in, the sign, reeds and pond crowd the front corner of the floor, and no path links the bridges to it. (2) Grove: no dominant focal point, about seven large mushrooms of similar shape and value, small ones in stiff rows, plain grass in the front third. (3) Lab: the terminal is a plain black box stranded at the back, the factory and helix compete, and the path stops short of the helix and both front bridges.
- Next idea for this area: one route per island, from each bridge to a hero object on a raised mound or terrace, with other props grouped along it. Start with the Grove: one giant mushroom on a mound and the rest clearly smaller. Then center the cabinets under the marquee and rebuild the terminal. Raised ground needs walking heights in `navGrid.ts`, or a mound that blocks walking.
- JS is now 249.9 KB gzipped (was 239.4), limit 300.
- Before set `shots/r6`, accepted set `shots/r7` (all views).
- Next round: area 3 (6.6) is now the lowest. The whole-site check follows it, after round 8.

### Round 8: area 3, light, shadow, color separation. Accepted.

- Change: a half-size streak pass in `postfx.ts` gathers only light sources and draws them down the wet ground, broken up by a film mask on the turf. Full mirror rays are now for water only. The key light falls back inside lamp pools, lamps level off on pale walls, and the Grove's violet glow is weaker (1.5 to 1.0).
- Critic: new 7.2, old 6.7, "modest margin". It could not judge shimmer or sliding of the streaks in motion, ripples in the reflections, lightning, the beam sweep or neon flicker.
- Flaws: (1) `heroside`: the warm pool is a muddy grey-brown with rusty shadows; the old, brighter gold pool was cleaner here. (2) `heroside`: streaks are straight, even bars, not broken by grass, ripples or puddles, and one pale column falls from the umbrella. (3) `arcade-desktop`: the gold streak behind the arch is a smear detached from its sign, pink neon barely colors the ground, and the right pillar merges with its shadow. Also: weak key in storm shots, with grass, banks and pines in one narrow teal range.
- Next idea for this area: a puddle mask. Sharp, rippled reflections in distinct puddles, softer ones on stone and tile, almost none on grass. A cleaner gold pool with no rust in its shadows. Pines and banks a step away from the lawn in value. Streaks from light sources only (mark them in the scene buffer; the brightness threshold lets the umbrella through).
- The streak pass runs on every device: check speed on a real phone.
- Before set `shots/r7`, accepted set `shots/r8` (all views).

### Whole-site check after round 8: one artist? Close (7 of 10, was 6.5).

- Unified: palette, camera, mood, island construction, warm windows, buttons. Not unified: smooth glossy forms and faceted ones side by side, against blurred clouds; detail jumps from the ornate hall to near-blank boxes.
- Doesn't fit, worst first: (1) glossy mushroom caps with smeared banding, beside flat pines [area 1]. (2) Clouds without a designed silhouette on phones, and ragged chunks at top right in clear weather [2]. (3) Knobbly smoke beads [5]. (4) Blossom like clay, on a jointed trunk [5]. (5) The hall is far finer than other buildings [5]. (6) Player like vinyl, white ring under the boots, umbrella hides the face [6]. (7) Muddy lamp pools [3]. (8) Hatched noise in the Grove stream and Arcade pond, hard-edged falls [4]. (9) Cyan network like a debug overlay [5]. (10) Lab terminal is a blank box, helix outshines the factory [5]. (11) Rowboat is crude [5]. (12) Gulls brighter than the lamp [6]. (13) Beam is a flat tan wedge [3]. (14) On phones the Grove sign reads as the Lighthouse's, the Lab sign covers the Grove's edge, and the resume name runs over the lighthouse [7]. (15) Flat circle clouds in the panel [7].
- Conflict to settle: this critic wants broad matte facets everywhere; the last one wanted smooth curves with facets only on rock. Keep last time's rule, since the player and lighthouse follow it, and take the shared part: matte three-tone shading, no gloss, and only real light sources glow. Start with the mushrooms.
- This critic's area scores, for reference only (not blind pairs): 1: 6.5, 2: 6, 3: 7, 4: 6.5, 5: 7, 6: 7, 7: 7.
- Nothing to reopen: every area is still open.
- Next round: area 4 (6.7) is now the lowest: the hatched noise in the streams and the join between stream and fall. Next whole-site check is due after round 12.

### Round 9: area 4, water, waterfalls, puddles, rain. Accepted, narrowly.

- Change: rain puddles in the dips of the lawn that mirror what stands over them. Water reflections use fixed rays refined onto the surface, so the hatched noise is gone. Thin flow lines in place of white smears, banks of uneven width, smoother bends before the Grove and Campus falls. Falls keep the stream's color until the lip, more mist below, no grass in the falls.
- Critic: new 6.3, old 5.8, "narrowly". The score is below round 3's 6.7: a different, harsher critic (it gave the old version 5.8), so scores between rounds are not directly comparable. It could not judge flow speed, looping, shimmer, flicker of reflections as the view moves, or the bottom of the falls.
- Flaws: (1) `fallclose`, `grove`: reflections of mushroom caps are flat, ragged lilac patches that look like missing textures, in puddles and mid-stream. (2) `flow3`, `flow4`: the stream ends in a rounded outlined lip on top of a separate fall strip, and white starts at a hard horizontal line. The old version's join was better. (3) `pondclose`: puddles look like cut-out decals (boomerang shape, big flat blue sheet), with no damp margin or depth, and turn into grey patches in clear weather. Also: white flow lines are thin and angular, like vectors.
- Next idea for this area: fade reflections with distance and angle, blur them, and break them with ripples. Blend puddles through a dark wet margin, and dry them up in clear weather. Run the stream's own shader over the lip, or draw stream and fall as one ribbon, so there is one surface. Softer, wider flow lines.
- New shot: `flow` (four frames, a fifth of a second apart). JS 251.6 KB gzipped.
- Before set `shots/r8`, accepted set `shots/r9` (all views).
- Next round: area 4 (6.3) is still the lowest, so it goes again.

### Round 10: area 4, water, waterfalls, puddles, rain. Accepted.

- Change: water mirrors in its own half-size pass, blurred, fading to sky with height and stirred by raindrop rings. Puddles have soft edges and a damp margin, and dry up in clear weather. The stream's own surface runs over the lip, and the sheet bends over the edge before it drops. Softer, wider flow highlights.
- Critic: new 6.9, old 5.9. It could not judge speed, looping, shimmer, stability of reflections as things move, or stream motion on phones.
- Flaws: (1) `flow`: the main Campus puddle shows a flat mauve slab with a hard vertical edge that doesn't read as the hall, and the player has no clear reflection, only a dark disc underfoot. The old puddles were easier to read here. (2) `fallclose`, `flow2`: at the lip, teal turns pale blue along a nearly straight, comb-toothed line, with no thickness, curl or foam. (3) `grove`, `pondclose-phone`, `labclose`: many puddles are faint lawn-colored outlines, weaker than the light streaks suggest.
- Next idea for this area (its last round before parking): find what the slab is (probably a wall whose hidden faces the screen can't show) and fall back to sky where the ray lands behind something. Stronger, darker puddles, fewer of them. A foam roll along the lip, whitening at a different distance for each strand.
- Before set `shots/r9`, accepted set `shots/r10` (all views).
- Next round: areas 4 and 7 tie at 6.9. Area 7 goes next, since it has had one round and water three.

### Round 11: area 7, interface and phones. Accepted.

- Change: the reading panel opens on a rendered picture of its island (`public/notes/*.webp`), fits its content, and hides the card behind it; the flat clouds are gone. The controls line shares a board with the island buttons, has keycaps, and tucks away after two units of walking. It returns on hover or focus on desktop, and stays hidden for the rest of the visit on phones. Smaller signs with longer ropes; the Grove and Lab signs moved on phones. Tagline sits under the name on phones, and the resume name no longer covers the lighthouse.
- Critic: new 7.6, old 6.6. It could not judge motion, hover, focus, joystick feel, panel scrolling on phones, or safe areas.
- Flaws: (1) `panel-desktop`: the panel cuts through the header buttons and dock, the body is one block of monospace text, and the role line wraps inside "Santa Clara, CA". (2) `prompt-phone`: the tagline prints over the Lab once the camera moves in, and a clipped sign shows under Plain resume. (3) `lab-desktop`: the note card is jammed under the tagline, with an empty top row and no picture, and the Campus sign nearly touches the dock. Minor: controls text is small and dim, and "Lighthouse" sits close to the edge in the phone tab bar.
- Own note: at 320 px, "Hide stick" covers part of the Campus sign.
- Next idea for this area: fade the header and dock out while the panel is open. Role, dates and place on separate lines, with more leading (wording and paragraphs are the owner's, so don't split the text itself). A strip of the island picture on the desktop card, with more space above it. A stronger header scrim on phones, and hide signs that touch the header.
- `node scripts/banner.mjs` now draws the resume banner and all five note pictures. Run it again after the last round.
- JS 251.7 KB gzipped.
- Before set `shots/r10`, accepted set `shots/r11` (all views).
- Next round: area 4 (6.9) is now the lowest. It is water's fourth and last round before parking. The whole-site check follows it, after round 12.

### Round 12: area 4, water, waterfalls, puddles, rain. Rejected and reverted. Area parked.

- Tried: mirror hits only where the ray really crosses a surface, shaded undersides, brighter sky in reflections, crisper and darker puddles, lumpy foam over the lip with each strand paling at its own distance.
- Critic: new 6.4, old 6.9, "narrowly". It could not judge flow, looping, shimmer, rain rhythm, or clear-weather water up close.
- Why it lost: the foam read as smeared white blobs with a hooked loop, and the crisper puddles as flat grey-blue cut-outs. It did prefer the new main Campus puddle, with its lit windows and sky.
- What is holding the area back, in the accepted version: (1) `flow`: the main Campus puddle still shows a flat mauve slab beside a dark block. (2) `flow`, `fallclose`: stream turns to fall along a nearly straight line, with no thickness, curl or foam. (3) `labclose`, `fallclose`, `pondclose-phone`: small puddles are faint, lawn-colored outlines. The last two pull against each other: every fix so far has swung from too faint to too cut-out.
- Cause of (1), found this round: the mirror counts a ray as hitting the umbrella when it passes behind it. The fix is one check after the ray closes in (`if (q.z - depth > 0.0005) continue;` in MIRROR, `postfx.ts`).
- If this area is reopened: take only that mirror fix, keep the accepted soft puddle edges, give small puddles a weaker sky sheen, and leave the lip alone unless it gets real geometry.
- The rejected change is in `shots/r12/rejected-water.patch` (git-ignored). The accepted set is still `shots/r11` (all views).

### Whole-site check after round 12: one artist? Close (7.5 of 10, was 7, then 6.5 before that).

- Judged on `shots/r11`, the accepted version. Unified: palette in both weathers, camera, repeated props, interface. Not unified: surface treatment. Faceted rock and pines, smooth glossy toys, blurry clouds and semi-realistic wet ground read as four rendering styles.
- Doesn't fit, worst first: (1) clouds soft and out of focus against crisp islands, worst in `campus-phone` and `lighthouse-phone`, lower third, some with pointed horns [area 2]. (2) Upper cloud bank in `clear` and `resume` is blocky, flat-bottomed columns [2]. (3) Wet ground: smeared streaks round the hall, murky puddle behind the sign, muddy glare under the arch [4]. (4) Puddles like translucent decals with weak edges [4]. (5) Player more finished than the tree trunk and square petals beside them [6]. (6) Glossy, near-identical mushroom caps beside matte faceted pines, small ones stacked like beads [1]. (7) Hall far more detailed than the cottage or lab [5]. (8) Raised back rims like bent, see-through sheets [5]. (9) Chimney smoke is hard clusters unrelated to the clouds [2]. (10) Storm grass, rims and puddles in one teal value; islands stay night-dark under the clear sky [3]. (11) Falls end in a detached blue-violet smudge [4]. (12) Vertical bridges read as ladders on phones [5]. (13) `prompt`: the Lab slides under the header, and the tagline runs over it on phones [7]. (14) Glassy joystick beside flat buttons [7]. (15) Pixel type has no match in the world except the arcade invader [7].
- The one change: rebuild the clouds as crisp, stylized forms with two or three clear tones and the islands' light direction, with smoke and fall mist from the same shapes.
- This critic's area scores, for reference only (not blind pairs): 1: 7.5, 2: 6, 3: 7.5, 4: 6.5, 5: 7.5, 6: 7.5, 7: 8.
- Reopened: area 4, since it is the only parked area and it is on the misfit list. It gets one narrow round: the mirror fix, a small-puddle sheen with the soft edges kept, and the mist at the foot of the falls. If that round doesn't score 8 or higher, park it again.
- Next round: area 4 (6.9) is the lowest open area. Then area 2 (7.1), with the cloud rebuild above. Next whole-site check is due after round 16.

### Round 13: area 4, water, waterfalls, puddles, rain. Rejected and reverted. Parked again.

- Tried: the mirror fix alone, a little more sky in puddles with the soft edges kept, and falls and mist colored from the clouds behind them. The lip was left alone.
- Critic: new 6.6, old 7.0, "narrowly". The accepted version is unchanged, so its latest score is now 7.0. It could not judge flow, looping, rain rhythm, mist drift, shimmer or the weather change.
- Why it lost: in the storm the falls thinned out and stopped instead of ending in visible mist, and the brighter puddles read as pale-blue cut-outs. It preferred the new mist in clear weather only.
- What is holding the area back: (1) no real geometry at the lip, so the stream meets the fall at a seam. (2) Mist is blue-violet in clear weather. (3) The main Campus puddle's slab. (4) Small puddles: more sky in them has now lost twice, so stop trying that.
- If anyone returns to it: rebuild the fall from lip to base as one body with a rounded lip, take the cloud-colored mist for clear weather only, and add the mirror fix without touching puddle brightness.
- The rejected change is in `shots/r13/rejected-water.patch` (git-ignored). The accepted set is still `shots/r11` (all views).
- Next round: areas 1 and 2 tie at 7.1. Area 2 goes next, since the last whole-site check put the clouds first.

### Round 14: area 2, clouds and sky. Rejected and reverted.

- Tried: every cloud rebuilt from overlapping balls with crisp crowns and three clear tones under the islands' key light, flat-bottomed clouds high up on both sides, fuller smoke, a sharper sky (1.25 CSS pixels per sky pixel on desktop, 1.35 on phones) and less tilt-shift blur.
- Critic: new 5.7, old 6.8. The accepted version is unchanged, so its latest score is now 6.8 (round 4's critic gave it 7.1). It could not judge drift, parallax, shimmer, smoke motion, flash timing, the weather change or speed.
- Why it lost: the cloud floor read as a pile of hard boulders or plastic balls. It did prefer the new upper sky (cleaner silhouettes, better filled) and the fuller smoke.
- The last whole-site critic asked for crisp three-tone clouds, and this one preferred soft, lit vapor. Keep the soft cloud sea.
- Flaws in the accepted version: (1) the upper bank breaks into vertical clumps with dripping undersides and crumbs (`clear-desktop`, `flash-desktop`, top right). (2) Smoke is a string of small hard beads (`labclose`, `gulls`). (3) Empty upper sky on phones and upper left, with no ceiling, so lightning comes from nothing. Also: the nearest clouds on phones go mushy.
- Next idea for this area: a hybrid. Keep the lower sea as it is. Redraw only the upper sky as a few large banks with clean crowns and soft flat bases, in the soft shading of the sea, on both sides and across the phone's top third, with a fainter layer behind. Fuller smoke that thins out. A sharper sky on phones.
- Watch text contrast: clouds behind the tagline took its lowest contrast in clear weather from 7.5 to 4.7 (AA needs 4.5). Keep the top of the sky dark behind the header.
- The rejected change is in `shots/r14/rejected-clouds.patch` (git-ignored). The accepted set is still `shots/r11` (all views).
- Next round: area 2 (6.8) is now the lowest open area.

### Round 15: area 2, clouds and sky. Accepted.

- Change: the high clouds are separate banks with domed tops and flat bases, in the soft shading of the cloud sea, on both sides and across the phone's top third, with a fainter layer behind. The top of the sky stays dark behind the header. Fuller, uneven smoke puffs that shrink sooner. The sky is drawn a little sharper (1.5 CSS pixels per sky pixel on desktop, was 1.7; 1.6 on phones, was 2.2). The cloud sea's shapes are unchanged.
- Critic: new 7.0, old 6.0. It could not judge drift, parallax, smoke motion, flash timing and falloff, or popping.
- Flaws: (1) smoke is solid, hard-edged lumps, like a stack of rocks (`labclose-desktop`, `gulls-desktop`). (2) The cloud sea is blurry and lumpy, with smeared columns and dark holes (`clear-desktop`, bottom corners), and big smooth balloons on phones (`campus-phone`, bottom third). (3) The bolt is an even, angular tube with no glowing origin (`flash-desktop`, `flash-phone`). Minor: the high clouds repeat one loaf shape and are faint in the storm.
- Next idea for this area (its last round): give the sea the form of the new banks, in the same soft shading: domed lit crowns, cooler undersides, crisper near edges, haze only with distance. Not hard balls, which lost in round 14. Smoke as soft see-through puffs. A bolt that tapers and glows where it leaves the cloud.
- The sharper sky has about 1.9 times the pixels on phones, plus one more layer: check speed on a real phone.
- Lowest contrast under the tagline: 7.5 in clear weather, 5.7 in the storm, 3.6 for a moment during lightning (was 3.4).
- JS 252.1 KB gzipped.
- Before set `shots/r11`, accepted set `shots/r15` (all views).
- Next round: area 2 (7.0) is still the lowest open area. It is the 16th and last round. The whole-site check and final comparison follow it.

### Round 16: area 2, clouds and sky. Accepted. Area parked after four rounds.

- Change: the cloud sea is four rows of overlapping banks in the same form as the high clouds. Chimney smoke is soft, see-through puffs that spread and fade. The bolt is uneven, tapers to a thread and lights the sky where it begins. Cloud heads no longer come to points.
- Critic: new 7.2, old 5.8, "clearly". It could not judge drift, parallax, popping, smoke motion, lightning timing or the weather change.
- Flaws: (1) `clear-phone`, left: a hard horizontal edge with bare sky under a cloud. (2) `clear-desktop`, upper right: one cloud's outline showing through another. (3) `overview-desktop`, lower third: clouds all one mauve, with no strong light side and the near ones no crisper than the far ones.
- After the critic, (1) and (2) were fixed as bugs: bodies in the sea now reach down into the haze, and distant clouds fade toward the sky instead of toward the clouds behind them. No round judged those two fixes; the final critics see them.
- What is holding the area back: no strong light side or depth grading in the cloud sea, and the lighthouse lamp barely warms the clouds.
- Lowest contrast under the tagline: 7.2 in clear weather, 6.6 in the storm, 3.8 for a moment during lightning.
- The sky now has seven layers on every device: check speed on a real phone.
- `scripts/banner.mjs` was rerun, so the resume and note pictures match the final site.
- JS 252.5 KB gzipped. Before set `shots/r15`, judged set `shots/r16`, final set `shots/loop-final`. Before-and-after sheets are in `shots/compare/`. All are git-ignored.
- 16 rounds used, so the loop stops here. The whole-site check and final comparison follow.

### Whole-site check after round 16: one artist? Close (7 of 10, was 7.5).

- Judged on `shots/loop-final`. Unified: palette, camera, lighting, repeated props and buttons. Not unified: crisp facets, smooth toy forms and soft clouds follow no common rule for edges or detail.
- Doesn't fit, worst first: soft clouds beside hard-edged islands [2]; faceted and smooth props together [5]; player more finished than the world [6]; puddles like decals [4]; murky storm ground with brown stains [3]; uneven detail between buildings [5]; back rims like teal glass [3]; glossy mushroom caps [1]; hard shading seam on the blossom in `hero-phone` [3]; gulls glow without a light [6]; falls end in blue smudges [4]; thin lightning behind the tagline [2]; pixel type, and the header covering the Lab [7].
- Critics have disagreed on clouds: this one and round 12's want crisp, flat-toned forms; round 14's blind critic rejected exactly that (5.7 to 6.8). A human should choose.
- Nothing reopened, because no rounds are left.

### Final comparison with the baseline (blind): final 7.5, loop-0 4.8, "clearly".

| Area | loop-0 | Final |
| --- | --- | --- |
| 1 Mushrooms, lighthouse, rocks | 5.0 | 7.8 |
| 2 Clouds and sky | 4.0 | 7.4 |
| 3 Light, shadow, color separation | 5.4 | 7.3 |
| 4 Water, waterfalls, puddles, rain | 4.6 | 7.0 |
| 5 Island composition, props, focal points | 5.3 | 7.4 |
| 6 Player and creatures | 3.8 | 7.3 |
| 7 Interface and phones | 5.3 | 7.9 |

- The baseline won no area. Details it does better: a quieter backdrop behind the islands, text labels on the phone toggles, the whole note on one phone screen, one consistent faceted style.
- Worst flaws left: (1) the cloud sea is heavy and even, with little directional light. (2) Ground is flat, and lamp light on teal turns to brown stains. (3) Puddles look like decals. (4) Smooth and faceted forms mixed, most of all mushrooms beside pines. (5) Falls fade into a faint blue smudge.

## Stopped after 16 rounds

No area reached 8 twice in a row, so none is done. Areas 2 and 4 are parked. Areas 1, 3, 5, 6 and 7 are still open. Never pushed.

