# Shot timing · v0.16.11

## Investigation before production edits

The branch was clean at 2014eef. Its index.html blob is 5799b0b8d67350cafde0b8d7b5c7b5c23b7afd8e. The separate v0.16.9 reference remains pinned to 0fe4358bd71eef90f541392cfc87b6ad4b69c9e8. Use Node and the local Playwright Chromium installation to reproduce the measurements.

```sh
node scripts/measure-physics.js --accepted > /tmp/accepted.json
node scripts/measure-physics.js > /tmp/development.json
```

The runner serves the selected bytes through a Playwright route. It seeds the page, uses the existing shot handler, feeds timestamps to the game's registered animation callback and suppresses canvas painting during accelerated playback. It records all positions and velocities at 200 ms and at rest, outcome flags, ability pulses and simulation seconds. The starting frame establishes the clock. Each case starts in a new document. These measurements do not represent real rendering performance.

### Clock inventory

- The old RAF loop used seconds since the preceding callback, capped at 40 ms with a 16 ms fallback. Each rolling frame updated elapsed time, Meteor jump and aftershock, ran max(16, ceil(dt × fastest speed / 0.5)) substeps and checked for rest or timeout. The minimum yielded 480, 960 or 1,920 substeps per second at 30, 60 or 120 FPS. Fast movement could raise these counts.
- Each substep advances gravity, temporary Overload magnetism and Magnet attraction. Movement and rolling markings precede exponential drag (ordinary 1.15, frozen 3.8, ice zone 2.5). Swept pocket capture precedes rail and cover response. Ball pairs then resolve overlaps, impulses and ability transfers in array order, followed by another capture and rail pass. The movement-before-drag integration, contact sampling and the shot-end threshold depend on step size.
- Meteor uses a 0.65 s flight and a 0.4 s aftershock countdown that starts on the impact tick. Black Hole lasts 1 s, Overload gravity 1.2 s, Overload Magnet 1.6 s and carried gravity is reset to 25 s. Persistent gravity does not delay rest. Strength, Precision, Ricochet, combos, banks and cover damage are event or state driven. Cryo marking, freeze rotation, the ice patch and Warden phases advance by turn. Warden roulette delays and the 0.65 s cover slam gate input in elapsed game time.
- FX rings and celebrations use frame time. Ball art, line animation and glow use performance.now(). CSS, the 1.8 s health indicator, delayed 1.5 s reward transition, Web Audio and music timers run independently of shot physics. Backgrounding may let an already scheduled UI timer run. It must not move a ball.
- Before edits the 14 Chromium cases agreed on discrete outcomes across rates, including the Black Hole fixture's scratch and required cue placement. Positions and completion times differed. A 2 s stall advanced 40 ms. Two simulated hidden callbacks plus the first visible one advanced 120 ms. The old loop had no visibility guard. Browsers that suppress hidden callbacks would usually see only the resume delta.

### Decision

Use the accepted 60 FPS outer interval of 1/60 s and preserve adaptive substeps. This retains the measured 60 FPS rest checks, per-tick effect ordering and low-speed integration cadence. At 30 Hz two ticks are needed per display frame. A 120 Hz simulation would double the minimum work and adopt the measured high-rate behavior. Cap catch-up at two ticks, dropping excess time. Very slow devices may take longer in wall time. This avoids integrating a long gap on a single callback.

## Measured results

Seed 42. Elapsed values are simulation seconds at shot resolution, not time spent running Playwright. Position drift is the largest Euclidean final-position difference for any ball relative to the same build at 60 FPS, in canvas units. A displayed zero is rounded. All three new rates agreed exactly in the Chromium measurements.

| Case | Old 30 | Old 60 | Old 120 | New all rates | Old drift | New drift |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| travel | 3.03333 | 3.03333 | 3.02500 | 3.03333 | 0.08237 | 0.00000 |
| collision | 3.20000 | 3.20000 | 3.20000 | 3.20000 | 0.08514 | 0.00000 |
| multi | 0.93333 | 0.91667 | 0.90833 | 0.91667 | 0.25994 | 0.00000 |
| cushion | 3.30000 | 3.30000 | 3.29167 | 3.30000 | 0.08253 | 0.00000 |
| pocket | 0.63333 | 0.61667 | 0.61667 | 0.61667 | 0.20968 | 0.00000 |
| bank | 1.46667 | 1.45000 | 1.45000 | 1.45000 | 0.27037 | 0.00000 |
| break | 4.70000 | 4.70000 | 4.69167 | 4.70000 | 1.45496 | 0.00000 |
| magnet | 2.13333 | 2.13333 | 2.12500 | 2.13333 | 0.20968 | 0.00000 |
| black | 1.50000 | 1.48333 | 1.48333 | 1.48333 | 0.20968 | 0.00000 |
| meteor | 3.13333 | 3.11667 | 3.13333 | 3.11667 | 0.18828 | 0.00000 |
| cryo | 1.13333 | 1.13333 | 1.12500 | 1.13333 | 0.10571 | 0.00000 |
| completion | 2.26667 | 2.26667 | 2.26667 | 2.26667 | 0.03258 | 0.00000 |
| stall | 3.04000 | 3.04000 | 3.03167 | 3.03333 | 0.08055 | 0.00000 |
| resume | 3.05333 | 3.03667 | 3.02833 | 3.03333 | 0.15470 | 0.00000 |

