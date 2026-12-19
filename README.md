# rackbound


## Local Playwright baseline

Use Node.js, npm and a full Git checkout containing release commit `8cee7a6`. For a shallow clone, run `git fetch --unshallow` first. From the repository root, install dependencies once and run the suite.

```sh
npm ci
npx playwright install chromium webkit
npx playwright test
```

Playwright starts and stops a loopback Node server on port 4173. Keep that port free. The server exposes only the pinned v0.16.9 Git blob at `/index.html`. Local HTML edits will not affect these results. See [baseline notes](BASELINE.md) for the collision, release identity and test scope.

Run one profile or open the latest HTML report with these commands.

```sh
npx playwright test --project=desktop-chromium
npx playwright test --project=mobile-chromium
npx playwright test --project=mobile-webkit
npx playwright show-report
```

Each profile checks HUD initialization, visible canvas pixel variation and uncaught page errors during startup. Failed tests retain screenshots, videos and traces in `test-results/`. Review them before rerunning the suite.

### Gameplay harness

Run the initial three gameplay scenarios, the 17 additional scenarios, or the full suite three times on all profiles.

```sh
npx playwright test tests/gameplay.spec.js
npx playwright test tests/regression.spec.js
npx playwright test --repeat-each=3 --workers=5
```

Use `setupGame(page, options)` from `tests/gameplay.js` once per fresh Playwright page. The helper seeds Math.random before navigation (default 42), dismisses the initial reward and calls the game's rack setup. No harness script is loaded by the game. Publish only game assets and exclude the tests directory.

- `encounter` selects tables 0–2 and 4–6, the Warden (3) or the Cryomancer (7). `life` sets remaining strokes. `openingBreak` defaults to true.
- Omit `balls` for the encounter rack or pass stationary balls as `{ n, x, y }` in canvas coordinates, cue ball 0 first.
- `abilities` uses the game's build format, for example `{ 0: { k: 'meteor', l: 2 }, 1: { k: 'magnet', l: 3 }, p: { k: 'precision', l: 1 } }`. Other numbered-ball keys are black, strength, overload and ricochet. Use `covers: { 3: 2 }` to initialize a two-hit Warden cover on pocket 3.
- Await `game.snapshot()` for a frozen copy. Await `game.shootAndWait({ angle: 0, power: 25 })` to fire rightward and return a frozen snapshot after rolling stops. Angles are clockwise radians from right, power is 5–100. Supply an optional `meteorTarget: { x, y }` for Meteor.

The harness leaves frame timing and physics unchanged. Assert gameplay outcomes with tolerances for positions. Shot resolution excludes delayed reward dialogs.
