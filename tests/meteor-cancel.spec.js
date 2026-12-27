const { test, expect } = require('@playwright/test');
const { setupGame } = require('./gameplay');
const { controlFrames } = require('./physics');

// VERIFY-01 fault injection. Normal flights land within 0.65 s and cannot reach the
// 40 s deadline. These tests advance only the shot clock while the cue is airborne.
test.beforeEach(async ({ page }) => controlFrames(page));
test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

const TICK = 1 / 60;
// The 4-unit table grid, the takeoff check and one HUD check after settlement.
const MAX_CHECKS = 85 * 142 + 2;
const at = (n, x, y) => ({ n, x, y });
const power = (k, l = 1) => ({ k, l });
const TAKEOFF = at(0, 42, 510);
const TARGET = { x: 42, y: 140 }; // The flight crosses pocket 2 at (25, 325).
const FAR = at(2, 300, 120);
const ROLLING = at(1, 360, 325); // Potted in pocket 3 while the cue is airborne.

async function cancel(page, { balls, encounter = 0, life = 3, abilities = {}, target = TARGET,
  ticks = 19, pot = false, move, contactPot, noValidCue = false } = {}) {
  await setupGame(page, { encounter, life, openingBreak: false, balls,
    abilities: { 0: power('meteor'), ...abilities } });
  return page.evaluate(({ target, ticks, pot, move, contactPot, noValidCue, TICK }) => {
    window.rewardsDue = [];
    window.finishes = 0;
    window.captures = [];
    const timeout = window.setTimeout;
    window.setTimeout = (fn, ms, ...args) =>
      ms === 1500 ? rewardsDue.push(fn) : timeout(fn, ms, ...args);
    const originalFinish = finish;
    finish = () => { finishes++; originalFinish(); };
    const originalApply = applyCapture;
    applyCapture = (ball, pocket) => { captures.push(ball.n); originalApply(ball, pocket); };

    streak = 2;
    meteor = true;
    setTarget(target);
    shoot();
    if (pot) balls[1].vx = 300;
    for (let i = 0; i < ticks; i++) simulateTick();
    if (!jump || !rolling) throw Error('Cue is not airborne');
    if (move) Object.assign(balls[move.n], move);
    if (contactPot) balls[contactPot].vx = -5.05;
    const searched = validCue;
    let checks = 0;
    validCue = () => { checks++; return noValidCue ? false : searched(); };
    elapsed = 40 - TICK;
    // Record the airborne position the deadline tick will see.
    const f = (jump.t + TICK) / .65;
    const air = { x: jump.x0 + (jump.x - jump.x0) * f, y: jump.y0 + (jump.y - jump.y0) * f };
    simulateTick();
    validCue = searched;
    const cue = balls[0];
    return {
      airInPocket: pockets.some(([x, y], i) => Math.hypot(air.x - x, air.y - y) < sizes[i]),
      airOverBall: live().some(b => b.n && Math.hypot(air.x - b.x, air.y - b.y) < 2 * R),
      rolling, jump, life: strokes, scratch, placing, streak, shotPots, ended, modal, finishes,
      due: rewardsDue.length, captures: [...captures], meteorUsed, checks,
      cue: { x: cue.x, y: cue.y, out: !!cue.out }, valid: validCue(),
    };
  }, { target, ticks, pot, move, contactPot, noValidCue, TICK });
}

// Dry follow-up away from every ball. A cue left in a pocket scratches on tick one.
const nextShot = page => page.evaluate(() => {
  for (let i = 0; (roulette || coverSlam > 0) && i < 3000; i++) simulateTick();
  const before = strokes;
  captures.length = 0;
  angle = 0;
  $('power').value = 5;
  shoot();
  simulateTick();
  const firstTick = { rolling, scratch, captures: [...captures] };
  for (let i = 0; rolling && i < 2600; i++) simulateTick();
  return { firstTick, change: strokes - before, scratch, finishes };
});
const CLEAN_NEXT = { firstTick: { rolling: true, scratch: false, captures: [] },
  change: -1, scratch: false, finishes: 2 };

const SAFE = { airInPocket: true, rolling: false, jump: null, scratch: false, placing: false,
  finishes: 1, meteorUsed: true, cue: { x: 42, y: 510, out: false }, valid: true };

// One narrow assertion per defect. The first fails at 01615dd, the second at 0595d80.
test('current shot: an airborne overlap is not a scratch', async ({ page }) => {
  const { airInPocket, life, scratch, streak, ended, captures } =
    await cancel(page, { life: 1, pot: true, balls: [TAKEOFF, ROLLING, FAR] });
  expect({ airInPocket, life, scratch, streak, ended, captures }).toEqual(
    { airInPocket: true, life: 1, scratch: false, streak: 3, ended: false, captures: [1] });
});

