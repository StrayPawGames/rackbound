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
