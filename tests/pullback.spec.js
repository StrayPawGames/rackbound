const { test, expect } = require('@playwright/test');
const { setupGame } = require('./gameplay');

// Chromium exposes continuous touch input via CDP. Playwright WebKit supports
// native taps, so drive its continuous gestures with browser mouse events.
async function control(page, testInfo, options = {}) {
  const game = await setupGame(page, { abilities: { 0: { k: 'meteor', l: 1 } }, ...options });
  const box = await page.locator('#pull').boundingBox();
  const x = Math.round(box.x + box.width / 2);
  const touch = testInfo.project.name === 'mobile-chromium'
    ? await page.context().newCDPSession(page) : null;
  let y;
  const dispatch = (type, dx = 0, dy = 0) => touch.send('Input.dispatchTouchEvent', {
    type, touchPoints: ['touchEnd', 'touchCancel'].includes(type) ? [] : [{ x: x + dx, y: y + dy }],
  });
  async function down(low = false) {
    y = Math.round(box.y + (low ? box.height - 12 : 12));
    if (touch) return dispatch('touchStart');
    await page.mouse.move(x, y);
    await page.mouse.down();
  }
  const move = (dy, dx = 0) => touch ? dispatch('touchMove', dx, dy) : page.mouse.move(x + dx, y + dy);
  const up = () => touch ? dispatch('touchEnd') : page.mouse.up();
  const power = () => page.locator('#power').evaluate(el => Number(el.value));
  const shots = async () => (await game.snapshot()).shots;
  const interrupt = type => page.evaluate(event => {
    if (event === 'blur') window.dispatchEvent(new Event('blur'));
    else if (event === 'lost') pullEl.releasePointerCapture(pullId);
    else pullEl.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: pullId }));
  }, type);
  const cancel = () => touch ? dispatch('touchCancel') : interrupt('cancel');
  return { down, move, up, power, shots, interrupt, cancel, touch, box };
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('same distance gives identical power at both ends', async ({ page }, info) => {
  const c = await control(page, info);
  await c.down();
  await c.move(60);
  const high = await c.power();
  await c.move(0);
  await c.up();
  await c.down(true);
  await c.move(60);
  const low = await c.power();
  await c.up();
  console.log('60px pull (%), upper and lower:', high, low);
  expect(high).toBeGreaterThan(5);
  expect(low).toBe(high);
  expect(await c.shots()).toBe(1);
});

test('tap and subminimum drag do not fire', async ({ page }, info) => {
  const c = await control(page, info);
  if (info.project.use.hasTouch) await page.locator('#pull').tap();
  await c.down();
  await c.move(3);
  expect(await c.power()).toBeLessThan(5);
  await c.up();
  expect(await c.shots()).toBe(0);
});

test('full power clamps with space below the lowest start', async ({ page }, info) => {
  const c = await control(page, info);
  await c.down(true);
  const available = Math.floor(page.viewportSize().height - c.box.y - c.box.height);
  await c.move(available);
  expect(await c.power()).toBe(100);
  await c.move(available + 6);
  expect(await c.power()).toBe(100);
  await c.up();
  expect(await c.shots()).toBe(1);
});

test('capture tracks outside the pull column', async ({ page }, info) => {
  const c = await control(page, info);
  await c.down();
  await c.move(55, -100);
  expect(await page.evaluate(() => pullEl.hasPointerCapture(pullId))).toBe(true);
  expect(await c.power()).toBeGreaterThan(5);
  await c.up();
  expect(await c.shots()).toBe(1);
});

for (const reason of ['cancel', 'lost', 'blur']) {
  test('interruption resets safely: ' + reason, async ({ page }, info) => {
    const c = await control(page, info);
    await c.down();
    await c.move(60);
    expect(await c.power()).toBeGreaterThan(5);
    if (reason === 'cancel') await c.cancel();
    else await c.interrupt(reason);
    if (!c.touch || reason !== 'cancel') {
      await c.move(70);
      await c.up();
    }
    expect(await c.power()).toBe(0);
    expect(await c.shots()).toBe(0);
    await c.down();
    await c.move(50);
    await c.up();
    expect(await c.shots()).toBe(1);
  });
}

