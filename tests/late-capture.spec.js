const { test, expect } = require('@playwright/test');
const { setupGame } = require('./gameplay');
const { controlFrames } = require('./physics');

test.beforeEach(async ({ page }) => controlFrames(page));
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

// Real collisions, using the geometry of the Codex STAB-01 fixture. The Strength
// ball rests 0.001 outside pocket 2. The pusher reaches it in substep 16 of 16 and
// contact separation pots it after lower-numbered balls had their last check.
// Level 3 also grows pockets 0 and 4 from 29 to 32.
const STRENGTH = { x: 54.001, y: 325 };
const PUSHER = { x: 87.081, y: 325 };
const VICTIM = { x: 51, y: 608.5 }; // 30.79 from pocket 4
const AWAY = { x: 300, y: 120 };
const at = (n, place) => ({ n, ...place });
const power = (k, l = 1) => ({ k, l });

async function play(page, { balls, pusher, abilities, life = 9, elapsedBefore = 0, stubSizes }) {
  await setupGame(page, { life, openingBreak: false, abilities, balls });
  return page.evaluate(({ pusher, elapsedBefore, stubSizes }) => {
    window.captures = [];
    window.finishes = 0;
    window.rewardsDue = [];
    window.meteorPulses = 0;
    const timeout = window.setTimeout;
    window.setTimeout = (fn, ms, ...args) =>
      ms === 1500 ? rewardsDue.push(fn) : timeout(fn, ms, ...args);

    // Observe the production functions without changing their behavior.
    let substep = 0;
    let pass = '';
    const originalStep = step;
    step = dt => { substep++; pass = ''; originalStep(dt); pass = 'late'; };
    const originalCheck = captureOrRail;
    captureOrRail = (ball, x, y, queue) => {
      pass = ball.x === x && ball.y === y && speed(ball) > 0 ? 'contact' : 'swept';
      originalCheck(ball, x, y, queue);
    };
    const originalApply = applyCapture;
    applyCapture = (ball, pocket) => {
      captures.push({ n: ball.n, pocket, substep, pass });
      originalApply(ball, pocket);
    };
    const originalPulse = pulse;
    pulse = (...args) => { meteorPulses++; originalPulse(...args); };
    const originalFinish = finish;
    finish = () => { finishes++; originalFinish(); };

    $('power').value = 0;
    shoot();
    elapsed = elapsedBefore;
    if (stubSizes) {
      // Isolate settlement: pockets have grown but no substep will check them.
      sizes = stubSizes;
      const observed = step;
      step = () => {};
      simulateTick();
      step = observed;
    } else {
      balls.find(b => b.n === pusher).vx = -5.05;
      simulateTick();
    }
    const firstTick = { rolling, aftershock: !!aftershock, captures: [...captures] };
    let ticks = 1;
    while (rolling && ticks < 2600) { simulateTick(); ticks++; }
    if (rolling) throw Error('Shot failed to settle');
    return {
      firstTick, ticks, order: captures.map(c => c.n), finishes, life: strokes, scratch,
      placing, ended, modal, shotPots, potted, due: rewardsDue.length, meteorPulses, meteorUsed,
      powers: [...shotPowers],
      inPocket: placing ? [] : live().filter(b => pockets.some(([x, y], i) =>
        i !== blocked && !panicCovers[i] && Math.hypot(b.x - x, b.y - y) < sizes[i])).map(b => b.n),
    };
  }, { pusher, elapsedBefore, stubSizes });
}

// Guard the fixture itself. A swept-pass pot would pass without testing the defect.
function expectContactPot(result, n) {
  expect(result.firstTick.captures[0]).toEqual({ n, pocket: 2, substep: 16, pass: 'contact' });
}

const cueVictim = {
  balls: [at(0, VICTIM), at(1, STRENGTH), at(2, PUSHER)],
  pusher: 2, abilities: { 1: power('strength', 3) },
};
// The cue pushes ball 2 so that ball 1 has already been checked.
const numberedVictim = (first, extra = [at(3, AWAY)]) => ({
  balls: [at(0, PUSHER), at(1, VICTIM), at(2, STRENGTH), ...extra],
  pusher: 0, abilities: { 2: power('strength', 3), ...(first && { 1: first }) },
});

test('collision: Codex fixture scratches the cue on the causing shot', async ({ page }) => {
  const result = await play(page, cueVictim);
  expectContactPot(result, 1);
  expect(result).toMatchObject({ order: [1, 0], ticks: 1, finishes: 1, life: 8,
    scratch: true, placing: true, ended: false, shotPots: 1, due: 0 });
});

