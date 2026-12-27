# Life and progression · v0.16.13

## Audit before production edits

Clean playtest/stabilization at a55e7ef, v0.16.12, index.html blob 98a046ebd735283c6898068bef9fef353f85a936.

- Startup, restart and the end screen call start. It initializes strokes (Life) to 9, resets the run and opens the first draft. The segmented HUD uses 12 as maximum. Debug refill sets 12 and the lab bypasses costs. The hidden re-rack button has no handler or expenditure. Legacy hp and damage are initialized and serialized but never drive progression. Cover damage is independent.
- shoot initializes shot counters and classifies a selected Meteor. A cancelled Meteor or an Overload-triggered pulse does not set meteorShot. The fixed tick runs Meteor, substeps, captures and collisions. Jump and aftershock block settlement. Speed, temporary magnetism and nonpersistent gravity govern rest. The 25 s fallback could bypass late temporary effects.
- finish stops movement, filters gravity and deducts one for scratch OR an unprotected dry shot. It updates streak and checks death BEFORE checking for remaining numbered balls. Survivors on incomplete tables advance boss turns and get ball-in-hand after scratch. A clear skips placement. Regular clears add two immediately. After 1500 ms the same rack, stage, modal and not-ended checks permit a draft. Warden adds four only after unlocking a power, Cryomancer adds four on entering the delayed draft.
- Regular selection or the no-choice fallback advances one stage. Warden unlock and draft lead to stage 4. Cryomancer offers up to two available powers then victory. End removes the stored run and offers restart. Ordinary save is suppressed during rolling, modal, roulette, debug or ended states. There is no restore path. The HUD delta timer is cosmetic. Music and frame callbacks do not grant rewards.

## Baseline evidence

The new 16-case suite ran against unmodified v0.16.12 on all three profiles. 24 passed and 24 failed. Each profile reproduced the same eight failures.

- Three last-Life scratch clears died with zero. The two boss cap tests also observed the old Life before selection. This was delayed credit, not an over-cap award.
- Opening Help during motion and closing it after the clear removed modal ownership and stranded the cleared rack.
- A deliberate second finish call repeated the settlement. Normal tick execution did not reproduce duplicate dispatch.
- Restart rejected the stale reward callback but retained shot counters, scratch and powers until the next shot. No extra penalty on the next shot was observed.

Dry death, non-clearing scratch with a pot, single dry scratch cost, opening protection, opening scratch, dry and scoring Meteor and regular cap already passed.

A separate desktop Chromium probe injected a shot just past 25 seconds with temporary gravity and Magnet still active. The baseline ended it immediately. This confirms the timeout path under injection. Its frequency in normal play is unknown.

## Resolution order in v0.16.13