test('subsequent shot: no scratch is deferred', async ({ page }) => {
  const { airInPocket } = await cancel(page, { pot: true, balls: [TAKEOFF, ROLLING, FAR] });
  expect(airInPocket).toBe(true);
  expect(await nextShot(page)).toEqual(CLEAN_NEXT);
});

test('dry cancelled flight costs one Life without a scratch', async ({ page }) => {
  const result = await cancel(page, { balls: [TAKEOFF, at(1, 300, 120)] });
  expect(result).toMatchObject({ ...SAFE, life: 2, streak: 0, shotPots: 0, captures: [], due: 0 });
  expect(await nextShot(page)).toEqual(CLEAN_NEXT);
});

test('dry cancelled flight on the last Life ends the run once', async ({ page }) => {
  const result = await cancel(page, { life: 1, balls: [TAKEOFF, at(1, 300, 120)] });
  expect(result).toMatchObject({ ...SAFE, life: 0, ended: true, due: 0 });
});

const BOSS_SPARES = [at(3, 200, 120), at(4, 200, 200), at(5, 200, 280)];
for (const [name, encounter, spares] of [['regular', 0, []], ['Warden', 3, BOSS_SPARES], ['Cryomancer', 7, []]]) {
  test(name + ' cancelled flight keeps an earlier pot on the last Life', async ({ page }) => {
    const result = await cancel(page, { encounter, life: 1, pot: true, balls: [TAKEOFF, ROLLING, FAR, ...spares] });
    expect(result).toMatchObject({ ...SAFE, life: 1, streak: 3, shotPots: 1,
      captures: [1], ended: false, modal: false, due: 0 });
    expect(await nextShot(page)).toEqual(CLEAN_NEXT);
  });
}

for (const [name, encounter, life] of [['regular', 0, 7], ['Warden', 3, 9], ['Cryomancer', 7, 9]]) {
  test(name + ' clear during a cancelled flight keeps the full bonus', async ({ page }) => {
    const result = await cancel(page, { encounter, life: 5, pot: true, balls: [TAKEOFF, ROLLING] });
    expect(result).toMatchObject({ ...SAFE, life, streak: 3, shotPots: 1, ended: false, modal: true, due: 1 });
  });
}

test('cancelled flight above a numbered ball leaves no overlap', async ({ page }) => {
  const result = await cancel(page, { balls: [TAKEOFF, at(1, 60, 250)], ticks: 27 });
  expect(result).toMatchObject({ ...SAFE, airInPocket: false, airOverBall: true, life: 2 });
  expect(await nextShot(page)).toEqual(CLEAN_NEXT);
});

test('blocked takeoff recovers to a nearby valid position', async ({ page }) => {
  const result = await cancel(page, { balls: [TAKEOFF, at(1, 300, 120)], move: { n: 1, x: 50, y: 500 } });
  expect(result).toMatchObject({ ...SAFE, life: 2, cue: { out: false } });
  expect(Math.hypot(result.cue.x - 42, result.cue.y - 510)).toBeGreaterThan(0);
  expect(Math.hypot(result.cue.x - 42, result.cue.y - 510)).toBeLessThan(40);
  expect(result.checks).toBeLessThanOrEqual(MAX_CHECKS);
  expect(await nextShot(page)).toEqual(CLEAN_NEXT);
});

test('late numbered capture counts once and cannot swallow the recovered cue', async ({ page }) => {
  // Contact pots Strength ball 2, which grows pocket 4 around ball 1 and pocket 0
  // from 29 to 32 around the takeoff point, 30.79 away. The cue is airborne.
  const result = await cancel(page, {
    balls: [at(0, 51, 41.5), at(1, 51, 608.5), at(2, 54.001, 325), at(3, 87.081, 325)],
    target: { x: 51, y: 560 }, abilities: { 2: power('strength', 3) }, contactPot: 3,
  });
  expect(result).toMatchObject({ ...SAFE, life: 3, streak: 4, shotPots: 2,
    captures: [2, 1], cue: { out: false } });
  expect(Math.hypot(result.cue.x - 25, result.cue.y - 25)).toBeGreaterThan(34);
  expect(await nextShot(page)).toEqual(CLEAN_NEXT);
});

test('failed recovery search uses the table center, never a pocket', async ({ page }) => {
  const result = await cancel(page, { balls: [TAKEOFF, at(1, 300, 120)], noValidCue: true });
  expect(result).toMatchObject({ ...SAFE, life: 2, cue: { x: 210, y: 325, out: false } });
  expect(result.checks).toBe(MAX_CHECKS);
  expect(await nextShot(page)).toEqual(CLEAN_NEXT);
});