test('collision: numbered ball is potted once and not again next shot', async ({ page }) => {
  const result = await play(page, numberedVictim());
  expectContactPot(result, 2);
  expect(result).toMatchObject({ order: [2, 1], finishes: 1, life: 9,
    scratch: false, shotPots: 2, potted: 2, inPocket: [], due: 0 });
  const next = await page.evaluate(() => {
    captures.length = 0;
    angle = 0;
    $('power').value = 5;
    shoot();
    for (let i = 0; rolling && i < 2600; i++) simulateTick();
    return [captures.length, shotPots, potted, strokes];
  });
  expect(next).toEqual([0, 0, 2, 8]);
});

test('collision: final objective clears once with one bonus and reward', async ({ page }) => {
  const result = await play(page, { ...numberedVictim(null, []), life: 3 });
  expectContactPot(result, 2);
  expect(result).toMatchObject({ order: [2, 1], finishes: 1, life: 5,
    shotPots: 2, modal: true, placing: false, ended: false, due: 1 });
  expect(await page.evaluate(() => { finish(); return [strokes, rewardsDue.length]; })).toEqual([5, 1]);
});

test('collision: chained Strength needs a second pass to reach the cue', async ({ page }) => {
  // Ball 2 grows pocket 0 again, from 32 to 35. The cue rests 33.62 from it.
  const result = await play(page, {
    balls: [at(0, { x: 54.5, y: 41.5 }), at(1, PUSHER), at(2, VICTIM), at(3, STRENGTH)],
    pusher: 1, abilities: { 2: power('strength', 3), 3: power('strength', 3) },
  });
  expectContactPot(result, 3);
  expect(result).toMatchObject({ order: [3, 2, 0], finishes: 1, life: 8,
    scratch: true, shotPots: 2, placing: true });
});

test('collision: chained Black Hole runs before settlement', async ({ page }) => {
  const result = await play(page, numberedVictim(power('black')));
  expectContactPot(result, 2);
  expect(result.firstTick.rolling).toBe(true);
  expect(result).toMatchObject({ order: [2, 1], finishes: 1, life: 9, shotPots: 2, inPocket: [] });
  expect(result.ticks).toBeGreaterThanOrEqual(60);
  expect(result.powers).toEqual(expect.arrayContaining(['Strength', 'Black Hole']));
});

test('collision: chained Overload Magnet expires before settlement', async ({ page }) => {
  const setup = numberedVictim(power('overload'));
  setup.abilities[3] = power('magnet');
  const result = await play(page, setup);
  expectContactPot(result, 2);
  expect(result.firstTick.rolling).toBe(true);
  expect(result).toMatchObject({ order: [2, 1], finishes: 1, life: 9, shotPots: 2 });
  expect(result.ticks).toBeGreaterThanOrEqual(96);
  expect(result.powers).toEqual(expect.arrayContaining(['Strength', 'Overload', 'Magnet']));
});

test('collision: chained Overload Meteor keeps its aftershock', async ({ page }) => {
  const setup = numberedVictim(power('overload', 3));
  setup.abilities[0] = power('meteor', 3);
  const result = await play(page, setup);
  expectContactPot(result, 2);
  expect(result.firstTick).toMatchObject({ rolling: true, aftershock: true });
  expect(result).toMatchObject({ finishes: 1, meteorUsed: true, meteorPulses: 2 });
  expect(result.order.slice(0, 2)).toEqual([2, 1]);
  expect(new Set(result.order).size).toBe(result.order.length);
});

test('collision: last-Life cue capture ends the run on this shot', async ({ page }) => {
  const result = await play(page, { ...cueVictim, life: 1 });
  expectContactPot(result, 1);
  expect(result).toMatchObject({ order: [1, 0], finishes: 1, life: 0,
    scratch: true, ended: true, placing: false, due: 0 });
  await expect(page.locator('#rewardTitle')).toHaveText('RUN OVER');
});

const TICK = 1 / 60;
for (const [name, elapsedBefore] of [['25 s motion timeout', 25], ['40 s deadline', 40 - TICK]]) {
  test('collision: ' + name + ' keeps the late scratch and settles once', async ({ page }) => {
    const result = await play(page, { ...cueVictim, life: 1, elapsedBefore });
    expectContactPot(result, 1);
    expect(result).toMatchObject({ order: [1, 0], ticks: 1, finishes: 1, life: 0, scratch: true, ended: true });
  });

  test('collision: ' + name + ' keeps the late clear and settles once', async ({ page }) => {
    const result = await play(page, { ...numberedVictim(null, []), life: 3, elapsedBefore });
    expectContactPot(result, 2);
    expect(result).toMatchObject({ order: [2, 1], ticks: 1, finishes: 1, life: 5, modal: true, due: 1 });
  });
}

