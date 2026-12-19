const { test, expect } = require('@playwright/test');
const { setupGame } = require('./gameplay');

test.setTimeout(45000);
test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('direct pocket shot preserves life', async ({ page }) => {
  const game = await setupGame(page, {
    life: 5, openingBreak: false,
    balls: [
      { n: 0, x: 210, y: 325 },
      { n: 1, x: 320, y: 325 },
      { n: 2, x: 210, y: 150 }, // Keep the rack open to avoid the clear bonus.
    ],
  });
  const result = await game.shootAndWait({ angle: 0, power: 25 });
  expect(result).toMatchObject({ shots: 1, shotPots: 1, scratch: false, life: 5, bankCount: 0 });
  expect(result.balls.filter(ball => ball.out).map(ball => ball.n)).toEqual([1]);
});

test('dry shot deducts exactly one life', async ({ page }) => {
  const game = await setupGame(page, { life: 5, openingBreak: false });
  const result = await game.shootAndWait({ angle: 0, power: 5 });
  expect(result).toMatchObject({ shots: 1, shotPots: 0, scratch: false, life: 4 });
});

test('opening break protects only the first dry shot', async ({ page }) => {
  const game = await setupGame(page, { life: 5 });
  expect((await game.snapshot()).openingBreak).toBe(true);
  const first = await game.shootAndWait({ angle: 0, power: 5 });
  expect(first).toMatchObject({ shots: 1, shotPots: 0, scratch: false, life: 5, openingBreak: false });
  const second = await game.shootAndWait({ angle: Math.PI, power: 5 });
  expect(second).toMatchObject({ shots: 2, shotPots: 0, scratch: false, life: 4 });
});
