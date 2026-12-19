const { test, expect } = require('@playwright/test');
const { setupGame } = require('./gameplay');

test.setTimeout(60000);
test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

const ball = (n, x, y) => ({ n, x, y });
const power = (k, l = 1) => ({ k, l });
const direct = [ball(0, 210, 325), ball(1, 320, 325)];
const spare = ball(2, 120, 150);
const right = { angle: 0, power: 25 };
const setup = (page, options) => setupGame(page, { openingBreak: false, life: 5, ...options });

async function scratch(page) {
  const game = await setup(page, { balls: [direct[0], ball(1, 210, 200)] });
  const result = await game.shootAndWait(right);
  expect(result).toMatchObject({ scratch: true, placing: true, life: 4, shotPots: 0 });
  return game;
}

test('cue ball scratch costs one stroke and returns the cue', async ({ page }) => {
  const game = await scratch(page);
  expect((await game.snapshot()).balls[0].out).toBe(false);
  await expect(page.locator('#confirm')).toBeEnabled();
});

test('ball in hand rejects overlap and confirms a legal placement', async ({ page }) => {
  const game = await scratch(page);
  const canvas = page.locator('#c');
  await canvas.scrollIntoViewIfNeeded();
  const rect = await canvas.boundingBox();
  const scale = Math.min(rect.width / 420, rect.height / 650);
  const place = y => page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2 + (y - 325) * scale);
  await place(200);
  const confirm = page.locator('#confirm');
  await expect(confirm).toBeDisabled();
  await place(410);
  await confirm.click();
  const state = await game.snapshot();
  expect(state.placing).toBe(false);
  expect(Math.hypot(state.balls[0].x - 210, state.balls[0].y - 410)).toBeLessThan(3);
});

async function clear(page) {
  const game = await setup(page, { balls: direct });
  const result = await game.shootAndWait(right);
  expect(result).toMatchObject({ shotPots: 1, life: 7, modal: true, scratch: false });
  await expect(page.locator('#rewardTitle')).toHaveText('Choose your reward');
  return game;
}

test('final ball clears encounter and awards two strokes', async ({ page }) => {
  const game = await clear(page);
  expect((await game.snapshot()).balls[1].out).toBe(true);
});

async function pot(page, balls, angle, strength) {
  const game = await setup(page, { balls });
  // Observe velocity reversals at the real rail handler, including sub-frame hits.
  await page.evaluate(() => {
    const original = rail;
    window.rebounds = [];
    rail = b => {
      const { vx, vy, touched } = b;
      original(b);
      if (vx * b.vx < 0 || vy * b.vy < 0) {
        window.rebounds.push({ n: b.n, x: b.x, y: b.y, touched });
      }
    };
  });
  const result = await game.shootAndWait({ angle, power: strength });
  expect(result).toMatchObject({ shotPots: 1, scratch: false });
  return { ...result, rebounds: await page.evaluate(() => window.rebounds) };
}

test('valid bank off the top rail into right middle', async ({ page }) => {
  const result = await pot(page, [ball(0, 90, 275.5), ball(1, 120, 221.5), spare], -Math.atan(1.8), 65);
  expect(result.rebounds[0]).toMatchObject({ n: 1, y: 41.5 });
  expect(result.balls[1]).toMatchObject({ bank: true, out: true });
  expect(result.bankCount).toBe(1);
});

test('shallow rail graze does not earn a bank', async ({ page }) => {
  const result = await pot(page, [ball(0, 362.3, 110), ball(1, 370, 180), spare], Math.atan2(1, .11), 30);
  expect(result.rebounds[0]).toMatchObject({ n: 1, x: 378.5 });
  // A right-rail rebound must have reversed the initial positive horizontal motion.
  expect(result.balls[1]).toMatchObject({ bank: false, out: true });
  expect(result.balls[1].x).toBeLessThan(377);
  expect(result.bankCount).toBe(0);
});

test('cue kick off left rail pockets ball without object bank credit', async ({ page }) => {
  const result = await pot(page, [ball(0, 130, 172), ball(1, 260, 277.3), ball(2, 120, 450)], Math.atan2(.318, -1), 60);
  expect(result.rebounds[0]).toMatchObject({ n: 0, x: 41.5, touched: false });
  expect(result.balls[1]).toMatchObject({ touched: true, out: true });
  expect(result.bankCount).toBe(0);
});

test('combo credits the second object ball', async ({ page }) => {
  const result = await pot(page, [ball(0, 120, 325), ball(1, 210, 325), ball(2, 310, 325), ball(3, 150, 150)], 0, 35);
  expect(result.balls[2]).toMatchObject({ combo: true, out: true });
  expect(result.comboCount).toBe(1);
});

test('Strength enlarges the scoring pocket', async ({ page }) => {
  const game = await setup(page, { balls: [...direct, spare], abilities: { 1: power('strength', 2) } });
  const result = await game.shootAndWait(right);
  expect(result.powers).toContain('Strength');
  expect(result.sizes).toEqual([29, 29, 29, 36, 29, 29]);
});

