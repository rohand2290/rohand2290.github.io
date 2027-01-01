GOAL: Make this portfolio look like a finished commercial indie game, with the
art direction of Monument Valley and A Short Hike and realistic light, water,
weather and materials. Keep Rosé Pine, the five islands, the isometric camera,
the controls and my copy. Add no runtime dependencies. Work on a branch called
polish-2 and never push or merge to main, because it auto-deploys.

SETUP (first round only)
- Read PROGRESS.md and the current code. Confirm the last run's work is there.
- Run `npm run shots -- loop-0`. This is the new baseline.
- Create SCORES.md with a row for each area:
  1. Mushrooms, lighthouse roof and rocks: still look like stacked blocks
  2. Clouds and sky: soft blurs, less character than the old dithered ones
  3. Light, shadow and color separation
  4. Water, waterfalls, puddles and rain
  5. Island composition, props and focal points
  6. Player, creatures and motion
  7. Interface and phones: Lighthouse cropped when a note is open, Arcade label
     on a bridge, header wrapping under 360 px
- Have a fresh critic sub-agent score every area from the screenshots.

EACH ROUND
1. PICK the lowest-scoring area that isn't done or parked. Work only on that.
2. BUILD the one or two changes that will improve it most. Prefer reworking
   shape, light and composition over piling on effects.
3. CAPTURE only the affected views at desktop and phone size, plus close crops.
   For motion, capture a short frame sequence.
4. JUDGE with a new critic sub-agent every time. Show it the previous accepted
   shots and the new ones, labeled only X and Y in random order. Don't tell it
   what changed. Tell it to be a harsh art director. It must:
   - pick a winner, or call a tie
   - score each 1 to 10 (5 = good hobby project, 8 = could be a store-page
     screenshot, 10 = best in class)
   - name the 3 worst flaws and where they are in the frame
   - if references/games/ has images, say which looks more professionally made,
     and the biggest gap in craft. Never copy those games' designs.
5. DECIDE. If the new version wins and tests and build pass, commit it. On a loss
   or tie, revert it and try a different approach next time.
6. LOG the round, score, flaws and next idea in SCORES.md.

AREA DONE: two critics in a row, in separate rounds, score it 8 or higher.
AREA PARKED: 4 rounds without getting there. Record what is holding it back.
Never lower the bar, argue with the critic or reuse a critic.

EVERY 4 ROUNDS: capture the whole site and have a new critic judge whether it
looks like one artist made it. Reopen any area that no longer fits.

ALWAYS TRUE: npm test and npm run build pass, no console errors, total JS under
300 KB gzipped, WCAG AA text, reduced motion and /resume/ still work, and costly
effects are reduced on phones. Headless fps isn't real, so never report it.

STOP THE LOOP when every area is done or parked, or after 16 rounds. Then run a
final comparison against loop-0 and give me before and after shots, final scores,
what is still weak, and what to check on my own devices.
If usage runs low, commit, update SCORES.md and stop cleanly.
