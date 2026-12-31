# Loop scores

Branch `polish-2`, never pushed. Baseline `shots/loop-0`. Rules are in LOOP.md.

| # | Area | Baseline | Latest accepted | Rounds | 8+ in a row | State |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Mushrooms, lighthouse roof, rocks | 4.8 | 4.8 | 0 | 0 | open |
| 2 | Clouds and sky | 5.5 | 5.5 | 0 | 0 | open |
| 3 | Light, shadow, color separation | 6.0 | 6.0 | 0 | 0 | open |
| 4 | Water, waterfalls, puddles, rain | 5.2 | 5.2 | 0 | 0 | open |
| 5 | Island composition, props, focal points | 6.3 | 6.3 | 0 | 0 | open |
| 6 | Player, creatures, motion | 4.5 | 7.3 | 1 | 0 | open |
| 7 | Interface and phones | 6.2 | 6.2 | 0 | 0 | open |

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