test('a duplicate release cannot fire after the first shot settles', async ({ page }, info) => {
  const c = await control(page, info);
  await c.down();
  await c.move(20);
  const id = await page.evaluate(() => pullId);
  await c.up();
  await page.waitForFunction(() => !rolling);
  await page.evaluate(pointerId => window.dispatchEvent(new PointerEvent('pointerup',
    { pointerId, clientY: innerHeight - 1 })), id);
  expect(await c.shots()).toBe(1);
});

test('blocked states reject new input and invalidate a held gesture', async ({ page }, info) => {
  const c = await control(page, info);
  const toggle = () => page.locator('#meteor').evaluate(button => button.click());
  await toggle();
  await c.down();
  await c.move(50);
  await c.up();
  expect(await c.shots()).toBe(0);
  await toggle();
  await c.down();
  await c.move(60);
  expect(await c.power()).toBeGreaterThan(5);
  await toggle();
  await toggle();
  await c.up();
  expect(await c.shots()).toBe(0);
});

test('first drag after rolling resolves fires immediately', async ({ page }, info) => {
  const c = await control(page, info);
  await c.down();
  await c.move(20);
  await c.up();
  expect(await page.evaluate(() => rolling)).toBe(true);
  await expect(page.locator('#pull')).toHaveAttribute('aria-disabled', 'true');
  await c.down();
  await c.move(40);
  await c.up();
  expect(await c.shots()).toBe(1);
  await page.waitForFunction(() => !rolling);
  await c.down();
  await c.move(40);
  await c.up();
  expect(await c.shots()).toBe(2);
});

test('short landscape supports a full pull from the bottom', async ({ page }, info) => {
  await page.setViewportSize({ width: 720, height: 320 });
  const c = await control(page, info);
  const available = Math.floor(320 - c.box.y - c.box.height);
  expect(available).toBeGreaterThanOrEqual(48);
  await c.down(true);
  await c.move(available);
  expect(await c.power()).toBe(100);
  await c.up();
  expect(await c.shots()).toBe(1);
});

test('Warden lock reports both phases and releases on the first ready frame', async ({ page }, info) => {
  const c = await control(page, info, {
    encounter: 3, abilities: {},
    balls: [{ n: 0, x: 210, y: 510 }, { n: 1, x: 90, y: 200 }, { n: 2, x: 320, y: 200 }],
  });
  await page.evaluate(() => {
    window.locks = [];
    new MutationObserver(() => window.locks.push(pullEl.dataset.blockedBy))
      .observe(pullEl, { attributes: true, attributeFilter: ['data-blocked-by'] });
  });
  await c.down();
  await c.move(18);
  await c.up();
  await page.waitForFunction(() => roulette !== null);
  await c.down();
  await c.move(40);
  await c.up();
  expect(await c.shots()).toBe(1);
  await page.waitForFunction(() => !roulette && !coverSlam);
  expect(await page.evaluate(() => [...new Set(window.locks)])).toEqual(['rolling', 'roulette', 'cover-slam', '']);
  await expect(page.locator('#pull')).toHaveAttribute('aria-disabled', 'false');
  await c.down();
  await c.move(30);
  await c.up();
  expect(await c.shots()).toBe(2);
});

test('compact boss HUD leaves room for full power with a long ability list', async ({ page }, info) => {
  await page.setViewportSize({ width: 720, height: 320 });
  const abilities = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 1, { k: 'strength', l: 3 }]));
  const c = await control(page, info, {
    encounter: 7, abilities: { ...abilities, 0: { k: 'meteor', l: 3 }, p: { k: 'precision', l: 3 } },
  });
  const space = Math.floor(320 - c.box.y - c.box.height);
  expect(space).toBeGreaterThanOrEqual(64);
  await c.down(true);
  await c.move(space - 16);
  expect(await c.power()).toBe(100);
  await c.up();
  expect(await c.shots()).toBe(1);
});
