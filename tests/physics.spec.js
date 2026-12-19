const { test, expect } = require('@playwright/test');
const { cases, controlFrames, measure } = require('./physics');
const accepted = require('./physics-2014eef.json');

// Coordinates and velocities in the accepted 60 Hz fixture have six decimals.
// One millionth allows rounding plus browser math noise, well below one canvas unit.
function compareRows(actual, expected, tolerance, label) {
  expect(actual.length, label).toBe(expected.length);
  const differences = actual.flatMap((row, i) => {
    expect(row.length, label).toBe(expected[i].length);
    return row.map((value, j) => Math.abs(value - expected[i][j]));
  });
  expect(Math.max(...differences), label).toBeLessThanOrEqual(tolerance);
}

for (const scenario of cases) {
  test('fixed timing: ' + scenario.name, async ({ page }) => {
    await controlFrames(page);
    // A paused or stalled travel shot should end at the normal travel result.
    const golden = ['stall', 'resume'].includes(scenario.name) ? accepted.travel : accepted[scenario.name];
    let baseline;
    for (const fps of [60, 30, 120]) {
      const run = await measure(page, scenario, fps);
      const label = scenario.name + ' at ' + fps + ' FPS';
      expect(await page.pageErrors(), label).toEqual([]);
      expect(run.outcome, label).toEqual(golden.outcome);
      expect(run.final.map(row => row.slice(2)), label).toEqual(run.final.map(() => [0, 0]));
      compareRows(run.final.map(row => row.slice(0, 2)), golden.positions, 1e-6, label);
      compareRows(run.sample, golden.sample, 1e-6, label + ' at 200 ms');
      expect(run.pulses.length, label).toBe(golden.pulseTicks.length);
      run.pulses.forEach((time, i) => expect(time, label).toBeCloseTo(golden.pulseTicks[i] / 60, 9));
      expect(run.elapsed, label).toBeCloseTo(golden.ticks / 60, 9);
      expect(run.sampleTime, label).toBeCloseTo(.2, 9);
      expect(run.interruption, label).toBeCloseTo(scenario.name === 'stall' ? 2 / 60 : 0, 9);
      expect(run.nextInterval, label).toBeCloseTo(1 / 30, 9);
      if (scenario.name === 'resume') expect(run.afterGap, label).toEqual(run.sample);

      // Identical tick sequences in one browser should agree to numerical noise.
      baseline ??= run;
      compareRows(run.sample, baseline.sample, 1e-9, label);
      compareRows(run.final, baseline.final, 1e-9, label);
      expect(run.elapsed, label).toBe(baseline.elapsed);
      expect(run.pulses, label).toEqual(baseline.pulses);
    }
  });
}