test('Magnet attracts an offset stationary ball', async ({ page }) => {
  const game = await setup(page, { balls: [...direct, ball(2, 340, 255)], abilities: { 1: power('magnet') } });
  const result = await game.shootAndWait(right);
  expect(result.powers).toContain('Magnet');
  expect(result.balls[2].y).toBeGreaterThan(260);
});

test('Black Hole pulls a nearby ball into the pocket', async ({ page }) => {
  const game = await setup(page, { balls: [...direct, ball(2, 365, 265), ball(3, 100, 100)], abilities: { 1: power('black') } });
  const result = await game.shootAndWait(right);
  expect(result.powers).toContain('Black Hole');
  expect(result.balls[2].out).toBe(true);
  expect(result.shotPots).toBe(2);
});

test('Meteor lands and pushes a ball into the side pocket', async ({ page }) => {
  const game = await setup(page, { balls: [ball(0, 210, 510), direct[1], spare], abilities: { 0: power('meteor') } });
  const result = await game.shootAndWait({ ...right, meteorTarget: { x: 250, y: 325 } });
  expect(result.powers).toContain('Meteor');
  expect(result.meteorUsed).toBe(true);
  expect(result.balls[1].out).toBe(true);
});

test('Precision level two extends the drawn guide to 125 units', async ({ page }) => {
  await setup(page, { balls: [ball(0, 210, 510), ball(1, 210, 300)], abilities: { p: power('precision', 2) } });
  // Observe actual canvas drawing calls, forwarding each unchanged.
  const lengths = await page.evaluate(() => {
    const { moveTo, lineTo } = g;
    const guides = [];
    let start;
    g.moveTo = function(x, y) {
      start = x === 210 && y === 300;
      moveTo.call(this, x, y);
    };
    g.lineTo = function(x, y) {
      if (start && x === 210 && y < 300) guides.push(300 - y);
      start = false;
      lineTo.call(this, x, y);
    };
    try { draw(); } finally { delete g.moveTo; delete g.lineTo; }
    return guides;
  });
  expect(lengths.some(length => Math.abs(length - 125) < .01)).toBe(true);
});

test('Overload triggers nearby Strength without pocketing its owner', async ({ page }) => {
  const game = await setup(page, {
    balls: [...direct, ball(2, 345, 220), ball(3, 100, 100)],
    abilities: { 1: power('overload'), 2: power('strength'), 3: power('magnet') },
  });
  const result = await game.shootAndWait(right);
  expect(result.powers).toEqual(expect.arrayContaining(['Overload', 'Strength']));
  expect(result.sizes[3]).toBe(34);
  expect(result.balls[2].out).toBeFalsy();
});

test('Warden full cover shatters on a hard hit', async ({ page }) => {
  const game = await setup(page, {
    encounter: 3, covers: { 3: 2 },
    balls: [ball(0, 200, 325), ball(1, 280, 325), spare, ball(3, 220, 140), ball(4, 270, 150), ball(5, 150, 450)],
  });
  expect((await game.snapshot()).panicCovers[3]).toBe(2);
  const result = await game.shootAndWait({ angle: 0, power: 60 });
  expect(result.powers).toContain('Shatter');
  expect(result.panicCovers[3]).toBeUndefined();
  expect(result.balls[1].out).toBe(true);
});

test('Cryomancer freezes the marked ball then rotates the freeze', async ({ page }) => {
  const game = await setup(page, { encounter: 7 });
  const dry = { angle: 0, power: 5 };
  const first = await game.shootAndWait(dry);
  expect(first.iceTarget).toBeGreaterThan(0);
  const second = await game.shootAndWait({ ...dry, angle: Math.PI });
  const frozen = state => state.balls.filter(b => b.frozen).map(b => b.n);
  expect(frozen(second)).toEqual([first.iceTarget]);
  expect(second.iceTarget).not.toBe(first.iceTarget);
  const third = await game.shootAndWait(dry);
  expect(frozen(third)).toEqual([second.iceTarget]);
  expect(third.iceZone).toBe(true);
});

test('safe rack generation across all eight encounters', async ({ page }) => {
  await setup(page);
  const racks = await page.evaluate(() => Array.from({ length: 8 }, (_, i) => {
    stage = i;
    rack();
    return balls;
  }));
  for (const [i, rack] of racks.entries()) {
    expect(rack).toHaveLength(i < 4 ? 7 : 9);
    for (const [j, b] of rack.entries()) {
      expect(Math.min(b.x - 25, 395 - b.x, b.y - 25, 625 - b.y)).toBeGreaterThanOrEqual(16.5);
      for (const other of rack.slice(0, j)) {
        expect(Math.hypot(b.x - other.x, b.y - other.y)).toBeGreaterThanOrEqual(35 - 1e-6);
      }
    }
  }
});

test('reward selection applies the chosen ability and advances one table', async ({ page }) => {
  const game = await clear(page);
  const choices = page.locator('#choices button');
  await expect(choices).toHaveCount(3);
  const key = await choices.first().getAttribute('data-power');
  await choices.first().click();
  const result = await game.snapshot();
  expect(result).toMatchObject({ encounter: 1, openingBreak: true, life: 7, modal: false });
  expect(Object.values(result.abilities)).toEqual([power(key)]);
  expect(result.balls).toHaveLength(7);
});
