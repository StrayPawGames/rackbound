# Ability resolution

## Audit before edits

Clean playtest/stabilization at fce9aac, index.html blob 6f26444c3b78bf76469c5b5d4233ac9231180f0b.

Meteor flight, impact and aftershock precede the fixed tick's substeps. Each step applies gravity then Magnet forces. In rack order (cue then ascending numbers), movement and drag feed a swept capture check in pocket index order, then rail / cover response on misses. Live pairs resolve separation, impulse, combos and transfers before a second point capture / rail pass. Rest and finish follow all substeps.

Both passes call cap inline. It marks out, stops velocity, accounts for scratch or pot and skill, then applies the power. Strength changes later checks. Black Hole first pulls next substep. Overload selects currently live compatible targets by distance (array order on ties), including later balls about to drop. Its Meteor can change later movement and covers. It excludes other Overloads and directly applies effects. No recursive capture path found. Live filtering normally excludes repeats but cap itself lacks a guard. Probe duplicate delivery separately from ordinary play.

## v0.16.12 resolution contract

1. At shot acceptance, restore the existing rack order by numeric ball ID. Cue 0 comes first. The fixed 60 Hz tick, adaptive substep count, force equations and collision solver are unchanged.
2. Each substep owns one synchronous FIFO. During the swept pass the first open pocket intersected in index order wins. Reserve a hit immediately by marking the ball out and stopping it. Further checks and queue submissions ignore that ball. No counters or abilities run at reservation.
3. Drain in detection order before pair collisions. During either pass, also drain through a Strength or Overload hit before visiting the next ball, and before responding to a rail miss. These earlier boundaries preserve pocket expansion, live target eligibility, Meteor impulses and the displayed ordering of rail and capture powers. A single end-of-step batch would change these interactions.
4. Each event accounts for the cue scratch or object pot, bank, combo and distance, then runs its existing power once. Overload selects by distance then numeric ID. It can affect a later ball that will itself drop. Each source can target the same compatible ball independently. The target list excludes Overload, and target effects never dispatch capture handlers. Strength pocket ties retain ascending pocket index. Gravity first acts in the next force pass.
5. After pair contacts, repeat detection at current positions and drain before returning from the substep. No queue survives to rest detection, finish, another shot, rack, encounter, save or run. Only established gameplay state such as enlarged pockets and eligible gravity carries forward.

## Late captures before settlement (STAB-01)

A Strength pot found by the contact pass can enlarge a pocket around a lower-numbered ball that the same pass has already checked. The next substep normally catches it. If this was the last substep of a tick and nothing blocked settlement, the shot ended first and the capture was credited to the next shot.

When a shot is ready to settle, live balls are now rechecked at their resting positions in rack order through the same capture and queue functions. The recheck repeats until a pass finds nothing. Each repeat requires a new capture, so nine balls need at most ten passes. It applies no movement, impulse or rail response. If a late capture starts an ability that moves balls or blocks settlement, the shot keeps running. Contract items 1 to 5 are otherwise unchanged.

`tests/late-capture.spec.js` covers this with real collisions, including Strength reaching a neighboring pocket. Those fixtures assert that the pot happens in the contact pass of substep 16. A swept-pass pot does not expose the defect. Three stubbed cases cover states that no single collision stages.

Against the original v0.16.13 build at 0595d80, 18 of the 19 cases failed on each of the three profiles and the swept-pass control passed. With the correction all 57 executions passed. The full three-repeat run then passed 972/972, 324 per profile, with no failures, skips or retries. No existing fixture changed. Physical devices and remote CI were not tested.

## Reproduction and regression coverage

Run from the repository root with development mode and the README browser prerequisites.

```sh
npx playwright test tests/abilities.spec.js tests/capture-order.spec.js --repeat-each=3 --workers=4
npx playwright test --repeat-each=3 --workers=4 --reporter=list
```

The JSON fixture records desktop Chromium at 60 simulated FPS on the accepted bytes before production edits. The seeded browser harness drives the actual animation callback with painting disabled, comparing two 60 FPS runs and one each at 30 and 120. It compares ordered sound calls before audio throttling, powers, remaining effects, sizes, gravity carry, life, stage, modal, streak, pot counters, scratch, Meteor use and ball positions rounded to four decimals. Direct substep probes cover timing, target ties, re-entry, contact separation and rail ordering. The older physics suite retains its own tighter position checks.

| Probe | v0.16.11 | v0.16.12 expected |
| --- | --- | --- |
| Two side pockets | Two pots, two Black Holes or two Strength activations with respective builds | Same |
| Strength then nearby Black Hole | Side radius 38, two pots and one field | Same, verified within one substep |
| Magnet then Black Hole | Two pots, Magnet attraction and one Black Hole | Same |
| Meteor strike | Impact and aftershock, two pots, Black Hole and Strength | Same |
| Two Overloads with compatible targets | Three pots, Magnet, Strength, Meteor, Black Hole and Overload | Same |
| Empowered Black Hole | Carry 2, then 1, then removed across three finishes | Same |
| Final pair | Both powers applied, life 6 to 8, reward pending | Same, next rack starts clean |
| Deliberately call capture twice for ball 1 at (42,325) | Two pots and two Strength effects, radius 47 | One pot and one effect, radius 38 |
| Black Hole then cover break | Black Hole before Shatter | Same after correcting the initial queue |

Duplicate delivery is a confirmed robustness gap under injection. It was not observed in ordinary play. No recursive activation was reproduced. The duplicate row is the only intentional difference from the recorded fixtures. Existing rules supplied the ordering for all interactions tested.

## Manual verification and limits

- Try a multi-pot break and a scratch with a simultaneous pot. Check counts, cue placement, life and skill credit.
- Combine Strength and Black Hole near a pocket. Check expansion, attraction, then carried gravity through two subsequent shots after a bank.
- Trigger Overload near multiple powers and a second Overload. Check target feedback, Meteor availability and aftershock. Check Warden cover breaks and celebration order.
- Clear the last pair, select a reward, then restart a run. Check for stray effects, duplicate rewards or changed counters.
- Repeat on physical touch devices at different refresh rates and after backgrounding. Check sound, frame pacing and input.

The fixtures use synthetic timestamps and some deliberately staged positions. They do not measure rendering, real audio playback or physical device behavior. The order assumes unique numeric rack IDs. Any future power that changes later movement, target eligibility or capture geometry needs an explicit decision about early draining.
## Test results

The initial suite passed 540/540. A separate two-test probe lost its server after that run ended and both navigations failed. With its own server the Overload probe passed and the working Warden probe failed against the accepted order (Shatter before Black Hole). The pre-rail drain fixed that regression.

Final development run with four workers and three repetitions took 4.9 minutes. The repository path check passed. No failures, skips or retries. Full local output is in playwright-report/abilities.log (ignored by Git).

| Profile | Run 1 | Run 2 | Run 3 | Total |
| --- | --- | --- | --- | --- |
| Desktop Chromium | 64 | 64 | 64 | 192 |
| Mobile Chromium | 64 | 64 | 64 | 192 |
| Mobile WebKit | 64 | 64 | 64 | 192 |

All 441 existing and 135 new test executions passed. The expected column above matched the final run.