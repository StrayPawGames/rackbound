# Rackbound v0.16.9 baseline

## Recovery status

The original baseline below records the investigation at `783d487`. Recovery on `recovery/v0.16.9-integrity` preserved that commit, moved E01.5 intact to `archive/rackbound-e01.5.html` and restored the release to lowercase `index.html`. Git operations used command-local `core.ignoreCase=false` with the uppercase entry moved first. Both original blob hashes were verified. The historical recovery proposal below is retained for context.

Development mode now serves the working tree by default. Only explicit reference mode serves the pinned Git object. See [current commands](README.md).

## Release identity

The locally available `origin/main` and `origin/backup/v0.16.9-pre-playtest` both point to `8cee7a6023aa6760d60e7a1bdbe0f8c0a79a8062`. Its lowercase `index.html` is the 288,303-byte release with pull controls, eight encounters and two bosses. The server reads its Git blob `0fe4358bd71eef90f541392cfc87b6ad4b69c9e8` directly. The smoke test also checks the exact document title.

The uppercase path has a separate history through `6524626` and `a07e1cf`. Its 25,555-byte Supernatural E01.5 build has five encounters and a visible Shoot button. Commit `8670fa7` changed the lowercase path to the same E01.5 blob (`9cfd7707`). Both names still resolve to that blob in `6e2a44a`. The earlier 45 passes covered E01.5. A clean working tree alone cannot detect this regression.

Verify without relying on filesystem case handling.

```sh
git ls-tree 8cee7a6 Index.html index.html
git ls-tree HEAD Index.html index.html
git log --oneline -- Index.html
git log --oneline -- index.html
git cat-file -s 0fe4358bd71eef90f541392cfc87b6ad4b69c9e8
```

## Recommended recovery, pending approval

Use a separate branch and a case-sensitive checkout. Preserve both current blobs and the backup ref. Move the uppercase build to a distinct archive path outside the deployment root and restore lowercase `index.html` from `8cee7a6`. Verify both hashes, check for all case-folded path collisions, then test a fresh case-insensitive checkout. Before deployment, switch candidate testing to the actual restored entry point and rerun the matrix. Keep this pinned baseline available for comparison. No public deployment was verified.

## Coverage boundaries

The suite runs two smoke checks and 20 gameplay scenarios per profile. Each gameplay test seeds the page before loading the release. Fixtures configure starting state only. The game resolves collisions, shots, effects and rewards. Exact-power shots invoke the game's existing button handler even when the legacy control is hidden. These tests do not exercise pull gestures. Mobile profiles use browser emulation.

- A kick means a cue rebound before contact. No distinct kick statistic or reward exists in this release. A graze checks rebound without bank credit.
- Precision observes the game's canvas calls for its level-two guide. It has no activation counter.
- Warden starts with a configured intact cover. Cryomancer checks marking, freeze rotation and ice-zone timing. The suite does not quantify frozen-ball drag.
- Rack safety uses the release's 16.5-unit radius and 35-unit center clearance with 1e-6 rounding tolerance. Placement allows three canvas units for pointer rounding. Assertions on movement use directional thresholds because frame intervals vary.

## Local execution record

On `playtest/stabilization` at `6e2a44a` with the baseline changes, the initial 15 checks passed on the pinned release. The first full run passed 189 of 198. All nine kick attempts failed because the spare ball started 24.17 units from the cue, overlapping the 33-unit diameter. Moving the spare away and rejecting overlapping fixtures corrected this setup error. The bank, graze and kick checks now also observe real rail velocity reversals.

The final `npx playwright test --repeat-each=3 --workers=5` run passed 198 of 198 in 1.6 minutes with no retries. Desktop Chromium, Pixel 5 Chromium and iPhone 12 WebKit each passed 66 of 66. Each profile ran six smoke checks, nine original gameplay checks and 51 additional gameplay checks across three repetitions. No inconsistent outcomes or gameplay defects reproduced within this scope.

## Recovery verification

The default working-tree matrix passed 198/198 in 1.6 minutes with five workers and three repetitions. Each profile passed 66/66. A separate reference smoke run passed 6/6. A temporary entry point changed between requests proved development followed the edits while reference kept returning the original release bytes. The public tar contained only index.html with the canonical blob hash. The path checker rejected the original tree from 783d487 and accepted the recovered tree.
