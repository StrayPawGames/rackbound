# Pullback controls · v0.16.10

## Confirmed findings

On the v0.16.9 Git blob the initial ten interaction tests passed 21 of 30 executions. Three checks failed consistently across the three profiles in that run.

- The old denominator was the smaller of cue artwork travel and remaining viewport height below the pointer, with an eight-pixel margin and a 35-pixel floor. Lower starts shortened full travel. A 60 CSS pixel drag gave different power even on the same screen.
- Starting 12 pixels above the bottom left less than 100% on the readout when the drag ended about 12 pixels above the viewport edge. The prior calculation relied on using the last few pixels. On short screens the control could extend below the fold.
- A held pull survived a brief lock when Meteor was enabled and disabled between pointer events. The old move and release handlers only checked readiness at event time. A release after this sequence fired a shot.

Measured readout for a 60 CSS pixel drag from 12 pixels inside the top and bottom edges of the control, with the default device viewports.

| Browser | v0.16.9 top / bottom | v0.16.10 top / bottom |
| --- | --- | --- |
| Desktop Chromium | 19% / 45% | 35% / 35% |
| Pixel 5 Chromium | 19% / 43% | 34% / 34% |
| iPhone 12 WebKit | 20% / 57% | 38% / 38% |

Equal distance is consistent within each layout. The absolute sensitivity differs by viewport. The original low-start edge test measured 96%, 97% and 95% respectively. The updated test reaches 100% on all three.

## Unconfirmed causes

Ordinary pointer cancellation, explicit capture loss, synthetic window blur, tracking outside the column, duplicate release and resuming after a normal rolling state passed the original probes. No general capture failure or persistent lock after normal shot resolution was reproduced. Browser chrome resizing, OS gestures, accidental extra touches and focus changes remain physical-device checks.

## Implementation and diagnostics

The pull column starts at the top of the arena. The game measures the HUD after layout and sizes the column to reserve drag space beneath it. Short viewports use a compact boss header and reduced padding. Full travel is computed once on press from 24% of viewport height, capped at 200 CSS pixels and limited by space below the HUD after reserving at least 64 pixels for the control and a 16-pixel edge margin. The lower bound is 48 pixels to avoid hair-trigger shots in very small windows. The layout calculation includes the document scroll offset. The starting coordinate is used only for displacement. Cue artwork still uses cueTravel(). The existing integer range input rounds power and the release threshold remains 5%.

One primary pointer owns the gesture. Moves and release use the same calculation. Cancellation, capture loss, page hiding, blur, resize and entering a blocked state retire the gesture. Release retires ownership before the existing shoot function reads the final power. A fresh press is required after interruption.

Inspect the pull element in browser DevTools. Its disabled appearance, dash and aria-disabled reflect gameplay readiness. The following read-only console expression gives the lock reason and current gesture measurements.

```js
({
  blockedBy: document.querySelector('#pull').dataset.blockedBy || 'ready',
  pointer: pullId,
  distance: pullDistance(),
  activeRange: pullRange,
  power: document.querySelector('#power').value
})
```

Reasons are modal, ended, roulette, cover-slam, rolling, placing and meteor. Active pointer ownership is separate from these gameplay locks.

## Interaction coverage

The harness sets up a real game before each scenario. The pull tests send browser input through the control. They never call shoot directly. Chromium mobile uses CDP touch start, move, end and cancel. Desktop Chromium and mobile WebKit use mouse drags. The mobile profiles also use touchscreen taps. Playwright WebKit does not expose continuous native touch drags through its touchscreen API. Window blur, duplicate release and non-CDP cancellation are dispatched events. Capture loss is requested through the browser capture API. Meteor toggling uses the actual button handler while the gesture is held.

## Physical mobile checklist

Run on Android Chrome and iPhone Safari. Record model, OS, browser, viewport and orientation for failures.

- [ ] In portrait, start high, midway and low. Drag the same distance and compare the readout before release.
- [ ] Reach 100% from the lowest start without entering the OS gesture area. Repeat in landscape and on a late table with a long ability list.
- [ ] Tap, make a tiny pull, and return a charged pull to zero. Confirm no shots.
- [ ] Drag sideways across the table and release. Confirm a single shot with no page scroll or aim change.
- [ ] While holding, add a second finger, switch apps, open notifications or rotate the phone. Check for stray shots, stale power and recovery on the next drag.
- [ ] Test with browser toolbars expanded and collapsed. Check the lowest start, especially on compact screens with less than 64 pixels below the control.
- [ ] Check rolling, cue placement, reward overlays, Meteor targeting and Warden transitions. Confirm the dash while locked and a working first drag after each clears.

## Reproduction

From a POSIX shell with browsers installed, run the three original failure cases against the reference. A nonzero exit is expected on v0.16.9.

```sh
RACKBOUND_MODE=reference npx playwright test tests/pullback.spec.js -g 'same distance|full power clamps|blocked states reject'
```

Run all current interactions and the existing suite together with `npx playwright test --repeat-each=3 --workers=5`. Check the server source in the log and use `npx playwright show-report` to review results.

## Local verification record

The final v0.16.10 working-tree run passed 315/315 in 2.2 minutes using five workers. Each of the three profiles passed 66 existing and 39 pullback executions across three repetitions. No retries or skips occurred. The v0.16.9 reference separately passed 6/6 smoke checks with exact title and heading assertions.

The first compact boss layout attempt left 60–61 pixels below the control at 720×320. Reducing short-screen health panel padding and margins let the same 64-pixel clearance assertion and full-power drag pass on all three profiles. Physical device checks remain open.
