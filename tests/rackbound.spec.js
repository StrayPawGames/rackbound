// @ts-check
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('/index.html');
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors(), 'Uncaught JavaScript errors').toEqual([]);
});

test('Rackbound initializes the game HUD', async ({ page }) => {
  const version = process.env.RACKBOUND_MODE === 'reference' ? '0.16.9' : '0.16.13';
  await expect(page).toHaveTitle('Rackbound — ' + version);
  await expect(page.locator('h1')).toHaveText('Rackbound · ' + version);
  await expect(page.locator('#stage')).toHaveText(/\S/);
  await expect(page.locator('#pull')).toBeVisible();
});

test('the pool table canvas displays nonuniform pixels', async ({ page }) => {
  const canvas = page.locator('canvas#c');
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.evaluate((/** @type {HTMLCanvasElement} */ element) => {
    const ctx = element.getContext('2d');
    if (!ctx) return false;
    const row = ctx.getImageData(0, Math.floor(element.height / 2), element.width, 1);
    const pixels = new Uint32Array(row.data.buffer);
    return pixels.some(pixel => pixel !== pixels[0]);
  })).toBe(true);
});