test('eight balls cannot block every recovery point', async ({ page }) => {
  await setupGame(page);
  const { open, perBall } = await page.evaluate(() => {
    // Grid points left by maximum pockets with every cover sealed, then open.
    const cue = balls[0];
    balls = [cue];
    sizes = Array(6).fill(48);
    panic = true;
    const count = covers => {
      panicCovers = covers;
      let points = 0;
      for (cue.y = 41.5; cue.y <= 608.5; cue.y += 4)
        for (cue.x = 41.5; cue.x <= 378.5; cue.x += 4) if (validCue()) points++;
      return points;
    };
    const open = Math.min(count({}), count({ 0: 2, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2 }));
    // Most grid points one ball can reject, over every offset within a grid cell.
    let perBall = 0;
    for (let dx = 0; dx < 4; dx += .125) for (let dy = 0; dy < 4; dy += .125) {
      let points = 0;
      for (let x = -40; x <= 40; x += 4) for (let y = -40; y <= 40; y += 4)
        if (Math.hypot(x - dx, y - dy) <= 2 * R + 1) points++;
      perBall = Math.max(perBall, points);
    }
    return { open, perBall };
  });
  console.log('Recovery grid points, open and rejected per ball:', open, perBall);
  expect(open).toBeGreaterThan(8 * perBall * 2);
});

test('recovery finds a valid position on crowded full racks', async ({ page }) => {
  await setupGame(page, { encounter: 6, abilities: { 0: power('meteor') } });
  const failures = await page.evaluate(() => {
    const failed = [];
    for (let trial = 0; trial < 60; trial++) {
      // Pack all eight balls around the takeoff with every pocket at its maximum.
      const x0 = 41.5 + Math.random() * 337;
      const y0 = 41.5 + Math.random() * 567;
      balls.forEach((b, i) => {
        if (!i) return;
        const distance = i === 8 ? 0 : 34 + Math.random() * 6;
        b.x = clamp(x0 + distance * Math.cos(i * TAU / 7), 41.5, 378.5);
        b.y = clamp(y0 + distance * Math.sin(i * TAU / 7), 41.5, 608.5);
      });
      sizes = Array(6).fill(48);
      panic = true;
      panicCovers = trial % 2 ? { 0: 2, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2 } : {};
      jump = { x0, y0, x: 42, y: 325, t: .3 };
      cancelFlight();
      if (jump || !validCue()) failed.push([trial, balls[0].x, balls[0].y]);
    }
    return failed;
  });
  expect(failures).toEqual([]);
});

// Controls: these pass before the correction and must keep passing.
for (const [name, deadline] of [['normally', false], ['on the deadline tick', true]]) {
  test('control: a Meteor landing in a pocket ' + name + ' still scratches', async ({ page }) => {
    await setupGame(page, { life: 3, openingBreak: false, abilities: { 0: power('meteor') },
      balls: [TAKEOFF, at(1, 300, 120)] });
    expect(await page.evaluate(({ deadline, TICK }) => {
      meteor = true;
      setTarget({ x: 42, y: 325 });
      shoot();
      for (let i = 0; i < 38; i++) simulateTick();
      if (!jump) throw Error('Landed early');
      if (deadline) elapsed = 40 - TICK;
      simulateTick();
      const landed = [jump, scratch];
      for (let i = 0; rolling && i < 2600; i++) simulateTick();
      return [...landed, strokes, scratch, placing, rolling];
    }, { deadline, TICK })).toEqual([null, true, 2, true, true, false]);
  });
}

test('control: legitimate flights land within 0.65 s through interruptions', async ({ page }) => {
  await setupGame(page, { life: 12, openingBreak: false, abilities: { 0: power('meteor', 3) },
    balls: [TAKEOFF, at(1, 300, 120)] });
  expect(await page.evaluate(() => {
    draw = drawCelebration = () => {};
    let now = 1000;
    const visibility = hidden => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    sendFrame(now);
    meteor = true;
    setTarget({ x: 42, y: 140 });
    shoot();
    let airborne = 0;
    for (let i = 0; jump && i < 2000; i++) {
      if (i % 4 === 1) { visibility(true); sendFrame(now += 60000); visibility(false); }
      if (i % 4 === 2) now += 60000;
      if (i % 4 === 3) window.dispatchEvent(new Event('blur'));
      sendFrame(now += 1000 / 60);
      if (jump) airborne = Math.max(airborne, elapsed);
    }
    return [jump, airborne < .65, elapsed < .7];
  })).toEqual([null, true, true]);
});
