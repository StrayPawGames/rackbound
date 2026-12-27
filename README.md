# rackbound

## AI-assisted development

Read [AGENTS.md](AGENTS.md) for shared work, branching, review and approval rules. Claude Code also follows [CLAUDE.md](CLAUDE.md). Use the [implemented game design](docs/GAME_DESIGN.md) and [art production framework](docs/ART_DIRECTION.md) alongside the existing technical documents below. Keep private planning and unreleased concepts outside this public repository.

## Local Playwright baseline

Use Node.js, npm and Git. From the repository root, install dependencies once and run the suite.

```sh
npm ci
npx playwright install chromium webkit
npx playwright test
```

Playwright starts and stops a loopback Node server on port 4173. Keep that port free. The server exposes only `/index.html`. Development mode is the default and reads the working tree on each request. GitHub Actions explicitly selects development. Reference mode reads the immutable v0.16.9 blob from commit `8cee7a6` and requires that object locally. If missing in a shallow clone, fetch the history with `git fetch --unshallow`. Missing reference objects and unknown modes fail the run.

The working build is v0.16.13. See [Life and progression](LIFE.md) for shot settlement, rewards and edge-case tests. See [ability resolution and regression results](ABILITIES.md) for capture ordering, baseline fixtures and manual checks. See [physics timing and measurements](PHYSICS.md) for the accepted v0.16.10 comparison, simulation clocks and device QA. Run `npx playwright test tests/physics.spec.js` for the 14 timing scenarios on each browser. Each scenario drives the production animation callback at 30, 60 and 120 simulated FPS. The combined development suite has 324 profile tests per repetition.

Run either matrix from a POSIX shell.

```sh
# Development (default)
npx playwright test --repeat-each=3 --workers=5

# Reference, original 198 checks
RACKBOUND_MODE=reference npx playwright test tests/rackbound.spec.js tests/gameplay.spec.js tests/regression.spec.js --repeat-each=3 --workers=5

# Development, pullback interactions only
npx playwright test tests/pullback.spec.js
```

See [pullback QA](PULLBACK.md) for v0.16.10 behavior, input diagnostics and physical device checks. The pullback suite targets the new controls and deliberately exposes failures on v0.16.9. The test server logs the source it selected. The smoke test checks the exact release title. Review that assertion deliberately when changing versions. See [baseline notes](BASELINE.md) for the collision, release identity and test scope.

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

## Repository integrity and public packaging

Run `npm run check:paths` to check tracked and nonignored untracked names, including directory prefixes. Playwright runs this check before serving, and CI also runs it before installing dependencies. Use a distinct name for historical builds under `archive/`.

Run `npm run package:public` with tar installed to create the local `rackbound-public.tar`. Inspect it with `tar -tf rackbound-public.tar`. The sole intended public file is the self-contained working-tree `index.html`. Do not deploy the repository root. It includes legacy and lab builds, tests, reports and development tooling. Repository visibility is a separate creator decision; while public, keep confidential drafts outside GitHub. Packaging does not deploy anything.