test('collision: motion timeout still waits for a late Black Hole', async ({ page }) => {
  const result = await play(page, { ...numberedVictim(power('black')), elapsedBefore: 25 });
  expectContactPot(result, 2);
  expect(result).toMatchObject({ order: [2, 1], finishes: 1, life: 9, shotPots: 2 });
  expect(result.ticks).toBeGreaterThanOrEqual(60);
});

test('collision: deadline applies late powers once, then drops only their waits', async ({ page }) => {
  // An empowerment-free level 3 Black Hole still owes one carried shot.
  const black = await play(page, { ...numberedVictim(power('black', 3)), elapsedBefore: 40 - TICK });
  expectContactPot(black, 2);
  expect(black).toMatchObject({ order: [2, 1], ticks: 1, finishes: 1, life: 9, shotPots: 2 });
  expect(await page.evaluate(() => gravity.map(a => [a.i, a.t, a.carry]))).toEqual([[4, 0, 1]]);
  // The next shot starts cleanly and consumes the carry.
  expect(await page.evaluate(() => {
    angle = 0;
    $('power').value = 5;
    shoot();
    for (let i = 0; rolling && i < 2600; i++) simulateTick();
    return [rolling, shots, finishes, gravity.length, captures.length];
  })).toEqual([false, 2, 2, 0, 2]);
});

test('collision: deadline cancels a late Meteor aftershock without replaying it', async ({ page }) => {
  const setup = numberedVictim(power('overload', 3));
  setup.abilities[0] = power('meteor', 3);
  const result = await play(page, { ...setup, elapsedBefore: 40 - TICK });
  expectContactPot(result, 2);
  expect(result).toMatchObject({ order: [2, 1], ticks: 1, finishes: 1, meteorUsed: true, meteorPulses: 1 });
  expect(await page.evaluate(() => [rolling, aftershock, balls.every(b => !b.vx && !b.vy)])).toEqual([false, null, true]);
});

test('control: a swept-pass Strength pot is unchanged', async ({ page }) => {
  await setupGame(page, { life: 9, openingBreak: false, abilities: { 1: power('strength', 3) },
    balls: [at(0, VICTIM), at(1, { x: 54.05, y: 325 }), at(2, AWAY)] });
  expect(await page.evaluate(() => {
    $('power').value = 0;
    shoot();
    balls[1].vx = -100;
    step(1 / 960);
    return [scratch, shotPots, sizes[4], rolling];
  })).toEqual([true, 1, 32, true]);
});

// No single collision stages these states, so the substep is stubbed out.
const GROWN = [29, 29, 34, 29, 29, 29];
const cueAndLast = [at(0, { x: 49, y: 305 }), at(1, { x: 49, y: 341.4 })];
for (const [name, elapsedBefore] of [['ordinary settlement', 0], ['40 s deadline', 40 - TICK]]) {
  test('stubbed: last-Life scratch and clear survives at ' + name, async ({ page }) => {
    const result = await play(page, { balls: cueAndLast, abilities: {}, life: 1, stubSizes: GROWN, elapsedBefore });
    expect(result).toMatchObject({ order: [0, 1], ticks: 1, finishes: 1, life: 2, scratch: true,
      shotPots: 1, ended: false, placing: false, modal: true, due: 1 });
  });
}

test('stubbed: every ball on the largest rack resolves within the bound', async ({ page }) => {
  await setupGame(page, { encounter: 6, openingBreak: false, life: 1 });
  const result = await page.evaluate(() => {
    // Each pass uncovers exactly one more ball. This is the slowest possible chain.
    shoot();
    let checks = 0;
    const order = [];
    const originalCapture = capture;
    let next = 8;
    capture = (ball, x, y, queue) => {
      checks++;
      if (ball.out || ball.n !== next) return false;
      queueCapture(queue, ball, 0);
      return true;
    };
    const originalApply = applyCapture;
    applyCapture = (ball, pocket) => { order.push(ball.n); next--; originalApply(ball, pocket); };
    step = () => {};
    simulateTick();
    capture = originalCapture;
    return { order, checks, rolling, strokes, shotPots, scratch };
  });
  // 9 + 8 + ... + 1 checks. The last pass has no live balls left.
  expect(result).toEqual({ order: [8, 7, 6, 5, 4, 3, 2, 1, 0], checks: 45, rolling: false,
    strokes: 2, shotPots: 8, scratch: true });
});
