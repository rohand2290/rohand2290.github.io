# Visual upgrade: progress

Branch `polish`. Never push to `main` (it auto-deploys).

- `npm run shots -- <label> [names]` captures screenshots into `shots/<label>/` (24 shots, about 20 s).
- `node scripts/sheet.mjs out.jpg overview-desktop,lab-desktop baseline <label>` lines them up.

| Step | State |
| --- | --- |
| 1. Baseline | done, `shots/baseline` |
| 2. Rosé Pine | done |
| 3. Light | done |
| 4. Materials and weather | done |
| 5. Detail and composition | done |
| 6. Interface | done |
| Blind review | done, five flaws addressed; `shots/final` |

## Still weak

- Real frame rates are unmeasured; headless numbers mean nothing.
- With a note open on desktop, Lighthouse is cropped at the right edge.
- On phones the Arcade label sits on a bridge, and the Lighthouse bridge passes close to the tower.
- Clouds are soft blurs, with less character than the old dithered ones.
- Mushroom caps, the lighthouse roof and the rocks at its foot are still visibly stacked blocks.
- Under about 360 px wide, the header wraps to two rows and islands shrink.