1. Finish all substeps and their capture queues. Wait for Meteor flight and aftershock, temporary Magnet and nonpersistent gravity. The 25-second motion fallback still applies after those effects expire. An independent deadline at 40 simulated seconds bounds abnormal waits. Carried gravity retains the previous rest rule.
   Before settling, recheck resting balls for captures made possible by a late pocket enlargement. Settlement waits again if one starts a blocking effect. See [late captures](ABILITIES.md#late-captures-before-settlement-stab-01).
2. Compute clear from the absence of live numbered balls. The cue and the order of numbered captures do not affect this test.
3. Charge one Life if scratched or if dry without opening protection. A dry selected Meteor always costs one, even on the break. A pot without a scratch costs zero. The lab remains exempt.
4. Compute the capped result before writing Life once. The regular award is two and the boss award is four. Only the final result can cause death. A second finish request while idle does nothing.
5. A surviving clear locks input, skips cue placement and boss turn advancement, then schedules the existing reward flow. Only the matching rack and stage can receive it. Selection grants powers and advances progression without modifying Life. Warden reports the actual amount restored after the penalty and cap. A surviving incomplete shot advances the applicable boss turn and places the cue after a scratch.
6. Rules / powers is disabled while rolling or modal and after game over so it cannot occupy the reward panel during settlement. Rack setup clears shot state. New runs reset the Life delta display and cancel its timer.

| Shot | Initial Life | Final Life | Result |
| --- | ---: | ---: | --- |
| Scratch and regular clear | 1 | 2 | Draft |
| Scratch and boss clear | 1 | 4 | Boss reward flow |
| Scratch with numbered balls remaining | 1 | 0 | Run over |
| Dry ordinary shot after the break | 1 | 0 | Run over |
| Dry opening break without scratch | 1 | 1 | Continue |
| Dry opening Meteor | 1 | 0 | Run over |
| Scratch and regular clear | 12 | 12 | Draft |
| Warden clear without scratch | 11 | 12 | One Life recovered |

## Verification

Run from the project root in development mode.

```sh
npx playwright test tests/life.spec.js --workers=4
npx playwright test --repeat-each=3 --workers=4 --reporter=list
```

The Life suite drives the production shot and fixed ticks, holding the 1500 ms callback in most tests to observe settlement separately from selection. An Act II test uses the real delay, pockets 8 before 2 and attempts a repeated choice. Existing regression tests also exercise real-time shots and reward delivery. Debug and lab behavior and physical device rendering are outside this automated matrix.

### Manual checks

- At one Life, clear each encounter type with a scratch. Verify the Life readout before and after the reward, no cue placement, and one transition.
- Scratch without clearing and try both protected and Meteor opening misses. Verify death or placement and the New run screen.
- Clear near the cap and check Warden's recovered amount. Complete both boss drafts, including the victory restart.
- Restart during the celebration delay. Check first power selection, nine Life and no previous reward or Life animation.
- On touch devices check Rules / powers availability after a shot and after the boss introduction.

### Initial local results

All 51 targeted executions passed after the fixes. Two additional cases covered Act II and the death restart. The full three-repeat run passed 747/747 in 5.4 minutes with four workers, including 576 existing and 171 new executions. Desktop Chromium, mobile Chromium and mobile WebKit each passed 83 tests per repetition, 249 per profile. No failures or skips. Local logs are under playwright-report (life-before.log, life-after.log and life-full.log). Remote CI and physical mobile QA have not been run for this build.

## Settlement timeout audit

All durations below use fixed 60 Hz simulation time. The motion fallback checks elapsed > 25. Normal rest requires every live ball below 5 speed units and no blocking effect. Each substep drains both capture passes before settlement. A ball leaves the live set on capture, cannot be captured twice and cannot recursively dispatch Overload.

| State | Lifetime and settlement behavior |
| --- | --- |
| Selected Meteor | One 0.65 s flight starting at shot release. Level 3 adds 0.4 s aftershock including the impact tick. |
| Overload Meteor | Once while Meteor is unused. Immediate impact, at most 0.4 s of aftershock. |
| Black Hole | 1 s on capture, 1.2 s via Overload. Empowered carry grants up to two subsequent shots. Carried fields reset to 25 s and never hold rest open. |
| Overload Magnet | 1.6 s per refresh. Only live targets block settlement. Capturing a target removes its wait. |
| Moving Magnet and transferred magnetism | Speed gated. Transfer resets on the next shot. Neither independently blocks settlement. |
| Other modifiers | Strength persists for the rack. Ricochet flags reset on release. Ice and covers follow turn rules. None is an independent shot timer. Cosmetic effects, reward delay and Warden input locks run separately. |

### Bounds

A lone late Magnet can take the shot to roughly 26.6 seconds. A conservative bound for the current rules is 1501 ticks to exceed 25 seconds plus 8 × 97 ticks, or 37.95 seconds. This allows every numbered ball to cause a separate full 1.6 s extension plus a rounding tick. Effects from one capture run concurrently. A selected Meteor always finishes early and later activations require a numbered capture. This is a calculated upper bound, not an observed typical duration. Revisit it if the rack grows, a longer timer is added or abilities can renew without captures.

### Late captures at the limits

After 25 seconds a late capture still waits for the temporary effects it starts, up to the 40-second deadline. At the deadline, late captures and their immediate power effects still count toward Life, clear and pot totals. Remaining waits are then dropped, including a Meteor aftershock, and carried gravity is preserved. The shot settles once.

### Cancelled Meteor flight (VERIFY-01)

If the deadline interrupts a Meteor flight, the airborne cue is excluded from the late capture recheck, as it is from ordinary substeps. Numbered balls still count. The flight is then cancelled and the cue returns to its takeoff point. If a ball, an enlarged pocket or a cover now makes that point invalid, recovery uses the nearest valid point on a 4-unit table grid. If corrupted state rejects every point, it uses the table center, which no pocket or cover can reach.

Cancellation creates no scratch and grants no ball-in-hand. Meteor stays used. A dry cancelled flight costs one Life under the existing dry Meteor rule, and earlier pots keep their credit. A Meteor that lands in a pocket, including on the deadline tick, is grounded and still scratches.

A flight lands within 0.65 seconds of its shot, so normal play and page interruptions cannot reach this path. `tests/meteor-cancel.spec.js` injects the shot clock. At 0595d80 the cue stayed in the pocket and scratched on the next shot. At 01615dd it scratched at once.

On each of the three profiles, 14 of the 19 cases failed at 0595d80 and 15 failed at 01615dd. All passed with the correction. The full three-repeat run passed 1143/1143, 381 per profile, with no failures, skips or retries. Physical devices and remote CI were not tested.

### Reproduction and recovery

The initial v0.16.13 motion fallback ran after all effect checks. Five injected cases remained rolling after 900 ticks starting at elapsed 25 on desktop Chromium. Infinite gravity, a Magnet timer too large to decrement, NaN flight, NaN aftershock and repeated valid Magnet refreshes all bypassed settlement. NaN flight also invalidated the cue position. These are fault injections. No ordinary gameplay path was found to generate them.

Invalid flight time now resolves at impact before interpolation. Invalid aftershock time triggers the pending pulse once. Impossible gravity and Magnet countdowns expire before forces. A separate 40 s deadline after substeps clears remaining waits and calls normal finish exactly once, preserving eligible carry. It runs before any effect can defer settlement. Tests verify a subsequent shot and the full natural duration of a valid late refresh.

The deadline depends on advancing simulation ticks and a working shot clock. Background suspension pauses time. Below 30 FPS, the two-tick frame cap can extend wall time. A stopped browser, an exception, an unbounded physics computation or corruption of the shot clock itself is outside this timer safeguard. Reward UI adds its separate 1.5 s delay after a clear.

### Final local results after timeout safeguards

Before the fix all five fault probes failed on desktop Chromium. Afterward the targeted Life suite passed 75/75. The full three-repeat run passed 801/801 in 5.5 minutes, with 89 tests per profile per repetition. Desktop Chromium, mobile Chromium and mobile WebKit each passed 267/267. No failures or skips. Local logs are in playwright-report/timeout-before.log, timeout-after.log and timeout-full.log.