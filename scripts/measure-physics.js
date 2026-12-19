// Local comparison without changing the checkout or the immutable reference server.
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { chromium } = require('@playwright/test');
const { cases, controlFrames, measure } = require('../tests/physics');

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ baseURL: 'http://localhost' });
    await controlFrames(page);
    // Count actual integrations without altering the scheduler or its inputs.
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const originalStep = step;
        window.substeps = 0;
        step = dt => { window.substeps++; originalStep(dt); };
      });
    });
    const body = process.argv.includes('--accepted')
      ? execFileSync('git', ['--no-replace-objects', 'cat-file', 'blob', '5799b0b8d67350cafde0b8d7b5c7b5c23b7afd8e'])
      : readFileSync('index.html');
    await page.route('**/index.html', route => route.fulfill({ body, contentType: 'text/html; charset=utf-8' }));
    const results = {};
    for (const scenario of cases) {
      const runs = results[scenario.name] = {};
      for (const fps of [30, 60, 120]) {
        runs[fps] = await measure(page, scenario, fps);
        runs[fps].substeps = await page.evaluate(() => window.substeps);
      }
    }
    console.log(JSON.stringify(results));
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
