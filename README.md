# rackbound


## Local Playwright smoke tests

Use Node.js with npm and Python 3. From the repository root, install dependencies once and run the suite.

```sh
npm ci
npx playwright install chromium webkit
npx playwright test
```

Playwright starts and stops a Python HTTP server on 127.0.0.1:4173. Keep that port free. Tests target the uppercase `Index.html` build. Git also tracks a different `index.html` build, which can collide on case-insensitive filesystems.

Run one profile or open the latest HTML report with these commands.

```sh
npx playwright test --project=desktop-chromium
npx playwright test --project=mobile-chromium
npx playwright test --project=mobile-webkit
npx playwright show-report
```

Each profile checks HUD initialization, visible canvas pixel variation and uncaught page errors during startup. Failed tests retain screenshots, videos and traces in `test-results/`. Review them before rerunning the suite.

### Gameplay harness

Run the three gameplay scenarios on all profiles, or repeat the entire suite three times.

```sh
npx playwright test tests/gameplay.spec.js
npx playwright test --repeat-each=3 --workers=4
```

Use `setupGame(page, options)` from `tests/gameplay.js` once per fresh Playwright page. The helper seeds Math.random before navigation (default 42), dismisses the initial reward and calls the game's rack setup. No harness script is loaded by the game. Publish only game assets and exclude the tests directory.

- `encounter` selects tables 0–3 or the Warden (4). `life` sets remaining strokes. `openingBreak` defaults to true.
- Omit `balls` for the encounter rack or pass stationary balls as `{ n, x, y }` in canvas coordinates, cue ball 0 first.
- `abilities` uses the game's build format, for example `{ 0: { k: 'meteor', l: 2 }, 1: { k: 'magnet', l: 3 }, p: { k: 'precision', l: 1 } }`. Other numbered-ball keys are black, strength and ricochet.
- Await `game.snapshot()` for a frozen copy. Await `game.shootAndWait({ angle: 0, power: 25 })` to fire rightward and return a frozen snapshot after rolling stops. Angles are clockwise radians from right, power is 5–100. Supply an optional `meteorTarget: { x, y }` for Meteor.

The harness leaves frame timing and physics unchanged. Assert gameplay outcomes with tolerances for positions. Shot resolution excludes delayed reward dialogs.