The unobstructed cue traveled 136.647567 units at the accepted 60 FPS and at all new rates. Across the twelve uninterrupted cases, new final positions matched the old 60 FPS values within 1e-8 units. The full break moved all six objects without a pot or loss of life. The old Meteor impact/aftershock times were 0.66667/1.06667, 0.65000/1.03333 and 0.65833/1.05833 seconds. The new times are 0.65000/1.03333 at every tested rate. Including the impact tick in the countdown preserves the accepted 60 FPS behavior.

A two-second stall now advances 33.33 ms. Hidden callbacks and the first visible callback advance zero. The following 1/30 s advances two ticks without replaying backlog. Both interrupted cases end at the uninterrupted travel result. Relative to the old interrupted 60 FPS runs this changes final cue position by 0.03711 and 0.02858 units respectively. No tested discrete outcome changed.

## Implementation and scope

The scheduler takes seconds from RAF timestamps, discards frame time beyond two ticks and carries the sub-tick remainder. A 1e-9 s epsilon absorbs boundary rounding, including the final tick of the aftershock and cover slam. The first frame establishes a time anchor. Hidden documents and suspended pages cannot tick. Visibility, freeze/resume, page hide/show and focus transitions discard stale timing. A visible unfocused window may continue simulating. Rendering runs once per visible callback and effects keep their previous 40 ms visual cap. No canvas interpolation was introduced.

The old substep function, all shot constants, collision rules, ability strengths, turn logic, reward handler and pullback code are unchanged. The fixed outer tick still subdivides by speed. It provides repeatable scheduling for the same input and browser arithmetic. It does not guarantee identical arbitrary long runs between CPU architectures.

### Verification contract

The fixture in `tests/physics-2014eef.json` records the twelve uninterrupted Chromium 60 FPS measurements from the accepted blob. The two interruption cases must match uninterrupted travel. Discrete fields are exact, including pocket identities, flags, skill counts, power names, frozen targets, life and restored input. Final velocities must be exactly zero. Pose and velocity comparisons at 200 ms and final positions allow 1e-6 for six-decimal fixture rounding and math-library variation. Cross-rate checks use 1e-9 within a browser, with exact elapsed time and pulse sequence. The seeded cases sample specific arrangements, not every possible collision.

The earlier browser regressions still render normally. The timing harness drives RAF manually, suppresses painting and simulates document visibility. It does not model OS suspension or measure GPU latency.

### Performance implications

The Chromium measurement script counts real substep calls. The opening break used 3,522 / 5,242 / 9,264 calls before and 5,242 calls at every rate afterward. Unobstructed travel used 1,456 / 2,912 / 5,808 before and 2,912 afterward. This raises integration work on slow displays and lowers it on fast displays. The 60 FPS workload matched on every uninterrupted fixture. At 120 Hz consecutive renders may show the same ball pose. These counts are not device CPU benchmarks.

### Physical mobile checklist

- [ ] Compare Android shot feel against 2014eef on the same device. Repeat on physical iPhone Safari at final QA.
- [ ] Check gentle stops, long banks, full breaks and crowded collisions on normal and high refresh settings.
- [ ] Compare Meteor landing and aftershock, Magnet pull, Black Hole capture and frozen and ice-zone travel.
- [ ] Background mid-shot, lock and unlock, switch apps and interrupt a Meteor jump. Check for resumed motion without a leap or duplicate shot.
- [ ] Check Warden roulette and slam locks, cue placement, reward selection and the first pull after each resolves.
- [ ] Look for repeated poses at high refresh, thermal slowdown and prolonged shot duration in power-saving mode.

## Local verification

On playtest/stabilization based on 2014eef, the focused timing suite passed 42/42. The full working-tree command `npx playwright test --repeat-each=3 --workers=5` passed 441/441 in 2.7 minutes. Desktop Chromium, mobile Chromium and mobile WebKit each passed 105 existing and 42 timing executions. Each timing execution included three rates, giving 378 scheduled shot replays in the full run. No failures, skips or retries were reported. Physical device and remote CI verification remain outstanding.
